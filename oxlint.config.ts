import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";

export default defineConfig({
  env: core.env,
  extends: [core, antiSlop, landmines],
  jsPlugins: landmines.jsPlugins,
  ignorePatterns: [...core.ignorePatterns, "dist/**", "bindings/*.d.ts"],
});
