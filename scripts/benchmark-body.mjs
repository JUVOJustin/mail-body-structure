import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { createWorkloads } from "./workloads.mjs";

const [baselineDirectory, candidateDirectory, filter = ""] =
  process.argv.slice(2);

if (!baselineDirectory || !candidateDirectory) {
  throw new Error("Provide the baseline and candidate dist directories.");
}

const [baseline, candidate] = await Promise.all(
  [baselineDirectory, candidateDirectory].map(
    (directory) =>
      import(pathToFileURL(path.resolve(directory, "index.js")).href)
  )
);

const formats = ["html", "text", "markdown", "mail-markdown"];
const fixtures = path.resolve(import.meta.dirname, "../test/fixtures");
const sources = new Set();

for (const file of readdirSync(fixtures)) {
  if (file.endsWith(".json")) {
    JSON.parse(
      readFileSync(path.join(fixtures, file), "utf-8"),
      (_key, value) => {
        if (String(value) === value && value.length > 8) {
          sources.add(value);
        }

        return value;
      }
    );
  }
}

const everyOutput = (library, source) => {
  const outputs = [
    library.parseEmailBody(source),
    library.parseHtmlEmailBody(source),
    library.htmlMailStructure(source),
  ];

  for (const format of formats) {
    const document = library.parseMailBody(source, { format });
    outputs.push(document, library.quoteMailBody(document));

    for (const target of formats) {
      outputs.push(library.renderMailBody(document, { format: target }));
    }
  }

  return JSON.stringify(outputs);
};

let differences = 0;

if (!filter) {
  for (const source of sources) {
    if (everyOutput(baseline, source) !== everyOutput(candidate, source)) {
      differences += 1;

      if (differences <= 5) {
        process.stdout.write(
          `different: ${JSON.stringify(source.slice(0, 300))}\n`
        );
      }
    }
  }

  process.stdout.write(`${sources.size} sources, ${differences} different\n`);
}

const workloads = Object.entries(createWorkloads(baseline)).filter(([name]) =>
  name.includes(filter)
);

const measure = (run, cycles) => {
  const started = performance.now();

  for (let i = 0; i < cycles; i += 1) {
    run();
  }

  return (performance.now() - started) / cycles;
};

const median = (values) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

process.stdout.write("workload\tbaseline ms\tcandidate ms\tpaired delta\n");

for (const [name, prepare] of workloads) {
  const before = prepare(baseline);
  const after = prepare(candidate);
  measure(before, 3);
  measure(after, 3);
  const cycles = Math.max(1, Math.ceil(25 / measure(before, 2)));
  const samples = [];

  for (let round = 0; round < 15; round += 1) {
    if (round % 2) {
      const right = measure(after, cycles);
      samples.push([measure(before, cycles), right]);
    } else {
      samples.push([measure(before, cycles), measure(after, cycles)]);
    }
  }

  const delta = median(samples.map(([left, right]) => right / left - 1));
  process.stdout.write(
    `${name}\t${median(samples.map(([left]) => left)).toFixed(3)}\t${median(samples.map(([, right]) => right)).toFixed(3)}\t${(100 * delta).toFixed(1)}%\n`
  );
}

if (differences) {
  process.exitCode = 1;
}
