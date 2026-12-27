import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "../src/index.ts": `${import.meta.dirname}/annotation-check.mjs` },
  },
  test: {
    include: ["test/annotations.test.ts", "test/random-annotations.test.ts"],
  },
});
