import { automatedFooter } from "./automated-footer.ts";
import {
  closedLeadStart,
  detachedSignOff,
  lastRow,
  namedLeadStart,
  signOffBlock,
  titledLeadStart,
} from "./closing-block.ts";
import type { SignOffBlock } from "./closing-block.ts";
import {
  pastedMessage,
  quoted,
  signatureDelimiter,
  startsWithHistory,
} from "./conventions.ts";
import { formWriter } from "./form-writer.ts";
import { lineFeatures } from "./layout-features.ts";
import type { LineFeatures } from "./layout-features.ts";
import {
  genericTokens,
  layoutHorizon,
  senderIdentity,
  splitSignature,
} from "./layout-signature.ts";
import type {
  LayoutSplit,
  SegmentContext,
  SenderIdentity,
} from "./layout-signature.ts";
import {
  pastedMessages,
  senderWroteFirst,
  threadAuthorName,
} from "./layout-thread.ts";
import type { RepeatedRows } from "./layout-thread.ts";
import { boundedOf } from "./lexicon/catalog.ts";
import { credentialLabel as credentialWords } from "./lexicon/company.ts";
import { onDomain, profileHost } from "./mail-domain.ts";
import { meetingBlocks } from "./meeting.ts";
import { Pattern } from "./pattern.ts";
import { signedRegisterEnd } from "./register-footer.ts";
import { registerRow } from "./register-row.ts";
import { lettersOf, ownerOf } from "./sender-words.ts";
import { legalForm, namesCompany } from "./signature-core.ts";
import {
  cardObjection,
  isFooterParagraph,
  isReferenceLabel,
  isTemplateNotice,
  isWrappedDisclaimer,
  rowObjection,
  signedLeadStart,
} from "./signature-evidence.ts";
import {
  asksAboutBelow,
  firstPerson,
  isCompanyHeading,
  isLegalHeading,
  isRuleRow,
  isSignOff,
  isSocialHeading,
  namesRegister,
  postscript,
  requestWord,
  speaksFirstPerson,
  startsWithSalutation,
  startsWithThanks,
} from "./signature-lexicon.ts";
import { comparable, plainLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

/** A signature the layout pass adds, as a half-open line range. */
export interface LayoutMark {
  start: number;
  end: number;
  /** The rows stay visible; without it, the reader was already shown each of them. */
  signatureEvidence?: "layout" | "recurring";
  /** Typed text follows the card and may refer to it, so its rows stay visible for good. */
  typedBelow?: true;
}

export interface LayoutInput {
  /** Source lines; protected lines hold a NUL placeholder. */
  lines: readonly string[];
  /** Whether the earlier passes left a line as authored text. */
  open: (line: number) => boolean;
  /** Whether the earlier passes marked a line as reply history. */
  history: (line: number) => boolean;
  from?: string;
  thread?: MailThread;
  /** The rows of a block that an earlier signature of the same mailbox showed. */
  shownBefore?: RepeatedRows;
}

const placeholder = "\u0000";

const signedReach = 24;

const nonBlank = (lines: readonly string[], from: number, step: 1 | -1) => {
  let at = from;

  while (at >= 0 && at < lines.length && !lines[at].trim()) {
    at += step;
  }

  return at;
};

const strongSeparator = /^\s*(?:\\?#){10,}\s*$|^\s*(?:\\?=){10,}\s*$/u;

const piecesOf = (lines: readonly string[], start: number, end: number) => {
  const pieces: [number, number][] = [];
  let from = start;

  for (let i = start; i < end; i += 1) {
    if (strongSeparator.test(lines[i])) {
      pieces.push([from, i]);
      from = i + 1;
    }
  }

  pieces.push([from, end]);

  return pieces.filter(([a, b]) => nonBlank(lines, a, 1) < b);
};

const authoredRuns = (input: LayoutInput) => {
  const { lines } = input;
  const runs: [number, number, number][] = [];
  const first = nonBlank(lines, 0, 1);
  const last = nonBlank(lines, lines.length - 1, -1);

  const shown = (at: number) =>
    at >= 0 && at < lines.length && !input.history(at) && !input.open(at);

  for (let i = 0; i < lines.length; i += 1) {
    if (!input.open(i)) {
      continue;
    }

    const start = i;

    while (i < lines.length && input.open(i)) {
      i += 1;
    }

    const next = nonBlank(lines, i, 1);
    const signed = shown(next);

    const between =
      (signed || input.history(next)) && shown(nonBlank(lines, start - 1, -1));

    if (first >= start || last < i || between) {
      const pieces = piecesOf(lines, start, i);

      for (const [from, to] of pieces) {
        const reach = signed && to === i ? signedReach : layoutHorizon + 8;

        runs.push([from, to, reach]);
      }
    }
  }

  return runs;
};

const authoredEnd = (lines: readonly string[], start: number, end: number) => {
  for (let i = start; i < end; i += 1) {
    const pasted = lines[i].trim() ? pastedMessage(lines, i) : undefined;

    if (pasted) {
      return { end: i, forward: pasted === "forward" };
    }
  }

  return { end, forward: false };
};

const aloneInRun = (lines: readonly string[], start: number, card: number) =>
  lines
    .slice(start, card)
    .every((line) => !line.trim() || isSignOff(plainLine(line)));

const signsForward = (
  lines: readonly string[],
  start: number,
  end: number,
  mailbox?: string
) =>
  mailbox !== undefined &&
  lines.slice(start, end).some((line) => line.toLowerCase().includes(mailbox));

const trimEnd = (lines: readonly string[], start: number, end: number) => {
  let last = end;

  while (last > start && !lines[last - 1].trim()) {
    last -= 1;
  }

  return last;
};

const meetingCut = (
  lines: readonly string[],
  start: number,
  end: number,
  protect: Set<number>
) => {
  let last = end;
  let closed = false;

  for (const [from, to] of meetingBlocks(lines, start, end).toReversed()) {
    closed ||= trimEnd(lines, to, last) > to;

    if (closed) {
      for (let i = from; i < to; i += 1) {
        protect.add(i);
      }
    } else {
      last = from;
    }
  }

  return last;
};

const reachRow = /@|\d{2}|www\.|https?:/iu;

const mayHoldCard = (
  lines: readonly string[],
  start: number,
  end: number,
  limit: number
) => {
  let rows = 0;

  for (let i = end - 1; i >= start && rows < limit; i -= 1) {
    const line = lines[i];

    if (line.trim()) {
      rows += 1;

      if (reachRow.test(line) || isSignOff(plainLine(line))) {
        return true;
      }
    }
  }

  return false;
};

const describeRun = (
  lines: readonly string[],
  start: number,
  end: number,
  limit: number
) => {
  const run: LineFeatures[] = [];
  let gap = 0;

  for (let i = end - 1; i >= start && run.length < limit; i -= 1) {
    if (lines[i].trim()) {
      run.push(lineFeatures(lines[i], i));
    }
  }

  run.reverse();

  for (const f of run) {
    let above = f.index - 1;

    while (above >= start && !lines[above].trim()) {
      above -= 1;
    }

    gap = f.index - above - 1;
    f.gap = gap;
  }

  return run.filter((f) => !f.blank);
};

const historyBudget = 150;

const historyKey = (line: string) =>
  line
    .replace(/^[\s>]+/u, "")
    .replaceAll(/\s+/gu, " ")
    .trim()
    .toLowerCase();

const historyKeys = (input: LayoutInput) => {
  let keys: Set<string> | undefined;

  return (line: string) => {
    if (!keys) {
      keys = new Set();

      let budget = historyBudget;

      for (let i = 0; i < input.lines.length && budget > 0; i += 1) {
        if (input.history(i) && input.lines[i].trim()) {
          const key = historyKey(input.lines[i]);

          budget -= 1;

          if (key.length >= 6) {
            keys.add(key);
          }
        }
      }
    }

    return keys.size > 0 && line.length >= 6 && keys.has(historyKey(line));
  };
};

const segmentContext = (
  input: LayoutInput,
  protect: ReadonlySet<number>,
  inHistory: (line: string) => boolean,
  pasted?: ReadonlySet<number>
) => {
  const { lines, thread } = input;
  const repeats = thread && senderWroteFirst(thread, pasted);
  const from = input.from ?? thread?.from;
  const writer = formWriter(lines, from);

  return {
    protectedLine: (i) =>
      protect.has(i) || lines[i] === placeholder || quoted.test(lines[i]),
    repeatedBySender: repeats && ((f) => repeats(f.raw)),
    repeatedInHistory: (f) => inHistory(f.raw),
    sender: writer
      ? senderIdentity(writer.mailbox, writer.name)
      : senderIdentity(from, threadAuthorName(thread)),
  } satisfies SegmentContext;
};

const runContext = (
  input: LayoutInput,
  protect: ReadonlySet<number>,
  inHistory: (line: string) => boolean,
  pasted: ReadonlySet<number> | undefined,
  repetition: boolean,
  ignoreSender: boolean
) => {
  const base = segmentContext(input, protect, inHistory, pasted);
  const withSender = ignoreSender ? { ...base, sender: undefined } : base;

  return {
    context: repetition
      ? withSender
      : { ...withSender, repeatedBySender: undefined },
    repeats: base.repeatedBySender,
  };
};

const leadRows = (lines: readonly string[], start: number, at: number) => {
  let previous = -1;
  let rows = 0;

  for (let i = at - 1; i >= start && rows < 6; i -= 1) {
    const row = plainLine(lines[i]);

    if (!row) {
      continue;
    }

    previous = previous === -1 ? i : previous;
    rows += 1;

    if (isSignOff(row)) {
      return lines.slice(i, at);
    }
  }

  return previous === -1 ? [] : lines.slice(previous, at);
};

const contactRow = /@|\+?\d[\d\s()./-]{6,}\d/u;

const repeatedBelow = (
  input: LayoutInput,
  split: LayoutSplit,
  limit = input.lines.length
) => {
  const { lines } = input;
  const rows = new Set<string>();

  for (let i = split.start; i < split.cardEnd; i += 1) {
    const row = comparable(lines[i]);

    if (contactRow.test(row)) {
      rows.add(row);
    }
  }

  if (!rows.size) {
    return false;
  }

  for (let i = split.end; i < limit; i += 1) {
    if (strongSeparator.test(lines[i])) {
      return false;
    }

    if (!input.history(i) && rows.has(comparable(lines[i]))) {
      return true;
    }
  }

  return false;
};

const writesOn = (lines: readonly string[], from: number, to: number) =>
  lines.slice(from, to).some((line) => rowObjection(line) !== undefined);

const closesRow = (row: string) => isSignOff(row) || startsWithThanks.test(row);

const closesBelow = (lines: readonly string[], split: LayoutSplit) => {
  const rows = lines.slice(split.start, split.end).flatMap((line) => {
    const row = plainLine(line);

    return row ? [row] : [];
  });

  let lead = 1;

  while (
    lead < rows.length &&
    isSignOff(rows[lead - 1]) &&
    isSignOff(rows[lead])
  ) {
    lead += 1;
  }

  return rows.slice(lead).some(closesRow);
};

export const channelRow = (line: string) => {
  const f = lineFeatures(line, 0);

  return f.mailboxes.length + f.hosts.length + f.phones > 0;
};

const credentialLabel = new Pattern(
  () => boundedOf("(?:^|[\\s/-])", "", [credentialWords]),
  "iu"
);

const accessRow = (line: string) => {
  const name = /^(?<name>[^:：]{1,48})[:：]/u.exec(plainLine(line))?.groups
    ?.name;

  const label = name
    ?.split(/[,;|│–—]/u)
    .at(-1)
    ?.trim();

  return Boolean(
    label && (credentialLabel.test(label) || isReferenceLabel(label))
  );
};

export const identifierLike = (line: string) =>
  /\p{N}/u.test(line) || accessRow(line);

const noticeRows = 40;
const statementLength = 300;
const subjectWords = 6;

const companyStatement = (row: string) => {
  const text = plainLine(row).replaceAll(/[*_]/gu, "");
  const words = text.split(/\s+/u).slice(0, subjectWords);

  return (
    text.length <= statementLength &&
    !/[?？]/u.test(text) &&
    !firstPerson.test(text) &&
    !requestWord.test(text) &&
    namesRegister(text) &&
    words.some(
      (word, i) =>
        i > 0 &&
        /^\p{Lu}/u.test(word) &&
        /^\p{Lu}/u.test(words[i - 1]) &&
        legalForm.test(word.replace(/[,.;:]$/u, ""))
    )
  );
};

const linkRows = 8;
const linkHeadingWords = 4;

const linkRow = (row: string) => {
  const f = lineFeatures(row, 0);
  const objection = rowObjection(row);

  return (
    f.hosts.length > 0 &&
    !f.mailboxes.length &&
    f.residueWords <= linkHeadingWords &&
    !f.endsSentence &&
    (objection === undefined || objection === "label")
  );
};

const linkParagraph = (rows: readonly string[]) =>
  rows.length <= linkRows &&
  rows.some(linkRow) &&
  rows.every(
    (row, i) =>
      linkRow(row) ||
      (i === 0 &&
        lineFeatures(row, 0).endsColon &&
        lineFeatures(row, 0).words <= linkHeadingWords &&
        !rowObjection(row))
  );

const standingRows = 4;

const socialParagraph = (rows: readonly string[]) =>
  rows.some((row) => !isSocialHeading(row)) &&
  rows.every((row) => {
    const f = lineFeatures(row, 0);

    return (
      isSocialHeading(row) ||
      (f.linkOnly &&
        f.hosts.length > 0 &&
        f.hosts.every((host) => profileHost.test(host)))
    );
  });

const promoParagraph = (rows: readonly string[], site?: string) =>
  site !== undefined &&
  rows.every((row) => {
    const f = lineFeatures(row, 0);
    const text = plainLine(row);

    return (
      f.hosts.length > 0 &&
      f.hosts.every((host) => onDomain(host, site)) &&
      !f.question &&
      !speaksFirstPerson(text) &&
      !postscript.test(text) &&
      !requestWord.test(text)
    );
  });

const standingParagraph = (rows: readonly string[]) =>
  rows.length <= standingRows &&
  rows.every((row) => {
    const text = plainLine(row);
    const objection = rowObjection(row);

    return (
      objection !== "question" &&
      objection !== "postscript" &&
      !speaksFirstPerson(text)
    );
  });

const footerKind = (rows: readonly string[], site?: string) => {
  if (rows.some((row) => quoted.test(row))) {
    return;
  }

  if (
    (isFooterParagraph(rows) && !rows.some((row) => rowObjection(row))) ||
    (rows.length === 1
      ? isTemplateNotice(rows[0])
      : isWrappedDisclaimer(rows)) ||
    rows.every(companyStatement) ||
    socialParagraph(rows) ||
    promoParagraph(rows, site)
  ) {
    return "notice";
  }

  if (rows.every(isLegalHeading)) {
    return "section";
  }

  if (
    rows.every((row) => isCompanyHeading(row) || isSocialHeading(row)) ||
    linkParagraph(rows)
  ) {
    return "heading";
  }

  return standingParagraph(rows) ? "standing" : undefined;
};

const paragraphEnd = (lines: readonly string[], start: number, end: number) => {
  let stop = start;

  while (stop < end && lines[stop].trim() && stop - start < noticeRows) {
    stop += 1;
  }

  return stop;
};

const paragraphKind = (
  rows: readonly string[],
  site: string | undefined,
  section: boolean
) => {
  if (rows.length === 1 && isRuleRow(plainLine(rows[0]))) {
    return "heading";
  }

  const kind = footerKind(rows, site);

  return section && kind === "standing" ? "notice" : kind;
};

const throughNotices = (
  lines: readonly string[],
  split: LayoutSplit,
  runEnd: number,
  site?: string
) => {
  let { end } = split;
  const extra: [number, number][] = [];
  let heading: number | undefined;
  let detached = false;
  let section = false;

  for (let start = end; start < runEnd;) {
    if (!lines[start].trim()) {
      start += 1;
      continue;
    }

    const stop = paragraphEnd(lines, start, runEnd);
    const kind = paragraphKind(lines.slice(start, stop), site, section);

    if (!kind) {
      break;
    }

    section ||= kind === "section";

    if (kind === "standing") {
      detached = true;
      heading = undefined;
    } else if (kind === "heading" || kind === "section") {
      heading ??= start;
    } else if (detached) {
      extra.push([heading ?? start, stop]);
      heading = undefined;
    } else {
      end = stop;
    }

    start = stop;
  }

  return { extra, split: end === split.end ? split : { ...split, end } };
};

const signsOff = (line: string) => {
  const row = plainLine(line);

  return (
    isSignOff(row) ||
    (row.length <= 40 && startsWithThanks.test(row) && !rowObjection(line))
  );
};

const signedCard = (
  lines: readonly string[],
  split: LayoutSplit,
  runStart: number,
  mailbox?: string
) => {
  if (!signsForward(lines, split.start, split.cardEnd, mailbox)) {
    return false;
  }

  if (signsOff(lines[split.start])) {
    return true;
  }

  let rows = 0;

  for (let i = split.start - 1; i >= runStart && rows < 4; i -= 1) {
    if (!lines[i].trim()) {
      continue;
    }

    if (signsOff(lines[i])) {
      return true;
    }

    const f = lineFeatures(lines[i], i);

    if (!(f.nameLike || (f.image && !f.largeImage) || f.rule)) {
      return false;
    }

    rows += 1;
  }

  return false;
};

const signsOffByName = (line: string) => {
  const words = plainLine(line).split(/\s+/u);

  return (
    words.length <= 7 &&
    [1, 2].some(
      (names) =>
        words.length > names &&
        words.slice(-names).every((word) => /^\p{Lu}/u.test(word)) &&
        signsOff(words.slice(0, -names).join(" "))
    )
  );
};

const closesMessage = (rows: readonly string[], sender: SenderIdentity) => {
  const last = rows.findLast((row) => row.trim());

  const named =
    last !== undefined &&
    lineFeatures(last, 0).nameLike &&
    plainLine(last)
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .some((word) => sender.nameTokens.has(word));

  return named || rows.some((row) => signsOff(row) || signsOffByName(row));
};

const linkPath = /[\p{L}\d-]+\.[a-z]{2,}(?::\d+)?\/[^\s<>()[\]\\|]|[?#]\S/iu;

const plainContact = (line: string, sender: SenderIdentity) => {
  const f = lineFeatures(line, 0);

  return (
    f.contactOnly &&
    !f.image &&
    !rowObjection(line) &&
    !linkPath.test(line) &&
    f.mailboxes.every((mailbox) => mailbox === sender.mailbox)
  );
};

const ownHomepage = (line: string, sender: SenderIdentity) => {
  const f = lineFeatures(line, 0);

  return (
    f.hosts.length > 0 &&
    !f.phones &&
    f.hosts.every((host) => sender.site && onDomain(host, sender.site)) &&
    plainContact(line, sender)
  );
};

const ownRows = (
  lines: readonly string[],
  split: LayoutSplit,
  runEnd: number,
  sender: SenderIdentity
) => {
  let end = split.start;

  while (
    end < split.cardEnd &&
    !lineFeatures(lines[end], end).mailboxes.includes(sender.mailbox ?? "")
  ) {
    end += 1;
  }

  if (end >= split.cardEnd) {
    return;
  }

  end += 1;

  while (
    end < runEnd &&
    lines[end].trim() &&
    plainContact(lines[end], sender)
  ) {
    end += 1;
  }

  let next = end;

  while (next < runEnd && !lines[next].trim()) {
    next += 1;
  }

  if (
    next > end &&
    next < runEnd &&
    !lines[next + 1]?.trim() &&
    ownHomepage(lines[next], sender)
  ) {
    end = next + 1;
  }

  return closesMessage(lines.slice(end, runEnd), sender)
    ? undefined
    : { ...split, cardEnd: end, end };
};

const wrappedNoticeEnd = (
  lines: readonly string[],
  at: number,
  [top, bottom]: readonly [number, number]
) => {
  let first = at;
  let last = at + 1;

  while (first > top && lines[first - 1].trim()) {
    first -= 1;
  }

  while (last < bottom && lines[last].trim()) {
    last += 1;
  }

  return last - first >= 2 && isWrappedDisclaimer(lines.slice(first, last))
    ? last
    : undefined;
};

const beforeObjection = (lines: readonly string[], split: LayoutSplit) => {
  let below = split.cardEnd;

  for (let i = split.start; i < split.cardEnd; i += 1) {
    if (channelRow(lines[i]) && !rowObjection(lines[i])) {
      below = i + 1;
    }
  }

  for (let i = below; i < split.end; i += 1) {
    const objection = rowObjection(lines[i]);

    const notice =
      objection && wrappedNoticeEnd(lines, i, [split.start, split.end]);

    if (notice) {
      i = notice - 1;
    } else if (objection) {
      const inCard = i < split.cardEnd;

      if (inCard && (objection !== "label" || identifierLike(lines[i]))) {
        return split;
      }

      const end = trimEnd(lines, split.start, i);

      return { ...split, cardEnd: Math.min(split.cardEnd, end), end };
    }
  }

  return split;
};

const beforeLeadIn = (lines: readonly string[], start: number, end: number) => {
  let last = trimEnd(lines, start, end);

  while (last > start && lineFeatures(lines[last - 1], 0).endsColon) {
    last = trimEnd(lines, start, last - 1);
  }

  return last;
};

const partsOf = (input: LayoutInput, start: number, end: number) => {
  const marks: LayoutMark[] = [];
  const shown = input.shownBefore?.(start, end);

  for (let i = start; i < end; i += 1) {
    if (!input.lines[i].trim()) {
      continue;
    }

    const signatureEvidence = shown?.has(i) ? undefined : "layout";
    const last = marks.at(-1);

    if (last?.signatureEvidence !== signatureEvidence || !last) {
      marks.push({ end, signatureEvidence, start: i });

      if (last) {
        last.end = i;
      }
    }
  }

  return marks;
};

const askedRows = 3;

const askedAbove = (lines: readonly string[], runStart: number, at: number) => {
  if (isSignOff(plainLine(lines[at]))) {
    return false;
  }

  for (
    let i = nonBlank(lines, at - 1, -1), rows = 0;
    i >= runStart && rows < askedRows;
    i = nonBlank(lines, i - 1, -1), rows += 1
  ) {
    const row = plainLine(lines[i]);

    if (asksAboutBelow(row)) {
      return true;
    }

    if (isSignOff(row) || lineFeatures(lines[i], i).nameLike) {
      return false;
    }
  }

  return false;
};

const isObjected = (
  input: LayoutInput,
  runStart: number,
  split: LayoutSplit,
  repeatedLimit = input.lines.length,
  allowOwner = false
) => {
  const { lines } = input;
  const lead = leadRows(lines, runStart, split.start);

  let previous = runStart - 1;

  while (previous >= 0 && !lines[previous].trim()) {
    previous -= 1;
  }

  const above =
    lead.length || previous < 0 ? lead : lines.slice(previous, split.start);

  const objection = cardObjection(
    lines.slice(split.start, split.cardEnd),
    above,
    split.owned.size > 0
  );

  return (
    (objection !== undefined && !(allowOwner && objection === "owner")) ||
    repeatedBelow(input, split, repeatedLimit) ||
    closesBelow(lines, split) ||
    askedAbove(lines, runStart, split.start)
  );
};

const closedAbove = (
  input: LayoutInput,
  runStart: number,
  split: LayoutSplit,
  runEnd: number,
  sender?: SenderIdentity
) => {
  const { lines } = input;
  const [lead] = leadRows(lines, runStart, split.start);

  return (
    (signsOff(lines[split.start]) || (lead !== undefined && signsOff(lead))) &&
    !(sender && closesMessage(lines.slice(split.end, runEnd), sender))
  );
};

const senderPerson = (input: LayoutInput) =>
  ownerOf(input.from ?? input.thread?.from, threadAuthorName(input.thread))
    .person;

const closingLead = (lines: readonly string[], start: number, card: number) => {
  let at = card - 1;
  const boundary = Math.max(start, card - 12);
  let rows = 0;

  while (at >= boundary && rows < 5) {
    if (!lines[at].trim()) {
      at -= 1;
      continue;
    }

    const row = plainLine(lines[at]);

    if (isSignOff(row)) {
      return at;
    }

    const f = lineFeatures(lines[at], at);

    if (
      !(f.nameLike || f.titleLike || f.rule) ||
      rowObjection(lines[at]) !== undefined
    ) {
      return card;
    }

    rows += 1;
    at -= 1;
  }

  return card;
};

const leadOf = (input: LayoutInput, start: number, card: number) => {
  const { lines } = input;
  const signed = signedLeadStart(lines, start, { start: card });

  if (signed !== card) {
    return { lead: closedLeadStart(lines, start, signed) };
  }

  const named = namedLeadStart(lines, start, card, senderPerson(input));
  const titled = titledLeadStart(lines, start, named);

  const detached =
    titled === named ? detachedSignOff(lines, start, named) : undefined;

  return {
    detached: detached?.block,
    lead: detached?.top ?? closedLeadStart(lines, start, titled),
  };
};

const withParts = (
  input: LayoutInput,
  marks: readonly LayoutMark[],
  extra: readonly (readonly [number, number])[],
  detached?: { start: number; end: number }
) => {
  if (!marks.length) {
    return [];
  }

  const above: LayoutMark[] = detached
    ? [{ ...detached, signatureEvidence: "layout" }]
    : [];

  return [
    ...above,
    ...marks,
    ...extra.flatMap(([from, to]) => partsOf(input, from, to)),
  ];
};

const marksOf = (
  input: LayoutInput,
  [start, runEnd]: readonly [number, number],
  found: LayoutSplit,
  sender?: SenderIdentity,
  repeatedLimit = input.lines.length,
  allowOwner = false
) => {
  const { lines } = input;
  const card = beforeObjection(lines, found);

  const end = signedRegisterEnd(
    lines,
    card.start,
    card.end,
    runEnd,
    sender?.mailbox
  );

  const bounded =
    end === undefined
      ? card
      : { ...card, cardEnd: Math.min(card.cardEnd, end), end };

  const { extra, split } =
    bounded.end === found.end
      ? throughNotices(lines, bounded, runEnd, sender?.site)
      : { extra: [], split: bounded };

  const objected = isObjected(input, start, split, repeatedLimit, allowOwner);

  const typed = writesOn(lines, Math.max(found.end, split.end), runEnd);
  const { detached, lead: foundLead } = leadOf(input, start, split.start);

  const lead = allowOwner
    ? Math.min(foundLead, closingLead(lines, start, split.start))
    : foundLead;

  if (!(objected || typed)) {
    return withParts(input, partsOf(input, lead, split.end), extra, detached);
  }

  const own =
    sender && signedCard(lines, found, start, sender.mailbox)
      ? ownRows(lines, found, runEnd, sender)
      : undefined;

  if (own && !isObjected(input, start, own, repeatedLimit, allowOwner)) {
    return [
      {
        end: own.end,
        signatureEvidence: "layout",
        start: own.start,
        typedBelow: true,
      } satisfies LayoutMark,
    ];
  }

  return objected || !closedAbove(input, start, split, runEnd, sender)
    ? []
    : withParts(
        input,
        [
          {
            end: beforeLeadIn(lines, lead, split.end),
            signatureEvidence: "layout",
            start: lead,
            typedBelow: true,
          },
        ],
        extra,
        detached
      );
};

const linkAlone =
  /^(?:<(?<angled>https?:\/\/[^\s<>]+)>|(?<bare>https?:\/\/\S+)|\[[^\][\n]*\]\((?<linked>https?:\/\/[^\s()]+)\))$/iu;

export const contentLink = (line: string, site: string) => {
  const groups = linkAlone.exec(plainLine(line))?.groups;
  const href = groups?.angled ?? groups?.bare ?? groups?.linked;

  if (!(href && URL.canParse(href))) {
    return false;
  }

  const { hostname, pathname, search } = new URL(href);

  return (
    (pathname.length > 1 || search.length > 0) &&
    !onDomain(hostname, site) &&
    !profileHost.test(hostname)
  );
};

const beforeContentLink = (
  lines: readonly string[],
  split: LayoutSplit,
  site?: string
) => {
  if (!site) {
    return split;
  }

  for (let i = split.start; i < split.end; i += 1) {
    if (contentLink(lines[i], site)) {
      const end = trimEnd(lines, split.start, i);

      return end > split.start
        ? { ...split, cardEnd: Math.min(split.cardEnd, end), end }
        : undefined;
    }
  }

  return split;
};

type Authored = ReturnType<typeof authoredEnd>;

const splitRun = (
  input: LayoutInput,
  [start, , reach]: readonly [number, number, number],
  authored: Authored,
  inHistory: (line: string) => boolean,
  pasted?: ReadonlySet<number>,
  repetition = true,
  ignoreSender = false
) => {
  const { lines } = input;
  const protect = new Set<number>();

  const { context, repeats } = runContext(
    input,
    protect,
    inHistory,
    pasted,
    repetition,
    ignoreSender
  );

  const site = context.sender?.site;

  const end = meetingCut(lines, start, authored.end, protect);

  const run =
    (repetition || repeats) && mayHoldCard(lines, start, end, reach)
      ? describeRun(lines, start, end, reach)
      : [];

  if (!(repetition || run.some((f) => repeats?.(f)))) {
    return;
  }

  const found =
    run.length >= 2
      ? splitSignature(run, { ...context, aboveForward: authored.forward })
      : undefined;

  const split = found && beforeContentLink(lines, found, site);

  const signs =
    !authored.forward ||
    (split !== undefined &&
      (aloneInRun(lines, start, split.start) ||
        isSignOff(plainLine(lines[split.start]))) &&
      split.end === trimEnd(lines, start, end) &&
      signsForward(lines, split.start, split.end, context.sender?.mailbox));

  if (split && signs) {
    return { end, sender: context.sender, split };
  }
};

const withFooter = (
  input: LayoutInput,
  [start, runEnd]: readonly [number, number],
  marks: readonly LayoutMark[]
) => {
  const { lines } = input;
  const end = trimEnd(lines, start, runEnd);
  const footer = automatedFooter(lines, start, end);

  if (!footer || authoredEnd(lines, start, end).end < end) {
    return marks;
  }

  const held = (i: number) =>
    marks.some((mark) => mark.start <= i && i < mark.end);

  const added: LayoutMark[] = [];

  for (let i = footer.start; i < footer.end; i += 1) {
    if (held(i) || !lines[i].trim()) {
      continue;
    }

    let last = i + 1;

    for (let j = last; j < footer.end && !held(j); j += 1) {
      if (lines[j].trim()) {
        last = j + 1;
      }
    }

    added.push(...partsOf(input, i, last));
    i = last - 1;
  }

  return added.length
    ? [...marks, ...added].toSorted((a, b) => a.start - b.start)
    : marks;
};

const runMarks = (
  input: LayoutInput,
  run: readonly [number, number, number],
  authored: Authored,
  inHistory: (line: string) => boolean,
  pasted: ReadonlySet<number> | undefined,
  repetition: boolean,
  repeatedLimit = input.lines.length,
  allowOwner = false,
  ignoreSender = false
) => {
  const found = splitRun(
    input,
    run,
    authored,
    inHistory,
    pasted,
    repetition,
    ignoreSender
  );

  return found
    ? marksOf(
        input,
        [run[0], found.end],
        found.split,
        found.sender,
        repeatedLimit,
        allowOwner
      )
    : [];
};

const unionOf = (
  lines: readonly string[],
  marks: readonly LayoutMark[],
  other: readonly LayoutMark[],
  joins: (line: string) => boolean
) => {
  const marked = (all: readonly LayoutMark[]) => {
    const rows = new Map<number, LayoutMark>();

    for (const mark of all) {
      for (let i = mark.start; i < mark.end; i += 1) {
        if (lines[i].trim()) {
          rows.set(i, mark);
        }
      }
    }

    return rows;
  };

  const own = marked(marks);

  const added = [...marked(other)].flatMap(([i, mark]) =>
    own.has(i) || !joins(lines[i])
      ? []
      : [[i, { ...mark, signatureEvidence: "layout" as const }] as const]
  );

  if (!added.length) {
    return marks;
  }

  const rows = [...new Map([...added, ...own])].toSorted(([a], [b]) => a - b);
  const kept: LayoutMark[] = [];

  for (const [i, mark] of rows) {
    const last = kept.at(-1);

    if (
      last &&
      last.signatureEvidence === mark.signatureEvidence &&
      last.typedBelow === mark.typedBelow &&
      lines.slice(last.end, i).every((line) => !line.trim())
    ) {
      last.end = i + 1;
    } else {
      kept.push({ ...mark, end: i + 1, start: i });
    }
  }

  return kept;
};

const sentOutside = (
  lines: readonly string[],
  [start, end]: readonly [number, number, number],
  marks: readonly LayoutMark[],
  sent: (line: string) => boolean
) => {
  for (let i = start; i < end; i += 1) {
    if (
      lines[i].trim() &&
      !marks.some((mark) => mark.start <= i && i < mark.end) &&
      sent(lines[i])
    ) {
      return true;
    }
  }

  return false;
};

const sameSender = (thread: MailThread, at: number) => {
  const { authors, mailboxes } = thread.index;

  return thread.from
    ? mailboxes?.[at] === thread.from
    : authors[at] === authors[thread.at];
};

const sentEarlier =
  (thread: MailThread, pasted?: ReadonlySet<number>) => (line: string) => {
    const key = comparable(line, thread.normalizeLine);

    return Boolean(
      key &&
      thread.index.occurrences
        .get(key)
        ?.some(
          ([at]) => at < thread.at && !pasted?.has(at) && sameSender(thread, at)
        )
    );
  };

const historyRows = 11;

const nextRow = (rows: readonly string[], from: number) => {
  let at = from;

  while (at < rows.length && !rows[at].trim()) {
    at += 1;
  }

  return at;
};

const endsWithRows = (
  body: string,
  keys: readonly [string, string],
  normalizeLine?: MailThread["normalizeLine"]
) => {
  const rows = body.split(/\r\n|[\r\n]/u);

  for (const [i, row] of rows.entries()) {
    if (comparable(row, normalizeLine) !== keys[0]) {
      continue;
    }

    const name = nextRow(rows, i + 1);

    if (comparable(rows[name] ?? "", normalizeLine) !== keys[1]) {
      continue;
    }

    const rest = nextRow(rows, name + 1);

    if (
      rest === rows.length ||
      signatureDelimiter.test(rows[rest]) ||
      startsWithHistory(rows.slice(rest, rest + historyRows).join("\n"))
    ) {
      return true;
    }
  }

  return false;
};

const signedOffEarlier = (
  thread: MailThread,
  closing: string,
  name: string
) => {
  const keys = [
    comparable(closing, thread.normalizeLine),
    comparable(name, thread.normalizeLine),
  ] as const;

  const { lines, messages, occurrences } = thread.index;

  return (occurrences.get(keys[0]) ?? []).some(
    ([at, position]) =>
      at < thread.at &&
      sameSender(thread, at) &&
      lines[at][position + 1] === keys[1] &&
      messages !== undefined &&
      endsWithRows(messages[at].body, keys, messages[at].normalizeLine)
  );
};

const namesSender = (input: LayoutInput, row: string) => {
  const person = senderPerson(input);

  return person.size > 0 && lettersOf(row).some((word) => person.has(word));
};

const signedBefore = (input: LayoutInput, block: SignOffBlock) =>
  input.thread !== undefined &&
  block.name !== undefined &&
  signedOffEarlier(
    input.thread,
    input.lines[block.start],
    input.lines[block.name]
  );

const signerConfirmed = (input: LayoutInput, block: SignOffBlock) =>
  (!block.named || namesSender(input, input.lines[block.start])) &&
  (block.name === undefined ||
    namesSender(input, input.lines[block.name]) ||
    signedBefore(input, block));

const signOffMarks = (input: LayoutInput, block: SignOffBlock) => {
  const hidden =
    block.exact && signerConfirmed(input, block)
      ? (block.name ?? block.start) + 1
      : block.start;

  const marks: LayoutMark[] = [];

  if (hidden > block.start) {
    marks.push({ end: hidden, start: block.start });
  }

  const folded =
    hidden > block.start ? nonBlank(input.lines, hidden, 1) : hidden;

  if (folded < block.end) {
    marks.push({ end: block.end, signatureEvidence: "layout", start: folded });
  }

  return marks;
};

const withSignOff = (
  input: LayoutInput,
  start: number,
  { end }: Authored,
  marks: readonly LayoutMark[]
) => {
  const { lines } = input;
  const last = lastRow(lines, start, end);

  if (marks.some((mark) => mark.start <= last && last < mark.end)) {
    return marks;
  }

  const block = signOffBlock(lines, start, end);

  if (
    !block ||
    marks.some((mark) => mark.start < block.end && block.start < mark.end)
  ) {
    return marks;
  }

  return [...marks, ...signOffMarks(input, block)].toSorted(
    (a, b) => a.start - b.start
  );
};

const greetingLine = (line: string) => {
  const trimmed = line.trim();

  if (
    !trimmed ||
    trimmed.length > 80 ||
    !/[,:]$/u.test(trimmed) ||
    trimmed.split(/\s+/u).length > 8 ||
    !startsWithSalutation(trimmed)
  ) {
    return false;
  }

  const f = lineFeatures(line, 0);
  const row = plainLine(line);
  const targets = f.mailboxes.length + f.hosts.length + f.phones;

  return (
    (f.endsComma || f.endsColon) &&
    !f.digits &&
    !f.question &&
    !f.exclamation &&
    !targets &&
    !f.rule &&
    f.words > 0 &&
    f.words <= 8 &&
    !isSignOff(row) &&
    !postscript.test(row) &&
    !startsWithThanks.test(row) &&
    !requestWord.test(row)
  );
};

const cardValueRow = (line: string) => {
  const f = lineFeatures(line, 0);

  return (
    f.phones > 0 ||
    f.mailboxes.length > 0 ||
    f.hosts.length > 0 ||
    f.postal ||
    f.street ||
    registerRow.test(f.text) ||
    namesCompany(plainLine(line))
  );
};

const signedCardRows = (lines: readonly string[], split: LayoutSplit) => {
  const rows = lines.slice(split.start, split.end);

  return (
    rows.some((line) => isSignOff(plainLine(line))) &&
    rows.some((line) => line.trim() && cardValueRow(line))
  );
};

const precedingCard = (
  lines: readonly string[],
  start: number,
  at: number,
  limit: number,
  context: SegmentContext
) => {
  let last = at - 1;

  while (
    last >= start &&
    (!lines[last].trim() || isRuleRow(lines[last].trim()))
  ) {
    last -= 1;
  }

  if (last < start) {
    return;
  }

  const end = last + 1;
  const run = describeRun(lines, start, end, limit);

  if (run.length < 2) {
    return;
  }

  const split = splitSignature(run, { ...context, aboveForward: false });

  if (!split || split.end !== end) {
    return;
  }

  const lead = Math.min(
    closedLeadStart(lines, start, titledLeadStart(lines, start, split.start)),
    closingLead(lines, start, split.start)
  );

  if (!signedCardRows(lines, { ...split, start: lead })) {
    return;
  }

  let cut = at;

  for (let i = end; i < at; i += 1) {
    if (lines[i].trim()) {
      cut = i;
      break;
    }
  }

  return { cut, split };
};

const trailingSignature = (
  lines: readonly string[],
  from: number,
  to: number,
  limit: number,
  context: SegmentContext
) => {
  const end = trimEnd(lines, from, to);

  if (end <= from) {
    return;
  }

  const run = describeRun(lines, from, end, limit);

  if (run.length < 2) {
    return;
  }

  const split = splitSignature(run, { ...context, aboveForward: false });

  return split?.end === end ? split : undefined;
};

const cardNumber = /\d(?:[\d\s()./-]*\d){2,}/gu;

const cardName = /\p{Lu}[\p{L}\p{M}'’-]{2,}/gu;

const foldedName = (word: string) =>
  word.normalize("NFKD").replaceAll(/\p{M}/gu, "").toLowerCase();

const cardIdentity = (lines: readonly string[], split: LayoutSplit) => {
  const keys = new Set<string>();

  for (let i = split.start; i < split.end; i += 1) {
    const line = lines[i];

    if (!line.trim()) {
      continue;
    }

    const row = plainLine(line);

    if (isSignOff(row)) {
      continue;
    }

    const f = lineFeatures(line, i);

    for (const host of f.hosts) {
      keys.add(`host:${host}`);
    }

    for (const mailbox of f.mailboxes) {
      keys.add(`mail:${mailbox}`);

      const [, host] = mailbox.split("@");

      if (host) {
        keys.add(`host:${host}`);
      }
    }

    for (const match of row.matchAll(cardNumber)) {
      const digits = match[0].replaceAll(/\D/gu, "");

      if (digits.length >= 4) {
        keys.add(`number:${digits}`);
      }
    }

    for (const match of f.text.matchAll(cardName)) {
      const [word] = match;

      if (
        word.length < 3 ||
        (word === word.toUpperCase() && word.length <= 5)
      ) {
        continue;
      }

      const name = foldedName(word);

      if (!genericTokens.has(name) && !legalForm.test(word)) {
        keys.add(`name:${name}`);
      }
    }
  }

  return keys;
};

const sharedCardIdentity = (
  lines: readonly string[],
  earlier: LayoutSplit,
  later: LayoutSplit
) => {
  const before = cardIdentity(lines, earlier);

  return [...cardIdentity(lines, later)].some((key) => before.has(key));
};

const letterParts = (
  input: LayoutInput,
  run: readonly [number, number, number],
  authored: Authored,
  inHistory: (line: string) => boolean,
  pasted?: ReadonlySet<number>
) => {
  const { lines } = input;
  const [start, end, reach] = run;
  const greetings: number[] = [];

  for (let i = start + 1; i < authored.end; i += 1) {
    if (!input.open(i) || input.history(i) || !greetingLine(lines[i])) {
      continue;
    }

    greetings.push(i);
  }

  if (greetings.length === 0) {
    return [run];
  }

  const protect = new Set<number>();

  const context = {
    ...segmentContext(input, protect, inHistory, pasted),
    sender: undefined,
  };

  const candidates: { cut: number; greeting: number; split: LayoutSplit }[] =
    [];

  for (const greeting of greetings) {
    const before = precedingCard(lines, start, greeting, reach, context);

    if (before) {
      candidates.push({
        cut: before.cut,
        greeting,
        split: before.split,
      });
    }
  }

  if (candidates.length === 0) {
    return [run];
  }

  const cuts: number[] = [];

  for (const [at, candidate] of candidates.entries()) {
    const next = candidates[at + 1]?.cut ?? authored.end;

    const after = trailingSignature(
      lines,
      candidate.greeting,
      next,
      reach,
      context
    );

    if (after && sharedCardIdentity(lines, candidate.split, after)) {
      cuts.push(candidate.cut);
    }
  }

  if (cuts.length === 0) {
    return [run];
  }

  const parts: [number, number, number][] = [];
  let from = start;

  for (const cut of cuts) {
    if (cut <= from || cut >= end) {
      continue;
    }

    parts.push([from, cut, reach]);
    from = cut;
  }

  parts.push([from, end, reach]);

  return parts;
};

const signaturesOf = (input: LayoutInput, pasted?: ReadonlySet<number>) => {
  const marks: LayoutMark[] = [];
  const inHistory = historyKeys(input);
  const repeats = input.thread && sentEarlier(input.thread, pasted);

  for (const run of authoredRuns(input)) {
    const authored = authoredEnd(input.lines, run[0], run[1]);

    const parts = letterParts(input, run, authored, inHistory, pasted);

    for (const [at, part] of parts.entries()) {
      const partAuthored =
        part[0] === run[0] && part[1] === run[1]
          ? authored
          : authoredEnd(input.lines, part[0], part[1]);

      const repeatedLimit =
        parts.length > 1 && at < parts.length - 1
          ? part[1]
          : input.lines.length;

      const allowOwner = parts.length > 1;
      const ignoreSender = parts.length > 1;

      const found = runMarks(
        input,
        part,
        partAuthored,
        inHistory,
        pasted,
        true,
        repeatedLimit,
        allowOwner,
        ignoreSender
      );

      const own =
        repeats && sentOutside(input.lines, part, found, repeats)
          ? unionOf(
              input.lines,
              found,
              runMarks(
                input,
                part,
                partAuthored,
                inHistory,
                pasted,
                false,
                repeatedLimit,
                allowOwner,
                ignoreSender
              ),
              repeats
            )
          : found;

      marks.push(
        ...withFooter(
          input,
          [part[0], part[1]],
          withSignOff(input, part[0], partAuthored, own)
        )
      );
    }
  }

  return marks;
};

const agreed = (
  lines: readonly string[],
  marks: readonly LayoutMark[],
  other: readonly LayoutMark[]
) => {
  const allowed = new Map<number, LayoutMark>();

  for (const mark of other) {
    for (let i = mark.start; i < mark.end; i += 1) {
      allowed.set(i, mark);
    }
  }

  const kept: LayoutMark[] = [];

  for (const mark of marks) {
    let last: LayoutMark | undefined;

    for (let i = mark.start; i < mark.end; i += 1) {
      const also = allowed.get(i);

      if (!lines[i].trim()) {
        continue;
      }

      if (!also) {
        last = undefined;
        continue;
      }

      const signatureEvidence =
        mark.signatureEvidence ?? also.signatureEvidence;

      if (last && last.signatureEvidence === signatureEvidence) {
        last.end = i + 1;
      } else {
        last = { ...mark, end: i + 1, signatureEvidence, start: i };
        kept.push(last);
      }
    }
  }

  return kept;
};

/**
 * The signatures that the layout of the authored lines shows. A mail that the author pasted
 * in without a marker repeats rows as text, not as a template, so its rows do not count as
 * the sender's own. That reading may only take a signature away: it never adds one and never
 * hides a row that stays visible without it, because a sentence that opens an earlier mail
 * can also simply be typed again.
 */
export const layoutSignatures = (input: LayoutInput) => {
  const marks = signaturesOf(input);

  const pasted =
    input.thread && marks.length
      ? pastedMessages(
          input.thread,
          input.lines.filter((_, i) => input.open(i))
        )
      : undefined;

  return pasted?.size
    ? agreed(input.lines, signaturesOf(input, pasted), marks)
    : marks;
};
