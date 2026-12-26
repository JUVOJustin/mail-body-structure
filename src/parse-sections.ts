import { ownedCardStart } from "./closing-block.ts";
import {
  attribution,
  datedAttribution,
  datedMailboxAttribution,
  isAttribution,
  pastedMessage,
  isHeaderRule,
  outlookHeader,
  quoted,
  sourceLines,
  signatureDelimiter,
  startsMail,
  wrappedAttribution,
} from "./conventions.ts";
import { keepsAuthoredText } from "./evidence.ts";
import type { SignatureEvidence } from "./evidence.ts";
import { lineFeatures } from "./layout-features.ts";
import { recurringSignatures, tailsOfSections } from "./layout-recurrence.ts";
import type { MessageTails } from "./layout-recurrence.ts";
import { shownInCard, threadAuthorName } from "./layout-thread.ts";
import type { VisibleCards } from "./layout-thread.ts";
import { layoutSignatures } from "./layout.ts";
import type { LayoutInput, LayoutMark } from "./layout.ts";
import { isMeetingLink, meetingBlocks } from "./meeting.ts";
import { mentionsInText } from "./mentions.ts";
import type { MailMention } from "./mentions.ts";
import { nestHistory } from "./nested-history.ts";
import type { QuotedMail, ReadQuotedMail } from "./nested-history.ts";
import { quotedDeliveryRows, senderTip } from "./outlook-delivery.ts";
import { quotedPeers } from "./quoted-evidence.ts";
import { withRows } from "./row-cache.ts";
import { ownerOf } from "./sender-words.ts";
import type { Owner } from "./sender-words.ts";
import { cardElement, certainEnd, closedEnd } from "./signature-core.ts";
import {
  identityLine,
  isAuthoredSentence,
  isCardField,
  isFooterParagraph,
  isShortDisclaimer,
  isTemplateNotice,
  isWrappedDisclaimer,
  rowObjection,
  semanticSignatureRange,
  standaloneImage,
} from "./signature-evidence.ts";
import type { CardObjection, SentBefore } from "./signature-evidence.ts";
import {
  closingOf,
  isClosing,
  isDatedAbsence,
  isMobileClientLine,
  isMotto,
  isSignOff,
  isThanks,
  postscript,
} from "./signature-lexicon.ts";
import { lineSpan, markRanges, structureRanges } from "./structure.ts";
import type { MailStructure, MailStructureRange } from "./structure.ts";
import { knownThreadFooter } from "./thread-footer.ts";
import {
  comparable,
  extendsEarlierLine,
  heldEarlier,
  holdsOnlyImages,
  plainLine,
  seenBefore,
  withoutImageIds,
} from "./thread.ts";
import type { MailParseContext, MailThread } from "./thread.ts";

export type SectionKind = "message" | "quote" | "signature";

export interface MailSection {
  /** Why the signature is only possible; see `SignatureEvidence`. */
  signatureEvidence?: SignatureEvidence;
  type: SectionKind;
  /** UTF-16 offsets into the input, inclusive start and exclusive end. */
  start: number;
  end: number;
  value: string;
  /** The mails that the section holds, in source order. Those of a `quote` section cover it.
   * In a `message` section they are forwarded mails of kind `forward`: they run from the
   * start of the first one to the end of the section, and the text above is the author's
   * note. Absent with `history: { nested: false }`, for history beyond the caps and on
   * sections without mails. */
  quoted?: QuotedMail[];
}

export interface MailDocument {
  type: "document";
  children: MailSection[];
  mentions?: MailMention[];
}

export interface ParseOptions extends MailParseContext {
  /** Client markup evidence for this exact text, from `htmlMailStructure` or `alignMailStructure`.
   * Its ranges take precedence over the text heuristic. */
  structure?: MailStructure;
  /** Opaque source lines such as code blocks, zero-based half-open intervals. Without it, the
   * rows inside Markdown code fences are opaque. */
  protectedLines?: readonly (readonly [number, number])[];
  /** A format adapter may veto boundaries that split a structured block. It can be asked about
   * the layout split, the fallback without layout signatures and a proposed trailing footer.
   * Reuse any expensive format analysis within a parse. */
  canSplit?: (lines: string[], kinds: SectionKind[]) => boolean;
  isFooterImage?: (line: string) => boolean;
  /** After confirming a signature, extend to an exclusive line index within the authored run.
   * Return the current index to stop scanning, or undefined to keep scanning. */
  contactExtensionEnd?: (
    lines: string[],
    start: number,
    kinds: SectionKind[]
  ) => number | undefined;
  /** Refine remaining unmatched lines after comparing the attributed history and any complete copy. */
  refineQuotedFooter?: (
    lines: string[],
    kinds: SectionKind[],
    start: number,
    thread: MailThread
  ) => void;
}

interface ProjectionOptions extends ParseOptions {
  /** Adapter evidence aligned one-to-one with source lines, only for the heuristic. */
  signatureEvidenceLines?: readonly string[];
  /** Original link destinations retained for exact comparison across formats. */
  signatureReferenceLines?: readonly string[];
  /** Authored HTML cannot override a mail client’s explicit reply boundary. */
  confirmedHistoryLines?: readonly (readonly [number, number])[];
  confirmedSignatureLines?: readonly (readonly [number, number])[];
  /** Blocks whose literal text can still contain explicit quotation or mail separators. */
  semanticProtectedLines?: readonly (readonly [number, number])[];
  /** Read the message as a first one: its layout signatures stay visible. */
  asFirst?: boolean;
  /** Leave the recurrence pass out: only what the other rules find counts. */
  recurrence?: false;
  /**
   * Read the message for the signatures that stayed visible in it. Rows that a rule keeps
   * in view only because they can be typed are no such signature.
   */
  forCards?: boolean;
  /** The text is one quoted mail, whose history `confirmedHistoryLines` already holds: no
   * rule looks for history in it. */
  quotedMail?: true;
}

const codePlaceholder = "\u0000";

const delimiter = signatureDelimiter;

const nonBlankAbove = (lines: readonly string[], at: number) => {
  let above = at - 1;

  while (above >= 0 && at - above <= 3 && !lines[above].trim()) {
    above -= 1;
  }

  return above >= 0 && lines[above].trim() ? above : -1;
};

const signerWords = 3;

const signsName = (line: string) => {
  const f = lineFeatures(line, 0);

  return (
    f.nameLike && f.words <= signerWords && closingOf(f.text) === undefined
  );
};

