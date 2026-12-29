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
import { gzipSync } from "node:zlib";

import { compileForRelease } from "./compile.mjs";
import { prepareRelease } from "./wasm-release.mjs";

const forbiddenMdRenderer =
  /\bmd\.(?:to_html(?:_with)?|to_ansi|HtmlStream|Renderer\.(?:html|ansi))\b/u;

const largestModule = 800_000;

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

  compileForRelease(raw);

  const verify = prepareRelease(raw, optimized);
  const compiled = new WebAssembly.Module(readFileSync(optimized));

  assert.deepEqual(WebAssembly.Module.imports(compiled), [
    { kind: "function", module: "env", name: "mail_result" },
  ]);

  verify(compiled);

  const packed = gzipSync(readFileSync(optimized), { level: 9 }).length;
  process.stdout.write(`mail.wasm: ${Math.round(packed / 1000)} KB gzip\n`);
  assert.ok(
    packed <= largestModule,
    "The module is too large for a Worker; run scripts/hot.mjs or remove code"
  );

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
