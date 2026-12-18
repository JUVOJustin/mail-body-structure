import { termsIn } from "./lexicon/catalog.ts";
import { monthName } from "./lexicon/speech.ts";
import { nameTitle } from "./signature-lexicon.ts";

const span = 240;
const nameWords = 40;

const labels =
  /(?:(?<section>HR ?[AB])|(?<trade>RCS|R\.C\.S\.)|(?<tax>USt|Umsatzsteuer|VAT|UID|MwSt|BTW|TVA|P\. ?IVA|Partita IVA|C\. ?F\.|Codice Fiscale)|(?<fiscal>Steuernummer|Steuer-?Nr\.?|St\.?-Nr\.?)|(?<company>Company (?:registration |reg\. )?(?:no|number)\.?|Company registration)|(?<chamber>KvK(?:[- ]?(?:nr|nummer)\.?)?|SIRET|SIREN)|(?<economic>R\.?E\.?A\.?)|(?<identity>CIF|NIF|NIP)|(?<court>Amtsgericht|Registergericht|Handelsregister)|(?<names>Geschäftsführ(?:er|erin|erinnen|ung)|Geschäftsführender? Gesellschafter(?:in)?|Managing Directors?|Vorstand|Vorstandsvorsitzender?|Aufsichtsratsvorsitzender?|Inhaber(?:in)?|Prokurist(?:in)?)|(?<seat>Sitz(?: der Gesellschaft)?)|(?<office>Registered office|Sede legale|Siège social|Domicilio social|Siedziba)|(?<registered>Registered in))(?!\p{L})/giu;

const wordEnd = /[\p{L}\p{N}]/u;

const separator = /^[,;·|•/()–-]/u;

const closes = (rest: string) => {
  const text = rest.trimStart();

  return text === "" || separator.test(text);
};

const anyLabel = new RegExp(labels.source, "iu");

const lowerWord = /(?<![\p{L}\p{N}])\p{Ll}/u;

const endsPlace = (rest: string) => {
  const text = rest.trimStart();

  if (!separator.test(text)) {
    return text === "";
  }

  const after = text.slice(1);

  return !lowerWord.test(after) || anyLabel.test(after);
};

const sectionLabel = /^HR ?[AB]$/u;

const sectionNumber =
  /^\s{0,3}(?:-?\s{0,3}Nr\.?)?\s{0,3}:?\s{0,3}\d{2,}(?![\p{L}\d])(?! (?!(?:beim?|am|im|des|vom) )\p{Ll}{2})/u;

const identityNumber = /^[\s.:]{0,6}[A-Z]?\d{7,10}[A-Z]?(?![\p{L}\d])/u;

const identityLabel = /^(?:CIF|NIF|NIP)$/u;

const tradeNumber =
  /^ {1,3}\p{Lu}[\p{L}-]{1,30}(?: {1,3}[AB])? {1,3}\d{3} ?\d{3} ?\d{3}(?![\p{L}\d])/u;

const tradeLabel = /^R\.?C\.?S\.?$/u;

const economicNumber =
  /^[\s.:]{0,4}(?:n\.?\s{0,2})?(?:[A-Z]{2}\s{0,2}[- ]?\s{0,2})?\d{5,8}(?![\p{L}\d])/u;

const digits = /^[\s.:°]{0,6}(?<number>\d[\d /.-]{3,40})/u;

const numbered = (rest: string, least: number) => {
  const match = digits.exec(rest);
  const number = match?.groups?.number ?? "";

  return (
    match !== null &&
    number.replaceAll(/\D/gu, "").length >= least &&
    closes(rest.slice(match[0].length))
  );
};

const taxWord =
  /^[-.\s/]{0,4}(?:Identifikationsnummer|IdNr|Ident|Id|Nr|No|Nummer|number|Reg|registration|intracommunautaire|(?:e|and|und|et|y|&)\s{1,3}(?:C\. ?F\.|Codice Fiscale))(?!\p{L})/iu;

const taxLead = /^[-.\s]{0,4}:?\s{0,4}/u;

const taxNumber = /^(?:[A-Z]{2,3}[ -]?\d[\d .-]{4,40}|(?:\d[ /.-]?){8,40})/u;
const date = /^\d{1,4}[-./]\d{1,2}[-./]\d{1,4}(?!\d)/u;
const currency = /[€$£¥]|(?<!\p{L})(?:eur|euro|usd|chf|gbp)(?!\p{L})/iu;
const taxWords = 4;

const taxValue = (after: string) => {
  let rest = after;

  for (let read = 0; read < taxWords; read += 1) {
    const word = taxWord.exec(rest);

    if (!word) {
      break;
    }

    rest = rest.slice(word[0].length);
  }

  rest = rest.slice(taxLead.exec(rest)?.[0].length ?? 0);

  const number = taxNumber.exec(rest);

  return (
    number !== null &&
    !date.test(rest) &&
    !currency.test(rest) &&
    !/^\p{Ll}/u.test(rest.slice(number[0].length).trimStart())
  );
};

const placeWord = /^\p{Lu}\p{Ll}[\p{L}.-]{0,40}/u;

const placeNext =
  /^ (?:(?:am|an|a\.|der|im|i\.|bei|ob|vor|d\.) ){0,2}\p{Lu}[\p{L}.-]{0,40}/u;

