import {
  attribution,
  isAttribution,
  outlookHeader,
  quoted,
  sourceLines,
  signatureDelimiter,
} from "./conventions.ts";
import { mentionsInText } from "./mentions.ts";
import type { MailMention } from "./mentions.ts";
import {
  comparable,
  extendsEarlierLine,
  plainLine,
  seenBefore,
} from "./thread.ts";
import type { MailThread } from "./thread.ts";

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

export type { MailThread, ThreadMessage } from "./thread.ts";

export type SectionKind = "message" | "quote" | "signature";

export interface MailSection {
  type: SectionKind;
  /** UTF-16 offsets into the input, inclusive start and exclusive end. */
  start: number;
  end: number;
  value: string;
}

export interface MailDocument {
  type: "document";
  children: MailSection[];
  mentions?: MailMention[];
}

export interface ParseOptions {
  thread?: MailThread;
  /** Opaque source lines such as code blocks, zero-based half-open intervals. */
  protectedLines?: readonly (readonly [number, number])[];
  /** A format adapter may veto boundaries that split a structured block. */
  canSplit?: (lines: string[], kinds: SectionKind[]) => boolean;
  isFooterImage?: (line: string) => boolean;
  /** After two confirmed contact fields, extend to an exclusive line index.
   * Return the current index to stop scanning, or undefined to keep scanning. */
  contactExtensionEnd?: (
    lines: string[],
    start: number,
    kinds: SectionKind[]
  ) => number | undefined;
  /** Optionally refine an attributed reply after history matching. */
  refineQuotedFooter?: (
    lines: string[],
    kinds: SectionKind[],
    start: number,
    thread: MailThread
  ) => void;
}

const codePlaceholder = "\u0000";

const signoff =
  /^(?:(?:und )?mit (?:den |den aller)?(?:besten|freundlichen|herzlichen) grüßen|(?:beste|viele|liebe|freundliche) grüße|(?:kind|best|warm) regards)[,!]?$/iu;

const namedSignoff =
  /^Grüße,\s+\p{Lu}[\p{L}\p{M}'’-]*(?: \p{Lu}[\p{L}\p{M}'’-]*)?$/u;

const delimiter = signatureDelimiter;

const mobileSignature =
  /^(?:Sent from my (?:iPhone|iPad)|Von meinem (?:iPhone|iPad) gesendet)\.?$/iu;

const postscript = /^P\.?\s*S[.:]\s/iu;

// Only an attribution, an attributed quote or an earlier one in the same thread marks a reply
// history. Any other quotation is the author's content and stays visible, however long.
const markQuotes = (lines: string[], kinds: SectionKind[]) => {
  let inThread = false;

  for (let i = 0; i < lines.length; i += 1) {
    if (!quoted.test(lines[i])) {
      continue;
    }

    const start = i;

    while (i < lines.length && quoted.test(lines[i])) {
      i += 1;
    }

    let previous = start - 1;

    while (previous >= 0 && !lines[previous].trim()) {
      previous -= 1;
    }

    let introduced = -1;

    if (previous >= 0 && attribution.test(plainLine(lines[previous]))) {
      introduced = previous;
    } else if (previous > 0 && isAttribution(lines, previous)) {
      introduced = previous - 1;
    }

    if (
      inThread ||
      introduced !== -1 ||
      isAttribution(lines, start) ||
      (start + 1 < i &&
        attribution.test(
          `${plainLine(lines[start])} ${plainLine(lines[start + 1])}`
        ))
    ) {
      kinds.fill("quote", introduced === -1 ? start : introduced, i);
      inThread = true;
    }

    i -= 1;
  }
};

const matchOutlookLines = (lines: string[], thread: MailThread) => {
  const known = lines.map((line) => Boolean(line) && seenBefore(thread, line));

  for (const [i, line] of lines.entries()) {
    if (!line || line === codePlaceholder || known[i]) {
      continue;
    }

    let joined = line;

    // Outlook can hard-wrap one earlier line. Match whole adjacent lines, not
    // partial prefixes, and never join across a blank line or a header field.
    for (let j = i + 1; j < Math.min(i + 4, lines.length); j += 1) {
      if (!lines[j] || lines[j] === codePlaceholder || known[j]) {
        break;
      }

      joined = `${joined} ${lines[j]}`;

      if (seenBefore(thread, joined)) {
        known.fill(true, i, j + 1);
        break;
      }
    }
  }

  return known;
};

