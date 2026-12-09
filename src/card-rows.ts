// Which rows of a card the layout pass can account for. A score only says that a block looks
// like a card; to hide it from agents, every row in it must say what it is: who the sender is,
// how to reach them, where they sit, the company's register details, or a logo or rule. A row
// that none of these explains may be something the author typed into the card.
import { lineFeatures } from "./layout-features.ts";
import { registrableDomain } from "./mail-domain.ts";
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

// The legal form of a company, which makes a row of its name part of the legal footer.
const legalForm =
  /(?:^|[\s,])(?:GmbH|mbH|AG|KG|KGaA|OHG|GbR|UG|eG|e\.\s?K\.|e\.\s?V\.|Ltd\.?|LTD|Limited|LLC|LLP|Inc\.?|Corp\.?|PLC|plc|S\.?A\.?S?|SARL|S\.?r\.?l\.?|S\.?p\.?A\.?|S\.?L\.?|B\.?V\.?|N\.?V\.?|Oy|AB|A\/S|AS|ApS|s\.r\.o\.|sp\. z o\.o\.)$/u;

// A section of a profile site that holds posts or events rather than a profile.
const profileContent = /^(?:posts?|pulse|feed|events?|status|watch|p|reel)$/iu;

// A language version or a page of the company's legal details is the top of its site.
const siteRoot =
  /^(?:[a-z]{2}(?:[-_][a-z]{2})?|index\.html?|impressum|imprint|legal|datenschutz|privacy|kontakt|contact)$/iu;

/** The sites a card may link to: the sender's domain and the card's own website. */
export type CardSites = ReadonlySet<string>;

// A link leads to a profile or to the top of a site, as a card's links do. A deeper path or a
// query, such as an invoice or a portal login, belongs to the message. A link to an
// attachment or an anchor, such as a logo, leads nowhere. With `sites`, the top of a site
// counts only on the card's own site or the sender's domain.
const plainTarget = (href: string, bare = false, sites?: CardSites) => {
  if (!(bare || /^(?:https?:\/\/|www\.)/iu.test(href))) {
    return true;
  }

  const absolute = /^https?:\/\//iu.test(href) ? href : `https://${href}`;

  if (!URL.canParse(absolute)) {
    return false;
  }

  const { hostname, pathname, search } = new URL(absolute);
  const segments = pathname.split("/").filter(Boolean);

  if (!sites) {
    return profileHost.test(hostname) || (!search && segments.length <= 1);
  }

  if (search) {
    return false;
  }

  if (profileHost.test(hostname)) {
    return segments.length <= 2 && !profileContent.test(segments[0] ?? "");
  }

  const domain = registrableDomain(hostname);

  return (
    domain !== undefined &&
    sites.has(domain) &&
    segments.length <= 1 &&
    segments.every((segment) => siteRoot.test(segment))
  );
};

