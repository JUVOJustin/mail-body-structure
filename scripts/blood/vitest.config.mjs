import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "../src/index.ts": `${import.meta.dirname}/reader-check.mjs` },
  },
  test: {
    include: ["scripts/blood/parity.mjs", "test/directives.test.ts"],
  },
});
