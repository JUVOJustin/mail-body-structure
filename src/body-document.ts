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

export const assertBodyDepth = (depth: number) => {
  if (depth > 256) {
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
