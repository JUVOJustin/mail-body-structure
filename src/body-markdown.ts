import { Marked } from "marked";

import { parseBodyHtml } from "./body-html.ts";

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

export const parseBodyMarkdown = (value: string) => {
  // Lex once so reference definitions remain available across the signature and the quoted reply.
  const tokens = markdown.lexer(value);
  const start = tokens.findIndex((token) => token.type === delimiter);

  if (start === -1) {
    return parseBodyHtml(markdown.parser(tokens));
  }

  const nextQuote = tokens.findIndex(
    (token, index) => index > start && token.type === "blockquote"
  );

  const end = nextQuote === -1 ? tokens.length : nextQuote;
  const before = markdown.parser(tokens.slice(0, start));
  const signature = markdown.parser(tokens.slice(start, end));
  const history = markdown.parser(tokens.slice(end));

  return parseBodyHtml(
    `${before}<div class="moz-signature">${signature}</div>${history}`
  );
};
