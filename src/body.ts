import { parseHtmlMailBody } from "./body/html.ts";
import { parseMarkdownMailBody } from "./body/markdown.ts";
import { parseTextMailBody } from "./body/text.ts";
import type { MailBodyOptions } from "./body/text.ts";

export type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";

export type { MailParseContext } from "./thread.ts";

export { quoteMailBody } from "./body-quote.ts";

export type { RenderElementContext, RenderMailOptions } from "./body-render.ts";

export { renderMailBody } from "./body-render.ts";

export { parseHtmlMailBody } from "./body/html.ts";

export { parseMarkdownMailBody } from "./body/markdown.ts";

export { parseTextMailBody } from "./body/text.ts";

export type { MailBodyOptions } from "./body/text.ts";

export interface MailBodyInput {
  format: "text" | "html" | "markdown";
  value: string;
}

/** Parse a body; content nested deeper than the renderer allows continues at that level. */
export const parseMailBody = (
  input: MailBodyInput,
  context?: MailBodyOptions
) => {
  switch (input.format) {
    case "text": {
      return parseTextMailBody(input.value, context);
    }

    case "html": {
      return parseHtmlMailBody(input.value, context);
    }

    case "markdown": {
      return parseMarkdownMailBody(input.value, context);
    }

    default: {
      throw new TypeError("Unsupported mail body input format");
    }
  }
};
