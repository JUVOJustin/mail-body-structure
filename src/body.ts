import { clampBodyDepth } from "./body-document.ts";
import type { MailBodyDocument } from "./body-document.ts";
import { parseBodyHtml } from "./body-html.ts";
import { parseBodyMarkdown } from "./body-markdown.ts";
import { parseBodyText } from "./body-text.ts";
import type { MailParseContext } from "./thread.ts";

export type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";

export type { MailParseContext } from "./thread.ts";

export { quoteMailBody } from "./body-quote.ts";

export type { RenderMailOptions } from "./body-render.ts";

export { renderMailBody } from "./body-render.ts";

export interface MailBodyInput {
  format: "text" | "html" | "markdown";
  value: string;
}

const parseFormat = (input: MailBodyInput, context?: MailParseContext) => {
  switch (input.format) {
    case "text": {
      return parseBodyText(input.value, context);
    }

    case "html": {
      return parseBodyHtml(input.value, context);
    }

    case "markdown": {
      return parseBodyMarkdown(input.value, context);
    }

    default: {
      throw new TypeError("Unsupported mail body input format");
    }
  }
};

/** Parse a body; content nested deeper than the renderer allows continues at that level. */
export const parseMailBody = (
  input: MailBodyInput,
  context?: MailParseContext & { suspiciousLinks?: "mark" | "remove" }
) =>
  clampBodyDepth(
    parseFormat(input, context),
    context?.suspiciousLinks === "remove"
  ) satisfies MailBodyDocument;
