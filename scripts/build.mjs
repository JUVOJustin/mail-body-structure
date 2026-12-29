import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import path from "node:path";

import { prepareRelease } from "./wasm-release.mjs";

const forbiddenMdRenderer =
  /\bmd\.(?:to_html(?:_with)?|to_ansi|HtmlStream|Renderer\.(?:html|ansi))\b/u;

const pkgDir = path.resolve("pkg/mail");

for (const file of readdirSync(pkgDir)) {
  if (!file.endsWith(".blood")) {
    continue;
  }

  const content = readFileSync(path.join(pkgDir, file), "utf-8");

  if (forbiddenMdRenderer.test(content)) {
    throw new Error(
      `Unexpected md HTML/ANSI renderer reference in pkg/mail/${file}; update scripts/wasm-release.mjs pruning`
    );
  }
}

execFileSync(
  process.execPath,
  [path.resolve("scripts/catalog.mjs"), "--check"],
  {
    stdio: "inherit",
  }
);

const staging = mkdtempSync(path.resolve(".build-"));
const raw = path.join(staging, "linked.wasm");
const optimized = path.join(staging, "mail.wasm");

try {
  const lock = readFileSync("package.lock");
  execFileSync("blood", ["pkg", "fetch"], { stdio: "inherit" });
  assert.ok(
    lock.equals(readFileSync("package.lock")),
    "Blood dependency lock changed"
  );

  execFileSync(
    "blood",
    [
      "build",
      "mail_wasm.parse",
      "--frozen",
      "--release",
      "--symbols",
      "--opt",
      "2",
      "--lto",
      "full",
      "--emit",
      "cdylib",
      "--target",
      "wasm32",
      "-o",
      raw,
    ],
    { stdio: "inherit" }
  );

  const verify = prepareRelease(raw, optimized);
  const compiled = new WebAssembly.Module(readFileSync(optimized));

  assert.deepEqual(WebAssembly.Module.imports(compiled), [
    { kind: "function", module: "env", name: "mail_result" },
  ]);

  verify(compiled);

  rmSync("dist", { force: true, recursive: true });
  mkdirSync("dist", { recursive: true });
  copyFileSync(optimized, path.resolve("dist/mail.wasm"));
  copyFileSync(
    path.resolve("bindings/mail.wasm.d.ts"),
    path.resolve("dist/mail.wasm.d.ts")
  );
} finally {
  rmSync(staging, { force: true, recursive: true });
}

execFileSync("tsc", ["-p", "tsconfig.json", "--emitDeclarationOnly"], {
  stdio: "inherit",
});

execFileSync(
  "tsc",
  ["-p", "tsconfig.json", "--declaration", "false", "--removeComments"],
  { stdio: "inherit" }
);
