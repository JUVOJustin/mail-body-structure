import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "../src/html.ts": `${import.meta.dirname}/html-check.mjs`,
      "../src/index.ts": `${import.meta.dirname}/index-check.mjs`,
      "../src/mentions.ts": `${import.meta.dirname}/mentions-check.mjs`,
      ...Object.fromEntries(
        [
          "../src/body.ts",
          "../src/body/text.ts",
          "../src/body/markdown.ts",
          "../src/body/html.ts",
        ].map((file) => [file, `${import.meta.dirname}/body-bindings.mjs`])
      ),
    },
  },
  test: { include: ["test/**/*.test.ts", "scripts/blood/callback-parity.mjs"] },
});
