// Which rows of a card the layout pass can account for. A score only says that a block looks
// like a card; to hide it from agents, every row in it must say what it is: who the sender is,
// how to reach them, where they sit, the company's register details, or a logo or rule. A row
// that none of these explains may be something the author typed into the card.
import { lineFeatures } from "./layout-features.ts";
import {
  isClosing,
  isContactLabel,
  isDialWord,
  isFooterParagraph,
  isOfficeLabel,
  isRegisterField,
  rowObjection,
} from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";

const maxRow = 400;
const placeholder = "\u0000";

// A placeholder for a contact target that a cell no longer shows; a private-use character.
const target = "\uE010";

// An angled target may hold parentheses, as rewritten tracking links do.
const markdownLink =
  /!?\[(?<label>[^\][\n]*)\]\((?:<(?<angled>[^<>\n]*)>|(?<href>[^()<>\s]+))(?: "[^"\n]*")?\)/gu;

const profileHost =
  /(?:^|\.)(?:bsky|facebook|github|instagram|linkedin|mastodon|threads|tiktok|twitter|x|xing|youtube)\.[a-z]{2,}$/iu;

const cellSeparator = /\s+(?:[│|｜·•‣▪●]|\/\/|[–—-]|l)\s+|\s{3,}|\t|[,;]\s+/u;

const mailbox =
  /(?<![\p{L}\p{N}._%+'-])[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;

const webAddress = /(?:https?:\/\/|www\.)[^\s<>()[\]]+/giu;

const host =
  /(?<![\p{L}\p{N}@.-])(?:[a-z\d][a-z\d-]*\.)+[a-z]{2,10}(?:\/[^\s<>()[\]]*)?(?![\p{L}\p{N}@])/gu;

const number = /(?:\+\s?|00|\()?\d[\d\s()./–-]{4,22}\d/gu;

// A register number or a register field of the company, such as "HRB 12345", "Amtsgericht
// Ulm" or "Registered seat: Munich".
const registerCell =
  /^(?:(?:HR[AB]|GnR|PR|VR)(?:\s?-?Nr\.?)?\s?\d{1,6}(?:\s?[A-Z]{1,2})?|(?:amtsgericht|registergericht|handelsregister|commercial register|register court|court of registration|registered (?:seat|office)|company (?:no\.?|number)|sitz(?: der gesellschaft)?|firmensitz)(?:(?:\s*[:：]\s*|\s+)[\p{Lu}\d][^,;]*)?)$/iu;

const usZip = /^\p{Lu}{2} \d{5}(?:-\d{4})?$/u;
const ukPostcode = /^\p{Lu}{1,2}\d[\p{Lu}\d]? ?\d\p{Lu}{2}$/u;

const fieldLabel =
  /^(?<name>\p{L}[\p{L}\p{M}.\-/ ]{0,24}?)\s?[:：]\s*(?<value>\S.*)$/u;

const fieldPunctuation = /[\s:：.,/|()]+/u;

// A link leads to a profile or to the top of a site, as a card's links do. A deeper path or a
// query, such as an invoice or a portal login, belongs to the message. A link to an
// attachment or an anchor, such as a logo, leads nowhere.
const plainTarget = (href: string, bare = false) => {
  if (!(bare || /^(?:https?:\/\/|www\.)/iu.test(href))) {
    return true;
  }

  const absolute = /^https?:\/\//iu.test(href) ? href : `https://${href}`;

  if (!URL.canParse(absolute)) {
    return false;
  }

  const { hostname, pathname, search } = new URL(absolute);
  const segments = pathname.split("/").filter(Boolean);

  return profileHost.test(hostname) || (!search && segments.length <= 1);
};

// The visible text of a row. A link whose label shows an address, a number or a place speaks
// for itself, and the card rules compare a shown mailbox or number with its target; any other
// link becomes a contact placeholder when it leads to a profile or the top of a site.
// `undefined` when such a link leads into content, unless the row is nothing but links, as a
// row of profile icons is.
const visibleRow = (row: string) => {
  let plain = true;
  let links = 0;

  const text = row.replaceAll(
    markdownLink,
    (match: string, label: string, angled?: string, bare?: string) => {
      const href = angled ?? bare ?? "";

      if (match.startsWith("!") || !/^(?:https?:\/\/|www\.)/iu.test(href)) {
        return " ";
      }

      const words = label.replaceAll(/[*_\\]/gu, "").trim();

      links += 1;

      // A link without a label is an image whose markup was dropped.
      if (!words) {
        return " ";
      }

      if (/[@.\d]/u.test(words)) {
        return words;
      }

      plain &&= plainTarget(href);

      return ` ${target} `;
    }
  );

  const rest = text.replaceAll(/[*_\\]/gu, "").trim();

  const icons =
    links >= 2 && !/[\p{L}\p{N}]/u.test(row.replaceAll(markdownLink, ""));

  return plain || icons ? rest : undefined;
};

// A phone number counts as a channel in international form or under a dial word.
const dialled = (value: string, before: string) => {
  const digits = value.replaceAll(/\D/gu, "").length;

  if (digits < 6 || digits > 15) {
    return false;
  }

  if (/^(?:\+|00|\()/u.test(value)) {
    return true;
  }

  const words = before
    .replaceAll(target, " ")
    .split(fieldPunctuation)
    .filter(Boolean);

  return words.length > 0 && words.every((word) => isDialWord(word));
};

// A cell of mailboxes, web addresses and phone numbers, each with at most a contact label.
const contactCell = (cell: string) => {
  let found = false;
  let unexplained = false;

  let rest = cell.replaceAll(mailbox, () => {
    found = true;

    return target;
  });

  rest = rest.replaceAll(webAddress, (match) => {
    found = true;
    unexplained ||= !plainTarget(match, true);

    return target;
  });

  rest = rest.replaceAll(host, (match) => {
    found = true;
    unexplained ||= !plainTarget(match, true);

    return target;
  });

  let start = 0;

  rest = rest.replaceAll(number, (match, offset: number, whole: string) => {
    found = true;
    unexplained ||= !dialled(match, whole.slice(start, offset));
    start = offset + match.length;

    return target;
  });

  const words = rest
    .replaceAll(target, " ")
    .split(fieldPunctuation)
    .filter(Boolean);

  return (
    (found || rest.includes(target)) &&
    !unexplained &&
    (words.length === 0 || isContactLabel(words.join(" ")))
  );
};

// A name, a role or a company: a few words without a number.
const identityCell = (cell: string) => {
  const f = lineFeatures(cell, 0);

  if (f.digits > 0 || f.question || f.exclamation) {
    return false;
  }

  return (
    f.nameLike ||
    f.titleLike ||
    (f.words <= 4 && /^[\p{Lu}\p{Lo}]/u.test(cell) && !f.endsSentence)
  );
};

const placeCell = (cell: string, postalNear: boolean) => {
  const f = lineFeatures(cell, 0);

  return (
    f.postal ||
    usZip.test(cell) ||
    ukPostcode.test(cell) ||
    (f.street && postalNear && !/\p{L}\.?\s+\d{4}/u.test(cell))
  );
};

const cellsOf = (value: string) =>
  value
    .split(cellSeparator)
    .map((cell) => cell.trim().replace(/[,;]$/u, ""))
    .filter(Boolean);

const valueCell = (cell: string, postalNear: boolean) =>
  cell === target ||
  contactCell(cell) ||
  placeCell(cell, postalNear) ||
  identityCell(cell);

// "Tel.: …", "Managing director: …" or "NORTH: Mill Lane 12 l 40210 Northport l T: …".
const fieldCell = (name: string, value: string, postalNear: boolean) => {
  if (isRegisterField(name, value)) {
    return true;
  }

  if (isContactLabel(name)) {
    return contactCell(`${name} ${value}`) || contactCell(value);
  }

  return (
    isOfficeLabel(name) &&
    cellsOf(value).every((cell) => valueCell(cell, postalNear))
  );
};

const explainedCell = (cell: string, postalNear: boolean) => {
  if (registerCell.test(cell)) {
    return true;
  }

  const field = fieldLabel.exec(cell)?.groups;

  // "https://…" is an address, not a label and its value.
  if (field && !field.value.startsWith("//")) {
    return fieldCell(field.name, field.value, postalNear);
  }

  return valueCell(cell, postalNear);
};

/**
 * Whether a card row says what it is: identity, a contact channel, a postal or office
 * address, a register or legal row, or a logo or rule. A street counts only in a card with a
 * postal code, `postalNear`, so "Order 4711" does not pass as one.
 */
export const explainedRow = (raw: string, postalNear: boolean) => {
  const row = raw.trim();

  if (!row) {
    return true;
  }

  if (row === placeholder || row.length > maxRow || rowObjection(row)) {
    return false;
  }

  const f = lineFeatures(row, 0);

  if (
    f.rule ||
    (f.image && !/[\p{L}\p{N}]/u.test(f.text)) ||
    isFooterParagraph([row]) ||
    isClosing(plainLine(row))
  ) {
    return true;
  }

  const text = visibleRow(row.replace(/^[\s>]+/u, ""));

  return (
    text !== undefined &&
    cellsOf(text).every((cell) => explainedCell(cell, postalNear))
  );
};

/** Whether a block of rows names a postal code, which lets a street count as an address. */
export const hasPostalCode = (rows: readonly string[]) =>
  rows.some((row) => {
    const text = row.length > maxRow ? "" : (visibleRow(row.trim()) ?? "");

    return cellsOf(text).some(
      (cell) =>
        lineFeatures(cell, 0).postal ||
        usZip.test(cell) ||
        ukPostcode.test(cell) ||
        /\b\p{Lu}{2} \d{5}(?:-\d{4})?\b/u.test(cell)
    );
  });
