import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { marked } from "marked";
import { parse } from "parse5";

// Offline corpus and expected results are documented in docs/table-eval.md.
const [directory, modulePath = "dist/markdown.js"] = process.argv.slice(2);

if (!directory) {
  throw new Error("Provide the directory of template repositories.");
}

const { htmlMailMarkdown } = await import(
  pathToFileURL(path.resolve(modulePath)).href
);

const collections = [
  ["email-blueprints/**/*.html", 44, ["transactional_tabular.html"]],
  ["Cerberus/cerberus-*.html", 3, []],
  [
    "postmark-templates/templates-inlined/basic-full/*/content.html",
    11,
    ["/invoice/", "/receipt/"],
  ],
  [
    "transactional-email-templates/templates/inlined/*.html",
    3,
    ["billing.html"],
  ],
];

const populate = (html) =>
  html
    .replaceAll(
      /\{\{#each (?:invoice|receipt)_details\}\}(?<items>[\s\S]*?)\{\{\/each\}\}/gu,
      (_, row) =>
        ["$ 14.00", "$ 23.00"]
          .map((amount, index) =>
            row
              .replace("{{description}}", `Plan ${index}`)
              .replace("{{amount}}", amount)
          )
          .join("")
    )
    .replaceAll("{{total}}", "$ 37.00");

const walk = (node) => [node, ...(node.childNodes ?? []).flatMap(walk)];

const text = (node) =>
  walk(node)
    .map((child) => child.value ?? "")
    .join("")
    .trim()
    .replaceAll(/\s+/gu, " ");

const rows = (table) =>
  walk(table)
    .filter((node) => node.tagName === "tr")
    .map((row) =>
      row.childNodes
        .filter((cell) => cell.tagName === "th" || cell.tagName === "td")
        .map(text)
    );

const grids = (html) =>
  walk(parse(html)).filter((node) => node.tagName === "table");

const expectedGrid = (tables) => {
  const candidates = tables.filter(
    (table) =>
      walk(table).filter((node) => node.tagName === "table").length === 1 &&
      rows(table).filter((row) => row.length > 1).length >= 2
  );

  if (candidates.length !== 1) {
    throw new Error("Check the source data grid before scoring this template.");
  }

  const [grid] = candidates;

  return {
    cells: rows(grid),
    hasHeader: walk(grid).some((cell) => cell.tagName === "th"),
  };
};

const score = {
  changed: 0,
  exact: 0,
  expected: 0,
  layoutsAsGrids: 0,
  missing: 0,
  tables: 0,
  templates: 0,
};

for (const [pattern, count, reports] of collections) {
  const files = globSync(pattern, { cwd: directory });

  if (files.length !== count) {
    throw new Error(
      `Expected ${count} files matching ${pattern}, received ${files.length}.`
    );
  }

  for (const file of files) {
    const html = populate(readFileSync(path.join(directory, file), "utf-8"));
    const tables = grids(html);

    const report = reports.some((part) =>
      file.split(path.sep).join("/").includes(part)
    );

    const actual = grids(marked.parse(htmlMailMarkdown(html)));
    score.templates += 1;
    score.tables += tables.length;

    if (!report) {
      score.layoutsAsGrids += actual.length;
      continue;
    }

    score.expected += 1;
    const expected = expectedGrid(tables);

    if (!actual.length) {
      score.missing += 1;
      continue;
    }

    score.layoutsAsGrids += actual.length - 1;

    const matches = actual.some((table) => {
      const result = rows(table);

      if (!expected.hasHeader) {
        if (
          result[0]?.length !== expected.cells[0].length ||
          result[0].some(Boolean)
        ) {
          return false;
        }

        result.shift();
      }

      return isDeepStrictEqual(result, expected.cells);
    });

    if (matches) {
      score.exact += 1;
    } else {
      score.changed += 1;
    }
  }
}

if (score.expected !== 4) {
  throw new Error("The set of report templates changed.");
}

process.stdout.write(`${JSON.stringify(score)}\n`);
