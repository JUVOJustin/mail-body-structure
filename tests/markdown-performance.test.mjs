import { Lexer } from "marked";
import { expect, test } from "vitest";

import {
  htmlMailMarkdown,
  isSafeMarkdown,
  textMailMarkdown,
} from "../src/markdown.ts";

test("both marked Setext rules still stop at blank lines and require an underline", () => {
  // MailTokenizer relies on both parts of the grammar when ruling out a heading.
  for (const { lheading } of [
    Lexer.rules.block.normal,
    Lexer.rules.block.gfm,
  ]) {
    expect(lheading.dotAll).toBe(false);
    expect(lheading.source).toContain(String.raw`(?:.|\n(?![ \t]*\n|`);
    expect(
      lheading.source.endsWith(String.raw`\n {0,3}(=+|-+)[ \t]*(?:\n+|$)`)
    ).toBe(true);
  }
});

test("Setext headings still end the paragraph before a link definition", () => {
  for (const source of [
    "[x]\n   =\t \n[x]: data:text/plain,bad",
    "> [x]\n> --\n> [x]: data:text/plain,bad",
    "- [x]\n   -\n  [x]: data:text/plain,bad",
  ]) {
    expect(isSafeMarkdown(source)).toBe(false);
    expect(
      isSafeMarkdown(source.replace("data:text/plain,bad", "https://x.example"))
    ).toBe(true);
  }
});

test("unreadable nested emphasis still fails the safety check", () => {
  const markdown = `a ${"*a ".repeat(2500)}b${" a*".repeat(2500)}`;
  expect(isSafeMarkdown(markdown)).toBe(false);
});

test("plain text keeps mdream's line starts and nesting limits", () => {
  expect(textMailMarkdown("-https://x.example")).toBe("-<https://x.example>");
  expect(textMailMarkdown("= =")).toBe("= =");
  expect(textMailMarkdown("--- a@b.example")).toBe("--- a@b.example");
  expect(textMailMarkdown("> > a", { maxNesting: Number.NaN })).toBe("> > a");
  expect(htmlMailMarkdown("<li>a</li>", { maxNesting: -1 })).toBe("a");
});
