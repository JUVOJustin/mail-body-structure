import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const definition = /^define .*?@"?(?<symbol>[^"(]+)"?\(.*\{$/gmu;
const attributes = /^attributes #0 = \{ (?<list>.*)\}$/mu;
const sharedGroup = /#0(?=[^#]*\{$)/u;
const sizeGroup = "#99";

export const functionName = (symbol) =>
  symbol
    .replace(/\.llvm\..*$/u, "")
    .replace(/\$[0-9a-f]{32}.*$/u, "")
    .replace("blood$", "");

export const compileForSize = (source, hot) => {
  const shared = attributes.exec(source);

  if (!shared) {
    return source;
  }

  const functions = source.replaceAll(definition, (line, symbol) => {
    const hinted = line.replace(" alwaysinline ", " inlinehint ");

    return hot.has(functionName(symbol))
      ? hinted
      : hinted.replace(sharedGroup, sizeGroup);
  });

  return `${functions}\nattributes ${sizeGroup} = { minsize optsize ${shared.groups.list}}\n`;
};

const compilers = [
  process.env.BLOOD_CC,
  "clang",
  ...Array.from({ length: 10 }, (_, i) => `clang-${25 - i}`),
].filter(Boolean);

export const findCompiler = () => {
  const found = compilers.find(
    (name) => spawnSync(name, ["--version"], { stdio: "ignore" }).status === 0
  );

  if (!found) {
    throw new Error("Install Clang or set BLOOD_CC to it.");
  }

  return found;
};

export const run = (compiler, names) => {
  const args = process.argv.slice(2);
  const input = args.find((argument) => argument.endsWith(".ll"));

  if (input) {
    const source = readFileSync(input, "utf-8");
    writeFileSync(input, compileForSize(source, new Set(names)));
  }

  process.exitCode =
    spawnSync(compiler, args, { stdio: "inherit" }).status ?? 1;
};
