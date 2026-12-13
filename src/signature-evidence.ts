import { canonicalAddress } from "./contact-key.ts";
import { onDomain, organizationDomain, roleMailbox } from "./mail-domain.ts";
import { registerRow } from "./register-row.ts";
import { signatureLinkText } from "./signature-links.ts";
import {
  hasLocalizedClosing,
  hasLocalizedLegalHeading,
} from "./signature-vocabulary.ts";

// Vocabulary names supporting roles. A keyword never supplies a contact channel.
const closing =
  /^(?:(?:danke und |viele |liebe |beste |freundliche |herzliche )?gr(?:uß|üße|uss|üsse)|(?:und )?mit (?:den |den aller)?(?:besten|freundlichen|herzlichen) gr[üu](?:ß|ss)en)[,!.]?$/iu;

const namedClosing =
  /^(?:Grüße,\s+\p{Lu}[\p{L}\p{M}'’-]*(?: +\p{Lu}[\p{L}\p{M}'’-]*)?|[\p{Script=Hangul}]{2,6}\s+(?:올림|드림))[,.]?$/u;

export const isClosing = (line: string) =>
  line.length <= 80 &&
  (closing.test(line) || namedClosing.test(line) || hasLocalizedClosing(line));

// People mix up the endings, as in "Freundlichen Grüßen" or "Mit freundliche Grüße".
const looseClosing =
  /^(?:(?:danke und )?(?:viele|liebe|beste|freundliche|herzliche)[nr]? gr(?:uß|üßen?|uss|üssen?)|mit (?:vielen|lieben?|besten?|freundliche[nm]?|herzliche[nm]?) gr[üu](?:ß|ss)(?:en?)?)[,!.]?$/iu;

// Common abbreviated sign-offs used directly above a card; only the layout pass uses them
// so they can fold a card without ever hiding text.
const shortSignOff =
  /^(?:lg|vg|bg|mfg|br|kr|cdlt|un saludo|un saluto|groet|pzdr)[,!.]?$/iu;

/**
 * A sign-off for the layout pass, which keeps what it finds visible. The card rules hide a card
 * below a closing, so they only take the exact forms of `isClosing`.
 */
export const isSignOff = (line: string) =>
  isClosing(line) ||
  (line.length <= 80 && (looseClosing.test(line) || shortSignOff.test(line)));

const legalField =
  /^(?:registergericht|amtsgericht|(?:vertretungsberechtigter? )?geschäftsführ(?:er(?:in)?|ung)|registered office|company registration|confidential(?:ity)?(?: notice| correspondence)|siège social|domicilio social|siedziba)(?<colon>\s*[:：])?(?:[ .,]|$)/iu;

// A register field lists names, places and numbers. A lowercase word after the label
// belongs to a sentence about the company: "Geschäftsführung: Freigabe erteilt".
const legalProse =
  /(?:^|\s)(?!(?:und|and|et|von|van|der|den|des|de|in|of|no|nr)[\s.,])\p{Ll}{3,}/u;

// A notice label, and the labels of the registered address.
const noticeField = /^confidential/iu;
const englishRequest = /\b(?:please|kindly)\b/iu;

const addressField =
  /^(?:registered office|company registration|siège social|domicilio social|siedziba)/iu;

const isLegalField = (label: string) => {
  const match = legalField.exec(label);

  if (
    match === null ||
    (noticeField.test(label) && englishRequest.test(label))
  ) {
    return false;
  }

  const value = label.slice(match[0].length);

  if (!legalProse.test(value)) {
    return true;
  }

  // Below a colon, prose still belongs to a notice, to an address with its number, and to a
  // field that holds a register row: "…, entered under HRB 4711" or names with a clause on
  // how they represent the company. Without one of these it is a sentence.
  return (
    match.groups?.colon !== undefined &&
    (noticeField.test(label) ||
      (addressField.test(label) && /\d/u.test(value)) ||
      registerRow.test(label))
  );
};

const noticeLink =
  /\[(?:[*_]*(?:datenschutz(?:hinweis|erklärung)|privacy polic|politique de confidentialité|política de privacidad|allgemeine[nr]? (?:geschäfts|einkaufs)bedingungen|terms and conditions))[^\]\n]{0,48}\]/iu;

const taxLabel =
  /^(?:steuernummer|umsatzsteuer[ -]?(?:id|identifikationsnummer)|ust[.-]?id|vat(?: id| number)?|n° de tva|cif|nif|nip)\s*:\s*/iu;

// The number holds digits and capitals only: "Steuernummer: 12/345 stimmt nicht" is a
// sentence.
const taxValue = /^[\p{Lu}\d][\d\p{Lu} ./-]{3,30}$/u;

const taxId = {
  test: (label: string) => {
    const match = taxLabel.exec(label);

    return match !== null && taxValue.test(label.slice(match[0].length));
  },
};

const noticeIntro =
  /^(?:bitte beachten sie unsere|die informationen zur datenverarbeitung|please refer to our|please (?:read|see) our)\b/iu;

export const standaloneImage =
  /^(?:!\[[^\][\n]*\]\([^)\n]+\)|\[cid:[^\]\n]+\])$/iu;

const identity =
  /^(?:\p{Lu}[\p{L}\p{M}’'-]*(?: +(?:\p{Lu}[\p{L}\p{M}’'-]*|de|van|von|da)){0,4}|\p{Lo}[\p{Lo}\p{M}’'·-]*(?: +\p{Lo}[\p{Lo}\p{M}’'·-]*){0,3})$/u;

const ornamentalRule = /^(?:[─━═_=-]{3,80}|[✦✧◆◇•·](?:\s*[✦✧◆◇•·]){2,24})$/u;

