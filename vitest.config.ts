import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**"],
      provider: "v8",
      reporter: ["text-summary", "json-summary"],
      thresholds: {
        branches: 94,
        functions: 98,
        lines: 97,
        statements: 97,
      },
    },
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      "**/.github/workflows/ci.yml",
      "**/pnpm-lock.yaml",
      "**/pnpm-workspace.yaml",
      "**/tsconfig.json",
    ],
    isolate: false,
    pool: "forks",
  },
});
