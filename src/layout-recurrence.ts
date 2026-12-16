import { canonicalAddress } from "./contact-key.ts";
import { pastedMessage, quoted, signatureDelimiter } from "./conventions.ts";
import { lineFeatures } from "./layout-features.ts";
import { threadAuthorName } from "./layout-thread.ts";
import type { RepeatedRows } from "./layout-thread.ts";
import { channelRow, contentLink, identifierLike } from "./layout.ts";
import type { LayoutMark } from "./layout.ts";
import { onDomain } from "./mail-domain.ts";
import { isMeetingLink } from "./meeting.ts";
import { introducedRegister, registerEvidence } from "./register-footer.ts";
import { registerRow } from "./register-row.ts";
import {
  fillers,
  foreignMailbox,
  fullName,
  lettersOf,
  ownerOf,
  sharedMailbox,
} from "./sender-words.ts";
import type { Owner } from "./sender-words.ts";
import { fixture } from "./signature-core.ts";
import {
  cardObjection,
  isFooterParagraph,
  rowObjection,
} from "./signature-evidence.ts";
import {
  isNamedClosing,
  isSignOff,
  startsWithThanks,
} from "./signature-lexicon.ts";
import { comparable, plainLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

type LineKind = "message" | "quote" | "signature";

/** The comparable rows of one authored part, top to bottom. */
export type Tail = readonly string[];

/** The authored parts of the message that a thread points at: above and below its history. */
export type MessageTails = (thread: MailThread) => readonly {
  keys: Tail;
  source: readonly string[];
}[];

export interface RecurrenceInput {
  lines: readonly string[];
  kind: (line: number) => LineKind;
  /** Whether the earlier passes left a line as authored text that a pass may still read. */
  open: (line: number) => boolean;
  /** Whether the layout pass marked a line as a signature that stays visible. */
  revisable: (line: number) => boolean;
  from?: string;
  thread?: MailThread;
  shownBefore?: RepeatedRows;
  tails: MessageTails;
  /** The authored parts of the mails that this message quotes from its own sender. They
   * confirm a block like another message does, also without a thread. */
  quoted?: () => readonly Tail[];
}

const memo = <T>(read: (row: string) => T) => {
  const seen = new Map<string, T>();

  return {
    clear: () => seen.clear(),
    of: (row: string) => {
      if (!seen.has(row)) {
        seen.set(row, read(row));
      }

      // SAFETY: the row was just read when it was missing.
      return seen.get(row) as T;
    },
  };
};

const featuresOf = memo((row) => lineFeatures(row, 0));
const objectionOf = memo((row) => rowObjection(row));
const signOffs = memo((row) => isSignOff(plainLine(row)));

const features = featuresOf.of;
const signsOff = signOffs.of;

const limits = {
  block: 2,

  footer: 120,

  kinds: 2,

  minimumTemplate: 9,

  peers: 8,

  sentences: 3,

  template: 24,
} as const;

const imageKey = "";
const markdownImage = /!\[[^\][\n]*\]\([^()\n]*\)/gu;
const imagesOnly = (key: string) => /^[\s]+$/u.test(key);

const withoutImageIdentity = (row: string) => {
  let text = row;

  if (text.includes("\u0000")) {
    text = text
      .split("\u0000")
      .map((part, i) => {
        if (i % 2 === 0) {
          return part;
        }

        return part.startsWith("image:") ? imageKey : `\u0000${part}\u0000`;
      })
      .join("");
  }

  if (text.includes("![")) {
    text = text.replaceAll(markdownImage, imageKey);
  }

  return text.includes(imageKey)
    ? text.replaceAll(
        /\[\]\(<?(?<href>https?:\/\/[^()<>\s]+)>?\)/giu,
        " $<href>"
      )
    : text;
};

export const tailKey = (
  line: string,
  normalizeLine?: (line: string) => string
) =>
  line.trim()
    ? comparable(
        withoutImageIdentity(normalizeLine ? normalizeLine(line) : line)
      )
    : "";

interface Row {
  line: number;
  key: string;
}

const partsOf = (
  lines: readonly string[],
  kind: (line: number) => LineKind,
  normalizeLine?: (line: string) => string
) => {
  let first = -1;
  let last = -1;

  for (let i = 0; i < lines.length; i += 1) {
    if (kind(i) === "quote") {
      first = first === -1 ? i : first;
      last = i;
    }
  }

  const ranges: [number, number][] =
    first === -1
      ? [[0, lines.length]]
      : [
          [0, first],
          [last + 1, lines.length],
        ];

  return ranges.map(([start, end]) => {
    const rows: Row[] = [];

    for (let i = start; i < end; i += 1) {
      if (!lines[i].trim()) {
        continue;
      }

      if (kind(i) === "message" && pastedMessage(lines, i)) {
        break;
      }

      rows.push({ key: tailKey(lines[i], normalizeLine), line: i });
    }

    return rows;
  });
};

/** The authored parts of a parsed message, for `MessageTails`. */
export const tailsOfSections = (
  sections: readonly { type: LineKind; value: string }[],
  normalizeLine?: (line: string) => string
) => {
  const lines: string[] = [];
  const kinds: LineKind[] = [];

  for (const { type, value } of sections) {
    const rows = value.split(/\r\n|[\r\n]/u);

    if (rows.at(-1) === "" && rows.length > 1) {
      rows.pop();
    }

    for (const row of rows) {
      lines.push(row);
      kinds.push(type);
    }
  }

  return partsOf(lines, (i) => kinds[i], normalizeLine).map((rows) => ({
    keys: rows.map(({ key }) => key),
    source:
      rows.length >= limits.minimumTemplate &&
      lines[rows.at(-1)?.line ?? 0].includes("](")
        ? rows.slice(-limits.template).map(({ line }) => lines[line])
        : [],
  }));
};

type ThreadIndex = MailThread["index"];

const tailCache = new WeakMap<
  ThreadIndex,
  Map<number, ReturnType<MessageTails>>
>();

const cachedTails = (thread: MailThread, at: number, tails: MessageTails) => {
  const cache =
    tailCache.get(thread.index) ?? new Map<number, ReturnType<MessageTails>>();

  let found = cache.get(at);

  if (!found) {
    const { index } = thread;

    const peer: MailThread = {
      at,
      index,
      normalizeLine: index.messages?.[at].normalizeLine,
    };

    const mailbox = index.mailboxes?.[at];

    if (mailbox) {
      peer.from = mailbox;
    }

    found = tails(peer);
    cache.set(at, found);
    tailCache.set(thread.index, cache);
  }

  return found;
};

const sameSender = (thread: MailThread, from?: string) => {
  const { authors, mailboxes } = thread.index;
  const mine = from ? canonicalAddress(from) : thread.from;
  const found: number[] = [];

  const same = (at: number) => {
    const theirs = mailboxes?.[at];

    return mine && theirs
      ? mine === theirs
      : Boolean(authors[at]) && authors[at] === authors[thread.at];
  };

  for (
    let distance = 1;
    found.length < limits.peers && distance < authors.length;
    distance += 1
  ) {
    for (const at of [thread.at - distance, thread.at + distance]) {
      if (at >= 0 && at < authors.length && same(at)) {
        found.push(at);
      }
    }
  }

  return found.slice(0, limits.peers);
};

const openingCache = new WeakMap<ThreadIndex, Map<string, number>>();

const openingCounts = (thread: MailThread, tails: MessageTails) => {
  let counts = openingCache.get(thread.index);

  if (!counts) {
    counts = new Map();

    for (let at = 0; at < thread.index.authors.length; at += 1) {
      const first = cachedTails(thread, at, tails)[0]?.keys[0];

      if (first && !imagesOnly(first)) {
        counts.set(first, (counts.get(first) ?? 0) + 1);
      }
    }

    openingCache.set(thread.index, counts);
  }

  return counts;
};

const openingRows = (thread: MailThread, tails: MessageTails) => {
  const counts = openingCounts(thread, tails);
  const own = cachedTails(thread, thread.at, tails)[0]?.keys[0];

  return (key: string) => (counts.get(key) ?? 0) > (key === own ? 1 : 0);
};

const bounded = (
  lines: readonly string[],
  rows: readonly Row[],
  isOpening: (key: string) => boolean
) => {
  let from = 0;

  for (const [i, { key, line }] of rows.entries()) {
    if (
      quoted.test(lines[line]) ||
      lines[line].includes("\u0000") ||
      isMeetingLink(lines[line]) ||
      (i > 0 && isOpening(key))
    ) {
      from = i + 1;
    }
  }

  return rows.slice(from);
};

const typed = (line: string) => {
  const f = features(line);

  return (
    !signsOff(line) &&
    (objectionOf.of(line) !== undefined ||
      startsWithThanks.test(plainLine(line)) ||
      f.endsSentence ||
      f.exclamation ||
      f.question ||
      f.endsComma ||
      f.endsColon ||
      f.prose >= 0.5)
  );
};

const sharedRows = (
  input: RecurrenceInput,
  rows: readonly Row[],
  thread: MailThread | undefined,
  others: readonly number[]
) => {
  let best = 0;

  const peers = [
    ...(thread
      ? others.map(
          (at) => () =>
            cachedTails(thread, at, input.tails).map(({ keys }) => keys)
        )
      : []),
    () => input.quoted?.() ?? [],
  ];

  for (const tails of peers) {
    for (const tail of tails()) {
      let k = 0;

      while (
        k < rows.length &&
        k < tail.length &&
        rows[rows.length - 1 - k].key === tail[tail.length - 1 - k]
      ) {
        k += 1;
      }

      if (k === rows.length) {
        continue;
      }

      if (
        k === tail.length &&
        k >= limits.block &&
        typed(input.lines[rows[rows.length - k].line])
      ) {
        return 0;
      }

      best = Math.max(best, k);
    }
  }

  return best >= limits.block ? best : 0;
};

/**
 * The kinds of signature elements that rows hold: a sign-off, a mailbox, a phone number, a
 * link, a postal row, a register or legal row and a logo. A row that the card rules object
 * to holds none.
 */
export const elementKinds = (rows: readonly string[]) => {
  const kinds = new Set<string>();

  for (const row of rows) {
    const f = features(row);

    const found: [string, boolean][] = objectionOf.of(row)
      ? []
      : [
          ["sign-off", signsOff(row)],
          ["mailbox", f.mailboxes.length > 0],
          ["phone", f.phones > 0],
          ["link", f.hosts.length > 0],
          ["postal", f.postal || f.street],
          [
            "register",
            !f.image && (registerRow.test(f.text) || isFooterParagraph([row])),
          ],
          ["logo", f.image && !f.largeImage],
        ];

    for (const [kind, holds] of found) {
      if (holds) {
        kinds.add(kind);
      }
    }
  }

  return kinds;
};

const labelledLink = /^\[[^\][\n]*\]\(<?(?<href>https?:\/\/[^\s()<>]+)>?\)$/iu;

const leadsElsewhere = (line: string, site = "") =>
  contentLink(labelledLink.exec(line.trim())?.groups?.href ?? line, site);

const beforeSentences = (lines: readonly string[], rows: readonly Row[]) => {
  const sentences = rows.flatMap(({ line }, i) => {
    const f = features(lines[line]);

    return (f.endsSentence || f.exclamation) &&
      f.chars < limits.footer &&
      !isFooterParagraph([lines[line]])
      ? [i]
      : [];
  });

  return rows.slice(
    0,
    sentences.length > limits.sentences ? sentences[0] : rows.length
  );
};

const beforeTyped = (
  lines: readonly string[],
  rows: readonly Row[],
  site?: string
) => {
  const last = rows.findLastIndex(
    ({ line }) => channelRow(lines[line]) && !objectionOf.of(lines[line])
  );

  const kept = beforeSentences(lines, rows);

  for (const [i, { line }] of kept.entries()) {
    const objection = objectionOf.of(lines[line]);

    if (objection || leadsElsewhere(lines[line], site)) {
      const referred = objection === "label" && identifierLike(lines[line]);

      return i > last && !referred ? kept.slice(0, i) : [];
    }
  }

  return kept;
};

const urlAlone =
  /^<?(?:https?:\/\/)?(?<host>[^\s/<>()]+\.[^\s/<>()]+)(?<path>\/\S*)?>?$/iu;

const initial = /(?<!\p{L})(?:\p{L}\.)+(?!\p{L})/gu;

const identityRow = (row: string, owner: Owner) => {
  const f = features(row);
  const text = plainLine(row).trim();

  if (f.mailboxes.length || f.hosts.length) {
    const link = labelledLink.exec(row.trim());
    const page = urlAlone.exec(link?.groups?.href ?? "")?.groups;

    return Boolean(
      link &&
      (f.image || !text) &&
      !f.mailboxes.length &&
      owner.site &&
      page &&
      (page.path ?? "/") === "/" &&
      onDomain(page.host, owner.site)
    );
  }

  const bare = text.replaceAll(/&\w+;/gu, " ").replaceAll(initial, " ");
  const words = lettersOf(bare);

  const lowercase = (bare.match(/\p{L}+/gu) ?? []).some(
    (word) => /^\p{Ll}/u.test(word) && !fillers.test(word)
  );

  const signs = (word: string) =>
    word.length <= owner.person.size &&
    [...word].every((letter) => owner.initials.has(letter));

  return (
    !(lowercase || /\p{N}/u.test(text)) &&
    new Set(words.filter((word) => owner.person.has(word))).size > 1 &&
    words.every(
      (word) =>
        owner.person.has(word) ||
        owner.organization.has(word) ||
        fillers.test(word) ||
        signs(word)
    )
  );
};

const deepLink = (row: string) => {
  const text = plainLine(row).trim();
  const href = labelledLink.exec(row.trim())?.groups?.href ?? text;
  const path = urlAlone.exec(href)?.groups?.path ?? "";

  return path.length > 1;
};

const opens = ({ key, line }: Row, lines: readonly string[], owner: Owner) => {
  const row = lines[line];

  if (key.includes(imageKey) || typed(row) || foreignMailbox(row, owner)) {
    return false;
  }

  const kinds = elementKinds([row]);
  const f = features(row);

  if (f.street && !f.postal) {
    kinds.delete("postal");
  }

  return identityRow(row, owner) || (kinds.size > 0 && !deepLink(row));
};

const blockStart = (
  lines: readonly string[],
  rows: readonly Row[],
  owner: Owner
) => {
  let signOff = rows.findIndex(({ line }) => signsOff(lines[line]));

  if (signOff !== -1) {
    while (
      signOff + 1 < rows.length &&
      signsOff(lines[rows[signOff + 1].line])
    ) {
      signOff += 1;
    }

    return signOff;
  }

  const named = rows.findIndex(
    ({ line }) => !typed(lines[line]) && fullName(lines[line], owner)
  );

  const start =
    named === -1 ? rows.findIndex((row) => opens(row, lines, owner)) : named;

  return start === -1 ? rows.length : start;
};

const beforeTrailing = (
  lines: readonly string[],
  rows: readonly Row[],
  owner: Owner,
  continues: boolean
) => {
  const held = ({ key, line }: Row) =>
    imagesOnly(key) ||
    fullName(lines[line], owner) ||
    elementKinds([lines[line]]).size > 0;

  const contact = ({ key, line }: Row) =>
    imagesOnly(key) ||
    (!signsOff(lines[line]) && elementKinds([lines[line]]).size > 0);

  const elements = continues || rows.some(contact);

  const untyped = ({ line }: Row) =>
    !typed(lines[line]) || isFooterParagraph([lines[line]]);

  let end = 0;

  for (const [at, row] of rows.entries()) {
    const closes = elements
      ? held(row) || (at === end && fixture(lines[row.line]))
      : untyped(row);

    if (closes) {
      end = at + 1;
    }
  }

  return rows.slice(0, end);
};

interface Block {
  all: readonly Row[];

  added: readonly Row[];
}

const tied = (text: readonly string[], owner: Owner) => {
  const mailboxes = text.flatMap((row) => features(row).mailboxes);
  const hosts = text.flatMap((row) => features(row).hosts);
  const own = mailboxes.includes(owner.mailbox ?? "");

  const site =
    Boolean(owner.site) &&
    (hosts.some((host) => onDomain(host, owner.site ?? "")) ||
      mailboxes.some((mailbox) => sharedMailbox(mailbox, owner)));

  const another = text.some((row) => foreignMailbox(row, owner)) && !own;

  if (another || (hosts.length > 0 && !(own || site))) {
    return text.some((row) => fullName(row, owner));
  }

  return (
    own || site || text.some((row) => signsOff(row) || identityRow(row, owner))
  );
};

const ownRows = (
  lines: readonly string[],
  rows: readonly Row[],
  joins: boolean,
  owner: Owner
) => {
  const text = rows.map(({ line }) => lines[line]);

  const kinds = elementKinds(text);

  return (
    (joins &&
      (signsOff(text[0]) ||
        rows.every(
          ({ key, line }) => imagesOnly(key) || identityRow(lines[line], owner)
        ))) ||
    (kinds.size >= limits.kinds &&
      !(kinds.size === 2 && kinds.has("logo") && kinds.has("link")) &&
      tied(text, owner))
  );
};

const templateKey = (line: string, normalize?: MailThread["normalizeLine"]) =>
  (normalize ? normalize(line) : line).trim();

const repeatedTemplate = (
  input: RecurrenceInput,
  others: readonly number[],
  rows: readonly string[]
) => {
  const { thread } = input;

  if (
    !thread?.from ||
    (input.from && canonicalAddress(input.from) !== thread.from)
  ) {
    return false;
  }

  const { index } = thread;
  const expected = rows.map((row) => templateKey(row, thread.normalizeLine));

  return others.some((at) => {
    if (index.mailboxes?.[at] !== thread.from) {
      return false;
    }

    const normalize = index.messages?.[at].normalizeLine;

    return cachedTails(thread, at, input.tails).some(
      ({ source, keys }) =>
        keys.length > expected.length &&
        source.length >= expected.length &&
        expected.every(
          (key, i) =>
            key ===
            templateKey(source[source.length - expected.length + i], normalize)
        )
    );
  });
};

const illustratedRegister = (
  input: RecurrenceInput,
  rows: readonly Row[],
  owner: Owner,
  others: readonly number[]
) => {
  const { lines } = input;
  const last = rows.at(-1);

  if (
    !last ||
    rows.length < limits.minimumTemplate ||
    !lines[last.line].includes("](")
  ) {
    return;
  }

  const tail = rows.slice(-limits.template);

  const first =
    tail.findLastIndex(({ line }) => lines[line].includes("![")) - 1;

  if (first < 0) {
    return;
  }

  const block = tail.slice(first);

  if (
    block.length < limits.minimumTemplate ||
    block.some(
      ({ line }) =>
        lines[line].length > 2048 ||
        (!input.open(line) && !input.revisable(line))
    )
  ) {
    return;
  }

  const raw = block.map(({ line }) => lines[line]);
  const evidence = registerEvidence(raw, owner);

  if (!evidence) {
    return;
  }

  const start = block[0].line;
  const end = last.line + 1;

  const confirmed =
    evidence === "company" && repeatedTemplate(input, others, raw);

  if (
    introducedRegister(lines.slice(Math.max(0, start - 3), start), confirmed)
  ) {
    return;
  }

  return {
    end,
    signatureEvidence: confirmed ? undefined : "recurring",
    start,
  } satisfies LayoutMark;
};

const blockOf = (
  input: RecurrenceInput,
  part: readonly Row[],
  from: number,
  owner: Owner
) => {
  const { lines } = input;
  const block = part.slice(from);

  const isSigned = ({ line }: Row) =>
    input.kind(line) === "signature" && !input.revisable(line);

  const below = from > 0 && isSigned(part[from - 1]);
  const signed = block.findIndex(isSigned);
  const above = signed === -1 ? block : block.slice(0, signed);
  const all = block.slice(below ? 0 : blockStart(lines, above, owner));

  const untyped = beforeTyped(
    lines,
    all.filter((row) => !isSigned(row)),
    owner.site
  );

  const last = all.findLast(isSigned)?.line ?? -1;
  const inside = untyped.filter(({ line }) => line < last);

  const trailing = untyped.slice(inside.length);
  const lone = last !== -1 && trailing.length < limits.block;

  const added = [
    ...inside,
    ...beforeTrailing(lines, trailing, owner, below || lone),
  ];

  const end = signed === -1 ? Number.POSITIVE_INFINITY : block[signed].line;
  const opening = below ? [] : added.filter(({ line }) => line < end);

  if (!added.length) {
    return;
  }

  if (!opening.length) {
    return { added, all };
  }

  const [{ line: first }] = opening;

  const introduced =
    cardObjection([], lines.slice(Math.max(0, first - 3), first), true) ===
    "introduced";

  const head = signed === -1 ? undefined : lines[block[signed].line];

  const closedCard =
    head !== undefined && (signsOff(head) || signatureDelimiter.test(head));

  const joins =
    head !== undefined &&
    !(closedCard && isNamedClosing(plainLine(lines[first])));

  if (!introduced && ownRows(lines, opening, joins, owner)) {
    return { added, all };
  }

  const rest = beforeTrailing(
    lines,
    untyped.filter(({ line }) => line > last),
    owner,
    true
  );

  return rest.length
    ? { added: rest, all: all.filter(({ line }) => line >= end) }
    : undefined;
};

const repeatsOf = (
  input: RecurrenceInput,
  keys: readonly string[],
  thread: MailThread | undefined,
  others: readonly number[]
) => {
  const ends = (tail: Tail) =>
    tail.length > keys.length &&
    keys.every((key, i) => tail[tail.length - keys.length + i] === key);

  const inThread = thread
    ? others.filter((at) =>
        cachedTails(thread, at, input.tails).some(({ keys: tail }) =>
          ends(tail)
        )
      ).length
    : 0;

  return Math.max(inThread, (input.quoted?.() ?? []).filter(ends).length);
};

const writtenRow = (row: string) => {
  const f = features(row);
  const objection = objectionOf.of(row);

  return (
    f.chars < limits.footer &&
    !signsOff(row) &&
    ((objection !== undefined &&
      !(objection === "first-person" && f.lower === 0)) ||
      startsWithThanks.test(plainLine(row)) ||
      f.question ||
      f.exclamation ||
      f.endsSentence)
  );
};

const titleRow = (row: string) => {
  const text = plainLine(row);

  return (
    /\p{L}/u.test(text) &&
    !/\p{N}/u.test(text) &&
    !(text.match(/\p{L}+/gu) ?? []).some((word) => /^\p{Ll}/u.test(word))
  );
};

const elementRow = ({ key, line }: Row, lines: readonly string[]) =>
  imagesOnly(key) || elementKinds([lines[line]]).size > 0;

const repeatedHead = (
  lines: readonly string[],
  rows: readonly Row[],
  owner: Owner
) => {
  const signOff = rows.findIndex(({ line }) => signsOff(lines[line]));

  const named =
    signOff === -1
      ? rows.findIndex(({ line }) => fullName(lines[line], owner))
      : signOff;

  return named === -1
    ? {
        at: rows.findIndex(
          (row) => elementRow(row, lines) || titleRow(lines[row.line])
        ),
        named: false,
      }
    : { at: named, named: true };
};

const asks = (row: string) => {
  const objection = objectionOf.of(row);

  return objection === "question" || objection === "request";
};

const askedAbout = (
  lines: readonly string[],
  common: readonly Row[],
  first: number
) => {
  let above = Math.min(first, common[0]?.line ?? first) - 1;

  while (above >= 0 && !lines[above].trim()) {
    above -= 1;
  }

  return (
    (above >= 0 && asks(lines[above])) ||
    common.some(({ line }) => line < first && asks(lines[line]))
  );
};

const repeatedBlock = (
  input: RecurrenceInput,
  common: readonly Row[],
  others: readonly number[],
  owner: Owner
) => {
  const { lines, thread } = input;

  const written = common.findLastIndex(({ line }) => writtenRow(lines[line]));
  const untyped = common.slice(written + 1);

  const fixed = untyped.some(
    ({ line }) =>
      !input.open(line) &&
      !(input.kind(line) === "signature" && input.revisable(line))
  );

  const head = repeatedHead(lines, untyped, owner);
  const block = untyped.slice(Math.max(head.at, 0));

  const rows = block.slice(
    0,
    block.findLastIndex(
      (row) =>
        elementRow(row, lines) ||
        features(lines[row.line]).chars >= limits.footer
    ) + 1
  );

  if (
    fixed ||
    head.at === -1 ||
    rows.length < limits.block ||
    askedAbout(lines, common, rows[0].line)
  ) {
    return;
  }

  const text = rows.map(({ line }) => lines[line]);

  const described =
    head.named ||
    rows.some(
      (row) =>
        !elementRow(row, lines) &&
        features(lines[row.line]).chars < limits.footer
    );

  const evident =
    described &&
    elementKinds(text).size >= limits.kinds &&
    tied(text, owner) &&
    repeatsOf(
      input,
      block.map(({ key }) => key),
      thread,
      others
    ) > (head.named ? 0 : 1);

  return evident ? ({ added: rows, all: rows } satisfies Block) : undefined;
};

const byLine = (rows: readonly Row[]) =>
  new Map(rows.map((row) => [row.line, row]));

const union = (a: readonly Row[], b: readonly Row[]) =>
  [...new Map([...byLine(a), ...byLine(b)]).values()].toSorted(
    (x, y) => x.line - y.line
  );

const joinBlocks = (block?: Block, repeated?: Block) => {
  if (!(block && repeated)) {
    return block ?? repeated;
  }

  return {
    added: union(block.added, repeated.added),
    all: union(block.all, repeated.all),
  };
};

const marksOf = (input: RecurrenceInput, { added, all }: Block) => {
  const { lines } = input;
  const end = (all.at(-1)?.line ?? added[0].line) + 1;
  const shown = input.shownBefore?.(added[0].line, end);
  const found = new Set(added.map(({ line }) => line));
  const marks: LayoutMark[] = [];

  for (const { line } of all) {
    if (!(found.has(line) && (input.open(line) || input.revisable(line)))) {
      continue;
    }

    const signatureEvidence = shown?.has(line) ? undefined : "recurring";
    const last = marks.at(-1);

    if (
      last &&
      last.signatureEvidence === signatureEvidence &&
      lines.slice(last.end, line).every((between) => !between.trim())
    ) {
      last.end = line + 1;
    } else {
      marks.push({ end: line + 1, signatureEvidence, start: line });
    }
  }

  return marks;
};

/**
 * Signatures that the sender's other messages confirm: the rows that end an authored part of
 * this message end one of theirs as well. Earlier and later messages both count.
 */
export const recurringSignatures = (input: RecurrenceInput) => {
  const { thread } = input;
  const others = thread ? sameSender(thread, input.from) : [];

  if (!(others.length || input.quoted)) {
    return [];
  }

  const marks: LayoutMark[] = [];

  const owner = ownerOf(input.from ?? thread?.from, threadAuthorName(thread));

  let openings: ((key: string) => boolean) | undefined;

  try {
    for (const rows of partsOf(
      input.lines,
      input.kind,
      thread?.normalizeLine
    )) {
      const shared = rows.some(({ line }) => input.open(line))
        ? sharedRows(input, rows, thread, others)
        : 0;

      if (!shared) {
        continue;
      }

      openings ??= thread ? openingRows(thread, input.tails) : () => false;

      const common = bounded(input.lines, rows.slice(-shared), openings);
      const register = illustratedRegister(input, common, owner, others);

      if (register) {
        marks.push(register);
        continue;
      }

      const kept = common.length;

      const block =
        kept >= limits.block
          ? joinBlocks(
              blockOf(input, rows, rows.length - kept, owner),
              repeatedBlock(input, common, others, owner)
            )
          : undefined;

      if (block) {
        marks.push(...marksOf(input, block));
      }
    }
  } finally {
    for (const read of [featuresOf, objectionOf, signOffs]) {
      read.clear();
    }
  }

  return marks;
};
