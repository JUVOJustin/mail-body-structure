import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { transport, wasm } from "./bridge.mjs";
import { corpus } from "./cases.mjs";
import { full } from "./full-reference.mjs";
import { route } from "./full-transport.mjs";

const { full: inputs } = await corpus();
const expected = inputs.map(([source, options]) => full(source, options));

const long = [
  `Draft.\n${"An ordinary update about the delivery. ".repeat(8192)}`,
  inputs[0][1],
];

const largeResult = full(...long);

const variants = process.argv.includes("--release")
  ? [
      ["balanced", "balanced-compact"],
      ["ranges", "ranges-compact"],
    ]
  : [
      ["O3", "full-O3"],
      ["compact", "full-compact"],
      ["balanced", "balanced-compact"],
    ];

if (
  process.argv.includes("--release") &&
  existsSync("dist/previous-compact.wasm")
) {
  variants.push(["previous", "previous-compact"]);
}

for (const [variant, moduleName] of variants) {
  const binary = readFileSync(`dist/${moduleName}.wasm`);
  let memory;

  const invoke = wasm(new WebAssembly.Module(binary), (value) => {
    memory = value;
  });

  const parse = route(invoke, transport);

  const measure = (phase) =>
    process.stdout.write(
      `linear,${variant},${phase},${memory.buffer.byteLength}\n`
    );

  measure("initial");

  const lengths = inputs.map(([source, options], i) => {
    const value = parse(source, options);
    assert.deepEqual(JSON.parse(value), expected[i]);

    return value.length;
  });

  measure("one-batch");

  const repeat = () => {
    for (let n = 0; n < 100; n += 1) {
      for (const [i, [source, options]] of inputs.entries()) {
        assert.equal(parse(source, options).length, lengths[i]);
      }
    }
  };

  repeat();
  measure("warm");
  assert.deepEqual(JSON.parse(parse(...long)), largeResult);
  measure("large-line");
  repeat();
  measure("after-reuse");
}
