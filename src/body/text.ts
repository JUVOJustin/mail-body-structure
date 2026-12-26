import { clampBodyDepth } from "../body-document.ts";
import type { MailBodyDocument } from "../body-document.ts";
import { parseBodyText } from "../body-text.ts";
import type { MailParseContext } from "../thread.ts";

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

export type MailBodyOptions = MailParseContext & {
  suspiciousLinks?: "mark" | "remove";
};

/** Parse a plain-text body; content nested deeper than the renderer allows continues at that level. */
export const parseTextMailBody = (value: string, context?: MailBodyOptions) =>
  clampBodyDepth(
    parseBodyText(value, context),
    context?.suspiciousLinks === "remove"
  ) satisfies MailBodyDocument;
