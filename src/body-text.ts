import type {
  BodyElement,
  BodyNode,
  MailBodyDocument,
} from "./body-document.ts";
import { sourceLines } from "./conventions.ts";
import { parseEmailBody } from "./index.ts";
import type { MailMention } from "./mentions.ts";
import type { MailParseContext } from "./thread.ts";

// Deeper prefixes stay visible as text instead of creating an unbounded tree.
const prefix = /^ {0,3}(?:> ?){1,64}/u;
const brackets = /<mailto:[^<>\s]+>/iuy;

// Sections and mentions share UTF-16 offsets in the original decoded body.
const textWriter = (source: string, mentions: MailMention[] = []) => {
  let index = 0;

  return (children: BodyNode[], value: string, offset: number) => {
    let from = 0;
    let mention = mentions[index];

    while (mention && mention.start < offset + value.length) {
      index += 1;
      brackets.lastIndex = mention.end;
      const suffix = brackets.exec(source);

      if (suffix && mention.target.kind === "mailbox") {
        const start = mention.start - offset;

        if (start > from) {
          children.push({ type: "text", value: value.slice(from, start) });
        }

        children.push({
          attributes: { href: suffix[0].slice(1, -1), mention: mention.target },
          children: [{ type: "text", value: mention.label }],
          tag: "a",
          type: "element",
        });
        from = brackets.lastIndex - offset;
      }

      mention = mentions[index];
    }

    if (from < value.length) {
      children.push({ type: "text", value: from ? value.slice(from) : value });
    }
  };
};

const sectionNodes = (
  value: string,
  history: boolean,
  start: number,
  appendText: ReturnType<typeof textWriter>
) => {
  const children: BodyNode[] = [];
  const levels = [children];
  let paragraph: BodyElement | undefined;

  const { lines, offsets } = sourceLines(value);

  for (const [index, line] of lines.entries()) {
    const marker = prefix.exec(line)?.[0] ?? "";

    const depth = Math.max(
      history ? 1 : 0,
      marker ? marker.split(">").length - 1 : 0
    );

    if (levels.length !== depth + 1) {
      paragraph = undefined;
      levels.length = Math.min(levels.length, depth + 1);

      while (levels.length <= depth) {
        const nested: BodyNode[] = [];

        const quote: BodyElement = {
          children: nested,
          tag: "blockquote",
          type: "element",
        };

        if (history) {
          quote.attributes = { replyHistory: true };
        }

        levels.at(-1)?.push(quote);
        levels.push(nested);
      }
    }

    const content = line.slice(marker.length);

    if (!content.trim()) {
      paragraph = undefined;
      continue;
    }

    if (paragraph) {
      paragraph.children.push({ children: [], tag: "br", type: "element" });
    } else {
      paragraph = { children: [], tag: "p", type: "element" };
      levels[depth].push(paragraph);
    }

    appendText(
      paragraph.children,
      content,
      start + offsets[index] + marker.length
    );
  }

  return children;
};

export const parseBodyText = (
  value: string,
  context?: MailParseContext
): MailBodyDocument => {
  const children: BodyNode[] = [];

  // A rich body does not hold the quoted mails of its history yet.
  const document = parseEmailBody(value, {
    ...context,
    history: { nested: false },
  });

  const appendText = textWriter(value, document.mentions);

  for (const section of document.children) {
    const nodes = sectionNodes(
      section.value,
      section.type === "quote",
      section.start,
      appendText
    );

    if (section.type === "signature") {
      const signature: BodyElement = {
        children: nodes,
        tag: "signature",
        type: "element",
      };

      if (section.signatureEvidence) {
        signature.attributes = { signatureEvidence: section.signatureEvidence };
      }

      children.push(signature);
    } else {
      for (const node of nodes) {
        children.push(node);
      }
    }
  }

  return { children, type: "document" };
};
