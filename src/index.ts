import { footerOptions } from "./footer-boundaries.ts";
import { preserveAuthoredTail } from "./mail-footer-safety.ts";
import {
  extendContactTail,
  foldDisclaimer,
  foldFooterNotices,
} from "./mail-footer-tail.ts";
import { withNestedHistory } from "./nested-history.ts";
import { parseProjectedBody } from "./parse-sections.ts";
import type { ParseOptions } from "./parse-sections.ts";

export { authoredSections, compactMailText } from "./authored.ts";

export { isMobileClientLine } from "./signature-lexicon.ts";

export {
  isForwardHeader,
  withoutClosing,
  markQuotedLegalFooter,
} from "./footer-boundaries.ts";

export { inspectMailLink } from "./link-warning.ts";

export type { MailLinkWarning } from "./link-warning.ts";

export type {
  MailDocument,
  MailSection,
  ParseOptions,
  SectionKind,
} from "./parse-sections.ts";

export type { SignatureEvidence } from "./evidence.ts";

export type { CardObjection } from "./signature-evidence.ts";

export { keepsAuthoredText } from "./evidence.ts";

export { cardObjection, rowObjection } from "./signature-evidence.ts";

export { isMeetingLink } from "./meeting.ts";

export {
  annotateMailBody,
  readMailDirectives,
  stripMailAnnotations,
  writeMailDirectives,
} from "./annotations.ts";

export type { MailAnnotationOptions } from "./annotations.ts";

export { alignMailStructure } from "./structure.ts";

export type {
  MailStructure,
  MailStructureKind,
  MailStructureRange,
  MailStructureSource,
} from "./structure.ts";

export {
  quotedContentLines,
  markTextSignature,
  singleSignatureSeparator,
  startsWithHistory,
  signatureDelimiter,
} from "./conventions.ts";

export {
  comparable,
  createMailThreads,
  extendsEarlierLine,
  plainLine,
} from "./thread.ts";

export type {
  MailHistoryOptions,
  MailParseContext,
  MailThread,
  ThreadMessage,
} from "./thread.ts";

export type { QuotedMail, QuotedMailHeader } from "./nested-history.ts";

/**
 * Parse a decoded message body, retaining exact offsets into the input. Each history section
 * holds the mails that it quotes as `quoted`, and a message section the mail that it
 * forwards, unless `history: { nested: false }` is passed.
 */
export const parseEmailBody = (source: string, options?: ParseOptions) => {
  const document = parseProjectedBody(
    source,
    withNestedHistory(footerOptions(options ?? {}))
  );

  const { children } = document;

  if (options?.layout !== false) {
    extendContactTail(source, children, options);
  }

  foldDisclaimer(source, children, options);
  preserveAuthoredTail(children);
  foldFooterNotices(source, children, options);

  return document;
};
