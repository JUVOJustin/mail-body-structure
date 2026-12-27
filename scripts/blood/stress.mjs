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

const engines = process.argv.includes("--compare")
  ? [
      ["previous", load("prev/full-compact")],
      ["current", load("full-compact")],
      ["balanced", load("balanced-compact")],
    ]
  : [
      ["native", load("native")],
      ["wasm", load("text-O3")],
      ["compact", load("text-compact")],
    ];

for (const [name, source, options] of inputs) {
  const handles = [];

  try {
    const expected = parseEmailBody(source, options);

    const variants = [
      ["js", () => JSON.stringify(parseEmailBody(source, options)).length],
    ];

    for (const [target, invoke] of engines) {
      const run = transport(invoke, 1);
      const plain = run(source, options);
      assert.deepEqual(JSON.parse(plain), expected);
      variants.push([target, () => run(source, options).length]);

      if (options.thread) {
        const handle = invoke.prepare(options);
        handles.push(handle);
        assert.equal(handle.parse(source), plain);
        variants.push(
          [
            `${target}-prepare`,
            () => {
              const snapshot = invoke.prepare(options);
              snapshot.dispose();

              return snapshot.byteLength;
            },
          ],
          [`${target}-prepared`, () => handle.parse(source).length]
        );
      }
    }

    const samples = new Map(variants.map(([target]) => [target, []]));

    for (let round = 0; round < 9; round += 1) {
      for (const [target, run] of variants) {
        const start = performance.now();
        let length = 0;

        for (let i = 0; i < 5; i += 1) {
          length += run();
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
  } finally {
    for (const handle of handles) {
      handle.dispose();
    }
  }
}

const [[, sample, original]] = inputs;

for (const [, invoke] of engines) {
  const options = structuredClone(original);
  const run = transport(invoke, 1);
  const before = run(sample, options);
  const prior = invoke.prepare(options);

  try {
    options.history = { nested: false };
    const after = run(sample, options);
    assert.notEqual(after, before);
    const changed = invoke.prepare(options);

    try {
      assert.equal(changed.parse(sample), after);
      assert.equal(prior.parse(sample), before);
      const revised = `Changed.\r\n${sample}`;
      assert.equal(changed.parse(revised), run(revised, options));
    } finally {
      changed.dispose();
    }

    assert.throws(() => changed.parse(sample));
    assert.equal(prior.parse(sample), before);
  } finally {
    prior.dispose();
  }

  prior.dispose();
  assert.throws(() => prior.parse(sample));
  assert.throws(() => invoke.prepare({}));
}
