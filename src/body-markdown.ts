import { Marked } from "marked";
import type { Token } from "marked";

import type { MailBodyDocument } from "./body-document.ts";
import {
  asciiWhitespace,
  detectRichSignature,
  parseBodyHtml,
} from "./body-html.ts";
import type { MailParseContext } from "./thread.ts";

const delimiter = "mailSignatureDelimiter";

const markdown = new Marked({
  extensions: [
    {
      level: "block",
      name: delimiter,
      renderer: () => "-- <br>",
      // Recognize a delimiter at a block boundary. Code and setext headings retain Markdown semantics.
      tokenizer(source) {
        if (source.startsWith("-- \n")) {
          return { raw: "-- \n", type: delimiter };
        }
      },
    },
  ],
  gfm: true,
  renderer: {
    checkbox: ({ checked }) => (checked ? "[x] " : "[ ] "),
    html: ({ text }) =>
      text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;"),
    tablecell({ header, align, tokens }) {
      const tag = header ? "th" : "td";
      const scope = header ? ' scope="col"' : "";
      const alignment = align ? ` align="${align}"` : "";

      return `<${tag}${scope}${alignment}>${this.parser.parseInline(tokens)}</${tag}>`;
    },
  },
});

// Marked has already identified these paragraphs as ordinary prose. Preserve the HTML
// importer's inter-block whitespace and defer character references and mail delimiters to it.
const proseDocument = (tokens: Token[]): MailBodyDocument | undefined => {
  const document: MailBodyDocument = { children: [], type: "document" };

  for (const token of tokens) {
    if (token.type === "space") {
      continue;
    }

    if (token.type !== "paragraph" || token.tokens?.length !== 1) {
      return;
    }

    const [inline] = token.tokens;

    if (inline.type !== "text" || inline.escaped || inline.tokens) {
      return;
    }

    const text: string = inline.text;

    if (text.includes("&") || text.includes("\0") || text.startsWith("--")) {
      return;
    }

    document.children.push(
      {
        children: [
          { type: "text", value: text.replaceAll(asciiWhitespace, " ") },
        ],
        tag: "p",
        type: "element",
      },
      { type: "text", value: " " }
    );
  }

  return document;
};

export const parseBodyMarkdown = (
  value: string,
  context?: MailParseContext
) => {
  // Lex once so reference definitions remain available across the signature and the quoted reply.
  const tokens = markdown.lexer(value);
  const start = tokens.findIndex((token) => token.type === delimiter);

  if (start === -1) {
    const prose = proseDocument(tokens);

    return prose
      ? detectRichSignature(prose, value, context)
      : parseBodyHtml(markdown.parser(tokens), context);
  }

  const nextQuote = tokens.findIndex(
    (token, index) => index > start && token.type === "blockquote"
  );

  const end = nextQuote === -1 ? tokens.length : nextQuote;
  const before = markdown.parser(tokens.slice(0, start));
  const signature = markdown.parser(tokens.slice(start, end));
  const history = markdown.parser(tokens.slice(end));

  return parseBodyHtml(
    `${before}<div class="moz-signature">${signature}</div>${history}`,
    context
  );
};
