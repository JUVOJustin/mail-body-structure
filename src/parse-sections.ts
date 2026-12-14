import {
  attribution,
  datedAttribution,
  datedMailboxAttribution,
  isAttribution,
  isHeaderRule,
  outlookHeader,
  quoted,
  sourceLines,
  signatureDelimiter,
  wrappedAttribution,
} from "./conventions.ts";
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
import { certainEnd, closedEnd } from "./signature-core.ts";
import {
  identityLine,
  isAuthoredSentence,
  isClosing,
  keepsAuthoredText,
  rowObjection,
  semanticSignatureRange,
  standaloneImage,
} from "./signature-evidence.ts";
import type {
  CardObjection,
  SentBefore,
  SignatureEvidence,
} from "./signature-evidence.ts";
import { lineSpan, markRanges, structureRanges } from "./structure.ts";
import type { MailStructure, MailStructureRange } from "./structure.ts";
import { knownThreadFooter } from "./thread-footer.ts";
import {
  comparable,
  extendsEarlierLine,
  plainLine,
  seenBefore,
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
  /** Opaque source lines such as code blocks, zero-based half-open intervals. */
  protectedLines?: readonly (readonly [number, number])[];
  /** A format adapter may veto boundaries that split a structured block. It is asked once per
   * body; when it vetoes a split with layout signatures, it is asked once more about the split
   * without them. */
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

const mobileSignature =
  /^(?:Sent from my (?:iPhone|iPad)|(?:Sent from|Get) Outlook for (?:iOS|Android)|Von meinem (?:iPhone|iPad) gesendet|Von meine[mr] (?:Samsung )?Galaxy(?: Smartphone)? gesendet|Gesendet von Outlook für (?:iOS|Android)|Outlook für (?:iOS|Android) beziehen|Envoyé de mon (?:iPhone|iPad)|(?:Envoyé de|Obtenir) Outlook pour (?:iOS|Android)|Verstuurd vanaf mijn (?:iPhone|iPad)|(?:Verzonden vanuit|Download) Outlook voor (?:iOS|Android)|Enviado desde mi (?:iPhone|iPad)|(?:Enviado desde|Obtener) Outlook para (?:iOS|Android)|Inviato da (?:iPhone|iPad)|Inviato dal mio (?:iPhone|iPad)|(?:Inviato da|Scarica) Outlook per (?:iOS|Android)|Enviado do meu (?:iPhone|iPad)|(?:Enviado do|Obter o) Outlook para (?:iOS|Android)|Wysłane z mojego (?:iPhone['’]?a|iPad['’]?a)|Pobierz aplikację Outlook dla systemu (?:iOS|Android))\.?$/iu;

const postscript = /^P\.?\s*S[.:]\s/iu;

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

    if (
      previous >= 0 &&
      (attribution.test(plainLine(lines[previous])) ||
        datedMailboxAttribution(
          plainLine(lines[previous]),
          lines[start],
          start + 1 < i
        ))
    ) {
      introduced = previous;
    } else if (previous > 0 && isAttribution(lines, previous)) {
      introduced = previous - 1;
    }

    if (
      inThread ||
      introduced !== -1 ||
      isAttribution(lines, start) ||
      (start + 1 < i &&
        (datedMailboxAttribution(
          plainLine(lines[start]),
          lines[start + 1],
          start + 2 < i
        ) ||
          wrappedAttribution(
            plainLine(lines[start]),
            plainLine(lines[start + 1])
          )))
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

const gapsInCopy = (
  rows: number[],
  tail: string[],
  source: readonly string[]
) => {
  let at = 0;
  const gaps = new Set<number>();

  for (const index of rows) {
    const row = tail[index];

    if (row === codePlaceholder || (at === source.length && row === "--")) {
      break;
    }

    if (row === source[at]) {
      at += 1;
    } else if (/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(row)) {
      gaps.add(index);
    }
  }

  return at === source.length ? gaps : undefined;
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
    const gaps = gapsInCopy(rows, tail, source);

    if (gaps) {
      const confirmed = sender && thread.index.mailboxes?.[m] === sender;

      return { gaps, confirmedSource: confirmed ? source : undefined };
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

  return { tail, known, nonempty, copy, raw, image };
};

const markOutlookAnswers = (
  lines: string[],
  kinds: SectionKind[],
  thread: MailThread,
  start: number,
  isImage: (line: string) => boolean,
  sender?: string
) => {
  const marked = kinds.slice(start);
  kinds.fill("quote", start);

  const { tail, known, nonempty, copy, raw, image } = outlookLines(
    lines,
    thread,
    start,
    isImage,
    sender
  );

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

const delimitsSignature = (
  lines: string[],
  kinds: SectionKind[],
  at: number
) => {
  if (!delimiter.test(lines[at]) || at + 1 >= lines.length) {
    return false;
  }

  if (canonicalDelimiter.test(lines[at])) {
    return true;
  }

  let rows = 0;

  for (let i = at + 1; i < lines.length; i += 1) {
    if (isFooterBoundary(kinds[i], lines[i])) {
      break;
    }

    if (lines[i].trim()) {
      rows += 1;

      if (
        rows > bareDelimiterLimit ||
        /[?？]/u.test(lines[i].replaceAll(linkTargets, ""))
      ) {
        return false;
      }
    }
  }

  return true;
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

      return Math.max(
        rowsEnd === tail ? noticeEnd : rowsEnd,
        closedEnd(reference, tail, tailEnd, owner(), true)
      );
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

    const certain = range.signatureEvidence
      ? range.end
      : certainEnd(reference, range.start, range.end, owner());

    if (certain < range.end) {
      kinds.fill("signature", range.start, certain);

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

    if (!delimited && delimitsSignature(lines, kinds, i)) {
      markBeforeDelimiter(i);
      delimited = true;
      delimiterAt = i;
    }

    if (delimited || mobileSignature.test(trimmed)) {
      explicit = true;
      kinds[i] = "signature";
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
  for (const [start, end] of [
    ...(options.confirmedSignatureLines ?? []),
    ...intervals(structure, "signature"),
  ]) {
    kinds.fill("signature", authoredSignatureLead(prose, start, end), end);
  }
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

const parseSections = (source: string, options: ProjectionOptions = {}) => {
  const { lines, offsets } = sourceLines(source);
  const structure = structureRanges(source, lines.length, options.structure);

  const prose =
    options.protectedLines?.length || structure.length ? [...lines] : lines;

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

  const kinds = lines.map<SectionKind>(() => "message");

  markConfirmedSignatures(prose, kinds, options, structure);

  const unsplit = unsplitText(source, options);

  if (unsplit.includes(">")) {
    markQuotes(prose, kinds);
  }

  const historyStart = markConfirmedHistory(
    prose,
    kinds,
    options,
    structure,
    unsplit.includes(":")
      ? markOutlookHistory(prose, kinds, options.thread, options.isFooterImage)
      : undefined
  );

  const inferred = withRepeatedSignature(
    prose,
    kinds,
    options,
    markSignatures(prose, kinds, options)
  );

  if (historyStart !== undefined && options.thread) {
    options.refineQuotedFooter?.(prose, kinds, historyStart, options.thread);
  }

  releaseMeetings(prose, kinds, inferred);

  const layout = markLayoutSections(
    lines,
    prose,
    kinds,
    options,
    structure,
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

  document.children = sectionsFromLines(
    source,
    offsets,
    kinds,
    withLayout(inferred, layout?.inferred),
    layout?.breaks
  );
  markStructureRanges(document, source, offsets, structure, prose, kinds);

  nestQuotedMails(
    document,
    source,
    prose,
    offsets,
    options,
    structure.flatMap((range) =>
      range.kind === "forward" ? [withForwardRule(range, prose, kinds)] : []
    )
  );

  return document;
};

/** Parse a decoded message body into contiguous sections without rewriting its source. */
export const parseProjectedBody = (
  source: string,
  options: ProjectionOptions = {}
) => withRows(() => parseSections(source, options));

/** The signatures that the reader of an earlier message saw, for `shownInCard`. */
export const visibleCards = visibleCardsOf(parseProjectedBody);
