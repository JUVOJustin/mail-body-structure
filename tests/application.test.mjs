import { expect, test } from "vitest";

import { htmlMailText, plainMailText } from "../src/html.ts";
import { parseEmailBody } from "../src/index.ts";

test("a multipart reply preview uses the plain wording and omits the HTML-marked signature and old question", () => {
  for (const [marker, newline] of [
    ['class="moz-signature"', "\r\n"],
    ['id="AppleMailS&#105;gnature"', "\n"],
  ]) {
    const html = `<p>Ready to collect.</p><div ${marker}>Orchard desk<br>West shed</div><p>On Friday, Rowan wrote:</p><blockquote>Which basket?</blockquote>`;

    const lines = [
      "The green basket is ready.",
      "Orchard desk",
      "West shed",
      "On Friday, Rowan wrote:",
      "> Which basket?",
    ];

    const text = plainMailText(lines.join(newline), html);
    expect(text).toBe([lines[0], "-- ", ...lines.slice(1)].join(newline));
    const { children } = parseEmailBody(text);
    expect(children.map(({ type }) => type)).toEqual([
      "message",
      "signature",
      "quote",
    ]);
    expect(children[0].value.trim()).toBe(lines[0]);
    expect(
      children.map(({ start, end }) => text.slice(start, end)).join("")
    ).toBe(text);
  }
});

test("an HTML-only reply keeps a fresh answer following quoted history", () => {
  const text = htmlMailText(
    "<p>On Friday, Rowan wrote:</p><blockquote>Red or green?</blockquote><p>Green, please.</p>"
  );

  const { children } = parseEmailBody(text);
  expect(children.map(({ type, value }) => [type, value.trim()])).toEqual([
    ["quote", "On Friday, Rowan wrote:\n\n> Red or green?"],
    ["message", "Green, please."],
  ]);
});
