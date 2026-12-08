import {
  hasLocalizedClosing,
  hasLocalizedLegalHeading,
} from "./signature-vocabulary.ts";

// Vocabulary names supporting roles. A keyword never supplies a contact channel.
const closing =
  /^(?:(?:danke und |viele |liebe |beste |freundliche |herzliche )?gr(?:uß|üße|uss|üsse)|(?:und )?mit (?:den |den aller)?(?:besten|freundlichen|herzlichen) gr[üu](?:ß|ss)en)[,!.]?$/iu;

const namedClosing =
  /^(?:Grüße,\s+\p{Lu}[\p{L}\p{M}'’-]*(?: +\p{Lu}[\p{L}\p{M}'’-]*)?|[\p{Script=Hangul}]{2,6}\s+(?:올림|드림))[,.]?$/u;

const isClosing = (line: string) =>
  line.length <= 80 &&
  (closing.test(line) || namedClosing.test(line) || hasLocalizedClosing(line));

const legalField =
  /^(?:registergericht|amtsgericht|(?:vertretungsberechtigter )?geschäftsführer|registered office|company registration|confidential(?:ity)?(?: notice| correspondence)|this (?:e-?mail|message) is (?:confidential|intended)|siège social|domicilio social|siedziba)(?:[ :.,]|$)/iu;

const noticeLink =
  /\[(?:[*_]*(?:datenschutz(?:hinweis|erklärung)|privacy polic|politique de confidentialité|política de privacidad|allgemeine[nr]? (?:geschäfts|einkaufs)bedingungen|terms and conditions))[^\]\n]{0,48}\]/iu;

const taxId =
  /^(?:steuernummer|umsatzsteuer[ -]?(?:id|identifikationsnummer)|ust[.-]?id|vat(?: id| number)?|n° de tva|nif|nip)\s*:\s*[\p{Lu}\d][\d\p{Lu} ./-]{3,30}$/iu;

const noticeIntro =
  /^(?:bitte beachten sie unsere|die informationen zur datenverarbeitung|please refer to our|please (?:read|see) our)\b/iu;

const image = /^(?:!\[[^\]\n]*\]\([^)\n]+\)|\[cid:[^\]\n]+\])$/iu;

const identity =
  /^(?:\p{Lu}[\p{L}\p{M}’'-]*(?: +(?:\p{Lu}[\p{L}\p{M}’'-]*|de|van|von|da)){0,4}|\p{Lo}[\p{Lo}\p{M}’'·-]*(?: +\p{Lo}[\p{Lo}\p{M}’'·-]*){0,3})$/u;

const ornamentalRule = /^(?:[─━═_=-]{3,80}|[✦✧◆◇•·](?:\s*[✦✧◆◇•·]){2,24})$/u;

