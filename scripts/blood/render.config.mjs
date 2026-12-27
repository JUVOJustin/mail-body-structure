import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "../src/body.ts": `${import.meta.dirname}/render-check.mjs` },
  },
  test: {
    include: [
      "test/body.test.ts",
      "test/links.test.ts",
      "test/invariants.test.ts",
    ],
  },
});