// A spaced separator can join a person's name and role on one visual line.
export const identityLine = (line: string) => {
  if (line.length > 80) {
    return false;
  }

  if (identity.test(line)) {
    return true;
  }

  if (!/[│|｜·•]/u.test(line)) {
    return false;
  }

  const [name, role, extra] = line.split(/(?<!\s)\s+[│|｜·•]\s+/u, 3);

  return (
    role !== undefined &&
    extra === undefined &&
    /^[\p{L}\p{M}][\p{L}\p{M} '-]{0,40}$/u.test(role) &&
    identity.test(name)
  );
};

const mailbox =
  /(?:^|[\s<([:|])(?<address>[\p{L}\p{M}\d._%+'-]+@[\p{L}\p{M}\d.-]+\.\p{L}[\p{L}\p{M}]+)/iu;

const website = /(?:^|[\s([<|])(?:https?:\/\/|www\.)/iu;

const domesticPhoneLabel =
  /^(?:t[eé]l(?:efon|éphone|ephone)?|fon|phone|mobile?|fax)\s*(?:\.\s*:|[.: ])\s*/iu;

const sentence = /[?!。！？]|[.!]\s*$|[:：]$/u;

// A role or department never asks for anything.
const cardRequest =
  /(?:^|[^\p{L}])(?:bitte[nt]?|please|kindly|veuillez|merci de|s['’]il vous pla[iî]t|por favor|per favore|per cortesia|alstublieft|a\.u\.b|graag|gelieve|rückruf|call ?back|urgent|dringend|asap)(?=[^\p{L}]|$)/iu;

const socialHeading =
  /^(?:follow us|social media|suivez-nous|síguenos|folgen sie uns)\s*[:：]$/iu;

const profileLink =
  /^(?<label>[a-z\d-]{1,32})\s+https?:\/\/(?:www\.)?\k<label>\.[a-z]{2,}(?:\/[^\s]*)?$/iu;

// Mail gateways can rewrite the href while retaining the platform name.
const namedProfileLink =
  /^(?:bluesky|facebook|instagram|linkedin|mastodon|tiktok|xing|youtube)\s+https?:\/\/[^\s]+$/iu;

const isProfileLink = (line: string) =>
  profileLink.test(line) || namedProfileLink.test(line);

// A postal code and town, which can name a district after a slash or in parentheses.
const postalLocality =
  /^(?:\p{Lu}{1,2}-)?\d{4,6}\s+\p{L}[\p{L}\p{M}’'./-]*(?: +\(?\p{L}[\p{L}\p{M}’'./-]*\)?){0,3}$/u;

const streetAndLocality =
  /^(?:\p{L}[\p{L}\p{M}.'’-]* +){1,6}\d{1,5}[a-z]? +(?:\/\/|[│|·•]) +(?<locality>[^() ][^()]*?)(?:(?<! ) +\([\p{L}\p{M} .’'-]{1,48}\))?$/iu;

const horizon = 60;
const maxLine = 2048;

interface Candidate {
  start: number;
  end: number;
  anchor: "closing" | "decoration" | "name";
  name: boolean;
  senderAddress?: string;
  senderMatch: boolean;
  foreignMail: boolean;
  needsOwner: boolean;
  spacedName: boolean;
  legal: boolean;
  joinedAddress?: boolean;
  profiles?: boolean;
  mail: boolean;
  web: boolean;
  phone: boolean;
  rows: number;
  lastContact: number;
}

const confirmed = (card: Candidate, known = false) => {
  const count = Number(card.mail) + Number(card.web) + Number(card.phone);

  return (
    card.name &&
    count >= 2 &&
    (!card.joinedAddress || card.senderMatch) &&
    !card.foreignMail &&
    (known ||
      card.senderMatch ||
      (card.anchor === "closing" && !card.needsOwner))
  );
};

// Referral headings introduce other people's contact information.
const referral = [
  /^(?:bitte\s+(?:rufen|ruf|kontaktier|wende)|(?:ihr|dein|euer)\s+ansprechpartner\b|(?:please\s+)?(?:call|contact)\s+(?:the|our)\b|(?:veuillez\s+)?contactez\s+|(?:por favor[, ]+)?contacte\s+)/iu,
  /\b(?:contact (?:this|the following|our supplier)|(?:their|her|his) contact details|(?:the following|the selected) contact)\b/iu,
  /\b(?:kontaktdaten (?:von|unser)|(?:seine|ihre|deren) kontaktdaten|(?:ses|leurs) coordonnées|coordonnées (?:du|de notre)|datos de contacto de)\b/iu,
  /(?:对方|對方)的(?:联系方式|聯絡方式)|(?:担当者|先方)の連絡先/u,
];

/** A heading that refers to other people's contact details, as opposed to the sender's own. */
export const isReferral = (line: string) =>
  referral.some((pattern) => pattern.test(line.slice(-240)));

const introducedCard = (line: string) =>
  /[:：]$/u.test(line) || isReferral(line);

const findAnchor = (
  raw: string,
  previous: string,
  separated: boolean,
  at: number,
  images?: ReadonlySet<string>,
  senderAddress?: string
): Candidate | undefined => {
  if (!previous || raw.length > maxLine) {
    return;
  }

  const label = raw.replaceAll(/[*_]/gu, "").trim();
  const signoff = isClosing(label);

  const decorated =
    standaloneImage.test(raw) || images?.has(raw) || ornamentalRule.test(raw);

  const name = identityLine(label);

  if (
    (signoff ||
      (senderAddress &&
        (decorated || (separated && name)) &&
        !/[?？]$/u.test(previous) &&
        !isClosing(previous))) &&
    !introducedCard(previous)
  ) {
    const layout = decorated ? "decoration" : "name";

    return {
      anchor: signoff ? "closing" : layout,
      end: at,
      foreignMail: false,
      lastContact: 0,
      legal: false,
      mail: false,
      name: namedClosing.test(label) || (name && !signoff),
      needsOwner: false,
      phone: false,
      rows: 0,
      senderAddress,
      senderMatch: false,
      spacedName: false,
      start: at,
      web: false,
    };
  }
};

const containsTarget = (
  lines: readonly string[],
  start: number,
  end: number
) => {
  for (let i = end - 1; i >= start; i -= 1) {
    const line = lines[i];

    if (line.length <= maxLine && /[@＠]|:\/\/|：／／|www[.．]/iu.test(line)) {
      return true;
    }
  }

  return false;
};

const isLegalNotice = (label: string, raw: string) =>
  !/[?？]/u.test(label) &&
  (hasLocalizedLegalHeading(label) ||
    taxId.test(label) ||
    isLegalField(label) ||
    (noticeIntro.test(label) && noticeLink.test(raw)));

const contactIcon = /^(?:[☎☏✆📞📱✉📧📨📩🌐🔗]\uFE0F?)\s*/u;
const phoneIcon = /^[☎☏✆📞📱]/u;
const webTarget = /(?:https?:\/\/|www\.)[^\s<>)]*/giu;
const markdownLink = /\[(?<label>[^\][\n]*)\]\(<?(?<href>[^()<>\s]+)>?\)/gu;

const labelWord =
  /^(?:e[ -]?mail(?: address)?|mail|work email|courriel|adresse (?:mail|électronique)|البريد(?: الإلكتروني)?|إيميل|ایمیل|البريد الالكتروني|ईमेल|संपर्क|メール(?:アドレス)?|電郵|邮箱|郵箱|website|site(?: web)?|web(?:site)?|webseite|homepage|الموقع(?: الإلكتروني)?|ウェブサイト|ホームページ|公式サイト|[ew])[:.]?$/iu;

const phoneWord =
  /^(?:call|tel|phone|mobile?|fax|t[eé]l[eé]phone|telefon|t[eé]l|هاتف|الهاتف|الجوال|تلفن|電話(?:番号)?|携帯(?:電話)?|电话|手机|移动电话|[mt])[:：.]?$/iu;

const dialString = /(?:\+|\()?\p{Nd}[\p{Nd} ()./-]*\p{Nd}/u;

const contactText = (raw: string) => {
  const width = /[\u3000\uFF01-\uFFEF]/u.test(raw)
    ? raw.normalize("NFKC")
    : raw;

  return width.replaceAll(/[\u061C\u200E\u200F\u2066-\u2069]/gu, "");
};

const phoneField = (raw: string) => {
  if (!/\p{Nd}/u.test(raw)) {
    return;
  }

  const icon = phoneIcon.test(raw);

  const label = raw
    .replace(contactIcon, "")
    .replace(/^\*{1,2}(?<label>[^*]{1,30})\*{1,2}(?=\s|:)/u, "$<label>");

  const uri = /^(?:(?<label>[\p{L}\p{M}'-]+) )?tel:/iu.exec(label);

  if (uri?.groups?.label && !phoneWord.test(uri.groups.label)) {
    return;
  }

  const value = uri
    ? label.slice(uri[0].length)
    : label.replace(domesticPhoneLabel, "");

  const match = dialString.exec(value);

  if (!match) {
    return;
  }

  const digits = match[0].replaceAll(/[^\p{Nd}]/gu, "").length;
  const rest = value.slice(0, match.index).trim();
  const labelled = icon || uri !== null || value !== label;

  if (
    digits < (labelled ? 6 : 7) ||
    digits > 15 ||
    value.slice(match.index + match[0].length).trim()
  ) {
    return;
  }

  // Bare numbers require an international prefix or a parenthesized area code.
  if (!labelled && !/^[+(]/u.test(match[0])) {
    return;
  }

  if (rest && !(phoneWord.test(rest) && (icon || /[:：]$/u.test(rest)))) {
    return;
  }

  return match[0];
};

// Split compact card rows before combining their channels. Every cell must look
// like a contact field, so prose after a valid link remains authored content.
const contactField = (raw: string, profiles?: boolean) => {
  const line = raw.replace(contactIcon, "");
  const web = website.test(line);
  const other = web ? line.replaceAll(webTarget, "") : line;

  const mail = other.includes("@")
    ? mailbox.exec(other)?.groups?.address
    : undefined;

  const number = !web && !mail && phoneField(raw);

  if (!(web || mail || number) || /[?？](?:\s|$)/u.test(line)) {
    return;
  }

  if (!number) {
    const residue = (mail ? other.replace(mail, "") : other)
      .replaceAll(/[|/*_\\<>]+/gu, " ")
      .trim();

    if (
      residue &&
      !labelWord.test(residue) &&
      !(profiles && web && isProfileLink(line))
    ) {
      return;
    }
  }

  return { mail, tel: Boolean(number), web };
};

const isSharedOrganizationMailbox = (
  address: string,
  senderAddress: string
) => {
  const orgSite = organizationDomain(senderAddress);

  return (
    Boolean(orgSite) &&
    onDomain(address, orgSite ?? "") &&
    roleMailbox.test(address.split("@")[0])
  );
};

const addContact = (card: Candidate, raw: string) => {
  if (!/[@＠:：+\p{Nd}]|www[.．]/iu.test(raw)) {
    return false;
  }

  // The image pattern backtracks over an unclosed target; rows reach here capped at `maxLine`.
  const visible = contactText(raw).replaceAll(
    /!\[[^\][\n]*\]\([^)\n]*\)/gu,
    ""
  );

  const line = visible.includes("](")
    ? visible.replaceAll(markdownLink, (_, label: string, href: string) =>
        signatureLinkText(label, href)
      )
    : visible;

  let mail = false;
  let senderMatch = false;
  let foreignMail = false;
  let tel = false;
  let web = false;

  for (const cell of line.split(/(?<!\s)\s+(?:[│|·•]|\/\/|\\\|)\s+/u)) {
    const field = contactField(cell.trim(), card.profiles);

    if (!field) {
      return false;
    }

    mail ||= Boolean(field.mail);

    if (field.mail && card.senderAddress) {
      const address = canonicalAddress(field.mail);
      const matches = address === card.senderAddress;

      const shared =
        address !== undefined &&
        isSharedOrganizationMailbox(address, card.senderAddress);

      senderMatch ||= matches;
      foreignMail ||= !(matches || shared);
    }

    tel ||= field.tel;
    web ||= field.web;
  }

  card.senderMatch ||= senderMatch;
  card.foreignMail ||= foreignMail;
  card.mail ||= mail;
  card.phone ||= tel;
  card.web ||= web;

  return true;
};

const isIdentityRow = (raw: string, label: string, card: Candidate) => {
  if (
    card.lastContact ||
    label.length >= 110 ||
    /[@:：]|\bIBAN\b/iu.test(label) ||
    introducedCard(label)
  ) {
    return false;
  }

  if (/\d{4}/u.test(label)) {
    if (!card.name) {
      return false;
    }

    const locality = streetAndLocality.exec(label)?.groups?.locality;

    if (locality && postalLocality.test(locality)) {
      card.joinedAddress = true;

      return true;
    }

    return postalLocality.test(label);
  }

  if (card.name && /^\*[^*\n]{1,60}\*$/u.test(raw)) {
    return true;
  }

  const words = label.split(/\s+/u, 10).length;

  if (sentence.test(label) || words === 10 || cardRequest.test(label)) {
    return false;
  }

  if (card.name && words >= 5 && !identityLine(label)) {
    card.needsOwner = true;
  }

  return true;
};

const possibleIdentity = (
  card: Candidate,
  raw: string,
  label: string,
  name: boolean
) => (card.legal && name) || isIdentityRow(raw, label, card);

const needsOwnerForRow = (card: Candidate, gap: boolean, label: string) =>
  postalLocality.test(label) ||
  (card.name && !card.legal && gap && !card.spacedName);

const appendRow = (
  card: Candidate,
  raw: string,
  at: number,
  gap: boolean,
  images?: ReadonlySet<string>
) => {
  if (raw.length > maxLine) {
    return false;
  }

  const label = raw.replaceAll(/[*_]/gu, "").trim();
  const name = (!card.name || card.legal) && identityLine(label);
  const logo = standaloneImage.test(raw) || images?.has(raw);

  if (!card.rows) {
    card.spacedName = gap;
  }

  if (socialHeading.test(label) && confirmed(card)) {
    card.profiles = true;

    return true;
  }

  // A distant contact row must not lend its channel to the card it ends.
  const contact = { ...card };

  if (isLegalNotice(label, raw)) {
    card.legal = true;
  } else if (!logo && addContact(contact, raw)) {
    if (card.rows - card.lastContact >= 12) {
      return false;
    }

    Object.assign(card, contact);
    card.lastContact = card.rows + 1;
  } else if (!logo && !possibleIdentity(card, raw, label, name)) {
    return false;
  } else if (!logo && needsOwnerForRow(card, gap, label)) {
    // A compact sign-off followed by a new paragraph may introduce another
    // person or an instruction. Require a matching sender before hiding it.
    card.needsOwner = true;
  }

  card.name ||= !card.lastContact && card.rows < 6 && name;
  card.rows += 1;
  card.end = at + 1;

  return true;
};

const forwardedHeading =
  /^(?:[-_ ]*)(?:forwarded message|weitergeleitete nachricht|message transféré|転送メッセージ|الرسالة المعاد توجيهها)(?:[ :：_-]*)$/iu;

const unmarkedAllowed = (
  previous: string,
  signoff: boolean,
  allowed: boolean
) => !introducedCard(previous) && (signoff || allowed);

const advanceCard = (
  card: Candidate,
  raw: string,
  at: number,
  gap: boolean,
  end: number,
  images?: ReadonlySet<string>,
  extension?: (at: number) => number | undefined
) => {
  const after = confirmed(card) ? extension?.(at) : undefined;

  if (after === undefined) {
    return appendRow(card, raw, at, gap, images) ? at + 1 : undefined;
  }

  if (after <= at) {
    return end;
  }

  card.end = Math.min(end, after);

  return card.end;
};

/**
 * How certain a signature section is. A section without evidence is certain.
 *
 * - `sender`: a mailbox match alone, so the contact details may answer the mail. Keep it in
 *   authored text and quotations, and show it as uncertain.
 * - `layout`: the layout pass found a possible card or footer. Its rows were not shown before,
 *   or known rows may be sent as an answer. Treat it exactly like `sender`: keep it in authored
 *   text, show it as uncertain.
 * - `position`: template paragraphs between a card and the history, omitted like the card
 *   itself.
 * - `recurring`: another message of the same sender ends with the same block, it holds
 *   signature elements and it is tied to the sender. Its rows were not shown before, so keep it
 *   in authored text like `layout`. It is more likely a signature than `layout`, and still
 *   inferred.
 */
export type SignatureEvidence = "sender" | "layout" | "position" | "recurring";

/** Whether a signature section stays in the authored text of its message. */
export const keepsAuthoredText = (evidence?: SignatureEvidence) =>
  evidence === "sender" || evidence === "layout" || evidence === "recurring";

interface SignatureRange {
  start: number;
  end: number;
  signatureEvidence?: SignatureEvidence;
  /** End of trailing template paragraphs that only their position attributes to the card. */
  tailEnd?: number;
  /** End of the notices that directly follow the card: the part of the tail that is certain. */
  noticeEnd?: number;
}

// Text between a card and the history is usually part of the same template
// (campaigns, awards, notices). A longer run suggests the card started too early.
const tailLimit = { characters: 1200, paragraphs: 3 };

const linkTarget = /\]\([^()\s]*\)|<?https?:\/\/[^\s<>)]+>?/giu;

// Requests and obligations in German, English, French, Dutch, Spanish,
// Italian and Portuguese, and the German polite imperative.
const tailRequest =
  /[?？]|(?:^|[^\p{L}])(?:bitte[nt]?|please|kindly|veuillez|merci de|il faut|graag|gelieve|alstublieft|moet(?:en)?|por favor|per favore|per cortesia|vi prego|muss|müssen|must|spätestens|uiterlijk|necesit\p{L}*|precis\p{L}*|deve(?:m|n|no)?|debe(?:n|mos)?)(?=[^\p{L}]|$)|(?:^|[.!:]\s+)(?:#\S+\s+)?\p{L}+n\s+sie\b/iu;

// Template text speaks for the organization; a person writing to the
// recipient refers to themselves.
const firstPerson =
  /(?:^|[^\p{L}])(?:ich|mir|mich|mein(?:e[mnrs]?)?|i|me|my|je|j['’]|moi|ik|mij|mijn|yo|mi|mis|io|mio|mia|eu|meu|minha)(?=[^\p{L}]|$)/iu;

const postscriptStart = /^p\.?\s*s\b/iu;

// Unrecognized reply headers or separators can follow in a rich projection.
const historyRow =
  /^(?:(?:von|from|de|da|van|od|an|to|cc|gesendet|sent|date|datum|envoyé|enviado|betreff|subject|objet|asunto)\s*[:：]|[-_*=]{3,}|--.*--$)/iu;

// A paragraph that is only one link asks the recipient to follow it.
const actionLink = /^\[[^\][\n]+\]\(<?[^()\s<>]+>?\)$/u;

const plainRow = (row: string) => row.replaceAll(/^[\s*_\\>]+/gu, "");

// A rule above a legal block decorates it. A rule that ends its paragraph or
// leads to a header can introduce unrecognized history.
const historyRule = (rows: readonly string[], i: number) => {
  const row = plainRow(rows[i]);

  if (!historyRow.test(row)) {
    return false;
  }

  return (
    !/^[-_=*─━═]{3,}$/u.test(row.trim()) ||
    i === rows.length - 1 ||
    historyRow.test(plainRow(rows[i + 1]))
  );
};

export const briefReply = /^[\p{L}\p{M}]{1,16}(?: +[\p{Ll}\p{M}]{1,12})?$/u;

// A sentence introducing another contact is a follow-up, even if its final
// line looks like a field of the preceding card.
const introducesContact = (rows: readonly string[], i: number) => {
  if (!i || !/[.!。！:：]$/u.test(rows[i - 1])) {
    return false;
  }

  const field = contactField(contactText(rows[i]));

  return Boolean(field?.tel || field?.mail);
};

const isTemplateParagraph = (rows: readonly string[]) => {
  if (rows.length === 1 && actionLink.test(rows[0])) {
    return false;
  }

  const text = rows
    .join(" ")
    .replaceAll(linkTarget, "]")
    .replaceAll(/[*_\\]/gu, "")
    .trim();

  return !(
    tailRequest.test(text) ||
    firstPerson.test(text) ||
    postscriptStart.test(text) ||
    isClosing(rows[0]) ||
    rows.some(
      (row, i) =>
        row.length > maxLine ||
        row === "\u0000" ||
        historyRule(rows, i) ||
        introducesContact(rows, i) ||
        forwardedHeading.test(row) ||
        introducedCard(row)
    )
  );
};

// Legal notices and confidentiality disclaimers follow a card at any length. A
// disclaimer pairs message framing and confidentiality with an addressee-restriction
// or misdelivery clause (never an instruction-only clause alone) and a minimum
// length so typed sentences mentioning confidentiality stay authored.
const disclaimer = [
  [
    /\bvertraulich/iu,
    /(?:irrtümlich|fälschlich|versehentlich|\b(?:wenn|falls) sie nicht\b|\bnicht (?:der|die) (?:richtige|beabsichtigte|vorgesehene)|\b(?:nur|ausschließlich) für (?:den|die) (?:\p{L}+ )?(?:adressat|empfänger))/iu,
  ],
  [
    /\bvertrouwelijk/iu,
    /(?:per vergissing|abusievelijk|niet de (?:beoogde )?(?:geadresseerde|ontvanger)|uitsluitend bestemd voor de (?:geadresseerde|ontvanger))/iu,
  ],
  [
    /\bconfidencial/iu,
    /(?:por error|por engano|por erro|no es (?:usted )?el destinatario|não (?:for|é) o destinatário|destinatari[oa] (?:previst|indicad|pretendid)|exclusivamente (?:para|al|ao) (?:uso|destinatário|destinatario))/iu,
  ],
  [
    /\b(?:riservat|confidenzial)/iu,
    /(?:per errore|non (?:è|siete|sei) il destinatario|destinatari(?:o|i) indicat|esclusivamente (?:al|ai|per il) destinatari)/iu,
  ],
  [
    /\bconfidentiel/iu,
    /(?:par erreur|si vous n['’]êtes pas|si vous avez reçu|destinataire (?:prévu|visé|désigné)|(?:exclusivement|uniquement) (?:à l['’]usage|destiné))/iu,
  ],
] as const;

const englishDisclaimerLength = 60;

const englishDisclaimerFrame =
  /\b(?:(?:this|the)\s+(?:e-?mail|mail|message|communication|transmission|information|contents?)|confidentiality notice)\b/iu;

const englishDisclaimerTopic =
  /\b(?:confidential|legally privileged|privileged)\b/iu;

const englishRestriction =
  /\bintended (?:solely|only|exclusively) for (?:the (?:use of the )?(?:named |intended )?)?(?:recipient|addressee|individual|person|entity)\b/iu;

// "If you are not available" and "if you have received the old version"
// refer to the author's business, not to the delivery of this mail.
const englishMisdelivery =
  /\b(?:not the intended (?:recipient|addressee)|if you are not (?:the |an? |its )?(?:named |intended |correct )?(?:recipient|addressee|individual|person|entity)|if you have received (?:it|(?:this|the) (?:e-?mail|message|communication|transmission))|received (?:this|it)(?: [\w-]+){0,2} (?:in error|by mistake))\b/iu;

const polishDisclaimerLength = 80;

const polishDisclaimerFrame =
  /(?:\b(?:niniejsza|ta)\s+(?:wiadomość|korespondencja|informacja)(?!\p{L})|\bnota prawna\b)/iu;

const polishDisclaimerTopic = /\bpoufn[aey]\w*\b/iu;

const polishDisclaimerScope =
  /(?:przeznaczon[ae]\s+wyłącznie dla (?:wskazanego |określonego )?adresat|nie jest(?:eś| pan| pani)? (?:właściwym |wskazanym )?adresat|przez pomyłkę|(?:otrzym\p{L}*|odebr\p{L}*).{0,30}(?:pomyłk|omyłk))/iu;

// Check every polite request, even one after a complete notice. A request
// can concern a misdirected message or set a general policy for delivery.
const misdeliveryAction =
  /^(?:(?:immediately|promptly) )?(?:(?:notify|inform|contact|advise) (?:us|(?:the )?sender)|let us know|(?:delete|destroy|remove|erase) (?:it|(?:this|the) (?:e-?mail|message|communication)|(?:all|any) copies))\b/iu;

const channelPolicy = (request: string) => {
  const [instruction] = request.split(/[.!?;]/u, 1);

  return (
    /^(?:send|submit|transmit|use)\b/iu.test(instruction) &&
    /\b(?:fax|facsimile|post|postal mail|regular mail|courier)\b/iu.test(
      instruction
    ) &&
    /\b(?:correspondence|communications?|messages?|notices?)\b/iu.test(
      instruction
    ) &&
    /\b(?:deadlines?|time[- ]sensitive|urgent|time limits?|legally binding)\b/iu.test(
      instruction
    )
  );
};

const policyReference =
  /^refer to (?:our |the )?\[?privacy (?:policy|notice)\]?(?:(?:,| and| or) (?:our |the )?\[?(?:legal notice|contact page|terms of use)\]?){0,3}\.?$/iu;

const noticeRequests = (text: string, misdirected: boolean) =>
  text
    .split(englishRequest)
    .slice(1)
    .every((part) => {
      const request = part.trimStart();

      return (
        policyReference.test(request) ||
        /^do not (?:copy|disclose|distribute|forward|read|use)\b/iu.test(
          request
        ) ||
        (misdirected &&
          (misdeliveryAction.test(request) || channelPolicy(request)))
      );
    });

const unrelatedPolishRequest =
  /(?<!\p{L})(?:proszę|prosimy)(?!\p{L})(?!\s+(?:o )?(?:niezwłocznie |niezwłoczne )?(?:(?:powiadom|poinform)\p{L}* (?:nadawc|nas)|usu\p{L}* (?:j[ąe]|(?:tę |tej )?wiadomoś)))/iu;

const englishDisclaimer = (text: string) => {
  if (
    text.length < englishDisclaimerLength ||
    !englishDisclaimerFrame.test(text) ||
    !englishDisclaimerTopic.test(text)
  ) {
    return false;
  }

  const misdirected = englishMisdelivery.test(text);

  return (
    (misdirected || englishRestriction.test(text)) &&
    noticeRequests(text, misdirected)
  );
};

const cjkDisclaimerLength = 26;

const cjkDisclaimerFrame =
  /(?:本邮件|本郵件|本メール|此邮件|此郵件|このメール)/u;

const cjkDisclaimerTopic =
  /(?:保密声明|保密聲明|機密保持|机密信息|機密情報|机密内容|機密內容)/u;

const cjkDisclaimerHeading = /(?:保密声明|保密聲明|機密保持)/u;

const cjkDisclaimerAddressee =
  /(?:仅限(?:指定)?收件人(?:阅读|查收|使用|阅览)|僅限(?:指定)?收件人(?:閱讀|查收|使用|閱覽)|名宛人のみ(?:を対象|宛て)|宛先(?:の方)?のみ(?:を対象|宛て))/u;

const cjkDisclaimerMisdelivery =
  /(?:如误收|如誤收|误收(?:本|此)|誤収(?:本|此)|誤って(?:受信|お受け取り))/u;

const matchesDisclaimer = (text: string) => {
  const trimmed = text.trim();

  // In a Polish notice the conjunction "i" connects instructions to notify and delete.
  const polish =
    trimmed.length >= polishDisclaimerLength &&
    polishDisclaimerFrame.test(trimmed) &&
    polishDisclaimerTopic.test(trimmed);

  if (firstPerson.test(polish ? trimmed.replaceAll(/\bi\b/gu, "") : trimmed)) {
    return false;
  }

  if (englishDisclaimer(trimmed)) {
    return true;
  }

  if (
    polish &&
    polishDisclaimerScope.test(trimmed) &&
    !unrelatedPolishRequest.test(trimmed)
  ) {
    return true;
  }

  if (
    trimmed.length >= cjkDisclaimerLength &&
    cjkDisclaimerFrame.test(trimmed) &&
    cjkDisclaimerTopic.test(trimmed)
  ) {
    const hasAddressee = cjkDisclaimerAddressee.test(trimmed);
    const hasMisdelivery = cjkDisclaimerMisdelivery.test(trimmed);

    if (
      (hasAddressee && hasMisdelivery) ||
      (cjkDisclaimerHeading.test(trimmed) && (hasAddressee || hasMisdelivery))
    ) {
      return true;
    }
  }

  return disclaimer.some(
    ([topic, scope]) => topic.test(trimmed) && scope.test(trimmed)
  );
};

const ruleOnly = (rows: readonly string[]) =>
  rows.every((row) => /^[-_=*─━═\s]{3,}$/u.test(row));

// Logos and rows of linked icons carry no words of their own.
const decorative = (row: string) => {
  let rest = row;

  for (let pass = 0; pass < 2; pass += 1) {
    rest = rest
      .replaceAll(/!\[[^\][\n]*\]\([^()\n]*\)/gu, "")
      .replaceAll(/\[\s*\]\(<?[^()\s<>]*>?\)/gu, "");
  }

  return /!\[/u.test(row) && !/[^\s|·•/\\]/u.test(rest);
};

const thisMail =
  "(?:(?:this|diese|dieses|cet?|cette|ce|este|esta|questo|questa|deze|dit|esse|essa|detta|denne|dette|tę|tego|tento|tuto) )?(?:e-?mails?|mails?|message|nachricht|courriel|correo(?: electrónico)?|mensaje|messaggio|bericht|mensagem|mejl|wiadomość|zprávu)";

// "Please consider the environment before printing this e-mail", and nothing else. What is
// printed has to be the mail, so a request about an environment or a print run is no notice.
const printNotice = new RegExp(
  `^(?:please |bitte |merci de |por favor,? |per favore,? )?(?:consider|think (?:of|about)|respect|denken sie an|denk(?:e|t)? an|schonen sie|pensez à|piense en|pensa al(?:l['’])?|denk aan|pense no|tänk på|tænk på|pomyśl o) ?(?:the |our |die |unsere |l['’]|el |het |nosso |meio )?(?:environment|umwelt|environnement|medio ?ambiente|ambiente|milieu|miljön|miljøet|środowisku),? (?:before|prior to|bevor|vor dem|avant|antes|prima|voordat|zanim|innan|før|inden) (?:you |sie |du |ihr |u |de |di |d['’])?(?:(?:print(?:ing)?|druck(?:en)?|ausdrucken|imprimer|imprimir|stampare|skriver ut|printer|udskriver|wydrukujesz)(?: ${thisMail})?|${thisMail} (?:aus)?(?:drucken|druckst|afdrukt|print))$`,
  "iu"
);

const printPhrase = new RegExp(
  `^(?:please )?think before (?:you print|printing)$|^bitte (?:prüfen|überlegen) sie,? ob ${thisMail} (?:wirklich |tatsächlich )?(?:aus)?gedruckt werden (?:muss|soll(?:te)?)$`,
  "iu"
);

const courtesy =
  /^(?:thank you|thanks|danke|vielen dank|merci|gracias|grazie)$/iu;

const isNotice = (part: string) =>
  printNotice.test(part) || printPhrase.test(part);

// Every sentence of the row has to be such a notice, so nothing else hides next to one.
const isPrintNotice = (row: string) => {
  if (row.length > 400) {
    return false;
  }

  const parts = row
    .split(/[.!|│\\]+/u)
    .map((part) => part.trim().replaceAll(/\s+/gu, " "))
    .filter(Boolean);

  return (
    parts.some(isNotice) &&
    parts.every((part) => isNotice(part) || courtesy.test(part))
  );
};

// "Wir arbeiten ausschließlich auf Grundlage der ADSp, jeweils neueste Fassung." The terms end
// the sentence: what applies until Friday, or only after a payment, is news.
const termsNotice =
  /^(?:wir arbeiten|we (?:operate|trade|work))(?: (?:ausschließlich|nur|stets|exclusively|only))? (?:auf (?:der )?(?:grundlage|basis)|gemäß|nach|on the basis of|under|according to)(?: (?:der|den|unserer|unseren|our|the))?(?: (?:allgemeinen|deutschen|general|standard)){0,2} (?:ADSp(?: \d{4})?|spediteurbedingungen|geschäftsbedingungen|AGB|terms and conditions)(?:,? (?:(?:in|der|jeweils|neuesten?|aktuellen?|gültigen?|geltenden?) ){1,4}fassung)?$/iu;

// The statutory explanation of the ADSp, which names them and the liability they limit.
const termsDetail = (part: string) =>
  /(?<!\p{L})ADSp(?!\p{L})/u.test(part) && /haftung/iu.test(part);

const isTermsNotice = (row: string) => {
  // An abbreviation, as in "2 Mio. Euro", ends no sentence.
  const [first, ...rest] = row
    .replace(/\.$/u, "")
    .split(
      /(?<!(?:^|\s)(?:abs|art|bzw|ca|inkl|lit|max|mio|mrd|nr|no|ziff|zzgl))\.\s+/iu
    );

  return termsNotice.test(first) && rest.every(termsDetail);
};

/**
 * A print notice or a reference to general terms. Only the layout pass reads these, because the
 * card rules would hide them and the rows below them unseen.
 */
export const isTemplateNotice = (raw: string) => {
  const row = raw.replaceAll(/[*_]/gu, "").trim();

  return row.length <= maxLine && (isPrintNotice(row) || isTermsNotice(row));
};

const disclaimerTerm =
  /confiden|privileged|vertraulich|vertrouwelijk|riservat|recipient|addressee|adressat|empfänger|destinat|geadresseerde|ontvanger|unauthori[sz]ed|unbefugt|unerlaubt|untersagt|prohibited|forbidden|non autoris|no autorizad|non autorizzat|opinions or advice/iu;

// How the sentences of a disclaimer start. A typed sentence next to them starts otherwise.
const disclaimerStart =
  /^(?:(?:this|the (?:information|contents?)(?: \p{L}+){0,3}) |(?:it|access|any|if you|unauthori[sz]ed) |confidential|(?:diese[rs]?|der inhalt(?: dieser)?|die informationen?(?: in dieser)?) (?:e-?mail|mail|nachricht|ist|sind)|die informationen? |(?:sie ist|jeglicher|jede|wenn sie|falls sie|sollten sie|das unerlaubte|die unbefugte|unbefugte) |(?:ce|cet|cette|les informations|si vous|toute) |(?:este|esta|la información|si (?:usted|no)|cualquier) |(?:questo|questa|le informazioni|se (?:non|avete)|qualsiasi) |(?:dit|deze|de informatie|indien|als u) |(?:a informação|se você|qualquer) )/iu;

const mailWord = /(?<!\p{L})(?:e-?mail|mail|message|nachricht)(?!\p{L})/iu;
const wrappedWidth = 45;
const endsSentence = (row: string) => /[.!]$/u.test(row);

// A client wraps at the width of the window. A row after a short one, or a capitalized row that
// speaks of something else, was typed there.
const continuesRow = (previous: string, row: string) =>
  previous.length >= wrappedWidth &&
  (/^\p{Ll}/u.test(row) || disclaimerTerm.test(row) || mailWord.test(row));

/**
 * A disclaimer that its client wrapped over several rows. Every sentence has to start like one
 * and speak of confidentiality, the addressee or what is forbidden, so a sentence typed next to
 * it stays.
 */
export const isWrappedDisclaimer = (source: readonly string[]) => {
  const rows = source.flatMap((line) => {
    const row = line.replaceAll(/[*_\\]/gu, "").trim();

    return ornamentalRule.test(row) ? [] : [row];
  });

  const text = rows.join(" ");

  return (
    !/[\d?？]/u.test(text) &&
    endsSentence(text) &&
    matchesDisclaimer(text) &&
    rows.every(
      (row, i) =>
        i === 0 || endsSentence(rows[i - 1]) || continuesRow(rows[i - 1], row)
    ) &&
    text
      .split(/[.!]\s+/u)
      .every((part) => disclaimerStart.test(part) && disclaimerTerm.test(part))
  );
};

/** Legal notices, confidentiality disclaimers and rows of logos, which follow a card at any length. */
export const isFooterParagraph = (rows: readonly string[]) => {
  const text = rows.join(" ").replaceAll(linkTarget, "]");

  return (
    rows.every(decorative) ||
    (!/[?？]/u.test(text) &&
      !postscriptStart.test(text) &&
      matchesDisclaimer(text)) ||
    rows.some((row) => isLegalNotice(row.replaceAll(/[*_]/gu, "").trim(), row))
  );
};

/** Whether the sender sent source lines `start` to `end` before, outside quotes. */
export type SentBefore = (start: number, end: number) => boolean;

// A sentence of five or more words, as opposed to a label, link or address row.
const isProse = (rows: readonly string[]) => {
  const text = rows
    .join(" ")
    .replaceAll(linkTarget, "]")
    .replaceAll(/[*_\\]/gu, "")
    .trim();

  return /[.!…]["”»)]?$/u.test(text) && text.split(/\s+/u).length >= 5;
};

/**
 * A sentence or question the sender typed, as opposed to a card row or a legal footer.
 * Some senders type into the signature container of their mail client.
 */
export const isAuthoredSentence = (row: string) => {
  const text = row
    .replaceAll(linkTarget, "]")
    .replaceAll(/[*_\\]/gu, "")
    .trim();

  const question =
    /[?？]["”»)]?$/u.test(text) && text.split(/\s+/u).length >= 3;

  return (isProse([row]) || question) && !isFooterParagraph([row]);
};

// Only a notice is certainly template text. A short paragraph below the card can be a slogan
// or an answer ("Thanks", a thumbs-up), also when the sender sent it before. So the certain
// part of a tail ends below the notices that come before any other paragraph.
const noticesEnd = (ends: readonly (readonly [number, boolean])[]) => {
  const free = ends.findIndex(([, notice]) => !notice);

  return ends[(free === -1 ? ends.length : free) - 1]?.[0];
};

const typedRows = 3;
const continuedWidth = 50;
const noticeShare = 0.8;

/**
 * Whether a row below the rows of a notice goes on with it: it starts in lower case with
 * several words, as the middle of a sentence does, or it is about as long as the rows that
 * the notice was wrapped into.
 */
export const continuesNotice = (row: string, above: readonly string[]) => {
  const text = row.trim();
  let widest = 0;

  for (const line of above) {
    widest = Math.max(widest, line.trim().length);
  }

  return (
    (/^\p{Ll}/u.test(text) &&
      text.split(/\s+/u).length > 2 &&
      !/[.!?…。]\s*$/u.test(above.at(-1) ?? "")) ||
    (above.length > 1 &&
      widest >= continuedWidth &&
      text.length >= noticeShare * widest)
  );
};

// Whether the last rows of a notice paragraph can be typed: the paragraph is a notice
// without them, none of them is one alone, and the notice ends above them, at a row that is
// one alone or at the end of a sentence. "Will do" directly below a disclaimer is such a row.
const typedAtEnd = (rows: readonly string[]) => {
  for (let drop = 1; drop <= typedRows && drop < rows.length; drop += 1) {
    const rest = rows.length - drop;

    if (
      isFooterParagraph([rows[rest]]) ||
      continuesNotice(rows[rest], rows.slice(0, rest))
    ) {
      return false;
    }

    if (
      (/[.!?…。]\s*$/u.test(rows[rest - 1]) ||
        isFooterParagraph([rows[rest - 1]])) &&
      isFooterParagraph(rows.slice(0, rest))
    ) {
      return true;
    }
  }

  return false;
};

// Template paragraphs join the card up to the first authored one. `complete`
// reports whether every paragraph up to `end` is template text. Notices, and
// everything after the first one, do not count toward the length limit. A
// sentence that is not a notice reads like a message, so it joins only when the
// thread shows that the sender sent it before.
const templateTail = (
  from: number,
  lines: readonly string[],
  end: number,
  sentBefore?: SentBefore
) => {
  let paragraph: string[] = [];
  let paragraphs = 0;
  let characters = 0;
  let tailEnd: number | undefined;
  let authored = false;
  const ends: [number, boolean][] = [];
  let footer = false;
  let rule: number | undefined;

  for (let i = from; i <= end; i += 1) {
    const row = i < end ? lines[i].trim() : "";

    if (row) {
      paragraph.push(row);
      continue;
    }

    if (!paragraph.length) {
      continue;
    }

    const rows = paragraph;
    paragraph = [];

    // A rule belongs to the paragraph that follows it.
    if (ruleOnly(rows)) {
      rule = i;
      continue;
    }

    const notice = isFooterParagraph(rows);
    footer ||= notice;

    if (!footer) {
      paragraphs += 1;
      characters += rows.join("").length;

      if (
        paragraphs > tailLimit.paragraphs ||
        characters > tailLimit.characters
      ) {
        return { complete: false };
      }
    }

    const template =
      notice ||
      (isTemplateParagraph(rows) &&
        (!isProse(rows) || sentBefore?.(i - rows.length, i) === true));

    if (!authored && template) {
      tailEnd = i;
      ends.push([i, notice && !typedAtEnd(rows)]);
    } else {
      authored = true;
    }

    rule = undefined;
  }

  if (!authored && rule !== undefined) {
    tailEnd = rule;
    ends.push([rule, true]);
  }

  return { complete: !authored, noticeEnd: noticesEnd(ends), tailEnd };
};

const cardRange = (card: Candidate, known = false): SignatureRange => {
  const range = { end: card.end, start: card.start };

  if (known || (card.anchor === "closing" && !card.needsOwner)) {
    return range;
  }

  return { ...range, signatureEvidence: "sender" };
};

const finalCard = (
  card: Candidate,
  end: number,
  knownFooter?: (at: number) => boolean
) => {
  if (!confirmed(card, true)) {
    return;
  }

  const known = card.end === end && knownFooter?.(card.start);

  if (confirmed(card, known)) {
    return cardRange(card, known);
  }
};

// The author's own mailbox supports a card that authored text follows. Without
// it, the card stands only when template paragraphs alone lead to the history.
const ownedRange = (
  card: Candidate,
  lines: readonly string[],
  end: number,
  sentBefore?: SentBefore
) => {
  if (!confirmed(card)) {
    return;
  }

  const range = cardRange(card);

  // Only an independently confirmed card can end above a detached short reply.
  const reply =
    card.senderMatch &&
    !lines[end - 2]?.trim() &&
    briefReply.test(lines[end - 1].trim());

  const { complete, noticeEnd, tailEnd } = templateTail(
    card.end,
    lines,
    reply ? end - 1 : end,
    sentBefore
  );

  if (!(card.senderMatch || (complete && tailEnd !== undefined))) {
    return;
  }

  return tailEnd === undefined ? range : { ...range, noticeEnd, tailEnd };
};

// An extension can stop a card before the end. The rest is then its tail.
const lastCardRange = (
  card: Candidate,
  lines: readonly string[],
  end: number,
  knownFooter?: (at: number) => boolean,
  sentBefore?: SentBefore
) => {
  const stopped = lines.slice(card.end, end).some((line) => line.trim());

  return (
    (stopped ? ownedRange(card, lines, end, sentBefore) : undefined) ??
    finalCard(card, end, knownFooter)
  );
};

// A closing can anchor an intact terminal card. We keep an earlier partial
// match only if the card itself supplied the author's mailbox.
export const semanticSignatureRange = (
  lines: readonly string[],
  end: number,
  start = 0,
  images?: ReadonlySet<string>,
  extension?: (at: number) => number | undefined,
  senderAddress?: string,
  knownFooter?: (at: number) => boolean,
  sentBefore?: SentBefore
) => {
  const owner = senderAddress && canonicalAddress(senderAddress);
  const lower = Math.max(start, end - horizon);

  if (end - lower < 3 || !containsTarget(lines, lower, end)) {
    return;
  }

  let card: Candidate | undefined;
  let ownedPrefix: SignatureRange | undefined;
  let allowUnmarked = true;
  let previous = "";

  for (let i = lower; i < end; i += 1) {
    const raw = lines[i].trim();

    if (!raw) {
      continue;
    }

    if (raw === "\u0000") {
      ownedPrefix = undefined;
      card = undefined;
      previous = "";
      continue;
    }

    if (raw.length < 100 && forwardedHeading.test(raw)) {
      return;
    }

    const signoff = isClosing(raw);

    if (!card || signoff) {
      allowUnmarked = unmarkedAllowed(previous, signoff, allowUnmarked);
      card = findAnchor(
        raw,
        previous,
        i > lower && !lines[i - 1].trim(),
        i,
        images,
        allowUnmarked ? owner : undefined
      );
    } else {
      const next = advanceCard(
        card,
        raw,
        i,
        !lines[i - 1]?.trim(),
        end,
        images,
        extension
      );

      if (next === undefined) {
        ownedPrefix = ownedRange(card, lines, end, sentBefore) ?? ownedPrefix;

        card = undefined;
      } else {
        i = next - 1;
      }
    }

    previous = raw;
  }

  return (
    (card && lastCardRange(card, lines, end, knownFooter, sentBefore)) ??
    ownedPrefix
  );
};

// Rich adapters need a complete suffix to wrap intact AST siblings.
export const semanticSignatureStart = (
  lines: readonly string[],
  end: number,
  start = 0,
  senderAddress?: string,
  knownFooter?: (at: number) => boolean
) => {
  const range = semanticSignatureRange(
    lines,
    end,
    start,
    undefined,
    undefined,
    senderAddress,
    knownFooter
  );

  if (range) {
    for (let i = range.tailEnd ?? range.end; i < end; i += 1) {
      if (lines[i].trim()) {
        return;
      }
    }

    // A rich adapter wraps one element. A positional tail marks all of it,
    // unless the card's contact details must stay authored. A tail that holds more than
    // notices can hold an answer, and then the element stays visible.
    const position = range.noticeEnd === range.tailEnd ? "position" : "layout";

    return range.tailEnd === undefined
      ? range
      : {
          end: range.tailEnd,
          signatureEvidence: range.signatureEvidence ?? position,
          start: range.start,
        };
  }
};

/**
 * Why a block of rows is not the sender's card, by the rules the card scan applies row by
 * row. A block the scan merely does not recognize has no objection.
 *
 * - `introduced`: the line above ends with a colon or refers to someone's contact details.
 * - `question`, `request`, `sentence`, `first-person`, `postscript`: a row the sender wrote.
 * - `label`: a `Label: value` row that is neither a contact field nor a legal field, such as
 *   an order number, an account or a login.
 * - `link`: a link whose visible mailbox or phone number differs from its destination.
 * - `owner`: a compact sign-off continues in a new paragraph, which may introduce another
 *   person or an instruction, and nothing in the block names the sender.
 */
export type CardObjection =
  | "introduced"
  | "question"
  | "request"
  | "sentence"
  | "first-person"
  | "postscript"
  | "label"
  | "link"
  | "owner";

const fieldLabel =
  /^(?<name>\p{L}[\p{L}\p{M}.\-/ ]{0,24}?)\s?[:：]\s*(?<value>\S.*)$/u;

const visibleText = (row: string) =>
  row
    .replaceAll(linkTarget, "]")
    .replaceAll(/[*_\\]/gu, "")
    .trim();

const isDecoration = (row: string) =>
  standaloneImage.test(row) ||
  decorative(row) ||
  ornamentalRule.test(row) ||
  ruleOnly([row]);

const linkedMailbox = /^mailto:(?<address>[^?#]+)/iu;
const digitsOf = (value: string) => value.replaceAll(/\P{Nd}/gu, "");

// A national number matches its international form: compare without leading zeros.
// The digits of an escape such as "%20" are no part of the number.
const sameNumber = (label: string, href: string) =>
  !/^[\p{Nd}\s+()./-]{7,}$/u.test(label.trim()) ||
  digitsOf(href.replaceAll(/%[\da-f]{2}/giu, "")).endsWith(
    digitsOf(label).replace(/^0+/u, "")
  );

const sameMailbox = (shown: string, href: string) => {
  const address = linkedMailbox.exec(href)?.groups?.address;

  // A template whose placeholder was never filled in, as in "mailto:{E-mail}", leads nowhere.
  return (
    address !== undefined &&
    (!/@|%40/u.test(address) ||
      canonicalAddress(address) === canonicalAddress(shown))
  );
};

// A link that shows one mailbox or number and leads to another is no card row.
const mismatchedLink = (row: string) =>
  [...row.matchAll(markdownLink)].some((match) => {
    const label = match.groups?.label ?? "";
    const href = match.groups?.href ?? "";

    const shown = mailbox.exec(` ${label.replaceAll(/[*_\\]/gu, "")}`)?.groups
      ?.address;

    if (shown) {
      return !sameMailbox(shown, href);
    }

    return /^tel:/iu.test(href) && !sameNumber(label, href);
  });

const contactCells = (row: string) => {
  const visible = contactText(row).replaceAll(
    /!\[[^\][\n]*\]\([^()\n]*\)/gu,
    ""
  );

  const line = visible.includes("](")
    ? visible.replaceAll(markdownLink, (_, label: string, href: string) =>
        signatureLinkText(label, href)
      )
    : visible;

  return line
    .split(/(?<!\s)\s+(?:[│|·•]|\/\/|\\\|)\s+/u)
    .every((cell) => contactField(cell.trim()) !== undefined);
};

// Labels of a way to reach someone. The first word decides, so "Website Studio" passes.
const dialLabel =
  /^(?:direkt|direct|durchwahl|zentrale|switchboard|mobil|mob|handy|cell|b[üu]ro|office|hotline|fax|telefax|fon|tel|telefon|phone|t[eé]l[eé]phone|mobile)\.?$/iu;

// Exact dial words and their abbreviations: "Telefonrechnung" or "Mobilfunkvertrag" name a
// bill or a contract, not a line.
const dialPrefix =
  /^(?:tel|tele|telef|telefon|telefono|tel[eé]fono|telephone|t[eé]l[eé]phone|telefonnummer|rufnummer|ruf|fon|phone|ph|mob|mobil|mobile|mobiel|mobilnummer|mobiltelefon|handy|handynummer|cell|cellphone|cellulare|fax|faxnummer|telefax|direct|direkt|durchwahl|zentrale|switchboard|hotline|whatsapp|gsm|portable|m[óo]vil|sms|signal|[tfmpdoe])\.?$/iu;

const cjkDialPrefix = /^(?:電話(?:番号)?|携帯(?:電話)?|电话|手机|移动电话)$/u;

/**
 * Whether a word labels a phone number, such as "Tel.", "Mobile" or "T". Digits under any
 * other word, such as "Customer no. 4711 2233", are a reference the author typed.
 */
export const isDialWord = (word: string) =>
  dialLabel.test(word) || dialPrefix.test(word) || cjkDialPrefix.test(word);

// A post office box or a register number carries digits under its own label.
const numberLabel =
  /^(?:postfach|pf|po|p\.o\.|box|bp|apartado|casella|postbus|skrytka|hr[ab]|ust|ust-?id|vat|uid|steuer\p{L}*|st\.?-?nr\.?|tax|reg\.?|register\p{L}*|registered|amtsgericht|handelsregister|kvk|siret|siren|rcs|nip|regon|krs|ičo|dič|cvr|abn|acn|company|firmenbuch|fn|zvr|iban|bic|swift|bank\p{L}*|konto\p{L}*|blz|account|sort)$/iu;

// "Customer no. 4711 2233", "Order | 4711-2233-99", "Customer no. – 4711 2233": up to five
// words and a number, with or without a separator between them.
const numberedRow =
  /^(?<name>\p{L}[\p{L}\p{M}'’/-]*\.?(?:\s+[\p{L}\p{M}'’#/-]+\.?){0,4})(?:\s*[:：|│]\s*|\s+[–—-]\s+|\s+)[#№]?\s?(?<number>\d[\d\s()./–-]*\d)$/u;

const numberedRowLength = 80;

// A number under a label that names no way to reach someone looks like a phone number to the
// card scan, but it is part of the message.
const referenceNumber = (text: string) => {
  const groups =
    text.length <= numberedRowLength
      ? numberedRow.exec(text)?.groups
      : undefined;

  if (!groups || digitsOf(groups.number).length < 5) {
    return false;
  }

  const words = groups.name.split(/[\s/]+/u);

  return !(
    isDialWord(words[0]) || words.some((word) => numberLabel.test(word))
  );
};

const webLabel =
  /^(?:bluesky|facebook|github|instagram|internet|linkedin|mastodon|threads|tiktok|twitter|web|website|webseite|homepage|www|xing|youtube)$/iu;

const mailLabel =
  /^(?:e-?mail|mail|courriel|メール(?:アドレス)?|電郵|邮箱|郵箱)$/iu;

// Register fields of a company footer, which name people, courts and numbers.
const registerLabel =
  /^(?:managing directors?|directors?|ceo|board|executive board|vorstand|aufsichtsrat(?:svorsitz(?:ende[rn]?)?)?|gesch[äa]ftsf[üu]hr(?:er(?:in)?|ende|ung)|inhaber(?:in)?|handelsregister|register(?:gericht| court)?|court of registration|registration(?: court| no\.?| number)?|company (?:no\.?|number|registration)|hr[ab](?: nr\.?)?|ust\.?-?id(?:\.?-?nr\.?)?|vat(?: id| no\.?| number| reg(?:istration)?(?: no\.?)?)?|tax id|steuer-?nr\.?|steuernummer|sitz(?: der gesellschaft)?|gerichtsstand)$/iu;

const dialNumber = /^\+?[\d ()./-]{6,}$/u;

// "+49 211 555 0147, Fax: +49 211 555 0148": each further number has its own dial label.
const dialNumbers = (value: string) =>
  value.split(/[,;]\s+/u).every((part, i) => {
    if (i === 0) {
      return dialNumber.test(part);
    }

    const field = /^(?<name>\p{L}+)\.?:?\s*(?<number>\S.*)$/u.exec(
      part
    )?.groups;

    return (
      field !== undefined &&
      isDialWord(field.name) &&
      dialNumber.test(field.number)
    );
  });

const reachable = (name: string, value: string) => {
  const [first] = name.trim().split(/\s+/u);

  if (isDialWord(first)) {
    return dialNumbers(visibleText(value).replaceAll(/[[\]]/gu, ""));
  }

  if (webLabel.test(first)) {
    return /\]\(|https?:\/\/|www\./iu.test(value);
  }

  return mailLabel.test(first) && mailbox.test(` ${value}`);
};

// Labels of a reference, a delivery or a meeting, which name no office of the sender's.
const referenceLabel =
  /(?:^|[\s/-])(?:(?:order|customer|client|invoice|ticket|ref|reference|case|login|user|account|id|no|nr|number|commande|facture|pedido|factura|ordine|fattura|address|delivery|deliver|shipping|ship|pickup|pick-up|collection|meeting|venue|destination|site visit)\b|adress|anschrift|liefer|versand|abhol|treffpunkt|termin|kunde|bestell|rechnung|auftrag|vorgang|aktenzeichen|livraison|entrega|consegna|ritiro|retrait)/iu;

/** Whether a label names an order, a customer, a delivery or a meeting place, as "Rechnung" does. */
export const isReferenceLabel = (label: string) =>
  referenceLabel.test(label.trim());

const officeWord =
  /^(?:office|head ?office|headquarters|hq|branch|site|location|studio|plant|warehouse|b[üu]ro|niederlassung|standort|zentrale|hauptsitz|filiale|gesch[äa]ftsstelle|werk|lager|bureau|si[èe]ge|agence|sede|oficina|filial|vestiging|kantoor|ufficio)$/iu;

// A region or an office names the row, as in "NORTH", "Office Berlin" or "Head office": every
// word is capitalized or an office word, and none names an order, a delivery or a meeting.
const isOfficeLabel = (name: string) => {
  const label = name.trim();
  const words = label.split(/\s+/u);

  return (
    !referenceLabel.test(label) &&
    words.length <= 3 &&
    words.every((word) => officeWord.test(word) || /^\p{Lu}/u.test(word))
  );
};

// "NORTH: Mill Lane 12 l 40210 Northport l T: +49 211 555 0147": one office of several, named
// by its region, with a postal code (or a US state and ZIP code) and a phone number.
const officeValue = (name: string, value: string) =>
  isOfficeLabel(name) &&
  /(?:^|[\s,|])(?:(?:\p{Lu}{1,2}[- ])?\d{4,5}\s+\p{Lu}|\p{Lu}{2} \d{5}(?:-\d{4})?(?!\d))/u.test(
    value
  ) &&
  /(?:\+|(?<!\d)0)\d[\d\s()./-]{6,}\d/u.test(value);

// Where the sender's organization sits, as opposed to an address for a delivery.
const seatLabel =
  /^(?:postanschrift|hausanschrift|firmenanschrift|besucher(?:adresse|anschrift)|(?:postal|mailing|visiting|visitors?) address|adresse postale|bezoekadres|postadres)$/iu;

const seatValue = (name: string, value: string) =>
  seatLabel.test(name.trim()) &&
  value.length <= 100 &&
  /\d/u.test(value) &&
  !legalProse.test(value);

// A register field, such as "Managing director: Ada Lind" or "Register court: Northport".
const isRegisterField = (name: string, value: string) =>
  registerLabel.test(name.trim()) && !legalProse.test(value);

// A `Label: value` row passes when the card scan reads it as a contact or legal field, or
// when its label names a way to reach someone and its value is one.
const unknownField = (row: string) => {
  const label = row.replaceAll(/[*_]/gu, "").trim().replace(contactIcon, "");
  const field = fieldLabel.exec(label)?.groups;

  if (!field || field.name.trim().split(/\s+/u).length > 3) {
    return false;
  }

  return !(
    socialHeading.test(label) ||
    contactCells(row) ||
    reachable(field.name, field.value) ||
    officeValue(field.name, field.value) ||
    seatValue(field.name, field.value) ||
    isRegisterField(field.name, field.value) ||
    registerRow.test(label)
  );
};

// Explicit dotted legal-form suffixes used on company card rows, never in template tails.
const legalFormSuffix =
  /(?:^|[\s,(])(?:sp\.\s*z\s*o\.o\.|sp\.\s*[kjp]\.|s\.à\s*r\.l\.|s\.à\.r\.l\.|s\.c\.a\.r\.l\.|s\.a\.r\.l\.|s\.a\.s\.|s\.r\.l\.|s\.p\.a\.|s\.n\.c\.|s\.l\.u\.|s\.l\.l\.|s\.k\.a\.|s\.a\.|s\.l\.|b\.v\.|n\.v\.|v\.o\.f\.|s\.r\.o\.|a\.s\.|v\.o\.s\.|d\.o\.o\.|o\.o\.o\.|g\.m\.b\.h\.|e\.v\.|e\.k\.|k\.k\.|l\.l\.c\.|l\.l\.p\.|p\.l\.c\.|pvt\.\s*ltd\.|pty\.\s*ltd\.|inc\.|ltd\.|ltda\.)$/iu;

const companyConnector = new Set([
  "&",
  "and",
  "da",
  "de",
  "del",
  "della",
  "den",
  "der",
  "des",
  "di",
  "ds.",
  "du",
  "e",
  "et",
  "fuer",
  "für",
  "i",
  "im",
  "in",
  "la",
  "le",
  "of",
  "und",
  "van",
  "von",
  "y",
  "z",
  "zu",
  "zum",
  "zur",
]);

const isCardLegalRow = (plain: string) => {
  if (!legalFormSuffix.test(plain)) {
    return false;
  }

  const before = plain.replace(legalFormSuffix, "").trim();

  if (!before || /[.!?…](?:\s|$)/u.test(before)) {
    return false;
  }

  const beforeWords = before.split(/\s+/u);

  return beforeWords.every(
    (word) => !/^\p{Ll}/u.test(word) || companyConnector.has(word.toLowerCase())
  );
};

const sentenceObjection = (row: string, text: string) => {
  if (postscriptStart.test(text)) {
    return "postscript";
  }

  if (cardRequest.test(text) && !contactCells(row)) {
    return "request";
  }

  // Mailboxes and web addresses are not words, though "mi@" or ".me" can look like one.
  const plain = text.replaceAll(/(?<!\S)\S*@\S+|\bwww\.\S+/giu, " ").trim();
  const words = plain.split(/\s+/u);

  if (words.length >= 5 && firstPerson.test(plain)) {
    return "first-person";
  }

  if (isReferral(text)) {
    return "introduced";
  }

  if (isCardLegalRow(plain)) {
    return;
  }

  // A row of five or more words, most of them lowercase, reads as a sentence even without
  // its full stop; names, roles and company rows are capitalized.
  const lower = words.filter((word) => /^\p{Ll}/u.test(word)).length;

  if (isProse([row]) || (words.length >= 5 && lower * 2 > words.length)) {
    return "sentence";
  }
};

const linkRow = (row: string) =>
  !/[\p{L}\p{N}]/u.test(
    row.replaceAll(markdownLink, "").replaceAll(linkTarget, "")
  ) &&
  [...row.matchAll(markdownLink)].every(
    ({ groups }) => (groups?.label.trim().split(/\s+/u).length ?? 0) <= 3
  );

/** Why one row cannot belong to the sender's card. */
export const rowObjection = (raw: string): CardObjection | undefined => {
  const row = raw.trim();

  if (!row || row === "\u0000" || row.length > maxLine || isDecoration(row)) {
    return;
  }

  const text = visibleText(row);

  if (/[?？]/u.test(text)) {
    return "question";
  }

  // A row of short links alone, such as profile icons, says nothing in its own words.
  if (linkRow(row)) {
    return mismatchedLink(row) ? "link" : undefined;
  }

  if (isFooterParagraph([row]) || isTemplateNotice(row)) {
    return;
  }

  const objection = sentenceObjection(row, text);

  if (objection) {
    return objection;
  }

  if (mismatchedLink(row)) {
    return "link";
  }

  if (unknownField(row) || referenceNumber(text)) {
    return "label";
  }
};

const cardLabel = (row: string) => row.replaceAll(/[*_]/gu, "").trim();

// A compact sign-off is a closing with a name directly below it. A new paragraph after it may
// introduce another person or an instruction, so it needs the sender behind it.
const continuesCompactSignOff = (rows: readonly string[]) => {
  const first = rows.findIndex((row) => row.trim());
  const gap = first + 2;

  if (
    first === -1 ||
    !isSignOff(cardLabel(rows[first])) ||
    !identityLine(cardLabel(rows[first + 1] ?? "")) ||
    rows[gap]?.trim() !== ""
  ) {
    return false;
  }

  const rest = rows.slice(gap).filter((row) => row.trim());

  return rest.length > 0 && !rest.every((row) => isFooterParagraph([row]));
};

// A line that asks for something and runs on into the block, such as "Please call me at",
// introduces it like a colon does.
const leadsIn = (previous: string) => {
  const text = visibleText(previous);

  return (
    introducedCard(text) ||
    (/[?？]$/u.test(text) &&
      /\b(?:this|following|below|diese[snrm]?|folgende[snrm]?|ce|cette|suivant[e]?)\s+(?:text|texte|wording|notice|disclaimer|signature?|footer|hinweis|formulierung|klausel)\b/iu.test(
        text
      )) ||
    (cardRequest.test(text) && !/[.!?。！？]["”»)]?$/u.test(text))
  );
};

// Contact details directly below a question, or below a quoted line, answer it. After a blank
// line, a question ends the message like any other sentence.
const answers = (previous: string) =>
  /^\s*>/u.test(previous) ||
  /[?？]["”»)]?$/u.test(visibleText(previous).replace(/[:：]$/u, ""));

/**
 * Why a block of source rows, blank rows included, is not the sender's card. `above` holds the
 * rows above the block from the nearest sign-off on, or at least the nonblank line above it;
 * `owned` tells whether a row names the sender or the sender's organization sent it before.
 */
export const cardObjection = (
  rows: readonly string[],
  above: readonly string[] = [],
  owned = false
): CardObjection | undefined => {
  const previous = above.findLast((row) => row.trim());
  const first = rows.find((row) => row.trim());
  const signedOff = first !== undefined && isSignOff(cardLabel(first));

  // Only a question or quote without a blank line below it is answered by the block.
  const adjacent = Boolean(above.at(-1)?.trim());

  if (
    previous &&
    (leadsIn(previous) || (adjacent && !signedOff && answers(previous)))
  ) {
    return "introduced";
  }

  for (const row of rows) {
    const objection = rowObjection(row);

    if (objection) {
      return objection;
    }
  }

  if (!owned && continuesCompactSignOff([...above, ...rows])) {
    return "owner";
  }
};
