import { canonicalAddress } from "./contact-key.ts";
import { lineFeatures } from "./layout-features.ts";
import { anyOf, wordEnd, wordStart } from "./lexicon/catalog.ts";
import {
  forwardedMessageBanner,
  mailHeaderCc,
  mailHeaderFrom,
  mailHeaderSent,
  mailHeaderSubject,
  mailHeaderTo,
  quotedTextNoun,
  quotedTextPointer,
} from "./lexicon/headers.ts";
import { onDomain, organizationDomain, roleMailbox } from "./mail-domain.ts";
import { registerRow } from "./register-row.ts";
import { perRow } from "./row-cache.ts";
import {
  asksReader,
  closingOf,
  disclaimerStart,
  disclaimerTerm,
  firstPerson,
  isCardAddressLabel,
  isDeliveryLabel,
  isClosing,
  isDialWord,
  isMailLabel,
  isNamedClosing,
  isRuleRow,
  isSignOff,
  isThanks,
  isThanksClosing,
  isTitleList,
  isPageLabel,
  isRegistrationNotice,
  isRoleLabel,
  isSocialHeading,
  isTeamSignature,
  isWebLabel,
  nameTitle,
  namesTeam,
  postscript,
  requestWord,
  speaksFirstPerson,
  unauthorisedThirdParty,
  withoutWriterNotice,
} from "./signature-lexicon.ts";
import { signatureLinkText } from "./signature-links.ts";
import { hasLocalizedLegalHeading } from "./signature-vocabulary.ts";
import { teamFooterStart } from "./team-footer.ts";

const legalField =
  /^(?:registergericht|amtsgericht|(?:vertretungsberechtigter? )?geschäftsführ(?:er(?:in)?|ung)|registered office|company registration|confidential(?:ity)?(?: notice| correspondence)|siège social|domicilio social|siedziba)(?<colon>\s*[:：])?(?:[ .,]|$)/iu;

const legalProse =
  /(?:^|\s)(?!(?:und|and|et|von|van|der|den|des|de|in|of|no|nr)[\s.,])\p{Ll}{3,}/u;

const noticeField = /^confidential/iu;
const courtField = /^(?:registergericht|amtsgericht)(?!\s*[:：])/iu;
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

  if (courtField.test(label)) {
    return registerRow.test(label);
  }

  const value = label.slice(match[0].length);

  if (!legalProse.test(value)) {
    return true;
  }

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
  /^(?:\p{Lu}[\p{L}\p{M}’'-]*(?: +(?:\p{Lu}[\p{L}\p{M}’'-]*|de|van|von|da|der|den|del|della|di|dos|du|ten|ter|zu|zur)){0,4}|\p{Lo}[\p{Lo}\p{M}’'·-]*(?: +\p{Lo}[\p{Lo}\p{M}’'·-]*){0,3})$/u;

