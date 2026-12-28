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

/** Parse an HTML body; content nested deeper than the renderer allows continues at that level. */
export const parseHtmlMailBody = (value: string, context?: MailBodyOptions) =>
  callJson<MailBodyDocument>(10, value, context);
