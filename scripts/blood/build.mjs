import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import pathUtils from "node:path";

import "./catalog.mjs";

mkdirSync("dist", { recursive: true });

const build = (output, target, cwd = ".") => {
  execFileSync(
    "blood",
    [
      "build",
      "mail.parse",
      "--release",
      "--emit",
      "cdylib",
      "--opt",
      "3",
      ...(target ? ["--target", target] : []),
      "-o",
      pathUtils.resolve("dist", output),
    ],
    {
      cwd,
      stdio: "inherit",
      env: {
        ...process.env,
        BLOOD_DB: cwd === "." ? process.env.BLOOD_DB : undefined,
      },
    }
  );
};

const entries = [
  ["text", 1, "index", "parseEmailBody"],
  ["html", 2, "html", "parseHtmlEmailBody"],
  ["stored", 3, "index", "readMailDirectives"],
];

if (!process.argv[2]) {
  build("mail.so");
  build("stand.wasm", "wasm32");
  build("wasi.wasm", "wasm32-wasi");
  const wasi = new WebAssembly.Module(readFileSync("dist/wasi.wasm"));
  process.stdout.write(
    `${JSON.stringify({ imports: WebAssembly.Module.imports(wasi), exports: WebAssembly.Module.exports(wasi) })}\n`
  );
}

for (const [name, kind, file, api] of entries) {
  if (process.argv[2] && process.argv[2] !== name) {
    continue;
  }

  const cwd = pathUtils.resolve("../../dist/blood", name);
  mkdirSync(cwd, { recursive: true });

  for (const path of readdirSync(".")) {
    if (path.endsWith(".blood") || path === "package.lock") {
      copyFileSync(path, pathUtils.resolve(cwd, path));
    }
  }

  const source = readFileSync("entry.blood", "utf-8").replace(
    "let op = kind",
    `let op: u32 = ${kind}`
  );

  writeFileSync(pathUtils.resolve(cwd, "entry.blood"), source);
  build(`${name}-raw.wasm`, "wasm32", cwd);

  for (const opt of ["O3", "Oz"]) {
    execFileSync(
      "wasm-opt",
      [
        `-${opt}`,
        "--enable-simd",
        "--enable-bulk-memory",
        "--enable-nontrapping-float-to-int",
        "--enable-sign-ext",
        `dist/${name}-raw.wasm`,
        "-o",
        `dist/${name}-${opt}.wasm`,
      ],
      { stdio: "inherit" }
    );
  }

  writeFileSync(
    `dist/${name}-js.mjs`,
    `import { ${api} as parse } from "../../../dist/${file}.js";
import { worker } from "../worker.mjs";
export default worker((body, args) => JSON.stringify(parse(body, args)));`
  );
  writeFileSync(
    `dist/${name}-blood.mjs`,
    `import binary from "./${name}-Oz.wasm";
import { wasm, transport } from "../bridge.mjs";
import { worker } from "../worker.mjs";
export default worker(transport(wasm(binary), ${kind}));`
  );
}
