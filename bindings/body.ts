import { callJson } from "./bridge.ts";
import type {
  MailBodyDocument,
  MailBodyInput,
  MailBodyOptions,
} from "./types.ts";

export type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
  MailBodyInput,
  MailBodyOptions,
  MailParseContext,
  RenderElementContext,
  RenderMailOptions,
} from "./types.ts";

export { parseHtmlMailBody } from "./body/html.ts";

export { parseMarkdownMailBody } from "./body/markdown.ts";

export { quoteMailBody, renderMailBody } from "./body/render.ts";

export { parseTextMailBody } from "./body/text.ts";

/** Parse a body; content nested deeper than the renderer allows continues at that level. */
export const parseMailBody = (
  input: MailBodyInput,
  context?: MailBodyOptions
) => {
  const output = callJson<MailBodyDocument | null>(
    14,
    JSON.stringify(input),
    context
  );

  if (output === null) {
    throw new TypeError("Unsupported mail body input format");
  }

  return output;
};