const placeWords = 3;

const place = (rest: string, ends: (below: string) => boolean) => {
  let match = placeWord.exec(rest);
  let read = 0;

  for (let words = 0; match && words < placeWords; words += 1) {
    read += match[0].length;

    if (ends(rest.slice(read))) {
      return true;
    }

    match = placeNext.exec(rest.slice(read));
  }

  return false;
};

const afterCourt = (below: string) =>
  endsPlace(below) || /^\s{0,3}HR/u.test(below);

const courtLead = /^\s{0,3}(?::\s{0,3}|\s)/u;
const colon = /^\s{0,3}:\s{0,3}/u;

const connector = /^(?:und|and|et|y|&|&amp|von|van|de|der|den|zu)$/u;
const nameWord = /^\p{Lu}[\p{L}'’.-]*$/u;
const bracketed = /^\([^)]{1,12}\)$/u;

const representation =
  /vertretungsberechtigt|vertretungsbefugt|geschäftsführend|gesellschafter|vorsitzend|authori[sz]ed|jointly/iu;

const named = (rest: string) => {
  const words = rest.trim().split(/\s+/u, nameWords);
  let names = 0;
  let titles = 0;
  let listed = false;

  for (const [at, raw] of words.entries()) {
    if (separator.test(raw) && !bracketed.test(raw.replace(/,$/u, ""))) {
      break;
    }

    const word = raw.replace(/[,;]$/u, "");

    if (nameWord.test(word)) {
      names += 1;
    } else if (nameTitle.test(word)) {
      titles += 1;
    } else if (!(bracketed.test(word) || connector.test(word))) {
      return (
        listed && names > 0 && representation.test(words.slice(at).join(" "))
      );
    }

    listed = raw.endsWith(",");

    if (raw.endsWith(";") && !connector.test(word)) {
      break;
    }
  }

  return names > 0 && names + titles > 1;
};

const month = new RegExp(
  `^(?:${termsIn(monthName, "en").join("|")})(?!\\p{L})`,
  "u"
);

const country = /^ {1,3}\p{Lu}\p{Ll}{2,30}(?: (?:and|&) \p{Lu}\p{Ll}{2,30})?/u;

const afterCountry =
  /^\s{0,3}(?:$|[,;:.·|(–-]|(?:No|Number|Company|under|with)(?!\p{L}))/u;

const registeredIn = (rest: string) => {
  const match = country.exec(rest);

  return (
    match !== null &&
    !month.test(rest.trimStart()) &&
    afterCountry.test(rest.slice(match[0].length))
  );
};

const below = (rest: string, lead: RegExp) => {
  const match = lead.exec(rest);

  return match ? rest.slice(match[0].length) : undefined;
};

const checks = Object.entries({
  chamber: (rest) => numbered(rest, 8),
  company: (rest) => numbered(rest, 4),
  court: (rest) => {
    const value = below(rest, courtLead);

    return value !== undefined && place(value, afterCourt);
  },
  economic: (rest, label) => {
    const match = economicNumber.exec(rest);

    return (
      /^R\.?E\.?A\.?$/u.test(label) &&
      match !== null &&
      closes(rest.slice(match[0].length))
    );
  },
  fiscal: (rest) => numbered(rest, 5),
  identity: (rest, label) => {
    const match = identityNumber.exec(rest);

    return (
      identityLabel.test(label) &&
      match !== null &&
      closes(rest.slice(match[0].length))
    );
  },
  names: (rest) => {
    const value = below(rest, colon);

    return value !== undefined && named(value);
  },
  office: (rest) => {
    const value = below(rest, colon);

    return value !== undefined && (/\d/u.test(value) || place(value, closes));
  },
  registered: registeredIn,
  seat: (rest) => {
    const value = below(rest, colon);

    return value !== undefined && place(value, endsPlace);
  },
  section: (rest, label) =>
    sectionLabel.test(label) && sectionNumber.test(rest),
  tax: taxValue,
  trade: (rest, label) => {
    const match = tradeNumber.exec(rest);

    return (
      tradeLabel.test(label) &&
      match !== null &&
      closes(rest.slice(match[0].length))
    );
  },
} satisfies Record<string, (rest: string, label: string) => boolean>);

const holds = (match: RegExpExecArray, rest: string) => {
  for (const [kind, check] of checks) {
    if (match.groups?.[kind] !== undefined) {
      return check(rest, match[0]);
    }
  }

  return false;
};

/**
 * A row of the commercial register, a tax number or the management, as legal footers hold. The
 * word alone does not make one: "VAT is included" and "HRB Auszug anbei" are sentences, so a
 * number, a court's place, or the names after a colon have to follow.
 */
export const registerRow = {
  startsNames: (row: string) => {
    labels.lastIndex = 0;

    return labels.exec(row)?.groups?.names !== undefined;
  },
  test: (row: string) => {
    const text = row.replaceAll(/[*_]/gu, "");

    labels.lastIndex = 0;

    for (
      let match = labels.exec(text);
      match !== null;
      match = labels.exec(text)
    ) {
      const from = match.index + match[0].length;
      const inWord = match.index > 0 && wordEnd.test(text[match.index - 1]);

      if (!inWord && holds(match, text.slice(from, from + span))) {
        return true;
      }
    }

    return false;
  },
};
