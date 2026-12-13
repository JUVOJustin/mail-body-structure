import { marked } from "marked";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { expect, test } from "vitest";

import { htmlMailMarkdown } from "../src/markdown.ts";

const wrapper = (content: string) =>
  `<table role="presentation"><tr><td>${content}</td></tr></table>`;

const flatten: (node: DefaultTreeAdapterTypes.Node) => string = (node) => {
  if ("value" in node) {
    return node.value;
  }

  return "childNodes" in node ? node.childNodes.map(flatten).join(" ") : "";
};

const visible = (html: string) =>
  flatten(parseFragment(html)).replaceAll(/\s+/gu, " ").trim();

const layouts = [
  {
    html: `<table><tr><th>${wrapper("Spring collection")}</th><th>${wrapper("Autumn collection")}</th></tr></table>`,
    name: "responsive columns built with header cells",
  },
  {
    html: `<table>${["News", "Contact", "Events"]
      .map(
        (item) =>
          `<tr><td><img alt="" src="https://icons.example/${item}"></td><td><a href="https://portal.example/${item}">${item}</a></td></tr>`
      )
      .join("")}</table>`,
    name: "a repeated icon and link directory",
  },
  {
    html: `<table>${["Spring", "Summer", "Autumn"]
      .map(
        (item) =>
          `<tr><td><a href="https://offers.example/${item}">${item}</a></td><td>$ 12</td></tr>`
      )
      .join("")}</table>`,
    name: "promotions with a price beside each button",
  },
];

test.each(layouts)(
  "keeps $name in reading order without a grid",
  ({ html }) => {
    const rendered = marked.parse(htmlMailMarkdown(wrapper(html)), {
      async: false,
    });

    expect(rendered).not.toContain("<table");
    expect(visible(rendered)).toBe(visible(html));
  }
);

const reports = [
  {
    html: '<tr><th scope="col">Route</th><th scope="col">Stops</th></tr><tr><td>West</td><td>12</td></tr>',
    name: "one report row with scoped column headers",
  },
  {
    html: "<tr><th>Season</th><th>Venue</th><th>Theme</th></tr><tr><td>2030</td><td>West</td><td>Design</td></tr><tr><td>2030</td><td>East</td><td>Art</td></tr>",
    name: "text columns with a repeated year and no thead",
  },
  {
    html: "<tr><th><p>Material</p></th><th><p>Cost</p></th></tr><tr><td><span>Oak</span></td><td><span>18,00 €</span></td></tr><tr><td><p>Sum</p></td><td><p>18,00 €</p></td></tr>",
    name: "receipt with paragraphs in header and total cells",
  },
  {
    html: "<tr><td>Oak</td><td>$ 12.50</td></tr><tr><td>Pine</td><td>$ 6.00</td></tr><tr><td>Sum</td><td>$ 18.50</td></tr>",
    name: "line items without a header row",
  },
];

test.each(reports)(
  "keeps the data grid and all values in $name",
  ({ html }) => {
    const source = wrapper(`<p>Before</p><table>${html}</table><p>After</p>`);
    const rendered = marked.parse(htmlMailMarkdown(source), { async: false });
    expect(rendered.match(/<table>/gu)).toHaveLength(1);
    expect(visible(rendered)).toBe(visible(source));
    const headerless = !html.includes("<th");
    const originalRows = html.match(/<tr>/gu)?.length ?? 0;
    expect(rendered.match(/<tr>/gu)).toHaveLength(
      originalRows + Number(headerless)
    );

    if (headerless) {
      expect(rendered).toContain("<td>Oak</td>");
    }
  }
);

const sample =
  "<table><tr><th>Plan</th><th>Seats</th></tr><tr><td>Basic</td><td>7</td></tr></table>";