const signedAboveClient = (
  lines: readonly string[],
  kinds: readonly SectionKind[],
  at: number
) => {
  const name = nonBlankAbove(lines, at);
  const above = name === -1 ? -1 : nonBlankAbove(lines, name);

  if (
    above === -1 ||
    kinds[name] !== "message" ||
    kinds[above] !== "message" ||
    !signsName(lines[name])
  ) {
    return at;
  }

  const text = lines[above].trim();

  if (isSignOff(text)) {
    return nonBlankAbove(lines, above) === -1 ? at : above;
  }

  return /[.!?。！？]["”»)]?$/u.test(text) ? name : at;
};

const answeredBelow = (lines: string[], end: number) => {
  let next = end;

  while (next < lines.length && !lines[next].trim()) {
    next += 1;
  }

  return (
    next < lines.length &&
    lines[next] !== codePlaceholder &&
    !quoted.test(lines[next]) &&
    !attribution.test(plainLine(lines[next])) &&
    !isAttribution(lines, next)
  );
};

const quotedText = (lines: readonly string[], start: number, end: number) =>
  lines.slice(start, end).some((line) => /[\p{L}\p{N}]/u.test(line));

const leadInAbove = (lines: readonly string[], start: number) => {
  let previous = start - 1;

  while (previous >= 0 && !lines[previous].trim()) {
    previous -= 1;
  }

  return previous >= 0 && /[:：]$/u.test(plainLine(lines[previous]));
};

const quoteMarks = /^\s*>(?:[\s>]|$)/u;

const quoteMarked = (lines: readonly string[], start: number, end: number) =>
  lines.slice(start, end).every((line) => quoteMarks.test(line));

const matchOutlookLines = (lines: string[], thread: MailThread) => {
  const known = lines.map((line) => Boolean(line) && seenBefore(thread, line));

  for (const [i, line] of lines.entries()) {
    if (!line || line === codePlaceholder || known[i]) {
      continue;
    }

    let joined = line;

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

const quotedLetters = 12;
const quotedRowsRead = 40;

const hasText = (row: string) => /[\p{L}\p{N}]/u.test(row);

const heldRows = (rows: readonly string[], thread: MailThread) => {
  const held = rows.map(() => false);
  const read: number[] = [];

  for (let i = 0; i < rows.length && read.length < quotedRowsRead; i += 1) {
    if (hasText(rows[i])) {
      read.push(i);
      held[i] = rows[i].length >= quotedLetters && heldEarlier(thread, rows[i]);
    }
  }

  for (const [k, i] of read.entries()) {
    const before = read[k - 1];
    const after = read[k + 1];

    held[i] ||=
      (before !== undefined &&
        held[before] &&
        heldEarlier(thread, `${rows[before]} ${rows[i]}`)) ||
      (after !== undefined &&
        held[after] &&
        heldEarlier(thread, `${rows[i]} ${rows[after]}`));

    if (before !== undefined && held[before] && held[i]) {
      held.fill(true, before + 1, i);
    }
  }

  return held;
};

const quotesThread = (
  lines: readonly string[],
  start: number,
  end: number,
  thread: MailThread
) => {
  const rows = lines
    .slice(start, end)
    .map((line) => comparable(line, thread.normalizeLine));

  const text = rows.filter(hasText).join(" ");

  if (text.length >= quotedLetters && heldEarlier(thread, text)) {
    return true;
  }

  const held = heldRows(rows, thread);

  return held.some(Boolean) ? held : false;
};

const quotesThreadAgain = (
  lines: readonly string[],
  start: number,
  end: number,
  thread: MailThread
) => {
  const text = lines
    .slice(start, end)
    .flatMap((line) => {
      const row = comparable(line, thread.normalizeLine);

      return hasText(row) ? [row] : [];
    })
    .join(" ");

  return text.length < quotedLetters || quotesThread(lines, start, end, thread);
};

const firstPasted = (lines: string[]) => {
  const last = lines.findLastIndex((line) => quoted.test(line));

  for (let i = 0; i <= last; i += 1) {
    if (!quoted.test(lines[i]) && lines[i].trim() && pastedMessage(lines, i)) {
      return i;
    }
  }

  return lines.length;
};

const answeredRows = (
  lines: string[],
  start: number,
  end: number,
  thread: MailThread
) =>
  quotedText(lines, start, end) &&
  quoteMarked(lines, start, end) &&
  !leadInAbove(lines, start) &&
  answeredBelow(lines, end) &&
  quotesThread(lines, start, end, thread);

const fillHeld = (
  kinds: SectionKind[],
  start: number,
  held: readonly boolean[]
) => {
  for (const [i, row] of held.entries()) {
    if (row) {
      kinds[start + i] = "quote";
    }
  }
};

const attributedInside = (lines: string[], start: number, end: number) =>
  isAttribution(lines, start) ||
  (start + 1 < end &&
    (datedMailboxAttribution(
      plainLine(lines[start]),
      lines[start + 1],
      start + 2 < end
    ) ||
      wrappedAttribution(
        plainLine(lines[start]),
        plainLine(lines[start + 1])
      )));

const introducedAt = (lines: string[], start: number, end: number) => {
  let previous = start - 1;

  while (previous >= 0 && !lines[previous].trim()) {
    previous -= 1;
  }

  if (
    previous >= 0 &&
    (attribution.test(plainLine(lines[previous])) ||
      datedMailboxAttribution(
        plainLine(lines[previous]),
        lines[start],
        start + 1 < end
      ))
  ) {
    return previous;
  }

  return previous > 0 && isAttribution(lines, previous) ? previous - 1 : -1;
};

const markQuotes = (
  lines: string[],
  kinds: SectionKind[],
  thread?: MailThread
) => {
  let inThread = false;
  let confirmed = false;
  const pasted = thread ? firstPasted(lines) : -1;

  for (let i = 0; i < lines.length; i += 1) {
    if (!quoted.test(lines[i])) {
      continue;
    }

    const start = i;

    while (i < lines.length && quoted.test(lines[i])) {
      i += 1;
    }

    const introduced = introducedAt(lines, start, i);

    const attributed = introduced !== -1 || attributedInside(lines, start, i);

    const answered =
      !(inThread || attributed) &&
      thread !== undefined &&
      start < pasted &&
      (confirmed
        ? quotesThreadAgain(lines, start, i, thread)
        : answeredRows(lines, start, i, thread));

    if (Array.isArray(answered)) {
      fillHeld(kinds, start, answered);
    } else if (inThread || attributed || answered) {
      kinds.fill("quote", introduced === -1 ? start : introduced, i);
      inThread ||= attributed;
      confirmed = true;
    }

    i -= 1;
  }
};

const letters = (line: string) => line.replaceAll(/[^\p{L}\p{N}]+/gu, "");

const words = (line: string) =>
  line.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

const unrepeated = (preview: string[], following: readonly string[]) => {
  const repeated = new Set(following.flatMap(words));

  return preview.filter(
    (word, k) =>
      !repeated.has(word) &&
      !(
        k === preview.length - 1 &&
        [...repeated].some((other) => other.startsWith(word))
      )
  );
};

const previewsHistory = (tail: readonly string[], nonempty: number[]) => {
  const line = tail[nonempty[0]] ?? "";
  const preview = letters(line);
  const following: string[] = [];
  let covered = 0;

  for (const i of nonempty.slice(1, 40)) {
    if (covered > preview.length + 24) {
      break;
    }

    following.push(tail[i]);
    covered += letters(tail[i]).length;
  }

  const missing = unrepeated(words(line), following);

  return (
    preview.length >= 24 &&
    nonempty.length > 2 &&
    letters(following.join("")).startsWith(preview.slice(0, 24)) &&
    missing.length <= 2 &&
    missing.every((word) => word.length <= 6) &&
    covered > letters(tail[nonempty[1]]).length
  );
};

const maxCopies = 8;
const shortestCopy = 3;

const sameRow = (row: string, other = "") =>
  row === other || withoutImageIds(row) === withoutImageIds(other);

const gapsInCopy = (
  rows: number[],
  tail: string[],
  source: readonly string[]
) => {
  let at = 0;
  let first = -1;
  let last = -1;
  const gaps = new Set<number>();
  const alike: number[] = [];

  const imageAt = (k: number) =>
    k < source.length && holdsOnlyImages(source[k]);

  const skipImages = () => {
    while (imageAt(at)) {
      at += 1;
    }
  };

  for (const index of rows) {
    const row = tail[index];

    if (row === codePlaceholder || (at === source.length && row === "--")) {
      break;
    }

    const image = holdsOnlyImages(row);

    if (!(image || sameRow(row, source[at]))) {
      skipImages();
    }

    if (sameRow(row, source[at]) || (image && imageAt(at))) {
      if (row !== source[at]) {
        alike.push(index);
      }

      at += 1;
      first = first === -1 ? index : first;
      last = index;
    } else if (!image && /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(row)) {
      gaps.add(index);
    }
  }

  skipImages();

  return at === source.length ? { alike, first, gaps, last } : undefined;
};

const copyCandidates = (
  tail: string[],
  rows: number[],
  thread: MailThread,
  sender?: string
) => {
  const first = new Set(rows.slice(0, 3).map((i) => tail[i]));
  const candidates: number[] = [];
  const { lines, mailboxes } = thread.index;
  const oldest = Math.max(0, thread.at - maxCopies);

  for (let m = thread.at - 1; m >= oldest; m -= 1) {
    const source = lines[m];

    if (
      !(sender && mailboxes?.[m] && mailboxes[m] !== sender) &&
      source.length >= shortestCopy &&
      source.length <= rows.length &&
      first.has(source[0]) &&
      source.some((row) => row.length >= 12)
    ) {
      candidates.push(m);
    }
  }

  return candidates.toSorted((a, b) => lines[b].length - lines[a].length);
};

const alignedCopy = (
  tail: string[],
  rows: number[],
  thread: MailThread,
  sender?: string
) => {
  for (const m of copyCandidates(tail, rows, thread, sender)) {
    const source = thread.index.lines[m];
    const found = gapsInCopy(rows, tail, source);

    if (found) {
      const confirmed = sender && thread.index.mailboxes?.[m] === sender;

      return { ...found, confirmedSource: confirmed ? source : undefined };
    }
  }
};

const anchoredCopy = (
  tail: string[],
  nonempty: number[],
  known: boolean[],
  thread: MailThread,
  image: (i: number) => boolean
) => {
  const candidates = nonempty.filter((i) => tail[i].length >= 12 && !image(i));

  const anchored = candidates.filter(
    (i) => known[i] || extendsEarlierLine(thread, tail[i])
  );

  return anchored.length > 0 && anchored.length * 2 >= candidates.length;
};

const joinAnswers = (lines: string[], kinds: SectionKind[]) => {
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
};

const outlookLines = (
  lines: string[],
  thread: MailThread,
  start: number,
  isImage: (line: string) => boolean,
  sender?: string
) => {
  const tail = lines
    .slice(start)
    .map((line) => comparable(line, thread.normalizeLine));

  for (let i = start; i < lines.length; i += 1) {
    const header = outlookHeader(lines, i);

    if (header) {
      tail.fill(codePlaceholder, i - start, header.end - start + 1);
      i = header.end;
    }
  }

  const known = matchOutlookLines(tail, thread);
  const nonempty = tail.flatMap((text, i) => (text ? [i] : []));
  const raw = (i: number) => lines[start + i];
  const image = (i: number) => isImage(raw(i).trim());

  const prefixed =
    (sender !== undefined &&
      known[nonempty[1]] &&
      senderTip(raw(nonempty[0])) === sender) ||
    previewsHistory(tail, nonempty);

  if (prefixed) {
    known[nonempty[0]] = true;
  }

  const copy = alignedCopy(
    tail,
    prefixed ? nonempty.slice(1) : nonempty,
    thread,
    sender
  );

  for (const i of copy?.alike ?? []) {
    known[i] = true;
  }

  return { tail, known, nonempty, copy, raw, image };
};

const markOutlookAnswers = (
  lines: string[],
  kinds: SectionKind[],
  thread: MailThread,
  start: number,
  isImage: (line: string) => boolean,
  sender?: string,
  read = outlookLines(lines, thread, start, isImage, sender)
) => {
  const marked = kinds.slice(start);
  kinds.fill("quote", start);

  const { tail, known, nonempty, copy, raw, image } = read;

  if (!copy && !anchoredCopy(tail, nonempty, known, thread, image)) {
    return;
  }

  const delivery = quotedDeliveryRows(
    tail,
    nonempty,
    thread,
    raw,
    copy?.confirmedSource
  );

  let uncertain = !copy;

  for (const [j, i] of nonempty.entries()) {
    const added = copy?.gaps.has(i) && !quoted.test(raw(i));

    if (
      marked[i] === "quote" ||
      (known[i] && !added) ||
      delivery.has(i) ||
      tail[i] === codePlaceholder
    ) {
      continue;
    }

    const before = nonempty[j - 1];
    const after = nonempty[j + 1];

    const answer = image(i)
      ? kinds[start + before] === "message"
      : added || tail[i].length >= 12 || (known[before] && known[after]);

    if (answer) {
      kinds[start + i] = "message";
      uncertain ||= !added;
    }
  }

  joinAnswers(lines, kinds);

  return uncertain ? start : undefined;
};

const markOutlookHistory = (
  lines: string[],
  kinds: SectionKind[],
  thread?: MailThread,
  isFooterImage?: (line: string) => boolean
) => {
  for (let i = 0; i < lines.length; i += 1) {
    if (kinds[i] !== "message") {
      continue;
    }

    const outlook = outlookHeader(lines, i);
    const header = outlook ?? datedAttribution(lines, i);

    if (!header) {
      continue;
    }

    if (!lines.slice(0, header.start).some((line) => line.trim())) {
      return;
    }

    kinds.fill("quote", header.start, thread ? header.end + 1 : lines.length);

    if (!thread) {
      return;
    }

    return markOutlookAnswers(
      lines,
      kinds,
      thread,
      header.end + 1,
      (line) => standaloneImage.test(line) || Boolean(isFooterImage?.(line)),
      outlook ? lineFeatures(outlook.sender, 0).mailboxes[0] : undefined
    );
  }
};

const headerInRange = (lines: string[], { start, end }: MailStructureRange) => {
  for (let i = start, rows = 0; i < end && rows < 3; i += 1) {
    if (lines[i].trim()) {
      const header = outlookHeader(lines, i);

      if (header) {
        return header;
      }

      rows += 1;
    }
  }
};

const answersInStructuredHistory = (
  lines: string[],
  kinds: readonly SectionKind[],
  structure: readonly MailStructureRange[],
  options: ProjectionOptions
) => {
  const { thread, isFooterImage } = options;

  const answers = new Set<number>();

  if (!thread) {
    return { answers, ranges: structure };
  }

  for (const range of structure) {
    const header =
      range.kind === "history" && range.source === "outlook-header"
        ? headerInRange(lines, range)
        : undefined;

    if (!header) {
      continue;
    }

    const view = kinds.slice(0, range.end);
    const shown = lines.slice(0, range.end);
    const start = header.end + 1;
    const [sender] = lineFeatures(header.sender, 0).mailboxes;

    const isImage = (line: string) =>
      standaloneImage.test(line) || Boolean(isFooterImage?.(line));

    const read = outlookLines(shown, thread, start, isImage, sender);
    const { copy } = read;

    if (!copy) {
      continue;
    }

    markOutlookAnswers(shown, view, thread, start, isImage, sender, read);

    for (let i = start + copy.first; i < start + copy.last; i += 1) {
      if (view[i] === "message") {
        answers.add(i);
      }
    }
  }

  if (!answers.size) {
    return { answers, ranges: structure };
  }

  const ranges = structure.flatMap((range) => {
    if (range.kind !== "history") {
      return [range];
    }

    const pieces: MailStructureRange[] = [];

    for (let i = range.start; i < range.end; i += 1) {
      if (answers.has(i)) {
        continue;
      }

      const last = pieces.at(-1);

      if (last?.end === i) {
        last.end = i + 1;
      } else {
        pieces.push({ ...range, end: i + 1, start: i });
      }
    }

    return pieces;
  });

  return { answers, ranges };
};

const sameSignatureAuthor = (thread: MailThread, peer: number) =>
  thread.from
    ? peer < thread.at && thread.index.mailboxes?.[peer] === thread.from
    : peer !== thread.at &&
      thread.index.authors[peer] === thread.index.authors[thread.at];

const sentBeforeBy: (lines: string[], thread: MailThread) => SentBefore =
  (lines, thread) => (start, end) =>
    lines.slice(start, end).every((line) => {
      const text = comparable(line, thread.normalizeLine);

      return Boolean(
        text &&
        thread.index.occurrences
          .get(text)
          ?.some(
            ([m, at]) =>
              sameSignatureAuthor(thread, m) &&
              at >= (thread.index.unquotedTailStarts?.[m] ?? Infinity)
          )
      );
    });

const earlierCopies = (thread: MailThread, candidate: readonly string[]) => {
  const { lines: others, occurrences } = thread.index;

  return (occurrences.get(candidate[0]) ?? []).filter(
    ([m, at]) =>
      sameSignatureAuthor(thread, m) &&
      at > 0 &&
      at >= (thread.index.unquotedTailStarts?.[m] ?? Infinity) &&
      at + candidate.length === others[m].length &&
      candidate.every((entry, k) => others[m][at + k] === entry)
  );
};

const markRepeatedSignature = (
  lines: string[],
  kinds: SectionKind[],
  thread?: MailThread
) => {
  if (!thread || kinds.includes("signature")) {
    return;
  }

  const firstHistory = kinds.indexOf("quote");
  let end = firstHistory === -1 ? lines.length : firstHistory;

  while (end && !lines[end - 1].trim()) {
    end -= 1;
  }

  const { authors, lines: others } = thread.index;
  const author = authors[thread.at];

  for (let start = Math.max(1, end - 4); start <= end - 3; start += 1) {
    if (quoted.test(lines[start]) || !isClosing(plainLine(lines[start]))) {
      continue;
    }

    let before = start - 1;

    while (before >= 0 && !lines[before].trim()) {
      before -= 1;
    }

    if (before < 0 || /[:：]$/u.test(lines[before].trimEnd())) {
      continue;
    }

    const name = plainLine(lines[start + 1]);
    const sender = name.normalize("NFC").toLowerCase();

    const matchesAuthor = author
      .normalize("NFC")
      .toLowerCase()
      .split(/[\p{Cc}<>]/u)
      .some((part) => {
        const label = part.trim();

        return (
          label &&
          (sender === label ||
            (!label.includes(" ") && sender.startsWith(`${label} `)))
        );
      });

    const rows = lines.slice(start + 2, end);
    const labels = rows.map(plainLine);

    if (
      !matchesAuthor ||
      quoted.test(lines[start + 1]) ||
      !identityLine(name) ||
      rows.some((row) => quoted.test(row)) ||
      !labels.every(identityLine)
    ) {
      continue;
    }

    const needsDelimiter = labels.some((label) => !/\p{Lu}/u.test(label));

    const candidate = lines
      .slice(start, end)
      .map((line) => comparable(line, thread.normalizeLine));

    const delimited = earlierCopies(thread, candidate).map(([m, at]) =>
      delimiter.test(others[m][at - 1])
    );

    if (delimited.some((marked) => marked || !needsDelimiter)) {
      kinds.fill("signature", start, end);

      return delimited.some(Boolean) ? undefined : start + 2;
    }
  }
};

const withRepeatedSignature = (
  lines: string[],
  kinds: SectionKind[],
  { forCards, thread }: ProjectionOptions,
  inferred?: Map<number, SignatureEvidence>
) => {
  const below = markRepeatedSignature(lines, kinds, thread);

  if (
    forCards ||
    below === undefined ||
    kinds[below] !== "signature" ||
    !lines[below].trim()
  ) {
    return inferred;
  }

  return new Map([...(inferred ?? []), [below, "layout" as const]]);
};

const isFooterBoundary = (kind: SectionKind, line: string) =>
  kind !== "message" ||
  line === codePlaceholder ||
  quoted.test(line) ||
  postscript.test(line);

const signatureLines = (lines: string[], options: ProjectionOptions) => {
  const evidence = options.signatureEvidenceLines ?? lines;

  if (
    evidence.length !== lines.length ||
    (options.signatureReferenceLines &&
      options.signatureReferenceLines.length !== lines.length)
  ) {
    throw new RangeError(
      "Signature evidence must have one line per source line."
    );
  }

  if (!options.semanticProtectedLines?.length) {
    return evidence;
  }

  const semantic = [...evidence];

  for (const [from, to] of options.semanticProtectedLines) {
    semantic.fill(codePlaceholder, from, to);
  }

  return semantic;
};

const insideQuotedExchange = (
  lines: string[],
  kinds: SectionKind[],
  start: number,
  end: number
) =>
  start > 0 &&
  end < lines.length &&
  (kinds[start - 1] === "quote" || quoted.test(lines[start - 1])) &&
  (kinds[end] === "quote" || quoted.test(lines[end]));

const priorFooter = (
  lines: string[],
  kinds: SectionKind[],
  options: ProjectionOptions,
  start: number,
  end: number
) => {
  if (start !== 0 || !options.thread?.confirmedFooters?.size) {
    return;
  }

  return (at: number) => {
    if (
      !knownThreadFooter(
        options.signatureReferenceLines ?? lines,
        at,
        end,
        options
      )
    ) {
      return false;
    }

    for (let i = end; i < lines.length; i += 1) {
      if (kinds[i] !== "quote" && lines[i].trim()) {
        return false;
      }
    }

    return true;
  };
};

const canonicalDelimiter = /^\\?-\\?- $/u;
const linkTargets = /\]\([^()\s]*\)|<?https?:\/\/[^\s<>)]+>?/giu;
const bareDelimiterLimit = 30;

const questionLead = /^[^\s?？]+(?:\s[^\s?？]+)?\s*[?？]\s*(?<value>\S.*)$/u;

const contactValue =
  /\+?\d[\d\s()./-]{5,}\d|[^\s@]+@[^\s@]+\.\p{L}{2,}|https?:\/\/|www\.|\]\(/u;

const labelWords = 6;

const questionLabel = (row: string) => {
  const value = questionLead.exec(row)?.groups?.value;

  return (
    value !== undefined &&
    value.split(/\s+/u).length <= labelWords &&
    contactValue.test(value)
  );
};

const typedQuestion = (line: string) => {
  const row = line.trim();

  return (
    /[?？]/u.test(row.replaceAll(linkTargets, "")) &&
    !questionLabel(row) &&
    !isFooterParagraph([row]) &&
    !isTemplateNotice(row)
  );
};

const typedObjections = new Set<CardObjection>([
  "first-person",
  "postscript",
  "request",
  "sentence",
]);

const typedBelowRule = (line: string, labels = false) => {
  const objection = rowObjection(line);

  if (objection === undefined || isMotto(line) || isMobileClientLine(line)) {
    return false;
  }

  if (objection === "question") {
    return typedQuestion(line);
  }

  return (
    typedObjections.has(objection) ||
    (labels && objection === "label" && !isCardField(line))
  );
};

const paragraphRows = 8;
const standingNoteWords = 8;

const paragraphAt = (lines: readonly string[], at: number) => {
  let start = at;
  let end = at + 1;

  while (start > 0 && at - start < paragraphRows && lines[start - 1].trim()) {
    start -= 1;
  }

  while (end < lines.length && end - at < paragraphRows && lines[end].trim()) {
    end += 1;
  }

  return lines.slice(start, end);
};

const thanksBelowCard = (lines: readonly string[], at: number) => {
  if (at < 2 || lines[at - 1].trim() || !isThanks(lines[at].trim())) {
    return false;
  }

  let above = at - 1;

  while (above >= 0 && !lines[above].trim()) {
    above -= 1;
  }

  return above >= 0 && !delimiter.test(lines[above]);
};

const endsDelimitedSignature = (
  lines: readonly string[],
  at: number,
  sentBefore?: SentBefore
) => {
  const line = lines[at];

  if (startsMail(lines, at) || thanksBelowCard(lines, at)) {
    return true;
  }

  if (!typedBelowRule(line)) {
    return false;
  }

  if (rowObjection(line) === "question") {
    return true;
  }

  if (
    line.trim().split(/\s+/u).length >= standingNoteWords &&
    sentBefore?.(at, at + 1)
  ) {
    return false;
  }

  const paragraph = paragraphAt(lines, at).map((row) =>
    row.replaceAll("\u00A0", " ")
  );

  return (
    line.replaceAll(linkTargets, "") === line &&
    !isTemplateNotice(line) &&
    !isFooterParagraph(paragraph) &&
    !isWrappedDisclaimer(paragraph) &&
    !isShortDisclaimer(line)
  );
};

const delimitsSignature = (
  lines: string[],
  kinds: SectionKind[],
  at: number,
  owner?: Owner,
  sentBefore?: SentBefore
) => {
  if (!delimiter.test(lines[at])) {
    return false;
  }

  if (canonicalDelimiter.test(lines[at])) {
    return true;
  }

  if (at + 1 >= lines.length) {
    return false;
  }

  let rows = 0;
  let carded = false;

  for (let i = at + 1; i < lines.length; i += 1) {
    if (isFooterBoundary(kinds[i], lines[i]) || startsMail(lines, i)) {
      break;
    }

    if (lines[i].trim()) {
      rows += 1;

      if (
        (rows === 1 && typedBelowRule(lines[i], true)) ||
        (!carded && endsDelimitedSignature(lines, i, sentBefore))
      ) {
        return false;
      }

      carded ||=
        cardElement(lines[i], owner) || Boolean(sentBefore?.(i, i + 1));

      if (typedQuestion(lines[i])) {
        return true;
      }

      if (rows > bareDelimiterLimit) {
        return false;
      }
    }
  }

  return true;
};

const mobileLineEnds = (
  lines: readonly string[],
  kinds: readonly SectionKind[]
) => {
  const ends = Array.from<boolean | undefined>({ length: lines.length });

  const decide = (i: number) => {
    const line = lines[i];

    if (
      isFooterBoundary(kinds[i], line) ||
      delimiter.test(line) ||
      startsMail(lines, i)
    ) {
      return true;
    }

    const row = line.trim();

    return row && typedBelowRule(row, true) ? false : undefined;
  };

  const endsAuthoredRun = (at: number) => {
    let i = at + 1;
    let found: boolean | undefined;

    while (i < lines.length && found === undefined) {
      found = ends[i] ?? decide(i);
      i += 1;
    }

    const result = found ?? true;

    ends.fill(result, at + 1, i);

    return result;
  };

  return (at: number) =>
    isMobileClientLine(lines[at].trim()) && endsAuthoredRun(at);
};

const senderOf = (from?: string, thread?: MailThread) => {
  let sender: Owner | undefined;

  return () => {
    if (from) {
      sender ??= ownerOf(from, threadAuthorName(thread));
    }

    return sender;
  };
};

const scanInput = (
  lines: string[],
  kinds: SectionKind[],
  options: ProjectionOptions
) => {
  const from = options.from ?? options.thread?.from;
  const extend = options.contactExtensionEnd;

  return {
    extension: extend ? (at: number) => extend(lines, at, kinds) : undefined,
    from,
    images: options.isFooterImage ? new Set<string>() : undefined,
    owner: senderOf(from, options.thread),

    reference: options.signatureReferenceLines ?? lines,
    semantic: signatureLines(lines, options),
    sentBefore: options.thread && sentBeforeBy(lines, options.thread),
  };
};

const delimitedRuns = 64;

const rowLabel = (line: string) =>
  /^\s*(?<label>\p{L}[\p{L} .-]{0,20}?)\s*[:：]/u
    .exec(line)
    ?.groups?.label.toLowerCase();

const detachedRow = (
  lines: readonly string[],
  start: number,
  from: number,
  to: number
) => {
  let at = from;

  while (at < to && !lines[at].trim()) {
    at += 1;
  }

  const rows = lines.slice(at, to).filter((line) => line.trim());
  const label = rows.length === 1 ? rowLabel(rows[0]) : undefined;

  return (
    at > from &&
    label !== undefined &&
    lines.slice(start, from).some((line) => rowLabel(line) === label)
  );
};

const markSignatures = (
  lines: string[],
  kinds: SectionKind[],
  options: ProjectionOptions
) => {
  let start = 0;
  const inferred = new Map<number, SignatureEvidence>();
  let explicit = false;
  let delimited = false;

  const { extension, from, images, owner, reference, semantic, sentBefore } =
    scanInput(lines, kinds, options);

  const foldBelow = (certainOf: () => number, limit: number) => {
    if (options.forCards) {
      return;
    }

    const certain = certainOf();

    let below = certain;

    while (below < limit && !lines[below].trim()) {
      below += 1;
    }

    if (below < limit) {
      inferred.set(below, "layout");
    }
  };

  const foldTail = (tail: number, tailEnd: number, noticeEnd: number) =>
    foldBelow(() => {
      const rowsEnd =
        noticeEnd > tail
          ? closedEnd(reference, tail, noticeEnd, owner(), true)
          : tail;

      let closedParagraphs = tail;

      for (let p = tail; p < tailEnd;) {
        while (p < tailEnd && !reference[p].trim()) {
          p += 1;
        }

        let q = p;

        while (q < tailEnd && reference[q].trim()) {
          q += 1;
        }

        const closed = q === p ? p : closedEnd(reference, p, q, owner(), true);

        if (closed > p) {
          closedParagraphs = closed;
        }

        if (closed !== q) {
          break;
        }

        p = q;
      }

      return Math.max(rowsEnd === tail ? noticeEnd : rowsEnd, closedParagraphs);
    }, tailEnd);

  const markRun = (runStart: number, boundary: number) => {
    let end = boundary;

    while (end > runStart && !lines[end - 1].trim()) {
      end -= 1;
    }

    const range = semanticSignatureRange(
      semantic,
      end,
      runStart,
      images,
      extension,
      from,
      priorFooter(lines, kinds, options, runStart, end),
      sentBefore
    );

    if (!range) {
      return;
    }

    const sender = owner();

    if (sender) {
      range.start = ownedCardStart(
        lines,
        range.start,
        range.end,
        sender.person
      );
    }

    const closed = certainEnd(reference, range.start, range.end, sender);

    const certain =
      range.signatureEvidence &&
      !detachedRow(lines, range.start, closed, range.end)
        ? range.end
        : closed;

    if (certain < range.end) {
      kinds.fill("signature", range.start, certain);

      if (range.signatureEvidence) {
        inferred.set(range.start, range.signatureEvidence);
      }

      return;
    }

    const { tailEnd } = range;

    kinds.fill("signature", range.start, tailEnd ?? range.end);

    if (range.signatureEvidence) {
      inferred.set(range.start, range.signatureEvidence);
    }

    if (tailEnd !== undefined) {
      let tail = range.end;

      while (!lines[tail].trim()) {
        tail += 1;
      }

      inferred.set(tail, "position");

      if (!range.signatureEvidence) {
        foldTail(range.end, tailEnd, range.noticeEnd ?? range.end);
      }
    }
  };

  const markBeforeDelimiter = (at: number) => {
    if (
      from &&
      !explicit &&
      at - start >= 3 &&
      !insideQuotedExchange(lines, kinds, start, at)
    ) {
      markRun(start, at);
    }
  };

  let readRuns = delimitedRuns;

  const markBelowDelimiter = (at: number, boundary: number) => {
    readRuns -= 1;

    foldBelow(
      () =>
        readRuns < 0
          ? at + 1
          : certainEnd(reference, at + 1, boundary, owner()),
      boundary
    );
  };

  let delimiterAt = -1;
  const endsWithMobileLine = mobileLineEnds(lines, kinds);

  for (let i = 0; i <= lines.length; i += 1) {
    const line = lines[i];

    if (line === undefined || isFooterBoundary(kinds[i], line)) {
      if (delimited) {
        markBelowDelimiter(delimiterAt, i);
      }

      if (
        !explicit &&
        i - start >= 3 &&
        !insideQuotedExchange(lines, kinds, start, i)
      ) {
        markRun(start, i);
      }

      start = i + 1;
      explicit = false;
      delimited = false;
      continue;
    }

    const trimmed = line.trim();

    if (options.isFooterImage?.(trimmed)) {
      images?.add(trimmed);
    }

    if (!delimited && delimitsSignature(lines, kinds, i, owner(), sentBefore)) {
      markBeforeDelimiter(i);
      delimited = true;
      delimiterAt = i;
    }

    if (
      delimited &&
      i > delimiterAt &&
      endsDelimitedSignature(lines, i, sentBefore)
    ) {
      markBelowDelimiter(delimiterAt, i);
      delimited = false;
      continue;
    }

    if (delimited) {
      explicit = true;
      kinds[i] = "signature";
    } else if (endsWithMobileLine(i)) {
      const signed = signedAboveClient(lines, kinds, i);

      explicit = true;
      kinds.fill("signature", signed, i + 1);

      if (signed < i) {
        inferred.set(signed, "layout");
      }
    }
  }

  return inferred.size ? inferred : undefined;
};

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

const withoutBlankSignatures = (children: MailSection[]) => {
  const sections: MailSection[] = [];

  for (const section of children) {
    const previous = sections.at(-1);
    const blank = section.type === "signature" && !section.value.trim();

    if (blank && previous) {
      previous.end = section.end;
      previous.value += section.value;
    } else if (
      previous?.type === "message" &&
      (blank || section.type === "message")
    ) {
      previous.end = section.end;
      previous.value += section.value;
    } else if (blank) {
      sections.push({
        ...section,
        signatureEvidence: undefined,
        type: "message",
      });
    } else {
      sections.push(section);
    }
  }

  return sections;
};

const lineAt = (offsets: readonly number[], offset: number) => {
  let low = 0;
  let high = offsets.length - 1;

  while (low < high) {
    const middle = Math.ceil((low + high) / 2);

    if (offsets[middle] <= offset) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }

  return low;
};

const sliced = (
  source: string,
  section: MailSection,
  start: number,
  end: number,
  signatureEvidence = section.signatureEvidence
) => {
  const part = {
    end,
    start,
    type: section.type,
    value: source.slice(start, end),
  } satisfies MailSection;

  return signatureEvidence
    ? ({ ...part, signatureEvidence } satisfies MailSection)
    : part;
};

const withAbsencesShown = (
  source: string,
  offsets: readonly number[],
  prose: readonly string[],
  children: MailSection[]
) => {
  const sections: MailSection[] = [];

  for (const section of children) {
    if (
      section.type !== "signature" ||
      keepsAuthoredText(section.signatureEvidence) ||
      !/\d/u.test(section.value)
    ) {
      sections.push(section);
      continue;
    }

    let from = section.start;

    for (
      let i = lineAt(offsets, section.start);
      i < prose.length && offsets[i] < section.end;
      i += 1
    ) {
      if (isDatedAbsence(prose[i])) {
        const end = Math.min(offsets[i + 1] ?? source.length, section.end);

        if (offsets[i] > from) {
          sections.push(sliced(source, section, from, offsets[i]));
        }

        sections.push(sliced(source, section, offsets[i], end, "layout"));
        from = end;
      }
    }

    if (from < section.end) {
      sections.push(sliced(source, section, from, section.end));
    }
  }

  return sections.length === children.length
    ? sections
    : withoutBlankSignatures(sections);
};

const sectionsFromLines = (
  source: string,
  offsets: number[],
  kinds: SectionKind[],
  inferred?: Map<number, SignatureEvidence>,
  breaks?: ReadonlySet<number>
) => {
  const children: MailSection[] = [];
  let first = 0;
  let evidence: SignatureEvidence | undefined;

  for (let i = 1; i <= kinds.length; i += 1) {
    evidence ??= inferred?.get(i - 1);

    const next = inferred?.get(i);

    const weakerTail =
      kinds[i] === "signature" &&
      ((next &&
        (!evidence || (evidence === "position" && next !== evidence))) ||
        breaks?.has(i));

    if (kinds[i] !== kinds[first] || weakerTail) {
      const start = offsets[first];
      const end = offsets[i] ?? source.length;

      const section: MailSection = {
        end,
        start,
        type: kinds[first],
        value: source.slice(start, end),
      };

      if (section.type === "signature" && evidence) {
        section.signatureEvidence = evidence;
      }

      evidence = undefined;
      children.push(section);
      first = i;
    }
  }

  return withoutBlankSignatures(children);
};

const outlookHeaderLines = 8;
const attributionLines = 2;

const keepStructuredMessage = (
  prose: string[],
  kinds: SectionKind[],
  history: readonly MailStructureRange[],
  historyStart: number | undefined
) => {
  const [first] = history.toSorted((a, b) => a.start - b.start);
  let start = 0;

  while (start < first.start) {
    if (kinds[start] !== "quote") {
      start += 1;
      continue;
    }

    let end = start;

    while (end < first.start && kinds[end] === "quote") {
      end += 1;
    }

    const leadsIn =
      end === first.start &&
      end - start <=
        (first.source === "outlook-header"
          ? outlookHeaderLines
          : attributionLines);

    if (
      !leadsIn &&
      !prose.slice(start, end).some((line) => quoted.test(line))
    ) {
      kinds.fill("message", start, end);
    }

    start = end;
  }

  return historyStart !== undefined &&
    historyStart < first.start &&
    kinds[historyStart] !== "quote"
    ? undefined
    : historyStart;
};

const authoredObjections = new Set<CardObjection>([
  "first-person",
  "question",
  "request",
  "sentence",
]);

const listMarker = /^(?:[-*•]|\d{1,2}[.)])\s+/u;

