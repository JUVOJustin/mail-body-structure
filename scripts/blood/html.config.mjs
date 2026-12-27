import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "../src/html.ts": `${import.meta.dirname}/html-check.mjs` },
  },
  test: {
    include: [
      "scripts/blood/html-parity.mjs",
      "test/api.test.ts",
      "test/clients.test.ts",
      "test/mentions.test.ts",
      "test/body.test.ts",
      "test/links.test.ts",
    ],
  },
});
