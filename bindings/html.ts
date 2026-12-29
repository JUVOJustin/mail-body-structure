import {
  callHtmlHelper,
  callJson,
  hydrateSections,
  OP_HTML_PARSE_LEAN,
} from "./bridge.ts";
import type {
  HtmlStructureOptions,
  MailDocument,
  MailLinkWarning,
  MailMention,
  MailParseContext,
  MailStructure,
} from "./types.ts";

/**
 * The containers mail clients put their signature in: Gmail, Thunderbird, Outlook on the web and
 * the new Outlook (`#Signature`), Apple Mail on iOS and Proton Mail.
 */
export const isSignatureElement = (
  attribute: (name: string) => string | null | undefined
) =>
  callHtmlHelper<boolean>("isSignatureElement", attribute("class") ?? "", {
    id: attribute("id"),
    smart: attribute("data-smartmail"),
  });

/** Uses the start of the suffix to distinguish signatures from embedded content. */
export const isTrailingSignature = (followingText: string) =>
  callHtmlHelper<boolean>("isTrailingSignature", followingText);

export const htmlToText = (html: string) =>
  callHtmlHelper<string>("htmlToText", html);

/** Preserve quote and signature boundaries when a MIME message has no plain alternative. */
export const htmlMailText = (html: string) =>
  callHtmlHelper<string>("htmlMailText", html);

/** Return link-backed mentions with offsets in the normalized visible text. */
export const htmlMailBody = (html: string) =>
  callHtmlHelper<{ mentions: MailMention[]; text: string }>(
    "htmlMailBody",
    html
  );

/**
 * The plain alternative usually reads better than converted HTML, but only the HTML says where a
 * client's signature begins. Marks that line with the standard separator.
 */
export const plainMailText = (text: string, html: string | undefined) =>
  callHtmlHelper<string>("plainMailText", text, { html });

/**
 * The normalized text of an HTML body with the client markup evidence for it. Store `structure`
 * with `text`, or transfer it to another rendering with `alignMailStructure`, and pass it to
 * `parseEmailBody` later; the HTML itself is no longer needed.
 */
export const htmlMailStructure = (
  html: string,
  options?: HtmlStructureOptions
) =>
  callHtmlHelper<{
    mentions: MailMention[];
    structure: MailStructure;
    text: string;
  }>("htmlMailStructure", html, { ...options });

interface HtmlParseResult {
  document: MailDocument;
  linkWarnings: MailLinkWarning[];
  mentions: MailMention[];
  structure: MailStructure;
  text: string;
}

/** Offsets in this document refer to the normalized text returned alongside it. */
export const parseHtmlEmailBody = (
  html: string,
  context?: MailParseContext & HtmlStructureOptions
) => {
  const result = callJson<HtmlParseResult>(OP_HTML_PARSE_LEAN, html, context);
  hydrateSections(result.document.children, result.text);

  if (result.document.mentions) {
    result.document.mentions = result.mentions;
  }

  return result;
};
