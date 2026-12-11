// Rows of the commercial register, tax numbers and the management, as legal footers hold
// them. Each check finds a label and then reads a bounded stretch of the row after it, step
// by step, so that no row makes a pattern try its splits.

// How many characters after a label are read, and how many words of a list of names.
const span = 240;
const nameWords = 40;

// Where a label starts. The value after it decides whether the row is a register row.
const labels =
  /(?:(?<section>HR ?[AB])|(?<trade>RCS|R\.C\.S\.)|(?<tax>USt|Umsatzsteuer|VAT|UID|MwSt|BTW|TVA|P\. ?IVA|Partita IVA)|(?<fiscal>Steuernummer|Steuer-?Nr\.?|St\.?-Nr\.?)|(?<company>Company (?:registration |reg\. )?(?:no|number)\.?|Company registration)|(?<chamber>KvK(?:[- ]?(?:nr|nummer)\.?)?|SIRET|SIREN)|(?<identity>CIF|NIF|NIP)|(?<court>Amtsgericht|Registergericht|Handelsregister)|(?<names>Geschäftsführ(?:er|erin|erinnen|ung)|Geschäftsführender? Gesellschafter(?:in)?|Managing Directors?|Vorstand|Vorstandsvorsitzender?|Aufsichtsratsvorsitzender?|Inhaber(?:in)?|Prokurist(?:in)?)|(?<seat>Sitz(?: der Gesellschaft)?)|(?<office>Registered office|Sede legale|Siège social|Domicilio social|Siedziba)|(?<registered>Registered in))(?!\p{L})/giu;

// A label starts a word: "CHRB 12" holds none.
const wordEnd = /[\p{L}\p{N}]/u;

const separator = /^[,;·|•/()–-]/u;

// Whether the row ends here or goes on with a separator, as "… · HRB 4711" does.
const closes = (rest: string) => {
  const text = rest.trimStart();

  return text === "" || separator.test(text);
};

// The commercial register spells its section in capitals: "HRB 4711", not "HR B2B".
const sectionLabel = /^HR ?[AB]$/u;

// A word in lower case after the number makes a sentence: "HRB 5512 ist falsch".
const sectionNumber =
  /^\s{0,3}(?:-?\s{0,3}Nr\.?)?\s{0,3}:?\s{0,3}\d{2,}(?![\p{L}\d])(?! (?!(?:beim?|am|im|des|vom) )\p{Ll}{2})/u;

// "CIF: B12345678".
const identityNumber = /^[\s.:]{0,6}[A-Z]?\d{7,10}[A-Z]?(?![\p{L}\d])/u;

// The label in capitals; "nip 1234567 tak" is a sentence.
const identityLabel = /^(?:CIF|NIF|NIP)$/u;

// "RCS Paris B 123 456 789".
const tradeNumber =
  /^ {1,3}\p{Lu}[\p{L}-]{1,30}(?: {1,3}[AB])? {1,3}\d{3} ?\d{3} ?\d{3}(?![\p{L}\d])/u;

// The label in capitals: "RCS", "R.C.S.".
const tradeLabel = /^R\.?C\.?S\.?$/u;

const digits = /^[\s.:°]{0,6}(?<number>\d[\d /.-]{3,40})/u;

// A number with at least `least` digits, below which the row ends: "Steuer-Nr. 5 fehlt" and
// "Company no. is 0815" are sentences.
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
  /^[-.\s/]{0,4}(?:Identifikationsnummer|IdNr|Ident|Id|Nr|No|Nummer|number|Reg|registration|intracommunautaire)(?!\p{L})/iu;

const taxLead = /^[-.\s]{0,4}:?\s{0,4}/u;

// A tax number starts with a country code in capitals or has eight digits. "VAT of 250 EUR"
// and "USt in 2024" are neither.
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

  // A word in lower case after the number makes a sentence: "VAT 12345678 units".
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

// A place of up to three words, below which `ends` holds: "Northport", "Frankfurt am
// Main". "TBD" is none, and neither is a place that a sentence goes on from.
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
  closes(below) || /^\s{0,3}HR/u.test(below);

const courtLead = /^\s{0,3}(?::\s{0,3}|\s)/u;
const colon = /^\s{0,3}:\s{0,3}/u;

const title =
  /^(?:(?:Dr|Prof|Dipl|Ing|Herr|Frau|Mr|Mrs|Ms|MBA|LL\.M)\.?|(?:\p{L}{1,5}\.)+(?:-\p{L}{1,12}\.?)?)$/iu;

const connector = /^(?:und|and|et|y|&|&amp|von|van|de|der|den|zu)$/u;
const nameWord = /^\p{Lu}[\p{L}'’.-]*$/u;
const bracketed = /^\([^)]{1,12}\)$/u;

// How the persons named represent the company: "…, beide einzelvertretungsberechtigt".
const representation =
  /vertretungsberechtigt|vertretungsbefugt|geschäftsführend|gesellschafter|vorsitzend|authori[sz]ed|jointly/iu;

// Names after the label: capitalized words with titles, "und" and commas between them, up to
// the end of the row, a separator or a clause on how they represent the company. One word is
// no list of names, and a verb makes a sentence: "Geschäftsführung: Freigabe erteilt".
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
    } else if (title.test(word)) {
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

const month =
  /^(?:January|February|March|April|May|June|July|August|September|October|November|December)(?!\p{L})/u;

const country = /^ {1,3}\p{Lu}\p{Ll}{2,30}(?: (?:and|&) \p{Lu}\p{Ll}{2,30})?/u;

const afterCountry =
  /^\s{0,3}(?:$|[,;:.·|(–-]|(?:No|Number|Company|under|with)(?!\p{L}))/u;

// "Registered in England and Wales", not "Registered in March".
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

    return value !== undefined && place(value, closes);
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
  test: (row: string) => {
    const text = row.replaceAll(/[*_]/gu, "");

    // One pattern object walks the row; it starts at the front for every row.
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
