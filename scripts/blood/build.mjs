import { execFileSync } from "node:child_process";
import {
  cpSync,
  unlinkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import pathUtils from "node:path";

import "./catalog.mjs";

mkdirSync("dist", { recursive: true });

const root = pathUtils.resolve(
  "../../node_modules/.cache/mail-body-structure/blood"
);

mkdirSync(root, { recursive: true });

const sources = readdirSync(".")
  .filter((file) => file.endsWith(".blood") || file === "package.lock")
  .map((file) => [file, readFileSync(file, "utf-8")]);

const workerOutput = readFileSync("destination.wasm.blood.in", "utf-8");

const stage = (name) => {
  const dir = pathUtils.join(root, name);
  mkdirSync(dir, { recursive: true });

  const walker = name === "walker" || name === "ranges";

  if (walker && !process.argv[3]) {
    throw new Error(
      "Usage: node build.mjs walker|ranges /path/to/html-parser/bench"
    );
  }

  const bench = walker ? pathUtils.resolve(process.argv[3]) : ".";

  for (const dep of walker ? ["htmltokens", "htmlwalk"] : ["htmltokens"]) {
    const to = pathUtils.join(dir, dep);

    if (walker) {
      rmSync(to, { recursive: true, force: true });
    }

    cpSync(pathUtils.join(bench, dep), to, { recursive: true });
  }

  for (const file of readdirSync(dir)) {
    if (file.endsWith(".blood") && !sources.some(([path]) => file === path)) {
      unlinkSync(pathUtils.join(dir, file));
    }
  }

  for (const [file, source] of sources) {
    const code =
      name === "balanced"
        ? source.replaceAll(
            /^priv fn .*mut doc: Document\b/gmu,
            "@inline(never)\n$&"
          )
        : source;

    writeFileSync(pathUtils.join(dir, file), code);
  }

  if (walker) {
    const consumer = readFileSync("walker.blood.in", "utf-8");

    const mode = "RANGE_MODE: bool = true";

    if (!consumer.includes(mode)) {
      throw new Error("Missing walker profile selector");
    }

    writeFileSync(
      pathUtils.join(dir, "token-walk.blood"),
      name === "ranges"
        ? consumer
        : consumer.replace(mode, "RANGE_MODE: bool = false")
    );

    const workspace = pathUtils.join(dir, "workspace.blood");
    const manifest = pathUtils.join(dir, "package.blood");
    writeFileSync(
      workspace,
      readFileSync(workspace, "utf-8").replace(
        "members: [",
        'members: ["htmlwalk",'
      )
    );
    writeFileSync(
      manifest,
      readFileSync(manifest, "utf-8").replace(
        "deps: [",
        'deps: [Dep { name: "htmlwalk" },'
      )
    );
    execFileSync("blood", ["test"], {
      cwd: dir,
      stdio: "inherit",
      env: { ...process.env, BLOOD_DB: undefined },
    });
  }

  if (name !== "all") {
    const entry = pathUtils.join(dir, "entry.blood");

    const replacement = readFileSync(entry, "utf-8").replace(
      "deliver(result, mut dest)",
      "provide { ResultSink } { ResultSink.emit(result) }"
    );

    if (!replacement.includes("ResultSink.emit")) {
      throw new Error("Missing Wasm output binding");
    }

    writeFileSync(entry, replacement);
    writeFileSync(pathUtils.join(dir, "destination.blood"), workerOutput);
    const manifest = pathUtils.join(dir, "package.blood");

    const workerPackage = readFileSync(manifest, "utf-8").replace(
      'symbols: ["mail_*"]',
      'symbols: ["mail_*"], common: Link { ld_flags: ["--allow-undefined"] }'
    );

    writeFileSync(manifest, workerPackage);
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
      ...(opt === "z" ? ["--lto", "full"] : []),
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
  ["convert", 18, "convert-reference", "convert"],
  ["full", 0, "full-reference", "full"],
];

if (!process.argv[2]) {
  const base = stage("all");
  build("mail.so", undefined, base);
  build("stand.wasm", "wasm32", stage("wasm"));
  build("wasi.wasm", "wasm32-wasi", base);
  const wasi = new WebAssembly.Module(readFileSync("dist/wasi.wasm"));
  process.stdout.write(
    `${JSON.stringify({ imports: WebAssembly.Module.imports(wasi), exports: WebAssembly.Module.exports(wasi) })}\n`
  );
}

const compact = (name, cwd) => {
  build(`${name}-z.wasm`, "wasm32", cwd, "z");
  optimize(`${name}-z`, `${name}-compact`, [
    "--merge-similar-functions",
    "-Oz",
    "--strip-producers",
    "--strip-debug",
    "--strip-target-features",
    "--converge",
  ]);
};

const wasmWorker = (name, binary, kind) => {
  writeFileSync(
    `dist/${name}.mjs`,
    `import binary from "./${binary}.wasm";
import { wasm, transport } from "../bridge.mjs";
import { worker } from "../worker.mjs";
${kind ? `export default worker(transport(wasm(binary), ${kind}));` : 'import {route} from "../full-transport.mjs";\nexport default worker(route(wasm(binary),transport));'}`
  );
};

for (const [name, kind, file, api] of entries) {
  if (process.argv[2] && process.argv[2] !== name) {
    continue;
  }

  const cwd = stage(name);
  const entry = readFileSync(pathUtils.join(cwd, "entry.blood"), "utf-8");

  const source = entry.replace("let op = kind", `let op: u32 = ${kind}`);

  if (kind && source === entry) {
    throw new Error(`Could not specialize the Blood entry point for ${name}`);
  }

  writeFileSync(pathUtils.resolve(cwd, "entry.blood"), kind ? source : entry);
  build(`${name}-raw.wasm`, "wasm32", cwd);

  for (const opt of ["O3", "Oz"]) {
    optimize(`${name}-raw`, `${name}-${opt}`, [`-${opt}`]);
  }

  compact(name, cwd);

  writeFileSync(
    `dist/${name}-js.mjs`,
    `import { ${api} as parse } from "${!kind || name === "convert" ? `../${file}.mjs` : `../../../dist/${file}.js`}";
import { worker } from "../worker.mjs";
export default worker((body, args) => JSON.stringify(parse(body, args)));`
  );

  wasmWorker(`${name}-blood`, `${name}-O3`, kind);
  wasmWorker(`${name}-compact`, `${name}-compact`, kind);
}

if (!process.argv[2] || ["full", "balanced"].includes(process.argv[2])) {
  compact("balanced", stage("balanced"));
  wasmWorker("full-balanced", "balanced-compact", 0);
}

if (["walker", "ranges"].includes(process.argv[2])) {
  const name = process.argv.at(2);
  compact(name, stage(name));
  wasmWorker(`full-${name}`, `${name}-compact`, 0);
}
