import { Pattern } from "../pattern.ts";

/**
 * The languages that every concept covers: an entry or a reason why the language has none.
 */
export const languages = [
  "de",
  "en",
  "fr",
  "es",
  "it",
  "nl",
  "pt",
  "pl",
] as const;

export type Language = (typeof languages)[number];

/** Why a concept has no words in a language, as a language without its own legal forms has none. */
export interface NotApplicable {
  readonly notApplicable: string;
}

/**
 * The words of a concept in one language, each a fragment of a regular expression without
 * capturing groups, so that the fragments of several languages join into one alternation.
 */
export type Terms = readonly string[] | NotApplicable;

/**
 * A concept's words by language: every supported language, and any further language, script or
 * `intl` for words that every language uses, such as brand names.
 */
export type Catalog = Readonly<Record<Language, Terms>> &
  Readonly<Partial<Record<string, Terms>>>;

/** One concept of the vocabulary and its words by language. */
export class Concept {
  readonly name: string;
  readonly terms: Catalog;

  constructor(name: string, terms: Catalog) {
    this.name = name;
    this.terms = terms;
  }
}

/** A concept with its words by language. */
export const concept = (name: string, terms: Catalog) =>
  new Concept(name, terms);

const listed = (terms: Terms | undefined) =>
  terms === undefined || "notApplicable" in terms ? [] : terms;

/**
 * Languages whose dotted and dotless i do not fold to the Latin i, so that `İ` and `ı` need
 * their own letters in every pattern.
 */
export const dottedLanguages: ReadonlySet<string> = new Set(["az", "tr"]);

/**
 * Languages that write words without spaces between them, so that a word of theirs has no
 * letter boundary.
 */
export const unspacedLanguages: ReadonlySet<string> = new Set([
  "ja",
  "th",
  "zh",
]);

const dotted = new Map([
  ["i", ["[iİ]", "iİ"]],
  ["ı", ["[ıI]", "ıI"]],
]);

/**
 * A word of a language with dotted and dotless i, with each `i` and `ı` also matching the
 * capital that does not fold to it.
 */
export const foldDotted = (term: string) => {
  let folded = "";
  let inClass = false;

  for (let at = 0; at < term.length; at += 1) {
    const char = term.charAt(at);

    if (char === "\\") {
      const escape = /^\\[pP]\{[^}]*\}|^\\./u.exec(term.slice(at))?.[0] ?? char;

      folded += escape;
      at += escape.length - 1;
    } else {
      inClass = (inClass || char === "[") && char !== "]";
      folded += dotted.get(char)?.[inClass ? 1 : 0] ?? char;
    }
  }

  return folded;
};

const entriesOf = (concepts: readonly Concept[]) =>
  concepts.flatMap(({ terms }) =>
    Object.entries(terms).map(
      ([language, words]) =>
        [
          language,
          dottedLanguages.has(language)
            ? listed(words).map(foldDotted)
            : listed(words),
        ] as const
    )
  );

/** The words of every language of the concepts, in the order the catalogs list them. */
export const termsOf = (...concepts: readonly Concept[]) =>
  entriesOf(concepts).flatMap(([, words]) => words);

/** The words of one language of a concept, or none. */
export const termsIn = (item: Concept, language: string) =>
  listed(item.terms[language]);

/** One non-capturing alternation of every word of the concepts. */
export const anyOf = (...concepts: readonly Concept[]) =>
  `(?:${termsOf(...concepts).join("|")})`;

/**
 * One alternation of every word of the concepts between the boundaries that its language has:
 * the given ones for languages that space their words, none for the others.
 */
export const boundedOf = (
  before: string,
  after: string,
  concepts: readonly Concept[]
) => {
  const entries = entriesOf(concepts);

  const spaced = entries.flatMap(([language, words]) =>
    unspacedLanguages.has(language) ? [] : words
  );

  const unspaced = entries.flatMap(([language, words]) =>
    unspacedLanguages.has(language) ? words : []
  );

  const spacedPart =
    spaced.length > 0 ? [`${before}(?:${spaced.join("|")})${after}`] : [];

  const unspacedPart = unspaced.length > 0 ? [`(?:${unspaced.join("|")})`] : [];

  return `(?:${[...spacedPart, ...unspacedPart].join("|")})`;
};

/** The boundary before a word: no letter in front of it. */
export const wordStart = "(?<!\\p{L})";

/** The boundary after a word: no letter behind it. */
export const wordEnd = "(?!\\p{L})";

/** A whole word of the concepts anywhere in a text, letters on neither side. */
export const wordPattern = (...concepts: readonly Concept[]) =>
  new Pattern(() => boundedOf(wordStart, wordEnd, concepts), "iu");

/** A word of the concepts that starts a word anywhere in a text, with any ending. */
export const stemPattern = (...concepts: readonly Concept[]) =>
  new Pattern(() => boundedOf(wordStart, "", concepts), "iu");

/** A word of the concepts anywhere, even inside a longer word. */
export const partPattern = (...concepts: readonly Concept[]) =>
  new Pattern(() => anyOf(...concepts), "iu");

/** A text that is one word of the concepts and nothing else. */
export const linePattern = (...concepts: readonly Concept[]) =>
  new Pattern(() => `^${anyOf(...concepts)}$`, "iu");

/** A text that starts with a whole word of the concepts. */
export const startPattern = (...concepts: readonly Concept[]) =>
  new Pattern(() => `^${boundedOf("", wordEnd, concepts)}`, "iu");
