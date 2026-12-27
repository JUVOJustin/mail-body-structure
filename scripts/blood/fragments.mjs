import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { parseEmailBody, compactMailText } from "../../dist/index.js";
import { objectTransport, transport } from "./bridge.mjs";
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
const parseObject = objectTransport(invoke);
const replay = process.argv.includes("--replay");
const seen = new Set();

const initial = Number(process.env.BLOOD_SEED ?? 7);

if (!Number.isSafeInteger(initial) || initial < 1 || initial >= 2_147_483_647) {
  throw new RangeError("Use a seed between 1 and 2147483646");
}

let seed = initial;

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

  const equal = isDeepStrictEqual(reference, parseObject(body, options));

  const serialized = JSON.stringify(reference);
  const wireEqual = isDeepStrictEqual(JSON.parse(serialized), actual);

  const expected = compactMailText(body, reference.children) ?? null;
  const output = JSON.parse(compact(body, options));

  return {
    id,
    equal,
    wireEqual,
    compact: expected === output,
    delta: length(output ?? body) - length(expected ?? body),
  };
});

writeFileSync(
  `dist/${replay ? "replay" : "fragments"}${initial === 7 ? "" : `-${initial}`}.json`,
  JSON.stringify(results, null, 2)
);

process.stdout.write(
  `${JSON.stringify({
    seed: initial,
    documents: results.length,
    distinct: seen.size,
    different: results.filter((x) => !x.equal).length,
    differentJson: results.filter((x) => !x.wireEqual).length,
    compact: results.length,
    differentCompact: results.filter((x) => x.compact === false).length,
    shorter: results.filter((x) => x.delta < 0).length,
    longer: results.filter((x) => x.delta > 0).length,
  })}\n`
);

if (results.some((item) => !item.equal || !item.wireEqual || !item.compact)) {
  process.exitCode = 1;
}