const markOutlookAnswers = (
  lines: string[],
  kinds: SectionKind[],
  thread: MailThread,
  start: number
) => {
  const tail = lines
    .slice(start)
    .map((line) => comparable(line, thread.normalizeLine));

  // A nested Outlook header belongs to the quoted copy. A standalone field
  // can itself be an inline answer.
  for (let i = start; i < lines.length; i += 1) {
    const header = outlookHeader(lines, i);

    if (header) {
      tail.fill(codePlaceholder, i - start, header.end - start + 1);
      i = header.end;
    }
  }

  const known = matchOutlookLines(tail, thread);
  const nonempty = tail.flatMap((text, i) => (text ? [i] : []));
  const candidates = nonempty.filter((i) => tail[i].length >= 12);

  const anchored = candidates.filter(
    (i) => known[i] || extendsEarlierLine(thread, tail[i])
  );

  if (anchored.length && anchored.length * 2 >= candidates.length) {
    for (const [j, i] of nonempty.entries()) {
      if (known[i] || tail[i] === codePlaceholder) {
        continue;
      }

      if (
        tail[i].length >= 12 ||
        (known[nonempty[j - 1]] && known[nonempty[j + 1]])
      ) {
        kinds[start + i] = "message";
      }
    }

    // Blank lines between two answers belong to them.
    let last = -1;

    for (const [j, line] of lines.entries()) {
      if (!line.trim()) {
        continue;
      }

      if (kinds[j] === "message" && kinds[last] === "message") {
        kinds.fill("message", last + 1, j);
      }

      last = j;
    }

    return start;
  }
};

/**
 * Everything from an Outlook header on repeats earlier mail. When most of it matches messages
 * the conversation contains, the lines that don't are answers typed into the history and stay visible.
 */
const markOutlookHistory = (
  lines: string[],
  kinds: SectionKind[],
  thread?: MailThread
) => {
  for (let i = 0; i < lines.length; i += 1) {
    const header = kinds[i] === "message" ? outlookHeader(lines, i) : null;

    if (!header) {
      continue;
    }

    // A header without authored text before it is a forwarded or pasted message.
    if (!lines.slice(0, header.start).some((line) => line.trim())) {
      return;
    }

    kinds.fill("quote", header.start, lines.length);

    if (!thread) {
      return;
    }

    return markOutlookAnswers(lines, kinds, thread, header.end + 1);
  }
};

// Repeated trailing contact lines from the same author are evidence of a signature.
const markRepeatedSignature = (
  lines: string[],
  kinds: SectionKind[],
  thread?: MailThread
) => {
  if (!thread || kinds.includes("signature")) {
    return;
  }

  const { authors, lines: others, occurrences } = thread.index;
  let limit = kinds.findIndex((kind) => kind !== "message");
  limit = limit === -1 ? lines.length : limit;

  const tail: { line: string; position: number }[] = [];

  // Only short tails are candidates. A preceding authored line is required.
  for (let i = limit - 1; i >= 0 && tail.length < 21; i -= 1) {
    const line = comparable(lines[i], thread.normalizeLine);

    if (line) {
      tail.push({ line, position: i });
    }
  }

  tail.reverse();

  for (let s = 1; s <= tail.length - 3; s += 1) {
    const { line, position: start } = tail[s];

    if (line.length > 60 || line.endsWith("?")) {
      continue;
    }

    const candidate = tail.slice(s);

    const repeated = occurrences
      .get(line)
      ?.some(
        ([m, at]) =>
          m !== thread.at &&
          authors[m] === authors[thread.at] &&
          candidate.every((entry, k) => others[m][at + k] === entry.line)
      );

    if (repeated) {
      kinds.fill("signature", start, limit);

      return;
    }
  }
};

const isFooterBoundary = (kind: SectionKind, line: string) =>
  kind === "quote" ||
  line === codePlaceholder ||
  quoted.test(line) ||
  postscript.test(line);

