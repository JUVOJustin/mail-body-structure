import { execFileSync } from "node:child_process";
import {
  unlinkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import pathUtils from "node:path";

import "./catalog.mjs";

mkdirSync("dist", { recursive: true });

const root = pathUtils.resolve("../../dist/blood");

mkdirSync(root, { recursive: true });

const sources = readdirSync(".")
  .filter((file) => file.endsWith(".blood") || file === "package.lock")
  .map((file) => [file, readFileSync(file, "utf-8")]);

const stage = (name) => {
  const dir = pathUtils.join(root, name);
  mkdirSync(dir, { recursive: true });

  for (const file of readdirSync(dir)) {
    if (file.endsWith(".blood") && !sources.some(([path]) => file === path)) {
      unlinkSync(pathUtils.join(dir, file));
    }
  }

  for (const [file, source] of sources) {
    writeFileSync(pathUtils.join(dir, file), source);
  }

  return dir;
};

const build = (output, target, cwd, opt = "3") => {
  execFileSync(
    "blood",
    [
      "build",
      "mail.parse",
      "--release",
      "--emit",
      "cdylib",
      "--opt",
      opt,
      ...(target ? ["--target", target] : []),
      "-o",
      pathUtils.resolve("dist", output),
    ],
    {
      cwd,
      stdio: "inherit",
      env: {
        ...process.env,
        BLOOD_DB: undefined,
      },
    }
  );
};

const optimize = (input, output, passes) => {
  execFileSync(
    "wasm-opt",
    [
      "--enable-simd",
      "--enable-bulk-memory",
      "--enable-nontrapping-float-to-int",
      "--enable-sign-ext",
      "--one-caller-inline-max-function-size=128",
      ...passes,
      `dist/${input}.wasm`,
      "-o",
      `dist/${output}.wasm`,
    ],
    { stdio: "inherit" }
  );
};

const entries = [
  ["text", 1, "index", "parseEmailBody"],
  ["html", 2, "html", "parseHtmlEmailBody"],
  ["stored", 3, "index", "readMailDirectives"],
];

if (!process.argv[2]) {
  const base = stage("all");
  build("mail.so", undefined, base);
  build("stand.wasm", "wasm32", base);
  build("wasi.wasm", "wasm32-wasi", base);
  const wasi = new WebAssembly.Module(readFileSync("dist/wasi.wasm"));
  process.stdout.write(
    `${JSON.stringify({ imports: WebAssembly.Module.imports(wasi), exports: WebAssembly.Module.exports(wasi) })}\n`
  );
}

for (const [name, kind, file, api] of entries) {
  if (process.argv[2] && process.argv[2] !== name) {
    continue;
  }

  const cwd = stage(name);
  const entry = readFileSync(pathUtils.join(cwd, "entry.blood"), "utf-8");

  const source = entry.replace("let op = kind", `let op: u32 = ${kind}`);

  if (source === entry) {
    throw new Error(`Could not specialize the Blood entry point for ${name}`);
  }

  writeFileSync(pathUtils.resolve(cwd, "entry.blood"), source);
  build(`${name}-raw.wasm`, "wasm32", cwd);

  for (const opt of ["O3", "Oz"]) {
    optimize(`${name}-raw`, `${name}-${opt}`, [`-${opt}`]);
  }

  build(`${name}-z.wasm`, "wasm32", cwd, "z");
  optimize(`${name}-z`, `${name}-compact`, [
    "--merge-similar-functions",
    "-Oz",
    "--strip-producers",
    "--strip-debug",
    "--strip-target-features",
    "--converge",
  ]);

  writeFileSync(
    `dist/${name}-js.mjs`,
    `import { ${api} as parse } from "../../../dist/${file}.js";
import { worker } from "../worker.mjs";
export default worker((body, args) => JSON.stringify(parse(body, args)));`
  );

  for (const [variant, suffix] of [
    ["blood", "Oz"],
    ["compact", "compact"],
  ]) {
    writeFileSync(
      `dist/${name}-${variant}.mjs`,
      `import binary from "./${name}-${suffix}.wasm";
import { wasm, transport } from "../bridge.mjs";
import { worker } from "../worker.mjs";
export default worker(transport(wasm(binary), ${kind}));`
    );
  }
}
