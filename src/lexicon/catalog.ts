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

const lazyRead = Symbol("read");

interface LazyCatalog {
  readonly [lazyRead]: () => Catalog;
}

/** One concept of the vocabulary and its words by language. */
export class Concept {
  readonly name: string;
  readonly #read: () => Catalog;

  constructor(name: string, terms: Catalog | LazyCatalog) {
    this.name = name;
    this.#read = lazyRead in terms ? terms[lazyRead] : () => terms;
  }

  get terms() {
    return this.#read();
  }
}

/** A concept with its words by language. */
export const concept = (name: string, terms: Catalog) =>
  new Concept(name, terms);

const tokenAlphabet =
  "!\"#&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz|}~";

const tokenCount = tokenAlphabet.length;
let cachedTokenSlot: Int16Array | undefined;

const getTokenSlot = () => {
  if (cachedTokenSlot === undefined) {
    cachedTokenSlot = new Int16Array(128).fill(-1);

    for (let at = 0; at < tokenCount; at += 1) {
      const code = tokenAlphabet.codePointAt(at);

      if (code !== undefined) {
        cachedTokenSlot[code] = at;
      }
    }
  }

  return cachedTokenSlot;
};

const expandTokens = (
  text: string,
  table: readonly string[],
  slots: Int16Array
) => {
  let out = "";
  let from = 0;

  for (let at = 0; at < text.length - 1; at += 1) {
    const code = text.codePointAt(at);

    if (code === 36 || code === 37) {
      const next = text.codePointAt(at + 1) ?? 128;
      const slot = next < 128 ? slots[next] : -1;

      const value =
        slot >= 0 ? table[(code === 36 ? 0 : tokenCount) + slot] : undefined;

      if (value !== undefined) {
        out += `${text.slice(from, at)}${value}`;
        at += 1;
        from = at + 1;
      }
    }
  }

  return from === 0 ? text : out + text.slice(from);
};

const decodeLexicon = (dict: string, body: string) => {
  let decoded = body;

  if (dict) {
    const slots = getTokenSlot();
    const entries = dict.split("\n");
    const table: string[] = [];

    for (const entry of entries) {
      table.push(expandTokens(entry, table, slots));
    }

    decoded = expandTokens(body, table, slots);
  }

  return decoded.split("~").map((entry) => {
    const catalog: Record<string, readonly string[]> = {};

    for (const part of entry.split("#")) {
      const split = part.indexOf(">");

      if (split > 0) {
        catalog[part.slice(0, split)] = part.slice(split + 1).split(";");
      }
    }

    // SAFETY: absent language keys are treated identically to `notApplicable` by `listed()`.
    return catalog as Catalog;
  });
};

/**
 * Lazily decodes a packed lexicon table built for `dist/`. The table unpacks at most once, on
 * first access to any of its concepts.
 */
export const unpackLexicon = (dict: string, body: string) => {
  let tables: Catalog[] | undefined;

  return (index: number) => {
    tables ??= decodeLexicon(dict, body);

    return tables[index];
  };
};

/** A concept whose catalog unpacks lazily from a packed lexicon table. */
export const packedConcept = (
  name: string,
  load: (index: number) => Catalog,
  index: number
) => new Concept(name, { [lazyRead]: () => load(index) });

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

/**
 * One alternation of the words that the concepts have in one language, for a rule that pairs
 * the words of that language only.
 */
export const inLanguage = (language: string, ...concepts: readonly Concept[]) =>
  `(?:${concepts.flatMap((item) => termsIn(item, language)).join("|") || "(?!)"})`;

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
