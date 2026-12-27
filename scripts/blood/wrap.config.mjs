import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["scripts/blood/wrap-comparison.mjs"] },
});
