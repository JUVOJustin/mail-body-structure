import { Marked } from "marked";
import type { Token, Tokens } from "marked";

import { safeImage, safeLink } from "./body-document.ts";
import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";
import {
  asciiWhitespace,
  detectRichSignature,
  groupBoundaries,
  normalizeSignatures,
} from "./body-signature.ts";
import { mentionFromLink } from "./mentions.ts";
import type { MailParseContext } from "./thread.ts";

const delimiter = "mailSignatureDelimiter";

const markdown = new Marked({
  extensions: [
    {
      level: "block",
      name: delimiter,
      renderer: () => "-- <br>",

      tokenizer(source) {
        if (source.startsWith("-- \n")) {
          return { raw: "-- \n", type: delimiter };
        }
      },
    },
  ],
  gfm: true,
});

const maxNesting = 32;
const breakRow = /^[ \t]*(?<mark>[-*_])(?:[ \t]*\k<mark>){2,}[ \t]*$/u;
const marker = /(?:[-*+]|\d{1,9}[.)])(?=[ \t]|$)|>/uy;

const skipBlanks = (line: string, from: number) => {
  let at = from;

  while (line[at] === " " || line[at] === "\t") {
    at += 1;
  }

  return at;
};

const excessMarker = (line: string) => {
  let at = 0;

  for (let depth = 0; depth <= maxNesting; depth += 1) {
    if (breakRow.test(line.slice(at))) {
      return;
    }

    marker.lastIndex = skipBlanks(line, at);

    const found = marker.exec(line);

    if (!found) {
      return;
    }

    if (depth === maxNesting) {
      return marker.lastIndex - found[0].length;
    }

    at = marker.lastIndex;
  }
};

const stopFor = (value: string) => {
  for (let code = 0xe0_00; code <= 0xe0_ff; code += 1) {
    const stop = String.fromCodePoint(code);

    if (!value.includes(stop)) {
      return stop;
    }
  }
};

const removeStop = (tokens: Token[], stop: string) => {
  markdown.walkTokens(tokens, (token) => {
    token.raw = token.raw.replaceAll(stop, "");

    if ("text" in token && token.text) {
      token.text = String(token.text).replaceAll(stop, "");
    }
  });

  return tokens;
};

const lexBounded = (value: string) => {
  const lines = value.split("\n");
  const excess = lines.map((line) => excessMarker(line));

  if (excess.every((at) => at === undefined)) {
    return markdown.lexer(value);
  }

  const stop = stopFor(value) ?? "\\";

  const tokens = markdown.lexer(
    lines
      .map((line, i) => {
        const at = excess[i];

        return at === undefined
          ? line
          : `${line.slice(0, at)}${stop}${line.slice(at)}`;
      })
      .join("\n")
  );

  return stop === "\\" ? tokens : removeStop(tokens, stop);
};

const namedEntities = new Map<string, string>([
  ["amp", "&"],
  ["apos", "'"],
  ["bull", "\u2022"],
  ["copy", "\u00A9"],
  ["euro", "\u20AC"],
  ["gt", ">"],
  ["hellip", "\u2026"],
  ["laquo", "\u00AB"],
  ["ldquo", "\u201C"],
  ["lsquo", "\u2018"],
  ["lt", "<"],
  ["mdash", "\u2014"],
  ["middot", "\u00B7"],
  ["nbsp", "\u00A0"],
  ["ndash", "\u2013"],
  ["quot", '"'],
  ["raquo", "\u00BB"],
  ["rdquo", "\u201D"],
  ["reg", "\u00AE"],
  ["rsquo", "\u2019"],
  ["shy", "\u00AD"],
  ["trade", "\u2122"],
  ["zwj", "\u200D"],
  ["zwnj", "\u200C"],
]);

