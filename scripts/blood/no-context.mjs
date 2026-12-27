import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { afterAll, expect, test } from "vitest";

import { parseMailBody } from "../../dist/body.js";
import { compactMailText, parseEmailBody } from "../../dist/index.js";
import { allBodies, testBodies } from "../../test/bodies.test-utils.ts";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const excluded = new Set(testBodies());
const bodies = allBodies().filter((body) => !excluded.has(body));

const invoke = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");
const sections = transport(invoke, 1);
const compact = transport(invoke, 4);
const rich = transport(invoke, 14);

const matches = (body, options) => {
  const expected = parseEmailBody(body, options);
  const actual = JSON.parse(sections(body, options));

  let offset = 0;

  const tiles = actual.children.every(({ start, end, value }) => {
    if (start !== offset || end < start || value !== body.slice(start, end)) {
      return false;
    }

    offset = end;

    return true;
  });

  return {
    equal: isDeepStrictEqual(actual, expected),
    compact:
      JSON.parse(compact(body, options)) ===
      (compactMailText(body, expected.children) ?? null),
    intact: tiles && offset === body.length,
  };
};

const compare = (id, value) => {
  const nested = matches(value, {});
  const flat = matches(value, { history: { nested: false } });
  const input = { format: "text", value };
  const expected = parseMailBody(input, {});
  const actual = JSON.parse(rich(JSON.stringify(input), {}));

  return {
    id,
    nested: nested.equal,
    flat: flat.equal,
    compact: nested.compact,
    flatCompact: flat.compact,
    intact: nested.intact && flat.intact,
    rich: isDeepStrictEqual(actual, expected),
  };
};

const results = [];
const batch = 100;

for (let start = 0; start < bodies.length; start += batch) {
  const end = Math.min(start + batch, bodies.length);

  test(`isolated fixture bodies ${start} to ${end - 1}`, () => {
    const failures = [];

    for (let id = start; id < end; id += 1) {
      let result;

      try {
        result = compare(id, bodies[id]);
      } catch {
        result = { id, parsed: false };
      }

      results.push(result);

      if (Object.values(result).includes(false)) {
        failures.push(id);
      }
    }

    expect(failures).toEqual([]);
  });
}

afterAll(() => {
  writeFileSync(
    "scripts/blood/dist/no-context.json",
    JSON.stringify(results, null, 2)
  );
  expect(results.length).toBe(bodies.length);
});
