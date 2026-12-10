import { canonicalAddress } from "./contact-key.ts";
import { isSignOff } from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";
import type { MailParseContext, MailThread, ThreadMessage } from "./thread.ts";

const link = /(?<!!)\[(?<label>[^\][\n]*)\]\(<?(?<href>[^()<>\s]*)>?\)/gu;

const image = /!\[[^\][\n]*\]\(<?(?<target>[^()<>\s]*)>?(?:\s[^()\n]*)?\)/gu;

// A target that names the same picture in every message.
const lastingImage = /^(?:https?:\/\/|data:|\/)/iu;

// The scheme that a bare address stands for when a reader follows it.
const impliedScheme = (label: string) => {
  if (label.includes("@")) {
    return "mailto:";
  }

  return /^\+?[\d\s()./-]+$/u.test(label) ? "tel:" : "http://";
};

// Only the root of a site has the same address with and without its slash.
const withoutRootSlash = (address: string) =>
  address.replace(/^(?<root>(?:https?:\/\/)?[^/?#]+)\/$/iu, "$<root>");

const showsItsTarget = (label: string, href: string) => {
  const shown = withoutRootSlash(label);
  const target = withoutRootSlash(href);

  return shown === target || impliedScheme(shown) + shown === target;
};

// Text in brackets that is no link is a note or an image that only its own message resolves:
// "Docs [1]", "[Docs][1]", "[image: image.png]", "[cid:image001.png]", "<image001.png>".
const localReference =
  /\[[^\][]*\]|<(?![^<>]*(?:@|:\/\/|tel:))[^<>]+>|\bcid:/iu;

const resolvesOnlyInMessage = (row: string) => {
  let local = false;

  const rest = row.replaceAll(image, (_, target: string) => {
    local ||= !lastingImage.test(target);

    return "";
  });

  return local || localReference.test(rest.replaceAll(link, "$<label>"));
};

/**
 * What makes two rows the same to a reader: the text with its case, link targets and images.
 * Only a link that shows its own target reads like the bare address. `undefined` when a row
 * cannot be compared: it is blank, or it holds protected content, or a reference or an image
 * that only its own message resolves.
 */
export const rowKey = (
  line: string,
  normalizeLine?: ThreadMessage["normalizeLine"]
) => {
  if (line.includes("\u0000")) {
    return;
  }

  const row = (normalizeLine ? normalizeLine(line) : line)
    .replaceAll(/\s+/gu, " ")
    .trim();

  // Most rows hold no link, image or reference.
  if (row && !/[[<]|cid:/iu.test(row)) {
    return row;
  }

  return row && !resolvesOnlyInMessage(row)
    ? row.replaceAll(link, (match: string, label: string, href: string) =>
        showsItsTarget(label, href) ? label : match
      )
    : undefined;
};

type ThreadIndex = MailThread["index"];

const rowIndexes = new WeakMap<ThreadIndex, Map<string, number[]>>();

// The messages that hold each row, oldest first. Built once per conversation, and only when
// the layout pass finds a block to compare.
const messagesByRow = (index: ThreadIndex) => {
  let rows = rowIndexes.get(index);

  if (!rows) {
    rows = new Map();

    for (const [at, message] of (index.messages ?? []).entries()) {
      for (const line of message.body.split(/\r\n|[\r\n]/u)) {
        const key = rowKey(line, message.normalizeLine);
        const found = key === undefined ? undefined : rows.get(key);

        if (found && found.at(-1) !== at) {
          found.push(at);
        } else if (key !== undefined && !found) {
          rows.set(key, [at]);
        }
      }
    }

    rowIndexes.set(index, rows);
  }

  return rows;
};

/**
 * Whether the sender's mailbox wrote a row first, in an earlier message. The first message that
 * contains a row wrote it; later copies are quotations, so a reply that quotes the sender's card
 * does not make that card someone else's.
 */
export const senderWroteFirst = (thread: MailThread) => {
  const { authors, mailboxes } = thread.index;

  return (line: string) => {
    const key = rowKey(line, thread.normalizeLine);
    const first = key && messagesByRow(thread.index).get(key)?.[0];

    if (first === undefined || first === "" || first >= thread.at) {
      return false;
    }

    return thread.from
      ? mailboxes?.[first] === thread.from
      : authors[first] === authors[thread.at];
  };
};

/** A signature that stayed visible in an earlier message. */
export interface ShownCard {
  /** The line directly above it, when there is one. */
  above?: string;
  rows: readonly string[];
}

/** The signatures that stayed visible in the message that a thread points at. */
export type VisibleCards = (thread: MailThread) => readonly ShownCard[];

interface CardKeys {
  above?: string;
  /** The rows from the top. A row that cannot be compared is `undefined`. */
  rows: readonly (string | undefined)[];
  known: ReadonlySet<string | undefined>;
}

const cardKeys = new WeakMap<ThreadIndex, Map<number, CardKeys[]>>();

const cardsOf = (thread: MailThread, visibleCards: VisibleCards) => {
  const messages = cardKeys.get(thread.index) ?? new Map<number, CardKeys[]>();

  let cards = messages.get(thread.at);

  if (!cards) {
    const key = (line: string) => rowKey(line, thread.normalizeLine);

    cards = visibleCards(thread).map(({ above, rows }) => {
      const keys = rows.filter((row) => row.trim()).map(key);

      return {
        above: above === undefined ? undefined : key(above),
        known: new Set(keys),
        rows: keys,
      };
    });

    messages.set(thread.at, cards);
    cardKeys.set(thread.index, messages);
  }

  return cards;
};

// The latest copies decide; older ones are quoted along in them.
const copies = 4;

// How much of an earlier signature a block has to hold to be that signature again. The rest
// leaves room for a row that changed.
const sameCard = 0.75;

const signsOff = (row = "") => isSignOff(plainLine(row));

// Whether a block without a sign-off is an earlier signature again: it has the same first row
// and the rest of that signature. Other known rows directly below text are an answer, such as
// the address to ship to.
const repeatsCard = (
  block: ReadonlySet<string | undefined>,
  card: CardKeys
) => {
  const [first] = block;
  const rows = signsOff(card.rows[0]) ? card.rows.slice(1) : card.rows;

  return (
    first !== undefined &&
    first === rows[0] &&
    rows.filter((row) => block.has(row)).length >= rows.length * sameCard
  );
};

/** The lines of a block that repeat an earlier signature, see `shownInCard`. */
export type RepeatedRows = (start: number, end: number) => ReadonlySet<number>;

/**
 * The rows of a block that the reader was already shown in a signature: an earlier message from
 * the same mailbox holds the same row in a signature that stayed visible there. They count from
 * a sign-off on, or when the block repeats an earlier signature from its top.
 */
export const shownInCard = (
  lines: readonly string[],
  { from, thread }: MailParseContext,
  visibleCards: VisibleCards
): RepeatedRows | undefined => {
  if (
    !thread?.from ||
    (from !== undefined && canonicalAddress(from) !== thread.from)
  ) {
    return;
  }

  const { index } = thread;

  const earlierCards = (key: string) =>
    (messagesByRow(index).get(key) ?? [])
      .filter((at) => at < thread.at && index.mailboxes?.[at] === thread.from)
      .slice(-copies)
      .flatMap((at) =>
        cardsOf(
          {
            ...thread,
            at,
            normalizeLine: index.messages?.[at].normalizeLine,
          },
          visibleCards
        )
      )
      .filter(({ known }) => known.has(key));

  return (start, end) => {
    const keys = new Map<number, string | undefined>();
    const repeated: number[] = [];
    const cards = new Set<CardKeys>();

    for (let i = start; i < end; i += 1) {
      if (lines[i].trim()) {
        const key = rowKey(lines[i], thread.normalizeLine);
        const earlier = key === undefined ? [] : earlierCards(key);

        keys.set(i, key);

        for (const card of earlier) {
          cards.add(card);
        }

        if (earlier.length) {
          repeated.push(i);
        }
      }
    }

    // Any line counts as a sign-off that an earlier copy of the signature followed.
    const signOffs = new Set([...cards].map(({ above }) => above));

    const opens = (line: string) => {
      const key = rowKey(line, thread.normalizeLine);

      return signsOff(line) || (key !== undefined && signOffs.has(key));
    };

    const above = lines.slice(0, start).findLast((line) => line.trim());
    const block = new Set(keys.values());

    if (
      (above !== undefined && opens(above)) ||
      [...cards].some((card) => repeatsCard(block, card))
    ) {
      return new Set(repeated);
    }

    const signOff = [...keys.keys()].find((i) => opens(lines[i])) ?? end;

    return new Set(repeated.filter((i) => i >= signOff));
  };
};

/** The sender's display name from the thread's author label, without direction markers. */
export const threadAuthorName = (thread?: MailThread) =>
  thread?.index.authors[thread.at]
    ?.split(/[\p{Cc}<>]/u)
    .filter((part) => part.trim() && !/^(?:incoming|outgoing)$/u.test(part))
    .join(" ");
