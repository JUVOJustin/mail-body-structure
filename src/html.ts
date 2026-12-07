import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

import {
  parseEmailBody,
  markTextSignature,
  singleSignatureSeparator,
  startsWithHistory,
} from "./index.ts";

/**
 * The containers mail clients put their signature in: Gmail, Thunderbird, Outlook on the web and
 * the new Outlook (`#Signature`) and Apple Mail on iOS. Attribute lookup accepts either a DOM element or a parser adapter.
 */
export const isSignatureElement = (
  attribute: (name: string) => string | null | undefined
) => {
  const classes = attribute("class")?.split(/\s+/u) ?? [];
  const id = attribute("id") ?? "";

  return (
    classes.includes("gmail_signature") ||
    classes.includes("moz-signature") ||
    attribute("data-smartmail") === "gmail_signature" ||
    id === "Signature" ||
    id === "AppleMailSignature"
  );
};

/** A signature is the client's only when nothing but quotation history follows it. */
export const isTrailingSignature = (followingText: string) =>
  startsWithHistory(followingText);

interface Segment {
  kind: "text" | "quote" | "signature";
  text: string;
}

type HtmlNode = DefaultTreeAdapterTypes.ChildNode;

interface Boundary {
  kind: "signature" | "quote";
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

const clean = (text: string) =>
  text
    .replaceAll(/[ \t]+\n/gu, "\n")
    .replaceAll(/\n{3,}/gu, "\n\n")
    .trim();

const openBoundary = (
  node: DefaultTreeAdapterTypes.Element,
  start: number,
  quotes: number
): Boundary | undefined => {
  if (!node.attrs.length && node.tagName !== "blockquote") {
    return;
  }

  const attr = (name: string) =>
    node.attrs.find((item) => item.name === name)?.value;

  const gmailWrapper =
    attr("class")?.split(/\s+/u).includes("gmail_quote") ?? false;

  const quote = node.tagName === "blockquote" || gmailWrapper;

  if (quote || isSignatureElement(attr)) {
    return {
      end: start,
      gmailWrapper,
      kind: quote ? "quote" : "signature",
      nestedQuotes: quotes,
      start,
    };
  }
};

// Traverse the parsed HTML once. Boundaries share one decoded text buffer.
const project = (html: string, structured: boolean) => {
  const fragment = parseFragment(html);
  const chunks: string[] = [];
  const boundaries: Boundary[] = [];
  let length = 0;
  let quotes = 0;

  const append = (text: string) => {
    chunks.push(text);
    length += text.length;
  };

  interface CloseElement {
    block: boolean;
    boundary?: Boundary;
  }

  const pending: (HtmlNode | CloseElement)[] = fragment.childNodes.toReversed();

  while (pending.length) {
    const node = pending.pop();

    if (!node) {
      continue;
    }

    if ("block" in node) {
      if (node.block) {
        append("\n");
      }

      const { boundary } = node;

      if (boundary) {
        boundary.end =
          boundary.gmailWrapper && quotes > boundary.nestedQuotes
            ? boundary.start
            : length;
      }

      continue;
    }

    if ("value" in node && node.nodeName === "#text") {
      append(node.value.replaceAll("\u00A0", " "));
      continue;
    }

    if (!("tagName" in node) || ignored.has(node.tagName)) {
      continue;
    }

    const tag = node.tagName;

    if (tag === "br") {
      append("\n");
      continue;
    }

    if (tag === "blockquote") {
      quotes += 1;
    }

    const marker = structured ? openBoundary(node, length, quotes) : undefined;

    if (marker) {
      boundaries.push(marker);
    }

    const block = blocks.has(tag);

    if (block || marker) {
      pending.push({ block, boundary: marker });
    }

    for (let i = node.childNodes.length - 1; i >= 0; i -= 1) {
      pending.push(node.childNodes[i]);
    }
  }

  return { boundaries, text: chunks.join("") };
};

export const htmlToText = (html: string) => clean(project(html, false).text);

const structureHint =
  /<blockquote\b|gmail_quote|moz-signature|gmail_signature|data-smartmail|AppleMailSignature|id=["']?Signature\b/iu;

const structured = (html: string) => structureHint.test(html);

const htmlSegments = (html: string): Segment[] => {
  const { text, boundaries } = project(html, true);
  const segments: Segment[] = [];
  let offset = 0;

  for (const { start, end, kind } of boundaries) {
    if (start < offset || start === end) {
      continue;
    }

    if (kind === "signature" && !isTrailingSignature(text.slice(end))) {
      continue;
    }

    const before = clean(text.slice(offset, start));
    const part = clean(text.slice(start, end));

    if (before) {
      segments.push({ kind: "text", text: before });
    }

    if (part) {
      segments.push({
        kind,
        text: kind === "signature" ? part.replace(/^--[ \t]*\n/u, "") : part,
      });
    }

    offset = end;
  }

  const last = clean(text.slice(offset));

  if (last) {
    segments.push({ kind: "text", text: last });
  }

  return segments;
};

const segmentText = (segment: Segment) => {
  if (segment.kind === "quote") {
    return segment.text
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n");
  }

  return segment.kind === "signature" ? `-- \n${segment.text}` : segment.text;
};

/** Preserve quote and signature boundaries when a MIME message has no plain alternative. */
export const htmlMailText = (html: string) =>
  structured(html)
    ? singleSignatureSeparator(htmlSegments(html).map(segmentText).join("\n\n"))
    : htmlToText(html);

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

  const signature = htmlSegments(html).findLast(
    (segment) => segment.kind === "signature"
  );

  return signature ? markTextSignature(text, signature.text) : text;
};

/** Offsets in this document refer to the normalized text returned alongside it. */
export const parseHtmlEmailBody = (html: string) => {
  const text = htmlMailText(html);

  return { document: parseEmailBody(text), text };
};
