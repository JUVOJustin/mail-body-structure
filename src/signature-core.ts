import { lineFeatures } from "./layout-features.ts";
import { boundedOf, wordEnd, wordStart } from "./lexicon/catalog.ts";
import { legalForm as legalForms, quantityUnit } from "./lexicon/company.ts";
import { spelledOf } from "./lexicon/spelling.ts";
import { onDomain, profileHost } from "./mail-domain.ts";
import { Pattern } from "./pattern.ts";
import { registerRow } from "./register-row.ts";
import { perRow } from "./row-cache.ts";
import {
  fillers,
  foreignMailbox,
  fullName,
  lettersOf,
  sharedMailbox,
} from "./sender-words.ts";
import type { Owner } from "./sender-words.ts";
import {
  continuesNotice,
  isFooterParagraph,
  isTemplateNotice,
  rowObjection,
} from "./signature-evidence.ts";
import {
  announcesBelow,
  isClosingAbbreviation,
  isRuleRow,
  isSignOff,
  startsWithThanks,
} from "./signature-lexicon.ts";
import { plainLine } from "./thread.ts";

const signsOff = (row: string) => isSignOff(plainLine(row));

const repeatedMark = /^\\?(?<mark>[-_=*~#:─━—–|+·•])(?:\s*\\?\k<mark>)+$/u;

const marksOnly = {
  test: (row: string) => isRuleRow(row) || repeatedMark.test(row),
};

const amount = new Pattern(
  () => `[€$£¥]|${boundedOf(wordStart, wordEnd, [quantityUnit])}`,
  "iu"
);

const namesSender = (host: string, owner: Owner) =>
  lettersOf(host.split(".").slice(0, -1).join(" ")).some((word) =>
    owner.person.has(word)
  );

let lastRow: string | undefined;
let lastFeatures = lineFeatures("", 0);

const featuresOf = (row: string) => {
  if (lastRow !== row) {
    lastRow = row;
    lastFeatures = lineFeatures(row, 0);
  }

  return lastFeatures;
};

/**
 * A row that nobody types below a card: a logo, a rule or other marks without a word, a
 * register entry, a legal notice or a print or terms notice.
 */
export const fixture = perRow((row) => {
  const f = featuresOf(row);

  return (
    f.image ||
    marksOnly.test(row.trim()) ||
    registerRow.test(f.text) ||
    isFooterParagraph([row]) ||
    isTemplateNotice(row)
  );
});

const labelledLinks =
  /^\s*\[(?!https?:)[^\][\n]{1,30}\]\(<?https?:\/\/[^\s()<>]+>?\)(?:\s*(?:\\?[|·•,/-]\s*)?\[(?!https?:)[^\][\n]{1,30}\]\(<?https?:\/\/[^\s()<>]+>?\))*\s*(?:\\?[|·•,/-])?$/iu;

const profileLinks = (row: string, hosts: readonly string[]) =>
  hosts.length > 0 &&
  labelledLinks.test(row.trim()) &&
  hosts.every((host) => profileHost.test(host));

const onOwnSite = (hosts: readonly string[], owner?: Owner) =>
  hosts.some((host) =>
    owner?.site ? onDomain(host, owner.site) : owner && namesSender(host, owner)
  );

const contactCloses = (row: string, owner?: Owner) => {
  const f = featuresOf(row);

  if (profileLinks(row, f.hosts)) {
    return true;
  }

  const objection = rowObjection(row);
  const ownSite = Boolean(owner) && onOwnSite(f.hosts, owner);

  if (objection !== undefined && !(objection === "label" && ownSite)) {
    return false;
  }

  const postal = f.postal && !amount.test(f.text);

  if (!owner?.mailbox) {
    return postal || f.phones + f.mailboxes.length + f.hosts.length > 0;
  }

  if (foreignMailbox(row, owner)) {
    return false;
  }

  return (
    postal ||
    f.phones > 0 ||
    ownSite ||
    f.mailboxes.some(
      (mailbox) => mailbox === owner.mailbox || sharedMailbox(mailbox, owner)
    )
  );
};

/**
 * Whether a row can be the last row of a card: it holds the sender's own contact, a postal
 * row, a legal notice or an image. A title, a slogan, somebody else's mailbox and a link to
 * another site can each be typed below a card, so they close nothing. Without a known sender,
 * any contact closes.
 */
export const closesCard = (row: string, owner?: Owner) =>
  fixture(row) || contactCloses(row, owner);

const nameWords = 6;

const nameRow = (row: string, owner: Owner) => {
  const f = lineFeatures(row, 0);

  return (
    fullName(row, owner) &&
    !(f.endsSentence || f.question || f.exclamation) &&
    plainLine(row).split(/\s+/u).length <= nameWords
  );
};

const companyWords = 4;
const companyRowWords = 8;

/**
 * A word that is a legal form, as "GmbH" or "Ltd." is, or the "&" or "+" of "& Co. KG". A form
 * of up to three letters counts only as the catalog spells it.
 */
export const legalForm = new Pattern(
  () => `^(?:&|\\+|${spelledOf(legalForms)}\\.?)$`,
  "u"
);

/** A row that names a company by its legal form, as "ACME GmbH" does. */
export const namesCompany = (row: string) =>
  lineFeatures(row, 0)
    .text.split(/\s+/u)
    .some((word) => word.length > 2 && legalForm.test(word));

/**
 * Whether a row below a bare `--` is a part of a card: a contact, a legal or register row, a
 * company with its legal form or the sender's full name.
 */
export const cardElement = (row: string, owner?: Owner) =>
  closesCard(row, owner) ||
  namesCompany(row) ||
  (owner !== undefined && nameRow(row, owner));

const companyRow = (row: string, owner: Owner) => {
  const words = plainLine(row).trim().split(/\s+/u);
  const [first] = lettersOf(words[0] ?? "");

  return (
    words.length <= companyRowWords &&
    words.filter((word) => !legalForm.test(word)).length <= companyWords &&
    !/\p{N}/u.test(row) &&
    first !== undefined &&
    owner.organization.has(first) &&
    words.every(
      (word) => /^[\p{Lu}&+]/u.test(word) || fillers.test(word.toLowerCase())
    )
  );
};

const labelLength = 30;
const labelWords = 3;

const labelLike = (row: string) => {
  const text = plainLine(row).trim();

  return (
    text.length <= labelLength &&
    text.split(/\s+/u).length <= labelWords &&
    !/[.!?,;…。！？、]$/u.test(text) &&
    !/^\p{Ll}/u.test(text) &&
    !(startsWithThanks.test(text) || signsOff(row))
  );
};

/** One row of a block, with whether a blank line stands above it. */
export interface BlockRow {
  text: string;
  gap: boolean;
}

/** The line directly above a block. */
export interface LineAbove {
  text?: string;
  /** No blank line stands between it and the block. */
  tight: boolean;
}

const closingRowWords = 12;

const signedBy = (row: string, owner: Owner) => {
  const words = plainLine(row)
    .trim()
    .split(/\s+/u)
    .map((word) => word.replace(/[,;:!.]+$/u, ""));

  if (words.length > closingRowWords) {
    return false;
  }

  for (let cut = 1; cut < words.length; cut += 1) {
    const closing = words.slice(0, cut).join(" ");
    const names = words.slice(cut).flatMap((word) => lettersOf(word));

    if (
      names.length > 0 &&
      names.every((word) => owner.person.has(word)) &&
      isSignOff(closing)
    ) {
      return true;
    }
  }

  return false;
};

const closesMessage = (row: string, owner: Owner) =>
  signsOff(row) || signedBy(row, owner);

const anchorOf = (
  rows: readonly BlockRow[],
  owner: Owner,
  above: LineAbove
) => {
  const signOff = rows.findIndex(({ text }) => closesMessage(text, owner));

  if (signOff !== -1) {
    return { at: signOff, signed: true };
  }

  if (above.text !== undefined && closesMessage(above.text, owner)) {
    return { at: 0, signed: true };
  }

  let named = -1;
  let company = -1;

  for (const [at, { text }] of rows.entries()) {
    if (nameRow(text, owner)) {
      named = at;
    } else if (company === -1 && companyRow(text, owner)) {
      company = at;
    }

    if (
      (named !== -1 || company !== -1) &&
      !fixture(text) &&
      contactCloses(text, owner)
    ) {
      break;
    }
  }

  if (named !== -1) {
    return { at: named, signed: false };
  }

  return company === -1 ? undefined : { at: company, signed: false };
};

const signedWords = 6;

const holdsSignOff = (text: string) => {
  const words = text
    .split(/\s+/u)
    .map((word) => word.replace(/[,;:!.]+$/u, ""));

  if (words.length > closingRowWords) {
    return false;
  }

  if (words.some((word) => isClosingAbbreviation(word))) {
    return true;
  }

  for (let from = 0; from < words.length; from += 1) {
    for (let to = from + 1; to <= words.length; to += 1) {
      if (isSignOff(words.slice(from, to).join(" "))) {
        return true;
      }
    }
  }

  return false;
};

const endsMessage = (row: string, owner: Owner) => {
  const text = plainLine(row).trim();
  const words = lettersOf(text);
  const named = words.filter((word) => owner.person.has(word)).length;

  return (
    marksOnly.test(text) ||
    (named > 0 && named === words.length) ||
    (words.length <= signedWords &&
      ((named > 0 &&
        words.length - named <= 2 &&
        owner.person.has(words.at(-1) ?? "")) ||
        holdsSignOff(text)))
  );
};

const introduced = (
  rows: readonly BlockRow[],
  at: number,
  above: LineAbove,
  owner: Owner
) => {
  const previous = at > 0 ? rows[at - 1].text : above.text;
  const tight = at > 0 ? !rows[at].gap : above.tight;

  if (
    previous === undefined ||
    lineFeatures(previous, 0).image ||
    endsMessage(previous, owner)
  ) {
    return false;
  }

  if (announcesBelow(plainLine(previous))) {
    return true;
  }

  return tight
    ? !/[.!?,;…。！？、]$/u.test(plainLine(previous).trim())
    : labelLike(previous);
};

const scanRows = 240;
const paragraphRows = 60;

const typedBelow = 3;

const paragraphFixtures = (texts: readonly string[]) => {
  const found = texts.map(fixture);

  if (texts.length < 2 || !isFooterParagraph(texts)) {
    return found;
  }

  let last = texts.length;

  for (let drop = 1; drop <= typedBelow && drop < texts.length; drop += 1) {
    const rest = texts.length - drop;

    if (found[rest] || continuesNotice(texts[rest], texts.slice(0, rest))) {
      break;
    }

    if (
      (found[rest - 1] || /[.!?…。]\s*$/u.test(texts[rest - 1])) &&
      isFooterParagraph(texts.slice(0, rest))
    ) {
      last = rest;
    }
  }

  return found.fill(true, 0, last);
};

const fixturesOf = (rows: readonly BlockRow[]) => {
  const known: (boolean | undefined)[] = [];

  return (at: number) => {
    if (known[at] === undefined) {
      let top = at;

      while (top > 0 && !rows[top].gap && at - top < paragraphRows) {
        top -= 1;
      }

      let bottom = at + 1;

      while (
        bottom < rows.length &&
        !rows[bottom].gap &&
        bottom - at < paragraphRows
      ) {
        bottom += 1;
      }

      const found = paragraphFixtures(
        rows.slice(top, bottom).map(({ text }) => text)
      );

      for (const [i, value] of found.entries()) {
        known[top + i] = value;
      }
    }

    return known[at] === true;
  };
};

const endWithin = (
  rows: readonly BlockRow[],
  from: number,
  owner: Owner | undefined,
  limit: number
) => {
  const closing = fixturesOf(rows);
  const first = Math.max(from, 0);

  const closes = (i: number) =>
    closing(i) || contactCloses(rows[i].text, owner);

  const floor = Math.max(first, limit - scanRows);
  const tight = rows.findIndex(({ gap }, i) => i > first && !gap);
  const firstTight = tight === -1 ? rows.length : tight;

  const spacedTo = (end: number) =>
    (end - first + 1 > 2 && firstTight > end) ||
    (end - 1 > first && rows[end - 1].gap && closes(end - 1));

  let end = limit - 1;

  while (end >= floor && !closes(end)) {
    end -= 1;
  }

  while (
    end >= floor &&
    end > from &&
    rows[end].gap &&
    !spacedTo(end) &&
    !closing(end)
  ) {
    end -= 1;

    while (end >= floor && !closes(end)) {
      end -= 1;
    }
  }

  if (end < floor && floor > first) {
    return;
  }

  while (
    end !== -1 &&
    end + 1 < rows.length &&
    !rows[end + 1].gap &&
    /,\s*$/u.test(rows[end].text) &&
    (registerRow.test(rows[end].text) || isFooterParagraph([rows[end].text]))
  ) {
    end += 1;
  }

  return end + 1;
};

/**
 * Where a card that starts at `from` certainly ends: below its last row that closes a card. A
 * contact alone in a paragraph of its own below the card can be an answer, unless the whole
 * card is spaced like that. With `from` at -1 the rows stand below a card, and their first
 * row can be such an answer as well.
 */
export const coreEnd = (
  rows: readonly BlockRow[],
  from: number,
  owner?: Owner
) =>
  endWithin(rows, from, owner, rows.length) ??
  endWithin(
    rows,
    from,
    owner,
    Math.min(rows.length, Math.max(from, 0) + scanRows)
  ) ??
  Math.max(from, 0);

const shortName = 4;

const signs = (row: string, owner: Owner) => {
  const words = lettersOf(plainLine(row));

  return (
    words.length > 0 &&
    words.length <= shortName &&
    !/[\p{N}@]/u.test(row) &&
    words.every((word) => owner.person.has(word))
  );
};

const signedEnd = (rows: readonly BlockRow[], at: number, owner: Owner) =>
  at + 1 < rows.length && signs(rows[at + 1].text, owner) ? at + 2 : at + 1;

/**
 * The rows of a block that are certainly the sender's card, as indexes into `rows`, or
 * nothing when the block has no such core. A sign-off that only thanks stays out of it:
 * "Thanks" above a card is as often the answer.
 */
export const signatureCore: (
  rows: readonly BlockRow[],
  owner: Owner,
  above: LineAbove
) => readonly [number, number] | undefined = (rows, owner, above) => {
  const anchor = anchorOf(rows, owner, above);

  if (
    !anchor ||
    !(anchor.signed || !introduced(rows, anchor.at, above, owner))
  ) {
    return;
  }

  const end = Math.max(
    coreEnd(rows, anchor.at, owner),
    anchor.signed && closesMessage(rows[anchor.at]?.text ?? "", owner)
      ? signedEnd(rows, anchor.at, owner)
      : 0
  );

  let start =
    anchor.signed && startsWithThanks.test(plainLine(rows[anchor.at].text))
      ? anchor.at + 1
      : anchor.at;

  while (!anchor.signed && start > 0) {
    const { text } = rows[start - 1];

    if (signs(text, owner)) {
      const typed = lettersOf(plainLine(text));
      const spelled = lettersOf(plainLine(rows[anchor.at].text));

      if (typed.every((word, at) => word === spelled[at])) {
        start -= 1;
      }

      break;
    }

    if (!(featuresOf(text).image || marksOnly.test(plainLine(text).trim()))) {
      break;
    }

    start -= 1;
  }

  return end <= start ? undefined : [start, end];
};

/**
 * The line below the last row on source lines `start` to `end` that closes a card, or `start`
 * when no row there does. `below` says that the lines stand below a card.
 */
export const closedEnd = (
  lines: readonly string[],
  start: number,
  end: number,
  owner?: Owner,
  below = false
) => {
  const at: number[] = [];

  for (let i = start; i < end; i += 1) {
    if (lines[i].trim()) {
      at.push(i);
    }
  }

  const rows = at.map((i) => ({
    gap: i > start && !lines[i - 1].trim(),
    text: lines[i],
  }));

  const last = coreEnd(rows, below ? -1 : 0, owner);

  return last === 0 ? start : at[last - 1] + 1;
};

/**
 * Where the certain part of a card on source lines `start` to `end` ends. A card without any
 * closing row is left as the scan found it.
 */
export const certainEnd = (
  lines: readonly string[],
  start: number,
  end: number,
  owner?: Owner
) => {
  const closed = closedEnd(lines, start, end, owner);

  if (closed === start) {
    return end - start > scanRows ? start : end;
  }

  return closed;
};
