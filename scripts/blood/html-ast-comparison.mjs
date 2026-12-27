import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

import { htmlMailText } from "../../dist/html.js";
import { cases } from "../../test/clients.fixture.ts";
import { convert } from "./convert-reference.mjs";

const entry = pathToFileURL(process.argv[2]);
const binary = new URL("parser.wasm", entry);

const hooks = registerHooks({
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

hooks.deregister();

const results = {
  sha256: createHash("sha256").update(readFileSync(binary)).digest("hex"),
  trees: 0,
  exactText: 0,
  exactMarkdown: 0,
  whitespaceOnlyTextChanges: 0,
};

const flatten = (s) => s.replaceAll(/\s+/gu, " ").trim();

for (const { html } of cases) {
  const tree = parser.parseAstSync(html, { url: "https://mail.example/" });
  results.trees += 1;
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
