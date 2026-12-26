import { signatureLinkReference } from "./body-document.ts";
import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";
import { startsWithHistory } from "./conventions.ts";
import { shownInCard, threadAuthorName } from "./layout-thread.ts";
import { layoutSignatures } from "./layout.ts";
import { visibleCards } from "./parse-sections.ts";
import { ownerOf } from "./sender-words.ts";
import { certainEnd } from "./signature-core.ts";
import { semanticSignatureStart } from "./signature-evidence.ts";
import { isProjectedImage, signatureLinkText } from "./signature-links.ts";
import { knownThreadFooter } from "./thread-footer.ts";
import type { MailParseContext } from "./thread.ts";

export const asciiWhitespace = /[\t\n\f\r ]+/gu;

export const blockTags = new Set([
  "p",
  "div",
  "br",
  "hr",
  "blockquote",
  "signature",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "pre",
  "li",
  "tr",
  "td",
  "th",
  "caption",
  "table",
  "ul",
  "ol",
]);

const element: (tag: BodyTag) => BodyElement = (tag) => ({
  children: [],
  tag,
  type: "element",
});

export const normalizeSignatures = (root: MailBodyDocument) => {
  const pending: (BodyNode | { restore: string })[] = [...root.children];
  let following = "";

  while (pending.length) {
    const node = pending.pop();

    if (!node) {
      continue;
    }

    if ("restore" in node) {
      following = node.restore;
    } else if (node.type === "text") {
      following = (node.value + following).slice(0, 2048);
    } else {
      if (node.tag === "signature" && !startsWithHistory(following)) {
        node.tag = "div";
      }

      if (node.tag === "blockquote") {
        pending.push({ restore: `> ${following.slice(0, 2046)}` });
        following = "";
      } else if (blockTags.has(node.tag)) {
        following = `\n${following.slice(0, 2047)}`;
      }

      for (const child of node.children) {
        pending.push(child);
      }
    }
  }
};

const signatureLine = (first?: BodyNode, next?: BodyNode) =>
  first?.type === "text" &&
  /^--[ \u00A0]$/u.test(first.value) &&
  (!next || (next.type === "element" && next.tag === "br"));

const startsSignature = (node: BodyNode, next?: BodyNode) => {
  if (node.type === "text") {
    return signatureLine(node, next);
  }

  if (node.tag !== "p" && node.tag !== "div") {
    return false;
  }

  return signatureLine(node.children[0], node.children[1]);
};

const newSection = (tag: "blockquote" | "signature", children: BodyNode[]) => {
  const section = element(tag);

  if (tag === "blockquote") {
    section.attributes = { replyHistory: true };
  }

  children.push(section);

  return section.children;
};

const groupSiblings = (nodes: BodyNode[], dividers: Set<BodyElement>) => {
  const result: BodyNode[] = [];
  let history = result;
  let lineStart = true;
  let signature: BodyNode[] | undefined;

  for (const [index, node] of nodes.entries()) {
    if (node.type === "element" && dividers.delete(node)) {
      history = newSection("blockquote", history);
      signature = undefined;
    } else if (node.type === "element" && node.tag === "blockquote") {
      signature = undefined;
    } else if (
      !signature &&
      (node.type === "element" || lineStart) &&
      startsSignature(node, nodes[index + 1])
    ) {
      signature = newSection("signature", history);
    }

    (signature ?? history).push(node);
    lineStart =
      node.type === "element"
        ? blockTags.has(node.tag)
        : lineStart && !node.value.trim();
  }

  return result;
};

const sectionContainers = new Set(["div", "blockquote", "li", "td", "th"]);

export const groupBoundaries = (
  root: MailBodyDocument,
  dividers: Set<BodyElement>
) => {
  const pending: (MailBodyDocument | BodyElement)[] = [root];

  while (pending.length) {
    const parent = pending.pop();

    if (
      !parent ||
      (parent.type === "element" &&
        (parent.tag === "signature" ||
          parent.tag === "pre" ||
          parent.tag === "code"))
    ) {
      continue;
    }

    if (parent.type === "document" || sectionContainers.has(parent.tag)) {
      parent.children = groupSiblings(parent.children, dividers);
    }

    for (const child of parent.children) {
      if (child.type === "element") {
        pending.push(child);
      }
    }
  }
};

const protectedFooterTags = new Set([
  "blockquote",
  "signature",
  "pre",
  "code",
  "caption",
  "thead",
  "th",
  "ol",
  "ul",
]);

const whitespaceNode = (node: BodyNode) =>
  node.type === "text" && !node.value.trim();

interface FooterBudget {
  nodes: number;
  explicit: boolean;
  reference?: boolean;
  exact?: boolean;
}

