import { canonicalAddress } from "./contact-key.ts";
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

/** The signature rows that stayed visible in the message that a thread points at. */
export type VisibleCard = (thread: MailThread) => readonly string[];

const visibleCards = new WeakMap<ThreadIndex, Map<number, Set<string>>>();

const visibleCardKeys = (thread: MailThread, visibleCard: VisibleCard) => {
  const cards =
    visibleCards.get(thread.index) ?? new Map<number, Set<string>>();

  let keys = cards.get(thread.at);

  if (!keys) {
    keys = new Set();

    for (const line of visibleCard(thread)) {
      const key = rowKey(line, thread.normalizeLine);

      if (key !== undefined) {
        keys.add(key);
      }
    }

    cards.set(thread.at, keys);
    visibleCards.set(thread.index, cards);
  }

  return keys;
};

// The latest copies decide; older ones are quoted along in them.
const copies = 4;

/**
 * Whether the reader was already shown a row in a signature: an earlier message from the same
 * mailbox holds the same row in a signature that stayed visible there.
 */
export const shownInCard = (
  rows: readonly string[],
  { from, thread }: MailParseContext,
  visibleCard: VisibleCard
) => {
  if (
    !thread?.from ||
    (from !== undefined && canonicalAddress(from) !== thread.from)
  ) {
    return;
  }

  const { index } = thread;

  return (line: number) => {
    const key = rowKey(rows[line], thread.normalizeLine);

    const earlier = key
      ? (messagesByRow(index).get(key) ?? []).filter(
          (at) => at < thread.at && index.mailboxes?.[at] === thread.from
        )
      : [];

    return earlier.slice(-copies).some((at) =>
      visibleCardKeys(
        {
          ...thread,
          at,
          normalizeLine: index.messages?.[at].normalizeLine,
        },
        visibleCard
      ).has(key ?? "")
    );
  };
};

/** The sender's display name from the thread's author label, without direction markers. */
export const threadAuthorName = (thread?: MailThread) =>
  thread?.index.authors[thread.at]
    ?.split(/[\p{Cc}<>]/u)
    .filter((part) => part.trim() && !/^(?:incoming|outgoing)$/u.test(part))
    .join(" ");
