import { describe, expect, test } from "vitest";

import { foldCase } from "../src/pattern-needs.ts";
import { Pattern } from "../src/pattern.ts";

const codePoints = Array.from({ length: 0x2_00_00 }, (_, at) => at)
  .filter((code) => code < 0xd8_00 || code > 0xdf_ff)
  .map((code) => String.fromCodePoint(code));

const cased = codePoints.filter(
  (char) =>
    char.toLowerCase() !== char ||
    char.toUpperCase() !== char ||
    foldCase(char) !== char
);

const long = (words: string) =>
  `${words}|${Array.from({ length: 30 }, (_, at) => `filler${at}x`).join("|")}`;

const samples = [
  "",
  "a",
  "Best regards",
  "BEST REGARDS,",
  "  best regards",
  "Beſt regards",
  "Kind regards",
  "\u{212A}ind regards",
  "kindest regards",
  "Mit freundlichen Grüßen",
  "MIT FREUNDLICHEN GRÜẞEN",
  "mit freundlichen Grüssen",
  "Tel.: +49 30 1234567",
  "tel 12",
  "TEL. 1234",
  "Με εκτίμηση",
  "ΜΕ ΕΚΤΊΜΗΣΗΣ",
  "με εκτίμησης",
  "İstanbul",
  "istanbul",
  "ISTANBUL",
  "С уважением",
  "С УВАЖЕНИЕМ",
  "a.b",
  "a-b",
  "aab",
  "aaab",
  "😀 smile",
  "smile 😀",
  "filler7x",
  "FILLER29X and more",
  "row one\nBest regards\nrow three",
  "x".repeat(5000),
];

const sources = [
  "best regards",
  "^best regards,?$",
  "^(?:best|kind(?:est)?) regards",
  "^[bB]est regards",
  "^[bBkK](?:est|ind) regards",
  "^b?est regards",
  "^b*est|^k{0}ind",
  "a{2}b",
  "a{2,}b",
  "a{3,}?b",
  "(?:a|b){0,2}[.-]b",
  "\\bregards\\b",
  "(?<=best )regards",
  "(?<!best )regards",
  "(?=kind)kind regards",
  "(?!kind)k\\p{L}+ regards",
  "kind(?! regards)|tel\\.",
  "mit freundlichen gr(?:ü|ue)(?:ß|ss)en",
  "με εκτίμησης?",
  "с уважением",
  "İstanbul|[iı]stanbul",
  "tel[.:]*\\s*\\+?\\d{2,}",
  "tel\\.\\u003A",
  "tel\\x2E",
  "\\u{1F600}",
  "😀 ?smile|smile 😀",
  "[|()\\]]|a\\.b",
  "a[\\-.]b",
  "",
  "|best",
  "row\\sone[^]*three",
  `^(?:${long("best|kind|tel")})(?: regards)?`,
  `(?:${long("best|kind")}) (?:regards|wishes)$`,
  `^(?<word>${long("best|kind")}) regards`,
  `(?:${long("best|kind")})+ regards`,
  `(?!${long("best|kind")})\\p{L}+ regards`,
  `(?<=${long("best|kind")}) regards`,
  `(?:x|(?:${long("best|(?:kind|tel)")})) ?(?:regards|\\.)?`,
  `(?<word>${long("a|b")})\\k<word>b`,
  `^(?:${long("filler7x|FILLER29X")})(?: and (?:more|less))?$`,
];

describe("letters that stand for each other", () => {
  test("fold to the same letter whenever a pattern ignores case", () => {
    const all = cased.join("");

    const apart = cased.filter((char) => {
      const alike = all.match(
        new RegExp(`\\u{${char.codePointAt(0)?.toString(16)}}`, "giu")
      );

      return alike?.some((other) => foldCase(other) !== foldCase(char));
    });

    expect(apart).toEqual([]);
  });

  test("keep their position", () => {
    expect(
      codePoints.filter((char) => foldCase(char).length !== char.length)
    ).toEqual([]);

    expect(foldCase("aİB")).toBe("aİb");
  });
});

describe("a pattern", () => {
  test.each(sources)("tests like the regular expression %j", (source) => {
    for (const flags of ["u", "iu"] as const) {
      const plain = new RegExp(source, flags);
      const pattern = new Pattern(() => source, flags);
      const expected = samples.map((text) => plain.test(text));

      expect(samples.map((text) => pattern.test(text))).toEqual(expected);

      for (let round = 0; round < 500; round += 1) {
        pattern.test("best");
      }

      expect(samples.map((text) => pattern.test(text))).toEqual(expected);
    }
  });

  test.each(sources)("finds and replaces like %j", (source) => {
    const plain = new RegExp(source, "iu");
    const every = new RegExp(source, "giu");
    const pattern = new Pattern(() => source, "iu");
    const global = new Pattern(() => source, "giu");

    for (const text of samples) {
      expect(pattern.exec(text)).toEqual(plain.exec(text));
      expect(pattern.replace(text, "<$&>")).toBe(text.replace(plain, "<$&>"));
      expect(global.replace(text, "-")).toBe(text.replaceAll(every, "-"));
    }
  });

  test("is written when it is first used, and then kept", () => {
    let written = 0;

    const pattern = new Pattern(() => {
      written += 1;

      return "best regards";
    }, "iu");

    expect(written).toBe(0);
    expect(pattern.regExp).toBe(pattern.regExp);
    expect(pattern.regExp).toEqual(/best regards/iu);
    expect(written).toBe(1);
  });

  test("reads another text after a text that it does not match", () => {
    const first = new Pattern(() => "best regards", "iu");
    const second = new Pattern(() => "kind regards", "iu");

    expect(first.test("Kind regards")).toBe(false);
    expect(second.test("Kind regards")).toBe(true);
    expect(first.test("Best regards")).toBe(true);
    expect(second.test("Best regards")).toBe(false);
    expect(first.test("Best regards")).toBe(true);
  });
});
