import { expect, test } from "vitest";

import { parseBodyHtml } from "../src/body-html.ts";
import { renderMailBody } from "../src/body-render.ts";

const text = (value) => ({ type: "text", value });

const el = (tag, children = [], attributes = {}) => ({
  attributes,
  children,
  tag,
  type: "element",
});

const document = (...children) => ({ children, type: "document" });
const asText = (body) => renderMailBody(body, { format: "text" });

test("a reply preserves quotation depth, inline emphasis and the dimensions of its CID image", () => {
  const reply = document(
    el("p", [text("See revision 2.")]),
    el("blockquote", [
      el("p", [text("The "), el("em", [text("first")]), text(" draft")]),
      el("blockquote", [
        el("img", [], {
          alt: "Pencil sketch",
          height: 90,
          src: "cid:sketch@example.test",
          width: 160,
        }),
      ]),
    ])
  );

  expect(renderMailBody(reply)).toBe(
    '<p>See revision 2.</p><blockquote><p>The <em>first</em> draft</p><blockquote><img src="cid:sketch@example.test" alt="Pencil sketch" width="160" height="90"></blockquote></blockquote>'
  );
  expect(asText(reply)).toBe(
    "See revision 2.\n\n> The first draft\n>\n>> Pencil sketch"
  );
});

test("email HTML emits the selected signature wrapper and plain preserves one delimiter", () => {
  const message = document(
    el("p", [text("Sample received.")]),
    el("signature", [text("-- "), el("br"), text("Orchard workshop")])
  );

  expect(renderMailBody(message)).toContain(
    '<div class="moz-signature">-- <br>Orchard workshop</div>'
  );
  expect(
    renderMailBody(message, { flavor: "microsoft", format: "html" })
  ).toContain('<div id="Signature">-- <br>Orchard workshop</div>');
  expect(renderMailBody(message, { flavor: "gmail" })).toContain(
    '<div class="gmail_signature" data-smartmail="gmail_signature">-- <br>Orchard workshop</div>'
  );
  expect(asText(message)).toBe("Sample received.\n\n-- \nOrchard workshop");
});

test("malformed table markup retains its caption, header groups, spans and alignment in both alternatives", () => {
  const grid = parseBodyHtml(
    [
      '<table border="0" cellspacing="0" width="100%"><caption>Kiln readings</caption>',
      '<thead><tr><th rowspan="2" scope="col">Day<th colspan="2" scope="colgroup">Heat',
      "<tr><th>Min<th>Max",
      '<tbody><tr><th scope="row">Friday<td align="right">42<td style="text-align: center">57</table>',
    ].join("")
  );

  const html = renderMailBody(grid);
  expect(html).toContain(
    '<table width="100%" cellspacing="0" border="0"><caption>Kiln readings</caption><thead><tr>'
  );
  expect(html).toContain(
    '<th rowspan="2" scope="col">Day</th><th colspan="2" scope="colgroup">Heat</th>'
  );
  expect(html).toContain(
    '<tbody><tr><th scope="row">Friday</th><td align="right">42</td><td align="center">57</td></tr>'
  );
  expect(asText(grid)).toBe(
    "Kiln readings\nDay [2 rows] | Heat [2 columns]\n | Min | Max\nFriday | 42 | 57"
  );
});

test("a two-column newsletter retains layout attributes and renders its nested data table in reading order", () => {
  // Synthetic layout following Mailchimp's documented per-column nested tables.
  const source = [
    '<table border="0" cellspacing="0" cellpadding="0" width="600"><tr>',
    '<td valign="top" width="50%"><table border="0" cellpadding="10" cellspacing="0" width="100%"><tr><td><img alt="Diagram" src="cid:sketch@example.test" style="width: 80px; height: 40px"></td></tr><tr><td><h2>News</h2></td></tr></table></td>',
    '<td width="50%"><table role="none"><tr><td><h2>Figures</h2><table><tr><th scope="col">Month</th><th scope="col">Units</th></tr><tr><td width="50%">June</td><td width="50%">8</td></tr></table></td></tr></table></td>',
    "</tr></table>",
  ].join("");

  const body = parseBodyHtml(source);
  const html = renderMailBody(body);
  expect(html.match(/role="presentation"/gu)).toHaveLength(3);
  expect(html).toContain('<td width="50%" valign="top">');
  expect(html).toContain(
    '<table width="100%" role="presentation" cellpadding="10" cellspacing="0" border="0">'
  );
  expect(html).toContain(
    '<img src="cid:sketch@example.test" alt="Diagram" width="80" height="40">'
  );
  expect(html).toContain(
    '<table><tbody><tr><th scope="col">Month</th><th scope="col">Units</th>'
  );
  expect(html).toContain('<td width="50%">June</td><td width="50%">8</td>');
  expect(asText(body)).toBe(
    "Diagram\n\nNews\n\nFigures\n\nMonth | Units\nJune | 8"
  );
});

