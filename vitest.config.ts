import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      "**/.github/workflows/ci.yml",
      "**/pnpm-lock.yaml",
      "**/pnpm-workspace.yaml",
      "**/tsconfig.json",
    ],
  },
});
