import { canonicalAddress } from "./contact-key.ts";
import { rowCache, maxCachedRows } from "./row-cache.ts";
import type { MailStructure } from "./structure.ts";
import { delimitedFooterKey } from "./thread-footer.ts";

interface ThreadIndex {
  /** Comparable lines of each correspondence message, in chronological order. */
  lines: readonly (readonly string[])[];
  authors: readonly string[];
  mailboxes?: readonly (string | undefined)[];
  /** First comparable line after the last visible quote, for same-author footer matching. */
  unquotedTailStarts?: readonly number[];
  lengths: ReadonlySet<number>;
  /** Where each line occurs: message and line position. */
  occurrences: ReadonlyMap<string, readonly (readonly [number, number])[]>;
  /** The indexed messages, to read what an earlier one showed. */
  messages?: readonly ThreadMessage[];
}

/** How reply history is returned. */
export interface MailHistoryOptions {
  /** Split each history section into the mails that it quotes and return them as `quoted` on
   * the section, each with its header fields and its own message, signature and history
   * sections (default `true`). A message section that forwards a mail holds that mail the
   * same way. The ranges of the sections themselves are the same either way. Pass `false`
   * for the output of 0.7.0, without `quoted`. */
  nested?: boolean;
  /** The deepest level of quoted mails that is split (default 8, at most 32). History below
   * it stays one `quote` section without `quoted`. */
  maxDepth?: number;
  /** Let quoted mails confirm signatures (default `true`): a block that the message and a
   * mail that it quotes from its sender end with is a `recurring` signature, and a quoted
   * mail is read with the mails before it. Pass `false` to read the message as 0.7.0 does
   * and every quoted mail on its own. */
  evidence?: boolean;
}

export interface MailParseContext {
  /** A single From mailbox. The mailbox in the thread is used when omitted. */
  from?: string;
  /** Read the layout of lines the other rules leave as message for a signature (default
   * `true`). Its sections carry `signatureEvidence` `"layout"`, or `"recurring"` when another
   * message of the sender ends with the same block, and stay visible, except for matching rows shown in
   * earlier signatures and exact illustrated company templates confirmed by the same mailbox.
   * Pass `false` to switch it off. */
  layout?: boolean;
  thread?: MailThread;
  /** Reply history is split into its quoted mails unless `nested` is `false`. */
  history?: MailHistoryOptions;
}

export interface ThreadMessage {
  /** Single author mailbox from the original From header. */
  from?: string;
  id: string;
  body: string;
  author: string;
  /** Replace message-local references with stable identities before line comparison. */
  normalizeLine?: (line: string) => string;
  /** Client markup evidence for `body`. What it hides was not shown to the reader. */
  structure?: MailStructure;
}

export interface MailThread {
  from?: string;
  /** First explicit occurrence of each exact footer from this mailbox. */
  confirmedFooters?: ReadonlyMap<string, number>;
  index: ThreadIndex;
  at: number;
  normalizeLine?: ThreadMessage["normalizeLine"];
}

