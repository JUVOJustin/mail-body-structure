import { foldCase, lettersOf } from "./pattern-needs.ts";
import type { Need } from "./pattern-needs.ts";

interface Group {
  start: number;
  end: number;
  branches: Sequence[];
}

/**
 * One branch of an alternation: its place in the source and what each of its items needs, with
 * the longest group that can be split and the place of its need, or -1 when it has none.
 */
export interface Sequence {
  start: number;
  end: number;
  needs: readonly Need[];
  group?: Group;
  groupNeed: number;
}

const groupOpening = /\((?:\?(?:<?[=!]|:|<[^>]*>))?/uy;

const escape =
  /\\(?:[pPu]\{[^}]*\}|k<[^>]*>|x[\da-fA-F]{2}|u[\da-fA-F]{4}|.)/uy;

const characterClass = /\[(?:\\.|[^\]\\])*\]/uy;
const quantifier = /(?:[?*+]|\{(?<least>\d+)(?:,\d*)?\})\??/uy;
const escapedMark = /^\\[^\p{L}\p{N}]$/u;
const backreference = /\\(?:k<|[1-9])/u;
const splitLength = 120;

/** All of several needs, the letters first, because they are the quickest to look up. */
export const joined = (needs: readonly Need[]) =>
  needs.length > 1
    ? ({
        every: [
          ...needs.filter((need) => need?.kind === 0),
          ...needs.filter((need) => need !== undefined && need.kind !== 0),
        ],
        kind: 1,
      } satisfies Need)
    : needs[0];

const needOfBranches = (branches: readonly Sequence[]) => {
  if (branches.length === 1) {
    return joined(branches[0].needs);
  }

  const some: Need[] = [];

  for (const { needs } of branches) {
    const need = joined(needs);

    if (need === undefined) {
      return;
    }

    some.push(need);
  }

  return { kind: 2, some } satisfies Need;
};

const startsLowSurrogate = (text: string, at: number) =>
  /^[\uDC00-\uDFFF]/u.test(text.charAt(at));

/**
 * Reads the source of a pattern with the `u` flag once, from left to right, into what its
 * branches need: letters in any case that stand in every match. Everything else, such as a
 * class, an optional item or a negative assertion, needs nothing.
 */
export class PatternReader {
  readonly #source: string;
  readonly #letters: string;
  readonly #splits: boolean;
  #at = 0;

  constructor(source: string) {
    this.#source = source;
    this.#letters = foldCase(source);
    this.#splits = !backreference.test(source);
  }

  #take(pattern: RegExp) {
    pattern.lastIndex = this.#at;

    const match = pattern.exec(this.#source);

    this.#at += match?.[0].length ?? 0;

    return match;
  }

  branches() {
    const branches: Sequence[] = [];

    do {
      branches.push(this.#sequence());
      this.#at += 1;
    } while (this.#source[this.#at - 1] === "|");

    return branches;
  }

  #least() {
    const char = this.#source[this.#at];

    if (char !== "?" && char !== "*" && char !== "+" && char !== "{") {
      return;
    }

    const least = this.#take(quantifier)?.groups?.least;

    return least === undefined ? Number(char === "+") : Number(least);
  }

  #group(needs: Need[]) {
    const start = this.#at;
    const opening = this.#take(groupOpening)?.[0] ?? "";
    const branches = this.branches();
    const end = this.#at;
    const least = this.#least();

    if (!opening.endsWith("!") && least !== 0) {
      const need = needOfBranches(branches);

      if (need !== undefined) {
        needs.push(need);
      }
    }

    return this.#splits &&
      !/[=!]$/u.test(opening) &&
      least === undefined &&
      end - start >= splitLength
      ? { branches, end, start }
      : undefined;
  }

  #classLetter() {
    const letters = this.#letters;
    const start = this.#at;

    this.#take(characterClass);

    return this.#at === start + 4 && letters[start + 1] === letters[start + 2]
      ? letters[start + 1]
      : "";
  }

  #letter(char: string) {
    if (char === "[") {
      return this.#classLetter();
    }

    if (char === "\\") {
      const part = this.#take(escape)?.[0] ?? "";

      return escapedMark.test(part) ? part.slice(1) : "";
    }

    const start = this.#at;

    this.#at +=
      char >= "\uD800" && startsLowSurrogate(this.#source, start + 1) ? 2 : 1;

    return char === "^" || char === "$" || char === "."
      ? ""
      : this.#letters.slice(start, this.#at);
  }

  #sequence() {
    const source = this.#source;
    const start = this.#at;
    const needs: Need[] = [];
    let longest: Group | undefined;
    let groupNeed = -1;
    let run = "";

    const endRun = () => {
      if (run.length > 1) {
        needs.push(lettersOf(run));
      }

      run = "";
    };

    while (this.#at < source.length) {
      const char = source[this.#at];

      if (char === "|" || char === ")") {
        break;
      }

      if (char === "(") {
        endRun();

        const needed = needs.length;
        const group = this.#group(needs);

        if (
          group &&
          (!longest || group.end - group.start > longest.end - longest.start)
        ) {
          longest = group;
          groupNeed = needs.length > needed ? needed : -1;
        }

        continue;
      }

      const letter = this.#letter(char);
      const least = this.#least();

      run += least === 0 ? "" : letter;

      if (least !== undefined || letter === "") {
        endRun();
      }
    }

    endRun();

    return {
      end: this.#at,
      group: longest,
      groupNeed,
      needs,
      start,
    } satisfies Sequence;
  }
}
