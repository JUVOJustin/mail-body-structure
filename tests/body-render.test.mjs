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

test("captions, grouped headers, row labels and merged cells survive structured table rendering", () => {
  const grid = document(
    el("table", [
      el("caption", [text("Kiln readings")]),
      el("thead", [
        el("tr", [
          el("th", [text("Day")], { rowSpan: 2, scope: "col" }),
          el("th", [text("Heat")], { colSpan: 2, scope: "colgroup" }),
        ]),
        el("tr", [el("th", [text("Min")]), el("th", [text("Max")])]),
      ]),
      el("tbody", [
        el("tr", [
          el("th", [text("Friday")], { scope: "row" }),
          el("td", [text("42")]),
          el("td", [text("57")]),
        ]),
      ]),
    ])
  );

  const html = renderMailBody(grid);
  expect(html).toContain("<caption>Kiln readings</caption><thead><tr>");
  expect(html).toContain(
    '<th rowspan="2" scope="col">Day</th><th colspan="2" scope="colgroup">Heat</th>'
  );
  expect(html).toContain(
    '<tbody><tr><th scope="row">Friday</th><td>42</td><td>57</td></tr>'
  );
  expect(asText(grid)).toBe(
    "Kiln readings\nDay [2 rows] | Heat [2 columns]\n | Min | Max\nFriday | 42 | 57"
  );
});

test("a two-column newsletter reads in source order and keeps a nested data table intelligible", () => {
  const cell = (...items) => el("td", items, { width: "50%" });
  const data = el("table", [el("tr", [cell(text("North")), cell(text("12"))])]);

  const column = (...items) =>
    el(
      "table",
      items.map((item) => el("tr", [cell(item)])),
      { role: "presentation", width: "100%" }
    );

  const body = document(
    el(
      "table",
      [
        el("tbody", [
          el("tr", [
            cell(column(el("h2", [text("This week")]), data)),
            cell(
              column(
                el("h2", [text("Next week")]),
                el("p", [text("Bookings open")])
              )
            ),
          ]),
        ]),
      ],
      { role: "presentation", width: 600 }
    )
  );

  expect(renderMailBody(body).match(/role="presentation"/gu)).toHaveLength(3);
  expect(renderMailBody(body)).toContain(
    '<td width="50%">North</td><td width="50%">12</td>'
  );
  expect(asText(body)).toBe(
    "This week\n\nNorth | 12\n\nNext week\n\nBookings open"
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
