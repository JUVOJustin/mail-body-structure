import { execFileSync } from "node:child_process";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { findCompiler } from "./clang.mjs";

const wrapper = path.resolve(import.meta.dirname, "clang.mjs");

export const hotFile = path.resolve(import.meta.dirname, "hot.json");

const build = (output, options, env = {}) => {
  execFileSync(
    "blood",
    [
      "build",
      "mail_wasm.parse",
      "--frozen",
      "--release",
      "--symbols",
      ...options,
      "--emit",
      "cdylib",
      "--target",
      "wasm32",
      "-o",
      output,
    ],
    { env: { ...process.env, ...env }, stdio: "inherit" }
  );
};

export const compileForProfile = (output, level) =>
  build(output, ["--opt", level, "--lto", "thin"]);

export const compileForRelease = (output) => {
  const compiler = path.join(path.dirname(output), "clang-hot.mjs");
  const hot = JSON.stringify(JSON.parse(readFileSync(hotFile, "utf-8")));

  writeFileSync(
    compiler,
    `#!/usr/bin/env node
import { run } from ${JSON.stringify(pathToFileURL(wrapper).href)};

run(${JSON.stringify(findCompiler())}, ${hot});
`
  );
  chmodSync(compiler, 0o755);
  build(output, ["--opt", "2", "--lto", "full"], {
    BLOOD_CC: compiler,
    BLOOD_OBJ_CACHE: "0",
  });
};
