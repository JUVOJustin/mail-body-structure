import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "../src/index.ts": `${import.meta.dirname}/helpers-check.mjs` },
  },
  test: {
    include: [
      "scripts/blood/helpers-parity.mjs",
      "scripts/blood/helpers-corpus.mjs",
      "test/api.test.ts",
      "test/rows.test.ts",
      "test/quotes.test.ts",
      "test/closings.test.ts",
      "test/links.test.ts",
    ],
    testNamePattern:
      /Blood helpers|text conventions|comparable joins|alignMailStructure|a line whose words come from two ranges|rowObjection|cardObjection|isMeetingLink|keepsAuthoredText|a preview |a mobile client line|a forwarded sender header|only repeated contacts join|does not treat .* as a conflicting host|compares whole hosts/u,
  },
});
