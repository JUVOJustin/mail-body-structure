import { parseProjectedBody } from "./parse-sections.ts";
import type { ParseOptions } from "./parse-sections.ts";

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

export type { MailParseContext, MailThread, ThreadMessage } from "./thread.ts";

/** Parse a decoded message body, retaining exact offsets into the input. */
export const parseEmailBody = (source: string, options?: ParseOptions) =>
  parseProjectedBody(source, options);
