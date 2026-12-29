import {
  callHelper,
  callJson,
  callObjectDocument,
  callRaw,
  rememberNormalizedRows,
} from "./bridge.ts";
import type {
  CardObjection,
  MailAnnotationOptions,
  MailDocument,
  MailLinkWarning,
  MailSection,
  MailStructure,
  MailThread,
  ParseOptions,
  QuotedMail,
  SectionKind,
  SignatureEvidence,
  ThreadMessage,
} from "./types.ts";

export type {
  CardObjection,
  MailAnnotationOptions,
  MailDocument,
  MailHistoryOptions,
  MailLinkWarning,
  MailParseContext,
  MailSection,
  MailStructure,
  MailStructureKind,
  MailStructureRange,
  MailStructureSource,
  MailThread,
  ParseOptions,
  QuotedMail,
  QuotedMailHeader,
  SectionKind,
  SignatureEvidence,
  ThreadMessage,
} from "./types.ts";

export { parseMailBody, quoteMailBody, renderMailBody } from "./body.ts";

export type {
  BodyAttributeValue,
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  ElementRenderer,
  MailBodyDocument,
  MailBodyFormat,
  MailBodyOptions,
  QuoteOptions,
  RenderElementContext,
  RenderMailOptions,
} from "./types.ts";

export {
  htmlMailBody,
  htmlMailStructure,
  htmlMailText,
  htmlToText,
  isSignatureElement,
  isTrailingSignature,
  parseHtmlEmailBody,
  plainMailText,
} from "./html.ts";

export type { HtmlStructureOptions } from "./types.ts";

export { mentionFromLink, mentionsInText } from "./mentions.ts";

export type { MailMention, MentionTarget } from "./types.ts";

interface CallbackPrompt {
  request?:
    | "canSplit"
    | "contactExtensionEnd"
    | "isFooterImage"
    | "refineQuotedFooter";
  lines: string[];
  kinds: SectionKind[];
  start: number;
  slot: "decision" | "finalDecision";
  images?: string[];
  decisive?: number[];
  document?: MailDocument;
  analysis?: readonly unknown[];
}

interface CallbackState extends ParseOptions {
  refine: boolean;
  split: boolean;
  images: boolean;
  extend: boolean;
  extensions: { start: number; end: number | undefined }[];
  footerImages?: (boolean | undefined)[];
  refined?: SectionKind[];
  after?: number;
  decision?: boolean;
  finalDecision?: boolean;
  analysis?: readonly unknown[];
}

const parseWithCallbacks = (source: string, options: ParseOptions) => {
  const { canSplit, isFooterImage, contactExtensionEnd, refineQuotedFooter } =
    options;

  const state: CallbackState = {
    ...options,
    refine: Boolean(refineQuotedFooter),
    split: Boolean(canSplit),
    images: Boolean(isFooterImage),
    extend: Boolean(contactExtensionEnd),
    extensions: [],
  };

  for (;;) {
    const value = callJson<MailDocument | CallbackPrompt>(17, source, state);

    if (!("request" in value) || !value.request) {
      // SAFETY: once no callback request is present, op 17 returns the final MailDocument.
      return value as MailDocument;
    }

    const { lines, kinds, start, images, document } = value;
    let agreed = document;
    state.analysis = value.analysis ?? state.analysis;

    if (images) {
      state.footerImages = images.map((line) => isFooterImage?.(line));
      state.images = false;

      if (value.decisive?.some((i) => state.footerImages?.[i])) {
        continue;
      }
    }

    switch (value.request) {
      case "refineQuotedFooter": {
        if (options.thread) {
          refineQuotedFooter?.(lines, kinds, start, options.thread);
        }

        state.refined = kinds;
        break;
      }

      case "canSplit": {
        const decision = canSplit?.(lines, kinds);
        state[value.slot] = decision;

        if (!decision) {
          agreed = undefined;

          if (value.slot === "decision") {
            state.analysis = undefined;
          }
        }

        break;
      }

      case "contactExtensionEnd": {
        state.extensions.push({
          start,
          end: contactExtensionEnd?.(lines, start, kinds),
        });
        state.after = start + 1;
        break;
      }

      default: {
        break;
      }
    }

    if (agreed) {
      return agreed;
    }
  }
};

/**
 * Parse a decoded message body, retaining exact offsets into the input. Each history section
 * holds the mails that it quotes as `quoted`, and a message section the mail that it
 * forwards, unless `history: { nested: false }` is passed.
 */
export const parseEmailBody = (source: string, options?: ParseOptions) =>
  options?.canSplit ||
  options?.refineQuotedFooter ||
  options?.isFooterImage ||
  options?.contactExtensionEnd
    ? parseWithCallbacks(source, options)
    : callObjectDocument<MailDocument>(source, options);

/** Reclassify uncertain signatures as message text without mutating the parsed document. */
export const authoredSections = (
  body: string,
  children: readonly MailSection[]
) =>
  callHelper<readonly MailSection[] | undefined>("authoredSections", body, {
    sections: children,
  }) ?? children;

/** Return undefined when the entire source is authored, or a reduced body (possibly empty). */
export const compactMailText = (
  body: string,
  sections: readonly MailSection[]
) => callHelper<string | undefined>("compactMailText", body, { sections });

export const isMobileClientLine = (line: string) =>
  callHelper<boolean>("isMobileClientLine", line);

export const isForwardHeader = (source: string, mail: QuotedMail) =>
  callHelper<boolean>("isForwardHeader", source, { mail });

