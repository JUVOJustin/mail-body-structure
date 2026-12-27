import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const call = transport(
  load(process.env.BLOOD_TARGET === "native" ? "native" : "stand"),
  16
);

export const mentionFromLink = (label, href, attributes) =>
  JSON.parse(call(label, { ...attributes, href })) ?? undefined;

export const mentionsInText = (text) => JSON.parse(call(text));
