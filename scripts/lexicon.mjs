import { readFileSync } from "node:fs";

const readJson = (name) =>
  JSON.parse(
    readFileSync(new URL(`../lexicon/${name}.json`, import.meta.url), "utf-8")
  );

export const grammar = readJson("grammar");

const dottedLanguages = new Set(grammar.dottedLanguages);

const dotted = new Map([
  ["i", ["[iİ]", "iİ"]],
  ["ı", ["[ıI]", "ıI"]],
]);

const foldDotted = (term) => {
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

export const loadLexicon = (name) => readJson(name);

export const termsOf = (...concepts) =>
  concepts.flatMap(({ terms }) =>
    Object.entries(terms).flatMap(([language, value]) => {
      if (!Array.isArray(value)) {
        return [];
      }

      return dottedLanguages.has(language) ? value.map(foldDotted) : value;
    })
  );

export const anyOf = (...concepts) => `(?:${termsOf(...concepts).join("|")})`;
