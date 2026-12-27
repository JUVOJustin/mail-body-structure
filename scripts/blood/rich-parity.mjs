import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../../dist/body.js";
import { cases as clients } from "../../test/clients.fixture.ts";
import {
  formatsOf,
  inFormat,
  optionsOf,
} from "../../test/sections.test-utils.ts";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";
import { synthetic } from "./synthetic.mjs";

const invoke = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");

const parsers = {
  markdown: transport(invoke, 5),
  text: transport(invoke, 9),
  html: transport(invoke, 10),
};

const results = [];

const converters = [
  ["full", transport(invoke, 18)],
  ["speed", transport(load("convert-Oz"), 18)],
  ["compact", transport(load("convert-compact"), 18)],
];

const compare = (format, group, id, value, options) => {
  const expected = parseMailBody({ format, value }, options);
  const actual = JSON.parse(parsers[format](value, options));

  const conversions = {};

  if (format !== "markdown") {
    for (const output of ["markdown", "html", "text"]) {
      const rendered = renderMailBody(expected, { format: output });

      for (const [target, convert] of converters) {
        const converted = JSON.parse(
          convert(value, { ...options, input: format, output })
        );

        conversions[`${target}-${output}`] = converted === rendered;
      }
    }
  }

  results.push({
    conversions,
    format,
    group,
    id,
    equal: isDeepStrictEqual(actual, expected),
  });
};

synthetic((group, id, source, options, _rows, item) => {
  compare("text", group, id, source, options);

  if (item && formatsOf(item).includes("markdown")) {
    const value = item.input?.markdown ?? inFormat("markdown", source);
    compare("markdown", group, id, value, optionsOf(item, "markdown"));
  }
});

test("rich HTML clients", () => {
  for (const { id, html, subject } of clients) {
    compare("html", "clients", id, html, { subject });
  }
});

test("report rich documents separately from section results", () => {
  writeFileSync(
    "scripts/blood/dist/rich-parity.json",
    JSON.stringify(results, null, 2)
  );

  expect(
    results.filter(
      (item) => !item.equal || Object.values(item.conversions).includes(false)
    )
  ).toEqual([]);
});
