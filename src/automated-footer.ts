import { profileHost } from "./mail-domain.ts";
import { registerRow } from "./register-row.ts";
import { perRow } from "./row-cache.ts";
import { legalForm } from "./signature-core.ts";
import { identityLine, isFooterParagraph } from "./signature-evidence.ts";
import {
  asksReader,
  helpLeadOf,
  isCompanyHeading,
  isHelpLabel,
  isMessageReferenceLabel,
  isOfficerLabel,
  isPrivacyNotice,
  isRuleRow,
  isSignOff,
  isSocialHeading,
  namesMessage,
  namesRegister,
  opensNotice,
  tellsOfError,
} from "./signature-lexicon.ts";

type FooterKind =
  | "address"
  | "company"
  | "copyright"
  | "links"
  | "notice"
  | "powered"
  | "reference"
  | "register"
  | "social"
  | "system"
  | "team";

type RowKind = FooterKind | "rule" | "weak";

interface Row {
  text: string;
  outside: string;
  labels: string[];
  hrefs: string[];
  images: number;
}

const maxRow = 600;
const maxSource = 8192;
const maxRows = 40;
const teamReach = 6;
const linkWords = 4;

const imageToken =
  /!\[[^\][\n]*\]\(<?[^()\s<>]*>?(?:\s+"[^"\n]*")?\)|\[cid:[^\]\n]+\]/gu;

const linkToken =
  /\[(?<label>[^\][\n]*)\]\(<?(?<href>[^()\s<>]+)>?(?:\s+"[^"\n]*")?\)/gu;

const bareLink = /<?(?<href>(?:https?:\/\/|www\.)[^\s<>]+)>?/giu;
const invisible = /[\u00AD\u200B-\u200F\u2060\uFEFF]/gu;

const clean = (value: string) =>
  value
    .replaceAll(invisible, "")
    .replaceAll(/[*_\\]/gu, "")
    .trim()
    .replace(/^#{1,6}\s+/u, "")
    .replaceAll(/[ \u00A0\u2007\u202F]{3,}|\t/gu, " · ")
    .replaceAll(/\s+/gu, " ");

const parseRow = (raw: string) => {
  const labels: string[] = [];
  const hrefs: string[] = [];
  let images = 0;

  const text = raw.replaceAll(imageToken, () => {
    images += 1;

    return " ";
  });

  for (const { groups } of text.matchAll(linkToken)) {
    labels.push(groups?.label.trim() ?? "");
    hrefs.push(groups?.href ?? "");
  }

  const outside = text
    .replaceAll(linkToken, " ")
    .replaceAll(bareLink, (_, href: string) => {
      hrefs.push(href);

      return " ";
    });

  return {
    hrefs,
    images,
    labels,
    outside: clean(outside),
    text: clean(text.replaceAll(linkToken, "$<label>")),
  } satisfies Row;
};

const hostOf = (href: string) => {
  const url = URL.parse(/^www\./iu.test(href) ? `https://${href}` : href);

  return url?.hostname ?? "";
};

const separators = /^[\s|·•/,;:–-]*$/u;

const rule = /^[-_=*─━═\s]{3,}$/u;

const firstPerson = /(?:^|[^\p{L}'’])I(?:'m|'ve|'ll|'d)?(?=[^\p{L}'’]|$)/u;

const ownWords = /(?<!\p{L})(?:my|ich|mein(?:e[mnrs]?)?|mir|mich)(?!\p{L})/iu;

const postscript = /^p\.?\s?s\b/iu;

const typed = (text: string) =>
  /[?？]/u.test(text) ||
  postscript.test(text) ||
  firstPerson.test(text) ||
  ownWords.test(text);

const brand =
  "(?!(?:hi|hello|hey|hallo|dear|liebe[sr]?|moin|servus|my|mein)\\b)[\\p{L}\\p{N}][\\p{L}\\p{N}&.'’+-]*(?:\\s+[\\p{L}\\p{N}&][\\p{L}\\p{N}&.'’+-]*){0,4}";

const teamPatterns = [
  new RegExp(
    `^(?:(?:the|your|ihr|dein|euer|das|unser|het|uw|jouw|je)\\s+)?${brand}[\\s-]team$`,
    "iu"
  ),
  new RegExp(
    `^(?:(?:ihr|dein|euer|das)\\s+)?team\\s+(?:(?:von|der|des|di|de)\\s+)?${brand}$`,
    "iu"
  ),
  new RegExp(
    `^(?:l['’]|votre\\s+|el\\s+|o\\s+|a\\s+)?(?:équipe|equipo|equipa|equipe|time)\\s+(?:de\\s+|d['’]|du\\s+|da\\s+|do\\s+)?${brand}$`,
    "iu"
  ),
];

const maxTeam = 60;

const teamDeterminer =
  /^(?:the|your|ihr|dein|euer|eure|das|unser|het|uw|jouw|je|l['’]|votre|el|o|a)(?:\s|(?<=['’]))/iu;

const teamWord = /^(?:teams?|équipe|equipo|equipa|equipe|time)$/iu;

const namedTeam = (text: string) =>
  teamDeterminer.test(text) ||
  text
    .split(/[\s-]+/u)
    .every((word) => teamWord.test(word) || /^[\p{Lu}\p{N}&+]/u.test(word));

/** A row that signs a mail for a team, such as `The Quarry team` or `Ihr Quarry Team`. */
export const isTeamSignOff = (text: string) =>
  text.length <= maxTeam &&
  !/[?!:]/u.test(text) &&
  teamPatterns.some((pattern) => pattern.test(text)) &&
  namedTeam(text);

const thanks =
  /^(?:many thanks|thanks(?: again| a lot)?|thank you|danke(?: schön)?|vielen dank|besten dank|merci(?: beaucoup)?|gracias|grazie|bedankt|stay safe|take care|cheers|regards|kind regards|warm(?:est)? regards|all the best|best wishes|sincerely|happy \p{L}+ing)[,!.]?$/iu;

/** A closing above a team or company name, which signs a notification as much as a person. */
export const isFooterSignOff = (text: string) =>
  text.length <= 60 && (isSignOff(text) || thanks.test(text));

const signedByTeam = (text: string) => {
  const comma = text.indexOf(",");

  return (
    isTeamSignOff(text) ||
    (comma > 1 &&
      isFooterSignOff(text.slice(0, comma + 1)) &&
      isTeamSignOff(text.slice(comma + 1).trim()))
  );
};

const copyright =
  /^(?:copyright\b|©|\(c\)\s*\d{4})|(?:all rights reserved|alle rechte vorbehalten|tous droits réservés|todos los derechos reservados|tutti i diritti riservati|alle rechten voorbehouden)\.?$/iu;

const powered =
  /^(?:powered by|sent (?:with|via|by)|versendet (?:mit|über)|bereitgestellt von|propulsé par)\b/iu;

const noticePhrases = [
  /\b(?:you(?:'re|’re| are)? (?:receiv(?:e|ed|ing)|get(?:ting)?) this|this is an? (?:transactional|service|system) (?:e-?mail|email|mail|message|notification)|(?:this|the) (?:e-?mail|email|mail|message|notification|alert|newsletter) (?:was|has been|is|is being) (?:sent|generated|delivered|automatically)|(?:was|were|been) sent to \S+@|this is an? (?:automated|automatic|auto-generated|system[- ]generated) (?:message|e-?mail|mail|notification)|(?:please )?do not reply\b|(?:sent from|this is) an? (?:unmonitored|no-?reply)|unsubscribe|opt[- ]out|manage (?:your )?(?:e-?mail |notification )?(?:preferences|settings|notifications|subscriptions)|you can (?:change|update|adjust) (?:your|these|which)|because you (?:signed up|subscribed|have an account|are (?:a|an|registered|subscribed)))/iu,
  /(?:diese (?:e-?mail|nachricht|mail|benachrichtigung) (?:ging|geht|wurde|wird|ist)\b|\bdiese (?:e-?mails?|nachricht|mail|benachrichtigung) (?:\p{L}+ ){0,3}(?:erhalten|bekommen)\b|(?:sie|du) erh(?:alten|ältst) diese|keine werbung|automatisch (?:erstellt|generiert|versendet|verschickt|erzeugt)|nicht (?:direkt )?auf diese (?:e-?mail|nachricht|mail)|antworten sie nicht|abmelden|abbestellen|benachrichtigungseinstellungen)/iu,
  /(?:ne pas répondre|ce (?:message|courriel|e-?mail) (?:a été|est) (?:envoyé|généré)|se désinscrire|désabonner|no (?:responda|conteste)|este (?:mensaje|correo) (?:fue|ha sido|es) (?:enviado|generado)|darse de baja|non rispondere|questo messaggio (?:è stato|è) (?:inviato|generato)|disiscriviti|niet (?:op deze|beantwoorden)|afmelden|uitschrijven)/iu,
];

const whyNotice =
  /^(?:why (?:am I|do I|did I|have I) (?:receiv(?:e|ed|ing)|get(?:ting)?|got(?:ten)?) (?:this|these)|why did (?:this|the) (?:e-?mail|email|message|mail|notification) reach me|warum (?:erhalte|bekomme|habe) ich diese)\b[^?]{0,40}\?$/iu;

const noticeDetail =
  /(?:terms|conditions|privacy|bedingungen|datenschutz|agb|impressum|imprint|weitere|mehr|more|learn|erfahren|details|preferences|einstellungen|settings|unsubscribe|abmelde)/iu;

const isNoticePhrase = (part: string) =>
  noticePhrases.some((pattern) => pattern.test(part));

const sentences = (text: string) =>
  text
    .split(/(?<=[.!])\s+(?=\p{Lu})/u)
    .map((part) => part.trim())
    .filter(Boolean);

const isNotice = (text: string) => {
  const parts = sentences(text);

  return (
    parts.some(isNoticePhrase) &&
    parts.every((part) => isNoticePhrase(part) || noticeDetail.test(part))
  );
};

const maxSystemLine = 240;

const reasonClause =
  /^(?:because|as|since|weil|da|denn|parce que|car|porque|ya que|perché|poiché|omdat|aangezien)\s/iu;

const clauses = (sentence: string) =>
  sentence
    .split(/[,;]\s+/u)
    .map((part) => part.trim())
    .filter(Boolean);

const standingOpener = (sentence: string) => {
  const [first, ...rest] = clauses(sentence);

  return (
    first !== undefined &&
    opensNotice(first) &&
    !tellsOfError(sentence) &&
    rest.every(
      (part) =>
        isNoticePhrase(part) ||
        noticeDetail.test(part) ||
        reasonClause.test(part)
    )
  );
};

const openedNotice = (text: string) => {
  const parts = sentences(text);

  if (!parts.length || !opensNotice(parts[0])) {
    return;
  }

  if (!standingOpener(parts[0])) {
    return "typed";
  }

  const standing =
    text.length <= maxSystemLine &&
    parts.every((part) => opensNotice(part) || isNoticePhrase(part));

  return standing ? "system" : "notice";
};

const registerWords =
  /(?:handelsregister|registergericht|registernummer|unternehmensregister|firmenbuch|commercial register|stammkapital|grundkapital|share capital|capital social|company (?:no|number|registration)|registered (?:in|office|number))[^\d\n]{0,40}\d(?:[ ./-]?\d){2}/iu;

const registerCode =
  /(?<!\p{L})(?:R\.C\.S\.|RCS|HR ?[AB]|ABN|ACN|EIN|KvK|SIREN|SIRET|UID|CIF|NIF|VAT|USt|Ust|UST|MwSt|BTW|TVA)(?!\p{L})[^\d\n]{0,24}\d(?:[ ./-]?\d){2}/u;

const managing =
  /^(?:geschäftsführ(?:er(?:in|[:*/]?innen)?|ung)|geschäftsführende[rn]? gesellschafter(?:in)?|managing directors?|directors?|ceo|vorstand|inhaber(?:in)?|gérant|directeur général|amministratore(?: delegato)?|bestuurder)\s*:?\s+(?<names>.+)$/iu;

const nameList =
  /^(?:\p{Lu}[\p{L}\p{M}.'’-]*|und|and|&|,|von|van|de|der|zu)(?:\s+(?:\p{Lu}[\p{L}\p{M}.'’-]*,?|und|and|&|von|van|de|der|zu))*$/u;

const isRegister = (text: string) =>
  registerRow.test(text) ||
  registerWords.test(text) ||
  registerCode.test(text) ||
  nameList.test(managing.exec(text)?.groups?.names ?? "");

const legalTail =
  /^(?:pty|pte|co|gmbh|mbh|ag|se|ug|kg|ohg|gbr|ltd|limited|inc|llc|llp|plc|corp|corporation|sas|sarl|sa|spa|srl|bv|nv|ab|oy|as|aps|e\.k\.|spzoo|sp\.? ?z ?o\.? ?o)\.?$/iu;

const companyWords = 6;

const companyName = (cell: string) => {
  const words = cell.replace(/,(?=\s*\p{L}+\.?$)/u, "").split(/\s+/u);
  const last = words.at(-1) ?? "";

  return (
    words.length >= 2 &&
    words.length <= companyWords &&
    (legalForm.test(last) || legalTail.test(last)) &&
    words.every(
      (word) => /^[\p{Lu}\p{N}&+]/u.test(word) || legalTail.test(word)
    )
  );
};

const placeCell =
  /^(?:#?\d[\p{L}\d\s./-]{0,40}|(?:[\p{Lu}\d][\p{L}\p{M}\d.'’/-]*|de|des|du|la|le|rue|am|an|der|im|of|on|ul\.)(?:\s+(?:[\p{Lu}\d][\p{L}\p{M}\d.'’/-]*|de|des|du|la|le|rue|am|an|der|im|of|on|[a-z])){0,5})$/u;

const postalCode =
  /(?<![\p{L}\d])(?:\d{4,6}|\d{2}-\d{3}|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|(?:[AC-FHKNPRTV-Y]\d{2}|D6W) ?[\dAC-FHKNPRTV-Y]{4}|[A-Z]{2,3} \d{4,5}(?:-\d{4})?|[A-Z]{2}[- ]\d{4,5})(?![\p{L}\d])/u;

const streetCell =
  /(?:^\d{1,5}[a-z]?\s+\p{L}|\p{L}[\p{L}.'’-]*\.?\s+\d{1,5}[a-z]?$)/u;

const cellsOf = (text: string) =>
  text
    .split(/\s*[,|·•]\s*|\s{3,}/u)
    .map((cell) => cell.trim())
    .filter(Boolean);

const lettersPostcode =
  /(?<![\p{L}\d])(?:[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|(?:[AC-FHKNPRTV-Y]\d{2}|D6W) ?[\dAC-FHKNPRTV-Y]{4})$/u;

const isAddress = (cells: readonly string[]) =>
  cells.length >= 2 &&
  cells.every((cell) => placeCell.test(cell)) &&
  (cells.some((cell) => streetCell.test(cell)) ||
    (cells.length >= 3 && lettersPostcode.test(cells.at(-1) ?? ""))) &&
  cells.some((cell) => postalCode.test(cell));

const placeWord =
  "(?:\\p{Lu}[\\p{L}\\p{M}.'’/-]*|am|an|der|im|in|ob|bei|a\\.|i\\.)";

const postalLocality = new RegExp(
  `^(?:[A-Z]{1,2}[- ])?(?:\\d{4,5}|\\d{2}-\\d{3})\\s+\\p{Lu}[\\p{L}\\p{M}.'’/-]*(?:\\s+${placeWord}){0,3}$`,
  "u"
);

const streetLine =
  /^(?:\p{Lu}[\p{L}\p{M}.'’-]*(?:\s+\p{L}[\p{L}\p{M}.'’-]*){0,3}\.?\s+\d{1,5}\s?[a-zA-Z]?(?:\s?[-/]\s?\d{1,4}[a-zA-Z]?)?|\d{1,5}[a-z]?\s+\p{Lu}[\p{L}\p{M}.'’-]*(?:\s+\p{Lu}[\p{L}\p{M}.'’-]*){0,3})$/u;

const isPlace = (text: string) => {
  const cells = cellsOf(
    text.replaceAll(/\s+[,]/gu, ",").replaceAll(/ [–-] /gu, ", ")
  );

  return cells.length === 1
    ? streetLine.test(cells[0]) || postalLocality.test(cells[0])
    : isAddress(cells);
};

const isCompany = (text: string) => {
  const joined = text.replace(
    /,\s+(?=(?:inc|ltd|llc|corp|co|gmbh|ag|sa|sas)\.?(?:[\s,]|$))/iu,
    " "
  );

  const cells = cellsOf(joined);
  const [name, ...rest] = cells;

  if (name === undefined) {
    return false;
  }

  if (companyName(name)) {
    return rest.every((cell) => placeCell.test(cell));
  }

  const words = name.split(/\s+/u);

  for (let cut = 2; cut < Math.min(words.length, companyWords + 1); cut += 1) {
    if (companyName(words.slice(0, cut).join(" "))) {
      return isAddress([words.slice(cut).join(" "), ...rest]);
    }
  }

  return false;
};

const footerLabel =
  /^(?:privacy(?: policy| notice| statement)?|datenschutz(?:erklärung|hinweise|richtlinie)?|impressum|imprint|legal(?: notice)?|terms(?: of (?:service|use))?|terms (?:and|&) conditions|agb|unsubscribe|abmelden|abbestellen|help(?: center)?|hilfe|support|faq|contact(?: us)?|kontakt|preferences|einstellungen|settings|cookies?(?: policy)?|website|homepage|web|internet|blog|forum|community|mentions légales|politique de confidentialité|aviso legal|política de privacidad)$/iu;

const isLinkRow = (row: Row) => {
  const links = row.labels.length + (row.hrefs.length - row.labels.length);

  if (!links || !separators.test(row.outside)) {
    return false;
  }

  if (row.labels.some((label) => label.split(/\s+/u).length > linkWords)) {
    return false;
  }

  return (
    links >= 2 ||
    row.labels.some((label) => footerLabel.test(label.replaceAll(/[*_]/gu, "")))
  );
};

const labelledLink = /^(?<label>[\p{L} ]{2,30})\s*:\s*(?<value>\S+(?: \S+)?)$/u;

const isLabelledFooterLink = (text: string) => {
  const match = labelledLink.exec(text)?.groups;

  return (
    match !== undefined &&
    footerLabel.test(match.label.trim()) &&
    /[./]/u.test(match.value)
  );
};

const maxHelpRow = 200;

const isHelpRow = (row: Row) => {
  const lead = helpLeadOf(row.text);

  if (
    lead === undefined ||
    row.text.length > maxHelpRow ||
    !row.labels.some(isHelpLabel)
  ) {
    return false;
  }

  const rest = row.text.slice(lead.length);

  return !typed(rest) && !asksReader(rest);
};

const referenceValue = /^[\p{L}\d][\p{L}\d./#-]{3,60}$/u;

const machineId = /^(?=[^\d]*\d)(?=\P{L}*\p{L})[\p{L}\d.-]{12,64}$/u;

const maxReferenceLead = 120;

const isMessageReference = (text: string) => {
  const colon = text.lastIndexOf(":");
  const lead = text.slice(0, colon);
  const value = text.slice(colon + 1).trim();

  if (colon <= 0 || colon > maxReferenceLead || !referenceValue.test(value)) {
    return false;
  }

  return isMessageReferenceLabel(lead)
    ? (value.match(/\d/gu)?.length ?? 0) >= 2
    : namesMessage(lead) &&
        machineId.test(value) &&
        !firstPerson.test(lead) &&
        !ownWords.test(lead);
};

const isSocial = (row: Row) =>
  row.hrefs.length > 0 &&
  row.hrefs.every((href) => profileHost.test(hostOf(href))) &&
  separators.test(row.outside);

const reference =
  /^(?:(?:ref(?:erence|erenz)?|message[- ]?id|id|nr|no)\.?\s*[:#]?\s*)?#?[\p{L}\d][\p{L}\d./-]{2,40}$/iu;

const isWeak = (row: Row) =>
  (!row.text && (row.images > 0 || row.hrefs.length > 0)) ||
  (separators.test(row.outside) && row.hrefs.length === 1) ||
  (!/\s/u.test(row.text) &&
    reference.test(row.text) &&
    (row.text.match(/\d/gu)?.length ?? 0) >= 2);

const cellKind = (cell: string) => {
  if (isRegister(cell)) {
    return "register";
  }

  if (footerLabel.test(cell) || isLabelledFooterLink(cell)) {
    return "links";
  }

  if (copyright.test(cell)) {
    return "copyright";
  }
};

const cellsKind = (text: string) => {
  const cells = text.split(/\s+[|·•]\s+/u);

  if (cells.length < 2) {
    return;
  }

  const kinds = cells.map((cell) => cellKind(cell.trim()));

  return kinds.every(Boolean) ? kinds[0] : undefined;
};

const fieldLabel = /^[\p{L}][\p{L} .-]{1,30}:\s/u;

const headingWords = 4;

const isLegalHeading = (text: string) =>
  /[:：]$/u.test(text) &&
  (isCompanyHeading(text) ||
    isOfficerLabel(text) ||
    (namesRegister(text) && text.split(/\s+/u).length <= headingWords));

const textKind = (row: Row) => {
  const { text } = row;

  if (signedByTeam(text)) {
    return "team";
  }

  if (copyright.test(text)) {
    return "copyright";
  }

  if (powered.test(text)) {
    return "powered";
  }

  if (isNotice(text)) {
    return "notice";
  }

  if (isRegister(text)) {
    return "register";
  }

  if (isLegalHeading(text)) {
    return "register";
  }

  if (fieldLabel.test(text)) {
    return (
      cellsKind(text) ?? (isLabelledFooterLink(text) ? "links" : undefined)
    );
  }

  if (isCompany(text)) {
    return "company";
  }

  if (isPlace(text)) {
    return "address";
  }

  return cellsKind(text) ?? (isLabelledFooterLink(text) ? "links" : undefined);
};

const askedKind = (row: Row) => {
  if (whyNotice.test(row.text)) {
    return "notice";
  }

  if (isSocialHeading(row.text)) {
    return "social";
  }

  if (isHelpRow(row)) {
    return "links";
  }

  if (isMessageReference(row.text)) {
    return "reference";
  }
};

const rowKind = perRow((raw) => {
  if (raw.length > maxSource || raw.startsWith(">")) {
    return;
  }

  const row = parseRow(raw);

  if (row.text.length > maxRow) {
    return;
  }

  if ((rule.test(row.text) || isRuleRow(raw)) && !row.hrefs.length) {
    return "rule";
  }

  if (!row.text && !row.hrefs.length && !row.images) {
    return "weak";
  }

  if (isSocial(row)) {
    return "social";
  }

  if (isLinkRow(row)) {
    return "links";
  }

  if (isWeak(row)) {
    return "weak";
  }

  const asked = askedKind(row);

  if (asked !== undefined || typed(row.text)) {
    return asked;
  }

  if (isPrivacyNotice(row.text) || isFooterParagraph([raw])) {
    return "notice";
  }

  const opened = openedNotice(row.text);

  return opened === "typed" ? undefined : (opened ?? textKind(row));
});

interface Scan {
  rows: { at: number; kind: RowKind }[];
  above: number;
  ruleAbove: boolean;
  ruleBelow: boolean;
}

const previousRow = (lines: readonly string[], start: number, at: number) => {
  let i = at - 1;

  while (i >= start && !lines[i].trim()) {
    i -= 1;
  }

  return i;
};

const scanUp = (lines: readonly string[], start: number, end: number) => {
  const scan: Scan = {
    above: -1,
    ruleAbove: false,
    ruleBelow: false,
    rows: [],
  };

  for (
    let i = previousRow(lines, start, end);
    i >= start && scan.rows.length < maxRows;
    i = previousRow(lines, start, i)
  ) {
    const kind = rowKind(lines[i].trim());

    if (kind === "rule" && !scan.rows.length) {
      scan.ruleBelow = true;
      continue;
    }

    if (kind === "rule") {
      scan.ruleAbove = true;
      scan.above = i;
      break;
    }

    if (kind === undefined) {
      scan.above = i;
      break;
    }

    scan.rows.unshift({ at: i, kind });
  }

  return scan;
};

const plain = (line: string) =>
  line
    .replaceAll(invisible, "")
    .replaceAll(/[*_\\]/gu, "")
    .trim();

const signOffAbove = (lines: readonly string[], start: number, at: number) => {
  if (at < start) {
    return;
  }

  const row = plain(lines[at]);

  if (isFooterSignOff(row)) {
    return at;
  }

  const closing = previousRow(lines, start, at);

  if (
    closing >= start &&
    (identityLine(row) || isTeamSignOff(row)) &&
    isFooterSignOff(plain(lines[closing]))
  ) {
    return closing;
  }
};

const evidence = (scan: Scan, signed: boolean) => {
  const kinds = new Set<string>();

  for (const { kind } of scan.rows) {
    if (kind !== "weak" && kind !== "rule") {
      kinds.add(kind);
    }
  }

  if (signed) {
    kinds.add("signoff");
  }

  return kinds;
};

const trimTop = (lines: readonly string[], scan: Scan) => {
  while (scan.rows[0]?.kind === "weak") {
    const row = parseRow(lines[scan.rows[0].at].trim());

    if (row.images && !row.text) {
      break;
    }

    scan.above = scan.rows[0].at;
    scan.ruleAbove = false;
    scan.rows.shift();
  }
};

const maxAnswer = 400;

const reasonAbove = (lines: readonly string[], start: number, at: number) => {
  const heading = (i: number) => i >= start && whyNotice.test(plain(lines[i]));
  const row = previousRow(lines, start, at);

  if (heading(row)) {
    return row;
  }

  const answer = row >= start ? plain(lines[row]) : "";

  if (answer.length <= maxAnswer && !typed(answer)) {
    const above = previousRow(lines, start, row);

    return heading(above) ? above : undefined;
  }
};

const logoAbove = (lines: readonly string[], scan: Scan) =>
  scan.rows.some(
    ({ at, kind }) => kind === "weak" && parseRow(lines[at].trim()).images > 0
  );

const qualifies = (kinds: ReadonlySet<string>) =>
  kinds.size >= 2 || kinds.has("team") || kinds.has("system");

const footerBlock = (lines: readonly string[], start: number, end: number) => {
  const scan = scanUp(lines, start, end);

  trimTop(lines, scan);

  if (!scan.rows.length || (scan.ruleAbove && scan.ruleBelow)) {
    return;
  }

  const signOff = scan.ruleAbove
    ? undefined
    : signOffAbove(lines, start, scan.above);

  const kinds = evidence(scan, signOff !== undefined);

  if (!qualifies(kinds)) {
    return;
  }

  const ruled = scan.ruleAbove
    ? signOffAbove(lines, start, previousRow(lines, start, scan.above))
    : undefined;

  const signed =
    signOff ?? ruled ?? (scan.ruleAbove ? scan.above : scan.rows[0].at);

  const top = reasonAbove(lines, start, signed) ?? signed;
  const above = previousRow(lines, start, top);

  if (kinds.size === 1 && kinds.has("system") && above < start) {
    return;
  }

  if (above >= start && /[:：]$/u.test(plain(lines[above]))) {
    return;
  }

  const placeOnly = [...kinds].every(
    (kind) => kind === "company" || kind === "address"
  );

  if (placeOnly && !scan.ruleAbove && !logoAbove(lines, scan)) {
    return;
  }

  return { end, start: top };
};

const teamSignOff = (lines: readonly string[], start: number, end: number) => {
  let i = previousRow(lines, start, end);

  for (let read = 0; i >= start && read < teamReach; read += 1) {
    const row = plain(lines[i]);

    if (signedByTeam(row) && !isTeamSignOff(row)) {
      return { end: i + 1, start: i };
    }

    const closing = previousRow(lines, start, i);

    if (
      isTeamSignOff(row) &&
      closing >= start &&
      isFooterSignOff(plain(lines[closing]))
    ) {
      return { end: i + 1, start: closing };
    }

    i = closing;
  }
};

/**
 * The footer that ends lines `start` to `end`, as a half-open range, or nothing. Automated
 * notifications, invoices and company mail end with one: a team sign-off, a notice why the mail
 * was sent, link rows, a copyright, the company with its postal address, register and tax rows,
 * social icons and logos. Every row of the footer has to be one of these and it needs two kinds
 * of evidence, so a row typed for this mail ends it above and is never part of it. A closing
 * directly above a team name near the end, such as `Best,` and `The Quarry team`, is a footer
 * on its own, and so is a standing system line below authored text, such as `Diese Nachricht
 * wurde automatisch erstellt.`. A team name needs a determiner or capitals only, so "Welcome to
 * the team" is typed, and a system line says nothing else: "…, die Originalmail ging an den
 * Vertrieb." and "… by mistake" are typed. A company with its address and nothing else needs a
 * rule or a logo above it, because an invoice address can be typed below a sentence. A closing
 * and name above a rule that opens the footer, and a "Why did I get this email?" heading with
 * its answer above it, belong to the footer.
 */
export const automatedFooter = (
  lines: readonly string[],
  start: number,
  end: number
) => footerBlock(lines, start, end) ?? teamSignOff(lines, start, end);
