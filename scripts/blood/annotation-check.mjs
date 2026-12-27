import assert from "node:assert/strict";

import {
  annotateMailBody as referenceAnnotation,
  stripMailAnnotations as referenceStrip,
} from "../../dist/index.js";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

export * from "../../dist/index.js";

const run = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");
const write = transport(run, 7);
const read = transport(run, 8);

export const annotateMailBody = (source, sections, options) => {
  const value = JSON.parse(write(source, { ...options, sections }));

  if (value?.error) {
    throw new RangeError(value.error);
  }

  assert.equal(value, referenceAnnotation(source, sections, options));

  return value;
};

export const stripMailAnnotations = (source) => {
  const value = JSON.parse(read(source));

  assert.equal(value, referenceStrip(source));

  return value;
};