// A spaced separator can join a person's name and role on one visual line.
const identityLine = (line: string) => {
  if (line.length > 80) {
    return false;
  }

  if (identity.test(line)) {
    return true;
  }

  if (!/[│|｜·•]/u.test(line)) {
    return false;
  }

  const [name, role, extra] = line.split(/\s+[│|｜·•]\s+/u, 3);

  return (
    role !== undefined &&
    extra === undefined &&
    /^[\p{L}\p{M}][\p{L}\p{M} '-]{0,40}$/u.test(role) &&
    identity.test(name)
  );
};

const mailbox =
  /(?:^|[\s<([:|])[\p{L}\p{M}\d._%+'-]+@[\p{L}\p{M}\d.-]+\.\p{L}[\p{L}\p{M}]+/iu;

const website = /(?:^|[\s([<|])(?:https?:\/\/|www\.)/iu;

const domesticPhoneLabel =
  /^(?:tel(?:efon|ephone)?|fon|phone|mobile?)\s*[.: ]\s*/iu;

const sentence = /[?!。！？]|[.!]\s*$|[:：]$/u;

const socialHeading =
  /^(?:follow us|social media|suivez-nous|síguenos|folgen sie uns)\s*[:：]$/iu;

const horizon = 60;
const maxLine = 2048;

interface Candidate {
  start: number;
  end: number;
  anchor: "closing" | "decoration" | "name";
  name: boolean;
  legal: boolean;
  mail: boolean;
  web: boolean;
  phone: boolean;
  rows: number;
  lastContact: number;
}

const confirmed = (card: Candidate) => {
  const count = Number(card.mail) + Number(card.web) + Number(card.phone);

  return (
    card.name &&
    count >= 2 &&
    (card.anchor === "closing" ||
      (card.anchor === "decoration" && (card.mail || card.legal)) ||
      (count === 3 && card.legal))
  );
};

// Referral headings introduce other people's contact information.
const referral = [
  /\b(?:contact (?:this|the following|our supplier)|(?:their|her|his) contact details|(?:the following|the selected) contact)\b/iu,
  /\b(?:kontaktdaten (?:von|unser)|(?:seine|ihre|deren) kontaktdaten|(?:ses|leurs) coordonnées|coordonnées (?:du|de notre)|datos de contacto de)\b/iu,
  /(?:对方|對方)的(?:联系方式|聯絡方式)|(?:担当者|先方)の連絡先/u,
];

const introducedCard = (line: string) =>
  /[:：]$/u.test(line) ||
  referral.some((pattern) => pattern.test(line.slice(-240)));

const findAnchor = (
  raw: string,
  previous: string,
  separated: boolean,
  at: number,
  images?: ReadonlySet<string>
): Candidate | undefined => {
  if (!previous || raw.length > maxLine) {
    return;
  }

  const label = raw.replaceAll(/[*_]/gu, "").trim();
  const signoff = isClosing(label);

  const decorated =
    image.test(raw) || images?.has(raw) || ornamentalRule.test(raw);

  const name = identityLine(label);

  if (
    (signoff ||
      (separated &&
        (decorated || name) &&
        !/[?？]$/u.test(previous) &&
        !isClosing(previous))) &&
    !introducedCard(previous)
  ) {
    const layout = decorated ? "decoration" : "name";

    return {
      anchor: signoff ? "closing" : layout,
      end: at,
      lastContact: 0,
      legal: false,
      mail: false,
      name: namedClosing.test(label) || (name && !signoff),
      phone: false,
      rows: 0,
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
    legalField.test(label) ||
    (noticeIntro.test(label) && noticeLink.test(raw)));

const contactIcon = /^(?:[☎☏✆📞📱✉📧📨📩🌐🔗]\uFE0F?)\s*/u;
const phoneIcon = /^[☎☏✆📞📱]/u;
const shortLabel = /^[\p{L}\p{M}'-]+(?: +[\p{L}\p{M}'-]+)?[.:]?$/u;
const webTarget = /(?:https?:\/\/|www\.)[^\s<>)]*/giu;
const targetSyntax = /\[[^\]\n]*\]\([^)\n]+\)|[^\s<>@]+@[^\s<>@]+/gu;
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

  const linked = label.replace(
    /^\[[^\]\n]*\]\(<?(?<href>tel:[^<>)]+)>?\)$/iu,
    "$<href>"
  );

  const uri = /^(?:[\p{L}\p{M}'-]+(?: +[\p{L}\p{M}'-]+)? )?tel:/iu.exec(linked);

  const value = uri
    ? linked.slice(uri[0].length)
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

  // An unrecognized local label needs an international number and a field colon.
  if (!labelled && !/^[+(]/u.test(match[0])) {
    return;
  }

  if (rest && !(shortLabel.test(rest) && (icon || rest.endsWith(":")))) {
    return;
  }

  return match[0];
};

// Split compact card rows before combining their channels. Every cell must look
// like a contact field, so prose after a valid link remains authored content.
const contactField = (raw: string) => {
  const line = raw.replace(contactIcon, "");
  const web = website.test(line);
  const other = web ? line.replaceAll(webTarget, "") : line;
  const mail = other.includes("@") && mailbox.test(other);
  const number = !web && !mail && phoneField(raw);

  if (!(web || mail || number) || /[?？](?:\s|$)/u.test(line)) {
    return;
  }

  if (!number) {
    const residue = line
      .replaceAll(targetSyntax, "")
      .replaceAll(webTarget, "")
      .replaceAll(/[|/*_\\<>]+/gu, " ")
      .trim();

    if (
      residue &&
      (!shortLabel.test(residue) ||
        (residue.includes(" ") &&
          !(residue.endsWith(":") || contactIcon.test(raw))))
    ) {
      return;
    }
  }

  return { mail, tel: Boolean(number), web };
};

const addContact = (card: Candidate, raw: string) => {
  if (!/[@＠:：+\p{Nd}]|www[.．]/iu.test(raw)) {
    return false;
  }

  const line = contactText(raw).replaceAll(/!\[[^\]\n]*\]\([^)\n]*\)/gu, "");
  let mail = false;
  let tel = false;
  let web = false;

  for (const cell of line.split(/\s+(?:[│|·•]|\/\/|\\\|)\s+/u)) {
    const field = contactField(cell.trim());

    if (!field) {
      return false;
    }

    mail ||= field.mail;
    tel ||= field.tel;
    web ||= field.web;
  }

  card.mail ||= mail;
  card.phone ||= tel;
  card.web ||= web;

  return true;
};

const isIdentityRow = (raw: string, label: string, card: Candidate) => {
  if (card.lastContact || label.length >= 110) {
    return false;
  }

  if (card.name && /^\*[^*\n]{1,60}\*$/u.test(raw)) {
    return true;
  }

  return !sentence.test(label) && label.split(/\s+/u, 10).length < 10;
};

const appendRow = (
  card: Candidate,
  raw: string,
  at: number,
  images?: ReadonlySet<string>
) => {
  if (raw.length > maxLine) {
    return false;
  }

  const label = raw.replaceAll(/[*_]/gu, "").trim();
  const name = (!card.name || card.legal) && identityLine(label);
  const logo = image.test(raw) || images?.has(raw);

  if (socialHeading.test(label) && confirmed(card)) {
    return true;
  }

  if (isLegalNotice(label, raw)) {
    card.legal = true;
  } else if (!logo && addContact(card, raw)) {
    if (card.rows - card.lastContact >= 12) {
      return false;
    }

    card.lastContact = card.rows + 1;
  } else if (
    !logo &&
    !(card.legal && name) &&
    !isIdentityRow(raw, label, card)
  ) {
    return false;
  }

  card.name ||= !card.lastContact && card.rows < 6 && name;
  card.rows += 1;
  card.end = at + 1;

  return true;
};

// A closing or standalone logo can confirm the preceding ownership boundary.
// An unmarked business card needs corroboration through the end.
export const semanticSignatureRange = (
  lines: readonly string[],
  end: number,
  start = 0,
  images?: ReadonlySet<string>,
  extension?: (at: number) => number | undefined
) => {
  const lower = Math.max(start, end - horizon);

  if (end - lower < 3 || !containsTarget(lines, lower, end)) {
    return;
  }

  let card: Candidate | undefined;
  let previous = "";

  for (let i = lower; i < end; i += 1) {
    const raw = lines[i].trim();

    if (!raw) {
      continue;
    }

    if (!card || isClosing(raw)) {
      card = findAnchor(
        raw,
        previous,
        i > lower && !lines[i - 1].trim(),
        i,
        images
      );
    } else {
      const proven = confirmed(card);
      const after = proven ? extension?.(i) : undefined;

      if (after === undefined) {
        if (!appendRow(card, raw, i, images)) {
          if (proven && card.anchor !== "name") {
            break;
          }

          card = undefined;
        }
      } else {
        if (after <= i || after > end) {
          break;
        }

        card.end = after;
        i = after - 1;
      }
    }

    previous = raw;
  }

  if (card && confirmed(card)) {
    return { end: card.end, start: card.start };
  }
};

// Rich adapters need a complete suffix to wrap intact AST siblings.
export const semanticSignatureStart = (
  lines: readonly string[],
  end: number,
  start = 0
) => {
  const range = semanticSignatureRange(lines, end, start);

  if (range) {
    for (let i = range.end; i < end; i += 1) {
      if (lines[i].trim()) {
        return;
      }
    }

    return range.start;
  }
};
