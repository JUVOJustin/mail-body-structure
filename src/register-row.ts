import {
  anyOf,
  boundedOf,
  termsIn,
  termsOf,
  wordEnd as letterAfter,
  wordStart,
} from "./lexicon/catalog.ts";
import {
  numberWord,
  officerAuthority,
  officerLabel,
  quantityUnit,
} from "./lexicon/company.ts";
import {
  registerCode,
  registerCourt,
  registeredOffice,
  registerNumberLabel,
  registerTerm,
  registerWord,
  registrationLink,
  taxIdLabel,
  taxNumberLabel,
} from "./lexicon/register.ts";
import { monthName } from "./lexicon/speech.ts";
import {
  caseless,
  eitherOf,
  spelledOf,
  spelledTerms,
} from "./lexicon/spelling.ts";
import { Pattern } from "./pattern.ts";
import { perRow } from "./row-cache.ts";
import { nameTitle } from "./signature-lexicon.ts";

const span = 240;
const nameWords = 40;

const seatWords = () => termsIn(registeredOffice, "de");

const officeWords = () =>
  termsOf(registeredOffice).filter((term) => !seatWords().includes(term));

const labelSource = () =>
  [
    "(?<section>HR ?[AB])",
    "(?<trade>RCS|R\\.C\\.S\\.)",
    "(?<economic>R\\.?E\\.?A\\.?)",
    "(?<identity>CIF|NIF|NIP)",
    `(?<fiscal>${spelledOf(taxNumberLabel)})`,
    `(?<tax>${spelledOf(taxIdLabel)})`,
    `(?<company>${spelledOf(registerNumberLabel)})`,
    `(?<chamber>${spelledOf(registerCode)})`,
    `(?<registered>${caseless("Registered in")})`,
    `(?<court>${spelledOf(registerCourt, registerTerm)})`,
    `(?<names>${spelledOf(officerLabel)})`,
    `(?<seat>${spelledTerms(seatWords())})`,
    `(?<office>${spelledTerms(officeWords())})`,
  ].join("|");

const labelled = () => `(?:${labelSource()})(?!\\p{L})`;

const labels = new Pattern(labelled, "gu");

const wordEnd = /[\p{L}\p{N}]/u;

const separator = /^[,;·|•/()–-]/u;

const closes = (rest: string) => {
  const text = rest.trimStart();

  return text === "" || separator.test(text);
};

const anyLabel = new Pattern(labelled, "u");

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

const taxWord = new Pattern(
  () =>
    `^[-.\\s/]{0,4}${eitherOf(caseless(anyOf(numberWord, registerWord)), `${caseless("(?:e|and|und|et|y|&)")}\\s{1,3}${spelledOf(taxNumberLabel)}`)}(?!\\p{L})`,
  "u"
);

const taxLead = /^[-.\s]{0,4}:?\s{0,4}/u;

const taxNumber = /^(?:[A-Z]{2,3}[ -]?\d[\d .-]{4,40}|(?:\d[ /.-]?){8,40})/u;
const date = /^\d{1,4}[-./]\d{1,2}[-./]\d{1,4}(?!\d)/u;

const currency = new Pattern(
  () => `[€$£¥]|${boundedOf(wordStart, letterAfter, [quantityUnit])}`,
  "iu"
);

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

const representation = new Pattern(() => anyOf(officerAuthority), "iu");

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

const month = new Pattern(
  () => `^(?:${termsIn(monthName, "en").join("|")})(?!\\p{L})`,
  "u"
);

const country = /^ {1,3}\p{Lu}\p{Ll}{2,30}(?: (?:and|&) \p{Lu}\p{Ll}{2,30})?/u;

const afterCountry = new Pattern(
  () =>
    `^\\s{0,3}(?:$|[,;:.·|(–-]|${caseless(anyOf(numberWord, registrationLink))}(?!\\p{L}))`,
  "u"
);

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
  startsNames: (row: string) => anyLabel.exec(row)?.groups?.names !== undefined,
  test: perRow((row: string) => {
    const text = row.replaceAll(/[*_]/gu, "");

    if (!anyLabel.test(text)) {
      return false;
    }

    for (const match of text.matchAll(labels.regExp)) {
      const from = match.index + match[0].length;
      const inWord = match.index > 0 && wordEnd.test(text[match.index - 1]);

      if (!inWord && holds(match, text.slice(from, from + span))) {
        return true;
      }
    }

    return false;
  }),
};
