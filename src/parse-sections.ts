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
  /** Optionally refine an attributed reply after history matching. */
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

// Fixed lines that mobile clients append, per client language.
const mobileSignature =
  /^(?:Sent from my (?:iPhone|iPad)|(?:Sent from|Get) Outlook for (?:iOS|Android)|Von meinem (?:iPhone|iPad) gesendet|Von meine[mr] (?:Samsung )?Galaxy(?: Smartphone)? gesendet|Gesendet von Outlook für (?:iOS|Android)|Outlook für (?:iOS|Android) beziehen|Envoyé de mon (?:iPhone|iPad)|(?:Envoyé de|Obtenir) Outlook pour (?:iOS|Android)|Verstuurd vanaf mijn (?:iPhone|iPad)|(?:Verzonden vanuit|Download) Outlook voor (?:iOS|Android)|Enviado desde mi (?:iPhone|iPad)|(?:Enviado desde|Obtener) Outlook para (?:iOS|Android)|Inviato da (?:iPhone|iPad)|Inviato dal mio (?:iPhone|iPad)|(?:Inviato da|Scarica) Outlook per (?:iOS|Android)|Enviado do meu (?:iPhone|iPad)|(?:Enviado do|Obter o) Outlook para (?:iOS|Android)|Wysłane z mojego (?:iPhone['’]?a|iPad['’]?a)|Pobierz aplikację Outlook dla systemu (?:iOS|Android))\.?$/iu;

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

const letters = (line: string) => line.replaceAll(/[^\p{L}\p{N}]+/gu, "");

const words = (line: string) =>
  line.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

// Preview words the quoted lines do not repeat. A truncated last word only
// needs to start a repeated one.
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

// Outlook can repeat the start of the quoted mail as one flattened preview line.
// The lines below must repeat it word for word. Up to two short words may be
// missing, such as a field label the quoted card shows as an icon, so a
// sentence added to copied text stays authored.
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

const cardContact =
  /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|(?:(?:tel(?:ephone)?|phone|fax|mobil)[.: ]+)?\+?[\d (][\d ()/-]{6,}\d)$/iu;

const deliveryField =
  /^(?:(?:[Rr]epresented by|[Gg]eschäftsführ(?:er|ung)|[Vv]ertreten durch):\s*\p{Lu}[\p{L}.-]+(?:[ -]\p{Lu}[\p{L}.-]+){1,4}|(?:[A-Z]{1,3}-)?\d{4,6} \p{Lu}[\p{L}-]+(?:,? \p{Lu}[\p{L}-]+){0,4}|HR[AB] ?\d{1,10})$/u;

const deliveryDetail = (raw: string) =>
  raw.length <= 150 &&
  !raw.includes("](") &&
  deliveryField.test(plainLine(raw));

const privacyHeading = /^(?:privacy notice|datenschutzhinweise?):?$/iu;

const privacyText =
  /^(?:we process your personal data to|wir verarbeiten ihre personenbezogenen daten (?:zur|um)) [^.!?;:]{3,160}\.$/iu;

const previousCard = (card: string[], thread: MailThread) => {
  if (
    card.length < 4 ||
    !card.some((row) => row.length <= 254 && cardContact.test(row))
  ) {
    return false;
  }

  const occurrences = thread.index.occurrences.get(card[1]) ?? [];

  return occurrences
    .slice(0, 32)
    .some(
      ([m, at]) =>
        m < thread.at &&
        at > 0 &&
        card.every((row, k) => thread.index.lines[m][at - 1 + k] === row)
    );
};

// A delivery service can repeat the quoted card with extra legal details.
// Require the original delimited card in the same order, in both the quote
// and one earlier message. Only the extra structured rows inherit its kind.
const quotedDeliveryRows = (
  tail: string[],
  nonempty: number[],
  thread: MailThread,
  raw: string[],
  offset: number
) => {
  const extra = new Set<number>();
  let prior = -1;

  for (const [pos, i] of nonempty.entries()) {
    if (tail[i] !== "--") {
      continue;
    }

    const start = prior;
    prior = pos;

    if (
      start < 0 ||
      pos - start > 24 ||
      tail[nonempty[start + 1]] !== tail[nonempty[pos + 1]]
    ) {
      continue;
    }

    const card = nonempty.slice(start, pos).map((index) => tail[index]);

    if (!previousCard(card, thread)) {
      continue;
    }

    let matched = 2;
    const additions: number[] = [];

    for (let j = pos + 2; j < Math.min(pos + 24, nonempty.length); j += 1) {
      const index = nonempty[j];
      const row = tail[index];

      if (row === card[matched]) {
        matched += 1;
      } else if (deliveryDetail(raw[offset + index])) {
        additions.push(index);
      } else if (
        matched === card.length &&
        privacyHeading.test(row) &&
        privacyText.test(tail[nonempty[j + 1]] ?? "")
      ) {
        additions.push(index, nonempty[j + 1]);
        break;
      } else {
        break;
      }
    }

    if (matched === card.length && additions.length >= 2) {
      for (const row of additions) {
        extra.add(row);
      }
    }
  }

  return extra;
};

