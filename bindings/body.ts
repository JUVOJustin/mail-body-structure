import { decodeBodyWire } from "./body/wire.ts";
import { callBinary, OP_PARSE_BODY_BIN } from "./bridge.ts";
import type { MailBodyOptions } from "./types.ts";

export { quoteMailBody, renderMailBody } from "./body/render.ts";

/** Parse a body of the given format; content nested deeper than the renderer allows continues at that level. */
export const parseMailBody = (value: string, options: MailBodyOptions) => {
  const output = callBinary(OP_PARSE_BODY_BIN, value, decodeBodyWire, options);

  if (output.kind !== "doc") {
    throw new TypeError("Unsupported mail body input format");
  }

  return output.value;
};
