import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { packedConcept, unpackLexicon } from "../src/lexicon/catalog.ts";
import {
  Concept,
  concept,
  foldDotted,
  languages,
  startPattern,
  wordPattern,
} from "../src/signature-lexicon.ts";
import type { Terms } from "../src/signature-lexicon.ts";
import { describeSections } from "./sections.test-utils.ts";
import type { SectionCase } from "./sections.test-utils.ts";
import { keywordAlternations } from "./source-scan.test-utils.ts";

const source = new URL("../src/", import.meta.url);
const lexicon = new URL("lexicon/", source);

const lexiconModules = await Promise.all(
  readdirSync(lexicon)
    .filter((name) => name.endsWith(".ts"))
    .map(async (name) => {
      const exports: object = await import(new URL(name, lexicon).href);

      return [name, exports] as const;
    })
);

const fixtureModules = await Promise.all(
  readdirSync(new URL(".", import.meta.url))
    .filter((name) => /^lexicon-.+\.fixture\.ts$/u.test(name))
    .map(async (name) => {
      const { cases }: { cases: readonly SectionCase[] } = await import(
        new URL(name, import.meta.url).href
      );

      return cases;
    })
);

const fixtureCases = fixtureModules.flat();

describeSections("lexicon", fixtureCases);

const casePattern =
  /^(?<name>[\p{L}\p{N}]+):(?<language>[a-z-]+):(?<kind>original|invariant|counterexample)(?::\S+)?$/u;

const fixtureIds = new Set(
  fixtureCases.flatMap(({ id }) => {
    const groups = casePattern.exec(id)?.groups;

    return groups === undefined
      ? []
      : [`${groups["name"]}:${groups["language"]}:${groups["kind"]}`];
  })
);

const concepts = lexiconModules.flatMap(([file, exports]) =>
  Object.entries(exports).flatMap(([name, value]) =>
    value instanceof Concept ? [{ file, item: value, name }] : []
  )
);

const supported = new Set<string>(languages);

const termProblems = (terms: Terms | undefined) => {
  if (terms === undefined) {
    return ["missing"];
  }

  if ("notApplicable" in terms) {
    return terms.notApplicable.trim().length > 8
      ? []
      : ["notApplicable without a reason"];
  }

  if (terms.length === 0) {
    return ["no terms"];
  }

  return terms.flatMap((term) => {
    try {
      const groups = new RegExp(`${term}|`, "iu").exec("")?.length ?? 0;

      return groups === 1 && term.trim() === term && term !== ""
        ? []
        : [`${JSON.stringify(term)} captures or is blank`];
    } catch {
      return [`${JSON.stringify(term)} does not compile`];
    }
  });
};

describe("language catalogs", () => {
  test("hold concepts", () => {
    expect(concepts.length).toBeGreaterThan(40);
  });

  test("name every concept once", () => {
    const names = concepts.map(({ item }) => item.name);

    expect(
      names.filter((name, at) => names.indexOf(name) !== at)
    ).toStrictEqual([]);
  });

  test.each(concepts.map(({ file, item }) => [item.name, file, item] as const))(
    "%s (%s) covers every supported language",
    (_, _file, item) => {
      const problems = [
        ...languages.map(
          (language) => [language, item.terms[language]] as const
        ),
        ...Object.entries(item.terms).filter(
          ([language]) => !supported.has(language)
        ),
      ].flatMap(([language, terms]) =>
        termProblems(terms).map((problem) => `${language}: ${problem}`)
      );

      expect(problems).toStrictEqual([]);
    }
  );
});

const sample = concept("sample", {
  de: ["grüße"],
  en: ["regards"],
  es: { notApplicable: "a sample without Spanish" },
  fr: ["salutations"],
  it: ["saluti"],
  ja: ["敬具"],
  nl: ["groeten"],
  pl: ["pozdrawiam"],
  pt: ["cumprimentos"],
  tr: ["saygılarımla", "iyi günler"],
});

describe("compiled concepts", () => {
  test.each([
    ["regards", true],
    ["Best regards, Ada", true],
    ["disregards", false],
    ["Grüße", true],
    ["Grüßen", false],
    ["SAYGILARIMLA", true],
    ["İYİ GÜNLER", true],
    ["iyi günler", true],
    ["改めて敬具", true],
    ["regardless", false],
  ] as const)("%s holds a word: %s", (text, held) => {
    expect(wordPattern(sample).test(text)).toBe(held);
  });

  test.each([
    ["Saluti a tutti", true],
    ["Salutiamo", false],
    ["敬具。", true],
  ] as const)("%s starts with a word: %s", (text, starts) => {
    expect(startPattern(sample).test(text)).toBe(starts);
  });

  test.each([
    ["kimden", "k[iİ]mden"],
    ["[iı]", "[iİıI]"],
    ["\\p{Lu}i", "\\p{Lu}[iİ]"],
    ["\\bı", "\\b[ıI]"],
  ] as const)("fold the dotted i of %s", (term, folded) => {
    expect(foldDotted(term)).toBe(folded);
  });

  test("packed concepts unpack lazily with and without a dictionary", () => {
    const plain = unpackLexicon("", "de>grüße;hallo#en>regards~");
    const first = packedConcept("first", plain, 0);
    const empty = packedConcept("empty", plain, 1);

    expect(first).toBeInstanceOf(Concept);
    expect(first.terms).toStrictEqual({
      de: ["grüße", "hallo"],
      en: ["regards"],
    });
    expect(first.terms).toBe(first.terms);
    expect(empty.terms).toStrictEqual({});

    const entries = [
      "grüß",
      "$!e",
      ...Array.from({ length: 87 }, () => "x"),
      "$!en",
    ];

    const compressed = unpackLexicon(
      entries.join("\n"),
      'de>$";%!#en>regards;$\\;$ä;%&;$'
    );

    const expanded = packedConcept("expanded", compressed, 0);

    expect(expanded.terms).toStrictEqual({
      de: ["grüße", "grüßen"],
      en: ["regards", "$\\", "$ä", "%&", "$"],
    });
    expect(wordPattern(expanded).test("Viele Grüße")).toBe(true);
    expect(wordPattern(expanded).test("Viele Grüßen")).toBe(true);
  });
});