const authoredRow = (line: string) => {
  if (isAuthoredSentence(line)) {
    return true;
  }

  const objection = rowObjection(line.replace(listMarker, ""));

  return objection !== undefined && authoredObjections.has(objection);
};

const authoredSignatureLead = (prose: string[], start: number, end: number) => {
  let from = start;
  let separator = -1;

  while (from < end) {
    const line = prose[from].trim();

    if (signatureDelimiter.test(line) && separator === -1 && from === start) {
      separator = from;
    } else if (line && !authoredRow(line)) {
      break;
    }

    from += 1;
  }

  const authored = prose
    .slice(start, from)
    .some((line) => line.trim() && !signatureDelimiter.test(line.trim()));

  if (!authored) {
    return start;
  }

  if (separator !== -1) {
    prose[separator] = "";
  }

  return from;
};

const intervals = (
  structure: readonly MailStructureRange[],
  kind: MailStructureRange["kind"]
) =>
  structure.flatMap((range) =>
    range.kind === kind ? [[range.start, range.end] as const] : []
  );

const markConfirmedSignatures = (
  prose: string[],
  kinds: SectionKind[],
  options: ProjectionOptions,
  structure: readonly MailStructureRange[]
) => {
  const folded = new Map<number, SignatureEvidence>();
  const from = options.from ?? options.thread?.from;

  const owner = from
    ? ownerOf(from, threadAuthorName(options.thread))
    : undefined;

  for (const [start, end] of [
    ...(options.confirmedSignatureLines ?? []),
    ...intervals(structure, "signature"),
  ]) {
    const lead = authoredSignatureLead(prose, start, end);

    kinds.fill("signature", lead, end);

    let core = lead;

    while (
      core < end &&
      (!prose[core].trim() || signatureDelimiter.test(prose[core].trim()))
    ) {
      core += 1;
    }

    if (!options.forCards && core < end) {
      let below = certainEnd(prose, core, end, owner);

      while (below < end && !prose[below].trim()) {
        below += 1;
      }

      if (below < end) {
        folded.set(below, "layout");
      }
    }
  }

  return folded;
};