const markOutlookAnswers = (
  lines: string[],
  kinds: SectionKind[],
  thread: MailThread,
  start: number,
  isImage: (line: string) => boolean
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
  // Images repeat with the quoted copy; one only answers along with its text.
  const image = (i: number) => isImage(lines[start + i].trim());

  if (previewsHistory(tail, nonempty)) {
    known[nonempty[0]] = true;
  }

  const candidates = nonempty.filter((i) => tail[i].length >= 12 && !image(i));

  const anchored = candidates.filter(
    (i) => known[i] || extendsEarlierLine(thread, tail[i])
  );

  if (anchored.length && anchored.length * 2 >= candidates.length) {
    const delivery = quotedDeliveryRows(tail, nonempty, thread, lines, start);

    for (const [j, i] of nonempty.entries()) {
      if (known[i] || delivery.has(i) || tail[i] === codePlaceholder) {
        continue;
      }

      if (image(i)) {
        if (j > 0 && kinds[start + nonempty[j - 1]] === "message") {
          kinds[start + i] = "message";
        }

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
 * Everything from an Outlook header or a dated attribution on repeats earlier mail. When most of it matches messages
 * the conversation contains, the lines that don't are answers typed into the history and stay visible.
 */
const markOutlookHistory = (
  lines: string[],
  kinds: SectionKind[],
  thread?: MailThread,
  isFooterImage?: (line: string) => boolean
) => {
  for (let i = 0; i < lines.length; i += 1) {
    const header =
      kinds[i] === "message"
        ? (outlookHeader(lines, i) ?? datedAttribution(lines, i))
        : null;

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

    return markOutlookAnswers(
      lines,
      kinds,
      thread,
      header.end + 1,
      (line) => standaloneImage.test(line) || Boolean(isFooterImage?.(line))
    );
  }
};

const sameSignatureAuthor = (thread: MailThread, peer: number) =>
  thread.from
    ? peer < thread.at && thread.index.mailboxes?.[peer] === thread.from
    : peer !== thread.at &&
      thread.index.authors[peer] === thread.index.authors[thread.at];

// Every line was sent before by the same sender, outside the quotes of an
// earlier message.
const sentBeforeBy =
  (lines: string[], thread: MailThread): SentBefore =>
  (start, end) =>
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

// Where the same sender ended an earlier message with these lines, outside its quotes.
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

// A recurring closing and sender label can identify a short signature without contacts.
// A thread may also repeat a supplier's address or an entire set of instructions. Returns
// the line below the closing and the name: what follows them stays visible.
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

    // Without case, an unpunctuated instruction and a department name look alike.
    const needsDelimiter = labels.some((label) => !/\p{Lu}/u.test(label));

    const candidate = lines
      .slice(start, end)
      .map((line) => comparable(line, thread.normalizeLine));

    const delimited = earlierCopies(thread, candidate).map(([m, at]) =>
      delimiter.test(others[m][at - 1])
    );

    if (delimited.some((marked) => marked || !needsDelimiter)) {
      kinds.fill("signature", start, end);

      // The closing and the name are the signature. A row below the name looks like a
      // title and can as well be a short answer, so it stays visible with them, unless
      // the sender marked the whole block as a signature before.
      return delimited.some(Boolean) ? undefined : start + 2;
    }
  }
};

// The rows below the closing and the name of a repeated signature keep it in view.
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

// RFC 3676 ends the delimiter with a space. Converters drop it, and authors
// type two hyphens as a divider. Without the space, a question or a long run
// below it stays authored.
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

// The words that name the sender, read once and only when a card asks for them.
const senderOf = (from?: string, thread?: MailThread) => {
  let sender: Owner | undefined;

  return () => {
    if (from) {
      sender ??= ownerOf(from, threadAuthorName(thread));
    }

    return sender;
  };
};

// What the card scan reads besides the lines.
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
    // The rows with their link targets, where the text does not spell them.
    reference: options.signatureReferenceLines ?? lines,
    semantic: signatureLines(lines, options),
    sentBefore: options.thread && sentBeforeBy(lines, options.thread),
  };
};

const delimitedRuns = 64;

