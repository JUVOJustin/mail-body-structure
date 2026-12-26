import { isBodyTag, safeImage, safeLink } from "./body-document.ts";
import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
} from "./body-document.ts";
import { keepsAuthoredText } from "./evidence.ts";
import { mentionFromLink } from "./mentions.ts";

export interface RenderElementContext {
  readonly format: "html" | "text" | "markdown";
  readonly renderChildren: () => string;
  readonly renderDefault: () => string;
}

export type ElementRenderer = (
  element: BodyElement,
  context: RenderElementContext
) => string | undefined;

const markdownBlocks = new Set<BodyTag>([
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "blockquote",
  "signature",
  "ul",
  "ol",
  "li",
  "pre",
  "table",
  "caption",
]);

const rowGroups = new Set<BodyTag>(["thead", "tbody", "tfoot"]);
const cellTags = new Set<BodyTag>(["td", "th"]);

const headingLevels = new Map<BodyTag, string>([
  ["h1", "#"],
  ["h2", "##"],
  ["h3", "###"],
  ["h4", "####"],
  ["h5", "#####"],
  ["h6", "######"],
]);

const escapeMarkdownText = (value: string) =>
  value.replaceAll(/[\\`*_[\]]/gu, "\\$&").replaceAll("<", "&lt;");

const escapeAltText = (value: string) =>
  value
    .replaceAll(/\s+/gu, " ")
    .trim()
    .replaceAll(/[\\[\]]/gu, "\\$&");

const destinationEncodings = new Map([
  ["(", "%28"],
  [")", "%29"],
]);

const escapeDestination = (url: string) =>
  url
    .replaceAll(/[\t\r\n]/gu, "")
    .replaceAll(
      /[\p{Cc}\s<>()]/gu,
      (char) => destinationEncodings.get(char) ?? encodeURIComponent(char)
    );

const longestBacktickRun = (value: string) => {
  let longest = 0;

  for (const match of value.matchAll(/`+/gu)) {
    longest = Math.max(longest, match[0].length);
  }

  return longest;
};

const inlineCode = (value: string) => {
  const ticks = "`".repeat(longestBacktickRun(value) + 1);

  const padded =
    value.startsWith("`") ||
    value.endsWith("`") ||
    (value.startsWith(" ") && value.endsWith(" ") && value.trim().length > 0);

  return padded ? `${ticks} ${value} ${ticks}` : `${ticks}${value}${ticks}`;
};

const fencedCode = (value: string) => {
  const body = value.replace(/\n$/u, "");
  const fence = "`".repeat(Math.max(3, longestBacktickRun(body) + 1));

  return `${fence}\n${body}\n${fence}`;
};

const wrapInline = (marker: string, content: string) => {
  if (!content.trim()) {
    return content;
  }

  const leading = /^\s*/u.exec(content)?.[0] ?? "";
  const trailing = /\s*$/u.exec(content)?.[0] ?? "";
  const inner = content.slice(leading.length, content.length - trailing.length);

  return `${leading}${marker}${inner}${marker}${trailing}`;
};

const rawText: (nodes: readonly BodyNode[]) => string = (nodes) => {
  let out = "";

  for (const node of nodes) {
    out += node.type === "text" ? node.value : rawText(node.children);
  }

  return out;
};

const targetHref = (attrs: BodyAttributes) => {
  if (attrs.href !== undefined) {
    return safeLink(attrs.href);
  }

  if (attrs.mention?.kind === "mailbox") {
    const href = `mailto:${attrs.mention.address}`;

    return mentionFromLink("@person", href) ? safeLink(href) : undefined;
  }
};

const quoteMarkdown = (content: string) =>
  content
    .split("\n")
    .map((line) => {
      if (!line || line.startsWith(">")) {
        return `>${line}`;
      }

      return `> ${line}`;
    })
    .join("\n");

const signatureMarkdown = (
  content: string,
  evidence: BodyAttributes["signatureEvidence"]
) => {
  if (keepsAuthoredText(evidence)) {
    return content;
  }

  const signature = content.replace(
    /^(?:(?:[ \t]*\n)*--[ \t]*(?:\n|$))+\n?/u,
    ""
  );

  return signature.trim() ? `-- \n${signature}` : "";
};

const alignmentRule = (align: BodyAttributes["align"]) => {
  if (align === "left") {
    return ":---";
  }

  if (align === "center") {
    return ":---:";
  }

  if (align === "right") {
    return "---:";
  }

  return "---";
};

const collectRows = (table: BodyElement) => {
  const rows: BodyElement[] = [];
  let caption = "";

  for (const item of table.children) {
    if (item.type !== "element") {
      continue;
    }

    if (item.tag === "caption") {
      caption = rawText(item.children).trim();
    } else if (item.tag === "tr") {
      rows.push(item);
    } else if (rowGroups.has(item.tag)) {
      for (const row of item.children) {
        if (row.type === "element" && row.tag === "tr") {
          rows.push(row);
        }
      }
    }
  }

  return { caption, rows };
};

const tableCellText = (value: string) =>
  value
    .replaceAll(/\s*\n+\s*/gu, " ")
    .trim()
    .replaceAll("|", "\\|");

const autolinkStart = /(?<scheme>https?|ftp):\/\/|(?<www>www)\./giu;

const inertAutolink = (value: string) =>
  value.replaceAll(autolinkStart, (start, scheme?: string) =>
    scheme ? `${scheme}\\://` : `${start.slice(0, 3)}\\.`
  );