const markConfirmedHistory = (
  prose: string[],
  kinds: SectionKind[],
  options: ProjectionOptions,
  structure: readonly MailStructureRange[],
  historyStart: number | undefined
) => {
  const history = structure.filter((range) => range.kind === "history");

  const start = history.length
    ? keepStructuredMessage(prose, kinds, history, historyStart)
    : historyStart;

  for (const [from, to] of [
    ...(options.confirmedHistoryLines ?? []),
    ...intervals(structure, "history"),
  ]) {
    kinds.fill("quote", from, to);
  }

  return start;
};

const withForwardRule = (
  range: MailStructureRange,
  lines: readonly string[],
  kinds: readonly SectionKind[]
) => {
  let rule = range.start - 1;

  while (rule >= 0 && !lines[rule].trim()) {
    rule -= 1;
  }

  return range.kind === "forward" &&
    rule >= 0 &&
    kinds[rule] === "quote" &&
    kinds[rule - 1] !== "quote" &&
    isHeaderRule(lines[rule])
    ? { ...range, start: rule }
    : range;
};

const markStructureRanges = (
  document: MailDocument,
  source: string,
  offsets: readonly number[],
  structure: readonly MailStructureRange[],
  lines: readonly string[],
  kinds: readonly SectionKind[]
) => {
  for (const kind of ["history", "forward"] as const) {
    const ranges = structure.filter((range) => range.kind === kind);

    if (ranges.length) {
      markRanges(
        document,
        source,
        ranges.map((range) =>
          lineSpan(offsets, source.length, withForwardRule(range, lines, kinds))
        ),
        kind === "history" ? "quote" : "message"
      );
    }
  }
};

