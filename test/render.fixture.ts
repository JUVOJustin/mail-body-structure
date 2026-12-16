import type {
  BodyAttributes,
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
} from "../src/body.ts";

/**
 * A body rendered to email HTML and plain text. The body is a tree (`body`) or HTML that
 * `parseBodyHtml` reads first (`source`).
 * - `html`: the exact HTML; `contains`: fragments of it; `count`: how often a fragment occurs.
 * - `text`: the exact plain text.
 * - `textRoundTrip`: the plain text stays the same after the HTML is read again.
 * A body with tags or attributes that the renderer must drop is written as JSON, as an
 * authored JSON document would arrive.
 */
export interface RenderCase {
  name: string;
  body?: MailBodyDocument;
  source?: string;
  html?: string;
  contains?: readonly string[];
  count?: readonly [fragment: string, times: number];
  text?: string;
  textRoundTrip?: true;
}

const text = (value: string) => ({ type: "text", value }) satisfies BodyNode;

const el = (
  tag: BodyTag,
  children: BodyNode[] = [],
  attributes: BodyAttributes = {}
) => ({ attributes, children, tag, type: "element" }) satisfies BodyElement;

const document = (...children: BodyNode[]) =>
  ({ children, type: "document" }) satisfies MailBodyDocument;

const fromJson = (json: string) => {
  const body: MailBodyDocument = JSON.parse(json);

  return body;
};

const cell = (value: string, attributes?: BodyAttributes) =>
  el("td", [text(value)], attributes);

const row = (...cells: BodyNode[]) => el("tr", cells);

