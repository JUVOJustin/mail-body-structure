import { callJson } from "../bridge.ts";
import type { MailBodyDocument, MailBodyOptions } from "../types.ts";

export type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
  MailBodyOptions,
  MailParseContext,
  RenderElementContext,
  RenderMailOptions,
} from "../types.ts";

export { quoteMailBody, renderMailBody } from "./render.ts";

/** Parse a Markdown body; content nested deeper than the renderer allows continues at that level. */
export const parseMarkdownMailBody = (
  value: string,
  context?: MailBodyOptions
) => callJson<MailBodyDocument>(5, value, context);
