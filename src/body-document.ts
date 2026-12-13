import { inspectMailLink } from "./link-warning.ts";
import type { MailLinkWarning } from "./link-warning.ts";
import type { MentionTarget } from "./mentions.ts";
import type { SignatureEvidence } from "./signature-evidence.ts";

const tags = [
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
  "strong",
  "em",
  "s",
  "u",
  "ul",
  "ol",
  "li",
  "pre",
  "code",
  "a",
  "img",
  "table",
  "caption",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "sub",
  "sup",
] as const;

export type BodyTag = (typeof tags)[number];

const tagNames = new Set<string>(tags);
export const isBodyTag = (tag: string): tag is BodyTag => tagNames.has(tag);

export interface BodyAttributes {
  /** A quotation taken from a previous message, confirmed by its source or caller. */
  replyHistory?: true;
  /** How certain the signature is; `sender` and `layout` keep it in authored text. */
  signatureEvidence?: SignatureEvidence;
  cite?: string;
  href?: string;
  linkWarning?: MailLinkWarning;
  src?: string;
  alt?: string;
  role?: "presentation";
  scope?: "row" | "col" | "rowgroup" | "colgroup";
  align?: "left" | "center" | "right";
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  cellPadding?: number;
  cellSpacing?: number;
  border?: number;
  vAlign?: "top" | "middle" | "bottom" | "baseline";
  rowSpan?: number;
  colSpan?: number;
  start?: number;
  mention?: MentionTarget;
}

export interface BodyElement {
  type: "element";
  tag: BodyTag;
  attributes?: BodyAttributes;
  children: BodyNode[];
}

export type BodyNode = { type: "text"; value: string } | BodyElement;

export interface MailBodyDocument {
  type: "document";
  children: BodyNode[];
}