// A quote, protected block or postscript closes the authored run.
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

  // The rows from `certain` on stay a signature that the reader can open.
  const foldBelow = (certainOf: () => number, limit: number) => {
    // A reading for the visible signatures of a message leaves these rows hidden.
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

  // Below a hidden card, the paragraphs up to the last notice, address or logo are hidden
  // with it. What follows stays a signature that the reader can open.
  const foldTail = (tail: number, tailEnd: number, noticeEnd: number) =>
    foldBelow(() => {
      // The rows at the end of the last notice paragraph can be typed as well.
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

    // A card that is hidden ends at its last contact, address, notice or logo: a short
    // line below it can be typed. A card that stays visible keeps what the scan found.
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

  // With a known sender, a card above a delimited footer such as a legal
  // notice still signs the message.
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

  // Below a delimiter, the card ends at its last contact, address, notice or logo as well.
  // What follows stays a signature, and it stays visible: a line below it can be typed.
  // A message holds a few delimiters. Beyond that the rows below one are not read for their
  // core any more, and all of them stay visible.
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

// A signature section holds text. Blank lines that the rules left as a signature of their own
// join the section above, or turn into message text at the top of the body.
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

    // A possible signature that continues a confirmed one keeps its own section, and so
    // does one below a hidden tail. A card that must stay authored keeps its tail as well.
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

// Where client markup marks the reply history, a heuristic history above it is authored
// text, such as a pasted header, unless the client itself quoted it with ">". Only an
// attribution line, or an Outlook header, can begin just above its own marked history.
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

// Some senders type into their client's signature container. Sentences at its top stay
// authored, and the separator above them no longer starts a signature.
const authoredObjections = new Set<CardObjection>([
  "first-person",
  "question",
  "request",
  "sentence",
]);

const listMarker = /^(?:[-*•]|\d{1,2}[.)])\s+/u;

// A question, a request or a sentence that the author typed, list items included.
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

// The heuristic reads a rule and the header below it as the start of history. Where client
// markup marks that header as a forward, the rule belongs to the forward as well.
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

// Mark client history and forwards on the sections, over the heuristic's boundaries.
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

// Lines that client markup or an adapter already decided.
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

// The layout pass reads what the rules above leave as message and adds signatures with
// their own sections, so their evidence never mixes with a neighbouring signature's.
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

  // Every line carries its mark's evidence, so a section that starts at a blank line keeps it.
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

  // The mails that the message quotes from its own sender confirm a block as well. A quoted
  // mail and the peers that the parser reads on its own have none.
  const quotedTails = options.quotedMail
    ? undefined
    : quotedPeers(prose, kinds, options);

  // The recurrence pass reads what is left, with the layout signatures in place.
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
      // A line that client markup or an adapter decided bounds a block like history does.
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

  // A mark ends before the next nonblank line, unless that line belongs to another mark. It
  // also ends where the evidence changes: the recurrence pass can confirm the upper rows of
  // a layout signature and leave the rest as the layout pass found it.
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

// A caller may veto the layout pass's sections; the earlier rules' sections then stand alone.
// Blank lines join their neighbours either way.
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

// A meeting invitation is content even where a rule put it into a signature: the signature
// stops before the block and resumes below it with the evidence it had.
const releaseMeetings = (
  prose: string[],
  kinds: SectionKind[],
  inferred?: Map<number, SignatureEvidence>
) => {
  // The block's headings do not reach above the signature that it stands in.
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

    // The evidence of the signature that the block interrupts, read from its first line on.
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

    // Blank lines below the block with no signature line after them are no signature.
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

// Read an earlier message like a first one, by the same rules and its own client markup, and
// keep the signatures that stayed visible in it, each with the line above it. What only the
// recurrence pass would call a signature there is no proof that the reader saw one: a line
// that somebody typed twice recurs as well, and a later message must never hide it.
const visibleCardsOf =
  (parse: ParseProjected): VisibleCards =>
  (thread) => {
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

// The authored parts of another message of the conversation, read by the rules that need no
// other message: its history and the signatures that the card rules find.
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

// A quoted mail is read like a first message from the sender that its header names, by the
// rules that need no other message, or with the thread of the mails that were shown before
// it. The caller's callbacks and its own thread are not applied.
const readQuotedMail =
  (layout?: boolean): ReadQuotedMail =>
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

// With `history.nested`, each history section gets the mails that it quotes, and a message
// section the mails that it forwards.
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

const parseSections = (
  source: string,
  options: ProjectionOptions = {}
): MailDocument => {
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

  const kinds = lines.map((): SectionKind => "message");

  markConfirmedSignatures(prose, kinds, options, structure);

  // In a quoted mail no rule looks for history: the splitter found it.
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

  // With layout sections, the caller has already accepted the split.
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
): MailDocument => withRows(() => parseSections(source, options));

/** The signatures that the reader of an earlier message saw, for `shownInCard`. */
export const visibleCards = visibleCardsOf(parseProjectedBody);