const renderLinkMarkdown = (attrs: BodyAttributes, label: string) => {
  const href = targetHref(attrs);

  if (!href) {
    return attrs.linkWarning ? inertAutolink(label) : label;
  }

  const safeTarget = escapeDestination(href);
  const display = label || escapeMarkdownText(href);

  return `[${display}](${safeTarget})`;
};

const renderImageMarkdown = (attrs: BodyAttributes) => {
  const src = safeImage(attrs.src ?? "");
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- validate optional text on deserialized image nodes
  const alt = typeof attrs.alt === "string" ? attrs.alt : "";

  return src
    ? `![${escapeAltText(alt)}](${escapeDestination(src)})`
    : escapeMarkdownText(alt);
};

export const renderMarkdownBody = (
  nodes: readonly BodyNode[],
  renderElement?: ElementRenderer
) => {
  const renderChildren: (
    children: readonly BodyNode[],
    separator?: string
  ) => string = (children, separator = "\n\n") => {
    const parts: string[] = [];
    let inline = "";
    let hasBlock = false;

    for (const child of children) {
      if (child.type === "element" && markdownBlocks.has(child.tag)) {
        if (inline.trim()) {
          parts.push(inline.trimEnd());
        }

        inline = "";
        hasBlock = true;

        const body = renderNode(child);

        if (body) {
          parts.push(body);
        }
      } else {
        inline += renderNode(child);
      }
    }

    if (!hasBlock) {
      return inline;
    }

    if (inline.trim()) {
      parts.push(inline.trimStart());
    }

    return parts.join(separator);
  };

  const renderList = (list: BodyElement) => {
    const start = list.attributes?.start;

    let index =
      start !== undefined &&
      Number.isSafeInteger(start) &&
      start >= -2_147_483_648 &&
      start <= 2_147_483_647
        ? start
        : 1;

    const items: string[] = [];

    for (const item of list.children) {
      if (item.type === "element" && item.tag === "li") {
        const prefix = list.tag === "ol" ? `${index}. ` : "- ";
        const indent = " ".repeat(prefix.length);
        const body = renderChildren(item.children, "\n").trim();

        items.push(prefix + body.replaceAll(/\n(?=.)/gu, `\n${indent}`));
        index += 1;
      }
    }

    return items.join("\n");
  };

  const renderTable = (table: BodyElement) => {
    const { caption, rows } = collectRows(table);

    if (table.attributes?.role === "presentation") {
      const blocks: string[] = [];

      if (caption) {
        blocks.push(escapeMarkdownText(caption));
      }

      for (const row of rows) {
        for (const cell of row.children) {
          if (cell.type === "element" && cellTags.has(cell.tag)) {
            const value = renderChildren(cell.children).trim();

            if (value) {
              blocks.push(value);
            }
          }
        }
      }

      return blocks.join("\n\n");
    }

    if (!rows.length) {
      return caption ? escapeMarkdownText(caption) : "";
    }

    const matrix = rows.map((row) =>
      row.children
        .filter(
          (cell): cell is BodyElement =>
            cell.type === "element" && cellTags.has(cell.tag)
        )
        .map((cell) => ({
          align: cell.attributes?.align,
          text: tableCellText(renderChildren(cell.children)),
        }))
    );

    const width = Math.max(1, ...matrix.map((row) => row.length));
    const [head, ...body] = matrix;

    const padRow = (row: readonly { text: string }[]) =>
      Array.from({ length: width }, (_, at) => row[at]?.text ?? "");

    const lines = [
      `| ${padRow(head).join(" | ")} |`,
      `| ${Array.from({ length: width }, (_, at) => alignmentRule(head[at]?.align)).join(" | ")} |`,
      ...body.map((row) => `| ${padRow(row).join(" | ")} |`),
    ];

    return caption
      ? `${escapeMarkdownText(caption)}\n\n${lines.join("\n")}`
      : lines.join("\n");
  };

  const renderElementDefault: (node: BodyElement) => string = (node) => {
    const { tag, children } = node;
    const attrs = node.attributes ?? {};

    if (!isBodyTag(tag)) {
      return "";
    }

    const heading = headingLevels.get(tag);

    if (heading) {
      return `${heading} ${renderChildren(children, " ").trim()}`;
    }

    switch (tag) {
      case "br": {
        return "  \n";
      }

      case "hr": {
        return "---";
      }

      case "strong": {
        return wrapInline("**", renderChildren(children));
      }

      case "em": {
        return wrapInline("*", renderChildren(children));
      }

      case "s": {
        return wrapInline("~~", renderChildren(children));
      }

      case "code": {
        return inlineCode(rawText(children));
      }

      case "pre": {
        return fencedCode(rawText(children));
      }

      case "a": {
        return renderLinkMarkdown(attrs, renderChildren(children));
      }

      case "img": {
        return renderImageMarkdown(attrs);
      }

      case "blockquote": {
        return quoteMarkdown(renderChildren(children));
      }

      case "signature": {
        return signatureMarkdown(
          renderChildren(children),
          attrs.signatureEvidence
        );
      }

      case "ul":
      case "ol": {
        return renderList(node);
      }

      case "table": {
        return renderTable(node);
      }

      default: {
        return renderChildren(children);
      }
    }
  };

  const renderNode: (node: BodyNode) => string = (node) => {
    if (node.type === "text") {
      return escapeMarkdownText(node.value);
    }

    if (renderElement) {
      const custom = renderElement(node, {
        format: "markdown",
        renderChildren: () => renderChildren(node.children),
        renderDefault: () => renderElementDefault(node),
      });

      if (custom !== undefined) {
        return custom;
      }
    }

    return renderElementDefault(node);
  };

  return renderChildren(nodes).trim();
};