const footerLabel = (
  node: BodyElement,
  label: string,
  { exact, reference }: FooterBudget
) => {
  if (node.tag === "hr") {
    return "\n────\n";
  }

  if (node.tag === "strong") {
    return `**${label}**`;
  }

  if (node.tag === "em") {
    return `*${label}*`;
  }

  if (node.tag === "s" && exact) {
    return label.replaceAll(/\S(?:[^\n]*\S)?/gu, "~~$&~~");
  }

  if (node.tag === "a") {
    const href = node.attributes?.href ?? "";

    return reference
      ? signatureLinkReference(label, href)
      : signatureLinkText(label, href);
  }

  return blockTags.has(node.tag) ? `\n${label}\n` : label;
};

const footerRow = (
  node: BodyElement,
  layout: boolean,
  parts: readonly string[]
) => {
  const values: string[] = [];

  for (const [i, child] of node.children.entries()) {
    if (child.type === "element" && child.tag === "td") {
      values.push(parts[i].trim());
    }
  }

  if (values.length === 2 && /^[☎☏✉📞📱📧🌐]\uFE0F?$/u.test(values[0])) {
    return `\n${values.join(" ")}\n`;
  }

  if (
    !layout &&
    values.filter((value) => !isProjectedImage(value)).length > 1
  ) {
    return;
  }

  return `\n${parts.join("")}\n`;
};

const projectedImage = ({ width, height }: BodyAttributes) =>
  Number.isInteger(width) && Number.isInteger(height)
    ? `![image](cid:image#size=${width}x${height})`
    : "![image](cid:image)";

const footerProjection: (
  node: BodyNode,
  remaining: FooterBudget,
  depth?: number,
  inLayoutTable?: boolean
) => string | undefined = (
  node,
  remaining,
  depth = 0,
  inLayoutTable = false
) => {
  remaining.nodes -= 1;

  if (remaining.nodes < 0 || depth > 32) {
    return;
  }

  if (node.type === "text") {
    return node.value.length <= 2048 ? node.value : undefined;
  }

  if (protectedFooterTags.has(node.tag)) {
    remaining.explicit ||= node.tag === "signature";

    return;
  }

  if (node.tag === "img") {
    if (remaining.reference) {
      return;
    }

    return node.attributes?.src ? ` ${projectedImage(node.attributes)} ` : "";
  }

  if (node.tag === "br") {
    return "\n";
  }

  const layout =
    node.tag === "table"
      ? node.attributes?.role === "presentation"
      : inLayoutTable;

  const parts: string[] = [];

  for (const child of node.children) {
    const part = footerProjection(child, remaining, depth + 1, layout);

    if (part === undefined) {
      return;
    }

    parts.push(part);
  }

  return node.tag === "tr"
    ? footerRow(node, layout, parts)
    : footerLabel(node, parts.join(""), remaining);
};

const footerReference = (
  nodes: BodyNode[],
  start: number,
  end: number,
  prefix: string[],
  context: MailParseContext
) => {
  const budget = { explicit: false, nodes: 1024, reference: true };
  const chunks: string[] = [];

  for (let i = start; i < end; i += 1) {
    const part = footerProjection(nodes[i], budget);

    if (part === undefined) {
      return false;
    }

    chunks.push(part);
  }

  const rows = chunks
    .join("")
    .split("\n")
    .filter((line) => line.trim());

  const lines = [...prefix, ...rows];

  return knownThreadFooter(lines, prefix.length, lines.length, context);
};

interface FooterProjection {
  exact: string[];
  floor: number;
  lines: string[];
  starts: (number | undefined)[];
}

const exactPieces = (node: BodyNode, count: number) => {
  const pieces = footerProjection(node, {
    exact: true,
    explicit: false,
    nodes: 1024,
    reference: true,
  })?.split("\n");

  return pieces?.length === count
    ? pieces
    : Array.from({ length: count }, () => "\u0000");
};

const projectFooterSiblings = (
  nodes: BodyNode[],
  start: number,
  end: number
) => {
  const lines = [""];
  const exact = [""];
  const starts: (number | undefined)[] = [];
  let floor = 0;
  const budget = { explicit: false, nodes: 1024 };

  for (let i = start; i < end; i += 1) {
    const node = nodes[i];
    const part = footerProjection(node, budget);

    if (part === undefined) {
      if (budget.nodes < 0) {
        return;
      }

      lines.push("");
      exact.push("");
      floor = lines.length - 1;
      continue;
    }

    let first = true;
    const pieces = part.split("\n");
    const exactParts = exactPieces(node, pieces.length);

    for (const [j, piece] of pieces.entries()) {
      if (j && !(lines.at(-1) === "" && lines.at(-2) === "")) {
        lines.push("");
        exact.push("");
      }

      const line = lines.length - 1;

      if (piece.trim() && first) {
        if (!lines[line].trim()) {
          starts[line] = i;
        }

        first = false;
      }

      lines[line] += piece;
      exact[line] += exactParts[j];
    }
  }

  return budget.explicit ? undefined : { exact, floor, lines, starts };
};

