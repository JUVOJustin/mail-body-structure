import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { parseEmailBody, compactMailText } from "../../dist/index.js";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const fragments = [
  "",
  "",
  "",
  "Hello Ada,",
  "The crate arrives on Friday.",
  "Can you call me tomorrow?",
  "I agree with the plan.",
  "PS: bring the key.",
  "Kind regards,",
  "Mit freundlichen Grüßen",
  "Thanks,",
  "-- ",
  "--",
  "Kim Lake",
  "Ada Doe",
  "Dock Ltd",
  "Beispiel GmbH",
  "+44 20 7946 0101",
  "Phone: +44 20 7946 0155",
  "kim@dock.example",
  "www.dock.example",
  "https://dock.example/p",
  "12 Harbour Road",
  "12345 Hafenstadt",
  "On Monday, Kim Lake wrote:",
  "On May 2, 2025, Kim Lake <kim@dock.example> wrote:",
  "> Earlier text.",
  "> Kind regards,",
  "> Kim Lake",
  ">> Deeper text.",
  "From: Kim Lake <kim@dock.example>",
  "Sent: Friday, 2 May 2025 10:00",
  "To: Ada Doe <ada@elm.example>",
  "Subject: Crates",
  "-----Original Message-----",
  "Begin forwarded message:",
  "This email is confidential and intended solely for the addressee.",
  "If you received this email in error, please delete it.",
  "Sent from my iPhone",
  "```",
  "* one item",
  "Registered in England No. 01234567",
  "![Logo](https://dock.example/l.png)",
  "Head of Sales",
  "Tuesday works 👋",
];

const invoke = load("stand");
const parse = transport(invoke, 1);
const compact = transport(invoke, 4);
const replay = process.argv.includes("--replay");
const seen = new Set();

let seed = 7;

const choose = (limit) => {
  seed = replay
    ? (seed * 1_103_515_245 + 12_345) % 2_147_483_648
    : (seed * 48_271) % 2_147_483_647;

  return Math.floor((seed / 0x7f_ff_ff_ff) * limit) % limit;
};

const length = (value) =>
  value.split("\n").reduce((n, line) => n + line.trim().length, 0);

const results = Array.from({ length: 6000 }, (_, id) => {
  const body = Array.from(
    { length: 3 + choose(12) },
    () => fragments[choose(fragments.length)]
  ).join("\n");

  const options = choose(2) ? { from: "kim@dock.example" } : {};
  seen.add(JSON.stringify([body, options]));

  const reference = parseEmailBody(body, options);
  const actual = JSON.parse(parse(body, options));

  const equal = isDeepStrictEqual(reference, actual);

  if (id >= 4000) {
    return { id, equal };
  }

  const expected = compactMailText(body, reference.children) ?? body;
  const output = JSON.parse(compact(body, options)) ?? body;

  return {
    id,
    equal,
    compact: expected === output,
    delta: length(output) - length(expected),
  };
});

writeFileSync(
  replay ? "dist/replay.json" : "dist/fragments.json",
  JSON.stringify(results, null, 2)
);

process.stdout.write(
  `${JSON.stringify({
    documents: results.length,
    distinct: seen.size,
    different: results.filter((x) => !x.equal).length,
    compact: results.filter((x) => x.compact !== undefined).length,
    differentCompact: results.filter((x) => x.compact === false).length,
    shorter: results.filter((x) => x.delta < 0).length,
    longer: results.filter((x) => x.delta > 0).length,
  })}\n`
);
