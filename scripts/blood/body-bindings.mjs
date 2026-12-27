import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

export { quoteMailBody, renderMailBody } from "./render-bindings.mjs";

const invoke = load(process.env.BLOOD_TARGET === "native" ? "native" : "stand");

const binding = (kind) => {
  const call = transport(invoke, kind);

  return (source, options) => JSON.parse(call(source, options));
};

export const parseMarkdownMailBody = binding(5);
export const parseTextMailBody = binding(9);
export const parseHtmlMailBody = binding(10);
const generic = binding(14);

export const parseMailBody = (input, options) => {
  const output = generic(JSON.stringify(input), options);

  if (output === null) {
    throw new TypeError("Unsupported mail body input format");
  }

  return output;
};
