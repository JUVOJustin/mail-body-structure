import { parse, parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

import {
  isBodyTag,
  safeDimension,
  safeImage,
  safeLink,
  safeQuoteSource,
  signatureLinkReference,
} from "./body-document.ts";
import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";
import { attribution } from "./conventions.ts";
import {
  isForwardCitation,
  isGmailForward,
  isGmailInterleaved,
  isGmailReplyQuote,
  isGmailWrapper,
  isMarkedAttribution,
  isOutlookDivider,
  isYahooForward,
  isYahooQuote,
  previousElement,
} from "./html-evidence.ts";
import { isSignatureElement, isTrailingSignature } from "./html.ts";
import { shownInCard, threadAuthorName } from "./layout-thread.ts";
import { layoutSignatures } from "./layout.ts";
import { isMailCitation } from "./mail-citation.ts";
import { mentionFromLink } from "./mentions.ts";
import { visibleCards } from "./parse-sections.ts";
import { ownerOf } from "./sender-words.ts";
import { certainEnd } from "./signature-core.ts";
import { semanticSignatureStart } from "./signature-evidence.ts";
import { isProjectedImage, signatureLinkText } from "./signature-links.ts";
import { knownThreadFooter } from "./thread-footer.ts";
import type { MailParseContext } from "./thread.ts";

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
          .replace(/!important\s*$/iu, "")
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

// A forwarded message keeps its quotation without becoming history.
const historyCitation = (node: HtmlElement) =>
  (isMailCitation(node) && !isForwardCitation(node)) || isGmailReplyQuote(node);

const readQuotation = (result: BodyAttributes, node: HtmlElement) => {
  const cite = safeQuoteSource(attr(node, "cite") ?? "");

  if (cite) {
    result.cite = cite;
  }

  if (
    isGmailWrapper(node) ||
    isYahooQuote(node) ||
    historyCitation(node) ||
    (cite?.toLowerCase().startsWith("mid:") && !isForwardCitation(node))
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

// Gmail and Yahoo wrap the attribution and the quoted reply in one block. A
// forwarded message in the same wrapper stays an ordinary block.
const wrapperTag = (node: HtmlElement) => {
  if (isGmailWrapper(node)) {
    return isGmailForward(node) || isGmailInterleaved(node)
      ? "div"
      : "blockquote";
  }

  if (isYahooQuote(node)) {
    return isYahooForward(node) ? "div" : "blockquote";
  }
};

const semanticTag = (node: HtmlElement) => {
  // Gmail places the real quotation inside an attributed quote wrapper.
  if (
    node.tagName === "blockquote" &&
    node.parentNode &&
    "tagName" in node.parentNode &&
    isGmailWrapper(node.parentNode) &&
    !isGmailForward(node.parentNode) &&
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

    const wrapper = wrapperTag(node);

    if (wrapper) {
      return wrapper;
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

// Thunderbird and Gmail mark their attribution blocks, so any language
// qualifies. A hidden block leaves no output, so it marks nothing.
const markedAttribution = (quote: HtmlElement) => {
  const before = previousElement(quote);

  return (
    before !== undefined &&
    isMarkedAttribution(before) &&
    !isHidden(before, cssDeclarations(attr(before, "style")))
  );
};

const takeAttribution = (
  siblings: BodyNode[],
  quote: BodyElement,
  marked: boolean
) => {
  const index = siblings.findLastIndex(
    (sibling) => sibling.type !== "text" || Boolean(sibling.value.trim())
  );

  const last = siblings[index];

  if (
    (marked && last?.type === "element" && last.tag === "div") ||
    isAttributionBlock(last)
  ) {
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

    if (result.tag === "blockquote" && historyCitation(node)) {
      takeAttribution(output, result, markedAttribution(node));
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

// Word-based Outlook wraps its bordered header in a block; the outer one starts the history.
const isReplyDivider = (node: HtmlElement) =>
  isOutlookDivider(node) &&
  !(
    node.parentNode &&
    "tagName" in node.parentNode &&
    isOutlookDivider(node.parentNode)
  );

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

// Only the trailing authored region is eligible. Keep the original subtrees for the
// AST; the projected text is evidence for choosing a sibling boundary.
const protectedFooterTags = new Set([
  "blockquote",
  "signature",
  "pre",
  "code",
  "caption",
  "thead",
  "th",
  "ol",
  "ul",
]);

const whitespaceNode = (node: BodyNode) =>
  node.type === "text" && !node.value.trim();

interface FooterBudget {
  nodes: number;
  explicit: boolean;
  /** Keep original link targets, and leave out what has no comparable text. */
  reference?: boolean;
  /** Also keep the formatting that changes what a row says. */
  exact?: boolean;
}

const footerLabel = (
  node: BodyElement,
  label: string,
  { exact, reference }: FooterBudget
) => {
  if (node.tag === "hr") {
    return "\n────\n";
  }

  if (node.tag === "strong") {
    return `**${label}**`;
  }

  if (node.tag === "em") {
    return `*${label}*`;
  }

  if (node.tag === "s" && exact) {
    return label.replaceAll(/\S(?:[^\n]*\S)?/gu, "~~$&~~");
  }

  if (node.tag === "a") {
    const href = node.attributes?.href ?? "";

    return reference
      ? signatureLinkReference(label, href)
      : signatureLinkText(label, href);
  }

  return blockTags.has(node.tag) ? `\n${label}\n` : label;
};

// Icon-and-value rows are common in contact cards. A row of ordinary data cells
// is a barrier unless the sender marked the table as presentational.
const footerRow = (
  node: BodyElement,
  layout: boolean,
  parts: readonly string[]
) => {
  const values: string[] = [];

  for (const [i, child] of node.children.entries()) {
    if (child.type === "element" && child.tag === "td") {
      values.push(parts[i].trim());
    }
  }

  if (values.length === 2 && /^[☎☏✉📞📱📧🌐]\uFE0F?$/u.test(values[0])) {
    return `\n${values.join(" ")}\n`;
  }

  if (
    !layout &&
    values.filter((value) => !isProjectedImage(value)).length > 1
  ) {
    return;
  }

  return `\n${parts.join("")}\n`;
};

// An image in the footer text. Its declared size rides along in the target's fragment, so the
// layout pass can tell a logo from a screenshot.
const projectedImage = ({ width, height }: BodyAttributes) =>
  Number.isInteger(width) && Number.isInteger(height)
    ? `![image](cid:image#size=${width}x${height})`
    : "![image](cid:image)";

const footerProjection = (
  node: BodyNode,
  remaining: FooterBudget,
  depth = 0,
  inLayoutTable = false
): string | undefined => {
  remaining.nodes -= 1;

  if (remaining.nodes < 0 || depth > 32) {
    return;
  }

  if (node.type === "text") {
    return node.value.length <= 2048 ? node.value : undefined;
  }

  if (protectedFooterTags.has(node.tag)) {
    remaining.explicit ||= node.tag === "signature";

    return;
  }

  if (node.tag === "img") {
    if (remaining.reference) {
      return;
    }

    return node.attributes?.src ? ` ${projectedImage(node.attributes)} ` : "";
  }

  if (node.tag === "br") {
    return "\n";
  }

  const layout =
    node.tag === "table"
      ? node.attributes?.role === "presentation"
      : inLayoutTable;

  const parts: string[] = [];

  for (const child of node.children) {
    const part = footerProjection(child, remaining, depth + 1, layout);

    if (part === undefined) {
      return;
    }

    parts.push(part);
  }

  return node.tag === "tr"
    ? footerRow(node, layout, parts)
    : footerLabel(node, parts.join(""), remaining);
};

const footerReference = (
  nodes: BodyNode[],
  start: number,
  end: number,
  prefix: string[],
  context: MailParseContext
) => {
  const budget = { explicit: false, nodes: 1024, reference: true };
  const chunks: string[] = [];

  for (let i = start; i < end; i += 1) {
    const part = footerProjection(nodes[i], budget);

    if (part === undefined) {
      return false;
    }

    chunks.push(part);
  }

  const rows = chunks
    .join("")
    .split("\n")
    .filter((line) => line.trim());

  const lines = [...prefix, ...rows];

  return knownThreadFooter(lines, prefix.length, lines.length, context);
};

interface FooterProjection {
  /** The lines with their link targets, as the conversation holds them. */
  exact: string[];
  floor: number;
  lines: string[];
  starts: (number | undefined)[];
}

// The pieces of a node with original link targets, one per piece of its footer text. An image,
// or a link that no text can spell, leaves the node without a comparable row.
const exactPieces = (node: BodyNode, count: number) => {
  const pieces = footerProjection(node, {
    exact: true,
    explicit: false,
    nodes: 1024,
    reference: true,
  })?.split("\n");

  return pieces?.length === count
    ? pieces
    : Array.from({ length: count }, () => "\u0000");
};

const projectFooterSiblings = (
  nodes: BodyNode[],
  start: number,
  end: number
): FooterProjection | undefined => {
  const lines = [""];
  const exact = [""];
  const starts: (number | undefined)[] = [];
  let floor = 0;
  const budget = { explicit: false, nodes: 1024 };

  for (let i = start; i < end; i += 1) {
    const node = nodes[i];
    const part = footerProjection(node, budget);

    if (part === undefined) {
      if (budget.nodes < 0) {
        return;
      }

      lines.push("");
      exact.push("");
      floor = lines.length - 1;
      continue;
    }

    let first = true;
    const pieces = part.split("\n");
    const exactParts = exactPieces(node, pieces.length);

    for (const [j, piece] of pieces.entries()) {
      // Nested containers can contribute many consecutive visual breaks. One
      // blank line records the paragraph boundary without exhausting the lookback.
      if (j && !(lines.at(-1) === "" && lines.at(-2) === "")) {
        lines.push("");
        exact.push("");
      }

      const line = lines.length - 1;

      if (piece.trim() && first) {
        if (!lines[line].trim()) {
          starts[line] = i;
        }

        first = false;
      }

      lines[line] += piece;
      exact[line] += exactParts[j];
    }
  }

  return budget.explicit ? undefined : { exact, floor, lines, starts };
};

// The layout pass for rich text that the card rules leave alone: the last marks, when they
// reach the end of the text, become one signature. It stays visible unless the reader was
// already shown every row of it.
const layoutCandidate = (
  { exact, floor, lines }: FooterProjection,
  context: MailParseContext
) => {
  if (context.layout === false) {
    return;
  }

  const marks = layoutSignatures({
    from: context.from,
    history: () => false,
    lines,
    open: (i) => i >= floor,
    shownBefore: shownInCard(exact, context, visibleCards),
    thread: context.thread,
  });

  let first = marks.length - 1;

  if (first < 0 || lines.slice(marks[first].end).some((line) => line.trim())) {
    return;
  }

  while (first > 0 && marks[first - 1].end === marks[first].start) {
    first -= 1;
  }

  return {
    signatureEvidence: marks
      .slice(first)
      .find(({ signatureEvidence }) => signatureEvidence)?.signatureEvidence,
    start: marks[first].start,
  };
};

// A rich body holds one signature element. When rows below the card's last contact, address,
// notice or logo belong to it, one of them can be typed, so the element stays visible.
const certainCard = <
  T extends { start: number; end: number; signatureEvidence?: string },
>(
  lines: readonly string[],
  card: T | undefined,
  context: MailParseContext
) => {
  const from = context.from ?? context.thread?.from;

  if (!card || card.signatureEvidence) {
    return card;
  }

  const owner = from
    ? ownerOf(from, threadAuthorName(context.thread))
    : undefined;

  return certainEnd(lines, card.start, card.end, owner) < card.end
    ? { ...card, signatureEvidence: "layout" as const }
    : card;
};

const markFooterSiblings = (
  nodes: BodyNode[],
  start: number,
  end: number,
  context: MailParseContext
) => {
  const projection = projectFooterSiblings(nodes, start, end);

  if (!projection) {
    return;
  }

  const { exact, floor, lines, starts } = projection;

  const corroborate =
    !floor &&
    context.thread?.confirmedFooters?.size &&
    nodes.slice(0, start).every(whitespaceNode)
      ? (at: number) => {
          const index = starts[at];

          return (
            index !== undefined &&
            footerReference(nodes, index, end, lines.slice(0, at), context)
          );
        }
      : undefined;

  const candidate =
    certainCard(
      // The rows with their link targets, where a row has comparable ones.
      lines.map((line, i) => (exact[i]?.includes("\u0000") ? line : exact[i])),
      semanticSignatureStart(
        lines,
        lines.findLastIndex((line) => line.trim()) + 1,
        floor,
        context.from ?? context.thread?.from,
        corroborate
      ),
      context
    ) ?? layoutCandidate(projection, context);

  const index = candidate && starts[candidate.start];

  if (candidate && index !== undefined) {
    const signature = element("signature");

    if (candidate.signatureEvidence) {
      signature.attributes = { signatureEvidence: candidate.signatureEvidence };
    }

    signature.children = nodes.splice(index, end - index, signature);

    return { index, signature };
  }
};

const splitFooterParagraph = (
  nodes: BodyNode[],
  index: number,
  paragraph: BodyElement,
  context: MailParseContext
) => {
  const { children } = paragraph;

  const result = markFooterSiblings(
    children,
    Math.max(0, children.length - 128),
    children.length,
    context
  );

  if (!result) {
    return;
  }

  children.splice(result.index);
  result.signature.children = [
    { ...paragraph, children: result.signature.children },
  ];
  nodes.splice(index + 1, 0, result.signature);
};

export const detectRichSignature = (
  document: MailBodyDocument,
  source: string,
  context: MailParseContext = {}
) => {
  // Two distinct channels always include an email or a website. Entities may encode either.
  if (!/(?:[@＠&]|:\/\/|：／／|www[.．])/iu.test(source)) {
    return document;
  }

  let nodes = document.children;

  while (nodes.length) {
    let end = nodes.length;

    while (end > 0) {
      const node = nodes[end - 1];

      if (
        !whitespaceNode(node) &&
        !(node.type === "element" && node.attributes?.replyHistory)
      ) {
        break;
      }

      end -= 1;
    }

    let start = Math.max(0, end - 128);

    while (start < end && whitespaceNode(nodes[start])) {
      start += 1;
    }

    const only = nodes[start];

    if (end === start + 1 && only?.type === "element" && only.tag === "div") {
      nodes = only.children;
      continue;
    }

    if (end === start + 1 && only?.type === "element" && only.tag === "p") {
      // A single paragraph can hold the whole email with BR-separated lines.
      // Split its content into paragraphs on either side of the signature boundary.
      splitFooterParagraph(nodes, start, only, context);
    } else {
      markFooterSiblings(nodes, start, end, context);
    }

    break;
  }

  return document;
};

export const parseBodyHtml = (
  value: string,
  context?: MailParseContext
): MailBodyDocument => {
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

  return detectRichSignature(document, value, context);
};
