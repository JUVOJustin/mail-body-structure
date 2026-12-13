import { ELEMENT_NODE, htmlToMarkdown } from "@mdream/js";
import type {
  CleanOptions,
  ElementNode,
  Node,
  Plugin,
  TagOverride,
  TextNode,
} from "@mdream/js";
import { clean } from "@mdream/js/clean";
import { createPlugin } from "@mdream/js/plugins";
import { Marked, Tokenizer } from "marked";
import type { Token } from "marked";
import { parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

import { htmlToText } from "./html.ts";
import { inspectMailLink } from "./link-warning.ts";
import { prepareBlocks, tableTags } from "./markdown-tables.ts";

export type {
  Plugin as MarkdownPlugin,
  TagOverride as MarkdownTagOverride,
} from "@mdream/js";

/** Rules for converting a received mail body to Markdown. Every rule is on unless noted. */
export interface MailMarkdownOptions {
  /** Opt in to a warning title or remove the conflicting destination. */
  suspiciousLinks?: "mark" | "remove";
  /** Keep data grids, flatten every table, or pass every table to mdream. */
  tables?: "auto" | "flatten" | "preserve";
  /** Definition lists and other layout elements become paragraphs. */
  layoutBlocks?: boolean;
  /** `u`, `ins`, `mark`, `sub` and `sup` keep their text without markup. */
  inlineSpans?: boolean;
  /** Images the reader cannot see, such as 1×1 tracking pixels, are left out. */
  trackingPixels?: boolean;
  /** Whitespace in alt text collapses to single spaces, so the image stays one Markdown image. */
  imageAlt?: boolean;
  /** Web and mail addresses written as text stay unescaped, so they remain links. */
  textAddresses?: boolean;
  /** Consecutive preformatted blocks join into one code block, and blank lines collapse. */
  preformattedLines?: boolean;
  /**
   * The URL a `cid:` image shows, for a Content-ID without angle brackets. An image without
   * one keeps its alt text as text.
   */
  contentImage?: (contentId: string) => string | undefined;
  /** Elements hidden with inline `display:none`, `visibility:hidden` or `hidden` are left out. */
  hiddenContent?: boolean;
  /**
   * Runs of three or more invisible filler characters, such as `&zwnj;`, `&#847;` and `&shy;`
   * between spaces in a newsletter preheader, are left out.
   */
  fillerRuns?: boolean;
  /** Lists and quotations nested deeper continue at this level. Defaults to 32. */
  maxNesting?: number;
  /**
   * mdream cleanup rules, merged over `{ emptyLinks: true, emptyLinkText: true }`: `#` links
   * become their text, and links without text or image disappear. `javascript:`, `vbscript:`
   * and `data:` targets never reach the Markdown, whatever this sets.
   */
  clean?: CleanOptions;
  /** More mdream plugins, run after the rules above. */
  plugins?: readonly Plugin[];
  /** More mdream tag overrides, applied after the rules' overrides, so they can replace them. */
  tagOverrides?: Readonly<Record<string, TagOverride | string>>;
}

const blocks = ["address", "dd", "details", "dl", "dt", "summary"];
const layoutTags = [...blocks, ...tableTags];

/** Markup that Markdown cannot express, which a Markdown renderer would print literally. */
const spanTags = ["ins", "mark", "sub", "sup", "u"];

/** mdream tag overrides that turn layout tables and similar elements into paragraphs. */
export const layoutBlockOverrides: Readonly<Record<string, string>> =
  Object.fromEntries(layoutTags.map((tag) => [tag, "div"]));

/** mdream tag overrides that keep the text of `u`, `ins`, `mark`, `sub` and `sup`. */
export const inlineSpanOverrides: Readonly<Record<string, string>> =
  Object.fromEntries(spanTags.map((tag) => [tag, "span"]));

/** A Content-ID header value or `cid:` target without its angle brackets. */
export const contentId = (value: string) =>
  value
    .trim()
    .replace(/^<(?<id>.*)>$/u, "$<id>")
    .trim();

/** RFC 2392 `cid:` URLs are percent-encoded Content-IDs. */
const cidTarget = (src: string) => {
  try {
    return contentId(decodeURIComponent(src.slice("cid:".length)));
  } catch {
    return contentId(src.slice("cid:".length));
  }
};

const isElement = (node: Node): node is ElementNode =>
  node.type === ELEMENT_NODE;

const emptyStyle: ReadonlyMap<string, string> = new Map();
const importantFlag = /!important/iu;

/** Inline CSS declarations, by lowercase property name. */
const declarations = (style = "") => {
  if (!style) {
    return emptyStyle;
  }

  const result = new Map<string, string>();

  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");

    if (colon > 0) {
      result.set(
        declaration.slice(0, colon).trim().toLowerCase(),
        declaration
          .slice(colon + 1)
          .replace(importantFlag, "")
          .trim()
          .toLowerCase()
      );
    }
  }

  return result;
};

const tinyLength = /^(?:0|1)(?:\.0+)?(?:px)?$/u;