test("portable contact links retain the visible label and mailbox without depending on a client", () => {
  const body = document(
    el("p", [
      text("Ask "),
      el("a", [text("@Nora")], {
        mention: { address: "nora@example.test", kind: "mailbox" },
      }),
      text(" or see "),
      el("a", [text("the schedule")], {
        href: "https://example.test/x?a=1&b=2",
      }),
      text("."),
    ])
  );

  const html = renderMailBody(body);
  expect(html).toContain('<a href="mailto:nora@example.test">@Nora</a>');
  expect(html).toContain('href="https://example.test/x?a=1&amp;b=2"');
  expect(renderMailBody(body, { flavor: "gmail" })).toBe(html);
  expect(renderMailBody(body, { flavor: "microsoft" })).toBe(html);
  expect(asText(body)).toBe(
    "Ask @Nora <nora@example.test> or see the schedule <https://example.test/x?a=1&b=2>."
  );
});

test("only permitted tags, destinations and attributes are emitted from an authored JSON document", () => {
  const body = document(
    el("script", [text("unexpected")]),
    el("p", [
      text("<img> & "),
      el("a", [text("keep the label")], {
        href: "file:///local-path",
        onclick: "bad",
      }),
      el("img", [], { alt: '"<bad>"', src: "data:text/html,test" }),
      el("img", [], {
        alt: '"quotes"',
        height: 12,
        src: "cid:photo@example.test",
        width: '120" onload="bad',
      }),
    ]),
    el("table", [
      el("tr", [
        el("th", [text("Column")], {
          colSpan: 2,
          rowSpan: 999_999,
          scope: 'col" data-x="bad',
        }),
      ]),
    ])
  );

  expect(renderMailBody(body)).toBe(
    '<p>&lt;img&gt; &amp; keep the label"&lt;bad&gt;"<img src="cid:photo@example.test" alt="&quot;quotes&quot;" height="12"></p><table><tr><th colspan="2">Column</th></tr></table>'
  );
});

test("numbered and nested lists preserve their order and preformatted runs preserve whitespace", () => {
  const body = document(
    el(
      "ol",
      [
        el("li", [text("Cure"), el("ul", [el("li", [text("Wait")])])]),
        el("li", [text("Glaze")]),
      ],
      { start: 3 }
    ),
    el("pre", [el("code", [text("  a\n\n\nb  ")])])
  );

  expect(asText(body)).toBe("3. Cure\n   - Wait\n4. Glaze\n\n  a\n\n\nb  ");
});

test("merged cells keep later values under the right column and stop at row group boundaries", () => {
  const cell = (value, attrs) => el("td", [text(value)], attrs);
  const row = (...cells) => el("tr", cells);

  const body = document(
    el("table", [
      el("thead", [row(cell("SKU"), cell("Qty"), cell("Price"))]),
      el("tbody", [
        row(cell("A1"), cell("7", { rowSpan: 0 }), cell("10")),
        row(cell("B2"), cell("20")),
      ]),
      el("tbody", [row(cell("C3"), cell("2"), cell("30"))]),
    ])
  );

  expect(asText(body)).toBe(
    "SKU | Qty | Price\nA1 | 7 [remaining rows] | 10\nB2 |  | 20\nC3 | 2 | 30"
  );
});

test("a wide merged range has bounded plaintext output", () => {
  const body = document(
    el("table", [
      el("tr", [
        el("td", [text("Wide")], { colSpan: 1000 }),
        el("td", [text("Last")]),
      ]),
    ])
  );

  expect(asText(body)).toBe("Wide [1000 columns] | [999 empty columns] | Last");
});

test("missing and intentionally empty image descriptions preserve their plaintext fallbacks after an HTML round trip", () => {
  const body = document(
    el("p", [
      el("img", [], { src: "cid:meaningful@example.test" }),
      text("Visible"),
      el("img", [], { alt: "", src: "cid:decorative@example.test" }),
    ])
  );

  expect(asText(body)).toBe("[image]Visible");
  expect(asText(parseBodyHtml(renderMailBody(body)))).toBe(asText(body));
});

test("leading line feeds in preformatted HTML survive another parser pass", () => {
  const body = document(el("pre", [text("\n  red\n  green")]));
  expect(asText(parseBodyHtml(renderMailBody(body)))).toBe(asText(body));
});

test("legacy table layout attributes retain only validated dimensions, spacing and alignment", () => {
  const body = document(
    el(
      "table",
      [
        el("tr", [
          el("td", [el("p", [text("Column")], { align: "right" })], {
            vAlign: "top",
            width: "50%",
          }),
          el("td", [text("Second")], {
            vAlign: "whitespace",
            width: "relative",
          }),
        ]),
      ],
      { border: 0, cellPadding: 10, cellSpacing: 0, role: "presentation" }
    )
  );

  const html = renderMailBody(body);
  expect(html).toContain(
    'role="presentation" cellpadding="10" cellspacing="0" border="0"'
  );
  expect(html).toContain(
    '<td width="50%" valign="top"><p align="right">Column</p></td><td>Second</td>'
  );
});
