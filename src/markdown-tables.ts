import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

type Element = DefaultTreeAdapterTypes.Element;

interface Edit {
  start: number;
  end: number;
  value: string;
}

export const tableTags = [
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "caption",
];

const prefix = "mail-grid-";
const aliases = Object.fromEntries(tableTags.map((tag) => [prefix + tag, tag]));

const attr = (node: Element, name: string) =>
  node.attrs.find((a) => a.name === name)?.value;

const elements = (node: Element) =>
  node.childNodes.filter((child) => "tagName" in child);

const hidden = (node: Element) =>
  attr(node, "hidden") !== undefined ||
  /(?:display\s*:\s*none|visibility\s*:\s*(?:collapse|hidden))/iu.test(
    attr(node, "style") ?? ""
  );

const inline = new Set([
  "a",
  "b",
  "br",
  "div",
  "em",
  "font",
  "i",
  "img",
  "p",
  "s",
  "small",
  "span",
  "strong",
  "u",
]);

const decoration = new Set([
  "align",
  "bgcolor",
  "class",
  "height",
  "style",
  "valign",
  "width",
]);

const readCell = (node: Element) => {
  if (
    hidden(node) ||
    ["rowspan", "colspan"].some((name) => Number(attr(node, name) ?? 1) !== 1)
  ) {
    return;
  }

  const pending = node.childNodes.toReversed();
  const breaks: Element[] = [];
  let plain = true;
  let decorative = node.attrs.every((a) => decoration.has(a.name));
  const parts: string[] = [];

  while (pending.length) {
    const child = pending.pop();

    if (child && "value" in child) {
      parts.push(child.value);
    } else if (child && "tagName" in child) {
      if (
        !inline.has(child.tagName) ||
        hidden(child) ||
        child.attrs.some((a) => a.value.includes("|"))
      ) {
        return;
      }

      decorative &&=
        child.tagName === "span" &&
        child.attrs.every((a) => decoration.has(a.name));
      plain &&= child.tagName !== "a" && child.tagName !== "img";

      if (child.tagName === "br") {
        breaks.push(child);
      }

      for (const nested of child.childNodes.toReversed()) {
        pending.push(nested);
      }
    }
  }

  const text = parts.join(" ").trim().replaceAll(/\s+/gu, " ");

  if (text.includes("|") && /https?:|www\.|@/iu.test(text)) {
    return;
  }

  return { breaks, decorative: decorative && !text, node, plain, text };
};

type Cell = NonNullable<ReturnType<typeof readCell>>;

const money =
  /^(?:(?<before>\p{Sc})\s*[+-]?\p{Nd}[\p{Nd}., ]*|[+-]?\p{Nd}[\p{Nd}., ]*\s?(?<after>\p{Sc}))$/u;

const lineItems = (rows: Cell[][]) => {
  if (rows.length < 3 || rows[0].length !== 2) {
    return false;
  }

  let currency;

  for (const [label, amount] of rows) {
    if (
      !label.plain ||
      !amount.plain ||
      label.node.tagName !== "td" ||
      amount.node.tagName !== "td" ||
      label.text.length > 80 ||
      !/\p{L}/u.test(label.text)
    ) {
      return false;
    }

    const match = money.exec(amount.text)?.groups;

    if (!match) {
      return false;
    }

    const unit = match.before ?? match.after;
    currency ??= unit;

    if (unit !== currency) {
      return false;
    }
  }

  return true;
};

const columns = (rows: Cell[][], inHead: boolean) => {
  const [header, ...data] = rows;

  const indices = header
    .map((_, i) => i)
    .filter((i) => !rows.every((row) => row[i].decorative));

  const labels = indices.map((i) => header[i]);

  if (
    labels.length < 2 ||
    labels.some(
      (c) => !c.text || /^(?:row|rowgroup)$/iu.test(attr(c.node, "scope") ?? "")
    )
  ) {
    return;
  }

  const explicit = labels.every((c) => c.node.tagName === "th");

  if (!explicit && !inHead) {
    return;
  }

  const full = data.filter((row) => row.filter((c) => c.text).length >= 2);

  if (
    !full.length ||
    !full.some((row) => row.some((cell) => cell.node.tagName === "td"))
  ) {
    return;
  }

  const defined =
    explicit &&
    (inHead || labels.every((c) => attr(c.node, "scope") === "col"));

  const numeric =
    (explicit || full.length >= 2) &&
    indices.some(
      (i) =>
        !/\p{N}/u.test(header[i].text) &&
        full.every((row) => /^[+-]?\p{N}[\p{N}., ]*[%€$]?$/u.test(row[i].text))
    );

  const repeated =
    explicit &&
    full.length >= 2 &&
    full.some((row) => indices.some((i) => row[i].plain));

  if (defined || numeric || repeated) {
    return new Set(indices);
  }
};