// A sign-off alone can introduce a personal postscript. Require an identifiable
// contact footer and stop before a new paragraph of prose or an inline answer.
const contactFooterEnd = (
  lines: string[],
  kinds: SectionKind[],
  start: number,
  options: ParseOptions
) => {
  const beginsWithImage = options.isFooterImage?.(lines[start].trim());
  let legalNotice = false;
  let contacts = 0;
  let confirmedEnd = start;
  let end = start + 1;

  for (; end < Math.min(lines.length, start + 60); end += 1) {
    const line = lines[end].trim();

    if (isFooterBoundary(kinds[end], line)) {
      break;
    }

    if (contacts >= 2) {
      const after = options.contactExtensionEnd?.(lines, end, kinds);

      if (after !== undefined && after > end) {
        return after;
      }

      if (after === end) {
        break;
      }
    }

    const contact =
      /(?:mailto:|https?:\/\/|\b(?:Tel(?:efon)?|Fon|Phone|Mobil)[:. ]+\+?\d)/iu.test(
        line
      );

    const legal =
      /vertraulich|empfänger|confidential|intended recipient/iu.test(line);

    const image = options.isFooterImage?.(line);
    legalNotice ||= legal;

    if (contact || legal || image) {
      contacts += Number(contact);
      confirmedEnd = end + 1;
    } else if (line.length > 65 || /[?!]|[.]$/u.test(line)) {
      break;
    }
  }

  return contacts >= 2 && (!beginsWithImage || legalNotice)
    ? confirmedEnd
    : start;
};

const markSignatures = (
  lines: string[],
  kinds: SectionKind[],
  options: ParseOptions
) => {
  let signature = false;

  for (const [i, line] of lines.entries()) {
    if (kinds[i] === "quote" || line === codePlaceholder) {
      signature = false;
      continue;
    }

    const trimmed = line.trim();

    if (
      kinds[i] === "message" &&
      (signoff.test(trimmed) ||
        namedSignoff.test(trimmed) ||
        options.isFooterImage?.(trimmed))
    ) {
      kinds.fill("signature", i, contactFooterEnd(lines, kinds, i, options));
    }

    if (isFooterBoundary(kinds[i], line)) {
      signature = false;
    } else if (delimiter.test(line) && lines[i + 1] !== undefined) {
      signature = true;
    }

    if (
      signature ||
      (kinds[i] === "message" && mobileSignature.test(trimmed))
    ) {
      kinds[i] = "signature";
    }
  }
};

// A gap between structural sections belongs to its preceding section. Preserve
// the whitespace itself in the source span without inventing authored content.
const assignBlankLines = (lines: string[], kinds: SectionKind[]) => {
  let previous = -1;

  for (let i = 0; i <= lines.length; i += 1) {
    if (i < lines.length && !lines[i].trim()) {
      continue;
    }

    const before = kinds[previous];
    const after = kinds[i];

    if (i > previous + 1 && before !== "message" && after !== "message") {
      kinds.fill(before ?? after ?? "message", previous + 1, i);
    }

    previous = i;
  }
};

/** Parse a decoded message body into contiguous sections without rewriting its source. */
export const parseEmailBody = (
  source: string,
  options: ParseOptions = {}
): MailDocument => {
  const { lines, offsets } = sourceLines(source);
  const prose = options.protectedLines?.length ? [...lines] : lines;

  for (const [start, end] of options.protectedLines ?? []) {
    prose.fill(codePlaceholder, start, end);
  }

  const mentions = /<mailto:/iu.test(source)
    ? prose.flatMap((line, i) =>
        mentionsInText(line).map((mention) => ({
          ...mention,
          end: offsets[i] + mention.end,
          start: offsets[i] + mention.start,
        }))
      )
    : [];

  const document: MailDocument = { children: [], type: "document" };

  if (mentions.length) {
    document.mentions = mentions;
  }

  const kinds = lines.map((): SectionKind => "message");

  if (source.includes(">")) {
    markQuotes(prose, kinds);
  }

  const historyStart = source.includes(":")
    ? markOutlookHistory(prose, kinds, options.thread)
    : undefined;

  markSignatures(prose, kinds, options);
  markRepeatedSignature(prose, kinds, options.thread);

  if (historyStart !== undefined && options.thread) {
    options.refineQuotedFooter?.(prose, kinds, historyStart, options.thread);
  }

  assignBlankLines(lines, kinds);

  if (
    options.canSplit &&
    kinds.some((kind) => kind !== "message") &&
    !options.canSplit(lines, kinds)
  ) {
    document.children.push({
      end: source.length,
      start: 0,
      type: "message",
      value: source,
    });

    return document;
  }

  const { children } = document;
  let first = 0;

  for (let i = 1; i <= lines.length; i += 1) {
    if (kinds[i] !== kinds[first]) {
      const start = offsets[first];
      const end = offsets[i] ?? source.length;
      children.push({
        end,
        start,
        type: kinds[first],
        value: source.slice(start, end),
      });
      first = i;
    }
  }

  return document;
};
