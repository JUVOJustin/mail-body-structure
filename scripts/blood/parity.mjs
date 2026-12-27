import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { test, expect } from "vitest";

import {
  htmlMailText,
  htmlMailStructure,
  parseHtmlEmailBody,
} from "../../dist/html.js";
import {
  parseEmailBody,
  writeMailDirectives,
  readMailDirectives,
  compactMailText,
} from "../../dist/index.js";
import { cases as clients } from "../../test/clients.fixture.ts";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";
import { synthetic } from "./synthetic.mjs";

const invoke = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");

const suffix = process.env.BLOOD_TARGET === "compact" ? "compact" : "O3";

const optimized = ["native", "stand"].includes(process.env.BLOOD_TARGET)
  ? {}
  : {
      1: load(`text-${suffix}`),
      2: load(`html-${suffix}`),
      3: load(`stored-${suffix}`),
    };

const call =
  (id) =>
  (...args) =>
    JSON.parse(transport(optimized[id] ?? invoke, id)(...args));

const text = call(1);
const html = call(2);
const stored = call(3);
const compact = call(4);
const write = call(6);
const results = [];

const protectedRows = (rows, children) => {
  const values = children.flatMap(({ type, value }) =>
    value
      .split(/\r\n|[\r\n]/u)
      .filter((line) => line.trim())
      .map(() => type)
  );

  let index = 0;
  let hidden = 0;

  for (const row of rows) {
    if (row === "") {
      continue;
    }

    const [code, , note] = row;

    if (
      (note?.text ?? code) === "T" &&
      !note?.limit &&
      values[index] !== "message"
    ) {
      hidden += 1;
    }

    index += 1;
  }

  return hidden;
};

const compare = (group, id, body, options, rows = []) => {
  const expected = parseEmailBody(body, options);
  const actual = text(body, options);

  if (options?.thread) {
    const handle = (optimized[1] ?? invoke).prepare(options);

    try {
      const prepared = JSON.parse(handle.parse(body));
      expect(
        isDeepStrictEqual(prepared, expected),
        `${group}/${id} prepared`
      ).toBe(true);
    } finally {
      handle.dispose();
    }
  }

  const directives = writeMailDirectives(body, expected.children);
  const restored = stored(body, directives);
  const visible = compactMailText(body, expected.children) ?? null;
  const projected = compact(body, options);

  const intact =
    actual.children.every((s) => body.slice(s.start, s.end) === s.value) &&
    actual.children.map((s) => s.value).join("") === body;

  const equal = isDeepStrictEqual(expected, actual);
  results.push({
    group,
    id,
    equal,
    hidden: protectedRows(rows, actual.children),
    referenceHidden: protectedRows(rows, expected.children),
    compact: visible === projected,
    written: write(body, expected.children) === directives,
    stored: isDeepStrictEqual(restored, readMailDirectives(body, directives)),
    intact,
  });
};

synthetic(compare);

test("clients", () => {
  for (const { id, html: source, subject } of clients) {
    const expected = parseHtmlEmailBody(source, { subject });
    const actual = html(source, { subject });
    results.push({
      group: "html",
      id,
      equal: isDeepStrictEqual(expected, actual),
      intact:
        actual.document.children.map((s) => s.value).join("") === actual.text,
    });
  }
});

test("reopen HTML clients as saved plain text and as structured text", () => {
  const project = call(15);

  for (const { id, html: source, subject } of clients) {
    const saved = project(source, { helper: "htmlMailText" });

    const withRanges = project(source, {
      helper: "htmlMailStructure",
      subject,
    });

    expect(saved, id).toBe(htmlMailText(source));
    expect(withRanges, id).toStrictEqual(
      htmlMailStructure(source, { subject })
    );

    for (const [body, options] of [
      [saved, {}],
      [withRanges.text, { structure: withRanges.structure }],
    ]) {
      const expected = parseEmailBody(body, options);
      const actual = text(body, options);

      expect(actual, id).toStrictEqual(expected);
      expect(compact(body, options), id).toBe(
        compactMailText(body, expected.children) ?? null
      );
      expect(actual.children.map((part) => part.value).join(""), id).toBe(body);

      for (const part of actual.children) {
        expect(body.slice(part.start, part.end), id).toBe(part.value);
      }
    }
  }
});

test("report", () => {
  writeFileSync(
    "scripts/blood/dist/parity.json",
    JSON.stringify(results, null, 2)
  );
  expect(
    results.filter(
      (x) => !x.intact || x.stored === false || x.written === false
    )
  ).toEqual([]);
  const mismatches = results.filter((x) => !x.equal || x.compact === false);

  expect(
    mismatches.length,
    "See scripts/blood/dist/parity.json for individual cases"
  ).toBe(0);
});
