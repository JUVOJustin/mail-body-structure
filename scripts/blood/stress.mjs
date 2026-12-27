import assert from "node:assert/strict";

import { createMailThreads, parseEmailBody } from "../../dist/index.js";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const inputs = [10, 50, 120, 129].map((n) => {
  const messages = Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    from: i % 2 ? "kim@dock.example" : "lee@bay.example",
    author: i % 2 ? "Kim Lake" : "Lee May",
    body: Array.from(
      { length: 60 },
      (_row, j) => `Row ${j} of message ${i} describes the crate in detail.`
    ).join("\n"),
  }));

  const prior = messages.at(-1);
  const body = `Now.\nFrom: ${prior.author} <${prior.from}>\nSent: Friday\n${prior.body}`;
  messages.push({
    id: "cur",
    from: "ada@elm.example",
    author: "Ada Doe",
    body,
  });

  return [
    `thread-${n}`,
    body,
    { thread: createMailThreads(messages).get("cur") },
  ];
});

inputs.push([
  "closings",
  `Hi there\n${"Best regards,\nAlex Doe\n".repeat(1000)}`,
  {},
]);

const variants = [
  ["js", (source, options) => JSON.stringify(parseEmailBody(source, options))],
  ["native", transport(load("native"), 1)],
  ["wasm", transport(load("text-Oz"), 1)],
  ["compact", transport(load("text-compact"), 1)],
];

for (const [name, source, options] of inputs) {
  const expected = parseEmailBody(source, options);
  const samples = new Map();

  for (const [target, run] of variants) {
    samples.set(target, []);
    assert.deepEqual(JSON.parse(run(source, options)), expected);
  }

  for (let round = 0; round < 9; round += 1) {
    for (const [target, run] of variants) {
      const start = performance.now();
      let length = 0;

      for (let i = 0; i < 5; i += 1) {
        length += run(source, options).length;
      }

      if (round > 1) {
        samples.get(target).push((performance.now() - start) / 5);
      }

      assert.ok(length > 0);
    }

    variants.push(variants.shift());
  }

  for (const [target, values] of samples) {
    process.stdout.write(
      `stress,${name},${target},${values.map((v) => v.toFixed(4)).join(",")}\n`
    );
  }
}