const readRow = (tr: Element, width?: number) => {
  if (tr.tagName !== "tr" || hidden(tr)) {
    return;
  }

  const cells = elements(tr);

  if (cells.length < 2 || (width !== undefined && cells.length !== width)) {
    return;
  }

  const row: Cell[] = [];

  for (const node of cells) {
    if (node.tagName !== "th" && node.tagName !== "td") {
      return;
    }

    const cell = readCell(node);

    if (!cell) {
      return;
    }

    row.push(cell);
  }

  return row;
};

const readGrid = (table: Element) => {
  if (
    /^(?:none|presentation)$/iu.test(attr(table, "role")?.trim() ?? "") ||
    hidden(table)
  ) {
    return;
  }

  const sections = elements(table);

  if (
    sections
      .filter((section) => section.tagName === "thead")
      .some((section) => elements(section).length !== 1)
  ) {
    return;
  }

  const rows: Cell[][] = [];
  const tags = [table];

  for (const section of sections) {
    if (
      !["thead", "tbody", "tfoot"].includes(section.tagName) ||
      hidden(section)
    ) {
      return;
    }

    if (section.sourceCodeLocation) {
      tags.push(section);
    }

    for (const tr of elements(section)) {
      const row = readRow(tr, rows[0]?.length);

      if (!row) {
        return;
      }

      tags.push(tr);
      rows.push(row);
    }
  }

  if (rows.length < 2) {
    return;
  }

  const blank = lineItems(rows);

  const keep = blank
    ? new Set([0, 1])
    : columns(rows, sections[0].tagName === "thead");

  if (keep) {
    return { blank, keep, rows, tags };
  }
};

// Alias only confirmed data tags. All cells still pass through the same mdream plugins,
// including link checks, image resolution and quote handling. Untouched HTML stays verbatim.
const gridEdits = (table: Element) => {
  const grid = readGrid(table);

  if (!grid) {
    return [];
  }

  const { tags, rows, keep, blank } = grid;
  const edits: Edit[] = [];

  for (const [index, row] of rows.entries()) {
    for (const [column, cell] of row.entries()) {
      const loc = cell.node.sourceCodeLocation;

      if (!loc?.endTag) {
        return [];
      }

      if (!keep.has(column)) {
        edits.push({ end: loc.endOffset, start: loc.startOffset, value: "" });
        continue;
      }

      tags.push(cell.node);

      for (const br of cell.breaks) {
        const range = br.sourceCodeLocation;

        if (!range) {
          return [];
        }

        edits.push({
          end: range.endOffset,
          start: range.startOffset,
          value: index === 0 ? " " : " · ",
        });
      }
    }
  }

  if (blank) {
    const first = tags.find((t) => t.tagName === "tr")?.sourceCodeLocation;

    if (!first) {
      return [];
    }

    edits.push({
      end: first.startOffset,
      start: first.startOffset,
      value:
        "<mail-grid-tr><mail-grid-th></mail-grid-th><mail-grid-th></mail-grid-th></mail-grid-tr>",
    });
  }

  for (const tag of tags) {
    const loc = tag.sourceCodeLocation;

    if (!loc?.startTag || !loc.endTag) {
      return [];
    }

    for (const at of [loc.startOffset + 1, loc.endTag.startOffset + 2]) {
      edits.push({ end: at, start: at, value: prefix });
    }
  }

  return edits;
};

// Source locations require a DOM. Keep unusually large messages on the streaming path.
const maxSourceLength = 1_000_000;
const maxElements = 20_000;

const hint =
  /<th(?:ead)?[\s>]|\p{Sc}|&(?:#(?:36|163|165|8364|x(?:24|a3|a5|20ac))|euro|pound|yen|dollar);/iu;

export const autoTables = (html: string) => {
  if (
    html.length > maxSourceLength ||
    !/<table[\s>]/iu.test(html) ||
    !hint.test(html) ||
    /<\/?mail-grid-/iu.test(html)
  ) {
    return;
  }

  let count = 0;

  for (const _tag of html.matchAll(/<[a-z]/giu)) {
    count += 1;

    if (count > maxElements) {
      return;
    }
  }

  const pending = [
    ...parseFragment(html, { sourceCodeLocationInfo: true }).childNodes,
  ];

  const edits: Edit[] = [];

  while (pending.length) {
    const node = pending.pop();

    if (node && "tagName" in node) {
      if (node.tagName === "table") {
        for (const edit of gridEdits(node)) {
          edits.push(edit);
        }
      }

      for (const child of node.childNodes) {
        pending.push(child);
      }
    }
  }

  if (!edits.length) {
    return;
  }

  const parts: string[] = [];
  let offset = 0;

  for (const edit of edits.toSorted((a, b) => a.start - b.start)) {
    if (edit.start < offset) {
      return;
    }

    parts.push(html.slice(offset, edit.start), edit.value);
    offset = edit.end;
  }

  parts.push(html.slice(offset));

  return { aliases, html: parts.join("") };
};
