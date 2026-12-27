import { expect, test } from "vitest";

import { cases } from "../../test/clients.fixture.ts";
import {
  htmlMailBody,
  htmlMailStructure,
  htmlMailText,
  htmlToText,
  isSignatureElement,
  isTrailingSignature,
  plainMailText,
} from "./html-check.mjs";

test("client projections and stored HTML helpers", () => {
  for (const { html, plain, subject } of cases) {
    htmlToText(html);
    htmlMailBody(html);
    htmlMailText(html);
    htmlMailStructure(html, { subject });
    plainMailText(plain?.text ?? "", html);
  }
});

test("marked client containers ending at quoted history are signatures", () => {
  const attributes = { class: "moz-signature" };
  expect(isSignatureElement((name) => attributes[name])).toBe(true);
  expect(isTrailingSignature("\n> Earlier text")).toBe(true);
});

test("client metadata and attribution can delimit the same signature", () => {
  const attributes = { "data-smartmail": "gmail_signature" };
  expect(isSignatureElement((name) => attributes[name])).toBe(true);
  expect(isTrailingSignature("On Monday, Robin wrote:\n> Earlier")).toBe(true);
});

test("authored instructions after an unrelated class prevent a signature", () => {
  const attributes = { class: "signature-example" };
  expect(isSignatureElement((name) => attributes[name])).toBe(false);
  expect(isTrailingSignature("Please keep this example.")).toBe(false);
});
