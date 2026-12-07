import { assertRenderableDocument } from "./body-document.ts";
import type { BodyNode, MailBodyDocument } from "./body-document.ts";

interface QuoteOptions {
  includeSignatures?: boolean;
  includeQuotes?: boolean;
}

/** Wrap selected body content for an outgoing reply, keeping the source document intact. */
export const quoteMailBody = (
  document: MailBodyDocument,
  { includeSignatures = false, includeQuotes = true }: QuoteOptions = {}
): MailBodyDocument => {
  assertRenderableDocument(document);

  const select = (nodes: BodyNode[]) => {
    const children: BodyNode[] = [];

    for (const node of nodes) {
      if (node.type === "text") {
        children.push({ ...node });
        continue;
      }

      if (
        (node.tag === "signature" && !includeSignatures) ||
        (node.tag === "blockquote" && !includeQuotes)
      ) {
        continue;
      }

      const selected = select(node.children);

      if (node.children.length && !selected.length) {
        continue;
      }

      const copy = { ...node, children: selected };

      if (node.attributes) {
        copy.attributes = { ...node.attributes };

        if (node.attributes.mention) {
          copy.attributes.mention = { ...node.attributes.mention };
        }
      }

      children.push(copy);
    }

    return children;
  };

  const children = select(document.children);

  const quoted: MailBodyDocument = {
    children: children.some((node) => node.type !== "text" || node.value.trim())
      ? [
          {
            attributes: { replyHistory: true },
            children,
            tag: "blockquote",
            type: "element",
          },
        ]
      : [],
    type: "document",
  };

  assertRenderableDocument(quoted);

  return quoted;
};
