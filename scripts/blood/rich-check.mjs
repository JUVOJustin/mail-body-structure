import assert from "node:assert/strict";

import * as reference from "../../dist/body.js";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

export { renderMailBody, quoteMailBody } from "./render-check.mjs";

const invoke = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");

const comparison = (kind, parse) => {
  const request = transport(invoke, kind);

  return (source, options) => {
    const actual = JSON.parse(request(source, options));
    assert.deepStrictEqual(actual, parse(source, options));

    return actual;
  };
};

export const parseMarkdownMailBody = comparison(
  5,
  reference.parseMarkdownMailBody
);

export const parseTextMailBody = comparison(9, reference.parseTextMailBody);
export const parseHtmlMailBody = comparison(10, reference.parseHtmlMailBody);

export const parseBodyHtml = parseHtmlMailBody;
export const parseBodyMarkdown = parseMarkdownMailBody;

const generic = transport(invoke, 14);

export const parseMailBody = (input, options) => {
  const actual = JSON.parse(generic(JSON.stringify(input), options));

  if (actual === null) {
    throw new TypeError("Unsupported mail body input format");
  }

  assert.deepStrictEqual(actual, reference.parseMailBody(input, options));

  return actual;
};