export const identityLine = (line: string) => {
  if (line.length > 80 || isSignOff(line)) {
    return false;
  }

  if (identity.test(line) || isTeamSignature(line)) {
    return true;
  }

  if (/\.|,/u.test(line)) {
    const words = line.split(/\s+/u).map((word) => word.replace(/,$/u, ""));
    const names = words.filter((word) => !nameTitle.test(word));

    if (
      names.length &&
      names.length < words.length &&
      identity.test(names.join(" "))
    ) {
      return true;
    }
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

const profileLink =
  /^(?<label>[a-z\d-]{1,32})\s+https?:\/\/(?:www\.)?\k<label>\.[a-z]{2,}(?:\/[^\s]*)?$/iu;

const namedProfileLink =
  /^(?:bluesky|facebook|instagram|linkedin|mastodon|tiktok|xing|youtube)\s+https?:\/\/[^\s]+$/iu;

const isProfileLink = (line: string) =>
  profileLink.test(line) || namedProfileLink.test(line);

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

const referral = [
  /^(?:bitte\s+(?:rufen|ruf|kontaktier|wende)|(?:ihr|dein|euer)\s+ansprechpartner\b|(?:please\s+)?(?:call|contact)\s+(?:the|our)\b|(?:veuillez\s+)?contactez\s+|(?:por favor[, ]+)?contacte\s+)/iu,
  /\b(?:contact (?:this|the following|our supplier)|(?:their|her|his) contact details|(?:the following|the selected) contact)\b/iu,
  /\b(?:kontaktdaten (?:von|unser)|(?:seine|ihre|deren) kontaktdaten|(?:ses|leurs) coordonnées|coordonnées (?:du|de notre)|datos de contacto de)\b/iu,
  /(?:对方|對方)的(?:联系方式|聯絡方式)|(?:担当者|先方)の連絡先/u,
  /(?:こちら|以下|下記)(?:の(?:通り|とおり))?(?:です|になります)[。．.]?$|(?:如下|以下)[。：:]?$/u,
];

/** A heading that refers to other people's contact details, as opposed to the sender's own. */
export const isReferral = (line: string) =>
  referral.some((pattern) => pattern.test(line.slice(-240)));

const introducedCard = (line: string) =>
  /[:：]$/u.test(line) || isReferral(line);

const headingWords = 8;

const cellSeparators = /\s\\?[|│]\s.*\s\\?[|│]\s/u;

const cardEvidenceRow = (row: string) => {
  const f = lineFeatures(row, 0);

  return (
    f.postal ||
    f.street ||
    f.image ||
    f.phones > 0 ||
    f.hosts.length > 0 ||
    f.mailboxes.length > 0 ||
    registerRow.test(f.text) ||
    cellSeparators.test(row)
  );
};

const footerHeading = (line: string) => {
  const text = line.replaceAll(/[*_\\]/gu, "").trim();

  return (
    /[:：]$/u.test(text) &&
    !isReferral(text) &&
    !isDeliveryLabel(text.slice(0, -1)) &&
    text.split(/\s+/u).length <= headingWords &&
    !/[.!?？](?:\s|$)/u.test(text.slice(0, -1)) &&
    !firstPerson.test(text) &&
    !asksReader(text)
  );
};

const findAnchor = (
  raw: string,
  previous: string,
  separated: boolean,
  at: number,
  images?: ReadonlySet<string>,
  senderAddress?: string
) => {
  if (!previous || raw.length > maxLine) {
    return;
  }

  const label = raw.replaceAll(/[*_]/gu, "").trim();
  const signoff = isClosing(label);

  const decorated =
    standaloneImage.test(raw) || images?.has(raw) || isRuleRow(raw);

  const name = identityLine(label) || isNamedClosing(label);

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
      name: isNamedClosing(label) || (name && !signoff),
      needsOwner: false,
      phone: false,
      rows: 0,
      senderAddress,
      senderMatch: false,
      spacedName: false,
      start: at,
      web: false,
    } satisfies Candidate;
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

const pageLink = /^(?<name>[^:：[\]]{2,48})[:：]\s*(?<target>\S+)\.?$/u;

const pageLinkRow = (raw: string) => {
  const match = pageLink.exec(raw.replaceAll(/[*_]/gu, "").trim())?.groups;

  return Boolean(
    match &&
    isPageLabel(match.name) &&
    /^(?:\[[^\]\n]*\]\(\S+\)|<?https?:\/\/\S+>?|www\.\S+)\.?$/u.test(
      match.target
    )
  );
};

const isLegalNotice = (label: string, raw: string) =>
  !/[?？]/u.test(label) &&
  (hasLocalizedLegalHeading(label) ||
    taxId.test(label) ||
    isLegalField(label) ||
    pageLinkRow(raw) ||
    isRegistrationNotice(label) ||
    (noticeIntro.test(label) && noticeLink.test(raw)));

const contactIcon = /^(?:[☎☏✆📞📱✉📧📨📩🌐🔗]\uFE0F?)\s*/u;
const phoneIcon = /^[☎☏✆📞📱]/u;
const webTarget = /(?:https?:\/\/|www\.)[^\s<>)]*/giu;
const markdownLink = /\[(?<label>[^\][\n]*)\]\(<?(?<href>[^()<>\s]+)>?\)/gu;

