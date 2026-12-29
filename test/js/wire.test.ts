import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { callRaw } from "../../dist/bridge.js";
import {
  parseEmailBody,
  parseHtmlEmailBody,
  parseMailBody,
} from "../../dist/index.js";

const formats = ["text", "html", "markdown", "mail-markdown"] as const;
const fixtures = new URL("../fixtures/", import.meta.url);

const bodies = new Set<string>();

for (const name of readdirSync(fixtures)) {
  JSON.parse(readFileSync(new URL(name, fixtures), "utf-8"), (_, value) => {
    if (/[\n<]/u.test(value)) {
      bodies.add(String(value));
    }

    return value;
  });
}

const edges = [
  "",
  "\uFEFFFirst line\n\nSecond line",
  "\uFEFF\uFEFF<p>One</p><p>Two</p>",
  "😀 Hello\n\n> quoted 😀\n\nBest\nMax",
  "nul \0 byte\n\ntext",
  "\uD800 lone\n\n> quote\n\nafter \uDC00",
  "é".repeat(200),
];

const everyTag = `<h1>1</h1><h2>2</h2><h3>3</h3><h4>4</h4><h5>5</h5><h6>6</h6>
<p>a<br><strong>b</strong><em>i</em><s>s</s><u>u</u><sub>l</sub><sup>h</sup><code>c</code></p><hr>
<ul><li>x</li></ul><ol start="3"><li>y</li></ol><pre>p</pre><blockquote>q</blockquote>
<a href="https://example.com/?a=1&amp;b=2">l</a><img src="https://example.com/a.png" alt="i">
<table><caption>c</caption><thead><tr><th align="center">h</th></tr></thead><tbody><tr>
<td align="right">d</td></tr></tbody><tfoot><tr><td align="left">f</td></tr></tfoot></table>`;

describe("compact transport", () => {
  test("a decoded body equals the JSON tree for every format", () => {
    assert.ok(bodies.size > 500);

    for (const body of [...edges, everyTag, ...bodies]) {
      for (const format of formats) {
        assert.deepEqual(
          parseMailBody(body, { format }),
          JSON.parse(callRaw(14, body, JSON.stringify({ format }))),
          `${format}: ${body.slice(0, 80)}`
        );
      }
    }

    const tree = JSON.stringify(parseMailBody(everyTag, { format: "html" }));
    const tags = new Set(tree.match(/"tag":"\w+"/gu));
    assert.ok(tags.size > 25);
  });

  test("section values equal the source between their offsets", () => {
    for (const body of [...edges, ...bodies]) {
      assert.equal(
        JSON.stringify(parseEmailBody(body)),
        JSON.stringify(JSON.parse(callRaw(1, body, "{}")))
      );

      assert.equal(
        JSON.stringify(parseHtmlEmailBody(body)),
        JSON.stringify(JSON.parse(callRaw(2, body, "{}")))
      );
    }
  });
});
