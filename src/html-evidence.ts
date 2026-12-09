import type { DefaultTreeAdapterTypes } from "parse5";

/**
 * Mail-client markup that identifies reply history, forwards and attributions
 * independently of the language of their visible labels. Both HTML entry
 * points share these predicates, so they classify the same markup alike.
 */

type Element = DefaultTreeAdapterTypes.Element;

type Node = DefaultTreeAdapterTypes.ChildNode;

type Parent = DefaultTreeAdapterTypes.ParentNode;

export const attributeOf = (node: Element, name: string) =>
  node.attrs.find((item) => item.name === name)?.value;

const classList = (node: Element) =>
  attributeOf(node, "class")?.split(/\s+/u) ?? [];

const isElement = (node: Node | Parent | null | undefined): node is Element =>
  Boolean(node && "tagName" in node);

export const hasClass = (node: Node | Parent | null, name: string) =>
  isElement(node) && classList(node).includes(name);

const blank = (node: Node) =>
  node.nodeName === "#comment" ||
  ("value" in node && node.nodeName === "#text" && !node.value.trim());

const visibleChildren = (node: Element) =>
  node.childNodes.filter((child) => !blank(child));

/** The nearest sibling before `node` that is not whitespace or a comment. */
export const previousElement = (node: Node): Element | undefined => {
  const siblings = node.parentNode?.childNodes ?? [];

  for (let i = siblings.indexOf(node) - 1; i >= 0; i -= 1) {
    const sibling = siblings[i];

    if (!blank(sibling)) {
      return isElement(sibling) ? sibling : undefined;
    }
  }
};

const nextElement = (node: Node) => {
  const siblings = node.parentNode?.childNodes ?? [];

  for (let i = siblings.indexOf(node) + 1; i < siblings.length; i += 1) {
    const sibling = siblings[i];

    if (!blank(sibling)) {
      return isElement(sibling) ? sibling : undefined;
    }
  }
};