/**
 * `mso-hide:all` hides content from Outlook only, which usually reads a VML copy of it instead.
 * That copy is in a conditional comment, which the conversion drops, so the content stays.
 */
const invisibleStyle = (style: ReadonlyMap<string, string>) =>
  style.get("display") === "none" || style.get("visibility") === "hidden";

/**
 * An image the reader cannot see only reports the reading to its sender: one or zero pixels wide
 * or high, by attribute or inline style, or hidden by inline style.
 */
export const isTrackingPixel = (node: ElementNode) => {
  if (node.name !== "img") {
    return false;
  }

  const { width, height } = node.attributes;
  const style = declarations(node.attributes.style);

  return (
    [width, height, style.get("width"), style.get("height")].some((length) =>
      tinyLength.test(length?.trim().toLowerCase() ?? "")
    ) || invisibleStyle(style)
  );
};

/** Leaves out images the reader cannot see, see `isTrackingPixel`. */
export const trackingPixelPlugin = () =>
  createPlugin({
    beforeNodeProcess: ({ node }) =>
      isElement(node) && isTrackingPixel(node) ? { skip: true } : undefined,
  });

const codeTags = new Set(["code", "pre"]);

/**
 * Collapses whitespace in alt text. Outlook's generated descriptions contain a blank line, which
 * would end the Markdown image. Code cannot hold an image, so an image in `pre` or `code` shows
 * its alt text there.
 */
export const imageAltPlugin = () =>
  createPlugin(() => {
    const code = new WeakSet<Node>();

    const inCode = (node: Node) =>
      node.parent !== undefined &&
      node.parent !== null &&
      code.has(node.parent);

    return {
      beforeNodeProcess: ({ node }) => {
        if (isElement(node) && (codeTags.has(node.name) || inCode(node))) {
          code.add(node);
        }
      },
      onNodeEnter: (node) =>
        node.name === "img" && inCode(node)
          ? (node.attributes.alt ?? "")
          : undefined,
      processAttributes(node) {
        if (node.name === "img" && node.attributes.alt) {
          node.attributes.alt = node.attributes.alt
            .replaceAll(/\s+/gu, " ")
            .trim();
        }
      },
    };
  });

/**
 * Points each `cid:` image at the URL `resolve` returns for its Content-ID. Without one the
 * target is empty, and `imageCaptions` writes the alt text as text.
 */
export const contentImagePlugin = (
  resolve?: (contentId: string) => string | undefined
) =>
  createPlugin({
    processAttributes(node) {
      if (node.name !== "img") {
        return;
      }

      const src = node.attributes.src?.trim() ?? "";

      if (/^cid:/iu.test(src)) {
        node.attributes.src = resolve?.(cidTarget(src)) ?? "";
      }
    },
  });

// Browsers ignore whitespace and control characters in a scheme, so `java\tscript:` runs too.
const ignoredInScheme = /[\p{Cc}\s]/gu;
const unsafeScheme = /^(?:javascript|vbscript|data):/iu;
const decodingRounds = 4;

// The value an HTML attribute holds when `value` is its source text, decoded as a browser does.
const decodeReferences = (value: string) => {
  const [element] = parseFragment(
    `<a title="${value.replaceAll('"', "&quot;")}">`
  ).childNodes;

  return element && "attrs" in element ? (element.attrs[0]?.value ?? "") : "";
};

const unsafeText = (target: string) =>
  unsafeScheme.test(target.replaceAll(ignoredInScheme, ""));

/**
 * Whether a link or image target runs script or embeds a document when opened. mdream leaves
 * some character references in attributes, and `&amp;colon;` writes one, so the target counts
 * as unsafe when it is, or when decoding its references up to four times makes it so.
 */
export const isUnsafeTarget = (target: string) => {
  let value = target;

  for (let round = 0; round <= decodingRounds; round += 1) {
    if (unsafeText(value)) {
      return true;
    }

    if (!value.includes("&")) {
      return false;
    }

    const decoded = decodeReferences(value);

    if (decoded === value) {
      return false;
    }

    value = decoded;
  }

  return true;
};

// Browsers remove tabs and line breaks from a URL. Any other space, control character or angle
// bracket would end or reopen a Markdown destination, so it is percent-encoded, as a browser
// does with a space.
const destinationBreak = /[\t\n\r]/gu;
const destinationSpace = /[\p{Cc}\p{Z}\s<>]/gu;

/** A link or image target as one Markdown destination, with the URL a browser would open. */
export const destinationTarget = (target: string) =>
  target
    .replaceAll(destinationBreak, "")
    .replaceAll(destinationSpace, (character) => encodeURIComponent(character));

/**
 * Drops `javascript:`, `vbscript:` and `data:` targets from the `href` and `src` of every
 * element, whatever a tag override renders it as, and writes every other target as one
 * destination with `destinationTarget`. A link keeps its text and an image its alt text. The
 * conversion always runs it, after the plugins you pass.
 */
