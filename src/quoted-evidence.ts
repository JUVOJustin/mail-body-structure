// Quoted mails as evidence. A reply quotes earlier mails of its own sender, and the stored
// copies of those mails often lack the footer that the delivered mail carried. The quoted
// mails of a body are read here from the splitter's line ranges. They never enter the index
// of a thread, so the rules that tell an inline answer from history do not see them.
import { canonicalAddress } from "./contact-key.ts";
import { tailKey } from "./layout-recurrence.ts";
import type { Tail } from "./layout-recurrence.ts";
import { threadAuthorName } from "./layout-thread.ts";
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

/**
 * The level down to which history is split: `maxDepth` as an integer from 1 to 32. A smaller
 * number counts as 1 and a larger one as 32. Anything that is no finite number, which a
 * caller without types can pass, is the default.
 */
export const historyDepth = (maxDepth?: number) =>
  maxDepth !== undefined && Number.isFinite(maxDepth)
    ? Math.min(maxHistoryDepth, Math.max(1, Math.floor(maxDepth)))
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
 * nothing where quoted mails are not read or are no evidence, without a sender mailbox and
 * without history. They are read once, when the pass first asks.
 */
export const quotedPeers = (
  lines: readonly string[],
  kinds: readonly string[],
  { from, history, thread }: MailParseContext
) => {
  const mailbox = from ? canonicalAddress(from) : thread?.from;

  if (
    !(
      history?.nested &&
      history.evidence !== false &&
      mailbox &&
      kinds.includes("quote")
    )
  ) {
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
  /** Rows by which a quoted mail and the message must begin alike. */
  opening: 4,
  /** Rows of a quoted mail that are compared. */
  rows: 24,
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
      part.type === "own" && i < part.end && rows.length < copy.rows;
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
 * The position of the earlier message of the conversation that a quoted mail copies: the
 * one that begins with the most rows of the mail, in their order, and with its first four
 * at least. A greeting and a footer that the sender's other mails share do not make a copy.
 * A header that names another mailbox than the message's rules it out.
 */
export const copiedMessage = (
  lines: readonly string[],
  mail: SplitMail,
  thread: MailThread
) => {
  const { index } = thread;
  const rows = firstRows(lines, mail, thread.normalizeLine);
  const sender = mail.sender?.mailbox;
  let best: number | undefined;
  let most = Math.min(copy.opening, rows.length) - 1;

  if (rows.length === 0 || (rows.length === 1 && rows[0].length < copy.alone)) {
    return;
  }

  for (const [at, position] of index.occurrences.get(rows[0]) ?? []) {
    const theirs = index.mailboxes?.[at];
    const held = index.lines[at];
    let same = 0;

    while (same < rows.length && held[position + same] === rows[same]) {
      same += 1;
    }

    if (
      at < thread.at &&
      position <= copy.top &&
      !(sender && theirs && sender !== theirs) &&
      same > most
    ) {
      best = at;
      most = same;
    }
  }

  return best;
};

// A name by its words, in any order: "Lind, Ada" is "Ada Lind".
const nameKey = (name: string) => {
  const words = name.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) ?? [];

  return words.length > 1 ? words.toSorted().join(" ") : undefined;
};

/**
 * Who a name in a quoted header belongs to: the mailbox of the one participant that carries
 * it. Participants are the authors of the conversation and the quoted headers of the body
 * that give a name and a mailbox. A name that two mailboxes carry belongs to nobody, and so
 * does a single word.
 */
export const namedMailboxes = (
  mails: readonly SplitMail[],
  thread?: MailThread
) => {
  const found = new Map<string, string>();

  const add = (name: string | undefined, mailbox: string | undefined) => {
    const key = name && mailbox ? nameKey(name) : undefined;

    if (key !== undefined && mailbox) {
      found.set(key, (found.get(key) ?? mailbox) === mailbox ? mailbox : "");
    }
  };

  for (const [at] of thread?.index.authors.entries() ?? []) {
    add(
      threadAuthorName(thread && { ...thread, at }),
      thread?.index.mailboxes?.[at]
    );
  }

  for (const { sender } of mails) {
    add(sender?.name, sender?.mailbox);
  }

  return (name?: string) => {
    const key = name ? nameKey(name) : undefined;

    return (key !== undefined && found.get(key)) || undefined;
  };
};
