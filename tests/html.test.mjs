import assert from "node:assert/strict";

import { test } from "vitest";

import { parseHtmlEmailBody, plainMailText } from "../src/html.ts";

test("HTML sections address the normalized body text", () => {
  const html = [
    "<p>The archive has three blue jars.</p>",
    "<p>On Sunday, Wren wrote:</p>",
    "<blockquote><p>How many jars remain?</p></blockquote>",
    '<div class="moz-signature">-- <br>Clay workshop</div>',
  ].join("");

  const { text, document } = parseHtmlEmailBody(html);
  assert.deepEqual(
    document.children.map(({ type }) => type),
    ["message", "quote", "signature"]
  );
  assert.equal(
    document.children[0].value.trim(),
    "The archive has three blue jars."
  );
  assert.match(document.children[1].value, /> How many jars remain\?/u);
  assert.match(document.children[2].value, /Clay workshop/u);
  assert.equal(document.children.map(({ value }) => value).join(""), text);

  for (const { start, end, value } of document.children) {
    assert.equal(text.slice(start, end), value);
  }
});

test("a marked container followed by more authored prose cannot end the plain alternative", () => {
  const html =
    '<p>Draft stamp:</p><span class="gmail_signature">Mica lab</span><p>Only use it on the amber vial.</p>';

  const plain = "Draft stamp:\nMica lab\nOnly use it on the amber vial.";
  assert.equal(plainMailText(plain, html), plain);
});

test("entity decoding and quoted attribute syntax preserve visible Unicode text", () => {
  const html =
    '<p title="angle > horizon">Angle &gt; 30&deg; &amp; rising.</p>';

  const { text, document } = parseHtmlEmailBody(html);
  assert.equal(text, "Angle > 30° & rising.");
  assert.deepEqual(document.children, [
    { end: text.length, start: 0, type: "message", value: text },
  ]);
});
