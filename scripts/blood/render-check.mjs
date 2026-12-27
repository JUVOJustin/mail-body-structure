import assert from "node:assert/strict";

import * as reference from "../../dist/body.js";
import * as blood from "./render-bindings.mjs";

export * from "../../dist/body.js";

export const quoteMailBody = (document, options) => {
  const value = blood.quoteMailBody(document, options);
  assert.deepStrictEqual(value, reference.quoteMailBody(document, options));

  return value;
};

export const renderMailBody = (document, options) => {
  const value = blood.renderMailBody(document, options);

  if (!options?.renderElement) {
    assert.equal(value, reference.renderMailBody(document, options));
  }

  return value;
};
