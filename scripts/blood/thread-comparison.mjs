import assert from "node:assert/strict";

import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const previous = transport(load("prev/full-compact"), 1);

const builds = ["full-compact", "balanced-compact"].map((name) => {
  const engine = load(name);

  return { engine, current: transport(engine, 1) };
});

const prefixes = [
  "",
  " \n\t",
  "> ",
  "![map](cid:map)\n",
  "Zoë\n",
  "  Hello\n",
  "One \v line.\n",
  "First \\ Last.\n",
  "\n\n\n",
  "x\nX\n",
];

const check = (at, lines, separator, prefix) => {
  const match = Math.floor(at / 2);

  const original = Array.from(
    { length: lines },
    (_, i) => `Queued item ${i} for warehouse receipt tomorrow.`
  );

  const source = [
    "Now.",
    "From: Sam <s@bay.example>",
    "Sent: Monday",
    ...original.slice(0, 2),
    "Can we change the date?",
    ...original.slice(2),
  ].join(separator);

  const messages = Array.from({ length: at }, (_, i) => {
    const rows =
      i === match
        ? original
        : [`Other ${i}`, "Any other likely response?", "A\n".repeat(i % 16)];

    return {
      id: String(i),
      from: i === match ? "s@bay.example" : "k@lab.example",
      body: prefix + rows.join(separator),
    };
  });

  const options = { thread: { at, index: { messages } } };
  const expected = previous(source, options);
  const label = JSON.stringify({ at, lines, separator, prefix });

  for (const { engine, current } of builds) {
    assert.equal(current(source, options), expected, label);
    const handle = engine.prepare(options);

    try {
      assert.equal(handle.parse(source), expected, label);
    } finally {
      handle.dispose();
    }
  }
};

let count = 0;

for (const at of [1, 9, 65, 129, 257]) {
  for (const lines of [3, 20, 280]) {
    for (const separator of ["\n", "\r", "\r\n"]) {
      for (const prefix of prefixes) {
        check(at, lines, separator, prefix);
        count += 1;
      }
    }
  }
}

process.stdout.write(
  `Compared ${count} histories with and without preparation.\n`
);
