import { clampBodyDepth } from "../body-document.ts";
import type { MailBodyDocument } from "../body-document.ts";
import { parseBodyHtml } from "../body-html.ts";
import type { MailBodyOptions } from "./text.ts";

export type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "../body-document.ts";

export type { MailParseContext } from "../thread.ts";

export { quoteMailBody } from "../body-quote.ts";

export type {
  RenderElementContext,
  RenderMailOptions,
} from "../body-render.ts";

export { renderMailBody } from "../body-render.ts";

export type { MailBodyOptions } from "./text.ts";

/** Parse an HTML body; content nested deeper than the renderer allows continues at that level. */
export const parseHtmlMailBody = (value: string, context?: MailBodyOptions) =>
  clampBodyDepth(
    parseBodyHtml(value, context),
    context?.suspiciousLinks === "remove"
  ) satisfies MailBodyDocument;
