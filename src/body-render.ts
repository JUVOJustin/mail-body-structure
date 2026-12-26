import {
  assertRenderableDocument,
  isBodyTag,
  safeDimension,
  safeImage,
  safeLink,
  safeQuoteSource,
} from "./body-document.ts";
import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "./body-document.ts";
import { renderMarkdownBody } from "./body-markdown-render.ts";
import type { ElementRenderer } from "./body-markdown-render.ts";
import { keepsAuthoredText } from "./evidence.ts";
import { mentionFromLink } from "./mentions.ts";

export type { RenderElementContext } from "./body-markdown-render.ts";

export interface RenderMailOptions {
  format?: "html" | "text" | "markdown";
  /**
   * Customize how a `BodyElement` renders in `html`, `text`, or `markdown`. Return a string to
   * replace the element's output, or `undefined` to fall back to the built-in renderer.
   */
  renderElement?: ElementRenderer;
}

const htmlEscapeChars = /[&<>]/u;

const escapeText = (value: string) =>
  htmlEscapeChars.test(value)
    ? value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
    : value;

const attribute = (name: string, value: string | number | undefined) =>
  value === undefined
    ? ""
    : ` ${name}="${escapeText(String(value)).replaceAll('"', "&quot;")}"`;

const integer = (value: number | undefined, min: number, max: number) =>
  value !== undefined &&
  Number.isSafeInteger(value) &&
  value >= min &&
  value <= max
    ? value
    : undefined;

const targetLink = (attrs: BodyAttributes) => {
  if (attrs.href !== undefined) {
    return safeLink(attrs.href);
  }

  if (attrs.mention?.kind === "mailbox") {
    const href = `mailto:${attrs.mention.address}`;

    return mentionFromLink("@person", href) ? safeLink(href) : undefined;
  }
};

const imageSource = (attrs: BodyAttributes) => safeImage(attrs.src ?? "");

const imageAlt = (attrs: BodyAttributes) =>
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- validate optional text on deserialized image nodes
  typeof attrs.alt === "string" ? attrs.alt : undefined;

const tableTags = new Set<BodyTag>(["table", "th", "td"]);

