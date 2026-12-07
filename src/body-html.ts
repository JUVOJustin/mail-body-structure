import { parse, parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

import {
  isBodyTag,
  safeDimension,
  safeImage,
  safeLink,
  safeQuoteSource,
} from "./body-document.ts";
import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";
import { attribution } from "./conventions.ts";
import { isSignatureElement, isTrailingSignature } from "./html.ts";
import { isMailCitation } from "./mail-citation.ts";
import { mentionFromLink } from "./mentions.ts";

type HtmlElement = DefaultTreeAdapterTypes.Element;

type HtmlNode = DefaultTreeAdapterTypes.ChildNode;

const omit = new Set([
  "script",
  "style",
  "head",
  "title",
  "template",
  "iframe",
  "object",
  "embed",
  "noscript",
  "textarea",
  "select",
]);

const blockTags = new Set([
  "p",
  "div",
  "br",
  "hr",
  "blockquote",
  "signature",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "pre",
  "li",
  "tr",
  "td",
  "th",
  "caption",
  "table",
  "ul",
  "ol",
]);

const aliases = new Map<string, BodyTag>([
  ["b", "strong"],
  ["i", "em"],
  ["del", "s"],
  ["strike", "s"],
  ["ins", "u"],
  ["article", "div"],
  ["section", "div"],
  ["header", "div"],
  ["footer", "div"],
  ["main", "div"],
  ["address", "div"],
]);

export const asciiWhitespace = /[\t\n\f\r ]+/gu;
const activator = /(?:^|[\s([{“‘„])(?<prefix>[@+])$/u;
const integer = /^-?\d+$/u;

const attr = (node: HtmlElement, name: string) =>
  node.attrs.find((attribute) => attribute.name === name)?.value;

const element = (tag: BodyTag): BodyElement => ({
  children: [],
  tag,
  type: "element",
});

const emptyCss: ReadonlyMap<string, string> = new Map();

const cssDeclarations = (style: string | undefined) => {
  if (!style) {
    return emptyCss;
  }

  const values = new Map<string, string>();

  for (const declaration of style.split(";")) {
    const separator = declaration.indexOf(":");

    if (separator > 0) {
      values.set(
        declaration.slice(0, separator).trim().toLowerCase(),
        declaration
          .slice(separator + 1)
          .replace(/\s*!important\s*$/iu, "")
          .trim()
          .toLowerCase()
      );
    }
  }

  return values;
};

const numeric = (value: string | undefined, min: number, max: number) => {
  if (value !== undefined && integer.test(value.trim())) {
    const n = Number(value);

    if (Number.isSafeInteger(n) && n >= min && n <= max) {
      return n;
    }
  }
};

const readDimensions = (
  result: BodyAttributes,
  node: HtmlElement,
  css: ReadonlyMap<string, string>
) => {
  const width =
    safeDimension(css.get("width")) ?? safeDimension(attr(node, "width"));

  const height =
    safeDimension(css.get("height")) ?? safeDimension(attr(node, "height"));

  if (width !== undefined) {
    result.width = width;
  }

  if (height !== undefined) {
    result.height = height;
  }
};

const readCell = (result: BodyAttributes, node: HtmlElement, tag: BodyTag) => {
  const rowSpan = numeric(attr(node, "rowspan"), 0, 65_534);
  const colSpan = numeric(attr(node, "colspan"), 1, 1000);

  if (rowSpan !== undefined) {
    result.rowSpan = rowSpan;
  }

  if (colSpan !== undefined) {
    result.colSpan = colSpan;
  }

  const vAlign = attr(node, "valign")?.trim().toLowerCase();

  if (
    vAlign === "top" ||
    vAlign === "middle" ||
    vAlign === "bottom" ||
    vAlign === "baseline"
  ) {
    result.vAlign = vAlign;
  }

  const scope = attr(node, "scope")?.toLowerCase();

  if (
    tag === "th" &&
    (scope === "col" ||
      scope === "row" ||
      scope === "colgroup" ||
      scope === "rowgroup")
  ) {
    result.scope = scope;
  }
};

const readQuotation = (result: BodyAttributes, node: HtmlElement) => {
  const cite = safeQuoteSource(attr(node, "cite") ?? "");

  if (cite) {
    result.cite = cite;
  }

  if (
    attr(node, "class")?.split(/\s+/u).includes("gmail_quote") ||
    isMailCitation(node) ||
    cite?.toLowerCase().startsWith("mid:")
  ) {
    result.replyHistory = true;
  }
};

const readTable = (result: BodyAttributes, node: HtmlElement) => {
  for (const key of ["cellPadding", "cellSpacing", "border"] as const) {
    const n = numeric(attr(node, key.toLowerCase()), 0, 65_535);

    if (n !== undefined) {
      result[key] = n;
    }
  }
};

const readAlignment = (
  result: BodyAttributes,
  node: HtmlElement,
  tag: BodyTag,
  css: ReadonlyMap<string, string>
) => {
  if (["td", "th", "p", "table", "div"].includes(tag)) {
    const align = css.get("text-align") ?? attr(node, "align")?.toLowerCase();

    if (align === "left" || align === "right" || align === "center") {
      result.align = align;
    }
  }
};

const describeAttributes = (
  node: HtmlElement,
  tag: BodyTag,
  css: ReadonlyMap<string, string>
) => {
  const result: BodyAttributes = {};

  if (["img", "table", "td", "th"].includes(tag)) {
    readDimensions(result, node, css);
  }

  if (tag === "img") {
    const src = safeImage(attr(node, "src") ?? "");
    const alt = attr(node, "alt");

    if (src) {
      result.src = src;
    }

    if (alt !== undefined) {
      result.alt = alt;
    }
  } else if (tag === "a") {
    const href = safeLink(attr(node, "href") ?? "");

    if (href) {
      result.href = href;
    }
  } else if (tag === "td" || tag === "th") {
    readCell(result, node, tag);
  } else if (tag === "table") {
    readTable(result, node);
  } else if (tag === "blockquote") {
    readQuotation(result, node);
  } else if (tag === "ol") {
    const start = numeric(attr(node, "start"), -2_147_483_648, 2_147_483_647);

    if (start !== undefined) {
      result.start = start;
    }
  }

  readAlignment(result, node, tag, css);

  return result;
};

// Scope each search to this table's row groups. A nested data table keeps its own semantics.
const layoutTable = (table: HtmlElement) => {
  const role = attr(table, "role")?.trim().toLowerCase();

  if (role) {
    return role === "presentation" || role === "none";
  }

  if (
    attr(table, "border") !== "0" ||
    attr(table, "cellspacing") !== "0" ||
    !attr(table, "width")
  ) {
    return false;
  }

  let visualContent = false;
  let rows = 0;
  let singleColumn = true;
  const stack = [...table.childNodes];

  while (stack.length) {
    const node = stack.pop();

    if (!node || !("tagName" in node)) {
      continue;
    }

    if (node.tagName === "tr") {
      rows += 1;
      singleColumn &&=
        node.childNodes.filter(
          (child) => "tagName" in child && child.tagName === "td"
        ).length <= 1;
    }

    if (["caption", "thead", "th"].includes(node.tagName)) {
      return false;
    }

    if (
      node.tagName === "table" ||
      node.tagName === "img" ||
      /^h[1-6]$/u.test(node.tagName)
    ) {
      visualContent = true;
    } else {
      for (const child of node.childNodes) {
        stack.push(child);
      }
    }
  }

  return visualContent && (rows === 1 || singleColumn);
};

const isGmailAttribution = (sibling: HtmlNode) =>
  ("value" in sibling && !sibling.value.trim()) ||
  sibling.nodeName === "#comment" ||
  ("tagName" in sibling &&
    attr(sibling, "class")?.split(/\s+/u).includes("gmail_attr"));

const semanticTag = (node: HtmlElement) => {
  // Gmail places the real quotation inside an attributed quote wrapper.
  if (
    node.tagName === "blockquote" &&
    node.parentNode &&
    "tagName" in node.parentNode &&
    node.parentNode.tagName === "div" &&
    attr(node.parentNode, "class")?.split(/\s+/u).includes("gmail_quote") &&
    node.parentNode.childNodes.every(
      (sibling) => sibling === node || isGmailAttribution(sibling)
    )
  ) {
    return "div";
  }

  if (node.attrs.length) {
    if (isSignatureElement((name) => attr(node, name))) {
      return "signature";
    }

    if (attr(node, "class")?.split(/\s+/u).includes("gmail_quote")) {
      return "blockquote";
    }
  }

  return (
    aliases.get(node.tagName) ??
    (isBodyTag(node.tagName) && node.tagName !== "signature"
      ? node.tagName
      : undefined)
  );
};

const inlineStyles = (css: ReadonlyMap<string, string>, tag?: BodyTag) => {
  const result: BodyTag[] = [];

  if (
    tag !== "strong" &&
    /^(?:bold(?:er)?|[6-9]00)$/u.test(css.get("font-weight") ?? "")
  ) {
    result.push("strong");
  }

  if (
    tag !== "em" &&
    /^(?:italic|oblique)$/u.test(css.get("font-style") ?? "")
  ) {
    result.push("em");
  }

  const decoration =
    css.get("text-decoration-line") ?? css.get("text-decoration") ?? "";

  if (tag !== "s" && decoration.split(/\s+/u).includes("line-through")) {
    result.push("s");
  }

  if (tag !== "u" && decoration.split(/\s+/u).includes("underline")) {
    result.push("u");
  }

  return result;
};

interface Visit {
  node: HtmlNode;
  output: BodyNode[];
  pre: boolean;
  literal: boolean;
  anchor?: Anchor;
  marks?: BodyTag[];
}

interface Anchor {
  source: HtmlElement;
  node: BodyElement;
  prefix: string;
  opaque: boolean;
}

interface Close {
  boundary: boolean;
  link?: Anchor;
}

const finishAnchor = (anchor: Anchor) => {
  if (anchor.opaque) {
    return;
  }

  const pieces: string[] = [];
  const stack = anchor.node.children.toReversed();

  while (stack.length) {
    const item = stack.pop();

    if (!item) {
      continue;
    }

    if (item.type === "text") {
      pieces.push(item.value);
    } else if (blockTags.has(item.tag) || item.tag === "img") {
      return;
    } else {
      for (let i = item.children.length - 1; i >= 0; i -= 1) {
        stack.push(item.children[i]);
      }
    }
  }

  const label = pieces.join("");
  const href = attr(anchor.source, "href") ?? "";

  const prefix =
    /^mailto:/iu.test(href) && !/^\s|^[@+]/u.test(label)
      ? (activator.exec(anchor.prefix)?.groups?.prefix ?? "")
      : "";

  const mention = mentionFromLink(prefix + label, href, {
    zammadUserId: attr(anchor.source, "data-mention-user-id"),
  });

  if (mention) {
    anchor.node.attributes ??= {};
    anchor.node.attributes.mention = mention;
  }
};

const normalizeSignatures = (root: MailBodyDocument) => {
  // Read backwards within each quotation, retaining only enough following text for the attribution recognizer.
  const pending: (BodyNode | { restore: string })[] = [...root.children];
  let following = "";

  while (pending.length) {
    const node = pending.pop();

    if (!node) {
      continue;
    }

    if ("restore" in node) {
      following = node.restore;
    } else if (node.type === "text") {
      following = (node.value + following).slice(0, 2048);
    } else {
      if (node.tag === "signature" && !isTrailingSignature(following)) {
        node.tag = "div";
      }

      if (node.tag === "blockquote") {
        pending.push({ restore: `> ${following.slice(0, 2046)}` });
        following = "";
      } else if (blockTags.has(node.tag)) {
        following = `\n${following.slice(0, 2047)}`;
      }

      for (const child of node.children) {
        pending.push(child);
      }
    }
  }
};

interface ImportState {
  tail: string;
  hasSignature: boolean;
  hasDelimiter: boolean;
  dividers: Set<BodyElement>;
  pending: (Visit | Close)[];
}

const isHidden = (node: HtmlElement, css: ReadonlyMap<string, string>) =>
  attr(node, "hidden") !== undefined ||
  attr(node, "aria-hidden")?.toLowerCase() === "true" ||
  css.get("display") === "none" ||
  css.get("visibility") === "hidden" ||
  css.get("mso-hide") === "all";

// Apple Mail puts the attribution in a separate block just before its quoted reply.
const isAttributionBlock = (node: BodyNode | undefined) => {
  if (node?.type !== "element" || (node.tag !== "div" && node.tag !== "p")) {
    return false;
  }

  const pending = node.children.toReversed();
  let text = "";

  while (pending.length) {
    const child = pending.pop();

    if (child?.type === "text") {
      text += child.value;

      if (text.length > 2048) {
        return false;
      }
    } else if (child?.tag === "br") {
      text += "\n";
    } else if (
      child?.tag === "a" ||
      child?.tag === "em" ||
      child?.tag === "strong"
    ) {
      for (let i = child.children.length - 1; i >= 0; i -= 1) {
        pending.push(child.children[i]);
      }
    } else {
      return false;
    }
  }

  return attribution.test(text.trim());
};

const takeAttribution = (siblings: BodyNode[], quote: BodyElement) => {
  const index = siblings.findLastIndex(
    (sibling) => sibling.type !== "text" || Boolean(sibling.value.trim())
  );

  if (isAttributionBlock(siblings[index])) {
    quote.children = siblings.splice(index);
  }
};

const appendMarkup = (
  node: HtmlElement,
  tag: BodyTag | undefined,
  css: ReadonlyMap<string, string>,
  destination: BodyNode[]
) => {
  let output = destination;
  let result: BodyElement | undefined;

  if (tag) {
    const sectionTable =
      node.tagName === "table" && (tag === "signature" || tag === "blockquote");

    if (sectionTable) {
      const section = element(tag);

      if (tag === "blockquote") {
        section.attributes = { replyHistory: true };
      }

      output.push(section);
      output = section.children;
    }

    result = element(sectionTable ? "table" : tag);

    if (node.attrs.length) {
      const attributes = describeAttributes(node, result.tag, css);

      if (result.tag === "table" && layoutTable(node)) {
        attributes.role = "presentation";
      }

      if (Object.keys(attributes).length) {
        result.attributes = attributes;
      }
    }

    if (result.tag === "blockquote" && isMailCitation(node)) {
      takeAttribution(output, result);
    }

    output.push(result);
    output = result.children;
  }

  return { output, result };
};

const inheritedMarks = (
  marks: BodyTag[] | undefined,
  css: ReadonlyMap<string, string>,
  tag?: BodyTag
) => {
  const inherited = marks?.filter((mark) => mark !== tag);

  if (!css.size) {
    return inherited;
  }

  return [...new Set([...(inherited ?? []), ...inlineStyles(css, tag)])];
};

const appendText = (entry: Visit, text: string) => {
  let { output } = entry;

  for (const tag of entry.marks ?? []) {
    const mark = element(tag);
    output.push(mark);
    output = mark.children;
  }

  output.push({ type: "text", value: text });
};

const isReplyDivider = (node: HtmlElement) =>
  node.tagName === "div" &&
  /^(?:x_)*divRplyFwdMsg$/iu.test(attr(node, "id") ?? "");

const endsWord = (tag?: BodyTag) =>
  tag !== undefined && (blockTags.has(tag) || tag === "img" || tag === "code");

const importElement = (node: HtmlElement, entry: Visit, state: ImportState) => {
  const css = cssDeclarations(attr(node, "style"));

  if (node.attrs.length && isHidden(node, css)) {
    if (entry.anchor) {
      entry.anchor.opaque = true;
    }

    return;
  }

  let link: Anchor | undefined;
  const tag = semanticTag(node);
  const pre = entry.pre || tag === "pre";
  const literal = entry.literal || pre || tag === "code";

  if (literal && entry.anchor) {
    entry.anchor.opaque = true;
  }

  const { output, result } = appendMarkup(node, tag, css, entry.output);

  if (result?.tag === "a" && !literal) {
    link = { node: result, opaque: false, prefix: state.tail, source: node };
  }

  if (result && isReplyDivider(node)) {
    state.dividers.add(result);
  }

  if (tag === "signature") {
    state.hasSignature = true;
  }

  const boundary = endsWord(tag);

  if (boundary) {
    state.tail = "";
  }

  if (boundary || link) {
    state.pending.push({ boundary, link });
  }

  const marks = inheritedMarks(entry.marks, css, tag);

  for (let index = node.childNodes.length - 1; index >= 0; index -= 1) {
    state.pending.push({
      anchor: link ?? entry.anchor,
      literal,
      marks,
      node: node.childNodes[index],
      output,
      pre,
    });
  }
};

// A complete message can contain metadata in its head. Fragments keep parse5's contextual recovery.
const bodyChildren = (value: string): HtmlNode[] => {
  if (!/^\s*(?:<!doctype\s+html\b|<(?:html|head)\b)/iu.test(value)) {
    return parseFragment(value).childNodes;
  }

  const html = parse(value).childNodes.find(
    (node) => "tagName" in node && node.tagName === "html"
  );

  if (html && "tagName" in html) {
    const body = html.childNodes.find(
      (node) => "tagName" in node && node.tagName === "body"
    );

    if (body && "tagName" in body) {
      return body.childNodes;
    }
  }

  return [];
};

const separatorLine = /^--[ \u00A0]$/u;

const signatureLine = (first?: BodyNode, next?: BodyNode) =>
  first?.type === "text" &&
  /^--[ \u00A0]$/u.test(first.value) &&
  (!next || (next.type === "element" && next.tag === "br"));

const startsSignature = (node: BodyNode, next?: BodyNode) => {
  if (node.type === "text") {
    return signatureLine(node, next);
  }

  if (node.tag !== "p" && node.tag !== "div") {
    return false;
  }

  return signatureLine(node.children[0], node.children[1]);
};

const newSection = (tag: "blockquote" | "signature", children: BodyNode[]) => {
  const section = element(tag);

  if (tag === "blockquote") {
    section.attributes = { replyHistory: true };
  }

  children.push(section);

  return section.children;
};

// An Outlook reply divider starts history at its sibling position. A signature ends when the
// next explicit quotation starts. Both markers keep attachments, markup and nested history.
const groupSiblings = (nodes: BodyNode[], dividers: Set<BodyElement>) => {
  const result: BodyNode[] = [];
  let history = result;
  let lineStart = true;
  let signature: BodyNode[] | undefined;

  for (const [index, node] of nodes.entries()) {
    if (node.type === "element" && dividers.delete(node)) {
      history = newSection("blockquote", history);
      signature = undefined;
    } else if (node.type === "element" && node.tag === "blockquote") {
      signature = undefined;
    } else if (
      !signature &&
      (node.type === "element" || lineStart) &&
      startsSignature(node, nodes[index + 1])
    ) {
      signature = newSection("signature", history);
    }

    (signature ?? history).push(node);
    lineStart =
      node.type === "element"
        ? blockTags.has(node.tag)
        : lineStart && !node.value.trim();
  }

  return result;
};

const sectionContainers = new Set(["div", "blockquote", "li", "td", "th"]);

const groupBoundaries = (
  root: MailBodyDocument,
  dividers: Set<BodyElement>
) => {
  const pending: (MailBodyDocument | BodyElement)[] = [root];

  while (pending.length) {
    const parent = pending.pop();

    if (
      !parent ||
      (parent.type === "element" &&
        (parent.tag === "signature" ||
          parent.tag === "pre" ||
          parent.tag === "code"))
    ) {
      continue;
    }

    if (parent.type === "document" || sectionContainers.has(parent.tag)) {
      parent.children = groupSiblings(parent.children, dividers);
    }

    for (const child of parent.children) {
      if (child.type === "element") {
        pending.push(child);
      }
    }
  }
};

export const parseBodyHtml = (value: string): MailBodyDocument => {
  const document: MailBodyDocument = { children: [], type: "document" };

  const pending: (Visit | Close)[] = bodyChildren(value)
    .toReversed()
    .map((node) => ({
      literal: false,
      node,
      output: document.children,
      pre: false,
    }));

  const state: ImportState = {
    dividers: new Set(),
    hasDelimiter: false,
    hasSignature: false,
    pending,
    tail: "",
  };

  while (pending.length) {
    const entry = pending.pop();

    if (!entry) {
      continue;
    }

    if ("boundary" in entry) {
      if (entry.link) {
        finishAnchor(entry.link);
      }

      if (entry.boundary) {
        state.tail = "";
      }

      continue;
    }

    const { node } = entry;

    if ("value" in node) {
      const text = entry.pre
        ? node.value
        : node.value.replaceAll(asciiWhitespace, " ");

      state.hasDelimiter ||= separatorLine.test(text);
      appendText(entry, text);
      state.tail = (state.tail + text).slice(-2);
      continue;
    }

    if (
      !("tagName" in node) ||
      omit.has(node.tagName) ||
      node.namespaceURI !== "http://www.w3.org/1999/xhtml"
    ) {
      continue;
    }

    importElement(node, entry, state);
  }

  if (state.dividers.size || state.hasDelimiter) {
    groupBoundaries(document, state.dividers);
  }

  if (state.hasSignature) {
    normalizeSignatures(document);
  }

  return document;
};
