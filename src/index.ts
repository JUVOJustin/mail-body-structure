import { withNestedHistory } from "./nested-history.ts";
import { parseProjectedBody } from "./parse-sections.ts";
import type { ParseOptions } from "./parse-sections.ts";

export { inspectMailLink } from "./link-warning.ts";

export type { MailLinkWarning } from "./link-warning.ts";

export type {
  MailDocument,
  MailSection,
  ParseOptions,
  SectionKind,
} from "./parse-sections.ts";

export type { CardObjection, SignatureEvidence } from "./signature-evidence.ts";

export {
  cardObjection,
  keepsAuthoredText,
  rowObjection,
} from "./signature-evidence.ts";

export { isMeetingLink } from "./meeting.ts";

export { annotateMailBody, stripMailAnnotations } from "./annotations.ts";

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
export const parseEmailBody = (source: string, options?: ParseOptions) =>
  parseProjectedBody(source, withNestedHistory(options));
