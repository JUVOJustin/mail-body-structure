import { Lexer, marked } from "marked";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import {
  contentId,
  htmlMailMarkdown,
  isSafeMarkdown,
  joinPreformattedLines,
  removeFillerRuns,
  textMailMarkdown,
} from "../src/markdown.ts";
import { cases } from "./markdown.fixture.ts";
import type { MarkdownCase } from "./markdown.fixture.ts";
import {
  gapMessage,
  gapState,
  preparedPaths,
  renderedMarkdown,
} from "./sections.test-utils.ts";

const convert = ({ input, options, source }: MarkdownCase) => {
  const run = source === "text" ? textMailMarkdown : htmlMailMarkdown;

  return options ? run(input, options) : run(input);
};

const roundTrip = (markdown: string) => {
  const document = parseMailBody({ format: "markdown", value: markdown });

  return {
    html: renderMailBody(document),
    text: renderMailBody(document, { format: "text" }),
  };
};

const brokenText = /[\0\uD800-\uDFFF]/u;

const named = (items: readonly MarkdownCase[]) =>
  items.map((item) => [item.id, item] as const);

describe("conversion", () => {
  test.each(named(cases.filter(({ gap }) => !gap)))("%s", (_, item) => {
    const markdown = convert(item);
    const rendered = roundTrip(markdown);

    expect(markdown).toBe(item.output);
    expect(rendered.html).not.toMatch(brokenText);
    expect(rendered.text).not.toMatch(brokenText);
    expect({ ...rendered, ...item.renders }).toStrictEqual(rendered);
  });
});

describe("conversion: known gaps", () => {
  test.each(named(cases.filter(({ gap }) => gap)))("%s", (_, item) => {
    const markdown = convert(item);

    const state = gapState(
      markdown === item.output,
      markdown === item.gap?.wanted
    );

    expect(
      state,
      `${gapMessage[state]}\n${item.gap?.note}\nnow: ${JSON.stringify(markdown.slice(0, 200))}`
    ).toBe("as recorded");
  });
});

describe("helpers", () => {
  test("the content image resolver receives the decoded Content-ID without angle brackets", () => {
    const seen: string[] = [];

    htmlMailMarkdown(
      '<img src="cid:%3Cpart.1@example.test%3E" alt="A"><img src="CID:plain@example.test" alt="B">',
      {
        contentImage: (id) => {
          seen.push(id);

          return "/files/seen";
        },
      }
    );

    expect(seen).toStrictEqual(["part.1@example.test", "plain@example.test"]);
    expect(contentId(" <part.2@example.test> ")).toBe("part.2@example.test");
  });

  test("joinPreformattedLines joins adjacent fences of the same marker only", () => {
    expect(
      joinPreformattedLines(
        "```\none\n```\n\n```\ntwo\n```\n\n\n\ntext\n \n\n~~~\nthree\n~~~"
      )
    ).toBe("```\none\ntwo\n```\n\ntext\n\n~~~\nthree\n~~~");
  });

  test.each([
    ["a‌ ‌ b", "a‌ ‌ b"],
    ["a ‌͏­ b", "a  b"],
    ["a‌ ͏ ­b", "a b"],
    ["ab­­­cd", "abcd"],
  ])("removeFillerRuns(%j) keeps single invisible characters", (text, kept) => {
    expect(removeFillerRuns(text)).toBe(kept);
  });
});

const tableWrapper = (content: string) =>
  `<table role="presentation"><tr><td>${content}</td></tr></table>`;

const flatten: (node: DefaultTreeAdapterTypes.Node) => string = (node) => {
  if ("value" in node) {
    return node.value;
  }

  return "childNodes" in node ? node.childNodes.map(flatten).join(" ") : "";
};

const visible = (html: string) =>
  flatten(parseFragment(html)).replaceAll(/\s+/gu, " ").trim();

const rendered = (html: string) =>
  marked.parse(htmlMailMarkdown(html), { async: false });

const planTable =
  "<table><tr><th>Plan</th><th>Seats</th></tr><tr><td>Basic</td><td>7</td></tr></table>";

