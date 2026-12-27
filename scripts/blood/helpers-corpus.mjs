import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { describe, expect, test } from "vitest";

import { htmlMailStructure, htmlMailText } from "../../dist/html.js";
import * as library from "../../dist/index.js";
import { cases as clients } from "../../test/clients.fixture.ts";
import {
  bodyOf,
  formatsOf,
  inFormat,
  storedOf,
} from "../../test/sections.test-utils.ts";
import * as experimental from "./helpers-check.mjs";
import { synthetic } from "./synthetic.mjs";

const reference = { ...library };
const blood = { ...experimental };

const rows = new Set();
const threads = new Set();
const checks = new Map();

const check = (api, id, ...args) => {
  const values = checks.get(api) ?? { checked: 0, differences: [] };
  const expected = reference[api](...args);
  const actual = blood[api](...args);

  values.checked += 1;

  if (!isDeepStrictEqual(actual, expected)) {
    values.differences.push(id);
  }

  checks.set(api, values);
};

describe("Blood helpers corpus", () => {
  synthetic((group, id, body, options, fields, item) => {
    const key = `${group}/${id}`;
    const { children } = reference.parseEmailBody(body, options);

    if (item && formatsOf(item).includes("stored")) {
      const html = item.input?.stored ?? inFormat("html", bodyOf(item));
      const source = htmlMailStructure(html, { subject: item.subject });
      check(
        "alignMailStructure",
        key,
        source.structure,
        source.text,
        storedOf(item).body
      );
    }

    check("authoredSections", key, body, children);
    check("compactMailText", key, body, children);

    if (options?.thread?.index?.messages) {
      const { messages } = options.thread.index;
      const threadId = JSON.stringify(messages);

      if (!threads.has(threadId)) {
        threads.add(threadId);
        check("createMailThreads", key, messages);
      }
    }

    for (const entry of fields ?? []) {
      if (!entry) {
        continue;
      }

      for (const row of entry[1].split(/\r\n|[\r\n]/u)) {
        if (rows.has(row)) {
          continue;
        }

        rows.add(row);

        for (const api of [
          "plainLine",
          "comparable",
          "isMobileClientLine",
          "isMeetingLink",
          "rowObjection",
        ]) {
          check(api, key, row);
        }
      }
    }
  });

  test("client HTML and plain text alternatives align", () => {
    for (const item of clients) {
      const source = htmlMailStructure(item.html, { subject: item.subject });
      check(
        "alignMailStructure",
        item.id,
        source.structure,
        source.text,
        htmlMailText(item.html)
      );
    }
  });

  test("helper comparison report", () => {
    writeFileSync(
      "scripts/blood/dist/helper-results.json",
      JSON.stringify(Object.fromEntries(checks), null, 2)
    );

    for (const [name, values] of checks) {
      expect(values.checked, name).toBeGreaterThan(0);

      expect(values.differences, name).toEqual([]);
    }
  });
});