const coveredLines = (
  count: number,
  options: ProjectionOptions,
  structure: readonly MailStructureRange[]
) => {
  const covered = Array.from({ length: count }, () => false);

  for (const [from, to] of [
    ...(options.confirmedHistoryLines ?? []),
    ...(options.confirmedSignatureLines ?? []),
    ...structure.map((range) => [range.start, range.end] as const),
  ]) {
    covered.fill(true, from, to);
  }

  return covered;
};

const markLayout = (
  prose: string[],
  kinds: SectionKind[],
  options: ProjectionOptions,
  structure: readonly MailStructureRange[],
  shownBefore?: LayoutInput["shownBefore"],
  tails?: MessageTails
) => {
  if (options.layout === false) {
    return;
  }

  const covered = coveredLines(prose.length, options, structure);
  const inferred = new Map<number, SignatureEvidence>();
  const breaks = new Set<number>();
  const lines = signatureLines(prose, options);
  const open = (i: number) => kinds[i] === "message" && !covered[i];

  const marks = layoutSignatures({
    from: options.from ?? options.thread?.from,
    history: (i) => kinds[i] === "quote",
    lines,
    open,
    shownBefore,
    thread: options.thread,
  });

  const marked = new Set<number>();

  const apply = (found: readonly LayoutMark[]) => {
    for (const { start, end, signatureEvidence } of found) {
      kinds.fill("signature", start, end);
      breaks.add(start);

      for (let i = start; i < end; i += 1) {
        marked.add(i);

        if (signatureEvidence) {
          inferred.set(i, signatureEvidence);
        } else {
          inferred.delete(i);
        }
      }
    }
  };

  apply(marks);

  const quotedTails = options.quotedMail
    ? undefined
    : quotedPeers(prose, kinds, options);

  if (
    tails &&
    (options.thread || quotedTails) &&
    options.recurrence !== false
  ) {
    const revisable = new Set<number>();

    for (const { start, end, signatureEvidence, typedBelow } of marks) {
      const last = signatureEvidence && !typedBelow ? end : start;

      for (let i = start; i < last; i += 1) {
        revisable.add(i);
      }
    }

    const recurring = recurringSignatures({
      from: options.from,

      kind: (i) => (kinds[i] === "message" && covered[i] ? "quote" : kinds[i]),
      lines,
      open,
      quoted: quotedTails,
      revisable: (i) => revisable.has(i),
      shownBefore,
      tails,
      thread: options.thread,
    });

    apply(recurring);
    marks.push(...recurring);
  }

  for (const { end } of marks) {
    let next = end;

    while (next < prose.length && !prose[next].trim()) {
      next += 1;
    }

    if (
      !marked.has(next) ||
      marks.some(({ start }) => start === next) ||
      inferred.get(next) !== inferred.get(end - 1)
    ) {
      breaks.add(next);
    }
  }

  return marks.length ? { breaks, inferred } : undefined;
};

