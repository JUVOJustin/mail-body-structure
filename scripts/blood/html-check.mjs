import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as library from "../../dist/html.js";
import { transport, wasm } from "./bridge.mjs";
import { load } from "./native.mjs";

const reference = { ...library };

const invoke = process.env.BLOOD_HTML_WASM
  ? wasm(new WebAssembly.Module(readFileSync(process.env.BLOOD_HTML_WASM)))
  : load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");

const parse = transport(invoke, 2);
const run = transport(invoke, 15);

const check = (actual, expected) => {
  const value = JSON.parse(actual);

  assert.deepStrictEqual(value, expected);

  return value;
};

const scalar = (helper) => (source) =>
  check(run(source, { helper }), reference[helper](source));

export const htmlToText = scalar("htmlToText");
export const htmlMailText = scalar("htmlMailText");
export const htmlMailBody = scalar("htmlMailBody");
export const isTrailingSignature = scalar("isTrailingSignature");

export const parseHtmlEmailBody = (source, options) => {
  const result = check(
    parse(source, options),
    reference.parseHtmlEmailBody(source, options)
  );

  if (result.document.mentions) {
    result.document.mentions = result.mentions;
  }

  return result;
};

export const plainMailText = (source, html) =>
  check(
    run(source, { helper: "plainMailText", html }),
    reference.plainMailText(source, html)
  );

export const htmlMailStructure = (source, options) =>
  check(
    run(source, { helper: "htmlMailStructure", ...options }),
    reference.htmlMailStructure(source, options)
  );

export const isSignatureElement = (attribute) =>
  check(
    run(attribute("class") ?? "", {
      helper: "isSignatureElement",
      id: attribute("id"),
      smart: attribute("data-smartmail"),
    }),
    reference.isSignatureElement(attribute)
  );