describe("tables", () => {
  const layouts = [
    {
      html: `<table><tr><th>${tableWrapper("Spring collection")}</th><th>${tableWrapper("Autumn collection")}</th></tr></table>`,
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
      const output = rendered(tableWrapper(html));

      expect(output).not.toContain("<table");
      expect(visible(output)).toBe(visible(html));
    }
  );

  const reports = [
    {
      html: '<tr><th scope="col">Route</th><th scope="col">Stops</th></tr><tr><td>West</td><td>12</td></tr>',
      name: "one report row with scoped column headers",
      rows: 2,
    },
    {
      html: "<tr><th>Season</th><th>Venue</th><th>Theme</th></tr><tr><td>2030</td><td>West</td><td>Design</td></tr><tr><td>2030</td><td>East</td><td>Art</td></tr>",
      name: "text columns with a repeated year and no thead",
      rows: 3,
    },
    {
      html: "<tr><th><p>Material</p></th><th><p>Cost</p></th></tr><tr><td><span>Oak</span></td><td><span>18,00 €</span></td></tr><tr><td><p>Sum</p></td><td><p>18,00 €</p></td></tr>",
      name: "receipt with paragraphs in header and total cells",
      rows: 3,
    },
    {
      html: "<tr><td>Oak</td><td>$ 12.50</td></tr><tr><td>Pine</td><td>$ 6.00</td></tr><tr><td>Sum</td><td>$ 18.50</td></tr>",
      name: "line items without a header row",
      rows: 4,
    },
  ];

  test.each(reports)(
    "keeps the data grid and all values in $name",
    ({ html, rows }) => {
      const source = tableWrapper(
        `<p>Before</p><table>${html}</table><p>After</p>`
      );

      const output = rendered(source);

      expect(output.match(/<table>/gu)).toHaveLength(1);
      expect(visible(output)).toBe(visible(source));
      expect(output.match(/<tr>/gu)).toHaveLength(rows);
      expect(output.includes("<td>Oak</td>")).toBe(html.includes("Oak"));
    }
  );

  test("table options are independent of other layout blocks and respect explicit overrides", () => {
    const flat = "Plan\n\nSeats\n\nBasic\n\n7";
    const single = "<table><tr><td>Banner</td></tr></table>";

    expect(htmlMailMarkdown(planTable, { tables: "flatten" })).toBe(flat);
    expect(
      htmlMailMarkdown(planTable, { layoutBlocks: false, tables: "flatten" })
    ).toBe(flat);
    expect(htmlMailMarkdown(single, { tables: "preserve" })).toBe(
      htmlMailMarkdown(single, { layoutBlocks: false })
    );
    expect(
      htmlMailMarkdown(single, { layoutBlocks: false, tables: "auto" })
    ).toBe("Banner");
    expect(htmlMailMarkdown(planTable, { tagOverrides: { td: "span" } })).toBe(
      "Plan\n\nSeats\n\nBasic7"
    );
  });

  test.each([
    planTable.replace("<table>", '<table role="presentation">'),
    planTable.replace("<th>", '<th scope="row">'),
    planTable.replace("<td>", '<td colspan="2">'),
    planTable.replace("<td>Basic", "<td hidden>Basic"),
    planTable.replace("Basic", '<a href="https://test.example/a|b">Basic</a>'),
    planTable.replace("7", "<a href='https://test.example'>Next</a>"),
    planTable.replace("7", "<ul><li>Seven</li></ul>"),
    "<table><tr><td>A</td><td>$ 5</td></tr><tr><td>B</td><td>8 €</td></tr><tr><td>C</td><td>$ 7</td></tr></table>",
  ])("leaves ambiguous or irregular grids as paragraphs (%#)", (html) => {
    expect(htmlMailMarkdown(html)).toBe(
      htmlMailMarkdown(html, { tables: "flatten" })
    );
  });

  test("multiple reports stay separate from a purely visual bar chart", () => {
    const bar = '<table><tr><td style="height:5px"></td></tr></table>';
    const chart = `<table><tr><td>${bar}</td><td>${bar}</td></tr><tr><td>Mon</td><td>Tue</td></tr></table>`;

    expect(htmlMailMarkdown(tableWrapper(planTable + chart + planTable))).toBe(
      [
        htmlMailMarkdown(planTable),
        "Mon",
        "Tue",
        htmlMailMarkdown(planTable),
      ].join("\n\n")
    );
  });
});

const para = (text: string, bold = false) =>
  `<p class="MsoNormal">${bold ? "<b>" : ""}<span>${text}<o:p></o:p></span>${bold ? "</b>" : ""}</p>`;

const grid = (role = "", bold = true) =>
  `<table ${role}><thead><tr><td>${para("Team", bold)}</td><td>${para("Status", bold)}</td></tr></thead><tbody>${["North", "South", "East", "West"].map((team) => `<tr><td>${para(team)}</td><td>${para("Open")}</td></tr>`).join("")}</tbody></table>`;

