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

// Marked opens one container per list or quote marker at the start of a line and reads the
// rest of the line again inside it, so a row such as " - - - …" costs the cube of its markers.
// Markers beyond this depth are escaped and read as text; no real mail nests deeper.
const maxNesting = 32;

const fence = /^ {0,3}(?:`{3,}|~{3,})/u;
const breakRow = /^[ \t]*(?<mark>[-*_])(?:[ \t]*\k<mark>){2,}[ \t]*$/u;
const marker = /(?:[-*+]|\d{1,9}[.)])(?=[ \t]|$)|>/uy;

const skipBlanks = (line: string, from: number) => {
  let at = from;

  while (line[at] === " " || line[at] === "\t") {
    at += 1;
  }

  return at;
};

// The offset of the first marker beyond `maxNesting` on a line, unless the markers end earlier
// or a thematic break ends them, as in "> * * *".
const excessMarker = (line: string) => {
  let at = 0;

  for (let depth = 0; depth <= maxNesting; depth += 1) {
    if (breakRow.test(line.slice(at))) {
      return;
    }

    marker.lastIndex = skipBlanks(line, at);

    const found = marker.exec(line);

    if (!found) {
      return;
    }

    // An ordered marker is escaped at its delimiter, since a backslash before a digit is text.
    if (depth === maxNesting) {
      const [mark] = found;

      return marker.lastIndex - (/^\d/u.test(mark) ? 1 : mark.length);
    }

    at = marker.lastIndex;
  }
};

const boundNesting = (value: string) => {
  let fenced = false;

  return value
    .split("\n")
    .map((line) => {
      if (fence.test(line)) {
        fenced = !fenced;
      }

      const at = fenced ? undefined : excessMarker(line);

      return at === undefined
        ? line
        : `${line.slice(0, at)}\\${line.slice(at)}`;
    })
    .join("\n");
};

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
  const tokens = markdown.lexer(boundNesting(value));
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
