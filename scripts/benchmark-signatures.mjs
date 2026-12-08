import path from "node:path";
import { pathToFileURL } from "node:url";

// Build both revisions, then run: node scripts/benchmark-signatures.mjs ../baseline/dist ./dist
const [baselineDirectory, candidateDirectory] = process.argv.slice(2);

if (!baselineDirectory || !candidateDirectory) {
  throw new Error("Provide the baseline and candidate dist directories.");
}

const loadParser = async (directory) => {
  const load = (name) =>
    import(pathToFileURL(path.resolve(directory, name)).href);

  const [{ parseEmailBody }, { parseMailBody }, { parseHtmlEmailBody }] =
    await Promise.all([load("index.js"), load("body.js"), load("html.js")]);

  return (input) => {
    if (input.format === "sections") {
      return parseEmailBody(input.value);
    }

    if (input.format === "html-sections") {
      return parseHtmlEmailBody(input.value).document;
    }

    return parseMailBody(input);
  };
};

const [baseline, candidate] = await Promise.all(
  [baselineDirectory, candidateDirectory].map(loadParser)
);

const short = {
  format: "sections",
  value: "The lamps are ready.\n\nWe can collect them tomorrow.",
};

const long = {
  format: "sections",
  value: Array.from(
    { length: 256 },
    (_, i) =>
      `Item ${i + 1} was inspected at the warehouse. Please confirm the condition at delivery.`
  ).join("\n"),
};

const card = {
  format: "sections",
  value: `${short.value}\n\nBest,\nRobin Lane\nLighting Designer\nLantern Studio\nPhone: +1 202 555 0148\nrobin@example.test\nhttps://lantern.example.test`,
};

const explicit = {
  format: "sections",
  value: `${short.value}\n\n-- \nLantern Studio\nrobin@example.test`,
};

const quoted = {
  format: "sections",
  value: `Confirmed.\n\nOn Monday Robin wrote:\n${long.value
    .split("\n")
    .slice(0, 40)
    .map((line) => `> ${line}`)
    .join("\n")}`,
};

const html = {
  format: "html",
  value:
    '<p>The lamps are ready.</p><p>Best,</p><table><tr><td><img src="cid:badge"></td><td>Robin Lane<br>Lighting Designer<br>Lantern Studio<br>Phone: +1 202 555 0148<br><a href="mailto:robin@example.test">Email</a><br><a href="https://lantern.example.test">Website</a></td></tr></table>',
};

const htmlProse = {
  format: "html",
  value:
    "<p>The lamps are ready.</p><p>We can collect them <strong>tomorrow</strong>.</p>",
};

const htmlList = {
  format: "html",
  value: `<h2>Stock list</h2><table><thead><tr><th>Item</th><th>Status</th></tr></thead><tbody>${Array.from(
    { length: 64 },
    (_, i) =>
      `<tr><td><a href="https://stock.example.test/items/${i}">Item ${i}</a></td><td>Available</td></tr>`
  ).join("")}</tbody></table><p>We will send an updated list tomorrow.</p>`,
};

const markdown = {
  format: "markdown",
  value: `${short.value}\n\nBest,  \n**Robin Lane**  \nLantern Studio  \n[Phone](tel:+12025550148)  \n[Email](mailto:robin@example.test)`,
};

// One cycle is ten messages. This is a declared synthetic mix, not a production distribution.
const workloads = [
  ["short prose", [short]],
  ["256 lines of prose", [long]],
  ["explicit delimiter", [explicit]],
  ["unmarked contact card", [card]],
  ["40 quoted lines", [quoted]],
  ["HTML prose", [htmlProse]],
  ["HTML table card", [html]],
  ["Markdown card", [markdown]],
  [
    "mixed formats",
    [
      short,
      short,
      short,
      short,
      explicit,
      card,
      quoted,
      htmlProse,
      html,
      markdown,
    ],
  ],
  ["HTML data table (64 rows)", [htmlList]],
  ["HTML card to source sections", [{ ...html, format: "html-sections" }]],
];

const measure = (parse, inputs, cycles) => {
  const start = process.cpuUsage();
  let sections = 0;

  for (let i = 0; i < cycles; i += 1) {
    for (const input of inputs) {
      sections += parse(input).children.length;
    }
  }

  if (!sections) {
    throw new Error("Expected nonempty documents");
  }

  const { user, system } = process.cpuUsage(start);

  return (user + system) / 1000;
};

const median = (values) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

process.stdout.write(
  `Node ${process.version}; median of 9 paired samples, CPU microseconds per message\n`
);

process.stdout.write("workload\tbaseline us\tcandidate us\tpaired delta\n");

for (const [label, inputs] of workloads) {
  let cycles = 1;

  while (
    Math.min(
      measure(baseline, inputs, cycles),
      measure(candidate, inputs, cycles)
    ) < 45
  ) {
    cycles *= 2;
  }

  const before = [];
  const after = [];

  for (let round = 0; round < 9; round += 1) {
    if (round % 2 === 0) {
      before.push(measure(baseline, inputs, cycles));
      after.push(measure(candidate, inputs, cycles));
    } else {
      after.push(measure(candidate, inputs, cycles));
      before.push(measure(baseline, inputs, cycles));
    }
  }

  const unit = 1000 / (cycles * inputs.length);
  const delta = median(after.map((ms, i) => ms / before[i] - 1));
  process.stdout.write(
    `${label}\t${(median(before) * unit).toFixed(2)}\t${(median(after) * unit).toFixed(2)}\t${(100 * delta).toFixed(1)}%\n`
  );
}
