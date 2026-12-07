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
import { mentionFromLink } from "./mentions.ts";

export type RenderMailOptions =
  | { format?: "html"; flavor?: HtmlFlavor }
  | { format: "text"; flavor?: never };

type HtmlFlavor = "portable" | "gmail" | "microsoft" | "apple";

const historyMarker: Record<HtmlFlavor, string> = {
  apple: ' type="cite"',
  gmail: ' class="gmail_quote"',
  microsoft: "",
  portable: "",
};

const escapeText = (value: string) =>
  /[&<>]/u.test(value)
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

interface HtmlContext {
  flavor: HtmlFlavor;
  hasSignatureId: boolean;
}

const signatureStart = (context: HtmlContext, quoted: boolean) => {
  if (context.flavor === "gmail") {
    return '<div class="gmail_signature" data-smartmail="gmail_signature">';
  }

  if (
    (context.flavor === "apple" || context.flavor === "microsoft") &&
    !quoted &&
    !context.hasSignatureId
  ) {
    context.hasSignatureId = true;

    return context.flavor === "apple"
      ? '<div id="AppleMailSignature">'
      : '<div id="Signature">';
  }

  return '<div class="moz-signature">';
};

const imageHtml = (attributes: BodyAttributes) => {
  const src = imageSource(attributes);
  const alt = imageAlt(attributes) ?? (src ? "[image]" : "");

  return src
    ? `<img${attribute("src", src)}${attribute("alt", alt)}${htmlAttributes("img", attributes)}>`
    : escapeText(alt);
};

const renderHtml = (
  node: BodyNode,
  context: HtmlContext,
  quoted = false
): string => {
  if (node.type === "text") {
    return escapeText(node.value);
  }

  const { tag, children } = node;
  const attributes = node.attributes ?? {};

  if (!isBodyTag(tag)) {
    return "";
  }

  if (tag === "br" || tag === "hr") {
    return `<${tag}>`;
  }

  if (tag === "img") {
    return imageHtml(attributes);
  }

  const signature =
    tag === "signature" ? signatureStart(context, quoted) : undefined;

  let content = "";
  const childQuoted = quoted || tag === "blockquote";

  for (const child of children) {
    content += renderHtml(child, context, childQuoted);
  }

  if (tag === "pre" && content.startsWith("\n")) {
    // HTML parsers consume one line feed immediately after a pre start tag.
    return `<pre>\n${content}</pre>`;
  }

  if (tag === "a") {
    const href = targetLink(attributes);

    return href ? `<a${attribute("href", href)}>${content}</a>` : content;
  }

  if (signature) {
    return `${signature}${content}</div>`;
  }

  if (tag === "blockquote") {
    const marker =
      attributes.replyHistory === true ? historyMarker[context.flavor] : "";

    const cite = attribute("cite", safeQuoteSource(attributes.cite ?? ""));

    return `<blockquote${marker}${cite}>${content}</blockquote>`;
  }

  return `<${tag}${htmlAttributes(tag, node.attributes)}>${content}</${tag}>`;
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

type ColumnReservations = Map<number, { nextColumn: number; untilRow: number }>;

const plain = {
  // Group adjacent inline nodes before inserting block separators. Preformatted content
  // and explicit breaks stay intact; indentation between structural elements disappears.
  children(children: BodyNode[], separator = "\n\n"): string {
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

  node(node: BodyNode): string {
    if (node.type === "text") {
      return node.value;
    }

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
        const signature = this.children(children).replace(
          /^(?:(?:[ \t]*\n)*--[ \t]*(?:\n|$))+/u,
          ""
        );

        return signature.trim() ? `-- \n${signature}` : "";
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
};

/** Render a decoded body fragment or its readable plain-text alternative. */
export const renderMailBody = (
  document: MailBodyDocument,
  options: RenderMailOptions = {}
): string => {
  assertRenderableDocument(document);
  const { format = "html", flavor } = options;

  if (format === "text" && flavor === undefined) {
    return plain.children(document.children);
  }

  if (format !== "html") {
    throw new TypeError("Unsupported mail body output format or options");
  }

  if (
    flavor !== undefined &&
    flavor !== "portable" &&
    flavor !== "gmail" &&
    flavor !== "microsoft" &&
    flavor !== "apple"
  ) {
    throw new TypeError("Unsupported mail body HTML flavor");
  }

  const context = { flavor: flavor ?? "portable", hasSignatureId: false };

  return document.children.map((node) => renderHtml(node, context)).join("");
};