const withLayout = (
  inferred?: Map<number, SignatureEvidence>,
  layout?: Map<number, SignatureEvidence>
) => (layout ? new Map([...(inferred ?? []), ...layout]) : inferred);

const markLayoutSections = (
  lines: string[],
  prose: string[],
  kinds: SectionKind[],
  options: ProjectionOptions,
  structure: readonly MailStructureRange[],
  shownBefore?: LayoutInput["shownBefore"],
  tails?: MessageTails
) => {
  const earlier = options.canSplit ? [...kinds] : undefined;

  const layout = markLayout(
    prose,
    kinds,
    options,
    structure,
    shownBefore,
    tails
  );

  assignBlankLines(lines, kinds);

  if (layout && earlier && !options.canSplit?.(lines, kinds)) {
    for (const [i, kind] of earlier.entries()) {
      kinds[i] = kind;
    }

    assignBlankLines(lines, kinds);

    return;
  }

  return layout;
};

const releaseMeetings = (
  prose: string[],
  kinds: SectionKind[],
  inferred?: Map<number, SignatureEvidence>
) => {
  const opens = (line: number) =>
    kinds[line] === "signature" && kinds[line - 1] !== "signature";

  for (const [from, to] of meetingBlocks(prose, 0, prose.length, opens)) {
    const link = prose
      .slice(from, to)
      .findIndex(
        (line, i) => kinds[from + i] === "signature" && isMeetingLink(line)
      );

    if (link === -1) {
      continue;
    }

    let first = from;

    while (first > 0 && kinds[first - 1] === "signature") {
      first -= 1;
    }

    let evidence: SignatureEvidence | undefined;

    for (let i = first; i < to; i += 1) {
      evidence ??= kinds[i] === "signature" ? inferred?.get(i) : undefined;
    }

    for (let i = from; i < to; i += 1) {
      inferred?.delete(i);

      if (kinds[i] === "signature") {
        kinds[i] = "message";
      }
    }

    let after = to;

    while (kinds[after] === "signature" && !prose[after].trim()) {
      after += 1;
    }

    if (kinds[after] !== "signature") {
      kinds.fill("message", to, after);
    }

    if (evidence && kinds[to] === "signature" && !inferred?.has(to)) {
      inferred?.set(to, evidence);
    }
  }
};

