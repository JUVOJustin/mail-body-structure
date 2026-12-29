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

/** The elements that the parsers produce themselves. */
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
  | "history"
  | "hr"
  | "img"
  | "invitation"
  | "li"
  | "meeting"
  | "ol"
  | "p"
  | "pre"
  | "reaction"
  | "rsvp"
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

export type BodyAttributeValue =
  | MailLinkWarning
  | MentionTarget
  | boolean
  | number
  | string;

export interface BodyAttributes {
  title?: string;
  /** The source has a bare address, which the parser made a link. */
  autoLink?: true;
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
  /** The service of a `meeting`, `invitation`, `rsvp` or `reaction`, such as `zoom` or `google`. */
  provider?: string;
  /** Join address of a `meeting`, or the page of an event. */
  url?: string;
  meetingId?: string;
  passcode?: string;
  phone?: string;
  phonePin?: string;
  /** Time as the mail words it. */
  when?: string;
  /** Time in ISO 8601. */
  startDate?: string;
  endDate?: string;
  location?: string;
  /** Join address inside an `invitation` or `rsvp`. */
  meetingUrl?: string;
  /** `new`, `updated` or `cancelled`. */
  status?: string;
  /** Opening one of these addresses answers for the recipient. */
  accept?: string;
  decline?: string;
  tentative?: string;
  cancel?: string;
  reschedule?: string;
  /** `accepted`, `declined` or `tentative`. */
  response?: string;
  attendee?: string;
  /** Another time that the attendee proposed. */
  proposed?: string;
  emoji?: string;
  by?: string;
  /** Attributes of an own element from `mail-markdown` are strings. */
  [name: string]: BodyAttributeValue | undefined;
}

export interface BodyElement {
  type: "element";
  /** A known tag or the name of a block that your application wrote into `mail-markdown`. */
  tag: BodyTag | (string & Record<never, never>);
  attributes?: BodyAttributes;
  children: BodyNode[];
}

export type BodyNode = { type: "text"; value: string } | BodyElement;

export interface MailBodyDocument {
  type: "document";
  children: BodyNode[];
}

/**
 * `markdown` is ordinary GitHub-flavoured Markdown for display anywhere. `mail-markdown` adds
 * directives such as `:::signature`, so that a rendered document parses back unchanged.
 */
export type MailBodyFormat = "html" | "mail-markdown" | "markdown" | "text";

export type MailBodyOptions = MailParseContext & {
  format: MailBodyFormat;
  /** Tells a reply from a forward where HTML has only a header block, as in Outlook. */
  subject?: string;
  suspiciousLinks?: "mark" | "remove";
};

export interface RenderElementContext {
  readonly format: MailBodyFormat;
  readonly renderChildren: () => string;
  /** Render the element itself, optionally with other attributes in place of its own. */
  readonly renderDefault: (attributes?: BodyAttributes) => string;
}

export type ElementRenderer = (
  element: BodyElement,
  context: RenderElementContext
) => string | undefined;

export interface RenderMailOptions {
  format?: MailBodyFormat;
  renderElement?: ElementRenderer;
}

export interface QuoteOptions {
  includeSignatures?: boolean;
  /** Quoted earlier mails, included by default. Passages the author quoted always stay. */
  includeHistory?: boolean;
}
