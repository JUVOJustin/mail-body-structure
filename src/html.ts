import { html as markup, parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

import { safeLink, signatureLinkReference } from "./body-document.ts";
import {
  duplicateSignatureSeparator,
  subjectKind,
  sourceLines,
} from "./conventions.ts";
import {
  citesNextQuote,
  isForwardCitation,
  isGmailForward,
  isGmailReplyQuote,
  isGmailWrapper,
  outlookHeaderKind,
  isYahooForward,
  isYahooQuote,
} from "./html-evidence.ts";
import { markTextSignature, startsWithHistory } from "./index.ts";
import { inspectMailLink } from "./link-warning.ts";
import type { MailLinkWarning } from "./link-warning.ts";
import { isMailCitation } from "./mail-citation.ts";
import { mentionFromLink } from "./mentions.ts";
import type { MailMention } from "./mentions.ts";
import { withNestedHistory } from "./nested-history.ts";
import { parseProjectedBody } from "./parse-sections.ts";
import { signatureLinkText } from "./signature-links.ts";
import { lineRanges, textChecksum } from "./structure.ts";
import type {
  MailStructure,
  MailStructureRange,
  MailStructureSource,
} from "./structure.ts";
import type { MailParseContext } from "./thread.ts";

/**
 * The containers mail clients put their signature in: Gmail, Thunderbird, Outlook on the web and
 * the new Outlook (`#Signature`), Apple Mail on iOS and Proton Mail, whose block holds the personal
 * signature and its "Sent with Proton Mail" footer. Attribute lookup accepts either a DOM element or a parser adapter.
 */
export const isSignatureElement = (
  attribute: (name: string) => string | null | undefined
) => {
  const classes = attribute("class")?.split(/\s+/u) ?? [];
  const id = attribute("id") ?? "";

  return (
    classes.includes("gmail_signature") ||
    classes.includes("moz-signature") ||
    classes.some((name) =>
      /^protonmail_signature_block(?:-user|-proton)?$/u.test(name)
    ) ||
    attribute("data-smartmail") === "gmail_signature" ||
    id === "Signature" ||
    id === "AppleMailSignature"
  );
};

/** Uses the start of the suffix to distinguish signatures from embedded content. */
export const isTrailingSignature = (followingText: string) =>
  startsWithHistory(followingText);

interface Segment {
  kind: "text" | "quote" | "history" | "forward" | "signature";
  source?: MailStructureSource;
  text: string;
  mentions: MailMention[];
  evidence?: HtmlEvidence[];
}

type HtmlNode = DefaultTreeAdapterTypes.ChildNode;

interface Boundary {
  kind: "signature" | "quote" | "history" | "forward";
  source?: MailStructureSource;
  nextBoundary: number;
  start: number;
  end: number;
  gmailWrapper: boolean;
  nestedQuotes: number;
}

const ignored = new Set(["script", "style", "head", "title", "template"]);

const blocks = new Set([
  "p",
  "div",
  "li",
  "tr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
]);

interface TextRange {
  start: number;
  end: number;
}

interface HtmlEvidence extends TextRange {
  /** Link-derived text used to score contact fields. */
  replacement?: string;
  /** Historical matching retains the original target as well as the visible text. */
  reference?: string;
}

// Shift sorted ranges after a normalization edit and discard ranges that the edit removes.
const replaceRanges = <Range extends TextRange>(
  text: string,
  ranges: Range[],
  pattern: RegExp,
  replacement: string
) => {
  if (!ranges.length) {
    return text.replace(pattern, replacement);
  }

  let next = 0;
  let retained = 0;
  let delta = 0;

  const retainBefore = (end: number) => {
    while (next < ranges.length && ranges[next].end <= end) {
      const range = ranges[next];
      range.start += delta;
      range.end += delta;
      ranges[retained] = range;
      retained += 1;
      next += 1;
    }
  };

  const result = text.replace(pattern, (match: string, offset: number) => {
    retainBefore(offset);

    while (next < ranges.length && ranges[next].start < offset + match.length) {
      next += 1;
    }

    delta += replacement.length - match.length;

    return replacement;
  });

  retainBefore(text.length);
  ranges.length = retained;

  return result;
};

const replaceText = (part: Segment, pattern: RegExp, replacement: string) => {
  if (part.evidence?.length) {
    replaceRanges(part.text, part.evidence, pattern, replacement);
  }

  part.text = replaceRanges(part.text, part.mentions, pattern, replacement);
};

const normalize = (part: Segment) => {
  replaceText(part, /(?<![ \t])[ \t]+(?=\n)/gu, "");
  replaceText(part, /\n{3,}/gu, "\n\n");

  if (part.mentions.length || part.evidence?.length) {
    const leading = part.text.length - part.text.trimStart().length;

    for (const ranges of [part.mentions, part.evidence ?? []]) {
      for (const range of ranges) {
        range.start -= leading;
        range.end -= leading;
      }
    }
  }

  part.text = part.text.trim();

  return part;
};

// Synthetic containers around an Outlook header and the forwarded message after it.
const forwardRuns = new WeakSet<DefaultTreeAdapterTypes.Element>();
const outlookRuns = new WeakSet<DefaultTreeAdapterTypes.Element>();

const historyCitation = (node: DefaultTreeAdapterTypes.Element) =>
  (isMailCitation(node) && !isForwardCitation(node)) || isGmailReplyQuote(node);

// Client markup decides between reply history and a forwarded message. Other
// quotations stay authored unless the text carries an attribution.
const boundaryKind = (
  node: DefaultTreeAdapterTypes.Element,
  attr: (name: string) => string | undefined
): Pick<Boundary, "kind" | "source"> | undefined => {
  if (forwardRuns.has(node)) {
    return { kind: "forward", source: "outlook-header" };
  }

  if (node.tagName === "blockquote") {
    if (outlookRuns.has(node)) {
      return { kind: "history", source: "outlook-header" };
    }

    if (historyCitation(node)) {
      return {
        kind: "history",
        source: isGmailReplyQuote(node) ? "gmail-quote" : "cite-blockquote",
      };
    }

    return isMailCitation(node)
      ? { kind: "forward", source: "cite-blockquote" }
      : { kind: "quote" };
  }

  // Each attributed quotation inside Gmail's wrapper is a boundary of its own,
  // so an answer typed between two of them stays authored.
  if (isGmailWrapper(node)) {
    return isGmailForward(node)
      ? { kind: "forward", source: "gmail-quote" }
      : { kind: "quote" };
  }

  if (isYahooQuote(node)) {
    return {
      kind: isYahooForward(node) ? "forward" : "history",
      source: "yahoo-quote",
    };
  }

  if (citesNextQuote(node, historyCitation)) {
    return { kind: "history", source: "attribution-marker" };
  }

  if (isSignatureElement(attr)) {
    return { kind: "signature", source: "signature-container" };
  }
};

const openBoundary = (
  node: DefaultTreeAdapterTypes.Element,
  start: number,
  quotes: number
): Boundary | undefined => {
  if (
    !node.attrs.length &&
    node.tagName !== "blockquote" &&
    !forwardRuns.has(node)
  ) {
    return;
  }

  const attr = (name: string) =>
    node.attrs.find((item) => item.name === name)?.value;

  const marked = boundaryKind(node, attr);

  if (marked) {
    const { kind } = marked;

    return {
      end: start,
      // A quotation inside Gmail's reply wrapper is the boundary.
      gmailWrapper:
        kind === "quote" &&
        (attr("class")?.split(/\s+/u).includes("gmail_quote") ?? false),
      kind,
      nestedQuotes: quotes,
      nextBoundary: 0,
      source: marked.source,
      start,
    };
  }
};

interface AnchorRange {
  opaqueContent: boolean;
  allowOuterPrefix: boolean;
  href: string;
  zammadUserId?: string;
  start: number;
  end: number;
}

const htmlAnchor = (
  node: DefaultTreeAdapterTypes.Element,
  start: number,
  allowOuterPrefix: boolean
): AnchorRange | undefined => {
  if (
    node.tagName !== "a" ||
    node.namespaceURI !== "http://www.w3.org/1999/xhtml"
  ) {
    return;
  }

  return {
    allowOuterPrefix,
    end: start,
    href: node.attrs.find(({ name }) => name === "href")?.value ?? "",
    opaqueContent: false,
    start,
    zammadUserId: node.attrs.find(({ name }) => name === "data-mention-user-id")
      ?.value,
  };
};

const collectMentions = (text: string, anchors: AnchorRange[]) => {
  const mentions: MailMention[] = [];

  for (const anchor of anchors) {
    if (anchor.opaqueContent) {
      continue;
    }

    const raw = text.slice(anchor.start, anchor.end);
    let label = raw.trim();
    let start = anchor.start + raw.length - raw.trimStart().length;

    // Some HTML places the activator immediately outside the link. An adjacent
    // word or email local part prevents interpreting it as a mention prefix.
    if (
      anchor.allowOuterPrefix &&
      start === anchor.start &&
      start > 0 &&
      !/^[@+]/u.test(label) &&
      (text[start - 1] === "@" || text[start - 1] === "+") &&
      (start === 1 || /[\s([{“‘„]/u.test(text[start - 2])) &&
      /^mailto:/iu.test(anchor.href)
    ) {
      start -= 1;
      label = text[start] + label;
    }

    const target = mentionFromLink(label, anchor.href, anchor);

    if (target) {
      mentions.push({ end: start + label.length, label, start, target });
    }
  }

  return mentions;
};

const opaqueElement = (node: DefaultTreeAdapterTypes.Element) =>
  node.tagName === "pre" ||
  node.tagName === "code" ||
  node.attrs.some(
    ({ name, value }) =>
      name === "hidden" ||
      (name === "aria-hidden" && value.toLowerCase() === "true")
  );

const graphicCell = (cell: DefaultTreeAdapterTypes.Element) => {
  let children = cell.childNodes;

  while (children.length) {
    const visible = children.filter(
      (node) =>
        !("value" in node && !node.value.trim()) && node.nodeName !== "#comment"
    );

    const [item] = visible;

    if (visible.length !== 1 || !("tagName" in item)) {
      return false;
    }

    if (item.tagName === "img") {
      return true;
    }

    if (!["a", "span", "div", "p"].includes(item.tagName)) {
      return false;
    }

    children = item.childNodes;
  }

  return false;
};

const dataTable = (table: DefaultTreeAdapterTypes.Element) => {
  if (
    table.tagName !== "table" ||
    table.attrs.some(
      ({ name, value }) =>
        name === "role" && /^(?:presentation|none)$/iu.test(value)
    )
  ) {
    return false;
  }

  const pending = [...table.childNodes];

  while (pending.length) {
    const node = pending.pop();

    if (!node || !("tagName" in node)) {
      continue;
    }

    if (node.tagName === "thead" || node.tagName === "caption") {
      return true;
    }

    if (node.tagName === "tr") {
      let cells = 0;

      for (const cell of node.childNodes) {
        if ("tagName" in cell && cell.tagName === "th") {
          return true;
        }

        if ("tagName" in cell && cell.tagName === "td" && !graphicCell(cell)) {
          cells += 1;
        }
      }

      if (cells > 1) {
        return true;
      }
    } else if (node.tagName === "tbody" || node.tagName === "tfoot") {
      for (const child of node.childNodes) {
        pending.push(child);
      }
    }
  }

  return false;
};

const collectLinkEvidence = (
  text: string,
  anchors: AnchorRange[],
  evidence: HtmlEvidence[]
) => {
  const opaque = evidence.length;
  let next = 0;

  for (const anchor of anchors) {
    while (next < opaque && evidence[next].end <= anchor.start) {
      next += 1;
    }

    if (
      anchor.opaqueContent ||
      (next < opaque && evidence[next].start < anchor.end)
    ) {
      continue;
    }

    const label = text.slice(anchor.start, anchor.end);

    if (!label) {
      continue;
    }

    const href = safeLink(anchor.href) ?? "";

    const contactLink =
      /[@＠]/u.test(label) || /^(?:mailto:|tel:|https?:)/iu.test(href);

    for (const match of label.matchAll(/[^\r\n]+/gu)) {
      const row = match[0].trim();

      if (row) {
        const start =
          anchor.start +
          match.index +
          match[0].length -
          match[0].trimStart().length;

        evidence.push({
          end: start + row.length,
          reference: signatureLinkReference(row, href) ?? "\u0000",
          replacement: contactLink ? signatureLinkText(row, href) : row,
          start,
        });
      }
    }
  }

  if (opaque && evidence.length > opaque) {
    evidence.sort((a, b) => a.start - b.start);
  }
};

const elementId = (node: HtmlNode) =>
  "tagName" in node
    ? node.attrs.find(({ name }) => name === "id")?.value
    : undefined;

// The empty send anchor and rule directly before the header belong to the history.
const leadsReplyDivider = (node: HtmlNode) =>
  ("value" in node && node.nodeName === "#text" && !node.value.trim()) ||
  ("tagName" in node &&
    (node.tagName === "hr" ||
      /^(?:x_)*appendonsend$/iu.test(elementId(node) ?? "")));

/**
 * Outlook places the history after its header as siblings rather than inside
 * a quotation element. Wrap that run in a mail citation, as other clients do,
 * or mark it as a forwarded message. Outlook on the web marks the header
 * `divRplyFwdMsg`, with an `x_` prefix in received copies; Word-based Outlook
 * draws it with a bordered block.
 */
type SubjectKind = ReturnType<typeof subjectKind>;

// The header that comes first in document order.
const firstOutlookHeader = (root: DefaultTreeAdapterTypes.ParentNode) => {
  const pending: HtmlNode[] = root.childNodes.toReversed();

  for (let node = pending.pop(); node; node = pending.pop()) {
    if (outlookHeaderKind(node) !== undefined) {
      return node;
    }

    if ("childNodes" in node && node.nodeName !== "template") {
      pending.push(...node.childNodes.toReversed());
    }
  }
};

// A reply quotes a forwarded message as history. A forward's first header introduces
// the forwarded message. Without a subject, the header's own subject decides.
const wrapReplyHistory = (
  root: DefaultTreeAdapterTypes.ParentNode,
  subject: SubjectKind
) => {
  const forwarded =
    subject === "forward" ? firstOutlookHeader(root) : undefined;

  const pending: DefaultTreeAdapterTypes.ParentNode[] = [root];

  while (pending.length) {
    const parent = pending.pop();

    if (!parent) {
      continue;
    }

    const nodes = parent.childNodes;
    let at = nodes.findIndex((node) => outlookHeaderKind(node) !== undefined);

    if (at === -1) {
      for (const node of nodes) {
        if ("childNodes" in node && node.nodeName !== "template") {
          pending.push(node);
        }
      }

      continue;
    }

    const forward =
      subject !== "reply" &&
      (nodes[at] === forwarded || outlookHeaderKind(nodes[at]) === "forward");

    while (at > 0 && leadsReplyDivider(nodes[at - 1])) {
      at -= 1;
    }

    const tagName = forward ? "div" : "blockquote";

    const citation: DefaultTreeAdapterTypes.Element = {
      attrs: forward ? [] : [{ name: "type", value: "cite" }],
      childNodes: nodes.splice(at),
      namespaceURI: markup.NS.HTML,
      nodeName: tagName,
      parentNode: parent,
      tagName,
    };

    outlookRuns.add(citation);

    if (forward) {
      forwardRuns.add(citation);
    }

    for (const node of citation.childNodes) {
      node.parentNode = citation;
    }

    nodes.push(citation);
  }
};

// Traverse the parsed HTML once. Boundaries and links share one decoded text buffer.
interface ProjectOptions {
  linkWarnings?: MailLinkWarning[];
  protect?: boolean;
  matchLinks?: boolean;
  subject?: SubjectKind;
}

const project = (
  html: string,
  structured: boolean,
  readMentions: boolean,
  {
    protect = false,
    matchLinks = false,
    subject,
    linkWarnings,
  }: ProjectOptions = {}
) => {
  const fragment = parseFragment(html);

  if (structured) {
    wrapReplyHistory(fragment, subject);
  }

  const chunks: string[] = [];
  const boundaries: Boundary[] = [];
  const anchors: AnchorRange[] = [];
  let length = 0;
  let quotes = 0;
  let protectedDepth = 0;
  const evidence: HtmlEvidence[] = [];

  const append = (text: string) => {
    chunks.push(text);
    length += text.length;
  };

  // A line ends with the last chunk that holds text.
  const atLineEnd = () => {
    for (let i = chunks.length - 1; i >= 0; i -= 1) {
      if (chunks[i]) {
        return chunks[i].endsWith("\n");
      }
    }

    return true;
  };

  // A `pre` ends its last line. That break stands in for the next line break of the source or
  // of a block, so the text reads as it did before: `<div><pre>a</pre></div><div>b</div>`
  // and `<pre>a</pre>\n<p>b</p>` stay `a\nb`, and `<pre>a</pre> b` becomes `a\nb`.
  let preBreak = -1;
  let preDepth = 0;

  const afterPreBreak = (value: string) => {
    if (length !== preBreak || preDepth) {
      return value;
    }

    const rest = value.replace(/^[ \t]+/u, "");
    const lineBreak = /^(?:\r\n|\r|\n)/u.exec(rest);

    if (!lineBreak) {
      return rest;
    }

    preBreak = -1;

    return rest.slice(lineBreak[0].length);
  };

  // A block or line break directly after a `pre` uses the line break the `pre` wrote.
  const takesPreBreak = () => {
    const taken = length === preBreak;
    preBreak = -1;

    return taken;
  };

  interface CloseElement {
    block: boolean;
    /** Preformatted text ends its last line, unless the text already does. */
    endsLine?: boolean;
    boundary?: Boundary;
    anchor?: AnchorRange;
    literal: boolean;
    protectedContent: boolean;
  }

  let literalDepth = 0;
  let previousOpaqueEnd = -1;
  let activeAnchor: AnchorRange | undefined;
  const pending: (HtmlNode | CloseElement)[] = fragment.childNodes.toReversed();

  const closeElement = (node: CloseElement) => {
    if (node.anchor) {
      node.anchor.end = length;
      activeAnchor = undefined;
    }

    if (node.protectedContent) {
      protectedDepth -= 1;
    }

    if (node.literal) {
      literalDepth -= 1;
      previousOpaqueEnd = length;
    }

    if (node.endsLine) {
      preDepth -= 1;
    }

    if (node.endsLine && !atLineEnd()) {
      append("\n");
      preBreak = length;
    } else if (node.block && !takesPreBreak()) {
      append("\n");
    }

    const { boundary } = node;

    if (boundary) {
      boundary.nextBoundary = boundaries.length;
      boundary.end =
        boundary.gmailWrapper && quotes > boundary.nestedQuotes
          ? boundary.start
          : length;
    }
  };

  // A `br` is a line break of its own; a `pre` counts its depth. True when the tag is done.
  const openLine = (tag: string) => {
    if (tag === "pre") {
      preDepth += 1;
    }

    if (tag !== "br") {
      return false;
    }

    if (!takesPreBreak()) {
      append("\n");
    }

    return true;
  };

  const openElement = (node: DefaultTreeAdapterTypes.Element) => {
    const tag = node.tagName;

    if (openLine(tag)) {
      return;
    }

    if (tag === "blockquote") {
      quotes += 1;
    }

    const marker = structured ? openBoundary(node, length, quotes) : undefined;

    if (marker) {
      boundaries.push(marker);
    }

    const block = blocks.has(tag);
    const endsLine = tag === "pre";

    const literal = readMentions && opaqueElement(node);
    const protectedContent = protect && (literal || dataTable(node));

    if (protectedContent) {
      protectedDepth += 1;
    }

    if (literal) {
      literalDepth += 1;

      if (activeAnchor) {
        activeAnchor.opaqueContent = true;
      }
    }

    const anchor =
      readMentions && !literalDepth
        ? htmlAnchor(node, length, previousOpaqueEnd !== length)
        : undefined;

    if (anchor) {
      anchors.push(anchor);
      activeAnchor = anchor;
    }

    if (block || endsLine || marker || anchor || literal || protectedContent) {
      pending.push({
        anchor,
        block,
        boundary: marker,
        endsLine,
        literal,
        protectedContent,
      });
    }
  };

  while (pending.length) {
    const node = pending.pop();

    if (!node) {
      continue;
    }

    if ("block" in node) {
      closeElement(node);
      continue;
    }

    if ("value" in node && node.nodeName === "#text") {
      const value = afterPreBreak(node.value.replaceAll("\u00A0", " "));

      if (protectedDepth) {
        // One non-whitespace character per source line survives all whitespace normalization.
        for (const match of value.matchAll(/\S[^\r\n]*/gu)) {
          const start = length + match.index;
          evidence.push({ end: start + 1, start });
        }
      }

      append(value);
      continue;
    }

    if (!("tagName" in node) || ignored.has(node.tagName)) {
      continue;
    }

    openElement(node);

    for (let i = node.childNodes.length - 1; i >= 0; i -= 1) {
      pending.push(node.childNodes[i]);
    }
  }

  const text = chunks.join("");

  if (linkWarnings) {
    for (const anchor of anchors) {
      const warning = inspectMailLink(
        text.slice(anchor.start, anchor.end),
        anchor.href
      );

      if (warning) {
        linkWarnings.push(warning);
      }
    }
  }

  const mentions = collectMentions(text, anchors);

  if (matchLinks) {
    collectLinkEvidence(text, anchors, evidence);
  }

  return { boundaries, evidence, mentions, text };
};

export const htmlToText = (html: string) =>
  normalize({ ...project(html, false, false), kind: "text" }).text;

const structureHint =
  /<blockquote\b|gmail_quote|divRplyFwdMsg|border-top|border-style:\s*solid\s+none|yahoo_quoted|moz-signature|gmail_signature|data-smartmail|protonmail_signature_block|AppleMailSignature|id=["']?Signature\b/iu;

const structured = (html: string) => structureHint.test(html);

const wordCharacter = /[\p{L}\p{N}]/u;

const authoredBefore = (
  text: string,
  boundaries: readonly Boundary[],
  start: number
) => {
  let from = 0;

  for (const boundary of boundaries) {
    if (boundary.start >= start) {
      break;
    }

    if (boundary.kind === "signature") {
      if (wordCharacter.test(text.slice(from, boundary.start))) {
        return true;
      }

      from = Math.max(from, boundary.end);
    }
  }

  return wordCharacter.test(text.slice(from, start));
};

const htmlSegments = (
  projection: ReturnType<typeof project>,
  boundedSignatures = false
) => {
  const { text, boundaries, mentions, evidence } = projection;
  const segments: Segment[] = [];
  let offset = 0;
  let next = 0;
  let nextPoint = 0;

  const append = (
    kind: Segment["kind"],
    start: number,
    end: number,
    source?: MailStructureSource
  ) => {
    const part: Segment = {
      kind,
      mentions: [],
      text: text.slice(start, end),
      ...(source && { source }),
    };

    while (next < mentions.length && mentions[next].start < end) {
      const mention = mentions[next];
      next += 1;

      if (mention.start >= start && mention.end <= end) {
        part.mentions.push({
          ...mention,
          end: mention.end - start,
          start: mention.start - start,
        });
      }
    }

    while (nextPoint < evidence.length && evidence[nextPoint].start < end) {
      const point = evidence[nextPoint];
      nextPoint += 1;

      if (kind === "text" && point.start >= start && point.end <= end) {
        part.evidence ??= [];
        part.evidence.push({
          ...point,
          end: point.end - start,
          start: point.start - start,
        });
      }
    }

    normalize(part);

    if (!part.text) {
      return;
    }

    if (kind === "signature") {
      replaceText(part, /^--[ \t]*\n/u, "");
    }

    segments.push(part);
  };

  for (const { start, end, kind, nextBoundary, source } of boundaries) {
    if (start < offset || start === end) {
      continue;
    }

    // Some clients keep the signature class on every line the sender types below it.
    // A signature needs authored text above it, outside any signature container.
    if (kind === "signature" && !authoredBefore(text, boundaries, start)) {
      continue;
    }

    if (
      kind === "signature" &&
      !boundedSignatures &&
      !isTrailingSignature(text.slice(end))
    ) {
      const following = boundaries[nextBoundary];

      if (
        (following?.kind !== "history" && following?.kind !== "forward") ||
        text.slice(end, following.start).trim() ||
        !text.slice(following.start, following.end).trim()
      ) {
        continue;
      }
    }

    append("text", offset, start);
    append(kind, start, end, source);
    offset = end;
  }

  append("text", offset, text.length);

  return segments;
};

interface SourceRange extends TextRange {
  source: MailStructureSource;
}

interface SectionRanges {
  linkWarnings?: MailLinkWarning[];
  forwards: SourceRange[];
  history: SourceRange[];
  signatures: SourceRange[];
  evidence: HtmlEvidence[];
  matchLinks: boolean;
  subject: SubjectKind;
}

// Move a segment's ranges to its offset in the joined text. History and forward
// ranges include the paragraph break after them, except after the last segment.
const placeSection = (
  section: Segment,
  length: number,
  last: boolean,
  mentions: MailMention[],
  sections?: SectionRanges
) => {
  const end = length + section.text.length;

  const source = section.source ?? "signature-container";

  if (section.kind === "signature") {
    sections?.signatures.push({ end, source, start: length });
  }

  for (const mention of section.mentions) {
    mentions.push({
      ...mention,
      end: mention.end + length,
      start: mention.start + length,
    });
  }

  for (const point of section.evidence ?? []) {
    sections?.evidence.push({
      ...point,
      end: point.end + length,
      start: point.start + length,
    });
  }

  if (section.kind === "history" || section.kind === "forward") {
    sections?.[section.kind === "history" ? "history" : "forwards"].push({
      end: end + (last ? 0 : 2),
      source,
      start: length,
    });
  }
};

const renderBody = (
  html: string,
  readMentions: boolean,
  sections?: SectionRanges
) => {
  const hasBoundaries = structured(html);

  const projection = project(html, hasBoundaries, readMentions, {
    linkWarnings: sections?.linkWarnings,
    matchLinks: sections?.matchLinks,
    protect: Boolean(sections),
    subject: sections?.subject,
  });

  if (!hasBoundaries) {
    const { text, mentions } = normalize({ ...projection, kind: "text" });

    for (const point of projection.evidence) {
      sections?.evidence.push(point);
    }

    return { mentions, text };
  }

  const mentions: MailMention[] = [];
  const chunks: string[] = [];
  let length = 0;

  const segments = htmlSegments(projection, Boolean(sections));

  for (const [index, section] of segments.entries()) {
    if (section.kind !== "text" && section.kind !== "signature") {
      replaceText(section, /(?:^|(?<=\n))/gu, "> ");
    }

    if (section.kind === "signature") {
      replaceText(section, /^/u, "-- \n");
    }

    placeSection(
      section,
      length,
      index === segments.length - 1,
      mentions,
      sections
    );
    chunks.push(section.text);
    length += section.text.length + 2;
  }

  const joined = chunks.join("\n\n");
  const text = replaceRanges(joined, mentions, duplicateSignatureSeparator, "");

  if (text !== joined && sections) {
    for (const ranges of [
      sections.forwards,
      sections.history,
      sections.evidence,
      sections.signatures,
    ]) {
      replaceRanges(joined, ranges, duplicateSignatureSeparator, "");
    }
  }

  return { mentions, text };
};

/** Preserve quote and signature boundaries when a MIME message has no plain alternative. */
export const htmlMailText = (html: string) => renderBody(html, false).text;

/** Return link-backed mentions with offsets in the normalized visible text. */
export const htmlMailBody = (html: string) => renderBody(html, true);

/**
 * The plain alternative usually reads better than converted HTML, but only the HTML says where a
 * client's signature begins. Marks that line with the standard separator.
 */
export const plainMailText = (text: string, html: string | undefined) => {
  // A signature marker contains "signature" literally or in an HTML-encoded
  // attribute. Quotation markup alone cannot alter the plain alternative.
  if (!html || !/signature|&/iu.test(html) || !structured(html)) {
    return text;
  }

  const signature = htmlSegments(project(html, true, false)).findLast(
    (segment) => segment.kind === "signature"
  );

  return signature ? markTextSignature(text, signature.text) : text;
};

const protectedLineRanges = (text: string, points: TextRange[]) => {
  const ranges: [number, number][] = [];
  let from = 0;
  let line = 0;

  for (const point of points) {
    for (let i = from; i < point.start; i += 1) {
      if (text[i] === "\n" || (text[i] === "\r" && text[i + 1] !== "\n")) {
        line += 1;
      }
    }

    const last = ranges.at(-1);

    if (last && last[1] >= line) {
      last[1] = Math.max(last[1], line + 1);
    } else {
      ranges.push([line, line + 1]);
    }

    from = point.start;
  }

  return ranges;
};

const htmlSignatureOptions = (text: string, evidence: HtmlEvidence[]) => {
  const protectedPoints: TextRange[] = [];
  const pieces: string[] = [];
  const references: string[] = [];
  let from = 0;

  for (const range of evidence) {
    if (range.replacement === undefined) {
      protectedPoints.push(range);
    } else {
      const gap = text.slice(from, range.start);

      pieces.push(gap, range.replacement);
      references.push(gap, range.reference ?? range.replacement);
      from = range.end;
    }
  }

  if (pieces.length) {
    const tail = text.slice(from);

    pieces.push(tail);
    references.push(tail);
  }

  return {
    semanticProtectedLines: protectedLineRanges(text, protectedPoints),
    signatureEvidenceLines: pieces.length
      ? pieces.join("").split(/\r\n|[\r\n]/u)
      : undefined,
    signatureReferenceLines: references.length
      ? references.join("").split(/\r\n|[\r\n]/u)
      : undefined,
  };
};

const collectStructure = (
  html: string,
  matchLinks: boolean,
  subject: string | undefined,
  linkWarnings?: MailLinkWarning[]
) => {
  const history: SourceRange[] = [];
  const forwards: SourceRange[] = [];
  const signatures: SourceRange[] = [];
  const evidence: HtmlEvidence[] = [];

  const { text, mentions } = renderBody(html, true, {
    evidence,
    forwards,
    history,
    linkWarnings,
    matchLinks,
    signatures,
    subject: subjectKind(subject),
  });

  const ranges: MailStructureRange[] = [];

  if (history.length || forwards.length || signatures.length) {
    const { offsets } = sourceLines(text);

    for (const [kind, list] of [
      ["history", history],
      ["forward", forwards],
      ["signature", signatures],
    ] as const) {
      for (const { start, end, source } of lineRanges(offsets, list)) {
        if (start < end) {
          ranges.push({ end, kind, source, start });
        }
      }
    }
  }

  const structure: MailStructure = {
    checksum: textChecksum(text),
    ranges: ranges.toSorted((a, b) => a.start - b.start),
    version: 1,
  };

  return { evidence, mentions, structure, text };
};

export interface HtmlStructureOptions {
  /** The message's own subject. After a reply prefix an Outlook header starts history, after a
   * forward prefix the first one introduces the forwarded message. */
  subject?: string | null;
}

/**
 * The normalized text of an HTML body with the client markup evidence for it. Store `structure`
 * with `text`, or transfer it to another rendering with `alignMailStructure`, and pass it to
 * `parseEmailBody` later; the HTML itself is no longer needed.
 */
export const htmlMailStructure = (
  html: string,
  options: HtmlStructureOptions = {}
) => {
  const { mentions, structure, text } = collectStructure(
    html,
    false,
    options.subject ?? undefined
  );

  return { mentions, structure, text };
};

/** Offsets in this document refer to the normalized text returned alongside it. */
export const parseHtmlEmailBody = (
  html: string,
  context: MailParseContext & HtmlStructureOptions = {}
) => {
  const { subject, ...parseContext } = context;
  const linkWarnings: MailLinkWarning[] = [];

  const { evidence, mentions, structure, text } = collectStructure(
    html,
    Boolean(context.from ?? context.thread?.from),
    subject ?? undefined,
    linkWarnings
  );

  const signature = htmlSignatureOptions(text, evidence);

  // The text projection drops image sources, so it cannot corroborate a card containing one.
  const refs =
    context.thread?.confirmedFooters?.size && /<(?:img|svg)\b/iu.test(html)
      ? sourceLines(text).lines.fill("\u0000")
      : signature.signatureReferenceLines;

  const document = parseProjectedBody(text, {
    ...withNestedHistory(parseContext),
    ...signature,
    // The text does not show which words are struck through, so no row counts as repeated.
    asFirst: /<(?:s|del|strike)\b|line-through/iu.test(html),
    signatureReferenceLines: refs,
    structure,
  });

  // In HTML the original links supply identity. Angle-bracket notation in a
  // text node can be an example and has no corresponding HTML link.
  if (mentions.length) {
    document.mentions = mentions;
  } else {
    delete document.mentions;
  }

  return { document, linkWarnings, mentions, structure, text };
};
