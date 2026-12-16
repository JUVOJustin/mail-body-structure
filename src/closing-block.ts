import { quoted } from "./conventions.ts";
import { lineFeatures } from "./layout-features.ts";
import type { LineFeatures } from "./layout-features.ts";
import { perRow } from "./row-cache.ts";
import { fillers, lettersOf } from "./sender-words.ts";
import { namesCompany } from "./signature-core.ts";
import { identityLine, rowObjection } from "./signature-evidence.ts";
import {
  closingOf,
  isRuleRow,
  isTeamSignature,
  isThanksClosing,
  isTitleList,
  namesTeam,
  readsAsNote,
  requestWord,
  speaksFirstPerson,
  startsWithThanks,
} from "./signature-lexicon.ts";

/** A sign-off with the rows that name its writer, as a half-open line range. */
export interface SignOffBlock {
  start: number;
  end: number;
  /** The sign-off is one of the exact forms, as "Kind regards" is; "LG" is not. */
  exact: boolean;
  /** The sign-off row names the writer itself, as "Beste Grüße, Anna" does. */
  named: boolean;
  /** The row below the sign-off that names the writer, when there is one. */
  name?: number;
}

const caselessSentence =
  /\p{Script=Hiragana}|[\p{Script=Han}\p{Script=Katakana}\p{Script=Hangul}]{6}/u;

const listOrHeading = /^(?:\\?[-*+•·–]|\d{1,2}[.)]|#{1,6})\s/u;

const signerRows = 3;
const signerLength = 60;
const signerWords = 6;
const closingGap = 2;
const rowGap = 1;
const leadNames = 2;

const typedRow = (row: string) =>
  !row ||
  row === "\u0000" ||
  quoted.test(row) ||
  listOrHeading.test(row) ||
  rowObjection(row) !== undefined;

const punctuated = (f: LineFeatures) =>
  f.question || f.exclamation || f.endsColon || f.endsComma;

const oversized = (f: LineFeatures) =>
  f.text.length > signerLength ||
  f.words > signerWords ||
  f.digits > 0 ||
  f.mailboxes.length + f.hosts.length + f.phones > 0;

const speaks = (f: LineFeatures) =>
  caselessSentence.test(f.text) ||
  closingOf(f.text) !== undefined ||
  startsWithThanks.test(f.text) ||
  requestWord.test(f.text) ||
  (f.words > 1 && speaksFirstPerson(f.text));

const signerKind = perRow((raw) => {
  const row = raw.trim();

  if (!row || row === "\u0000") {
    return;
  }

  const f = lineFeatures(row, 0);
  const targets = f.mailboxes.length + f.hosts.length + f.phones;

  if (isTitleList(f.text) && !f.digits && !targets && !typedRow(row)) {
    return "title";
  }

  if (!f.text || punctuated(f) || oversized(f) || typedRow(row) || speaks(f)) {
    return;
  }

  if (f.nameLike || isTeamSignature(f.text) || identityLine(f.text)) {
    return "name";
  }

  return f.titleLike && !f.endsSentence ? "title" : undefined;
});

const signerRow = (raw: string, top: boolean) => {
  const kind = signerKind(raw);

  return kind === "name" || (!top && kind === "title");
};

const previousRow = (lines: readonly string[], start: number, at: number) => {
  let row = at - 1;

  while (row >= start && !lines[row].trim()) {
    row -= 1;
  }

  return row;
};

const leadsIn = (row: string) =>
  row.trim() === "\u0000" || /[:：]$/u.test(lineFeatures(row, 0).text);

const knownClosing = (row: string) => {
  const closing = quoted.test(row)
    ? undefined
    : closingOf(lineFeatures(row, 0).text);

  return closing?.tier === "exact" || closing?.tier === "loose"
    ? closing
    : undefined;
};

const fullNameWords = 4;

const fullName = (raw: string) => {
  const f = lineFeatures(raw, 0);

  return (
    signerKind(raw) === "name" &&
    f.nameLike &&
    !namesTeam(f.text) &&
    f.words >= 2 &&
    f.words <= fullNameWords
  );
};

const thanked = { named: false, tier: "thanks" } as const;

const thankedBy = (lines: readonly string[], at: number, top?: number) =>
  top !== undefined &&
  top - at - 1 <= closingGap &&
  !quoted.test(lines[at]) &&
  isThanksClosing(lines[at]) &&
  fullName(lines[top]);

