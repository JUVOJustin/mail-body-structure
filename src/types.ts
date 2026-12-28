export type SignatureEvidence = "layout" | "position" | "recurring" | "sender";

export type CardObjection =
  | "first-person"
  | "introduced"
  | "label"
  | "link"
  | "owner"
  | "postscript"
  | "question"
  | "request"
  | "sentence";

export interface MailLinkWarning {
  reason: "host-mismatch" | "redirect-target";
  displayedHost: string;
  targetHost: string;
  redirectHost?: string;
}

export type MentionTarget =
  | { kind: "mailbox"; address: string }
  | { kind: "zammad-user"; userId: string; origin: string | null };

export interface MailMention {
  /** Half-open UTF-16 offsets of the visible label in the returned text. */
  start: number;
  end: number;
  label: string;
  target: MentionTarget;
}

export type MailStructureKind = "forward" | "history" | "signature";

export type MailStructureSource =
  | "attribution-marker"
  | "cite-blockquote"
  | "gmail-quote"
  | "outlook-header"
  | "signature-container"
  | "yahoo-quote";

export interface MailStructureRange {
  kind: MailStructureKind;
  source: MailStructureSource;
  /** Zero-based, half-open line interval of the text the structure belongs to. */
  start: number;
  end: number;
}

export interface MailStructure {
  version: 1;
  checksum: string;
  ranges: MailStructureRange[];
}

export type SectionKind = "message" | "quote" | "signature";

export interface QuotedMailHeader {
  format: "attribution" | "banner" | "header";
  start: number;
  end: number;
  from?: {
    name?: string;
    mailbox?: string;
  };
  date?: string;
  to?: string;
  cc?: string;
  subject?: string;
}

export interface QuotedMail {
  type: "mail";
  kind: "forward" | "history";
  depth: number;
  start: number;
  end: number;
  value: string;
  header?: QuotedMailHeader;
  continues?: true;
  quoteDepth: number;
  messageId?: string;
  children: MailSection[];
}

export interface MailSection {
  signatureEvidence?: SignatureEvidence;
  type: SectionKind;
  /** UTF-16 offsets into the input, inclusive start and exclusive end. */
  start: number;
  end: number;
  value: string;
  quoted?: QuotedMail[];
}

export interface MailDocument {
  type: "document";
  children: MailSection[];
  mentions?: MailMention[];
}

export interface MailHistoryOptions {
  nested?: boolean;
  maxDepth?: number;
  evidence?: boolean;
}

export interface ThreadMessage {
  from?: string;
  id: string;
  body: string;
  author: string;
  normalizeLine?: (line: string) => string;
  structure?: MailStructure;
}

export interface ThreadIndex {
  lines: readonly (readonly string[])[];
  authors: readonly (string | undefined)[];
  mailboxes?: readonly (string | undefined)[];
  unquotedTailStarts?: readonly number[];
  lengths: ReadonlySet<number>;
  occurrences: ReadonlyMap<string, readonly (readonly [number, number])[]>;
  messages?: readonly ThreadMessage[];
}

export interface MailThread {
  from?: string;
  confirmedFooters?: ReadonlyMap<string, number>;
  index: ThreadIndex;
  at: number;
  normalizeLine?: ThreadMessage["normalizeLine"];
}

export interface MailParseContext {
  from?: string;
  layout?: boolean;
  thread?: MailThread;
  history?: MailHistoryOptions;
}

export interface ParseOptions extends MailParseContext {
  structure?: MailStructure;
  protectedLines?: readonly (readonly [number, number])[];
  canSplit?: (lines: string[], kinds: SectionKind[]) => boolean;
  isFooterImage?: (line: string) => boolean;
  contactExtensionEnd?: (
    lines: string[],
    start: number,
    kinds: SectionKind[]
  ) => number | undefined;
  refineQuotedFooter?: (
    lines: string[],
    kinds: SectionKind[],
    start: number,
    thread: MailThread
  ) => void;
}

export interface MailAnnotationOptions {
  omitHidden?: boolean;
  nested?: boolean;
}

export interface HtmlStructureOptions {
  subject?: string | null;
}

export type BodyTag =
  | "a"
  | "blockquote"
  | "br"
  | "caption"
  | "code"
  | "div"
  | "em"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "hr"
  | "img"
  | "li"
  | "ol"
  | "p"
  | "pre"
  | "s"
  | "signature"
  | "strong"
  | "sub"
  | "sup"
  | "table"
  | "tbody"
  | "td"
  | "tfoot"
  | "th"
  | "thead"
  | "tr"
  | "u"
  | "ul";

export interface BodyAttributes {
  replyHistory?: true;
  signatureEvidence?: SignatureEvidence;
  cite?: string;
  href?: string;
  linkWarning?: MailLinkWarning;
  src?: string;
  alt?: string;
  role?: "presentation";
  scope?: "col" | "colgroup" | "row" | "rowgroup";
  align?: "center" | "left" | "right";
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  cellPadding?: number;
  cellSpacing?: number;
  border?: number;
  vAlign?: "baseline" | "bottom" | "middle" | "top";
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

export type MailBodyOptions = MailParseContext & {
  suspiciousLinks?: "mark" | "remove";
};

export interface MailBodyInput {
  format: "html" | "markdown" | "text";
  value: string;
}

export interface RenderElementContext {
  readonly format: "html" | "markdown" | "text";
  readonly renderChildren: () => string;
  readonly renderDefault: () => string;
}

export type ElementRenderer = (
  element: BodyElement,
  context: RenderElementContext
) => string | undefined;

export interface RenderMailOptions {
  format?: "html" | "markdown" | "text";
  renderElement?: ElementRenderer;
}

export interface QuoteOptions {
  includeSignatures?: boolean;
  includeQuotes?: boolean;
}

export interface PreparedMailContext {
  readonly byteLength: number;
  parse: (source: string) => string;
  dispose: () => void;
  [Symbol.dispose]: () => void;
}
