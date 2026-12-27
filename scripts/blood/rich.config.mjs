import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: Object.fromEntries(
      [
        "../src/body.ts",
        "../src/body-html.ts",
        "../src/body-markdown.ts",
        "../src/body/html.ts",
        "../src/body/markdown.ts",
        "../src/body/text.ts",
      ].map((file) => [file, `${import.meta.dirname}/rich-check.mjs`])
    ),
  },
  test: {
    include: [
      "scripts/blood/rich-parity.mjs",
      "test/body.test.ts",
      "test/links.test.ts",
      "test/invariants.test.ts",
      "test/{cards,closings,quotes,threads,typed-text,lexicon}.test.ts",
    ],
  },
});