const signedBy = (
  lines: readonly string[],
  start: number,
  at: number,
  top?: number
) => {
  const closing =
    knownClosing(lines[at]) ??
    (thankedBy(lines, at, top) ? thanked : undefined);

  if (!closing) {
    return;
  }

  const named =
    top === undefined
      ? closing.named
      : top - at - 1 <= closingGap &&
        signerRow(lines[top], true) &&
        !readsAsNote(lines[top]);

  const above = previousRow(lines, start, at);

  return named && !(above >= start && leadsIn(lines[above])) ? closing : null;
};

/** The last row of lines `start` to `end` that is neither blank nor a rule; a sign-off block ends with it. */
export const lastRow = (
  lines: readonly string[],
  start: number,
  end: number
) => {
  let last = previousRow(lines, start, end);

  while (last >= start && isRuleRow(lines[last])) {
    last = previousRow(lines, start, last);
  }

  return last;
};

const notesStart = (lines: readonly string[], start: number, last: number) => {
  let cut = last + 1;

  for (
    let at = last, rows = 0;
    at >= start && rows < signerRows && cut - at - 1 <= rowGap;
    at = previousRow(lines, start, at), rows += 1
  ) {
    if (!signerRow(lines[at], false) || !readsAsNote(lines[at])) {
      break;
    }

    cut = at;
  }

  return cut;
};

/**
 * The sign-off that ends the authored rows `start` to `end`: a known closing and up to three
 * rows below it that name the writer, their role or their organization, with nothing typed
 * after them. A row that only thanks is no closing, because "Thanks!" can be the whole answer.
 * Short rows at the end that read as a note, as "Zurück am Montag" does, stay below the block.
 */
export const signOffBlock = (
  lines: readonly string[],
  start: number,
  end: number
) => {
  const last = lastRow(lines, start, end);
  const cut = last < start ? last + 1 : notesStart(lines, start, last);
  let top: number | undefined;
  let rows = 0;

  for (
    let at = previousRow(lines, start, cut);
    at >= start;
    at = previousRow(lines, start, at)
  ) {
    const closing = signedBy(lines, start, at, top);

    if (closing) {
      return {
        end: lastRow(lines, at, cut) + 1,
        exact: closing.tier === "exact" && !isThanksClosing(lines[at]),
        name: top,
        named: closing.named,
        start: at,
      } satisfies SignOffBlock;
    }

    const near = top === undefined || top - at - 1 <= rowGap;

    if (
      closing === null ||
      rows >= signerRows ||
      !near ||
      !signerRow(lines[at], false) ||
      readsAsNote(lines[at])
    ) {
      return;
    }

    top = at;
    rows += 1;
  }
};

const leadRows = (lines: readonly string[], start: number, card: number) => {
  const rows: number[] = [];

  for (let below = card; rows.length < leadNames;) {
    const at = previousRow(lines, start, below);

    if (at < start || below - at - 1 > rowGap || !signerRow(lines[at], false)) {
      break;
    }

    rows.push(at);
    below = at;
  }

  return rows;
};

const titledRows = 6;

const titledRow = (raw: string) => {
  if (typedRow(raw.trim())) {
    return false;
  }

  const f = lineFeatures(raw, 0);

  return !punctuated(f) && (f.nameLike || f.titleLike || isRuleRow(raw.trim()));
};

const titledAbove = (lines: readonly string[], start: number, card: number) => {
  let top = card;
  let at = previousRow(lines, start, card);

  for (
    let rows = 0;
    at >= start &&
    rows < titledRows &&
    !knownClosing(lines[at]) &&
    titledRow(lines[at]);
    rows += 1
  ) {
    top = at;
    at = previousRow(lines, start, at);
  }

  return { at, top };
};

/**
 * Where the rows that sign a card start once a closing directly above its first row joins,
 * as "Thanks," above "Dana Whitfield" does.
 */
export const closedLeadStart = (
  lines: readonly string[],
  start: number,
  lead: number
) => {
  const at = previousRow(lines, start, lead);

  return at >= start && signedBy(lines, start, at, lead) ? at : lead;
};

/**
 * Where a sign-off starts that stands above a card with the writer's name below it and only
 * titles, taglines and short standing notices between them, as "Viele Grüße", "Hanna", a bold
 * "Moderation I Coaching" and a holiday line above the rows of a coach's card. Without such a
 * sign-off the card starts where it did.
 */
export const titledLeadStart = (
  lines: readonly string[],
  start: number,
  card: number
) => {
  const { at, top } = titledAbove(lines, start, card);

  return top < card && at >= start && signedBy(lines, start, at, top)
    ? at
    : card;
};