type ParseProjected = (
  source: string,
  options: ProjectionOptions
) => MailDocument;

const visibleCardsOf: (parse: ParseProjected) => VisibleCards =
  (parse) => (thread) => {
    const message = thread.index.messages?.[thread.at];
    const cards: { above?: string; rows: string[] }[] = [];

    if (!message) {
      return cards;
    }

    const { children } = parse(message.body, {
      asFirst: true,
      forCards: true,
      recurrence: false,
      structure: message.structure,
      thread,
    });

    let above: string | undefined;
    let card: string[] | undefined;

    for (const { signatureEvidence, value } of children) {
      const rows = value.split(/\r\n|[\r\n]/u);

      if (!keepsAuthoredText(signatureEvidence)) {
        card = undefined;
      } else if (card) {
        card.push(...rows);
      } else {
        card = rows;
        cards.push({ above, rows });
      }

      above = rows.findLast((row) => row.trim()) ?? above;
    }

    return cards;
  };

const shownBeforeIn = (
  prose: readonly string[],
  options: ProjectionOptions,
  parse: ParseProjected
) =>
  options.asFirst
    ? undefined
    : shownInCard(
        options.signatureReferenceLines ?? prose,
        options,
        visibleCardsOf(parse)
      );

const messageTails: MessageTails = (thread) => {
  const message = thread.index.messages?.[thread.at];

  return message
    ? tailsOfSections(
        // oxlint-disable-next-line no-use-before-define -- the parser reads its own peers
        parseProjectedBody(message.body, {
          asFirst: true,
          layout: false,
          structure: message.structure,
          thread,
        }).children,
        message.normalizeLine
      )
    : [];
};

