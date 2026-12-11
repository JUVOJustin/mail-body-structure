// Quoted mails as evidence. A reply quotes earlier mails of its own sender, and the stored
// copies of those mails often lack the footer that the delivered mail carried. The quoted
// mails of a body are read here from the splitter's line ranges. They never enter the index
// of a thread, so the rules that tell an inline answer from history do not see them.
import { canonicalAddress } from "./contact-key.ts";
import { tailKey } from "./layout-recurrence.ts";
import type { Tail } from "./layout-recurrence.ts";
import {
  defaultHistoryDepth,
  everyMail,
  maxHistoryDepth,
  splitQuotedMailsOnce,
  withoutMarkers,
} from "./quoted-mails.ts";
import type { SplitMail, SplitRange } from "./quoted-mails.ts";
import { comparable } from "./thread.ts";
import type { MailParseContext, MailThread } from "./thread.ts";

/** The level down to which history is split: `maxDepth` as an integer from 1 to 32. */
export const historyDepth = (maxDepth?: number) =>
  maxDepth !== undefined && maxDepth >= 1
    ? Math.min(maxHistoryDepth, Math.floor(maxDepth))
    : defaultHistoryDepth;

type Normalize = ((line: string) => string) | undefined;

// The comparable rows of a mail's own lines in a line range.
const rowsIn = (
  lines: readonly string[],
  mail: SplitMail,
  [from, to]: readonly [number, number],
  normalizeLine: Normalize
) => {
  const rows: string[] = [];

  for (const part of mail.parts) {
    if (part.type === "quote") {
      continue;
    }

    for (
      let i = Math.max(part.start, from);
      i < Math.min(part.end, to);
      i += 1
    ) {
      const row = withoutMarkers(lines[i], mail.quoteDepth);

      if (row.trim()) {
        rows.push(tailKey(row, normalizeLine));
      }
    }
  }

  return rows;
};

/**
 * The authored parts of a quoted mail, as the recurrence pass reads those of a message: its
 * own rows above the first mail that it quotes and below the last one.
 */
export const tailsOfMail = (
  lines: readonly string[],
  mail: SplitMail,
  normalizeLine?: (line: string) => string
): Tail[] => {
  const quotes = mail.parts.filter(({ type }) => type === "quote");
  const first = quotes[0]?.start ?? mail.end;
  const last = quotes.at(-1)?.end ?? mail.end;

  const ranges: (readonly [number, number])[] = quotes.length
    ? [
        [mail.bodyStart, first],
        [last, mail.end],
      ]
    : [[mail.bodyStart, mail.end]];

  return ranges.flatMap((range) => {
    const rows = rowsIn(lines, mail, range, normalizeLine);

    return rows.length ? [rows] : [];
  });
};

/** The line ranges of history in the kinds of a body's lines. */
export const historyRanges = (kinds: readonly string[]) => {
  const ranges: SplitRange[] = [];
  let start = -1;

  for (let i = 0; i <= kinds.length; i += 1) {
    if (kinds[i] === "quote") {
      start = start === -1 ? i : start;
    } else if (start !== -1) {
      ranges.push([start, i]);
      start = -1;
    }
  }

  return ranges;
};

/**
 * The authored parts of the mails that a body quotes from one mailbox. Only a header that
 * names the mailbox counts: a name alone can belong to a colleague.
 */
export const quotedTails = (
  lines: readonly string[],
  ranges: readonly SplitRange[],
  context: {
    mailbox: string;
    maxDepth?: number;
    normalizeLine?: (line: string) => string;
  }
): Tail[] =>
  splitQuotedMailsOnce(lines, ranges, context.maxDepth)
    .flatMap((mails) => everyMail(mails ?? []))
    .filter(({ sender }) => sender?.mailbox === context.mailbox)
    .flatMap((mail) => tailsOfMail(lines, mail, context.normalizeLine));

/**
 * The mails that a message quotes from its own sender, as peers for the recurrence pass, or
 * nothing where quoted mails are not read: without `history.nested`, without a sender mailbox
 * and without history. They are read once, when the pass first asks.
 */
export const quotedPeers = (
  lines: readonly string[],
  kinds: readonly string[],
  { from, history, thread }: MailParseContext
) => {
  const mailbox = from ? canonicalAddress(from) : thread?.from;

  if (!(history?.nested && mailbox && kinds.includes("quote"))) {
    return;
  }

  let found: Tail[] | undefined;

  return () => {
    found ??= quotedTails(lines, historyRanges(kinds), {
      mailbox,
      maxDepth: historyDepth(history.maxDepth),
      normalizeLine: thread?.normalizeLine,
    });

    return found;
  };
};

const copy = {
  /** Characters from which one row alone tells a mail apart. */
  alone: 24,
  /** Characters from which a row is compared. */
  length: 8,
  /** Rows of a quoted mail that are compared. */
  rows: 6,
  /** The share of the compared rows that the message must hold. */
  share: 0.8,
  /** The row of the message by which the quoted mail must begin. */
  top: 1,
};

// The first comparable own rows of a quoted mail, as the index of a thread holds them.
const firstRows = (
  lines: readonly string[],
  mail: SplitMail,
  normalizeLine: Normalize
) => {
  const rows: string[] = [];

  for (const part of mail.parts) {
    for (
      let i = part.start;
      part.type === "own" && i < part.end && rows.length < copy.rows * 4;
      i += 1
    ) {
      const row = comparable(
        withoutMarkers(lines[i], mail.quoteDepth),
        normalizeLine
      );

      if (row) {
        rows.push(row);
      }
    }
  }

  return rows;
};

/**
 * The identifier of the earlier message of the conversation that a quoted mail copies: the
 * first one that begins with the mail's first row and holds the rows that follow it. A
 * header that names another mailbox than the message's rules it out.
 */
export const copiedMessage = (
  lines: readonly string[],
  mail: SplitMail,
  thread: MailThread
) => {
  const { mailboxes, messages, occurrences } = thread.index;
  const rows = firstRows(lines, mail, thread.normalizeLine);
  const long = rows.filter((row) => row.length >= copy.length);
  const compared = (long.length ? long : rows).slice(0, copy.rows);

  if (
    !messages ||
    compared.length === 0 ||
    (compared.length === 1 && compared[0].length < copy.alone)
  ) {
    return;
  }

  const holds = (row: string, at: number) =>
    occurrences.get(row)?.some(([message]) => message === at) ?? false;

  const sender = mail.sender?.mailbox;

  for (const [at, position] of occurrences.get(rows[0]) ?? []) {
    const theirs = mailboxes?.[at];

    if (
      at < thread.at &&
      position <= copy.top &&
      !(sender && theirs && sender !== theirs) &&
      compared.filter((row) => holds(row, at)).length >=
        Math.ceil(compared.length * copy.share)
    ) {
      return messages[at].id;
    }
  }
};