const lineBlocks = new Set([
  "p",
  "div",
  "li",
  "tr",
  "td",
  "th",
  "table",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

const skipped = new Set(["script", "style", "head", "title", "template"]);

const nextLine = (lines: string[]) => {
  if (lines.at(-1)?.trim()) {
    lines.push("");
  }
};

// Nested citations each read their own start, so every read stays bounded.
const nodeBudget = 512;

/** The first visible, whitespace-collapsed lines of an element. */
export const leadingLines = (node: Element, limit = 12) => {
  const lines = [""];
  const pending: (Node | null)[] = node.childNodes.toReversed();
  let budget = nodeBudget;

  while (pending.length && lines.length <= limit && budget > 0) {
    const item = pending.pop();
    budget -= 1;

    if (item === null || (isElement(item) && item.tagName === "br")) {
      nextLine(lines);
    } else if (item && "value" in item && item.nodeName === "#text") {
      lines[lines.length - 1] += item.value;
    } else if (isElement(item) && !skipped.has(item.tagName)) {
      if (lineBlocks.has(item.tagName)) {
        nextLine(lines);
        pending.push(null);
      }

      for (let i = item.childNodes.length - 1; i >= 0; i -= 1) {
        pending.push(item.childNodes[i]);
      }
    }
  }

  // JavaScript's \s includes the no-break space.
  return lines
    .flatMap((line) => line.replaceAll(/\s+/gu, " ").trim() || [])
    .slice(0, limit);
};

// Gmail, Thunderbird, Yahoo and Zimbra frame a forward with a dashed banner.
// Outlook frames its reply separator the same way, so a banner alone is no evidence.
const banner = /^-{2,}\s*[^-]+?\s*-{2,}$/u;

const forwardWord =
  /forward|weitergeleitet|transféré|réexpédié|doorgestuurd|reenviado|inoltrato|encaminhad|reencaminhad|przekaz|vidarebefordra|videresend|välitet|přeposlan|továbbított|iletilen/iu;

// Subject prefixes of a forwarded message: FW/FWD (en), WG (de), TR (fr),
// I (it), RV/REENV (es), ENC (pt), DOORST (nl), PD (pl), VB (sv), VS (da, no),
// VL (fi). A wrongly kept reply stays visible, so ambiguous prefixes count.
const forwardSubject =
  /^[^:]{1,40}:\s*(?:fwd?|wg|tr|wtr|rv|reenv|i|enc|doorst|pd|vb|vs|vl)\s*:/iu;

const forwardIntroduction = (line = "") =>
  (banner.test(line) || line.endsWith(":")) && forwardWord.test(line);

const label = /^[^\s:][^:]{0,39}:\s*\S/u;

// Apple Mail starts a forward with a localized line such as "Begin forwarded
// message:" followed by bold From, Subject, Date and To fields. Without the
// vocabulary, a colon-terminated line above at least three fields, one of them
// naming a mailbox, still reads as a forwarded header in any language.
const forwardedHeader = (lines: string[]) => {
  if (!lines[0]?.endsWith(":")) {
    return false;
  }

  const fields = lines.slice(1, 7).filter((line) => label.test(line));

  return fields.length >= 3 && fields.some((line) => line.includes("@"));
};

/** A mail-client citation whose content is a forwarded message rather than history. */
export const isForwardCitation = (node: Element) => {
  const lines = leadingLines(node, 7);

  return forwardIntroduction(lines[0]) || forwardedHeader(lines);
};

// Gmail's compose-time container encloses the author's forward note too.
const gmailContainer = (node: Element) =>
  classList(node).includes("gmail_quote_container");

/** Gmail's reply or forward wrapper, `div.gmail_quote`. */
export const isGmailWrapper = (node: Element) =>
  node.tagName === "div" &&
  hasClass(node, "gmail_quote") &&
  !gmailContainer(node);

const gmailAttribution = (node: Element) =>
  visibleChildren(node).find(
    (child): child is Element =>
      isElement(child) && hasClass(child, "gmail_attr")
  );

/**
 * Gmail writes a forward into its wrapper without a blockquote. The header is
 * either a `gmail_attr` block or, in older messages, plain text.
 */
export const isGmailForward = (node: Element) => {
  const attribution = gmailAttribution(node);
  const [first] = leadingLines(attribution ?? node, 1);

  return (
    forwardIntroduction(first) ||
    (attribution !== undefined &&
      !visibleChildren(node).some(
        (child) => isElement(child) && child.tagName === "blockquote"
      ))
  );
};

/**
 * An answer typed between two quoted parts inside Gmail's wrapper is authored,
 * so such a wrapper cannot be history as a whole.
 */
export const isGmailInterleaved = (node: Element) => {
  const children = visibleChildren(node);

  const first = children.findIndex(
    (child) => isElement(child) && child.tagName === "blockquote"
  );

  return (
    first !== -1 &&
    children
      .slice(first + 1)
      .some((child) => !isElement(child) || child.tagName !== "blockquote")
  );
};

/**
 * Gmail's toolbar quotation also uses `blockquote.gmail_quote`. Only Gmail's
 * attribution structure around it identifies reply history.
 */
export const isGmailReplyQuote = (node: Element) => {
  if (node.tagName !== "blockquote" || !hasClass(node, "gmail_quote")) {
    return false;
  }

  const parent = node.parentNode;

  if (isElement(parent) && isGmailWrapper(parent)) {
    return !isGmailForward(parent);
  }

  const before = previousElement(node);

  return before !== undefined && hasClass(before, "gmail_attr");
};

/** Yahoo's reply wrapper; newer messages prefix its class, as in `ydp1a2b3cyahoo_quoted`. */
export const isYahooQuote = (node: Element) =>
  node.tagName === "div" &&
  classList(node).some((name) => /^(?:ydp[\da-f]+)?yahoo_quoted$/u.test(name));

export const isYahooForward = (node: Element) =>
  forwardIntroduction(leadingLines(node, 1)[0]);

/** Thunderbird's and Gmail's attribution blocks, followed by the cited reply. */
export const isMarkedAttribution = (node: Element) =>
  node.tagName === "div" &&
  (hasClass(node, "moz-cite-prefix") || hasClass(node, "gmail_attr"));

/** A marked attribution directly before a cited reply, in any language. */
export const citesNextQuote = (
  node: Element,
  isHistory: (quote: Element) => boolean
) => {
  const next = nextElement(node);

  return isMarkedAttribution(node) && next !== undefined && isHistory(next);
};

const outlookWebHeader = (node: Element) =>
  /^(?:x_)*divRplyFwdMsg$/iu.test(attributeOf(node, "id") ?? "");

// Word-based Outlook draws a rule above its header with this paragraph border.
const outlookDesktopStyle =
  /border-top:solid#(?:e1e1e1|b5c4df)1(?:\.0)?pt;padding:3(?:\.0)?pt0(?:in|cm)?0(?:in|cm)?0(?:in|cm)?(?:;|$)/u;

// Outlook on iOS, Android and Mac writes the same rule as separate longhand
// declarations, with the colour as rgb().
const outlookLonghandStyle = (style: string) =>
  /(?:^|;)border-style:solidnonenone(?:;|$)/u.test(style) &&
  /(?:^|;)border-width:1(?:\.0)?pt/u.test(style) &&
  /(?:^|;)border-color:(?:rgb\((?:181,196,223|225,225,225)\)|#(?:b5c4df|e1e1e1))/u.test(
    style
  );

const outlookDesktopHeader = (node: Element) => {
  const style = (attributeOf(node, "style") ?? "")
    .toLowerCase()
    .replaceAll(/\s+/gu, "");

  return (
    (outlookDesktopStyle.test(style) || outlookLonghandStyle(style)) &&
    leadingLines(node, 8).filter((line) => label.test(line)).length >= 2
  );
};

const isDiv = (node: Node | undefined): node is Element =>
  isElement(node) && node.tagName === "div";

// Word wraps the bordered header in an otherwise empty block, whose position
// starts the history. Outlook on the web places its header among the history.
const headerBlock = (node: Node) => {
  if (!isDiv(node)) {
    return;
  }

  if (outlookWebHeader(node) || outlookDesktopHeader(node)) {
    return node;
  }

  const [only, ...rest] = visibleChildren(node);

  if (!rest.length && isDiv(only) && outlookDesktopHeader(only)) {
    return only;
  }
};

/**
 * An Outlook header block starts reply history at its sibling position. A
 * header whose subject is a forward introduces a forwarded message instead.
 */
export const outlookHeaderKind = (node: Node) => {
  const header = headerBlock(node);

  if (header) {
    return leadingLines(header).some((line) => forwardSubject.test(line))
      ? "forward"
      : "history";
  }
};

export const isOutlookDivider = (node: Node) =>
  outlookHeaderKind(node) === "history";