const webUrl = /^https?:\/\//iu;
const unsafeCharacter = /[\s\\\p{Cc}<>]/u;
const cid = /^cid:[^?#]+$/iu;
const linkScheme = /^(?:mailto:|tel:)[^\s]+$/iu;
const badEncodedLinebreak = /%(?:0d|0a)/iu;
const percent = /^(?<amount>\d+(?:\.\d+)?)%$/u;
const pixels = /^\d+(?:px)?$/iu;

const validWebAddress = (value: string) => {
  if (!webUrl.test(value)) {
    return false;
  }

  const url = URL.parse(value);

  return (
    url !== null && Boolean(url.hostname) && !url.username && !url.password
  );
};

// Callers may deserialize an AST from JSON. Check primitive strings before URL coercion.
const cleanReference = (value: string) =>
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- validate untrusted link and image attributes
  typeof value === "string" && !unsafeCharacter.test(value);

export const safeLink = (value: string) => {
  if (!cleanReference(value)) {
    return;
  }

  if (
    validWebAddress(value) ||
    (linkScheme.test(value) && !badEncodedLinebreak.test(value))
  ) {
    return value;
  }
};

// Match explicit prior Markdown links without stripping or normalizing their destinations.
export const signatureLinkReference = (label: string, href: string) => {
  if (
    label.length <= 2048 &&
    !/[[\]\\\r\n]/u.test(label) &&
    !/[()\\]/u.test(href) &&
    safeLink(href)
  ) {
    return `[${label}](${href})`;
  }
};

const messageSource = /^mid:[^/?#@]+@[^/?#@]+$/iu;

export const safeQuoteSource = (value: string) =>
  cleanReference(value) && (validWebAddress(value) || messageSource.test(value))
    ? value
    : undefined;

export const safeImage = (value: string) => {
  if (cleanReference(value) && (cid.test(value) || validWebAddress(value))) {
    return value;
  }
};

export const safeDimension = (
  value: string | number | undefined
): number | `${number}%` | undefined => {
  if (value === undefined) {
    return;
  }

  const raw = String(value).trim();
  const percentage = percent.exec(raw);

  if (percentage) {
    const n = Number(percentage.groups?.amount);

    return n >= 0 && n <= 100 ? `${n}%` : undefined;
  }

  if (pixels.test(raw)) {
    const n = Number(raw.replace(/px$/iu, ""));

    return Number.isSafeInteger(n) && n <= 65_535 ? n : undefined;
  }
};

const maxBodyDepth = 256;

export const assertBodyDepth = (depth: number) => {
  if (depth > maxBodyDepth) {
    throw new RangeError("Mail body nesting limit exceeded");
  }
};

/** Enforce the traversal contract before walking caller-constructed or deserialized trees. */
export const assertRenderableDocument = (document: MailBodyDocument) => {
  if (document?.type !== "document" || !Array.isArray(document.children)) {
    throw new TypeError("Expected a mail body document with children");
  }

  const visit = (nodes: BodyNode[], depth: number) => {
    for (const node of nodes) {
      if (node?.type === "text") {
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- validate serialized text before rendering
        if (typeof node.value !== "string") {
          throw new TypeError("Expected a text node with a string value");
        }
      } else {
        if (node?.type !== "element" || !Array.isArray(node.children)) {
          throw new TypeError("Expected a mail body element with children");
        }

        assertBodyDepth(depth);
        visit(node.children, depth + 1);
      }
    }
  };

  visit(document.children, 1);
};

// Unwrapping these must not join the words on either side.
const separatedTags = new Set<BodyTag>([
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
  "ul",
  "ol",
  "li",
  "pre",
  "table",
  "caption",
  "tr",
  "th",
  "td",
]);

// Push one at a time: spreading a wide element's children overflows the call stack.
const pushReversed = <T>(target: T[], values: readonly T[]) => {
  for (let i = values.length - 1; i >= 0; i -= 1) {
    target.push(values[i]);
  }
};

// The text of nodes below the nesting limit, in source order, without their elements.
const flattenedText = (nodes: readonly BodyNode[], result: BodyNode[] = []) => {
  const pending: (BodyNode | " ")[] = [];
  pushReversed(pending, nodes);

  while (pending.length) {
    const node = pending.pop();

    if (node === " ") {
      result.push({ type: "text", value: " " });
    } else if (node?.type === "text") {
      result.push(node);
    } else if (node) {
      const alt = node.tag === "img" ? node.attributes?.alt : undefined;

      if (alt) {
        pending.push(" ", { type: "text", value: alt }, " ");
      } else if (separatedTags.has(node.tag)) {
        pending.push(" ");
        pushReversed(pending, node.children);
        pending.push(" ");
      } else {
        pushReversed(pending, node.children);
      }
    }
  }

  return result;
};

const inspectAnchor = (node: BodyElement, remove: boolean) => {
  const attrs = node.attributes;

  if (!attrs?.href) {
    return;
  }

  const label = flattenedText(node.children)
    .map((part) => (part.type === "text" ? part.value : ""))
    .join("");

  const warning = inspectMailLink(label, attrs.href);

  if (warning) {
    attrs.linkWarning = warning;

    if (remove) {
      delete attrs.href;
    }
  }
};

// Elements that hold only other elements, with the levels down to one that holds text.
const containerLevels = new Map<BodyTag, number>([
  ["ul", 1],
  ["ol", 1],
  ["tr", 1],
  ["thead", 2],
  ["tbody", 2],
  ["tfoot", 2],
  ["table", 3],
]);

/**
 * Keep a parsed document within the nesting limit, with one level to spare for the reply
 * quotation. Elements nested deeper are left out and their text continues in the deepest
 * element that holds text, so rendering and quoting a parsed body never reach the limit.
 */
export const clampBodyDepth = (
  document: MailBodyDocument,
  removeSuspicious = false
) => {
  const limit = maxBodyDepth - 1;
  // Parallel stacks avoid allocating `[node, depth]` tuples per element.
  const stackNodes: { children: BodyNode[] }[] = [document];
  const stackDepths: number[] = [1];

  while (stackNodes.length) {
    const parent = stackNodes.pop();
    const depth = stackDepths.pop();

    if (!parent || depth === undefined) {
      continue;
    }

    const list = parent.children;
    let children: BodyNode[] | undefined;

    for (let i = 0; i < list.length; i += 1) {
      const node = list[i];

      if (node.type !== "element") {
        children?.push(node);
        continue;
      }

      // A list or table that cannot reach its items leaves its text to the parent.
      const unreachable = depth + (containerLevels.get(node.tag) ?? 0) > limit;

      if (unreachable) {
        children ??= list.slice(0, i);
        flattenedText([node], children);
        continue;
      }

      if (node.tag === "a") {
        inspectAnchor(node, removeSuspicious);
      }

      children?.push(node);

      if (depth < limit) {
        if (node.children.length) {
          stackNodes.push(node);
          stackDepths.push(depth + 1);
        }
      } else if (node.children.some((child) => child.type === "element")) {
        node.children = flattenedText(node.children);
      }
    }

    if (children) {
      parent.children = children;
    }
  }

  return document;
};