/** Rendering cases for trees and parsed HTML. */
export const renderCases: readonly RenderCase[] = [
  {
    body: document(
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
    ),
    html: '<p>See revision 2.</p><blockquote><p>The <em>first</em> draft</p><blockquote><img src="cid:sketch@example.test" alt="Pencil sketch" width="160" height="90"></blockquote></blockquote>',
    name: "a reply preserves quotation depth, inline emphasis and the dimensions of its CID image",
    text: "See revision 2.\n\n> The first draft\n>\n>> Pencil sketch",
  },
  {
    body: document(
      el("p", [text("Sample received.")]),
      el("signature", [text("-- "), el("br"), text("Orchard workshop")])
    ),
    contains: ['<div class="moz-signature">-- <br>Orchard workshop</div>'],
    name: "email HTML emits a recognizable signature wrapper and plain preserves one delimiter",
    text: "Sample received.\n\n-- \nOrchard workshop",
  },
  {
    contains: [
      '<table width="100%" cellspacing="0" border="0"><caption>Kiln readings</caption><thead><tr>',
      '<th rowspan="2" scope="col">Day</th><th colspan="2" scope="colgroup">Heat</th>',
      '<tbody><tr><th scope="row">Friday</th><td align="right">42</td><td align="center">57</td></tr>',
    ],
    name: "malformed table markup retains its caption, header groups, spans and alignment in both alternatives",
    source: [
      '<table border="0" cellspacing="0" width="100%"><caption>Kiln readings</caption>',
      '<thead><tr><th rowspan="2" scope="col">Day<th colspan="2" scope="colgroup">Heat',
      "<tr><th>Min<th>Max",
      '<tbody><tr><th scope="row">Friday<td align="right">42<td style="text-align: center">57</table>',
    ].join(""),
    text: "Kiln readings\nDay [2 rows] | Heat [2 columns]\n | Min | Max\nFriday | 42 | 57",
  },
  {
    contains: [
      '<td width="50%" valign="top">',
      '<table width="100%" role="presentation" cellpadding="10" cellspacing="0" border="0">',
      '<img src="cid:sketch@example.test" alt="Diagram" width="80" height="40">',
      '<table><tbody><tr><th scope="col">Month</th><th scope="col">Units</th>',
      '<td width="50%">June</td><td width="50%">8</td>',
    ],
    count: ['role="presentation"', 3],
    name: "a two-column newsletter retains layout attributes and renders its nested data table in reading order",
    source: [
      '<table border="0" cellspacing="0" cellpadding="0" width="600"><tr>',
      '<td valign="top" width="50%"><table border="0" cellpadding="10" cellspacing="0" width="100%"><tr><td><img alt="Diagram" src="cid:sketch@example.test" style="width: 80px; height: 40px"></td></tr><tr><td><h2>News</h2></td></tr></table></td>',
      '<td width="50%"><table role="none"><tr><td><h2>Figures</h2><table><tr><th scope="col">Month</th><th scope="col">Units</th></tr><tr><td width="50%">June</td><td width="50%">8</td></tr></table></td></tr></table></td>',
      "</tr></table>",
    ].join(""),
    text: "Diagram\n\nNews\n\nFigures\n\nMonth | Units\nJune | 8",
  },
  {
    body: document(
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
    ),
    contains: [
      '<a href="mailto:nora@example.test">@Nora</a>',
      'href="https://example.test/x?a=1&amp;b=2"',
    ],
    name: "portable contact links retain the visible label and mailbox without depending on a client",
    text: "Ask @Nora <nora@example.test> or see the schedule <https://example.test/x?a=1&b=2>.",
  },
  {
    body: fromJson(
      String.raw`{"children":[{"attributes":{},"children":[{"type":"text","value":"unexpected"}],"tag":"script","type":"element"},{"attributes":{},"children":[{"type":"text","value":"<img> & "},{"attributes":{"href":"file:///local-path","onclick":"bad"},"children":[{"type":"text","value":"keep the label"}],"tag":"a","type":"element"},{"attributes":{"alt":"\"<bad>\"","src":"data:text/html,test"},"children":[],"tag":"img","type":"element"},{"attributes":{"alt":"\"quotes\"","height":12,"src":"cid:photo@example.test","width":"120\" onload=\"bad"},"children":[],"tag":"img","type":"element"}],"tag":"p","type":"element"},{"attributes":{},"children":[{"attributes":{},"children":[{"attributes":{"colSpan":2,"rowSpan":999999,"scope":"col\" data-x=\"bad"},"children":[{"type":"text","value":"Column"}],"tag":"th","type":"element"}],"tag":"tr","type":"element"}],"tag":"table","type":"element"}],"type":"document"}`
    ),
    html: '<p>&lt;img&gt; &amp; keep the label"&lt;bad&gt;"<img src="cid:photo@example.test" alt="&quot;quotes&quot;" height="12"></p><table><tr><th colspan="2">Column</th></tr></table>',
    name: "only permitted tags, destinations and attributes are emitted from an authored JSON document",
  },
  {
    body: document(
      el(
        "ol",
        [
          el("li", [text("Cure"), el("ul", [el("li", [text("Wait")])])]),
          el("li", [text("Glaze")]),
        ],
        { start: 3 }
      ),
      el("pre", [el("code", [text("  a\n\n\nb  ")])])
    ),
    name: "numbered and nested lists preserve their order and preformatted runs preserve whitespace",
    text: "3. Cure\n   - Wait\n4. Glaze\n\n  a\n\n\nb  ",
  },
  {
    body: document(
      el("table", [
        el("thead", [row(cell("SKU"), cell("Qty"), cell("Price"))]),
        el("tbody", [
          row(cell("A1"), cell("7", { rowSpan: 0 }), cell("10")),
          row(cell("B2"), cell("20")),
        ]),
        el("tbody", [row(cell("C3"), cell("2"), cell("30"))]),
      ])
    ),
    name: "merged cells keep later values under the right column and stop at row group boundaries",
    text: "SKU | Qty | Price\nA1 | 7 [remaining rows] | 10\nB2 |  | 20\nC3 | 2 | 30",
  },
  {
    body: document(
      el("table", [
        el("tr", [
          el("td", [text("Wide")], { colSpan: 1000 }),
          el("td", [text("Last")]),
        ]),
      ])
    ),
    name: "a wide merged range has bounded plaintext output",
    text: "Wide [1000 columns] | [999 empty columns] | Last",
  },
  {
    body: document(
      el("p", [
        el("img", [], { src: "cid:meaningful@example.test" }),
        text("Visible"),
        el("img", [], { alt: "", src: "cid:decorative@example.test" }),
      ])
    ),
    name: "missing and intentionally empty image descriptions preserve their plaintext fallbacks after an HTML round trip",
    text: "[image]Visible",
    textRoundTrip: true,
  },
  {
    body: document(el("pre", [text("\n  red\n  green")])),
    name: "leading line feeds in preformatted HTML survive another parser pass",
    textRoundTrip: true,
  },
  {
    body: fromJson(
      String.raw`{"children":[{"attributes":{"border":0,"cellPadding":10,"cellSpacing":0,"role":"presentation"},"children":[{"attributes":{},"children":[{"attributes":{"vAlign":"top","width":"50%"},"children":[{"attributes":{"align":"right"},"children":[{"type":"text","value":"Column"}],"tag":"p","type":"element"}],"tag":"td","type":"element"},{"attributes":{"vAlign":"whitespace","width":"relative"},"children":[{"type":"text","value":"Second"}],"tag":"td","type":"element"}],"tag":"tr","type":"element"}],"tag":"table","type":"element"}],"type":"document"}`
    ),
    contains: [
      'role="presentation" cellpadding="10" cellspacing="0" border="0"',
      '<td width="50%" valign="top"><p align="right">Column</p></td><td>Second</td>',
    ],
    name: "legacy table layout attributes retain only validated dimensions, spacing and alignment",
  },
];