const unsplitText = (source: string, { quotedMail }: ProjectionOptions) =>
  quotedMail ? "" : source;

const readQuotedMail: (layout?: boolean) => ReadQuotedMail =
  (layout) =>
  (text, { evidence, from, history, thread }) =>
    // oxlint-disable-next-line no-use-before-define -- the parser reads the mails it quotes
    parseProjectedBody(text, {
      asFirst: !thread,
      confirmedHistoryLines: history,
      from,
      layout,
      quotedMail: true,
      signatureEvidenceLines: evidence,
      thread,
    }).children;

const nestQuotedMails = (
  document: MailDocument,
  source: string,
  lines: readonly string[],
  offsets: readonly number[],
  options: ProjectionOptions,
  forwards: readonly MailStructureRange[]
) => {
  if (options.history?.nested) {
    nestHistory(document, {
      evidence: options.signatureEvidenceLines,
      forwards: forwards.map(({ start, end }) => [start, end]),
      layout: options.layout,
      lines,
      maxDepth: options.history.maxDepth,
      offsets,
      peers: options.history.evidence !== false,
      read: readQuotedMail(options.layout),
      source,
      thread: options.thread,
    });
  }
};

const markHistory = (
  prose: string[],
  kinds: SectionKind[],
  options: ProjectionOptions,
  structure: readonly MailStructureRange[],
  unsplit: string
) => {
  const typed = answersInStructuredHistory(prose, kinds, structure, options);

  const historyStart = markConfirmedHistory(
    prose,
    kinds,
    options,
    typed.ranges,
    unsplit.includes(":")
      ? markOutlookHistory(prose, kinds, options.thread, options.isFooterImage)
      : undefined
  );

  for (const i of typed.answers) {
    kinds[i] = "message";
  }

  return { historyStart, structure: typed.ranges };
};

const fenceOpen = /^ {0,3}(?<fence>`{3,5}(?!`)|~{3,5}(?!~))/u;

const fencedLines = (lines: readonly string[]) => {
  const ranges: [number, number][] = [];
  let open: { at: number; fence: string } | undefined;

  for (const [i, line] of lines.entries()) {
    const fence = fenceOpen.exec(line)?.groups?.fence;

    if (!fence) {
      continue;
    }

    if (!open) {
      open = { at: i, fence };
    } else if (
      fence[0] === open.fence[0] &&
      fence.length >= open.fence.length &&
      !line.trim().slice(fence.length)
    ) {
      ranges.push([open.at + 1, i]);
      open = undefined;
    }
  }

  return ranges;
};

const proseOf = (
  lines: string[],
  structured: boolean,
  given: ProjectionOptions["protectedLines"]
) => {
  const protectedLines =
    given ??
    (lines.some((line) => fenceOpen.test(line)) ? fencedLines(lines) : []);

  const prose = protectedLines.length || structured ? [...lines] : lines;

  for (const [start, end] of protectedLines) {
    prose.fill(codePlaceholder, start, end);
  }

  return prose;
};

const mentionsOf = (
  source: string,
  prose: readonly string[],
  offsets: readonly number[]
) =>
  /<mailto:/iu.test(source)
    ? prose.flatMap((line, i) =>
        mentionsInText(line).map((mention) => ({
          ...mention,
          end: offsets[i] + mention.end,
          start: offsets[i] + mention.start,
        }))
      )
    : [];

const plainQuoting = (options: ProjectionOptions) =>
  options.structure === undefined &&
  options.confirmedHistoryLines === undefined &&
  options.signatureEvidenceLines === undefined &&
  !options.quotedMail;

const parseSections = (source: string, options: ProjectionOptions = {}) => {
  const { lines, offsets } = sourceLines(source);
  const structure = structureRanges(source, lines.length, options.structure);

  const prose = proseOf(lines, structure.length > 0, options.protectedLines);
  const mentions = mentionsOf(source, prose, offsets);

  const document: MailDocument = { children: [], type: "document" };

  if (mentions.length) {
    document.mentions = mentions;
  }

  const kinds = lines.map<SectionKind>(() => "message");

  const confirmedFolds = markConfirmedSignatures(
    prose,
    kinds,
    options,
    structure
  );

  const unsplit = unsplitText(source, options);

  if (unsplit.includes(">")) {
    markQuotes(
      prose,
      kinds,
      plainQuoting(options) ? options.thread : undefined
    );
  }

  const { historyStart, structure: ranges } = markHistory(
    prose,
    kinds,
    options,
    structure,
    unsplit
  );

  const scanned = withRepeatedSignature(
    prose,
    kinds,
    options,
    markSignatures(prose, kinds, options)
  );

  const inferred = confirmedFolds.size
    ? new Map([...confirmedFolds, ...(scanned ?? [])])
    : scanned;

  if (historyStart !== undefined && options.thread) {
    options.refineQuotedFooter?.(prose, kinds, historyStart, options.thread);
  }

  releaseMeetings(prose, kinds, inferred);

  const layout = markLayoutSections(
    lines,
    prose,
    kinds,
    options,
    ranges,
    shownBeforeIn(prose, options, parseSections),
    messageTails
  );

  if (
    options.canSplit &&
    !layout &&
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

  document.children = withAbsencesShown(
    source,
    offsets,
    prose,
    sectionsFromLines(
      source,
      offsets,
      kinds,
      withLayout(inferred, layout?.inferred),
      layout?.breaks
    )
  );
  markStructureRanges(document, source, offsets, ranges, prose, kinds);

  nestQuotedMails(
    document,
    source,
    prose,
    offsets,
    options,
    ranges.flatMap((range) =>
      range.kind === "forward" ? [withForwardRule(range, prose, kinds)] : []
    )
  );

  return document;
};

/** Parse a decoded message body into contiguous sections without rewriting its source. */
export const parseProjectedBody = (
  source: string,
  options: ProjectionOptions = {}
) => withRows(() => parseSections(source, options), options.thread?.index);

/** The signatures that the reader of an earlier message saw, for `shownInCard`. */
export const visibleCards = visibleCardsOf(parseProjectedBody);