const dialLead = /^(?<word>\p{L}+)\.?\s*[:：]?\s*(?=[+(\p{Nd}])/u;

const dialString = /(?:\+|\()?\p{Nd}[\p{Nd} ()./-]*\p{Nd}/u;

const contactText = (raw: string) => {
  const width = /[\u3000\uFF01-\uFFEF]/u.test(raw)
    ? raw.normalize("NFKC")
    : raw;

  return width.replaceAll(/[\u061C\u200E\u200F\u2066-\u2069]/gu, "");
};

const dialValue = (label: string) => {
  const uri = /^(?:(?<label>[\p{L}\p{M}'-]+) )?tel:/iu.exec(label);

  if (uri) {
    return uri.groups?.label && !isDialWord(uri.groups.label)
      ? undefined
      : { uri: true, value: label.slice(uri[0].length) };
  }

  const lead = dialLead.exec(label);

  if (lead?.groups && isDialWord(lead.groups.word)) {
    return { uri: false, value: label.slice(lead[0].length) };
  }

  return { uri: false, value: label.replace(domesticPhoneLabel, "") };
};

const phoneField = (raw: string) => {
  if (!/\p{Nd}/u.test(raw)) {
    return;
  }

  const icon = phoneIcon.test(raw);

  const label = raw
    .replace(contactIcon, "")
    .replace(/^\*{1,2}(?<label>[^*]{1,30})\*{1,2}(?=\s|:)/u, "$<label>");

  const dialled = dialValue(label);
  const value = dialled?.value ?? "";
  const match = dialled && dialString.exec(value);

  if (!match) {
    return;
  }

  const digits = match[0].replaceAll(/[^\p{Nd}]/gu, "").length;
  const rest = value.slice(0, match.index).trim();
  const labelled = icon || dialled.uri || value !== label;

  if (
    digits < (labelled ? 6 : 7) ||
    digits > 15 ||
    value.slice(match.index + match[0].length).trim()
  ) {
    return;
  }

  if (!labelled && !/^[+(]/u.test(match[0])) {
    return;
  }

  if (rest && !(isDialWord(rest) && (icon || /[:：]$/u.test(rest)))) {
    return;
  }

  return match[0];
};

const labelsTarget = (residue: string, web: boolean) =>
  isMailLabel(residue) || isWebLabel(residue) || (web && isPageLabel(residue));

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
      !labelsTarget(residue, web) &&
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

const mailOwnership = (mail: string, senderAddress: string) => {
  const address = canonicalAddress(mail);
  const matches = address === senderAddress;

  const shared =
    address !== undefined &&
    isSharedOrganizationMailbox(address, senderAddress);

  const site = organizationDomain(senderAddress);

  const colleague =
    address !== undefined && Boolean(site) && onDomain(address, site ?? "");

  return { foreign: !(matches || shared || colleague), matches };
};

const addContact = (card: Candidate, raw: string) => {
  if (!/[@＠:：+\p{Nd}]|www[.．]/iu.test(raw)) {
    return false;
  }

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
      const owned = mailOwnership(field.mail, card.senderAddress);

      senderMatch ||= owned.matches;
      foreignMail ||= owned.foreign;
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

  if (
    (sentence.test(label) && !identityLine(label)) ||
    words === 10 ||
    requestWord.test(label)
  ) {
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

  if (isSocialHeading(label) && confirmed(card)) {
    card.profiles = true;

    return true;
  }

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
    card.needsOwner = true;
  }

  card.name ||= !card.lastContact && card.rows < 6 && name;
  card.rows += 1;
  card.end = at + 1;

  return true;
};

const forwardedHeading = new RegExp(
  `^(?:[-_ ]*)${anyOf(forwardedMessageBanner)}(?:[ :：_-]*)$`,
  "iu"
);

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

  tailEnd?: number;

  noticeEnd?: number;
}

const tailLimit = { characters: 1200, paragraphs: 3 };

const linkTarget = /\]\([^()\s]*\)|<?https?:\/\/[^\s<>)]+>?/giu;

const historyRow = new RegExp(
  `^(?:${anyOf(mailHeaderFrom, mailHeaderTo, mailHeaderCc, mailHeaderSent, mailHeaderSubject)}\\s*[:：]|[-_*=]{3,}|--.*--$)`,
  "iu"
);

const actionLink = /^\[[^\][\n]+\]\(<?[^()\s<>]+>?\)$/u;

const plainRow = (row: string) => row.replaceAll(/^[\s*_\\>]+/gu, "");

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

const introducesContact = (rows: readonly string[], i: number) => {
  if (!i || !/[.!。！:：]$/u.test(rows[i - 1])) {
    return false;
  }

  const field = contactField(contactText(rows[i]));

  return Boolean(field?.tel || field?.mail);
};

const headsCardRows = (rows: readonly string[], at: number) =>
  at < rows.length - 1 &&
  footerHeading(rows[at]) &&
  rows.slice(at + 1).some(cardEvidenceRow);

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
    asksReader(text) ||
    firstPerson.test(text) ||
    postscript.test(text) ||
    isClosing(rows[0]) ||
    rows.some(
      (row, i) =>
        row.length > maxLine ||
        row === "\u0000" ||
        historyRule(rows, i) ||
        introducesContact(rows, i) ||
        forwardedHeading.test(row) ||
        (introducedCard(row) && !headsCardRows(rows, i))
    )
  );
};

const germanAddressee =
  "\\b(?:nur|ausschließlich) für (?:den|die) (?:\\p{L}+ )?(?:adressat|adressiert|empfänger)";

const disclaimer = [
  [
    /\bvertraulich/iu,
    new RegExp(
      `(?:irrtümlich|fälschlich|versehentlich|\\b(?:wenn|falls) sie nicht\\b|\\bnicht (?:der|die) (?:richtige|beabsichtigte|vorgesehene)|${germanAddressee})`,
      "iu"
    ),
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

const germanMailFrame =
  /(?<!\p{L})(?:diese[rsm]?|der) (?:e-?mail|nachricht)(?!\p{L})/iu;

const germanRecipient = new RegExp(
  `(?:${germanAddressee}|\\bnicht (?:der|die) (?:\\p{L}+ )?(?:adressat|empfänger))`,
  "iu"
);

const germanAddresseeNotice = (text: string) =>
  unauthorisedThirdParty.test(text) &&
  germanMailFrame.test(text) &&
  germanRecipient.test(text);

const englishDisclaimerLength = 60;

const englishDisclaimerFrame =
  /\b(?:(?:this|the)\s+(?:e-?mail|mail|message|communication|transmission|information|contents?)|confidentiality notice)\b/iu;

const englishDisclaimerTopic =
  /\b(?:confidential|legally privileged|privileged)\b/iu;

const englishRestriction =
  /\bintended (?:solely|only|exclusively) for (?:the (?:use of the )?(?:named |intended )?)?(?:recipient|addressee|individual|person|entity)\b/iu;

const englishMisdelivery =
  /\b(?:not the intended (?:recipient|addressee)|if you are not (?:the |an? |its )?(?:named |intended |correct )?(?:recipient|addressee|individual|person|entity)|if you have received (?:it|(?:this|the) (?:e-?mail|message|communication|transmission))|received (?:this|it)(?: [\w-]+){0,2} (?:in error|by mistake))\b/iu;

const polishDisclaimerLength = 80;

const polishDisclaimerFrame =
  /(?:\b(?:niniejsza|ta)\s+(?:wiadomość|korespondencja|informacja)(?!\p{L})|\bnota prawna\b)/iu;

const polishDisclaimerTopic = /\bpoufn[aey]\w*\b/iu;

const polishDisclaimerScope =
  /(?:przeznaczon[ae]\s+wyłącznie dla (?:wskazanego |określonego )?adresat|nie jest(?:eś| pan| pani)? (?:właściwym |wskazanym )?adresat|przez pomyłkę|(?:otrzym\p{L}*|odebr\p{L}*).{0,30}(?:pomyłk|omyłk))/iu;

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
    !(englishDisclaimerTopic.test(text) || unauthorisedThirdParty.test(text))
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

const cjkDisclaimer = (text: string) => {
  if (
    text.length < cjkDisclaimerLength ||
    !cjkDisclaimerFrame.test(text) ||
    !cjkDisclaimerTopic.test(text)
  ) {
    return false;
  }

  const hasAddressee = cjkDisclaimerAddressee.test(text);
  const hasMisdelivery = cjkDisclaimerMisdelivery.test(text);

  return (
    (hasAddressee && hasMisdelivery) ||
    (cjkDisclaimerHeading.test(text) && (hasAddressee || hasMisdelivery))
  );
};

const matchesDisclaimer = (text: string) => {
  const trimmed = text.trim();

  const polish =
    trimmed.length >= polishDisclaimerLength &&
    polishDisclaimerFrame.test(trimmed) &&
    polishDisclaimerTopic.test(trimmed);

  const disclaims =
    englishDisclaimer(trimmed) ||
    (polish &&
      polishDisclaimerScope.test(trimmed) &&
      !unrelatedPolishRequest.test(trimmed)) ||
    cjkDisclaimer(trimmed) ||
    germanAddresseeNotice(trimmed) ||
    disclaimer.some(
      ([topic, scope]) => topic.test(trimmed) && scope.test(trimmed)
    );

  return (
    disclaims &&
    !firstPerson.test(
      withoutWriterNotice(polish ? trimmed.replaceAll(/\bi\b/gu, "") : trimmed)
    )
  );
};

const ruleOnly = (rows: readonly string[]) => rows.every(isRuleRow);

const decorative = (row: string) => {
  if (!/!\[/u.test(row)) {
    return false;
  }

  let rest = row;

  for (let pass = 0; pass < 2; pass += 1) {
    rest = rest
      .replaceAll(/!\[[^\][\n]*\]\([^()\n]*\)/gu, "")
      .replaceAll(/\[\s*\]\(<?[^()\s<>]*>?\)/gu, "");
  }

  return !/[^\s|·•/\\]/u.test(rest);
};

const thisMail =
  "(?:(?:this|diese|dieses|cet?|cette|ce|este|esta|questo|questa|deze|dit|esse|essa|detta|denne|dette|tę|tego|tento|tuto) )?(?:e-?mails?|mails?|message|nachricht|courriel|correo(?: electrónico)?|mensaje|messaggio|bericht|mensagem|mejl|wiadomość|zprávu)";

const printNotice = new RegExp(
  `^(?:please |bitte |merci de |por favor,? |per favore,? )?(?:consider|think (?:of|about)|respect|denken sie an|denk(?:e|t)? an|schonen sie|pensez à|piense en|pensa al(?:l['’])?|denk aan|pense no|tänk på|tænk på|pomyśl o) ?(?:the |our |die |unsere |l['’]|el |het |nosso |meio )?(?:environment|umwelt|environnement|medio ?ambiente|ambiente|milieu|miljön|miljøet|środowisku),? (?:before|prior to|bevor|vor dem|avant|antes|prima|voordat|zanim|innan|før|inden) (?:you |sie |du |ihr |u |de |di |d['’])?(?:(?:print(?:ing)?|druck(?:en)?|ausdrucken|imprimer|imprimir|stampare|skriver ut|printer|udskriver|wydrukujesz)(?: ${thisMail})?|${thisMail} (?:aus)?(?:drucken|druckst|afdrukt|print))$`,
  "iu"
);

const printPhrase = new RegExp(
  `^(?:please )?think before (?:you print|printing)$|^bitte (?:prüfen|überlegen) sie,? ob ${thisMail} (?:wirklich |tatsächlich )?(?:aus)?gedruckt werden (?:muss|soll(?:te)?)$`,
  "iu"
);

const isNotice = (part: string) =>
  printNotice.test(part) || printPhrase.test(part);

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
    parts.every((part) => isNotice(part) || isThanks(part))
  );
};

const termsNotice =
  /^(?:wir arbeiten|we (?:operate|trade|work))(?: (?:ausschließlich|nur|stets|exclusively|only))? (?:auf (?:der )?(?:grundlage|basis)|gemäß|nach|on the basis of|under|according to)(?: (?:der|den|unserer|unseren|our|the))?(?: (?:allgemeinen|deutschen|general|standard)){0,2} (?:ADSp(?: \d{4})?|spediteurbedingungen|geschäftsbedingungen|AGB|terms and conditions)(?:,? (?:(?:in|der|jeweils|neuesten?|aktuellen?|gültigen?|geltenden?) ){1,4}fassung)?$/iu;

const termsDetail = (part: string) =>
  /(?<!\p{L})ADSp(?!\p{L})/u.test(part) && /haftung/iu.test(part);

const isTermsNotice = (row: string) => {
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

const mailWord = /(?<!\p{L})(?:e-?mail|mail|message|nachricht)(?!\p{L})/iu;
const wrappedWidth = 45;
const endsSentence = (row: string) => /[.!]$/u.test(row);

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

    return isRuleRow(row) ? [] : [row];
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
    disclaimerSentences(text)
  );
};

const disclaimerSentences = (text: string) =>
  text
    .split(/[.!]\s+/u)
    .every((part) => disclaimerStart.test(part) && disclaimerTerm.test(part));

const disclaimerRowLength = 240;

/**
 * A sentence of a confidentiality notice short enough to stand on one row below a card, as
 * "Diese E-Mail kann vertrauliche Informationen enthalten." does: every sentence starts like a
 * disclaimer and speaks of confidentiality, the addressee or what is forbidden, and nothing in
 * it asks, requests or speaks of the writer.
 */
export const isShortDisclaimer = (raw: string) => {
  const text = raw.replaceAll(/[*_\\]/gu, "").trim();

  return (
    text.length <= disclaimerRowLength &&
    !/[\d?？]/u.test(text) &&
    endsSentence(text) &&
    !requestWord.test(text) &&
    !firstPerson.test(withoutWriterNotice(text)) &&
    disclaimerSentences(text)
  );
};

const legalRow = perRow((row) =>
  isLegalNotice(row.replaceAll(/[*_]/gu, "").trim(), row)
);

const footerParagraph = (rows: readonly string[]) => {
  const text = rows.join(" ").replaceAll(linkTarget, "]");

  return (
    rows.every(decorative) ||
    (!/[?？]/u.test(text) &&
      !postscript.test(text) &&
      matchesDisclaimer(text)) ||
    rows.some(legalRow)
  );
};

const footerRow = perRow((row) => footerParagraph([row]));

/** Legal notices, confidentiality disclaimers and rows of logos, which follow a card at any length. */
export const isFooterParagraph = (rows: readonly string[]) =>
  rows.length === 1 ? footerRow(rows[0]) : footerParagraph(rows);

/** Whether the sender sent source lines `start` to `end` before, outside quotes. */
export type SentBefore = (start: number, end: number) => boolean;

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

const paragraphsOf = (lines: readonly string[], from: number, end: number) => {
  const found: { at: number; rows: string[] }[] = [];
  let paragraph: string[] = [];

  for (let i = from; i <= end; i += 1) {
    const row = i < end ? lines[i].trim() : "";

    if (row) {
      paragraph.push(row);
    } else if (paragraph.length) {
      found.push({ at: i, rows: paragraph });
      paragraph = [];
    }
  }

  return found;
};

const headsTemplate = (rows: readonly string[], next?: readonly string[]) =>
  rows.length === 1 &&
  footerHeading(rows[0]) &&
  next !== undefined &&
  next.some(cardEvidenceRow) &&
  isTemplateParagraph(next);

const tailBudget = () => {
  let paragraphs = 0;
  let characters = 0;

  return (rows: readonly string[]) => {
    paragraphs += 1;
    characters += rows.join("").length;

    return (
      paragraphs > tailLimit.paragraphs || characters > tailLimit.characters
    );
  };
};

const typedTemplate = (
  rows: readonly string[],
  at: number,
  sentBefore?: SentBefore
) =>
  isTemplateParagraph(rows) &&
  !rows.some((row) => isTypedReference(row)) &&
  (!isProse(rows) || sentBefore?.(at - rows.length, at) === true);

const templateTail = (
  from: number,
  lines: readonly string[],
  end: number,
  sentBefore?: SentBefore
) => {
  const exceeds = tailBudget();
  let tailEnd: number | undefined;
  let authored = false;
  const ends: [number, boolean][] = [];
  let footer = false;
  let rule: number | undefined;

  const found = paragraphsOf(lines, from, end);

  for (const [n, { at: i, rows }] of found.entries()) {
    if (ruleOnly(rows)) {
      rule = rows.join("").includes("\\") ? undefined : i;
      continue;
    }

    const notice =
      isFooterParagraph(rows) || rows.every((text) => isTemplateNotice(text));

    footer ||= notice;

    const heading = headsTemplate(rows, found[n + 1]?.rows);
    const cardLike = heading || rows.every(cardEvidenceRow);

    if (!(footer || cardLike) && exceeds(rows)) {
      return { complete: false };
    }

    if (
      !authored &&
      (notice || heading || typedTemplate(rows, i, sentBefore))
    ) {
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

const cardRange: (card: Candidate, known?: boolean) => SignatureRange = (
  card,
  known = false
) => {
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
    return { ...range, signatureEvidence: "layout" as const };
  }

  return tailEnd === undefined ? range : { ...range, noticeEnd, tailEnd };
};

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

const signedTeamFooter = (
  lines: readonly string[],
  lower: number,
  end: number,
  owner?: string
) => {
  if (!owner) {
    return;
  }

  const team = teamFooterStart(lines, lower, end, owner);

  if (team === undefined || team <= lower) {
    return;
  }

  let before = team - 2;

  while (before >= lower && !lines[before].trim()) {
    before -= 1;
  }

  if (before < lower || introducedCard(lines[before].trim())) {
    return;
  }

  const above = lines[team - 1].trim();

  if (isClosing(above) || isThanks(above)) {
    const range: SignatureRange = { end, start: team };

    return range;
  }
};

const leadRows = 4;
const leadNameWords = 3;

const nameParticle =
  /^(?:de|van|von|da|der|den|del|della|di|dos|du|ten|ter|zu|zur)$/u;

const leadRowOf = (raw: string) => {
  const label = cardLabel(raw);
  const closing = raw === "\u0000" ? undefined : closingOf(label);

  if (closing?.tier === "exact" || closing?.tier === "loose") {
    return "closing";
  }

  if (closing?.tier === "thanks") {
    return "thanks";
  }

  const name =
    identityLine(label) &&
    label.split(/\s+/u).filter((word) => !nameParticle.test(word)).length <=
      leadNameWords &&
    !/\p{N}/u.test(label);

  return name || isRuleRow(raw) ? "name" : undefined;
};

const fullNameWords = 4;

const thankedName = (lines: readonly string[], at: number, top: number) => {
  const name = cardLabel(lines[top] ?? "");
  const words = name.split(/\s+/u).length;

  return (
    isThanksClosing(lines[at]) &&
    top - at <= 2 &&
    identityLine(name) &&
    !namesTeam(name) &&
    words >= 2 &&
    words <= fullNameWords &&
    !/\p{N}/u.test(name)
  );
};

/**
 * Where the rows that sign a card start: the sign-off, the writer's name and small marks that
 * stand directly above the card the scan found, as "Danke und viele Grüße" and "David" above
 * a card that repeats the name. A row that only thanks stays out, because "Thanks" alone can
 * be the whole answer; the names below it still join.
 */
export const signedLeadStart = (
  lines: readonly string[],
  lower: number,
  range: { start: number }
) => {
  let top = range.start;
  let rows = 0;
  const first = lines[range.start]?.trim() ?? "";
  const signed = closingOf(cardLabel(first)) !== undefined;

  for (let i = range.start - 1; i >= lower && rows < leadRows; i -= 1) {
    const raw = lines[i].trim();
    const kind = raw ? leadRowOf(raw) : "blank";

    if (kind === "blank") {
      continue;
    }

    if (!kind || (kind !== "name" && signed && !rows)) {
      break;
    }

    if (kind === "closing") {
      return i;
    }

    if (kind === "thanks") {
      return thankedName(lines, i, top) ? i : top;
    }

    top = i;
    rows += 1;
  }

  return range.start;
};

const withSignedLead = (
  lines: readonly string[],
  lower: number,
  range: SignatureRange
) => {
  const start = signedLeadStart(lines, lower, range);

  return start === range.start ? range : { ...range, start };
};

const forwardedRow = (raw: string) =>
  raw.length < 100 && forwardedHeading.test(raw);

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

    if (forwardedRow(raw)) {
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

  const range =
    (card && lastCardRange(card, lines, end, knownFooter, sentBefore)) ??
    ownedPrefix ??
    signedTeamFooter(lines, lower, end, owner);

  return range && withSignedLead(lines, lower, range);
};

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
  isRuleRow(row) ||
  ruleOnly([row]);

const linkedMailbox = /^mailto:(?<address>[^?#]+)/iu;
const digitsOf = (value: string) => value.replaceAll(/\P{Nd}/gu, "");

const sameNumber = (label: string, href: string) =>
  !/^[\p{Nd}\s+()./-]{7,}$/u.test(label.trim()) ||
  digitsOf(href.replaceAll(/%[\da-f]{2}/giu, "")).endsWith(
    digitsOf(label).replace(/^0+/u, "")
  );

const sameMailbox = (shown: string, href: string) => {
  const address = linkedMailbox.exec(href)?.groups?.address;

  return (
    address !== undefined &&
    (!/@|%40/u.test(address) ||
      canonicalAddress(address) === canonicalAddress(shown))
  );
};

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

const numberLabel =
  /^(?:postfach|pf|po|p\.o\.|box|bp|apartado|casella|postbus|skrytka|hr[ab]|ust|ust-?id|vat|uid|steuer\p{L}*|st\.?-?nr\.?|tax|reg\.?|register\p{L}*|registered|amtsgericht|handelsregister|kvk|siret|siren|rcs|nip|regon|krs|ičo|dič|cvr|abn|acn|company|firmenbuch|fn|zvr|iban|bic|swift|bank\p{L}*|konto\p{L}*|blz|account|sort)$/iu;

const numberedRow =
  /^(?<name>\p{L}[\p{L}\p{M}'’/-]*\.?(?:\s+[\p{L}\p{M}'’#/-]+\.?){0,4})(?:\s*[:：|│]\s*|\s+[–—-]\s+|\s+)[#№]?\s?(?<number>\d[\d\s()./–-]*\d)$/u;

const numberedRowLength = 80;

const referenceNumber = (text: string) => {
  const groups =
    text.length <= numberedRowLength
      ? numberedRow.exec(text)?.groups
      : undefined;

  if (!groups || digitsOf(groups.number).length < 5 || registerRow.test(text)) {
    return false;
  }

  const words = groups.name.split(/[\s/]+/u);

  return !(
    isDialWord(words[0]) || words.some((word) => numberLabel.test(word))
  );
};

const registerLabel =
  /^(?:managing directors?|directors?|ceo|board|executive board|vorstand|aufsichtsrat(?:svorsitz(?:ende[rn]?)?)?|gesch[äa]ftsf[üu]hr(?:er(?:in)?|ende|ung)|inhaber(?:in)?|handelsregister|register(?:gericht| court)?|court of registration|registration(?: court| no\.?| number)?|company (?:no\.?|number|registration)|hr[ab](?: nr\.?)?|ust\.?-?id(?:\.?-?nr\.?)?|vat(?: id| no\.?| number| reg(?:istration)?(?: no\.?)?)?|tax id|steuer-?nr\.?|steuernummer|sitz(?: der gesellschaft)?|gerichtsstand)$/iu;

const dialNumber = /^\+?[\d ()./-]{6,}$/u;

const dialNumbers = (value: string) =>
  value.split(/[,;]\s+|\s+[/|]\s+/u).every((part, i) => {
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

  if (isWebLabel(first)) {
    return /\]\(|https?:\/\/|www\./iu.test(value);
  }

  return isMailLabel(first) && mailbox.test(` ${value}`);
};

const referenceLabel =
  /(?:^|[\s/-])(?:(?:order|customer|client|invoice|ticket|ref|reference|case|login|user|account|id|no|nr|number|commande|facture|pedido|factura|ordine|fattura|address|delivery|deliver|shipping|ship|pickup|pick-up|collection|meeting|venue|destination|site visit)\b|adress|anschrift|liefer|versand|abhol|treffpunkt|termin|kunde|bestell|rechnung|auftrag|vorgang|aktenzeichen|livraison|entrega|consegna|ritiro|retrait)/iu;

/** Whether a label names an order, a customer, a delivery or a meeting place, as "Rechnung" does. */
export const isReferenceLabel = (label: string) =>
  referenceLabel.test(label.trim());

const officeWord =
  /^(?:office|head ?office|headquarters|hq|branch|site|location|studio|plant|warehouse|b[üu]ro|niederlassung|standort|zentrale|hauptsitz|filiale|gesch[äa]ftsstelle|werk|lager|bureau|si[èe]ge|agence|sede|oficina|filial|vestiging|kantoor|ufficio)$/iu;

const isOfficeLabel = (name: string) => {
  const label = name.trim();
  const words = label.split(/\s+/u);

  return (
    !referenceLabel.test(label) &&
    words.length <= 3 &&
    words.every((word) => officeWord.test(word) || /^\p{Lu}/u.test(word))
  );
};

const cardFieldWords = 6;

/**
 * A field of a card that names the sender's role or office with a short value, as
 * "Abteilung: Vertrieb", "Position: Head of Sales" or "Büro: Hauptstr. 1" does.
 */
export const isCardField = (raw: string) => {
  const field = fieldLabel.exec(visibleText(raw.trim()))?.groups;

  if (!field) {
    return false;
  }

  const name = field.name.trim();

  return (
    (isRoleLabel(name) ||
      name.split(/\s+/u).every((word) => officeWord.test(word))) &&
    field.value.split(/\s+/u).length <= cardFieldWords &&
    !/[.!?？…]$/u.test(field.value.trim())
  );
};

const officeValue = (name: string, value: string) =>
  isOfficeLabel(name) &&
  /(?:^|[\s,|])(?:(?:\p{Lu}{1,2}[- ])?\d{4,5}\s+\p{Lu}|\p{Lu}{2} \d{5}(?:-\d{4})?(?!\d))/u.test(
    value
  ) &&
  /(?:\+|(?<!\d)0)\d[\d\s()./-]{6,}\d/u.test(value);

const seatLabel =
  /^(?:postanschrift|hausanschrift|firmenanschrift|besucher(?:adresse|anschrift)|(?:postal|mailing|visiting|visitors?) address|adresse postale|bezoekadres|postadres)$/iu;

const seatValue = (name: string, value: string) =>
  (seatLabel.test(name.trim()) || isCardAddressLabel(name)) &&
  value.length <= 100 &&
  /\d/u.test(value) &&
  !legalProse.test(value);

const isRegisterField = (name: string, value: string) =>
  registerLabel.test(name.trim()) && !legalProse.test(value);

const unknownField = (row: string) => {
  const label = row.replaceAll(/[*_]/gu, "").trim().replace(contactIcon, "");
  const field = fieldLabel.exec(label)?.groups;

  if (!field || field.name.trim().split(/\s+/u).length > 3) {
    return false;
  }

  return !(
    isSocialHeading(label) ||
    contactCells(row) ||
    reachable(field.name, field.value) ||
    officeValue(field.name, field.value) ||
    seatValue(field.name, field.value) ||
    isRegisterField(field.name, field.value) ||
    registerRow.test(label)
  );
};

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
  if (postscript.test(text)) {
    return "postscript";
  }

  if (requestWord.test(text) && !contactCells(row)) {
    return "request";
  }

  const plain = text.replaceAll(/(?<!\S)\S*@\S+|\bwww\.\S+/giu, " ").trim();
  const words = plain.split(/\s+/u);

  if (words.length >= 5 && speaksFirstPerson(plain)) {
    return "first-person";
  }

  if (isReferral(text)) {
    return "introduced";
  }

  if (isCardLegalRow(plain) || isTitleList(plain)) {
    return;
  }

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
export const rowObjection: (raw: string) => CardObjection | undefined = perRow(
  (raw) => {
    const row = raw.trim();

    if (!row || row === "\u0000" || row.length > maxLine || isDecoration(row)) {
      return;
    }

    const text = visibleText(row);

    if (/[?？]/u.test(text)) {
      return "question";
    }

    if (closingOf(text) || isTeamSignature(text)) {
      return;
    }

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
  }
);

const dialLength = 7;

/**
 * A field that names an order, an invoice or a ticket for this mail, such as `Order: 4711-22`,
 * rather than a row of a company template. A phone number under such a label does not count.
 */
export const isTypedReference = (raw: string) => {
  const field = fieldLabel.exec(visibleText(raw.trim()))?.groups;

  return (
    field !== undefined &&
    isReferenceLabel(field.name) &&
    digitsOf(field.value).length < dialLength &&
    rowObjection(raw) === "label"
  );
};

const cardLabel = (row: string) => row.replaceAll(/[*_]/gu, "").trim();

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

const textQuestion = new RegExp(
  `${wordStart}${anyOf(quotedTextPointer)}\\s+${anyOf(quotedTextNoun)}${wordEnd}`,
  "iu"
);

const leadsIn = (previous: string) => {
  const text = visibleText(previous);

  return (
    introducedCard(text) ||
    (/[?？]$/u.test(text) && textQuestion.test(text)) ||
    (requestWord.test(text) && !/[.!?。！？]["”»)]?$/u.test(text))
  );
};

const answers = (previous: string) =>
  /^\s*>/u.test(previous) ||
  /[?？]["”»)]?$/u.test(visibleText(previous).replace(/[:：]$/u, ""));

/**
 * Why a block of source rows, blank rows included, is not the sender's card. `above` holds the
 * rows above the block from the nearest sign-off on, or at least the nonblank line above it;
 * `owned` tells whether a row names the sender or the sender's organization sent it before.
 */
export const cardObjection: (
  rows: readonly string[],
  above?: readonly string[],
  owned?: boolean
) => CardObjection | undefined = (rows, above = [], owned = false) => {
  const previous = above.findLast((row) => row.trim());
  const first = rows.find((row) => row.trim());
  const signedOff = first !== undefined && isSignOff(cardLabel(first));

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
