import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { parseHtmlMailBody } from "../../dist/body.js";
import { cases } from "../../test/clients.fixture.ts";
import { transport, wasm } from "./bridge.mjs";
import { full } from "./full-reference.mjs";

const { unstable_dev: startWorker } = createRequire(import.meta.url)(
  "wrangler"
);

const name = process.argv[2] ?? "walker";

assert.ok(["ranges", "walker", "balanced", "full"].includes(name));

const binary = new WebAssembly.Module(
  readFileSync(`dist/${name}-compact.wasm`)
);

assert.deepEqual(WebAssembly.Module.imports(binary), [
  { module: "env", name: "mail_result", kind: "function" },
]);

const messages = [
  ...cases,
  { id: "svg-breakout", html: "<svg><path/><p>Keep.</p><p>Correct?</p>" },
  { id: "math-breakout", html: "<math><mi>A</mi><div>Now</div>Next" },
  {
    id: "embedded-drawing",
    html: "<svg><foreignObject><p>Drawing</p></foreignObject></svg><div hidden><svg><p>Hidden</p></div><p>Reply</p>",
  },
  {
    id: "foreign-text",
    html: "<svg><![CDATA[1 < 2 &amp;]]></svg><p>Keep.</p>",
  },
  {
    id: "foreign-client",
    html: "<div class='gmail_quote'><math><![CDATA[A &amp; B]]></math></div><div>Now</div>",
  },
  { id: "authored-escape", html: "<p>&lt;![CDATA[x]]&gt; &amp; y</p>" },
  {
    id: "two-images",
    html: "<table><tr><td>Keep?</td><td><img><img></td></tr></table>",
  },
  {
    id: "linked-images",
    html: "<TABLE><TR><TD><a><img></a> <a><img></a><TD>When?</TABLE>",
  },
  {
    id: "one-logo",
    html: "<table><tr><td>Reply</td><td> <a><span><img></span></a> </td></tr></table>",
  },
  { id: "pre-crlf", html: `<pre>\r\n${"a".repeat(65_533)}\r\n  b</pre>` },
  {
    id: "spaces-and-entities",
    html: `<div>${"a".repeat(65_535)}   &amp; 🌿</div>`,
  },
  {
    id: "real-boundary",
    html: `<div>${"a".repeat(65_536)}<s>Correction</s></div>`,
  },
];

const rich = transport(wasm(binary), 10);

for (const { id, html } of messages) {
  const expected = parseHtmlMailBody(html);
  assert.deepEqual(JSON.parse(rich(html)), expected, id);
}

const inputs = messages.flatMap(({ html, subject }) => [
  [
    html,
    { id: 2, module: "html", method: "parseHtmlEmailBody", args: { subject } },
  ],
  ...["html", "markdown", "text"].map((output) => [
    html,
    { id: 18, module: "convert", args: { input: "html", output, subject } },
  ]),
]);

const worker = await startWorker(
  `dist/full-${name === "full" ? "compact" : name}.mjs`,
  {
    local: true,
    ip: "127.0.0.1",
    port: 0,
    compatibilityDate: "2026-12-01",
    experimental: { disableExperimentalWarning: true },
  }
);

try {
  const response = await worker.fetch("/", {
    method: "POST",
    body: JSON.stringify({ cases: inputs }),
  });

  assert.equal(response.status, 200);
  const actual = await response.json();
  assert.equal(actual.length, inputs.length);

  const wire = JSON.stringify(inputs.map((args) => full(...args)));
  const expected = JSON.parse(wire);

  for (const [i, value] of actual.entries()) {
    assert.deepEqual(value, expected[i], messages[Math.floor(i / 4)].id);
  }

  process.stdout.write(
    `Matched ${inputs.length} Worker outputs and ${messages.length} Wasm documents.\n`
  );
} finally {
  await worker.stop();
}