const layoutCandidate = (
  { exact, floor, lines }: FooterProjection,
  context: MailParseContext
) => {
  if (context.layout === false) {
    return;
  }

  const marks = layoutSignatures({
    from: context.from,
    history: () => false,
    lines,
    open: (i) => i >= floor,
    shownBefore: shownInCard(exact, context, visibleCards),
    thread: context.thread,
  });

  let first = marks.length - 1;

  if (first < 0 || lines.slice(marks[first].end).some((line) => line.trim())) {
    return;
  }

  while (first > 0 && marks[first - 1].end === marks[first].start) {
    first -= 1;
  }

  return {
    signatureEvidence: marks
      .slice(first)
      .find(({ signatureEvidence }) => signatureEvidence)?.signatureEvidence,
    start: marks[first].start,
  };
};

const certainCard = <
  T extends { start: number; end: number; signatureEvidence?: string },
>(
  lines: readonly string[],
  card: T | undefined,
  context: MailParseContext
) => {
  const from = context.from ?? context.thread?.from;

  if (!card || card.signatureEvidence) {
    return card;
  }

  const owner = from
    ? ownerOf(from, threadAuthorName(context.thread))
    : undefined;

  return certainEnd(lines, card.start, card.end, owner) < card.end
    ? { ...card, signatureEvidence: "layout" as const }
    : card;
};

const markFooterSiblings = (
  nodes: BodyNode[],
  start: number,
  end: number,
  context: MailParseContext
) => {
  const projection = projectFooterSiblings(nodes, start, end);

  if (!projection) {
    return;
  }

  const { exact, floor, lines, starts } = projection;

  const corroborate =
    !floor &&
    context.thread?.confirmedFooters?.size &&
    nodes.slice(0, start).every(whitespaceNode)
      ? (at: number) => {
          const index = starts[at];

          return (
            index !== undefined &&
            footerReference(nodes, index, end, lines.slice(0, at), context)
          );
        }
      : undefined;

  const candidate =
    certainCard(
      lines.map((line, i) => (exact[i]?.includes("\u0000") ? line : exact[i])),
      semanticSignatureStart(
        lines,
        lines.findLastIndex((line) => line.trim()) + 1,
        floor,
        context.from ?? context.thread?.from,
        corroborate
      ),
      context
    ) ?? layoutCandidate(projection, context);

  const index = candidate && starts[candidate.start];

  if (candidate && index !== undefined) {
    const signature = element("signature");

    if (candidate.signatureEvidence) {
      signature.attributes = { signatureEvidence: candidate.signatureEvidence };
    }

    signature.children = nodes.splice(index, end - index, signature);

    return { index, signature };
  }
};

const splitFooterParagraph = (
  nodes: BodyNode[],
  index: number,
  paragraph: BodyElement,
  context: MailParseContext
) => {
  const { children } = paragraph;

  const result = markFooterSiblings(
    children,
    Math.max(0, children.length - 128),
    children.length,
    context
  );

  if (!result) {
    return;
  }

  children.splice(result.index);
  result.signature.children = [
    { ...paragraph, children: result.signature.children },
  ];
  nodes.splice(index + 1, 0, result.signature);
};

export const detectRichSignature = (
  document: MailBodyDocument,
  source: string,
  context: MailParseContext = {}
) => {
  if (!/(?:[@＠&]|:\/\/|：／／|www[.．])/iu.test(source)) {
    return document;
  }

  let nodes = document.children;

  while (nodes.length) {
    let end = nodes.length;

    while (end > 0) {
      const node = nodes[end - 1];

      if (
        !whitespaceNode(node) &&
        !(node.type === "element" && node.attributes?.replyHistory)
      ) {
        break;
      }

      end -= 1;
    }

    let start = Math.max(0, end - 128);

    while (start < end && whitespaceNode(nodes[start])) {
      start += 1;
    }

    const only = nodes[start];

    if (end === start + 1 && only?.type === "element" && only.tag === "div") {
      nodes = only.children;
      continue;
    }

    if (end === start + 1 && only?.type === "element" && only.tag === "p") {
      splitFooterParagraph(nodes, start, only, context);
    } else {
      markFooterSiblings(nodes, start, end, context);
    }

    break;
  }

  return document;
};
