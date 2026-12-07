import { expect, test } from "vitest";

import { htmlMailText, plainMailText } from "../src/html.ts";
import { parseEmailBody } from "../src/index.ts";

test("a multipart reply preview uses the plain wording and omits the HTML-marked signature and old question", () => {
  const html =
    '<p>Ready to collect.</p><div class="moz-signature">Orchard desk<br>West shed</div><p>On Friday, Rowan wrote:</p><blockquote>Which basket?</blockquote>';

  const plain =
    "The green basket is ready.\r\nOrchard desk\r\nWest shed\r\nOn Friday, Rowan wrote:\r\n> Which basket?";

  const text = plainMailText(plain, html);
  const { children } = parseEmailBody(text);
  expect(children.map(({ type }) => type)).toEqual([
    "message",
    "signature",
    "quote",
  ]);
  expect(children[0].value.trim()).toBe("The green basket is ready.");
  expect(
    children.map(({ start, end }) => text.slice(start, end)).join("")
  ).toBe(text);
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