const noticeRows = 3;

const separates = (row: string) =>
  !quoted.test(row) &&
  knownClosing(row) === undefined &&
  rowObjection(row) !== "question";

/**
 * A sign-off block that one paragraph, such as a bold office notice, separates from the card
 * below it, as "Mit besten Grüßen" and "Lea Brück" above "Hinweis: Zwischen den Jahren …" and a
 * hashtag tagline and logo. `top` is where the card starts once the titles directly above it
 * join; the paragraph between stays as it is.
 */
export const detachedSignOff = (
  lines: readonly string[],
  start: number,
  card: number
) => {
  const { at, top } = titledAbove(lines, start, card);
  let first = at;

  while (
    first >= start &&
    at - first < noticeRows &&
    lines[first].trim() &&
    separates(lines[first])
  ) {
    first -= 1;
  }

  if (first === at || (first >= start && lines[first].trim())) {
    return;
  }

  const block = signOffBlock(lines, start, first + 1);

  return block && { block, top };
};

const ownerRows = 8;

const nameWords = (text: string) =>
  lettersOf(text).filter((word) => word.length > 1 && !fillers.test(word));

const namesCardOwner = (
  lines: readonly string[],
  card: number,
  lead: string,
  person: ReadonlySet<string>,
  byFirstRow = true
) => {
  const owner = new Set(person);
  let first = byFirstRow;

  for (let at = card; at < lines.length && at < card + ownerRows; at += 1) {
    if (!lines[at].trim()) {
      continue;
    }

    const f = lineFeatures(lines[at], 0);

    if (first && f.nameLike) {
      for (const word of nameWords(f.text)) {
        owner.add(word);
      }
    }

    first = false;

    for (const mailbox of f.mailboxes) {
      for (const word of nameWords(mailbox.split("@")[0])) {
        owner.add(word);
      }
    }
  }

  return nameWords(lead).some((word) => owner.has(word));
};

const leadsCard = (
  lines: readonly string[],
  lead: number,
  card: number,
  person: ReadonlySet<string>,
  titled: boolean
) =>
  (titled && fullName(lines[lead])) ||
  namesCompany(lines[lead]) ||
  namesCardOwner(lines, card, lines[lead], person);

const nextRow = (lines: readonly string[], at: number, end: number) => {
  let row = at + 1;

  while (row < end && !lines[row].trim()) {
    row += 1;
  }

  return row;
};

/**
 * Where a card that the sender's mailbox confirms starts once the rows above the row with its
 * owner's name leave it, as "Abgelehnt" above "Kai Berger" does. A row stays as above a card
 * that `namedLeadStart` reads: a company with its legal form, or a name that the card's first
 * row, a mailbox of the card or the sender's `person` words name.
 */
export const ownedCardStart = (
  lines: readonly string[],
  start: number,
  end: number,
  person: ReadonlySet<string>
) => {
  let top = start;

  for (let rows = 0; rows < leadNames; rows += 1) {
    const below = nextRow(lines, top, end);

    if (
      below >= end ||
      below - top - 1 > rowGap ||
      !signerRow(lines[top], true) ||
      !namesCardOwner(lines, below, lines[below], person, false) ||
      leadsCard(lines, top, below, person, false)
    ) {
      return top;
    }

    top = below;
  }

  return top;
};

/**
 * Where the name and title directly above a card start, as "Jonah Whitfield" and "Facilities
 * Coordinator" above the address and phone rows of a card without a sign-off. They join when
 * they stand apart from the text above, at most one blank row from each other and the card,
 * and the upper one is a full name above a title, a company with its legal form, or a name that
 * the card's first row, a mailbox of the card or the sender's `person` words name. A single row such as "Abgelehnt" or
 * "Lager Ost" is a typed answer. Without such rows the card starts where it did.
 */
export const namedLeadStart = (
  lines: readonly string[],
  start: number,
  card: number,
  person: ReadonlySet<string> = new Set()
) => {
  const rows = leadRows(lines, start, card);

  for (const top of rows.toReversed()) {
    const above = previousRow(lines, start, top);
    const apart = above < start || (above < top - 1 && !leadsIn(lines[above]));

    if (
      apart &&
      lineFeatures(lines[top], 0).nameLike &&
      signerRow(lines[top], true) &&
      leadsCard(lines, top, card, person, top === rows[1])
    ) {
      return top;
    }
  }

  return card;
};
