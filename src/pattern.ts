import {
  foldCase,
  foldLetter,
  holds,
  holdsPair,
  readLetters,
} from "./pattern-needs.ts";
import type { Letters, Need } from "./pattern-needs.ts";
import { joined, PatternReader } from "./pattern-reader.ts";
import type { Sequence } from "./pattern-reader.ts";

interface Part {
  need: Need;
  source: string;
  regExp?: RegExp;
}

interface Selection {
  readonly parts: readonly Part[];
  readonly places: Int16Array;
}

const partsOf: (
  source: string,
  branches: readonly Sequence[],
  before?: string,
  after?: string,
  around?: readonly Need[]
) => Part[] = (source, branches, before = "", after = "", around = []) =>
  branches.flatMap(({ end, group, groupNeed, needs, start }) =>
    group
      ? partsOf(
          source,
          group.branches,
          before + source.slice(start, group.start),
          source.slice(group.end, end) + after,
          [...around, ...needs.filter((_, at) => at !== groupNeed)]
        )
      : [
          {
            need: joined([...around, ...needs]),
            source: before + source.slice(start, end) + after,
          },
        ]
  );

const anyPlace = -1;

const placeOf = ({ need }: Part) => {
  if (need === undefined || "some" in need) {
    return anyPlace;
  }

  if ("text" in need) {
    return need.middle;
  }

  let longest: Letters | undefined;

  for (const part of need.every) {
    if (
      part &&
      "text" in part &&
      part.text.length > (longest?.text.length ?? 0)
    ) {
      longest = part;
    }
  }

  return longest?.middle ?? anyPlace;
};

const startLetter = /^\^(?:(?<letter>\p{L})|\[(?<cases>\p{L}{2})\])(?![?*{])/u;

const startOf = ({ source }: Part) => {
  const { cases, letter } = startLetter.exec(source)?.groups ?? {};
  const [first, second] = foldCase(cases ?? letter ?? "");

  return second === undefined || second === first ? first : undefined;
};

const selectionOf = (parts: readonly Part[]) =>
  ({ parts, places: Int16Array.from(parts, placeOf) }) satisfies Selection;

const nextPart = ({ parts, places }: Selection, from: number) => {
  for (let at = from; at < places.length; at += 1) {
    const place = places[at];

    if ((place === anyPlace || holdsPair(place)) && holds(parts[at].need)) {
      return at;
    }
  }

  return -1;
};

type Flags = "u" | "iu" | "gu" | "giu";

const directCalls = 400;
const directLength = 700;

/**
 * A regular expression that is written and compiled when it is first used, for the patterns that
 * the language catalogs spell. Many hold hundreds of words, and V8 takes far longer to compile
 * them than to run them: once for its interpreter, again for machine code, and both again for
 * each string encoding.
 *
 * `test` therefore splits the alternation. It reads the source as parts that match together
 * exactly what the whole matches, and compiles and runs only the parts whose letters the text
 * holds, usually none. A short pattern that is used often runs as a whole, which is quicker once
 * it is compiled.
 */
export class Pattern {
  readonly #flags: Flags;
  readonly #write: () => string;
  #regExp: RegExp | undefined;
  #direct: RegExp | undefined;
  #calls = 0;
  #other: Selection | undefined;
  #byStart: ReadonlyMap<string, Selection> | undefined;

  constructor(write: () => string, flags: Flags) {
    this.#write = write;
    this.#flags = flags;
  }

  /** The whole pattern, for `split` and `matchAll`. */
  get regExp() {
    this.#regExp ??= new RegExp(this.#write(), this.#flags);

    return this.#regExp;
  }

  #read() {
    const source = this.#write();
    const parts = partsOf(source, new PatternReader(source).branches());
    const starts = parts.map(startOf);

    const startingWith = (start?: string) =>
      selectionOf(
        parts.filter(
          (_, at) => starts[at] === undefined || starts[at] === start
        )
      );

    const letters = new Set(starts.filter((start) => start !== undefined));

    if (letters.size > 0) {
      this.#byStart = new Map(
        [...letters].map((start) => [start, startingWith(start)])
      );
    }

    return startingWith();
  }

  #select(text: string) {
    this.#other ??= this.#read();

    const selection =
      this.#byStart?.get(foldLetter(text.charAt(0))) ?? this.#other;

    if (selection.parts.length > 0) {
      readLetters(text);
    }

    return selection;
  }

  /** Whether the pattern matches a text. Not for the `g` flag, which would keep a position. */
  test(text: string) {
    if (this.#direct) {
      return this.#direct.test(text);
    }

    this.#calls += 1;

    if (this.#calls === directCalls && this.#write().length <= directLength) {
      this.#direct = this.regExp;
    }

    const selection = this.#select(text);

    for (
      let at = nextPart(selection, 0);
      at !== -1;
      at = nextPart(selection, at + 1)
    ) {
      const part = selection.parts[at];

      part.regExp ??= new RegExp(part.source, this.#flags);

      if (part.regExp.test(text)) {
        return true;
      }
    }

    return false;
  }

  #mayMatch(text: string) {
    return nextPart(this.#select(text), 0) !== -1;
  }

  /** The first match in a text, found by the whole pattern. */
  exec(text: string) {
    return this.#mayMatch(text) ? this.regExp.exec(text) : null;
  }

  /** The text with its first match replaced, or every match with the `g` flag. */
  replace(text: string, replacement: string) {
    return this.#mayMatch(text) ? text.replace(this.regExp, replacement) : text;
  }
}
