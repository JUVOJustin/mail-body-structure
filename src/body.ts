import type { MailBodyDocument } from "./body-document.ts";
import { parseBodyHtml } from "./body-html.ts";
import { parseBodyMarkdown } from "./body-markdown.ts";
import { parseBodyText } from "./body-text.ts";

export type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";

export { quoteMailBody } from "./body-quote.ts";

export type { RenderMailOptions } from "./body-render.ts";

export { renderMailBody } from "./body-render.ts";

export interface MailBodyInput {
  format: "text" | "html" | "markdown";
  value: string;
  /** Original sender mailbox, when known, for matching an unmarked contact card. */
  senderAddress?: string;
}

export const parseMailBody = (input: MailBodyInput): MailBodyDocument => {
  switch (input.format) {
    case "text": {
      return parseBodyText(input.value, input.senderAddress);
    }

    case "html": {
      return parseBodyHtml(input.value, input.senderAddress);
    }

    case "markdown": {
      return parseBodyMarkdown(input.value, input.senderAddress);
    }

    default: {
      throw new TypeError("Unsupported mail body input format");
    }
  }
};
