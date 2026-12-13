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
  "o:p",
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

const unsupported = (child: Element) =>
  !inline.has(child.tagName) ||
  hidden(child) ||
  child.attrs.some((a) => a.value.includes("|"));

const strongTag = (node: Element) =>
  node.tagName === "b" || node.tagName === "strong";

const complexCell = (node: Element) =>
  hidden(node) ||
  ["rowspan", "colspan"].some((name) => Number(attr(node, name) ?? 1) !== 1);

const readCell = (node: Element) => {
  if (complexCell(node)) {
    return;
  }

  const pending = node.childNodes
    .toReversed()
    .map((child) => ({ child, strong: false }));

  let bold = true;
  let emphasis = false;
  const breaks: Element[] = [];
  let plain = true;
  let decorative = node.attrs.every((a) => decoration.has(a.name));
  const parts: string[] = [];

  while (pending.length) {
    const item = pending.pop();

    if (!item) {
      continue;
    }

    const { child, strong } = item;

    if ("value" in child) {
      parts.push(child.value);

      if (child.value.trim()) {
        bold &&= strong;
        emphasis ||= strong;
      }
    } else if ("tagName" in child) {
      if (unsupported(child)) {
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
        pending.push({
          child: nested,
          strong: strong || strongTag(child),
        });
      }
    }
  }

  const text = parts.join(" ").trim().replaceAll(/\s+/gu, " ");

  if (text.includes("|") && /https?:|www\.|@/iu.test(text)) {
    return;
  }

  return {
    bold,
    emphasis,
    breaks,
    decorative: decorative && !text,
    node,
    plain,
    text,
  };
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

  const emphasized =
    inHead &&
    full.length >= 2 &&
    labels.every((c) => c.plain && c.bold) &&
    full.every((row) => row.some((c) => c.plain && !c.bold));

  if (defined || numeric || repeated || emphasized) {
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

const office = /\bMsoNormal\b/iu;
const symbol = /[\uE000-\uF8FF]$/u;

const officeParagraph = (node: Element) =>
  node.tagName === "p" &&
  office.test(attr(node, "class") ?? "") &&
  !hidden(node);

const field = (node: Element) => {
  if (!officeParagraph(node)) {
    return;
  }

  const cell = readCell(node);

  if (
    !cell?.plain ||
    cell.breaks.length ||
    !cell.text ||
    cell.text.length > 512 ||
    cell.text.includes("|")
  ) {
    return;
  }

  if (symbol.test(cell.text) && cell.emphasis) {
    return { kind: "title", cell };
  }

  if (cell.bold && cell.text.length <= 80) {
    return { kind: "label", cell };
  }

  if (!cell.emphasis) {
    return { kind: "value", cell };
  }
};

interface Pair {
  label: Cell;
  value?: Cell;
}

const reportEdit = (pairs: Pair[], html: string) => {
  const content = (cell?: Cell) => {
    const loc = cell?.node.sourceCodeLocation;

    return loc?.startTag && loc.endTag
      ? html.slice(loc.startTag.endOffset, loc.endTag.startOffset)
      : "";
  };

  const first = pairs[0].label.node.sourceCodeLocation;
  const last = pairs.at(-1);
  const end = (last?.value ?? last?.label)?.node.sourceCodeLocation;

  if (
    !first ||
    !end?.endTag ||
    pairs.some(
      ({ label, value }) => !content(label) || (value && !content(value))
    )
  ) {
    return;
  }

  const rows = pairs.map(
    ({ label, value }) =>
      `<mail-grid-tr><mail-grid-td>${content(label)}</mail-grid-td><mail-grid-td>${content(value)}</mail-grid-td></mail-grid-tr>`
  );

  return {
    start: first.startOffset,
    end: end.endOffset,
    value: `<mail-grid-table><mail-grid-tr><mail-grid-th></mail-grid-th><mail-grid-th></mail-grid-th></mail-grid-tr>${rows.join("")}</mail-grid-table>`,
  };
};

// A report consists of adjacent groups with marked titles and fully bold labels.
// An absent value ends at the next label, never at the next nonempty value.
const reportEdits = (
  parent: Element | DefaultTreeAdapterTypes.DocumentFragment,
  html: string
) => {
  const groups: Pair[][] = [];
  let group: Pair[] | undefined;

  for (const node of parent.childNodes) {
    if ("value" in node && !node.value.trim()) {
      continue;
    }

    const row = "tagName" in node ? field(node) : undefined;

    if (row?.kind === "title") {
      group = [];
      groups.push(group);
    } else if (group) {
      const last = group.at(-1);

      if (row?.kind === "label") {
        group.push({ label: row.cell });
      } else if (row?.kind === "value" && last && !last.value) {
        last.value = row.cell;
      } else {
        break;
      }
    }
  }

  if (
    groups.length < 2 ||
    groups.some(
      (g) =>
        g.length < 4 || g.filter((pair) => pair.value).length < g.length * 0.75
    )
  ) {
    return [];
  }

  const edits = groups.map((g) => reportEdit(g, html));

  return edits.every((e) => e !== undefined) ? edits : [];
};

const preStyle =
  /(?:^|;)\s*white-space\s*:\s*pre(?:-wrap)?\s*(?:!important\s*)?(?:;|$)/iu;

const monoStyle =
  /(?:^|;)\s*font-family\s*:[^;]*\b(?:monospace|consolas|courier(?: new)?|menlo)\b/iu;

const technical =
  /(?:\(\)|=>|[{};][ \t]*$|^[ \t]*(?:at |[$>] |Traceback |Error:))/mu;

const preEdits = (node: Element) => {
  const style = attr(node, "style") ?? "";
  const loc = node.sourceCodeLocation;

  if (
    !loc?.startTag ||
    !loc.endTag ||
    (!preStyle.test(style) && !monoStyle.test(style))
  ) {
    return [];
  }

  let text = "";

  for (const child of node.childNodes) {
    if ("value" in child) {
      text += child.value;
    } else if ("tagName" in child && child.tagName === "br") {
      text += "\n";
    } else {
      return [];
    }
  }

  if (
    !text.includes("\n") ||
    /(?:https?:\/\/|@|^ *>|^-- $)/imu.test(text) ||
    (/white-space\s*:\s*pre-wrap/iu.test(style) &&
      !/(?:\n[ \t]+\S|\S[ \t]{2,}\S)/u.test(text)) ||
    (!preStyle.test(style) &&
      !(technical.test(text) && /\n[ \t]+\S/u.test(text)))
  ) {
    return [];
  }

  return [loc.startTag, loc.endTag].map((tag, i) => {
    const start = tag.startOffset + i + 1;

    return { start, end: start + node.tagName.length, value: "pre" };
  });
};

const tooLarge = (html: string) => {
  let count = 0;

  for (const _tag of html.matchAll(/<[a-z]/giu)) {
    count += 1;

    if (count > maxElements) {
      return true;
    }
  }

  return false;
};

const protectedElement = (node: Element) =>
  ["blockquote", "table", "pre", "code"].includes(node.tagName) ||
  hidden(node) ||
  /signature|gmail_quote|divRplyFwdMsg/iu.test(
    `${attr(node, "class") ?? ""} ${attr(node, "id") ?? ""}`
  );

const blockEdits = (
  html: string,
  { reports, grids, pre }: { reports: boolean; grids: boolean; pre: boolean }
) => {
  const root = parseFragment(html, { sourceCodeLocationInfo: true });

  const pending = root.childNodes.map((node) => ({
    node,
    protectedBlock: false,
  }));

  const edits: Edit[] = [];

  if (reports) {
    edits.push(...reportEdits(root, html));
  }

  while (pending.length) {
    const item = pending.pop();

    if (!item) {
      continue;
    }

    const { node, protectedBlock } = item;

    if ("tagName" in node) {
      if (grids && node.tagName === "table") {
        for (const edit of gridEdits(node)) {
          edits.push(edit);
        }
      }

      const blocked = protectedBlock || protectedElement(node);

      if (!blocked && reports && node.tagName === "div") {
        edits.push(...reportEdits(node, html));
      }

      if (!blocked && pre && ["div", "p"].includes(node.tagName)) {
        edits.push(...preEdits(node));
      }

      for (const child of node.childNodes) {
        pending.push({ node: child, protectedBlock: blocked });
      }
    }
  }

  return edits;
};

export const prepareBlocks = (
  html: string,
  tables: boolean,
  styled: boolean
) => {
  if (html.length > maxSourceLength) {
    return;
  }

  const reports =
    tables &&
    office.test(html) &&
    /[\uE000-\uF8FF]|&#(?:x[ef]|[56]\d{4};)/iu.test(html);

  const grids = tables && /<table[\s>]/iu.test(html) && hint.test(html);

  const pre =
    styled &&
    /(?:white-space\s*:\s*pre|font-family\s*:[^;<>]{0,256}\b(?:monospace|consolas|courier|menlo)\b)/iu.test(
      html
    );

  if (!(reports || grids || pre) || /<\/?mail-grid-/iu.test(html)) {
    return;
  }

  if (tooLarge(html)) {
    return;
  }

  const edits = blockEdits(html, { reports, grids, pre });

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