export const withoutClosing = (text: string) =>
  callHelper<string>("withoutClosing", text);

export const markQuotedLegalFooter = (
  lines: string[],
  kinds: SectionKind[],
  start: number,
  thread: MailThread
) => {
  const values = callHelper<SectionKind[]>("markQuotedLegalFooter", "", {
    rows: lines,
    kinds,
    start,
    thread: { at: thread.at, index: thread.index },
    normalized:
      thread.normalizeLine && lines.map((row) => thread.normalizeLine?.(row)),
  });

  for (const [index, value] of values.entries()) {
    kinds[index] = value;
  }
};

export const inspectMailLink = (label: string, href: string) =>
  callHelper<MailLinkWarning | undefined>("inspectMailLink", label, { href });

export const keepsAuthoredText = (evidence?: SignatureEvidence) =>
  callHelper<boolean>("keepsAuthoredText", evidence ?? "");

export const rowObjection = (raw: string) =>
  callHelper<CardObjection | undefined>("rowObjection", raw);

export const cardObjection = (
  rows: readonly string[],
  above?: readonly string[],
  owned?: boolean
) =>
  callHelper<CardObjection | undefined>("cardObjection", "", {
    rows,
    above,
    owned,
  });

/** Whether a source line holds an online-meeting join link. */
export const isMeetingLink = (line: string) =>
  callHelper<boolean>("isMeetingLink", line);

export const annotateMailBody = (
  source: string,
  sections: readonly MailSection[],
  options?: MailAnnotationOptions
) => {
  const value = callJson<string | { error: string }>(7, source, {
    ...options,
    sections,
  });

  if (value instanceof Object && "error" in value) {
    throw new RangeError(value.error);
  }

  return value;
};

export const stripMailAnnotations = (text: string) => callJson<string>(8, text);

/** Persist section boundaries, evidence and nesting, without message text or identifiers. */
export const writeMailDirectives = (
  source: string,
  sections: readonly MailSection[]
) => {
  const value = callJson<string | { error: string }>(6, source, sections);

  if (value instanceof Object && "error" in value) {
    throw new RangeError(value.error);
  }

  return value;
};

export const readMailDirectives = (source: string, directives: string) => {
  // SAFETY: op 3 returns MailSection[] or null.
  const parsed = JSON.parse(callRaw(3, source, directives)) as
    | MailSection[]
    | null;

  return parsed ?? undefined;
};

export const alignMailStructure = (
  structure: MailStructure,
  from: string,
  to: string
) =>
  callHelper<MailStructure | undefined>("alignMailStructure", from, {
    structure,
    to,
  });

export const quotedContentLines = (quote: string) =>
  callHelper<string[]>("quotedContentLines", quote);

export const markTextSignature = (text: string, signature: string) =>
  callHelper<string>("markTextSignature", text, { signature });

export const singleSignatureSeparator = (text: string) =>
  callHelper<string>("singleSignatureSeparator", text);

export const startsWithHistory = (text: string) =>
  callHelper<boolean>("startsWithHistory", text);

export const signatureDelimiter = {
  test: (line: string) => callHelper<boolean>("signatureDelimiter", line),
};

export const plainLine = (line: string) =>
  callHelper<string>("plainLine", line);

export const comparable = (
  line: string,
  normalizeLine?: ThreadMessage["normalizeLine"]
) =>
  callHelper<string>("comparable", normalizeLine ? normalizeLine(line) : line);

export const extendsEarlierLine = (thread: MailThread, line: string) =>
  callHelper<boolean>("extendsEarlierLine", line, {
    thread: { at: thread.at, index: thread.index },
  });

interface RawThreadResult {
  error?: string;
  footers: [string, [string, number][]][];
  threads: [string, MailThread][];
  lines: string[][];
  authors: (string | null)[];
  mailboxes: (string | null)[];
  unquotedTailStarts: number[];
  lengths: number[];
  occurrences: [string, [number, number][]][];
}

const missing = (value: string | null) => value ?? undefined;

/** Index correspondence in chronological order. Each identifier must be unique. */
export const createMailThreads = (correspondence: readonly ThreadMessage[]) => {
  const messages = correspondence.map(
    ({ author, id, body, from, structure, normalizeLine }) => ({
      author,
      id,
      body,
      from,
      structure: structuredClone(structure),
      normalizeLine,
    })
  );

  const payload = messages.map(({ normalizeLine, ...message }, at) => {
    if (!normalizeLine) {
      return message;
    }

    const lines = callHelper<string[]>("callbackLines", message.body);

    const { normalized } = rememberNormalizedRows(
      messages,
      at,
      lines,
      normalizeLine
    );

    return { ...message, normalized };
  });

  const result = callHelper<RawThreadResult>("createMailThreads", "", {
    messages: payload,
  });

  if (result.error) {
    throw new RangeError(result.error);
  }

  const { footers, threads, ...rest } = result;

  const index: MailThread["index"] = {
    lines: rest.lines,
    authors: rest.authors.map(missing),
    mailboxes: rest.mailboxes.map(missing),
    unquotedTailStarts: rest.unquotedTailStarts,
    lengths: new Set(rest.lengths),
    occurrences: new Map(rest.occurrences),
    messages,
  };

  const known = new Map(footers.map(([id, entries]) => [id, new Map(entries)]));

  for (const [, thread] of threads) {
    thread.index = index;
    thread.normalizeLine = messages[thread.at].normalizeLine;

    if (thread.from) {
      thread.confirmedFooters = known.get(thread.from);
    }
  }

  return new Map(threads);
};