const report = (title: string, count = 5) =>
  para(`${title}`, true) +
  Array.from(
    { length: count },
    (_, at) => para(`Field ${at}`, true) + (at === 2 ? "" : para(`Value ${at}`))
  ).join("");

describe("Office markup", () => {
  test("Word cells with emphasized thead labels form a data grid", () => {
    const html = rendered(grid());

    expect(html.match(/<tr>/gu)).toHaveLength(5);
    expect(html).toContain("West");
    expect(html).toContain("Team");
    expect(html.match(/<td>/gu)).toHaveLength(8);
    expect(
      rendered(grid().replace("West<o:p></o:p>", "West<o:p> kept</o:p>"))
    ).toContain("kept");
    expect(rendered(grid('role="presentation"'))).not.toContain("<table>");
    expect(rendered(grid("", false))).not.toContain("<table>");
  });

  test("repeated Office sections keep labels, missing values and surrounding text", () => {
    const source = `${para("Review please.")}${report("First")}${report("Second")}${para('<a href="https://orchid.example">Details</a>')}`;
    const html = rendered(source);

    expect(html.match(/<table>/gu)).toHaveLength(2);
    expect(html).toContain("Review please.");
    expect(html).toContain("First");
    expect(html).toContain('href="https://orchid.example"');
    expect(
      html.match(/<td><strong>Field 2<\/strong><\/td>\s*<td><\/td>/gu)
    ).toHaveLength(2);
    expect(
      html.match(/<td><strong>Field 3<\/strong><\/td>\s*<td>Value 3<\/td>/gu)
    ).toHaveLength(2);
    expect(htmlMailMarkdown(source, { tables: "flatten" })).not.toContain("|");
  });

  test.each([
    (report("Alpha") + report("Beta")).replaceAll("", ""),
    report("One"),
    report("A", 2) + report("B", 2),
    `<blockquote>${report("Alpha")}${report("Beta")}</blockquote>`,
    `<div class="gmail_signature">${report("Alpha")}${report("Beta")}</div>`,
  ])(
    "ordinary emphasis, short lists, quoted and signed paragraphs are not reports (%#)",
    (html) => {
      expect(rendered(html)).not.toContain("<table>");
    }
  );

  const code = "trace()\n    at main()\n```";

  test.each([
    "white-space:pre",
    "white-space: pre-wrap",
    "font-family: Consolas, monospace",
  ])("multiline technical text in %s uses a safe fence", (style) => {
    expect(
      htmlMailMarkdown(
        `<div style="${style}">${code.replaceAll("\n", "<br>")}</div>`
      )
    ).toBe(`\`\`\`\`\n${code}\n\`\`\`\``);
  });

  test("preformatted text keeps its lines unless preformattedLines is off", () => {
    expect(
      htmlMailMarkdown('<div style="white-space:pre">log\n  warning</div>')
    ).toBe("```\nlog\n  warning\n```");
    expect(
      htmlMailMarkdown('<div style="white-space:pre">log\n  warning</div>', {
        preformattedLines: false,
      })
    ).not.toContain("```");
  });

  test.each([
    '<div style="font-family:monospace">Thanks<br>Alex</div>',
    '<div style="white-space:pre-wrap">Text<br>    <a href="https://orchid.example">Link</a></div>',
    '<div style="font-family:monospace">Thanks<br>   Alex</div>',
    '<div style="white-space:pre-wrap">Please reply.<br>Thanks!</div>',
    '<div style="white-space:pre-wrap"><a href="https://orchid.example">Site</a></div>',
  ])("a short monospace or pre-wrap note gets no fence (%#)", (html) => {
    expect(htmlMailMarkdown(html)).not.toContain("```");
  });
});

describe("marked canaries", () => {
  test("both marked Setext rules still stop at blank lines and require an underline", () => {
    for (const { lheading } of [
      Lexer.rules.block.normal,
      Lexer.rules.block.gfm,
    ]) {
      expect(lheading.dotAll).toBe(false);
      expect(lheading.source).toContain(String.raw`(?:.|\n(?![ \t]*\n|`);
      expect(
        lheading.source.endsWith(String.raw`\n {0,3}(=+|-+)[ \t]*(?:\n+|$)`)
      ).toBe(true);
    }
  });

  test.each([
    "[x]\n   =\t \n[x]: data:text/plain,bad",
    "> [x]\n> --\n> [x]: data:text/plain,bad",
    "- [x]\n   -\n  [x]: data:text/plain,bad",
  ])(
    "a Setext heading still ends the paragraph before a link definition (%#)",
    (source) => {
      expect(isSafeMarkdown(source)).toBe(false);
      expect(
        isSafeMarkdown(
          source.replace("data:text/plain,bad", "https://x.example")
        )
      ).toBe(true);
    }
  );
});

