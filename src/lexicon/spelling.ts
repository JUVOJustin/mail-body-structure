import { termsOf } from "./catalog.ts";
import type { Concept } from "./catalog.ts";

const escapeOrClass = /^(?:\\[pP]\{[^}]*\}|\\.|\[(?:\\.|[^\]\\])*\])/u;
const letter = /\p{L}/u;

const withoutSyntax = (term: string) =>
  term
    .replaceAll(/\\[pP]\{[^}]*\}|\\./gu, "")
    .replaceAll(/\[(?:\\.|[^\]\\])*\]/gu, "x")
    .replaceAll(/\(\?(?:<?[=!:])?/gu, "");

/** The number of letters a term spells, a character class counting as one. */
export const lettersIn = (term: string) =>
  (/[\\[(]/u.test(term) ? withoutSyntax(term) : term).replaceAll(/\P{L}/gu, "")
    .length;

/**
 * The longest term that a short term is: an abbreviation of up to three letters, as AG, SA, Co or
 * EIN are, collides with everyday words in some language and counts only as the catalog spells it.
 */
export const shortLetters = 3;

const readCases = (char: string) => {
  if (char === "ß") {
    return "ẞ";
  }

  return letter.test(char)
    ? [char.toLowerCase(), char.toUpperCase()]
        .filter((variant) => variant !== char && [...variant].length === 1)
        .join("")
    : "";
};

const knownCases = new Map<string, string>();

const otherCases = (char: string) => {
  let cases = knownCases.get(char);

  if (cases === undefined) {
    cases = readCases(char);
    knownCases.set(char, cases);
  }

  return cases;
};

const classWithCases = (part: string) => {
  let inner = "";
  const body = part.slice(1, -1);

  for (let at = 0; at < body.length; at += 1) {
    const char = body.charAt(at);

    if (char === "\\") {
      inner += body.slice(at, at + 2);
      at += 1;
    } else {
      inner += `${char}${otherCases(char)}`;
    }
  }

  return `[${inner}]`;
};

/**
 * A term that matches its letters in any case without the `i` flag: each letter becomes a class
 * of its cases, so that one pattern can hold terms of any case beside terms spelled exactly.
 */
export const caseless = (term: string) => {
  let spelled = "";

  for (let at = 0; at < term.length; at += 1) {
    const char = term.charAt(at);

    const part =
      char === "\\" || char === "["
        ? escapeOrClass.exec(term.slice(at))?.[0]
        : undefined;

    if (part === undefined) {
      const cases = otherCases(char);
      spelled += cases ? `[${char}${cases}]` : char;
    } else {
      spelled += part.startsWith("[") ? classWithCases(part) : part;
      at += part.length - 1;
    }
  }

  return spelled;
};

/**
 * One alternation of terms for a pattern without the `i` flag: a short term as the catalog spells
 * it, a longer term in any case.
 */
export const spelledTerms = (terms: readonly string[]) =>
  `(?:${terms
    .map((term) => (lettersIn(term) <= shortLetters ? term : caseless(term)))
    .join("|")})`;

/** One alternation of the concepts' words for a pattern without the `i` flag, as `spelledTerms`. */
export const spelledOf = (...concepts: readonly Concept[]) =>
  spelledTerms(termsOf(...concepts));

/** One non-capturing alternation of pattern parts. */
export const eitherOf = (...parts: readonly string[]) =>
  `(?:${parts.join("|")})`;
