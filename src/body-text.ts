import type {
  BodyElement,
  BodyNode,
  MailBodyDocument,
} from "./body-document.ts";
import { parseEmailBody } from "./index.ts";
import { mentionsInText } from "./mentions.ts";

const newline = /\r\n|\r|\n/u;

// Deeper prefixes stay visible as text instead of creating an unbounded tree.
const prefix = /^ {0,3}(?:> ?){1,64}/u;
const brackets = /<mailto:[^<>\s]+>/iuy;

const inlineText = (value: string) => {
  const children: BodyNode[] = [];
  let from = 0;

  for (const mention of mentionsInText(value)) {
    brackets.lastIndex = mention.end;
    const suffix = brackets.exec(value);

    if (!suffix || mention.target.kind !== "mailbox") {
      continue;
    }

    if (mention.start > from) {
      children.push({ type: "text", value: value.slice(from, mention.start) });
    }

    children.push({
      attributes: { href: suffix[0].slice(1, -1), mention: mention.target },
      children: [{ type: "text", value: mention.label }],
      tag: "a",
      type: "element",
    });
    from = brackets.lastIndex;
  }

  if (from < value.length) {
    children.push({ type: "text", value: value.slice(from) });
  }

  return children;
};

const sectionNodes = (value: string, history: boolean) => {
  const children: BodyNode[] = [];
  const levels = [children];
  let paragraph: BodyElement | undefined;

  for (const line of value.split(newline)) {
    const marker = prefix.exec(line)?.[0] ?? "";
    const depth = Math.max(history ? 1 : 0, marker.split(">").length - 1);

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

    for (const node of inlineText(content)) {
      paragraph.children.push(node);
    }
  }

  return children;
};

export const parseBodyText = (value: string): MailBodyDocument => {
  const children: BodyNode[] = [];

  for (const section of parseEmailBody(value).children) {
    const nodes = sectionNodes(section.value, section.type === "quote");

    if (section.type === "signature") {
      children.push({ children: nodes, tag: "signature", type: "element" });
    } else {
      for (const node of nodes) {
        children.push(node);
      }
    }
  }

  return { children, type: "document" };
};
