import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

mkdirSync("dist", { recursive: true });

const replace = (file, first, next, replacement) => {
  const code = readFileSync(file, "utf-8");
  const start = code.indexOf(first);
  const end = code.indexOf(next, start);

  if (start === -1 || end === -1) {
    throw new Error(`Recheck the benchmark substitution in ${file}`);
  }

  writeFileSync(
    file,
    `${code.slice(0, start)}${replacement}\n${code.slice(end)}`
  );
};

for (const ext of ["wasm", "so"]) {
  execFileSync(
    "blood",
    [
      "build",
      "mail.sections",
      "--release",
      "--emit",
      "cdylib",
      ...(ext === "wasm" ? ["--target", "wasm32"] : []),
      "-o",
      `dist/mail.${ext}`,
    ],
    { stdio: "inherit" }
  );
}

for (const target of ["worker", "wasm", "native"]) {
  const dir = `dist/${target}`;
  cpSync("../../dist", dir, { recursive: true });

  for (const name of ["sections", "stored"]) {
    const load =
      target === "worker"
        ? `import binary from "../mail.wasm";
         import { wasm } from "../../bridge.mjs";
         export const invoke = wasm(binary, "mail_${name}");`
        : `import { load } from "../../native.mjs";
         export const invoke = load("${target}", "${name}");`;

    writeFileSync(`${dir}/${name}.mjs`, load);
  }

  const imports = 'import { invoke } from "./sections.mjs";';
  replace(
    `${dir}/structure.js`,
    "export const sourceLines =",
    "export const textChecksum =",
    `${imports}
     import { split } from "../../bridge.mjs";
     export const sourceLines = split(invoke);`
  );
  replace(
    `${dir}/parse-sections.js`,
    "const sectionsFromLines =",
    "const outlookHeaderLines =",
    `${imports}
     import { group } from "../../bridge.mjs";
     const sectionsFromLines = group(invoke, withoutBlankSignatures);`
  );
  writeFileSync(
    `${dir}/combined.mjs`,
    'export * from "./index.js"; export { readMailDirectives } from "./reader.mjs";'
  );
  writeFileSync(
    `${dir}/reader.mjs`,
    'import { reader } from "../../bridge.mjs"; import { invoke } from "./stored.mjs"; export const readMailDirectives = reader(invoke);'
  );
}

for (const [scenario, fn, entry] of [
  ["text", "parseEmailBody", "index.js"],
  ["html", "parseHtmlEmailBody", "html.js"],
  ["stored", "readMailDirectives", "index.js"],
]) {
  for (const variant of ["js", "blood"]) {
    const file =
      variant === "js"
        ? `../../../dist/${entry}`
        : `./worker/${scenario === "stored" ? "reader.mjs" : entry}`;

    writeFileSync(
      `dist/${scenario}-${variant}.mjs`,
      `import { ${fn} } from "${file}";
       import { worker } from "../worker.mjs";
       export default worker(${fn});`
    );
  }
}