describe("concept fixtures", () => {
  test.each(concepts.map(({ item }) => [item.name, item] as const))(
    "%s has an original and a counterexample in every language, and an invariant",
    (name, item) => {
      const missing = [
        ...languages.flatMap((language) =>
          Array.isArray(item.terms[language])
            ? ["original", "counterexample"].map(
                (kind) => `${language}:${kind}`
              )
            : []
        ),
        "*:invariant",
      ].filter((wanted) => {
        const [language, kind] = wanted.split(":");

        return language === "*"
          ? ![...fixtureIds].some(
              (id) => id.startsWith(`${name}:`) && id.endsWith(`:${kind}`)
            )
          : !fixtureIds.has(`${name}:${wanted}`);
      });

      expect(missing).toStrictEqual([]);
    }
  );

  test("name only concepts that exist, in every case of a lexicon fixture", () => {
    const names = new Set(concepts.map(({ item }) => item.name));

    expect(
      fixtureCases
        .map(({ id }) => id)
        .filter(
          (id) => !names.has(casePattern.exec(id)?.groups?.["name"] ?? "")
        )
    ).toStrictEqual([]);
  });
});

interface Allowed {
  file: string;
  part: string;
  reason: string;
}

const structural: readonly Allowed[] = [
  { file: "annotations.ts", part: "^mail(?:", reason: "directive syntax" },
  { file: "annotations.ts", part: "^:::(?<tag>", reason: "directive syntax" },
  { file: "annotations.ts", part: "^:::mail", reason: "directive syntax" },
  { file: "body-html.ts", part: "italic|oblique", reason: "CSS keywords" },
  { file: "body-html.ts", part: "doctype", reason: "HTML syntax" },
  { file: "html-evidence.ts", part: "border-top:solid", reason: "Outlook CSS" },
  {
    file: "html.ts",
    part: "protonmail_signature_block",
    reason: "client class name",
  },
  { file: "html.ts", part: "presentation|none", reason: "ARIA roles" },
  { file: "html.ts", part: "mailto:|tel:|https?:", reason: "URL schemes" },
  { file: "html.ts", part: "gmail_quote", reason: "client class names" },
  { file: "html.ts", part: "line-through", reason: "HTML tags and CSS" },
  {
    file: "layout-features.ts",
    part: "https?:\\/\\/|mailto:|tel:",
    reason: "URL schemes",
  },
  {
    file: "layout-features.ts",
    part: "amp|lt|gt|quot|nbsp",
    reason: "HTML entities",
  },
  {
    file: "layout-thread.ts",
    part: "https?:\\/\\/|data:",
    reason: "URL schemes",
  },
  {
    file: "layout-thread.ts",
    part: "incoming|outgoing",
    reason: "message directions of the API",
  },
  { file: "layout.ts", part: "(?<angled>https?:", reason: "URL forms" },
  { file: "link-warning.ts", part: "csv|docx?", reason: "file extensions" },
  { file: "link-warning.ts", part: "redirect", reason: "URL parameter names" },
  {
    file: "mail-domain.ts",
    part: "googlemail",
    reason: "mail provider domains",
  },
  {
    file: "mail-domain.ts",
    part: "facebook|github",
    reason: "social network domains",
  },
  {
    file: "meeting.ts",
    part: "teams\\.microsoft\\.com",
    reason: "meeting service URLs",
  },
  { file: "quoted-mails.ts", part: "{maxDepth}|", reason: "directive syntax" },
  {
    file: "signature-lexicon.ts",
    part: "<(?:https?:\\/\\/|mailto:)",
    reason: "URL schemes",
  },
];

const vocabularyOutsideLexicon = () =>
  readdirSync(source)
    .filter((name) => name.endsWith(".ts"))
    .flatMap((file) =>
      keywordAlternations(readFileSync(new URL(file, source), "utf-8")).map(
        (literal) => ({ file, ...literal })
      )
    );

describe("vocabulary", () => {
  const found = vocabularyOutsideLexicon();

  test("lives in the language catalogs, not in word alternations elsewhere", () => {
    const unexplained = found.filter(
      ({ file, text }) =>
        !structural.some(
          (allowed) => allowed.file === file && text.includes(allowed.part)
        )
    );

    expect(
      unexplained.map(
        ({ file, line, text }) => `${file}:${line} ${text.slice(0, 80)}`
      )
    ).toStrictEqual([]);
  });

  test("allows only structural alternations that still exist", () => {
    const stale = structural.filter(
      (allowed) =>
        !found.some(
          ({ file, text }) =>
            allowed.file === file && text.includes(allowed.part)
        )
    );

    expect(stale).toStrictEqual([]);
  });
});
