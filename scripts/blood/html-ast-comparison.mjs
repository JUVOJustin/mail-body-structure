import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { clampBodyDepth } from "../../dist/body-document.js";
import { renderMailBody, parseHtmlMailBody } from "../../dist/body.js";
import {
  htmlMailText,
  parseHtmlEmailBody,
  htmlMailStructure,
} from "../../dist/html.js";
import { cases } from "../../test/clients.fixture.ts";
import { useTree } from "./ast-adapter.mjs";
import { convert } from "./convert-reference.mjs";

const entry = pathToFileURL(process.argv[2]);
const binary = new URL("parser.wasm", entry);

const hooks = registerHooks({
  resolve(id, context, next) {
    if (id === "parse5" && context.parentURL?.endsWith("?probe")) {
      return {
        url: new URL("ast-adapter.mjs", import.meta.url).href,
        shortCircuit: true,
      };
    }

    return next(id, context);
  },
  load(url, context, next) {
    if (url !== binary.href) {
      return next(url, context);
    }

    return {
      format: "module",
      shortCircuit: true,
      source: `import { readFileSync } from "node:fs";
        export default new WebAssembly.Module(readFileSync(new URL(import.meta.url)));`,
    };
  },
});

const parser = await import(entry.href);

const mail = await import("../../dist/html.js?probe");
const rich = await import("../../dist/body-html.js?probe");

hooks.deregister();

const implicitTbody = process.argv.includes("--implicit-tbody");

const results = {
  implicitTbody,
  sha256: createHash("sha256").update(readFileSync(binary)).digest("hex"),
  trees: 0,
  differences: {
    text: [],
    structure: [],
    document: [],
    rich: [],
    markdown: [],
    html: [],
    plain: [],
  },
  exactText: 0,
  exactMarkdown: 0,
  whitespaceOnlyTextChanges: 0,
};

const flatten = (s) => s.replaceAll(/\s+/gu, " ").trim();

for (const { html, id, subject } of cases) {
  const tree = parser.parseAstSync(html, {
    url: "https://mail.example/",
    implicitTbody,
  });

  results.trees += 1;
  useTree(html, tree);
  const actual = clampBodyDepth(rich.parseBodyHtml(html), false);
  const expectedRich = parseHtmlMailBody(html);

  for (const [name, left, right] of [
    ["text", mail.htmlMailText(html), htmlMailText(html)],
    [
      "structure",
      mail.htmlMailStructure(html, { subject }),
      htmlMailStructure(html, { subject }),
    ],
    [
      "document",
      mail.parseHtmlEmailBody(html, { subject }),
      parseHtmlEmailBody(html, { subject }),
    ],
    ["rich", actual, expectedRich],
    ...["markdown", "html", "text"].map((format) => [
      format === "text" ? "plain" : format,
      renderMailBody(actual, { format }),
      renderMailBody(expectedRich, { format }),
    ]),
  ]) {
    if (!isDeepStrictEqual(left, right)) {
      results.differences[name].push(id);
    }
  }

  const text = parser.astToText(tree).content;
  const expected = htmlMailText(html);

  if (text === expected) {
    results.exactText += 1;
  } else if (flatten(text) === flatten(expected)) {
    results.whitespaceOnlyTextChanges += 1;
  }

  if (
    parser.astToMarkdown(tree) ===
    convert(html, { input: "html", output: "markdown" })
  ) {
    results.exactMarkdown += 1;
  }
}

process.stdout.write(`${JSON.stringify(results)}\n`);

if (implicitTbody) {
  for (const [field, ids] of Object.entries(results.differences)) {
    assert.deepEqual(ids, [], field);
  }
}