describe("malformed HTML and Markdown", () => {
  test("well-formed HTML converts and reads alike on every prepared path", () => {
    const markdown = htmlMailMarkdown(
      "<p>Hallo <b>Welt</b></p><p>Zweite Zeile</p>"
    );

    const paths = preparedPaths(markdown);

    expect(markdown).toBe("Hallo **Welt**\n\nZweite Zeile");
    expect(paths.problems).toStrictEqual([]);
    expect(paths.text).toMatch(/Hallo Welt/u);
    expect(paths.text).toMatch(/Zweite Zeile/u);
  });

  test.each([
    [
      "<p>Hallo <b>Welt</p><p>Zweite <i>Zeile</b></i></div>",
      ["Hallo", "Welt", "Zweite", "Zeile"],
    ],
    ["<p>Dritte <b>Zeile", ["Dritte", "Zeile"]],
  ])("broken nesting in %j keeps its text", (html, phrases) => {
    const markdown = htmlMailMarkdown(html);
    const paths = preparedPaths(markdown);

    expect(markdown).not.toMatch(/<\/?(?:b|i|p|div)\b/u);
    expect(paths.problems).toStrictEqual([]);

    for (const phrase of phrases) {
      expect(paths.text).toContain(phrase);
      expect(paths.html).toContain(phrase);
    }
  });

  test("an unclosed comment, styles and scripts drop the text they hide", () => {
    const comment = htmlMailMarkdown("<p>Vorher</p><!-- offen <p>Nachher</p>");

    const hidden = htmlMailMarkdown(
      "<style>.x{color:red}</style><p>Text</p><script>alert(1)</script>"
    );

    expect({ comment, hidden }).toStrictEqual({
      comment: "Vorher",
      hidden: "Text",
    });
    expect(preparedPaths(comment).problems).toStrictEqual([]);
    expect(preparedPaths(hidden).problems).toStrictEqual([]);
  });

  test("Markdown headings, lists and fences render on every prepared path", () => {
    const body = [
      "## Ablauf",
      "",
      "- **Erster** Punkt",
      "- Zweiter Punkt",
      "",
      "```js",
      "const x = 1;",
      "```",
    ].join("\n");

    const paths = preparedPaths(body);

    expect(paths.problems).toStrictEqual([]);
    expect(paths.html).toMatch(/<h2>Ablauf<\/h2>/u);
    expect(paths.html).toMatch(/<strong>Erster<\/strong>/u);
    expect(paths.text).toMatch(/Zweiter Punkt/u);
    expect(paths.text).toMatch(/const x = 1;/u);
  });

  test.each([
    ["Text **fett\n\nNächster Absatz", ["Text **fett", "Nächster Absatz"]],
    [
      "Text [Link](https://example.test/x\n\nNächster Absatz",
      ["Link", "https://example.test/x", "Nächster Absatz"],
    ],
    ["Text \\", ["Text", "\\"]],
  ])("unclosed Markdown in %j keeps its text", (body, phrases) => {
    const paths = preparedPaths(body);

    expect(paths.problems).toStrictEqual([]);
    expect(paths.html).toMatch(/Text/u);

    for (const phrase of phrases) {
      expect(paths.text).toContain(phrase);
    }
  });

  test("an unsafe link and a script render without either", () => {
    const paths = preparedPaths(
      "Text [Link](javascript:alert(1)) und <script>alert(1)</script>"
    );

    expect(paths.problems).toStrictEqual([]);
    expect(paths.text).toMatch(/Text Link und/u);
    expect(paths.html).not.toMatch(/javascript:|<script/u);
  });

  test("an unclosed fence takes the following paragraph into its block", () => {
    const body = "```js\nconst x = 1;\n\nNächster Absatz";
    const fenced = renderedMarkdown(body);

    expect(preparedPaths(body).problems).toStrictEqual([]);
    expect(fenced.html.match(/<pre\b/gu)?.length).toBe(1);
    expect(fenced.html).toMatch(
      /<pre[^>]*>[\s\S]*const x = 1;[\s\S]*Nächster Absatz[\s\S]*<\/pre>/u
    );
    expect(fenced.html).not.toMatch(/<\/pre>\s*<p>Nächster Absatz<\/p>/u);
    expect(fenced.text).toMatch(/const x = 1;/u);
    expect(fenced.text).toMatch(/Nächster Absatz/u);
  });
});
