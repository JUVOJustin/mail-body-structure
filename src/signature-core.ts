// The core of a signature block: the rows that are certainly the sender's card. A row that a
// person typed directly above or below a card looks like a row of it, and typing it again
// makes it recur like one. So only the core is ever hidden: it starts at a sign-off or at
// the sender's name, and it ends at the last row that holds a contact, an address, a legal
// notice or a logo. What stands around it stays visible.
import { lineFeatures } from "./layout-features.ts";
import { onDomain, profileHost } from "./mail-domain.ts";
import { registerRow } from "./register-row.ts";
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
  isSignOff,
  isTemplateNotice,
  rowObjection,
} from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";

const thanks =
  /^(?:many |vielen |besten |herzlichen |merci |muchas |mille )?(?:thanks|thank you|thx|danke|dank|merci|gracias|grazie|bedankt|obrigad[oa])(?=[^\p{L}]|$)/iu;

const signsOff = (row: string) => isSignOff(plainLine(row));

// A rule: one mark that repeats, as in "--", "----------", "* * *" or "====". Marks that
// differ can say something: ":)", "->", "^^".
const marksOnly = /^\\?(?<mark>[-_=*~#:─━—–|+·•])(?:\s*\\?\k<mark>)+$/u;

// A sum of money or a quantity, as opposed to a town.
const amount =
  /[€$£¥]|(?<!\p{L})(?:eur|euro|usd|chf|gbp|stk|stück|pcs|pieces|kg|uhr)(?!\p{L})/iu;

// A site that carries one of the sender's names, for a sender at a public mail provider.
const namesSender = (host: string, owner: Owner) =>
  lettersOf(host.split(".").slice(0, -1).join(" ")).some((word) =>
    owner.person.has(word)
  );

// The features of the row that was read last: the checks of one row ask for them in turn.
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
export const fixture = (row: string) => {
  const f = featuresOf(row);

  return (
    f.image ||
    marksOnly.test(row.trim()) ||
    registerRow.test(f.text) ||
    isFooterParagraph([row]) ||
    isTemplateNotice(row)
  );
};

const labelledLinks =
  /^(?:\s*\[(?!https?:)[^\][\n]{1,30}\]\(<?https?:\/\/[^\s()<>]+>?\)\s*(?:\\?[|·•,/-])?)+$/iu;

// A row of links with a label each that all lead to a profile: "[LinkedIn](…) | [Xing](…)".
// A template writes such a row; a person pastes the address.
const profileLinks = (row: string, hosts: readonly string[]) =>
  hosts.length > 0 &&
  labelledLinks.test(row.trim()) &&
  hosts.every((host) => profileHost.test(host));

const onOwnSite = (hosts: readonly string[], owner?: Owner) =>
  hosts.some((host) =>
    owner?.site ? onDomain(host, owner.site) : owner && namesSender(host, owner)
  );

// Whether a row that is no fixture can be the last row of a card, see `closesCard`.
const contactCloses = (row: string, owner?: Owner) => {
  const f = featuresOf(row);

  if (profileLinks(row, f.hosts)) {
    return true;
  }

  const objection = rowObjection(row);
  const ownSite = Boolean(owner) && onOwnSite(f.hosts, owner);

  // "Terms: quarry.example/terms" is a labelled row, and the sender's own site makes it a
  // row of the card.
  if (objection !== undefined && !(objection === "label" && ownSite)) {
    return false;
  }

  // "1000 EUR" has the shape of a postal code and a town.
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

// A row that names the sender in full and is no sentence about the sender.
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

const legalForm =
  /^(?:&|\+|co\.?|kg|kgaa|ag|se|ug|ek|e\.k\.|gmbh|mbh|ltd\.?|inc\.?|llc|llp|plc|sarl|sas|sa|spa|srl|corp\.?|gbr|ohg|bv|nv|ab|oy|as)$/iu;

// A row that holds nothing but the organization: it starts with a word of its domain, and
// the few words after it are a legal form or capitalized like a name, as in "Clay Studio".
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

// A short line without a sentence end reads like a heading for what follows: "Billing
// address", "Contact", "Invoice to". A greeting ends with a comma, thanks are thanks, and
// a line that starts in lower case is the end of a sentence.
const labelLike = (row: string) => {
  const text = plainLine(row).trim();

  return (
    text.length <= labelLength &&
    text.split(/\s+/u).length <= labelWords &&
    !/[.!?,;…。！？、]$/u.test(text) &&
    !/^\p{Ll}/u.test(text) &&
    !(thanks.test(text) || signsOff(row))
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

// Where the core starts: at a sign-off, or at the last row that names the sender before the
// first contact, or at the organization's name. A block below a sign-off starts at its top.
const closingAbbreviation = /^(?:lg|vg|bg|mfg|br|vlg|hg)$/iu;

const closingRowWords = 12;

// A sign-off with the sender's name on its line: "Best, Ada", "LG Ada", "Viele Grüße Ada
// Lind".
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
      (isSignOff(closing) || closingAbbreviation.test(closing))
    ) {
      return true;
    }
  }

  return false;
};

// The line a card is signed with.
const closesMessage = (row: string, owner: Owner) =>
  signsOff(row) ||
  closingAbbreviation.test(
    plainLine(row)
      .trim()
      .replace(/[,;!.]+$/u, "")
  ) ||
  signedBy(row, owner);

const anchorOf = (
  rows: readonly BlockRow[],
  owner: Owner,
  above: LineAbove
): { at: number; signed: boolean } | undefined => {
  const signOff = rows.findIndex(({ text }) => closesMessage(text, owner));

  if (signOff !== -1) {
    return { at: signOff, signed: true };
  }

  if (above.text !== undefined && closesMessage(above.text, owner)) {
    return { at: 0, signed: true };
  }

  // The name stands above the first contact, and a logo or a rule on top of the card is no
  // contact. A contact that no name precedes can be typed above the card: the search goes
  // on below it.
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

// Whether some run of words in the row is a sign-off: "Thanks and best regards", "Viele
// Grüße und einen guten Wochenstart", "LG".
const holdsSignOff = (text: string) => {
  const words = text
    .split(/\s+/u)
    .map((word) => word.replace(/[,;:!.]+$/u, ""));

  if (words.length > closingRowWords) {
    return false;
  }

  if (words.some((word) => closingAbbreviation.test(word))) {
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

// A line that ends the message and is no heading for what follows: the sender's name, a
// line that the name signs as in "Best, Ada", a line with a sign-off in it, or a rule.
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

// A card without a sign-off that follows a heading is sent as content: the address to bill,
// the contact to use. A row directly above the name, in its paragraph, is such a heading
// whatever it says; across a blank line, a short line without a sentence end is one.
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

  // In its paragraph, any row that does not end a sentence or a greeting heads the card.
  return tight
    ? !/[.!?,;…。！？、]$/u.test(plainLine(previous).trim())
    : labelLike(previous);
};

// How many rows above the end of a block are read for its last closing row, and how many
// rows of a paragraph around a row are read with it.
const scanRows = 240;
const paragraphRows = 60;

// How many rows at the end of a notice paragraph are tried as typed text.
const typedBelow = 3;

// One paragraph of rows that nobody types: a wrapped legal notice is one only as a whole.
const paragraphFixtures = (texts: readonly string[]) => {
  const found = texts.map(fixture);

  if (texts.length < 2 || !isFooterParagraph(texts)) {
    return found;
  }

  // Rows below a paragraph that is a notice without them can be typed: "Will do" directly
  // under a disclaimer or a register row. The notice has to end above them: at a row that
  // is one alone, or at the end of a sentence.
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

// Whether a row is one that nobody types, alone or with its paragraph. Each paragraph is
// read once, and only when a row of it is asked for.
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

// The end of the core among the rows above `limit`, or nothing when none of the rows read
// closes.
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

  // Only this many rows above the limit are read for a closing row.
  const floor = Math.max(first, limit - scanRows);
  const tight = rows.findIndex(({ gap }, i) => i > first && !gap);
  const firstTight = tight === -1 ? rows.length : tight;

  // Whether rows `first` to `end` stand in one paragraph each, or the row above `end` is a
  // closing row in a paragraph of its own as well: contacts that a converter spaced out.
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

  // A legal row that ends with a comma goes on in the next row.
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
  // Without a closing row near the end, the card ends within the rows below its start:
  // what follows them is never hidden for being far away.
  endWithin(rows, from, owner, rows.length) ??
  endWithin(
    rows,
    from,
    owner,
    Math.min(rows.length, Math.max(from, 0) + scanRows)
  ) ??
  Math.max(from, 0);

const shortName = 4;

// A row below a sign-off that holds nothing but the sender's names: "Kind regards" and
// "Ada" are a signature without any contact.
const signs = (row: string, owner: Owner) => {
  const words = lettersOf(plainLine(row));

  return (
    words.length > 0 &&
    words.length <= shortName &&
    !/[\p{N}@]/u.test(row) &&
    words.every((word) => owner.person.has(word))
  );
};

// Where a signed block without contacts ends: below the sign-off and the one name row under
// it. A second name row can be typed.
const signedEnd = (rows: readonly BlockRow[], at: number, owner: Owner) =>
  at + 1 < rows.length && signs(rows[at + 1].text, owner) ? at + 2 : at + 1;

/**
 * The rows of a block that are certainly the sender's card, as indexes into `rows`, or
 * nothing when the block has no such core. A sign-off that only thanks stays out of it:
 * "Thanks" above a card is as often the answer.
 */
export const signatureCore = (
  rows: readonly BlockRow[],
  owner: Owner,
  above: LineAbove
): readonly [number, number] | undefined => {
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
    anchor.signed && thanks.test(plainLine(rows[anchor.at].text))
      ? anchor.at + 1
      : anchor.at;

  // A logo or a rule on top of the card belongs to it, and so does the name that the sender
  // signs with above them.
  while (!anchor.signed && start > 0) {
    const { text } = rows[start - 1];

    if (signs(text, owner)) {
      // Their first name, as the card spells it: the family name alone can be a word of
      // the answer.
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

  // A block without a closing row is hidden as a whole. One that is longer than the rows
  // read for a closing row may hold one in its middle, so it stays visible.
  if (closed === start) {
    return end - start > scanRows ? start : end;
  }

  return closed;
};