const entityPattern =
  /&(?:#(?<dec>\d+)|#x(?<hex>[\da-f]+)|(?<name>[a-z]+));/giu;

const decodeEntities = (text: string) => {
  if (!text.includes("&")) {
    return text;
  }

  return text.replaceAll(entityPattern, (match, dec, hex, name) => {
    if (dec !== undefined || hex !== undefined) {
      const code = Number.parseInt(dec ?? hex, dec ? 10 : 16);

      if (
        code === 0 ||
        code > 0x10_ff_ff ||
        (code >= 0xd8_00 && code <= 0xdf_ff)
      ) {
        return "\uFFFD";
      }

      return String.fromCodePoint(code);
    }

    return namedEntities.get(String(name).toLowerCase()) ?? match;
  });
};

const activator = /(?:^|[\s([{“‘„])(?<prefix>[@+])$/u;

interface BuildState {
  tail: string;
}

const collapseText = (value: string, state: BuildState) => {
  const collapsed = value.replaceAll(asciiWhitespace, " ");

  state.tail = (state.tail + collapsed).slice(-16);

  return collapsed;
};

const appendText = (
  output: BodyNode[],
  value: string,
  state: BuildState,
  pre = false
) => {
  if (!value) {
    return;
  }

  const normalized = pre ? value : collapseText(value, state);

  if (normalized) {
    output.push({ type: "text", value: normalized });
  }
};

const element: (
  tag: BodyTag,
  children?: BodyNode[],
  attributes?: BodyAttributes
) => BodyElement = (tag, children, attributes) => {
  const nodes = children ?? [];

  return attributes && Object.keys(attributes).length
    ? { attributes, children: nodes, tag, type: "element" }
    : { children: nodes, tag, type: "element" };
};

const plainTextOf: (nodes: readonly BodyNode[]) => string | undefined = (
  nodes
) => {
  let out = "";

  for (const node of nodes) {
    if (node.type === "text") {
      out += node.value;
    } else if (node.tag === "img") {
      return;
    } else {
      const inner = plainTextOf(node.children);

      if (inner === undefined) {
        return;
      }

      out += inner;
    }
  }

  return out;
};

const buildLink = (token: Tokens.Link, state: BuildState) => {
  const prefixText = state.tail;
  const href = safeLink(decodeEntities(token.href));
  const children: BodyNode[] = [];

  appendInline(token.tokens, children, state);

  const attributes: BodyAttributes = {};

  if (href) {
    attributes.href = href;
  }

  const label = plainTextOf(children);

  if (label !== undefined && token.href) {
    const rawHref = decodeEntities(token.href);

    const prefix =
      /^mailto:/iu.test(rawHref) && !/^\s|^[@+]/u.test(label)
        ? (activator.exec(prefixText)?.groups?.prefix ?? "")
        : "";

    const mention = mentionFromLink(prefix + label, rawHref);

    if (mention) {
      attributes.mention = mention;
    }
  }

  return element("a", children, attributes);
};

const buildImage = (token: Tokens.Image) => {
  const src = safeImage(decodeEntities(token.href));
  const alt = decodeEntities(token.text);
  const attributes: BodyAttributes = {};

  if (src) {
    attributes.src = src;
  }

  attributes.alt = alt;

  return element("img", [], attributes);
};

const inlineWrap = (
  tag: BodyTag,
  tokens: readonly Token[] | undefined,
  state: BuildState
) => {
  const children: BodyNode[] = [];

  if (tokens) {
    appendInline(tokens, children, state);
  }

  return element(tag, children);
};

const appendInline = (
  tokens: readonly Token[],
  output: BodyNode[],
  state: BuildState
) => {
  for (const token of tokens) {
    switch (token.type) {
      case "text": {
        if ("tokens" in token && Array.isArray(token.tokens)) {
          appendInline(token.tokens, output, state);
        } else {
          appendText(output, decodeEntities(token.text), state);
        }

        break;
      }

      case "escape": {
        appendText(output, token.text, state);
        break;
      }

      case "strong": {
        output.push(inlineWrap("strong", token.tokens, state));
        break;
      }

      case "em": {
        output.push(inlineWrap("em", token.tokens, state));
        break;
      }

      case "del": {
        output.push(inlineWrap("s", token.tokens, state));
        break;
      }

      case "codespan": {
        const text = decodeEntities(token.text);

        output.push(
          element("code", [{ type: "text", value: collapseText(text, state) }])
        );
        break;
      }

      case "br": {
        state.tail = "";
        output.push(element("br"));
        break;
      }

      case "link": {
        // SAFETY: `case "link"` narrows `token` to `Tokens.Link`.
        output.push(buildLink(token as Tokens.Link, state));
        break;
      }

      case "image": {
        // SAFETY: `case "image"` narrows `token` to `Tokens.Image`.
        output.push(buildImage(token as Tokens.Image));
        break;
      }

      case "html": {
        appendText(output, token.text, state);
        break;
      }

      case "checkbox": {
        appendText(output, token.checked ? "[x] " : "[ ] ", state);
        break;
      }

      default: {
        break;
      }
    }
  }
};

const headingTag: (depth: number) => BodyTag = (depth) => {
  if (depth <= 1) {
    return "h1";
  }

  if (depth === 2) {
    return "h2";
  }

  if (depth === 3) {
    return "h3";
  }

  if (depth === 4) {
    return "h4";
  }

  if (depth === 5) {
    return "h5";
  }

  return "h6";
};

const buildTable = (token: Tokens.Table, state: BuildState) => {
  const headCells = token.header.map((cell) => {
    const attrs: BodyAttributes = { scope: "col" };

    if (cell.align) {
      attrs.align = cell.align;
    }

    const children: BodyNode[] = [];

    state.tail = "";
    appendInline(cell.tokens, children, state);

    return element("th", children, attrs);
  });

  const bodyRows = token.rows.map((row) => {
    const cells = row.map((cell) => {
      const attrs: BodyAttributes = {};

      if (cell.align) {
        attrs.align = cell.align;
      }

      const children: BodyNode[] = [];

      state.tail = "";
      appendInline(cell.tokens, children, state);

      return element("td", children, attrs);
    });

    return element("tr", cells);
  });

  const children: BodyNode[] = [element("thead", [element("tr", headCells)])];

  if (bodyRows.length) {
    children.push(element("tbody", bodyRows));
  }

  return element("table", children);
};

const buildList = (token: Tokens.List, state: BuildState) => {
  const attrs: BodyAttributes = {};

  if (token.ordered && Number.isSafeInteger(token.start) && token.start !== 1) {
    // SAFETY: `Number.isSafeInteger(token.start)` ensures `token.start` is a number.
    attrs.start = token.start as number;
  }

  const items = token.items.map((item) => {
    const children: BodyNode[] = [];

    state.tail = "";

    if (item.task) {
      appendText(children, item.checked ? "[x] " : "[ ] ", state);
    }

    appendBlocks(
      item.tokens.filter((child) => child.type !== "checkbox"),
      children,
      state,
      !item.loose
    );

    return element("li", children);
  });

  return element(token.ordered ? "ol" : "ul", items, attrs);
};

const appendTextBlock = (
  token: Token,
  output: BodyNode[],
  state: BuildState,
  tight: boolean
) => {
  const target = tight ? output : [];

  if ("tokens" in token && Array.isArray(token.tokens)) {
    appendInline(token.tokens, target, state);
  } else if ("text" in token) {
    appendText(target, decodeEntities(String(token.text)), state);
  }

  if (!tight) {
    output.push(element("p", target), { type: "text", value: " " });
  }
};

const appendBlock = (
  token: Token,
  output: BodyNode[],
  state: BuildState,
  tight: boolean
) => {
  switch (token.type) {
    case "paragraph": {
      const children: BodyNode[] = [];

      if (token.tokens) {
        appendInline(token.tokens, children, state);
      }

      output.push(element("p", children), { type: "text", value: " " });
      break;
    }

    case "text": {
      appendTextBlock(token, output, state, tight);
      break;
    }

    case "heading": {
      // SAFETY: `case "heading"` narrows `token` to `Tokens.Heading`.
      const heading = token as Tokens.Heading;
      const children: BodyNode[] = [];

      appendInline(heading.tokens, children, state);
      output.push(element(headingTag(heading.depth), children), {
        type: "text",
        value: " ",
      });
      break;
    }

    case "blockquote": {
      const children: BodyNode[] = [];

      if (token.tokens?.length) {
        children.push({ type: "text", value: " " });
        appendBlocks(token.tokens, children, state);
      }

      output.push(element("blockquote", children), {
        type: "text",
        value: " ",
      });
      break;
    }

    case "list": {
      // SAFETY: `case "list"` narrows `token` to `Tokens.List`.
      output.push(buildList(token as Tokens.List, state), {
        type: "text",
        value: " ",
      });
      break;
    }

    case "code": {
      const codeText = token.text ? `${token.text}\n` : "";

      output.push(
        element("pre", [
          element("code", codeText ? [{ type: "text", value: codeText }] : []),
        ]),
        { type: "text", value: " " }
      );
      break;
    }

    case "table": {
      // SAFETY: `case "table"` narrows `token` to `Tokens.Table`.
      output.push(buildTable(token as Tokens.Table, state), {
        type: "text",
        value: " ",
      });
      break;
    }

    case "hr": {
      output.push(element("hr"), { type: "text", value: " " });
      break;
    }

    case "html": {
      appendText(output, token.text, state);
      break;
    }

    case delimiter: {
      output.push({ type: "text", value: "-- " }, element("br"));
      break;
    }

    default: {
      break;
    }
  }
};

const appendBlocks = (
  tokens: readonly Token[],
  output: BodyNode[],
  state: BuildState,
  tight = false
) => {
  for (const token of tokens) {
    if (token.type === "space") {
      continue;
    }

    state.tail = "";
    appendBlock(token, output, state, tight);
  }
};

export const parseBodyMarkdown = (
  value: string,
  context?: MailParseContext
) => {
  const tokens = lexBounded(value);
  const start = tokens.findIndex((token) => token.type === delimiter);
  const document: MailBodyDocument = { children: [], type: "document" };
  const state: BuildState = { tail: "" };

  if (start === -1) {
    appendBlocks(tokens, document.children, state);
    groupBoundaries(document, new Set());
    normalizeSignatures(document);

    return detectRichSignature(document, value, context);
  }

  const nextQuote = tokens.findIndex(
    (token, index) => index > start && token.type === "blockquote"
  );

  const end = nextQuote === -1 ? tokens.length : nextQuote;

  appendBlocks(tokens.slice(0, start), document.children, state);

  const signatureChildren: BodyNode[] = [];

  appendBlocks(tokens.slice(start, end), signatureChildren, state);
  document.children.push(element("signature", signatureChildren));
  appendBlocks(tokens.slice(end), document.children, state);
  groupBoundaries(document, new Set());
  normalizeSignatures(document);

  return detectRichSignature(document, value, context);
};