// The visible text of a row. A link whose label shows an address, a number or a place speaks
// for itself, and the card rules compare a shown mailbox or number with its target; any other
// link becomes a contact placeholder when it leads to a profile or the top of a site.
// `undefined` when such a link leads into content, unless the row is nothing but links, as a
// row of profile icons is.
const visibleRow = (row: string, sites?: CardSites) => {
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

      plain &&= plainTarget(href, false, sites);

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

type CellKind = "contact" | "identity" | "legal" | "place";

/** What the cells of a card row name. A rule, a logo or a sign-off names nothing. */
export interface CardRow {
  kinds: Set<CellKind>;
  /** An identity cell is only a few words, not a capitalized name, role or company. */
  looseIdentity: boolean;
  /** The row is one phone number without a label. */
  bareNumber: boolean;
  /** A phone number in the row. */
  phone: boolean;
  /** A mailbox outside the card's sites. */
  foreignMail: boolean;
  /** A street without a postal code. */
  street: boolean;
  /** A labelled office, one of several that a card can list. */
  office: boolean;
}

interface RowContext {
  postalNear: boolean;
  sites?: CardSites;
}

const emptyRow = (): CardRow => ({
  bareNumber: false,
  foreignMail: false,
  kinds: new Set(),
  looseIdentity: false,
  office: false,
  phone: false,
  street: false,
});

// A cell of mailboxes, web addresses and phone numbers, each with at most a contact label.
const contactCell = (cell: string, context: RowContext, row: CardRow) => {
  const { sites } = context;
  let found = false;
  let unexplained = false;
  let channels = 0;
  let numbers = 0;

  let rest = cell.replaceAll(mailbox, (match) => {
    const domain = registrableDomain(match.slice(match.indexOf("@") + 1));

    found = true;
    channels += 1;
    row.foreignMail ||= sites !== undefined && !(domain && sites.has(domain));

    return target;
  });

  rest = rest.replaceAll(webAddress, (match) => {
    found = true;
    channels += 1;
    unexplained ||= !plainTarget(match, true, sites);

    return target;
  });

  rest = rest.replaceAll(host, (match) => {
    found = true;
    channels += 1;
    unexplained ||= !plainTarget(match, true, sites);

    return target;
  });

  let start = 0;

  rest = rest.replaceAll(number, (match, offset: number, whole: string) => {
    found = true;
    numbers += 1;
    unexplained ||= !dialled(match, whole.slice(start, offset));
    start = offset + match.length;

    return target;
  });

  const words = rest
    .replaceAll(target, " ")
    .split(fieldPunctuation)
    .filter(Boolean);

  const explained =
    (found || rest.includes(target)) &&
    !unexplained &&
    (words.length === 0 || isContactLabel(words.join(" ")));

  if (explained) {
    row.kinds.add("contact");
    row.phone ||= numbers > 0;
    row.bareNumber = numbers === 1 && channels === 0 && words.length === 0;
  }

  return explained;
};

// Short words that join the capitalized words of a role or a company, as in "Head of Sales".
const connector =
  /^(?:of|for|and|für|und|des|do|von|van|de|der|den|del|della|di|da|dos|du|la|le|y|e|et|zu|zur)$/iu;

const identityWord = /[\p{L}\p{M}][\p{L}\p{M}'’.-]*/gu;

// A name, a role or a company: a few words without a number. Capitalized words, joined by
// short words such as "of", name one; other words may only stand directly under the name.
const identityCell = (cell: string, row: CardRow) => {
  const f = lineFeatures(cell, 0);

  if (f.digits > 0 || f.question || f.exclamation) {
    return false;
  }

  // An escaped ampersand, as in "Quarry &amp; Stone", joins two names.
  const words = cell.replaceAll(/&[a-z]+;?/gu, " ").match(identityWord) ?? [];

  const capitalized =
    !f.endsSentence &&
    words.length > 0 &&
    words.length <= 6 &&
    words.every(
      (word) => /^[\p{Lu}\p{Lo}]/u.test(word) || connector.test(word)
    );

  const loose =
    f.nameLike ||
    f.titleLike ||
    (f.words <= 4 && /^[\p{Lu}\p{Lo}]/u.test(cell) && !f.endsSentence);

  if (!(capitalized || loose)) {
    return false;
  }

  row.kinds.add(legalForm.test(cell) ? "legal" : "identity");
  row.looseIdentity ||= !capitalized;

  return true;
};

const placeCell = (cell: string, context: RowContext, row: CardRow) => {
  const f = lineFeatures(cell, 0);

  const postal = f.postal || usZip.test(cell) || ukPostcode.test(cell);

  const street =
    !postal &&
    f.street &&
    context.postalNear &&
    !/\p{L}\.?\s+\d{4}/u.test(cell);

  if (postal || street) {
    row.kinds.add("place");
    row.street ||= street;
  }

  return postal || street;
};

const cellsOf = (value: string) =>
  value
    .split(cellSeparator)
    .map((cell) => cell.trim().replace(/[,;]$/u, ""))
    .filter(Boolean);

const valueCell = (cell: string, context: RowContext, row: CardRow) => {
  if (cell === target) {
    row.kinds.add("contact");

    return true;
  }

  return (
    contactCell(cell, context, row) ||
    placeCell(cell, context, row) ||
    identityCell(cell, row)
  );
};

// "Tel.: …", "Managing director: …" or "NORTH: Mill Lane 12 l 40210 Northport l T: …".
const fieldCell = (
  name: string,
  value: string,
  context: RowContext,
  row: CardRow
) => {
  if (isRegisterField(name, value)) {
    row.kinds.add("legal");

    return true;
  }

  if (isContactLabel(name)) {
    const explained =
      contactCell(`${name} ${value}`, context, row) ||
      contactCell(value, context, row);

    // A number under its label is no bare number.
    row.bareNumber = false;

    return explained;
  }

  row.office = isOfficeLabel(name);

  return (
    row.office && cellsOf(value).every((cell) => valueCell(cell, context, row))
  );
};

const explainedCell = (cell: string, context: RowContext, row: CardRow) => {
  if (registerCell.test(cell)) {
    row.kinds.add("legal");

    return true;
  }

  const field = fieldLabel.exec(cell)?.groups;

  // "https://…" is an address, not a label and its value.
  if (field && !field.value.startsWith("//")) {
    return fieldCell(field.name, field.value, context, row);
  }

  return valueCell(cell, context, row);
};

/**
 * What a card row says it is: identity, a contact channel, a postal or office address, a
 * register or legal row, or a logo or rule; `undefined` when it says none of these. A street
 * counts only in a card with a postal code, `postalNear`, so "Order 4711" does not pass as
 * one. With `sites`, a link counts only to the top of the card's own site or the sender's
 * domain, or to a profile.
 */
export const cardRow = (
  raw: string,
  postalNear: boolean,
  sites?: CardSites
): CardRow | undefined => {
  const row = raw.trim();
  const described = emptyRow();

  if (!row) {
    return described;
  }

  if (row === placeholder || row.length > maxRow || rowObjection(row)) {
    return;
  }

  const f = lineFeatures(row, 0);

  if (
    f.rule ||
    (f.image && !/[\p{L}\p{N}]/u.test(f.text)) ||
    isClosing(plainLine(row))
  ) {
    return described;
  }

  if (isFooterParagraph([row])) {
    described.kinds.add("legal");

    return described;
  }

  const text = visibleRow(row.replace(/^[\s>]+/u, ""), sites);
  const cells = text === undefined ? [] : cellsOf(text);
  const context = { postalNear, sites };

  if (
    text === undefined ||
    !cells.every((cell) => explainedCell(cell, context, described))
  ) {
    return;
  }

  described.bareNumber &&= cells.length === 1;

  return described;
};

/** A card row that names nothing: a blank row, a rule, a logo or a sign-off. */
export const blankCardRow = emptyRow;

/** Whether a card row says what it is; see `cardRow`. */
export const explainedRow = (
  raw: string,
  postalNear: boolean,
  sites?: CardSites
) => cardRow(raw, postalNear, sites) !== undefined;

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
