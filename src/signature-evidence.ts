// Vocabulary names supporting roles. A keyword never supplies a contact channel.
const closing =
  /^(?:(?:danke und |viele |liebe |beste |freundliche |herzliche )?gr(?:uß|üße|uss|üsse)|(?:und )?mit (?:den |den aller)?(?:besten|freundlichen|herzlichen) gr[üu](?:ß|ss)en|best|(?:kind|warm|best) regards|cheers|sincerely|cordialement|bien cordialement|saludos(?: cordiales)?|atentamente|pozdrawiam|z poważaniem|cordiali saluti|met vriendelijke groet)[,!.]?$/iu;

const namedClosing =
  /^Grüße,\s+\p{Lu}[\p{L}\p{M}'’-]*(?: +\p{Lu}[\p{L}\p{M}'’-]*)?$/u;

const isClosing = (line: string) =>
  line.length <= 80 && (closing.test(line) || namedClosing.test(line));

const legalHeading =
  /^(?:impressum|agb|haftungsausschluss|datenschutzhinweis|mentions légales|avis de confidentialité|aviso legal|aviso de confidencialidad|nota prawna|privacy policy|disclaimer)[:.]?$/iu;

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

const mailbox = /(?:^|[\s<([:|])[\p{L}\d._%+'-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/iu;
const website = /(?:^|[\s([<|])(?:https?:\/\/|www\.)/iu;

const phone =
  /(?:^|\btel:|\s|\|)(?:\+\d|\(\d|\d)(?:[\s()./-]*\d){6,14}(?=$|[\s)|;,])/u;

const labelledPhone =
  /(?:\btel(?:efon|ephone)?|\bfon|\bphone|\bmobile?)[.: ]+\+?[\d ()/-]{6,}\d/iu;

const sentence = /[?!。！？]|[.!]\s*$|[:：]$/u;

const socialHeading =
  /^(?:follow us|social media|suivez-nous|síguenos|folgen sie uns)\s*[:：]$/iu;

const horizon = 60;
const maxLine = 2048;

interface Candidate {
  start: number;
  end: number;
  anchor: "closing" | "image" | "name";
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
      (card.anchor === "image" && (card.mail || card.legal)) ||
      (count === 3 && card.legal))
  );
};

// Referral headings introduce other people's contact information.
const introducedCard =
  /[:：?？]$|\b(?:contact (?:this|the following|our supplier)|(?:their|her|his) contact details|kontaktdaten (?:von|unser)|coordonnées (?:du|de notre)|datos de contacto de)\b/iu;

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
  const logo = image.test(raw) || images?.has(raw);
  const name = label.length <= 64 && identity.test(label);

  if (
    signoff ||
    (separated && (logo || name) && !introducedCard.test(previous))
  ) {
    const layout = logo ? "image" : "name";

    return {
      anchor: signoff ? "closing" : layout,
      end: at,
      lastContact: 0,
      legal: false,
      mail: false,
      name: name && !signoff,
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

    if (line.length <= maxLine && /@|:\/\/|www\./iu.test(line)) {
      return true;
    }
  }

  return false;
};

const isLegalNotice = (label: string, raw: string) =>
  !/[?？]/u.test(label) &&
  (legalHeading.test(label) ||
    taxId.test(label) ||
    legalField.test(label) ||
    (noticeIntro.test(label) && noticeLink.test(raw)));

const unlabelledPhone = /^(?:\+|\()[\d ()/-]{6,24}\d$/u;

const targetSyntax =
  /\[[^\]\n]*\]\([^)\n]+\)|(?:https?:\/\/|www\.)\S+|\S+@\S+|(?:tel:)?(?:\+|\()\d[\d ()./-]*\d/giu;

// Match structured contact fields. Words left over after removing the targets
// must form a short label. An instruction containing an address is still prose.
const addContact = (card: Candidate, raw: string) => {
  if (!/[@:\d]|www\./iu.test(raw)) {
    return false;
  }

  const line = raw.includes("![")
    ? raw.replaceAll(/!\[[^\]\n]*\]\([^)\n]*\)/gu, "")
    : raw;

  const mail = line.includes("@") && mailbox.test(line);
  const web = website.test(line);

  const tel =
    labelledPhone.test(line) ||
    unlabelledPhone.test(line) ||
    (/tel:/iu.test(line) && phone.test(line));

  if (!(mail || web || tel) || /[?？](?:\s|$)/u.test(line)) {
    return false;
  }

  const residue = line
    .replace(labelledPhone, "")
    .replaceAll(targetSyntax, "")
    .replaceAll(/[|/*_\\<>]+/gu, " ")
    .trim();

  if (residue && !/^[\p{L}\d'-]+(?: +[\p{L}\d'-]+)?[:.]?$/u.test(residue)) {
    return false;
  }

  card.mail ||= mail;
  card.web ||= web;
  card.phone ||= tel;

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
  const name = label.length <= 64 && identity.test(label);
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
