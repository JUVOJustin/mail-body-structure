import { callJson } from "./bridge.ts";
import type { MailBodyDocument, MailBodyOptions } from "./types.ts";

export type {
  BodyAttributeValue,
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  ElementRenderer,
  MailBodyDocument,
  MailBodyFormat,
  MailBodyOptions,
  MailParseContext,
  QuoteOptions,
  RenderElementContext,
  RenderMailOptions,
} from "./types.ts";

export { quoteMailBody, renderMailBody } from "./body/render.ts";

/** Parse a body of the given format; content nested deeper than the renderer allows continues at that level. */
export const parseMailBody = (value: string, options: MailBodyOptions) => {
  const output = callJson<MailBodyDocument | null>(14, value, options);

  if (output === null) {
    throw new TypeError("Unsupported mail body input format");
  }

  return output;
};
