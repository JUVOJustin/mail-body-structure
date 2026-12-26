/** Letters that a text has to hold, with the places of three of their pairs in `pairs`. */
export interface Letters {
  readonly kind: 0;
  readonly text: string;
  readonly first: number;
  readonly middle: number;
  readonly last: number;
}

/**
 * What a text has to hold for a pattern to match it: some letters, every one or at least one
 * of several needs, or nothing that is known.
 */
export type Need =
  | Letters
  | { readonly kind: 1; readonly every: readonly Need[] }
  | { readonly kind: 2; readonly some: readonly Need[] }
  | undefined;

const variants = new Map([
  ["\u017F", "\u0073"],
  ["\u03C2", "\u03C3"],
  ["\u00B5", "\u03BC"],
  ["\u03D0", "\u03B2"],
  ["\u03D1", "\u03B8"],
  ["\u03D5", "\u03C6"],
  ["\u03D6", "\u03C0"],
  ["\u03F0", "\u03BA"],
  ["\u03F1", "\u03C1"],
  ["\u03F5", "\u03B5"],
  ["\u0345", "\u03B9"],
  ["\u1FBE", "\u03B9"],
  ["\u1FD3", "\u0390"],
  ["\u1FE3", "\u03B0"],
  ["\u1E9B", "\u1E61"],
  ["\uFB05", "\uFB06"],
  ["\u1C80", "\u0432"],
  ["\u1C81", "\u0434"],
  ["\u1C82", "\u043E"],
  ["\u1C83", "\u0441"],
  ["\u1C84", "\u0442"],
  ["\u1C85", "\u0442"],
  ["\u1C86", "\u044A"],
  ["\u1C87", "\u0463"],
  ["\u1C88", "\uA64B"],
]);

const variant = new RegExp(`[${[...variants.keys()].join("")}]`, "gu");

const lowerCase = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(variant, (letter) => variants.get(letter) ?? letter);

/**
 * Text in which letters that the `iu` flags match with each other are the same letter, at the
 * same positions. That is lower case, except for a few variants that have a lower case of their
 * own, and for `İ`, whose lower case has two characters and which matches only itself.
 */
export const foldCase = (text: string) =>
  text.includes("İ")
    ? text.split("İ").map(lowerCase).join("İ")
    : lowerCase(text);

const foldedLetters = new Map<string, string>();
const maxFoldedLetters = 1024;

/** `foldCase` of one letter, which is kept because rows start with few different ones. */
export const foldLetter = (letter: string) => {
  let known = foldedLetters.get(letter);

  if (known === undefined) {
    known = foldCase(letter);

    if (foldedLetters.size < maxFoldedLetters) {
      foldedLetters.set(letter, known);
    }
  }

  return known;
};

const pairCount = 4096;
const lastPlain = 0x7f;
const pairs = new Uint32Array(pairCount);
let texts = 0;
let lastText: string | undefined;
let lastFolded = "";

const placeOf = (first = 0, second = 0) => (first * 31 + second) % pairCount;

const markPairs = (text: string) => {
  let previous = text.codePointAt(0) ?? 0;
  let foreign = previous > lastPlain;

  texts += 1;

  for (let at = 1; at < text.length; at += 1) {
    const next = text.codePointAt(at) ?? 0;

    pairs[placeOf(previous, next)] = texts;
    foreign ||= next > lastPlain;
    previous = next;
  }

  return foreign;
};

/**
 * Reads the text that `holds` and `holdsPair` then answer for. It marks each pair of
 * neighbouring letters with the number of the text, so that most needs fail on one look.
 */
export const readLetters = (text: string) => {
  if (text === lastText) {
    return;
  }

  lastText = text;
  lastFolded = text.toLowerCase();

  if (markPairs(lastFolded)) {
    const exact = foldCase(text);

    if (exact !== lastFolded) {
      lastFolded = exact;
      markPairs(exact);
    }
  }
};

const pairAt = (text: string, at: number) =>
  placeOf(text.codePointAt(at), text.codePointAt(at + 1));

/** The need of two or more letters in folded case. */
export const lettersOf = (text: string) => {
  const last = text.length - 2;

  return {
    first: pairAt(text, 0),
    kind: 0,
    last: pairAt(text, last),
    middle: pairAt(text, Math.floor(last / 2)),
    text,
  } satisfies Letters;
};

/** Whether the text read last may hold a pair of letters, by its place in `pairs`. */
export const holdsPair = (place: number) => pairs[place] === texts;

/** Whether the text read last holds what a pattern needs. */
export const holds: (need: Need) => boolean = (need) => {
  if (need === undefined) {
    return true;
  }

  if (need.kind === 0) {
    return (
      holdsPair(need.first) &&
      holdsPair(need.last) &&
      holdsPair(need.middle) &&
      lastFolded.includes(need.text)
    );
  }

  if (need.kind === 2) {
    for (const part of need.some) {
      if (holds(part)) {
        return true;
      }
    }

    return false;
  }

  for (const part of need.every) {
    if (!holds(part)) {
      return false;
    }
  }

  return true;
};
