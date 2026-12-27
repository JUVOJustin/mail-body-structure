import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

import { corpus, parser, repeats } from "./cases.mjs";

const sample = async (scenario, target) => {
  const cases = JSON.parse(
    readFileSync(`dist/${scenario}-inputs.json`, "utf-8")
  );

  const start = performance.now();
  const parse = await parser(scenario, target, true);
  const loaded = performance.now();
  const firstResult = parse(...cases[0]);
  const first = performance.now() - loaded;
  const n = repeats[scenario];
  const times = [];
  let sum = 0;

  for (let i = 0; i < 6; i += 1) {
    const from = performance.now();

    for (let j = 0; j < n; j += 1) {
      for (const [body, arg] of cases) {
        const result = parse(body, arg);
        sum += result.length;
      }
    }

    if (i > 0) {
      times.push(((performance.now() - from) * 1000) / (n * cases.length));
    }
  }

  if (!sum || !firstResult) {
    throw new Error("Missing parser output");
  }

  return {
    load: loaded - start,
    first,
    warm: times.toSorted((a, b) => a - b)[2],
    rss: process.memoryUsage.rss() / 1_048_576,
    peak: process.resourceUsage().maxRSS / 1024,
  };
};

const run = async (rounds) => {
  const inputs = await corpus();
  const results = {};
  const targets = ["js", "native", "wasm", "compact"];

  for (const [scenario, cases] of Object.entries(inputs)) {
    writeFileSync(`dist/${scenario}-inputs.json`, JSON.stringify(cases));

    for (let round = 0; round < rounds; round += 1) {
      for (const target of targets) {
        const value = execFileSync(
          process.execPath,
          [import.meta.filename, "--sample", scenario, target],
          { encoding: "utf-8", timeout: 30_000 }
        );

        (results[`${scenario}-${target}`] ??= { samples: [] }).samples.push(
          JSON.parse(value)
        );
      }

      process.stderr.write(`${scenario} ${round + 1}/${rounds}\n`);
      targets.push(targets.shift());
    }
  }

  writeFileSync("dist/node.json", JSON.stringify(results, null, 2));
};

const [mode, ...args] = process.argv.slice(2);

if (mode === "--sample") {
  process.stdout.write(JSON.stringify(await sample(...args)));
} else {
  await run(Number(mode ?? 7));
}
