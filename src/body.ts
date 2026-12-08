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

export const parseMailBody = (
  input: MailBodyInput,
  context?: MailParseContext
): MailBodyDocument => {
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