const needsNormalization = /[>[\\*_`]|[^\S ]| {2}/u;

const splitLink =
  /\[[^\][\n]+\]\((?<target>[^()\s]+)\)(?:\s+\[[^\][\n]+\]\(\k<target>\))+/gu;

const linkLabel = /\[(?<label>[^\][\n]+)\]/gu;

const linkAddress = (target: string) =>
  target
    .replaceAll(/^<|>$/gu, "")
    .replace(/^(?:mailto:|[a-z][\w+.-]*:\/\/)/iu, "")
    .replace(/\/$/u, "")
    .toLowerCase();

const joinSplitLinks = (text: string) =>
  text.replaceAll(splitLink, (pieces, target: string) => {
    const label = [...pieces.matchAll(linkLabel)]
      .map((piece) => piece.groups?.label ?? "")
      .join("");

    return label.toLowerCase() === linkAddress(target)
      ? `[${label}](${target})`
      : pieces;
  });

const stripLine = (line: string) => {
  let text = line;

  if (text.includes(">")) {
    text = text.replace(/^ {0,3}(?:> ?)+/u, "");
  }

  if (text.includes("](")) {
    text = joinSplitLinks(text);
    text = text.replaceAll(
      /!?\[(?<label>[^\][\n]*)\]\([^()\n]*\)/gu,
      "$<label>"
    );
  }

  if (text.includes("\\")) {
    text = text.replaceAll(/\\(?<char>.)/gu, "$<char>");
  }

  if (/[*_`]/u.test(text)) {
    text = text.replaceAll(/[*_`]+/gu, "");
  }

  return text.replaceAll(/\s+/gu, " ").trim();
};

/** One line without quote markers, Markdown escapes, emphasis or link targets. */
export const plainLine = (line: string) => {
  if (!needsNormalization.test(line)) {
    return line.trim();
  }

  const cache = rowCache()?.plain;
  const cached = cache?.get(line);

  if (cached !== undefined) {
    return cached;
  }

  const normalized = stripLine(line);

  if (cache && cache.size < maxCachedRows && line.length <= 2048) {
    cache.set(line, normalized);
  }

  return normalized;
};

const labelledMailbox = /^e-?mail\s*:\s*(?<address>[^\s<>@]+@[^\s<>@]+)$/iu;

export const comparable = (
  line: string,
  normalizeLine?: ThreadMessage["normalizeLine"]
) => {
  const key = plainLine(
    normalizeLine ? normalizeLine(line) : line
  ).toLowerCase();

  return key.includes("@") ? key.replace(labelledMailbox, "$<address>") : key;
};

const identified = "\u0000";

const markImages = (row: string, mark: string) =>
  row
    .split(identified)
    .map((part, at) => {
      if (at % 2 === 0) {
        return part;
      }

      return part.startsWith("image:")
        ? mark
        : `${identified}${part}${identified}`;
    })
    .join("");

/**
 * A comparable row with each image that `normalizeLine` gave an identity, as
 * `\u0000image:<id>\u0000`, reduced to one mark, since the same picture can carry another
 * identity in a later copy of the mail.
 */
export const withoutImageIds = (row: string) =>
  row.includes(`${identified}image:`)
    ? markImages(row, "\u0000image\u0000")
    : row;

/** Whether a comparable row holds nothing but images that `normalizeLine` gave an identity. */
export const holdsOnlyImages = (row: string) =>
  row.includes(`${identified}image:`) &&
  !/[\p{L}\p{N}]/u.test(markImages(row, ""));

const copyMessage = ({
  author,
  body,
  from,
  id,
  normalizeLine,
  structure,
}: ThreadMessage) => ({
  author,
  body,
  from,
  id,
  normalizeLine,
  structure: structure && {
    ...structure,
    ranges: Array.isArray(structure.ranges)
      ? structure.ranges.map((range) => ({ ...range }))
      : [],
  },
});

/** Index correspondence in chronological order. Each identifier must be unique. */
export const createMailThreads = (correspondence: readonly ThreadMessage[]) => {
  const messages = correspondence.map(copyMessage);

  const unquotedTailStarts: number[] = [];

  const footers = new Map<string, Map<string, number>>();

  const senders = messages.map(({ from }) => from && canonicalAddress(from));

  const normalized =
    messages.length > 1 ? new Map<string, string>() : undefined;

  const lines = messages.map(({ body, normalizeLine }, at) => {
    const rows: string[] = [];
    let tailStart = 0;

    const source = body.includes("\r")
      ? body.split(/\r\n|[\r\n]/u)
      : body.split("\n");

    const sender = senders[at];

    if (sender && body.includes("-- ")) {
      const key = delimitedFooterKey(source, normalizeLine);

      if (key) {
        const signatures = footers.get(sender) ?? new Map<string, number>();

        if (!signatures.has(key)) {
          signatures.set(key, at);
          footers.set(sender, signatures);
        }
      }
    }

    for (const raw of source) {
      const key = normalizeLine ? normalizeLine(raw) : raw;
      let row = normalized?.get(key);

      if (row === undefined) {
        row = comparable(key);
        normalized?.set(key, row);
      }

      if (row) {
        rows.push(row);
      }

      if (raw.trimStart().startsWith(">")) {
        tailStart = rows.length;
      }
    }

    unquotedTailStarts.push(tailStart);

    return rows;
  });

  const lengths = new Set<number>();
  const occurrences = new Map<string, [number, number][]>();

  for (const [i, text] of lines.entries()) {
    for (const [position, line] of text.entries()) {
      const found = occurrences.get(line);

      if (found) {
        found.push([i, position]);
      } else {
        lengths.add(line.length);
        occurrences.set(line, [[i, position]]);
      }
    }
  }

  const index: ThreadIndex = {
    authors: messages.map((message) => message.author),
    lengths,
    lines,
    mailboxes: senders,
    messages,
    occurrences,
    unquotedTailStarts,
  };

  const threads = new Map<string, MailThread>();

  for (const [at, message] of messages.entries()) {
    if (threads.has(message.id)) {
      throw new RangeError("Thread message identifiers must be unique");
    }

    const sender = senders[at];

    const thread: MailThread = {
      at,
      index,
      normalizeLine: message.normalizeLine,
    };

    if (sender) {
      thread.from = sender;
      thread.confirmedFooters = footers.get(sender);
    }

    threads.set(message.id, thread);
  }

  return threads;
};

export const seenBefore = (thread: MailThread, line: string) =>
  (thread.index.occurrences.get(line)?.[0]?.[0] ?? Infinity) < thread.at;

export const extendsEarlierLine = (thread: MailThread, line: string) => {
  for (
    let end = line.indexOf(" ", 12);
    end !== -1;
    end = line.indexOf(" ", end + 1)
  ) {
    let length = end;

    while (length > 0 && /[\s,;:]/u.test(line[length - 1])) {
      length -= 1;
    }

    if (
      thread.index.lengths.has(length) &&
      seenBefore(thread, line.slice(0, length))
    ) {
      return true;
    }
  }

  return false;
};

const messageTexts = new WeakMap<ThreadIndex, readonly string[]>();

/**
 * Whether an earlier message holds `text`, a comparable text with single spaces, anywhere in
 * its own comparable lines joined by spaces, so that the wrapping of either side does not
 * matter. The joined texts are built once per thread and searched from the newest message.
 */
export const heldEarlier = (thread: MailThread, text: string) => {
  let texts = messageTexts.get(thread.index);

  if (!texts) {
    texts = thread.index.lines.map((rows) => rows.join(" "));
    messageTexts.set(thread.index, texts);
  }

  for (let m = thread.at - 1; m >= 0; m -= 1) {
    if (texts[m].includes(text)) {
      return true;
    }
  }

  return false;
};
