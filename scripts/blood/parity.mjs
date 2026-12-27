import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { test, expect } from "vitest";

import { parseHtmlEmailBody } from "../../dist/html.js";
import {
  createMailThreads,
  parseEmailBody,
  writeMailDirectives,
  readMailDirectives,
  compactMailText,
} from "../../dist/index.js";
import { textChecksum } from "../../dist/structure.js";
import { cases as clients } from "../../test/clients.fixture.ts";
import { cases as nested } from "../../test/nested.fixture.ts";
import {
  bodyOf,
  formatsOf,
  optionsOf,
  storedHtmlMarkdown,
} from "../../test/sections.test-utils.ts";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const invoke = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");

const suffix = process.env.BLOOD_TARGET === "compact" ? "compact" : "Oz";

const optimized =
  process.env.BLOOD_TARGET === "native"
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

const suites = import.meta.glob(
  [
    "../../test/closings.fixture.ts",
    "../../test/cards.fixture.ts",
    "../../test/typed-text.fixture.ts",
    "../../test/quotes.fixture.ts",
    "../../test/threads.fixture.ts",
    "../../test/lexicon-*.fixture.ts",
  ],
  { eager: true }
);

for (const [file, { cases }] of Object.entries(suites)) {
  const [group] = file.split("/").at(-1).split(".");

  for (let i = 0; i < cases.length; i += 100) {
    test(`${group} ${i}`, () => {
      for (const item of cases.slice(i, i + 100)) {
        const opts = optionsOf(item);
        compare(
          group,
          item.id,
          bodyOf(item),
          opts,
          formatsOf(item).includes("text") ? item.rows : []
        );
      }
    });
  }
}

const structureOf = (body, ranges) => ({
  version: 1,
  checksum: textChecksum(body),
  ranges,
});

test("nested", () => {
  for (const item of nested) {
    const body =
      item.stored === undefined ? item.body : storedHtmlMarkdown(item.stored);

    const options = { ...item.options };

    if (item.structure) {
      options.structure = structureOf(body, item.structure);
    }

    if (item.thread) {
      const messages = item.thread.mails.map(({ structure, ...message }) => {
        const messageBody = message.body ?? body;

        return structure
          ? {
              ...message,
              body: messageBody,
              structure: structureOf(messageBody, structure),
            }
          : { ...message, body: messageBody };
      });

      options.thread = createMailThreads(messages).get(item.thread.at);
    }

    compare("nested", item.id, body, options);
  }
});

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