test("table options are independent of other layout blocks and respect explicit overrides", () => {
  const flat = "Plan\n\nSeats\n\nBasic\n\n7";
  const single = "<table><tr><td>Banner</td></tr></table>";
  expect(htmlMailMarkdown(sample, { tables: "flatten" })).toBe(flat);
  expect(
    htmlMailMarkdown(sample, { layoutBlocks: false, tables: "flatten" })
  ).toBe(flat);
  expect(htmlMailMarkdown(single, { tables: "preserve" })).toBe(
    htmlMailMarkdown(single, { layoutBlocks: false })
  );
  expect(
    htmlMailMarkdown(single, { layoutBlocks: false, tables: "auto" })
  ).toBe("Banner");
  expect(htmlMailMarkdown(sample, { tagOverrides: { td: "span" } })).toBe(
    "Plan\n\nSeats\n\nBasic7"
  );
});

test("only inert columns disappear and empty total cells keep their positions", () => {
  const html = `<table><thead><tr><th></th><th>Group</th><th>Open<br>items</th><th>Count</th></tr></thead>
  <tbody><tr><td><span style="background:red"></span></td><td>A | B</td><td><a href="https://queue.example">New</a></td><td>6</td></tr>
  <tr><td></td><td></td><td>Total</td><td>6</td></tr></tbody></table>`;

  const result = htmlMailMarkdown(html);
  expect(result).toBe(
    [
      "| Group | Open items | Count |",
      "| --- | --- | --- |",
      "| A \\| B | [New](https://queue.example) | 6 |",
      "|  | Total | 6 |",
    ].join("\n")
  );
  expect(
    htmlMailMarkdown(
      html.replace('<span style="background:red"></span>', "Important")
    )
  ).toContain("Important");
});

test("a quoted report keeps its breaks, link warnings and resolved images inside the quote", () => {
  const html = `<blockquote>${wrapper(sample.replace("Basic", '<img src="cid:i" alt="Logo"> Basic<br><a href="https://b.example">a.example</a>'))}</blockquote>`;

  const result = htmlMailMarkdown(html, {
    contentImage: () => "/asset",
    suspiciousLinks: "mark",
  });

  expect(result.split("\n").every((line) => line.startsWith("> |"))).toBe(true);
  expect(result).toContain(
    '![Logo](/asset) Basic · [a.example](https://b.example "mail:host-mismatch")'
  );
});

test.each([
  sample.replace("<table>", '<table role="presentation">'),
  sample.replace("<th>", '<th scope="row">'),
  sample.replace("<td>", '<td colspan="2">'),
  sample.replace("<td>Basic", "<td hidden>Basic"),
  sample.replace("Basic", '<a href="https://test.example/a|b">Basic</a>'),
  sample.replace("7", "<a href='https://test.example'>Next</a>"),
  sample.replace("7", "<ul><li>Seven</li></ul>"),
  "<table><tr><td>A</td><td>$ 5</td></tr><tr><td>B</td><td>8 €</td></tr><tr><td>C</td><td>$ 7</td></tr></table>",
])("leaves ambiguous or irregular grids as paragraphs (%#)", (html) => {
  expect(htmlMailMarkdown(html)).toBe(
    htmlMailMarkdown(html, { tables: "flatten" })
  );
});

test("multiple reports stay separate from a purely visual bar chart", () => {
  const bar = '<table><tr><td style="height:5px"></td></tr></table>';
  const chart = `<table><tr><td>${bar}</td><td>${bar}</td></tr><tr><td>Mon</td><td>Tue</td></tr></table>`;
  const result = htmlMailMarkdown(wrapper(sample + chart + sample));
  expect(result).toBe(
    [htmlMailMarkdown(sample), "Mon", "Tue", htmlMailMarkdown(sample)].join(
      "\n\n"
    )
  );
});

test("bounds table analysis while keeping the text in deeply nested layouts", () => {
  const html =
    "<table><tr><td>".repeat(7000) + sample + "</td></tr></table>".repeat(7000);

  expect(htmlMailMarkdown(html)).toBe("Plan Seats\n\nBasic 7");
});