const alignedTags = new Set<BodyTag>([
  ...tableTags,
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

const cellTags = new Set<BodyTag>(["td", "th"]);
const scopes = new Set(["row", "col", "rowgroup", "colgroup"]);
const alignments = new Set(["left", "center", "right"]);

const verticalAlignments = new Set(["top", "middle", "bottom", "baseline"]);

const htmlAttributes = (tag: BodyTag, attrs?: BodyAttributes) => {
  if (!attrs) {
    return "";
  }

  let result = "";

  if (tag === "img" || tableTags.has(tag)) {
    result += attribute("width", safeDimension(attrs.width));
    result += attribute("height", safeDimension(attrs.height));
  }

  if (alignedTags.has(tag) && attrs.align && alignments.has(attrs.align)) {
    result += attribute("align", attrs.align);
  }

  if (tag === "table") {
    if (attrs.role === "presentation") {
      result += attribute("role", "presentation");
    }

    result += attribute("cellpadding", integer(attrs.cellPadding, 0, 65_535));
    result += attribute("cellspacing", integer(attrs.cellSpacing, 0, 65_535));
    result += attribute("border", integer(attrs.border, 0, 65_535));
  }

  if (cellTags.has(tag)) {
    if (attrs.vAlign && verticalAlignments.has(attrs.vAlign)) {
      result += attribute("valign", attrs.vAlign);
    }

    result += attribute("rowspan", integer(attrs.rowSpan, 0, 65_534));
    result += attribute("colspan", integer(attrs.colSpan, 1, 1000));
  }

  if (tag === "th" && attrs.scope && scopes.has(attrs.scope)) {
    result += attribute("scope", attrs.scope);
  }

  if (tag === "ol") {
    result += attribute(
      "start",
      integer(attrs.start, -2_147_483_648, 2_147_483_647)
    );
  }

  return result;
};

const imageHtml = (attributes: BodyAttributes) => {
  const src = imageSource(attributes);
  const alt = imageAlt(attributes) ?? (src ? "[image]" : "");

  return src
    ? `<img${attribute("src", src)}${attribute("alt", alt)}${htmlAttributes("img", attributes)}>`
    : escapeText(alt);
};

const emptyAttrs: BodyAttributes = {};

const renderHtmlNode: (
  node: BodyNode,
  renderElement?: ElementRenderer
) => string = (node, renderElement) => {
  if (node.type === "text") {
    return escapeText(node.value);
  }

  const renderChildren = () => {
    let content = "";

    for (const child of node.children) {
      content += renderHtmlNode(child, renderElement);
    }

    return content;
  };

  const renderDefault = () => {
    const { tag } = node;
    const attributes = node.attributes ?? emptyAttrs;

    if (!isBodyTag(tag)) {
      return "";
    }

    if (tag === "br" || tag === "hr") {
      return `<${tag}>`;
    }

    if (tag === "img") {
      return imageHtml(attributes);
    }

    const content = renderChildren();

    if (tag === "pre" && content.startsWith("\n")) {
      return `<pre>\n${content}</pre>`;
    }

    if (tag === "a") {
      const href = targetLink(attributes);

      return href ? `<a${attribute("href", href)}>${content}</a>` : content;
    }

    if (tag === "signature") {
      if (keepsAuthoredText(attributes.signatureEvidence)) {
        return `<div>${content}</div>`;
      }

      return `<div class="moz-signature">${content}</div>`;
    }

    if (tag === "blockquote") {
      const marker = attributes.replyHistory === true ? ' type="cite"' : "";

      const cite = attribute("cite", safeQuoteSource(attributes.cite ?? ""));

      return `<blockquote${marker}${cite}>${content}</blockquote>`;
    }

    return `<${tag}${htmlAttributes(tag, node.attributes)}>${content}</${tag}>`;
  };

  if (renderElement) {
    const custom = renderElement(node, {
      format: "html",
      renderChildren,
      renderDefault,
    });

    if (custom !== undefined) {
      return custom;
    }
  }

  return renderDefault();
};

const blocks = new Set<BodyTag>([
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

const spanLabel = ({ rowSpan, colSpan }: BodyAttributes) => {
  const rows = integer(rowSpan, 0, 65_534);
  const columns = integer(colSpan, 2, 1000);
  const labels = [];

  if (rows === 0) {
    labels.push("remaining rows");
  } else if (rows !== undefined && rows > 1) {
    labels.push(`${rows} rows`);
  }

  if (columns !== undefined) {
    labels.push(`${columns} columns`);
  }

  return labels.length ? ` [${labels.join(", ")}]` : "";
};

const rowGroups = new Set<BodyTag>(["thead", "tbody", "tfoot"]);

const quoteLine = (line: string) => {
  if (!line || line.startsWith(">")) {
    return `>${line}`;
  }

  return `> ${line}`;
};

const signatureText = (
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

type ColumnReservations = Map<number, { nextColumn: number; untilRow: number }>;

interface PlainRenderer {
  children: (children: BodyNode[], separator?: string) => string;
  list: (list: BodyElement) => string;
  node: (node: BodyNode) => string;
  row: (
    row: BodyElement,
    layout: boolean,
    rowIndex: number,
    reserved: ColumnReservations
  ) => string;
  table: (table: BodyElement) => string;
}

const createPlain: (renderElement?: ElementRenderer) => PlainRenderer = (
  renderElement
) => ({
  children(children, separator = "\n\n") {
    if (children.length === 1 && children[0].type === "text") {
      return children[0].value;
    }

    const parts: string[] = [];
    let inline = "";
    let hasBlock = false;

    for (const child of children) {
      if (child.type === "element" && blocks.has(child.tag)) {
        if (inline.trim()) {
          parts.push(inline.trimEnd());
        }

        inline = "";
        hasBlock = true;
        const body = this.node(child);

        if (body) {
          parts.push(body);
        }
      } else {
        inline += this.node(child);
      }
    }

    if (!hasBlock) {
      return inline;
    }

    if (inline.trim()) {
      parts.push(inline.trimStart());
    }

    return parts.join(separator);
  },

  list(list: BodyElement) {
    let index =
      integer(list.attributes?.start, -2_147_483_648, 2_147_483_647) ?? 1;

    const items = [];

    for (const item of list.children) {
      if (item.type === "element" && item.tag === "li") {
        const prefix = list.tag === "ol" ? `${index}. ` : "- ";
        const indentation = " ".repeat(prefix.length);
        const value = this.children(item.children, "\n");
        items.push(prefix + value.replaceAll(/\n(?=.)/gu, `\n${indentation}`));
        index += 1;
      }
    }

    return items.join("\n");
  },

  node(node) {
    if (node.type === "text") {
      return node.value;
    }

    const renderDefault = () => {
      const { tag, children } = node;
      const attributes = node.attributes ?? {};

      if (!isBodyTag(tag)) {
        return "";
      }

      switch (tag) {
        case "br": {
          return "\n";
        }

        case "hr": {
          return "---";
        }

        case "signature": {
          return signatureText(
            this.children(children),
            attributes.signatureEvidence
          );
        }

        case "blockquote": {
          return this.children(children).split("\n").map(quoteLine).join("\n");
        }

        case "img": {
          return (
            imageAlt(attributes) ?? (imageSource(attributes) ? "[image]" : "")
          );
        }

        case "a": {
          const label = this.children(children);
          const href = targetLink(attributes);

          if (!href) {
            return label;
          }

          const target = href.replace(/^mailto:/iu, "");

          return !label || label === target || label === href
            ? target
            : `${label} <${target}>`;
        }

        case "ol":
        case "ul": {
          return this.list(node);
        }

        case "table": {
          return this.table(node);
        }

        default: {
          return this.children(children);
        }
      }
    };

    if (renderElement) {
      const custom = renderElement(node, {
        format: "text",
        renderChildren: () => this.children(node.children),
        renderDefault,
      });

      if (custom !== undefined) {
        return custom;
      }
    }

    return renderDefault();
  },

  row(
    row: BodyElement,
    layout: boolean,
    rowIndex: number,
    reserved: ColumnReservations
  ) {
    const cells: string[] = [];
    let column = 0;
    let lastWritten = -1;

    for (const cell of row.children) {
      if (cell.type !== "element" || !cellTags.has(cell.tag)) {
        continue;
      }

      const value = this.children(cell.children).trim();

      if (layout) {
        if (value) {
          cells.push(value);
        }

        continue;
      }

      let occupied = reserved.get(column);

      while (occupied && rowIndex < occupied.untilRow) {
        column = occupied.nextColumn;
        occupied = reserved.get(column);
      }

      const gap = column - lastWritten - 1;

      if (gap > 8) {
        cells.push(`[${gap} empty columns]`);
      } else {
        for (let skipped = 0; skipped < gap; skipped += 1) {
          cells.push("");
        }
      }

      const attrs = cell.attributes ?? {};
      cells.push(value.replaceAll(/\n+/gu, " / ") + spanLabel(attrs));
      lastWritten = column;
      const nextColumn = column + (integer(attrs.colSpan, 1, 1000) ?? 1);
      const rows = integer(attrs.rowSpan, 0, 65_534) ?? 1;

      if (rows !== 1) {
        reserved.set(column, {
          nextColumn,
          untilRow: rows === 0 ? Number.POSITIVE_INFINITY : rowIndex + rows,
        });
      }

      column = nextColumn;
    }

    return cells.join(layout ? "\n\n" : " | ");
  },

  table(table: BodyElement) {
    const lines: string[] = [];
    const layout = table.attributes?.role === "presentation";
    const reserved: ColumnReservations = new Map();
    let rowIndex = 0;

    const addRow = (row: BodyElement) => {
      lines.push(this.row(row, layout, rowIndex, reserved));
      rowIndex += 1;
    };

    for (const item of table.children) {
      if (item.type !== "element") {
        continue;
      }

      if (item.tag === "caption") {
        lines.push(this.children(item.children));
      } else if (item.tag === "tr") {
        addRow(item);
      } else if (rowGroups.has(item.tag)) {
        reserved.clear();

        for (const row of item.children) {
          if (row.type === "element" && row.tag === "tr") {
            addRow(row);
          }
        }

        reserved.clear();
      }
    }

    return lines.filter(Boolean).join(layout ? "\n\n" : "\n");
  },
});

const defaultPlain = createPlain();

export const renderMailBody = (
  document: MailBodyDocument,
  options: RenderMailOptions = {}
) => {
  assertRenderableDocument(document);
  const { format = "html", renderElement } = options;

  if (format === "text") {
    return (renderElement ? createPlain(renderElement) : defaultPlain).children(
      document.children
    );
  }

  if (format === "markdown") {
    return renderMarkdownBody(document.children, renderElement);
  }

  if (format !== "html") {
    throw new TypeError("Unsupported mail body output format");
  }

  return document.children
    .map((node) => renderHtmlNode(node, renderElement))
    .join("");
};
