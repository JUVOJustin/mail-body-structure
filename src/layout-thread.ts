import { canonicalAddress } from "./contact-key.ts";
import { fullName, ownerOf } from "./sender-words.ts";
import type { Owner } from "./sender-words.ts";
import { signatureCore } from "./signature-core.ts";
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
export const senderWroteFirst = (
  thread: MailThread,
  pasted?: ReadonlySet<number>
) => {
  const { authors, mailboxes } = thread.index;

  return (line: string) => {
    const key = rowKey(line, thread.normalizeLine);
    const first = key && messagesByRow(thread.index).get(key)?.[0];

    if (
      first === undefined ||
      first === "" ||
      first >= thread.at ||
      pasted?.has(first)
    ) {
      return false;
    }

    return thread.from
      ? mailboxes?.[first] === thread.from
      : authors[first] === authors[thread.at];
  };
};

const openingIndexes = new WeakMap<ThreadIndex, Map<string, number[]>>();

// The messages that open with each row, oldest first. Built once per conversation.
const messagesByOpening = (index: ThreadIndex) => {
  let openings = openingIndexes.get(index);

  if (!openings) {
    openings = new Map();

    for (const [at, message] of (index.messages ?? []).entries()) {
      const first = /^.*\S.*$/mu.exec(message.body)?.[0];
      const key = first && rowKey(first, message.normalizeLine);

      if (key) {
        openings.set(key, [...(openings.get(key) ?? []), at]);
      }
    }

    openingIndexes.set(index, openings);
  }

  return openings;
};

/**
 * The earlier messages that these authored lines hold from their first row on, below the
 * first line: mails that the author pasted in without a marker. Their rows repeat as text
 * that somebody typed, not as a template.
 */
export const pastedMessages = (
  thread: MailThread,
  lines: readonly string[]
) => {
  const openings = messagesByOpening(thread.index);
  const pasted = new Set<number>();

  for (const line of lines.filter((row) => row.trim()).slice(1)) {
    const key = rowKey(line, thread.normalizeLine);

    for (const at of (key && openings.get(key)) || []) {
      if (at < thread.at) {
        pasted.add(at);
      }
    }
  }

  return pasted;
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

  let sender: Owner | undefined;

  const owner = () => {
    // oxlint-disable-next-line no-use-before-define -- reads the thread's author label
    sender ??= ownerOf(thread.from, threadAuthorName(thread));

    return sender;
  };

  return (start, end) => {
    const keys = new Map<number, string | undefined>();
    const repeated: number[] = [];
    const cards = new Set<CardKeys>();
    const above = lines.slice(0, start).findLast((line) => line.trim());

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
    const signOffs = new Set([...cards].map((card) => card.above));

    const opens = (line: string) => {
      const key = rowKey(line, thread.normalizeLine);

      return signsOff(line) || (key !== undefined && signOffs.has(key));
    };

    const block = new Set(keys.values());

    // A row that stands in the block more often than an earlier signature held it was typed
    // once more: a name or a number above or below the signature is not the copy in it, and
    // nothing tells the two apart, so neither counts as shown.
    const held = (key: string | undefined) =>
      Math.max(
        0,
        ...[...cards].map(
          ({ rows }) => rows.filter((row) => row === key).length
        )
      );

    const times = new Map<string | undefined, number>();

    for (const i of repeated) {
      times.set(keys.get(i), (times.get(keys.get(i)) ?? 0) + 1);
    }

    // Only the core of the block is certainly the card: what stands above the sender's name
    // or below the last contact can be typed, however often it repeats.
    const rows = [...keys.keys()];

    const core = signatureCore(
      rows.map((i) => ({
        gap: i > start && !lines[i - 1].trim(),
        text: lines[i],
      })),
      owner(),
      {
        text: above,
        tight: start > 0 && Boolean(lines[start - 1].trim()),
      }
    );

    const certain = new Set(core ? rows.slice(core[0], core[1]) : []);

    const shown = repeated.filter(
      (i) =>
        certain.has(i) && (times.get(keys.get(i)) ?? 0) <= held(keys.get(i))
    );

    // A closing alone does not confirm the changed name that signs it.
    if (
      rows.length === 2 &&
      shown.length === 1 &&
      shown[0] === rows[0] &&
      signsOff(lines[rows[0]]) &&
      fullName(lines[rows[1]], owner())
    ) {
      return new Set<number>();
    }

    if (
      (above !== undefined && opens(above)) ||
      [...cards].some((card) => repeatsCard(block, card))
    ) {
      return new Set(shown);
    }

    const signOff = [...keys.keys()].find((i) => opens(lines[i])) ?? end;

    return new Set(shown.filter((i) => i >= signOff));
  };
};

/** The sender's display name from the thread's author label, without direction markers. */
export const threadAuthorName = (thread?: MailThread) =>
  thread?.index.authors[thread.at]
    ?.split(/[\p{Cc}<>]/u)
    .filter((part) => part.trim() && !/^(?:incoming|outgoing)$/u.test(part))
    .join(" ");