export const unsafeTargetPlugin = () =>
  createPlugin({
    processAttributes(node) {
      const { href, src } = node.attributes;

      if (href !== undefined) {
        if (isUnsafeTarget(href)) {
          delete node.attributes.href;
        } else {
          node.attributes.href = destinationTarget(href);
        }
      }

      if (src !== undefined) {
        node.attributes.src =
          isUnsafeTarget(src) || !src.trim() ? "" : destinationTarget(src);
      }
    },
  });

// An ampersand that starts something a Markdown renderer would read as a character reference.
const referenceStart = /&(?=#\d{1,7};|#x[\da-f]{1,6};|[a-z][\da-z]{0,31};)/giu;

/**
 * Cleanup rules whose URL rewrite also escapes each `&` that starts a character reference in a
 * link or image destination. A Markdown renderer decodes references there, so without the
 * escape `?a=1&amp;colon;b` would come back as `?a=1:b`; `?a=1&b=2` stays as it is.
 */
const destinationRules = (options?: CleanOptions) => {
  const rules = clean({ emptyLinkText: true, emptyLinks: true, ...options });
  const rewrite = rules.url;

  return {
    ...rules,
    url: (url: string) =>
      destinationTarget(rewrite ? rewrite(url) : url).replaceAll(
        referenceStart,
        "&amp;"
      ),
  };
};

/**
 * Whether an element and all it holds are out of the layout: an inline `display:none`, or the
 * `hidden` attribute without an inline `display` that shows the element after all.
 */
const outOfLayout = (node: ElementNode, style: ReadonlyMap<string, string>) => {
  const display = style.get("display");

  if (display !== undefined) {
    return display === "none";
  }

  return (
    node.attributes.hidden !== undefined &&
    node.attributes.hidden.toLowerCase() !== "until-found"
  );
};

const hiddenVisibility = new Set(["collapse", "hidden"]);

/**
 * Whether an element is hidden by an inline style or the `hidden` attribute. A `visibility:hidden`
 * element can still show a descendant with `visibility:visible`.
 */
export const isHiddenElement = (node: ElementNode) => {
  const style = declarations(node.attributes.style);

  return (
    outOfLayout(node, style) ||
    hiddenVisibility.has(style.get("visibility") ?? "")
  );
};

// A `visibility` value that shows an element inside a hidden one.
const shownVisibility = new Set(["initial", "visible"]);
const showsVisibility = /visibility\s*:\s*(?:initial|visible)/iu;

/**
 * Leaves out elements the reader cannot see, such as a newsletter's preheader, as a browser
 * hides them: `display:none` and `hidden` hide all an element holds, `visibility:hidden` its text
 * and images except where a descendant sets `visibility:visible`. Content shown only by a
 * stylesheet, such as a mobile-only block, is left out as well. Pass the input as `source`: when
 * no inline style in it shows an element again, a `visibility:hidden` element is left out whole,
 * without the empty list items, headings and rules its markup would leave.
 */
export const hiddenContentPlugin = (source?: string) =>
  createPlugin(() => {
    const whole = source !== undefined && !showsVisibility.test(source);

    const removed = new WeakSet<Node>();
    const invisible = new WeakSet<Node>();

    return {
      beforeNodeProcess: ({ node }) => {
        const parent = node.parent ?? undefined;

        if (parent && removed.has(parent)) {
          removed.add(node);

          return { skip: true };
        }

        if (!isElement(node)) {
          return parent && invisible.has(parent) ? { skip: true } : undefined;
        }

        const style = declarations(node.attributes.style);
        const visibility = style.get("visibility");

        if (
          outOfLayout(node, style) ||
          (whole && hiddenVisibility.has(visibility ?? ""))
        ) {
          removed.add(node);

          return { skip: true };
        }

        const hidesText =
          !shownVisibility.has(visibility ?? "") &&
          (hiddenVisibility.has(visibility ?? "") ||
            (parent !== undefined && invisible.has(parent)));

        if (!hidesText) {
          return;
        }

        invisible.add(node);

        return node.name === "img" || node.name === "hr"
          ? { skip: true }
          : undefined;
      },
    };
  });

const privateUseCharacter = /\p{Co}/gu;
const numericReference = /&#(?:x(?<hex>[\da-f]+)|(?<decimal>\d+))/giu;
const firstMarkers = { close: "\uE001", open: "\uE000" };

/**
 * Two private-use characters that neither `source` nor its character references hold, to mark
 * placeholders in the converted text. Throws if every pair is taken.
 */
const markers = (source: string) => {
  if (
    !source.includes(firstMarkers.open) &&
    !source.includes(firstMarkers.close) &&
    !source.includes("&#")
  ) {
    return firstMarkers;
  }

  const used = new Set<number>();

  for (const [character] of source.matchAll(privateUseCharacter)) {
    used.add(character.codePointAt(0) ?? 0);
  }

  for (const { groups } of source.matchAll(numericReference)) {
    used.add(
      groups?.hex ? Number.parseInt(groups.hex, 16) : Number(groups?.decimal)
    );
  }

  for (let code = 0xe0_00; code < 0xf8_ff; code += 1) {
    if (!(used.has(code) || used.has(code + 1))) {
      return {
        close: String.fromCodePoint(code + 1),
        open: String.fromCodePoint(code),
      };
    }
  }

  throw new RangeError("The body uses every private-use character.");
};

// mdream's tag ids of the elements it writes as code, where `<` stays as written, and of `a`.
const codeTagIds = [23, 34, 46, 82, 92];
const linkTagId = 26;

const inCode = (node: TextNode) => {
  const parent =
    node.parent && isElement(node.parent) ? node.parent : undefined;

  return codeTagIds.some((id) => (parent?.depthMap[id] ?? 0) > 0);
};

/** Whether a text node is code or link text, where a renderer finds no addresses. */
const inCodeOrLink = (node: TextNode) =>
  (node.parent && isElement(node.parent)
    ? (node.parent.depthMap[linkTagId] ?? 0) > 0
    : false) || inCode(node);

// A web address ends at whitespace, `<`, `>`, `"`, an unmatched `]` and any punctuation outside
// ASCII, such as typographic quotes and CJK full stops; one level of brackets inside it stays.
// A mail address starts where its run of address characters starts, so a long run without an at
// sign is read once.
const addressCharacter = String.raw`(?:[!#-;=?-Z\\^-~]|(?![\p{P}\s])[^\0-\x7F])`;

const address = new RegExp(
  String.raw`(?:(?:https?|ftp):\/\/|(?<![\p{L}\p{N}.-])www\.)(?:${addressCharacter}|\[${addressCharacter}*\])*|(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+`,
  "giu"
);

const addressStart = /^(?:(?:https?|ftp):\/\/|www\.)/iu;
const trailingPunctuation = new Set("?!.,:;*_~'\"");
const trailingReference = /&[\da-z]+;$/iu;

/** The address without the trailing punctuation that GFM leaves out of an extended autolink. */
const addressEnd = (text: string) => {
  let opens = 0;
  let closes = 0;

  for (const character of text) {
    opens += character === "(" ? 1 : 0;
    closes += character === ")" ? 1 : 0;
  }

  let end = text.length;

  while (end > 0) {
    const last = text[end - 1] ?? "";

    const reference =
      last === ";"
        ? trailingReference.exec(text.slice(Math.max(0, end - 40), end))
        : null;

    if (reference) {
      end -= reference[0].length;
    } else if (
      trailingPunctuation.has(last) ||
      (last === ")" && closes > opens)
    ) {
      closes -= last === ")" ? 1 : 0;
      end -= 1;
    } else {
      break;
    }
  }

  return text.slice(0, end);
};

const labelPunctuation = /[\\`*_[\]~&!|]/gu;
const destinationPunctuation = /[()\\|]/gu;

const percent = (character: string) =>
  `%${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(2, "0")}`;

/**
 * A web address as an explicit link, which every CommonMark renderer reads the same and which
 * ends where the address ends. A `www.` address gets the `http:` target that GFM gives it and
 * keeps its text.
 */
const explicitLink = (url: string) => {
  if (!url.toLowerCase().startsWith("www.")) {
    return `<${url}>`;
  }

  const target = destinationTarget(`http://${url}`)
    .replaceAll(destinationPunctuation, percent)
    .replaceAll(referenceStart, "&amp;");

  return `[${url.replaceAll(labelPunctuation, String.raw`\$&`)}](${target})`;
};

/**
 * Writes web addresses in text as explicit links and keeps mail addresses as written, so every
 * Markdown renderer links the web address it shows, and a GFM renderer still links
 * `ada_x@example.test`. An address ends before `<`, `>`, quotes, closing typographic or CJK
 * punctuation, an unmatched `]` and the trailing punctuation GFM leaves out; that text stays text
 * and keeps its escaping. Link text and code keep theirs. Pass `plugin` to one conversion before
 * plugins that change text and its Markdown to `restore`. Pass the input as `source` so the
 * placeholders cannot match text in it.
 */
export const textAddresses = (source = "") => {
  const addresses: string[] = [];
  const { close, open } = markers(source);
  const placeholder = new RegExp(`${open}(\\d+)${close}`, "gu");

  const store = (markdown: string) =>
    `${open}${addresses.push(markdown) - 1}${close}`;

  const write = (match: string) => {
    if (!addressStart.test(match)) {
      return store(match);
    }

    // mdream has already escaped each `&` that starts a character reference.
    const plain = match.replaceAll("\\&", "&");
    const url = addressEnd(plain);

    // A `www.` that loses its dot, or an address prefix alone, is no address: it stays text.
    if (!addressStart.test(url) || url.replace(addressStart, "") === "") {
      return match;
    }

    const rest = plain
      .slice(url.length)
      .replaceAll(referenceStart, String.raw`\&`);

    return `${store(explicitLink(url))}${rest}`;
  };

  const plugin = createPlugin({
    processTextNode(node) {
      const found = address.test(node.value);

      address.lastIndex = 0;

      if (!found || inCodeOrLink(node)) {
        return;
      }

      return { content: node.value.replaceAll(address, write), skip: false };
    },
  });

  const restore = (markdown: string) =>
    markdown.replaceAll(
      placeholder,
      (match, index: string) => addresses[Number(index)] ?? match
    );

  return { plugin, restore };
};

/**
 * Writes `<` in text and alt text as `&lt;`. mdream escapes it as `\<`, but after a bare URL a
 * GFM renderer reads the backslash as part of the link, and the `<` then opens raw HTML. Code
 * keeps its `<`. Pass `plugin` to one conversion after all other plugins and its Markdown to
 * `restore`.
 */
export const textAngleBrackets = (source = "") => {
  const { close, open } = markers(source);
  const placeholder = `${open}${close}`;

  const plugin = createPlugin({
    processAttributes(node) {
      if (node.attributes.alt?.includes("<")) {
        node.attributes.alt = node.attributes.alt.replaceAll("<", placeholder);
      }
    },
    processTextNode(node) {
      if (!node.value.includes("<") || inCode(node)) {
        return;
      }

      return { content: node.value.replaceAll("<", placeholder), skip: false };
    },
  });

  const restore = (markdown: string) =>
    markdown.replaceAll(placeholder, "&lt;");

  return { plugin, restore };
};

const nestingTags = new Set(["blockquote", "ol", "ul"]);

/**
 * Lists and quotations nested deeper than `max` levels continue at that level: deeper markers
 * are left out and their text joins the deepest item or quotation. Markdown that nests deeper
 * costs a parser more than linear time, and no mail client nests so deep.
 */
export const nestingLimitPlugin = (max: number) =>
  createPlugin(() => {
    const levels = new WeakMap<Node, number>();

    return {
      beforeNodeProcess: ({ node }) => {
        if (!isElement(node)) {
          return;
        }

        let level = levels.get(node);

        if (level === undefined) {
          level =
            (node.parent ? (levels.get(node.parent) ?? 0) : 0) +
            (nestingTags.has(node.name) ? 1 : 0);
          levels.set(node, level);
        }

        if (level > max && (nestingTags.has(node.name) || node.name === "li")) {
          return { skip: true };
        }
      },
    };
  });

const fence = /^(?<marker>`{3,}|~{3,})(?<info>.*)$/u;

/**
 * Joins consecutive code blocks into one. Outlook writes each line of a plain-text mail as its
 * own `pre`, which reads as one block in the mail client. Outside code, a line of whitespace is a
 * blank line, and one blank line separates blocks.
 */
export const joinPreformattedLines = (markdown: string) => {
  const lines = markdown.split("\n");
  const kept: string[] = [];
  let open: string | undefined;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const marker = fence.exec(line)?.groups;

    if (open === undefined) {
      if (marker) {
        open = marker.marker;
        kept.push(line);
      } else if (line.trim() || kept.at(-1)) {
        kept.push(line.trim() ? line : "");
      }

      continue;
    }

    if (line !== open) {
      kept.push(line);
      continue;
    }

    let next = i + 1;

    while (next < lines.length && !lines[next].trim()) {
      next += 1;
    }

    if (lines[next] === open) {
      // The closing fence, the blank lines and the next opening fence disappear.
      i = next;
    } else {
      open = undefined;
      kept.push(line);
    }
  }

  return kept.join("\n").trim();
};

// C0 controls other than whitespace and DEL show nothing in a mail client. NUL in stored text
// breaks some databases.
// oxlint-disable-next-line eslint/no-control-regex -- the rule removes exactly these characters
const control = /[\0-\b\v\u000E-\u001F\u007F]/gu;

/**
 * Text without lone surrogates, which UTF-8 cannot encode, and without invisible controls, with
 * line breaks normalized as an HTML parser does.
 */
const wellFormed = (text: string) =>
  text
    .toWellFormed()
    .replaceAll(/\r\n?/gu, "\n")
    .replaceAll("\f", " ")
    .replaceAll(control, "");

const markdownPunctuation = /[\\`*_[\]<>|~&]/gu;
const blockMarker = /^(?<marker>[#=+-])/u;
const orderedMarker = /^(?<number>\d+)(?<delimiter>[.)])/u;

/**
 * Plain text as Markdown that shows it as written: punctuation that Markdown would read is
 * escaped, one line break stays a line break and blank lines separate paragraphs.
 */
const plainMarkdown = (text: string) =>
  text
    .split(/\n[ \t]*\n\s*/u)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .map((line) =>
          line
            .trim()
            .replaceAll(markdownPunctuation, (character) =>
              character === "<" ? "&lt;" : `\\${character}`
            )
            .replace(blockMarker, String.raw`\$<marker>`)
            .replace(orderedMarker, String.raw`$<number>\$<delimiter>`)
        )
        .filter(Boolean)
        .join("  \n")
    )
    .filter(Boolean)
    .join("\n\n");

// The starts of addresses that a GFM renderer links on its own.
const autolinkStart = /(?<scheme>https?|ftp):\/\/|(?<www>www)\./giu;

/**
 * Text as Markdown that shows it as written, on one line, also at the start of a line: block
 * markers are escaped, and an address stays text instead of a link with visible backslashes.
 */
const inlineText = (text: string) =>
  text
    .replaceAll(/\s+/gu, " ")
    .trim()
    .replaceAll(markdownPunctuation, (character) =>
      character === "<" ? "&lt;" : `\\${character}`
    )
    .replace(blockMarker, String.raw`\$<marker>`)
    .replace(orderedMarker, String.raw`$<number>\$<delimiter>`)
    .replaceAll(autolinkStart, (start, scheme?: string) =>
      scheme ? `${scheme}\\://` : `${start.slice(0, 3)}\\.`
    );

/**
 * An image without a target, such as a `cid:` image without a URL, a `data:` image or an `img`
 * without `src`, shows nothing a reader can open. Its alt text stays as text, and an image
 * without alt text, such as a spacer GIF, is left out. In `pre` and `code` the image is left to
 * `imageAltPlugin`. Pass `plugin` to one conversion after `unsafeTargetPlugin`, which empties
 * unsafe targets, and its Markdown to `restore`. Pass the input as `source` so the placeholder
 * cannot match text in it.
 */
export const imageCaptions = (source = "") => {
  const { close, open } = markers(source);
  const captions: string[] = [];
  // mdream drops the space after a plugin's output at the start of a block, so the image stays
  // an image with placeholders until `restore` writes its caption. Their form differs from the
  // placeholders of `textAddresses` and `textAngleBrackets`, which use the same characters.
  const target = `${open}-${close}`;

  const image = new RegExp(
    String.raw`!\[${open}c(\d+)${close}\]\(${target}\)`,
    "gu"
  );

  const plugin = createPlugin(() => {
    const code = new WeakSet<Node>();

    return {
      beforeNodeProcess: ({ node }) => {
        if (!isElement(node)) {
          return;
        }

        const insideCode =
          node.parent !== undefined &&
          node.parent !== null &&
          code.has(node.parent);

        if (codeTags.has(node.name) || insideCode) {
          code.add(node);

          return;
        }

        // mdream calls this hook again when it leaves the image.
        if (node.name !== "img" || node.attributes.src?.trim()) {
          return;
        }

        const caption = inlineText(node.attributes.alt ?? "");

        if (!caption) {
          return { skip: true };
        }

        node.attributes.alt = `${open}c${captions.push(caption) - 1}${close}`;
        node.attributes.src = target;
      },
    };
  });

  const restore = (markdown: string) =>
    markdown.replaceAll(
      image,
      (match, index: string) => captions[Number(index)] ?? match
    );

  return { plugin, restore };
};

const fillerCharacter = String.raw`(?:&(?:zwnj|zwj|shy|#(?:173|847|8203|8204|8205|8288|65279)|#x(?:ad|34f|200b|200c|200d|2060|feff));|[\u00AD\u034F\u200B-\u200D\u2060\uFEFF])`;
const fillerSpace = String.raw`(?:[ \u00A0\u2002-\u200A\u202F]|&(?:nbsp|ensp|emsp|thinsp|#160|#xa0);)`;

const fillerRun = new RegExp(
  `(?:${fillerCharacter}${fillerSpace}*){2,}${fillerCharacter}`,
  "giu"
);

const fillerGap = new RegExp(fillerSpace, "iu");

/**
 * Text without runs of three or more invisible filler characters with only spaces between them,
 * which preheaders use to push the mail's text out of the inbox preview. A run with a space in it
 * becomes one space unless a space already stands beside it, and a run without one disappears. A single filler character, such as a
 * zero-width non-joiner inside a Persian word or a soft hyphen, stays.
 */
export const removeFillerRuns = (text: string) =>
  text.replaceAll(fillerRun, (run, at: number) => {
    const besideSpace =
      /\s/u.test(text[at - 1] ?? "") || /\s/u.test(text[at + run.length] ?? "");

    return fillerGap.test(run) && !besideSpace ? " " : "";
  });

/**
 * Applies `removeFillerRuns` to the text of the mail before mdream writes it, so Markdown
 * structure and escaping follow the text a reader sees. Code and attributes keep their text.
 */
export const fillerRunPlugin = () =>
  createPlugin({
    processTextNode(node) {
      if (inCode(node)) {
        return;
      }

      const content = removeFillerRuns(node.value);

      return content === node.value ? undefined : { content, skip: false };
    },
  });

type HtmlElement = DefaultTreeAdapterTypes.Element;

const linkText = (anchor: HtmlElement) => {
  const values: string[] = [];
  const pending = anchor.childNodes.toReversed();

  while (pending.length) {
    const child = pending.pop();

    if (child && "value" in child) {
      values.push(child.value);
    } else if (child && "tagName" in child) {
      const attributes = new Map(
        child.attrs.map(({ name, value }) => [name, value])
      );

      if (
        attributes.has("hidden") ||
        invisibleStyle(declarations(attributes.get("style"))) ||
        child.tagName === "style" ||
        child.tagName === "script"
      ) {
        continue;
      }

      if (child.tagName === "img") {
        values.push(attributes.get("alt") ?? "");
      }

      for (let i = child.childNodes.length - 1; i >= 0; i -= 1) {
        pending.push(child.childNodes[i]);
      }
    }
  }

  return values.join("");
};

// Only the opt-in conversion needs an anchor's full label before writing its opening bracket.
const applyLinkPolicy = (
  html: string,
  mode: MailMarkdownOptions["suspiciousLinks"]
) => {
  if (!mode || !/<a\s/iu.test(html)) {
    return html;
  }

  const root = parseFragment(html);
  const pending = [...root.childNodes];
  let changed = false;

  while (pending.length) {
    const node = pending.pop();

    if (!node || !("tagName" in node)) {
      continue;
    }

    for (const child of node.childNodes) {
      pending.push(child);
    }

    if (node.tagName !== "a") {
      continue;
    }

    const href = node.attrs.find(({ name }) => name === "href");
    const label = href ? linkText(node) : "";
    const warning = href && inspectMailLink(label, href.value);

    if (!warning) {
      continue;
    }

    changed = true;
    node.attrs = node.attrs.filter(
      ({ name }) => name !== "title" && (mode !== "remove" || name !== "href")
    );

    // GFM would otherwise turn a removed URL back into a clickable link.
    if (mode === "remove" && /^(?:https?:\/\/|www\.)/iu.test(label.trim())) {
      node.tagName = "code";
      node.nodeName = "code";
    }

    if (mode === "mark") {
      node.attrs.push({ name: "title", value: `mail:${warning.reason}` });
    }
  }

  return changed ? serialize(root) : html;
};

const prepareTables = (input: string, options: MailMarkdownOptions) => {
  const mode =
    options.tables ?? (options.layoutBlocks === false ? "preserve" : "auto");

  const grids = prepareBlocks(
    input,
    mode === "auto" && !tableTags.some((tag) => options.tagOverrides?.[tag]),
    options.preformattedLines !== false && !options.tagOverrides?.pre
  );

  const html = grids?.html ?? input;

  const tagOverrides: Record<string, TagOverride | string> = {};

  if (options.layoutBlocks !== false) {
    for (const tag of blocks) {
      tagOverrides[tag] = "div";
    }
  }

  if (mode !== "preserve") {
    for (const tag of tableTags) {
      tagOverrides[tag] = "div";
    }

    Object.assign(tagOverrides, grids?.aliases);
  }

  return { html, tagOverrides };
};

const convert = (input: string, options: MailMarkdownOptions) => {
  const { html, tagOverrides } = prepareTables(input, options);

  const addresses =
    options.textAddresses === false ? undefined : textAddresses(html);

  const angles = textAngleBrackets(html);
  const captions = imageCaptions(html);

  const plugins: Plugin[] = [
    nestingLimitPlugin(options.maxNesting ?? 32),
    ...(options.hiddenContent === false ? [] : [hiddenContentPlugin(html)]),
    ...(options.trackingPixels === false ? [] : [trackingPixelPlugin()]),
    ...(options.imageAlt === false ? [] : [imageAltPlugin()]),
    contentImagePlugin(options.contentImage),
    ...(addresses ? [addresses.plugin] : []),
    ...(options.fillerRuns === false ? [] : [fillerRunPlugin()]),
    ...(options.plugins ?? []),
    unsafeTargetPlugin(),
    captions.plugin,
    angles.plugin,
  ];

  if (options.inlineSpans !== false) {
    Object.assign(tagOverrides, inlineSpanOverrides);
  }

  Object.assign(tagOverrides, options.tagOverrides);

  const markdown = htmlToMarkdown(html, {
    clean: destinationRules(options.clean),
    plugins,
    tagOverrides,
  });

  const restored = angles.restore(
    captions.restore(addresses ? addresses.restore(markdown) : markdown)
  );

  return options.preformattedLines === false
    ? restored.trim()
    : joinPreformattedLines(restored);
};

// Both marked Setext rules require an underline starting with = or - before the
// first blank line. Their full regex is costly on long paragraphs in JavaScriptCore.
// After marked strips quote and list prefixes, scan past lines starting with
// letters only. Stop at other block markers too, to avoid repeatedly scanning
// the whole document when consecutive blocks have no blank line between them.
const setextBoundary = /\n(?:[ \t]*\n|(?<candidate>\P{L}))/u;

class MailTokenizer extends Tokenizer {
  override lheading(source: string) {
    return setextBoundary.exec(source)?.groups?.candidate
      ? super.lheading(source)
      : undefined;
  }
}

const reader = new Marked();

// Elements and attributes that mdream writes as HTML inside Markdown, such as a list in a table
// cell, and that carry nothing a browser runs.
const htmlElements = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "caption",
  "code",
  "del",
  "details",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "img",
  "ins",
  "li",
  "mark",
  "ol",
  "p",
  "pre",
  "s",
  "span",
  "strong",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const htmlAttributes = new Set([
  "align",
  "alt",
  "class",
  "colspan",
  "href",
  "src",
  "start",
  "title",
]);

// A start or end tag as the browser's tokenizer reads it. parse5's fragment parser drops `html`,
// `head` and `body` tags with their attributes, which a page that inserts the HTML keeps.
const rawTag = /<\/?(?<name>[a-z][^\s/>]*)/giu;

const safeHtml = (html: string) => {
  for (const { groups } of html.matchAll(rawTag)) {
    if (!htmlElements.has(groups?.name?.toLowerCase() ?? "")) {
      return false;
    }
  }

  const pending: DefaultTreeAdapterTypes.ChildNode[] = [
    ...parseFragment(html).childNodes,
  ];

  while (pending.length) {
    const node = pending.pop();

    if (node && "tagName" in node) {
      if (
        !htmlElements.has(node.tagName) ||
        node.attrs.some(
          ({ name, value }) =>
            !htmlAttributes.has(name) ||
            ((name === "href" || name === "src") && isUnsafeTarget(value))
        )
      ) {
        return false;
      }

      pending.push(...node.childNodes);
    }
  }

  return true;
};

const safeToken = (token: Token) => {
  if (token.type === "html") {
    return safeHtml(token.raw);
  }

  return !(
    (token.type === "link" || token.type === "image") &&
    isUnsafeTarget(token.href)
  );
};

const readsSafely = (markdown: string, gfm: boolean) => {
  let safe = true;

  const tokens = reader.lexer(markdown, {
    gfm,
    tokenizer: new MailTokenizer(),
  });

  reader.walkTokens(tokens, (token) => {
    safe &&= safeToken(token);
  });

  return safe;
};

/**
 * Whether marked, with GFM on and off, reads `markdown` without script targets and without HTML
 * beyond the plain elements mdream writes. It is the last check of every conversion. Markdown
 * that marked cannot read, such as thousands of nested quotation markers, counts as unsafe.
 */
export const isSafeMarkdown = (markdown: string) => {
  try {
    // GFM and plain CommonMark read some text differently, such as a bare address.
    return readsSafely(markdown, true) && readsSafely(markdown, false);
  } catch {
    return false;
  }
};

/**
 * The Markdown of a received HTML mail body. If the conversion throws, including in a plugin
 * passed in `options`, or writes Markdown that `isSafeMarkdown` rejects, the result is the
 * body's text from `htmlToText`, escaped as Markdown.
 */
export const htmlMailMarkdown = (
  html: string,
  options: MailMarkdownOptions = {}
) => {
  const input = wellFormed(html);
  const fallback = () => wellFormed(plainMarkdown(htmlToText(input)));

  // Character references can write controls again, so the output is cleaned as well.
  try {
    const markdown = wellFormed(
      convert(applyLinkPolicy(input, options.suspiciousLinks), options)
    );

    return isSafeMarkdown(markdown) ? markdown : fallback();
  } catch {
    return fallback();
  }
};

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const quoteMarker = /[ \t]*>[ \t]?/uy;

/** How many `>` markers a line starts with, and the line after them. */
const quoteLevel = (line: string) => {
  let level = 0;
  let at = 0;

  quoteMarker.lastIndex = 0;

  while (quoteMarker.test(line)) {
    level += 1;
    at = quoteMarker.lastIndex;
  }

  return { level, rest: line.slice(at) };
};

/**
 * Text as HTML that shows it as written: blank lines separate paragraphs, every other line break
 * stays, and lines starting with `>` are a quotation, nested by their number of markers. Nothing
 * else is interpreted, so a reply typed between quoted lines stays the author's text.
 */
const textHtml = (lines: readonly string[]) => {
  let html = "";
  let block: string[] = [];
  let depth = 0;

  const flush = () => {
    if (block.length) {
      html += `<p>${block.map(escapeHtml).join("<br>")}</p>`;
      block = [];
    }
  };

  for (const line of lines) {
    const { level, rest } = quoteLevel(line);

    if (level !== depth) {
      flush();
      html +=
        level > depth
          ? "<blockquote>".repeat(level - depth)
          : "</blockquote>".repeat(depth - level);
      depth = level;
    }

    if (rest.trim()) {
      block.push(rest);
    } else {
      flush();
    }
  }

  flush();

  return html + "</blockquote>".repeat(depth);
};

/**
 * The Markdown of a received plain-text mail body, converted like an HTML mail of the same text.
 * Markdown punctuation in it stays text.
 */
export const textMailMarkdown = (
  text: string,
  options: MailMarkdownOptions = {}
) =>
  htmlMailMarkdown(
    textHtml(text.replaceAll(/\r\n?/gu, "\n").split("\n")),
    options
  );
