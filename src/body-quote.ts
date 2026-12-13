import { assertBodyDepth, assertRenderableDocument } from "./body-document.ts";
import type { BodyNode, MailBodyDocument } from "./body-document.ts";
import { keepsAuthoredText } from "./signature-evidence.ts";

interface QuoteOptions {
  includeSignatures?: boolean;
  includeQuotes?: boolean;
}

/** Wrap selected body content for an outgoing reply, keeping the source document intact. */
export const quoteMailBody: (
  document: MailBodyDocument,
  { includeSignatures, includeQuotes }?: QuoteOptions
) => MailBodyDocument = (
  document,
  { includeSignatures = false, includeQuotes = true } = {}
) => {
  assertRenderableDocument(document);

  const select = (nodes: BodyNode[], depth: number) => {
    const children: BodyNode[] = [];

    for (const node of nodes) {
      if (node.type === "text") {
        children.push({ ...node });
        continue;
      }

      if (
        (node.tag === "signature" &&
          !keepsAuthoredText(node.attributes?.signatureEvidence) &&
          !includeSignatures) ||
        (node.tag === "blockquote" && !includeQuotes)
      ) {
        continue;
      }

      const selected = select(node.children, depth + 1);

      if (node.children.length && !selected.length) {
        continue;
      }

      assertBodyDepth(depth);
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

  const children = select(document.children, 2);

  return {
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
};
