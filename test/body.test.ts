import { describe, expect, test } from "vitest";

import { parseBodyHtml } from "../src/body-html.ts";
import { parseBodyMarkdown } from "../src/body-markdown.ts";
import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import type {
  BodyElement,
  BodyNode,
  BodyTag,
  MailBodyDocument,
  MailBodyInput,
} from "../src/body.ts";
import { parseHtmlMailBody } from "../src/body/html.ts";
import { parseMarkdownMailBody } from "../src/body/markdown.ts";
import { parseTextMailBody } from "../src/body/text.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import { createMailThreads, keepsAuthoredText } from "../src/index.ts";
import type { ThreadMessage } from "../src/index.ts";
import { renderCases } from "./render.fixture.ts";
import { inFormat } from "./sections.test-utils.ts";

const isElement = (node?: BodyNode | MailBodyDocument): node is BodyElement =>
  node?.type === "element";

const elements: (
  node: BodyNode | MailBodyDocument | undefined,
  tag: BodyTag
) => BodyElement[] = (node, tag) => {
  if (!node || node.type === "text") {
    return [];
  }

  const own = isElement(node) && node.tag === tag ? [node] : [];

  return [...own, ...node.children.flatMap((child) => elements(child, tag))];
};

const textOf: (node?: BodyNode | MailBodyDocument) => string = (node) => {
  if (!node) {
    return "";
  }

  return node.type === "text" ? node.value : node.children.map(textOf).join("");
};

const childAt = (node: BodyNode | MailBodyDocument | undefined, at: number) =>
  node && node.type !== "text" ? node.children[at] : undefined;

const signatureOf = (document: MailBodyDocument) =>
  document.children.find((node) => isElement(node) && node.tag === "signature");

const tags = (nodes: readonly BodyNode[]) =>
  nodes.map((node) => (isElement(node) ? node.tag : "text"));

const asText = (body: MailBodyDocument) =>
  renderMailBody(body, { format: "text" });

const markdownToHtml = (value: string) =>
  renderMailBody(parseMailBody({ format: "markdown", value }), {
    format: "html",
  });

const lists = (html: string) => html.match(/<ul>/gu)?.length ?? 0;

interface Rendered {
  html?: string;
  contains?: readonly string[];
  count?: number;
  text?: string;
  textRoundTrip?: string;
}

describe("rendering", () => {
  test.each(renderCases.map((item) => [item.name, item] as const))(
    "%s",
    (_, item) => {
      const body = item.body ?? parseBodyHtml(item.source ?? "");
      const html = renderMailBody(body);
      const actual: Rendered = {};
      const wanted: Rendered = {};

      if (item.html !== undefined) {
        actual.html = html;
        wanted.html = item.html;
      }

      if (item.contains) {
        actual.contains = item.contains.filter((part) => html.includes(part));
        wanted.contains = item.contains;
      }

      if (item.count) {
        const [fragment, times] = item.count;

        actual.count = html.split(fragment).length - 1;
        wanted.count = times;
      }

      if (item.text !== undefined) {
        actual.text = asText(body);
        wanted.text = item.text;
      }

      if (item.textRoundTrip) {
        actual.textRoundTrip = asText(parseBodyHtml(renderMailBody(body)));
        wanted.textRoundTrip = asText(body);
      }

      expect(actual).toStrictEqual(wanted);
    }
  );
});

describe("formats", () => {
  test("the selected input format controls the meaning of the same visible punctuation", () => {
    const value = "The *blue* kite.";
    const plain = parseMailBody({ format: "text", value });
    const md = parseMailBody({ format: "markdown", value });

    expect(renderMailBody(plain)).toBe("<p>The *blue* kite.</p>");
    expect(renderMailBody(md).trim()).toBe("<p>The <em>blue</em> kite.</p>");
    expect(renderMailBody(md, { format: "text" })).toBe("The blue kite.");
    expect(renderMailBody(plain, { format: "text" })).toBe(value);

    const prose = "Pale  green\t🌿\nnext leaf.\n\n";

    for (const [source, expected] of [
      ["Ready.", "Ready."],
      ["Ready &amp; signed.", "Ready & signed."],
    ]) {
      const message = parseMailBody({
        format: "markdown",
        value: prose + source,
      });

      expect(renderMailBody(message)).toBe(
        `<p>Pale green 🌿 next leaf.</p> <p>${source}</p> `
      );
      expect(renderMailBody(message, { format: "text" })).toBe(
        `Pale green 🌿 next leaf.\n\n${expected}`
      );
    }

    const unknown: MailBodyInput = JSON.parse(
      '{"format":"rtf","value":"The *blue* kite."}'
    );

    expect(() => parseMailBody(unknown)).toThrow(TypeError);
  });

  test("format-specific body entry points match parseMailBody with options", () => {
    const text = "Ready.\n-- \nHarbor desk";
    const html = '<p><a href="https://other.example/">shop.example</a></p>';
    const markdown = "[shop.example](https://other.example/)";
    const options = { suspiciousLinks: "remove" } as const;

    expect(parseTextMailBody(text, options)).toStrictEqual(
      parseMailBody({ format: "text", value: text }, options)
    );
    expect(parseHtmlMailBody(html, options)).toStrictEqual(
      parseMailBody({ format: "html", value: html }, options)
    );
    expect(parseMarkdownMailBody(markdown, options)).toStrictEqual(
      parseMailBody({ format: "markdown", value: markdown }, options)
    );
  });

  test("plaintext reply quotes, explicit mention, and signature survive as separate elements", () => {
    const document = parseMailBody({
      format: "text",
      value:
        "Hi 🌿 @Pip<mailto:pip@example.test> and @Finch<mailto:finch@example.test>.\r\n\r\nOn Friday, Finch wrote:\r\n> It landed.\r\n>> Where, @Finch<mailto:finch@example.test>?\r\n-- \r\nSky desk",
    });

    const html = renderMailBody(document);

    expect(html).toContain(
      'Hi 🌿 <a href="mailto:pip@example.test">@Pip</a> and <a href="mailto:finch@example.test">@Finch</a>.'
    );
    expect(html).toContain(
      '<blockquote type="cite"><p>Where, <a href="mailto:finch@example.test">@Finch</a>?</p></blockquote>'
    );
    expect(html).toContain("It landed.");
    expect(html.match(/<blockquote\b/gu)).toHaveLength(2);
    expect(html).toMatch(/class="moz-signature"/u);

    const original = JSON.stringify(document);

    const quoted = renderMailBody(
      quoteMailBody(document, { includeQuotes: false })
    );

    expect(quoted).toMatch(/<blockquote type="cite">.*Hi 🌿 <a\b/su);
    expect(quoted).not.toMatch(/Sky desk|It landed|Where,/u);
    expect(
      renderMailBody(quoteMailBody(document, { includeSignatures: true }))
    ).toContain("Sky desk");
    expect(JSON.stringify(document)).toBe(original);
  });

  test("old addressable HTML projection and new table output expose their respective contracts", () => {
    const value =
      "<table><tr><th>Bay</th><th>Tide</th></tr><tr><td>West</td><td>High</td></tr></table>";

    expect(parseHtmlEmailBody(value).text).toBe("BayTide\nWestHigh");

    const document = parseMailBody({ format: "html", value });

    expect(renderMailBody(document)).toMatch(/<th\b[^>]*>Bay<\/th>/u);
    expect(renderMailBody(document, { format: "text" })).toMatch(
      /Bay\s*\|\s*Tide\nWest\s*\|\s*High/u
    );
  });

  test("GFM data, nested emphasis and an image stay together through an HTML reply round trip", () => {
    const document = parseMailBody({
      format: "markdown",
      value:
        "> | Sail | Chart |\n> | --- | --- |\n> | *East* | ![Harbor](cid:map@example.test) |",
    });

    const html = renderMailBody(document);

    expect(html).toMatch(
      /<blockquote>\s*<table\b[^>]*>[\s\S]*?<em>East<\/em>[\s\S]*?src="cid:map@example.test"[\s\S]*?<\/table>\s*<\/blockquote>/u
    );

    const text = renderMailBody(document, { format: "text" });

    expect(text).toMatch(/Sail\s*\|\s*Chart/u);
    expect(text).toContain("Harbor");
    expect(text).not.toMatch(/<\/?(?:table|img|em)\b/u);
    expect(
      renderMailBody(parseMailBody({ format: "html", value: html }), {
        format: "text",
      })
    ).toBe(text);
  });
});

describe("quoting and reimport", () => {
  test("deep documents report the same nesting limit for HTML, text and reply selection", () => {
    const leaf: BodyNode = { type: "text", value: "Deep" };

    let children: BodyNode[] = [
      { children: [leaf], tag: "signature", type: "element" },
    ];

    for (let level = 1; level < 256; level += 1) {
      children = [{ children, tag: "div", type: "element" }];
    }

    const atLimit: MailBodyDocument = { children, type: "document" };

    expect(renderMailBody(atLimit)).toMatch(/Deep/u);
    expect(quoteMailBody(atLimit).children).toStrictEqual([]);
    expect(() => quoteMailBody(atLimit, { includeSignatures: true })).toThrow(
      /nesting/u
    );

    const doc: MailBodyDocument = {
      children: [{ children, tag: "div", type: "element" }],
      type: "document",
    };

    expect(() => renderMailBody(doc)).toThrow(/nesting/u);
    expect(() => renderMailBody(doc, { format: "text" })).toThrow(/nesting/u);
    expect(() => quoteMailBody(doc)).toThrow(/nesting/u);
  });

  test("quoting an email containing just a marked signature yields an empty reply selection", () => {
    const doc = parseMailBody({
      format: "html",
      value: '<div class="moz-signature">Signed</div>\n',
    });

    expect(renderMailBody(quoteMailBody(doc))).toBe("");
  });

  test("editing a quoted link for an outgoing reply leaves the incoming evidence intact", () => {
    const doc = parseMailBody({
      format: "html",
      value: '<p><a href="mailto:pip@example.test">@Pip</a></p>',
    });

    const reply = quoteMailBody(doc);
    const link = childAt(childAt(childAt(reply, 0), 0), 0);
    const label = childAt(link, 0);

    expect(isElement(link) && link.attributes?.mention).toBeTruthy();

    if (isElement(link) && link.attributes?.mention?.kind === "mailbox") {
      link.attributes.href = "https://example.test/other";
      link.attributes.mention.address = "updated@example.test";
    }

    if (label?.type === "text") {
      label.value = "Updated";
    }

    const original = childAt(childAt(doc, 0), 0);

    const mention = isElement(original)
      ? original.attributes?.mention
      : undefined;

    expect(renderMailBody(doc)).toBe(
      '<p><a href="mailto:pip@example.test">@Pip</a></p>'
    );
    expect(mention?.kind === "mailbox" && mention.address).toBe(
      "pip@example.test"
    );
  });

  test("reply selection preserves an authored quote inside known history on HTML reimport", () => {
    const author = parseMailBody({
      format: "markdown",
      value: "> A line from a book.",
    });

    const reply = quoteMailBody(author);
    const html = renderMailBody(reply);

    expect(html).toMatch(/^<blockquote type="cite"><blockquote>/u);

    const reimported = parseMailBody({ format: "html", value: html });
    const [outer] = reimported.children;
    const inner = childAt(outer, 0);

    expect(isElement(outer) && outer.attributes?.replyHistory).toBe(true);
    expect(
      isElement(inner) ? inner.attributes?.replyHistory : "no element"
    ).toBeUndefined();
    expect(renderMailBody(reimported)).toBe(html);
  });

  test("source citations and native reply markers retain their distinct meanings", () => {
    const value =
      '<blockquote cite="https://example.test/book">Book</blockquote><blockquote type="cite" cite="mid:note@example.test">Earlier email</blockquote><blockquote cite="file:///notes">Other</blockquote>';

    const tree = parseMailBody({ format: "html", value });

    expect(renderMailBody(tree)).toBe(
      '<blockquote cite="https://example.test/book">Book</blockquote><blockquote type="cite" cite="mid:note@example.test">Earlier email</blockquote><blockquote>Other</blockquote>'
    );

    const outlook = parseMailBody({
      format: "html",
      value: '<p>New</p><div id="divRplyFwdMsg">From: Pip</div><p>Old</p>',
    });

    expect(renderMailBody(outlook)).toMatch(
      /New<\/p><blockquote type="cite">.*Old/su
    );
  });

  test("current and quoted signatures survive HTML reimport and get one delimiter in text", () => {
    const tree = parseMailBody({
      format: "html",
      value:
        '<div id="AppleMailSignature">Harbor desk</div><blockquote type="cite"><p>Old reply</p><div class="gmail_signature">Earlier desk</div></blockquote>',
    });

    const html = renderMailBody(tree);

    expect(html).toBe(
      '<div class="moz-signature">Harbor desk</div><blockquote type="cite"><p>Old reply</p><div class="moz-signature">Earlier desk</div></blockquote>'
    );
    expect(parseMailBody({ format: "html", value: html })).toStrictEqual(tree);
    expect(renderMailBody(tree, { format: "text" })).toBe(
      "-- \nHarbor desk\n\n> Old reply\n>\n> -- \n> Earlier desk"
    );

    for (const value of [
      '<div id="Signature">-- <br>Desk</div>',
      '<div>-- <br><div class="gmail_signature">Desk</div></div>',
    ]) {
      expect(
        renderMailBody(parseMailBody({ format: "html", value }), {
          format: "text",
        }).match(/^-- $/gmu)
      ).toHaveLength(1);
    }
  });
});

describe("contact cards across formats", () => {
  test("sender-only inference retains contact cards when quoting and round-tripping public input formats", () => {
    const author = "Avery@Lumen.Example";
    const label = "support@other.example";
    const number = "+1 (202) 555-0129";
    const phoneLink = "tel:+12025550129";
    const text = `The print is ready.\n\n────\nAvery Finch\n${author}\nTel: ${number}`;
    const html = `<p>The print is ready.</p><p>────<br>Avery Finch<br><a href="mailto:${author}">${label}</a><br><a href="${phoneLink}">${number}</a></p>`;
    const markdown = `The print is ready.\n\n────  \nAvery Finch  \n[${label}](mailto:${author})  \n[${number}](${phoneLink})`;

    for (const [format, value] of [
      ["text", text],
      ["html", html],
      ["markdown", markdown],
    ] as const) {
      const body = parseMailBody(
        { format, value },
        { from: author.toLowerCase() }
      );

      const mark = signatureOf(body);

      expect(
        isElement(mark) && mark.attributes?.signatureEvidence,
        format
      ).toBe("sender");
      expect(renderMailBody(quoteMailBody(body))).toMatch(/Avery Finch/u);

      for (const output of ["html", "text"] as const) {
        const rendered = renderMailBody(body, { format: output });

        expect(rendered).not.toMatch(/class="moz-signature"|^-- $/mu);

        const roundtrip = parseMailBody({ format: output, value: rendered });

        expect(renderMailBody(quoteMailBody(roundtrip))).toMatch(
          /Avery Finch/u
        );
      }
    }

    const cited = `${html}<blockquote type="cite">Earlier note</blockquote>`;
    const result = parseHtmlEmailBody(cited, { from: author.toLowerCase() });

    const mark = result.document.children.find(
      ({ type }) => type === "signature"
    );

    expect(mark?.signatureEvidence).toBe("sender");
    expect(result.text.slice(mark?.start, mark?.end)).toBe(mark?.value);
    expect(result.text).toContain(label);
    expect(result.text).not.toContain(author);
    expect(
      parseHtmlEmailBody(cited, { from: label }).document.children.some(
        ({ type }) => type === "signature"
      )
    ).toBe(false);
  });

  test("a prior explicit company card permits omission across formats only while all contact data matches", () => {
    const from = "avery@lumen.example";
    const label = "+1 (202) 555-0129";
    const phone = "tel:+12025550129";
    const site = "https://lumen.example/team";

    const rows = [
      "────",
      "Lumen Studio",
      `[${label}](${phone})`,
      `[Website](${site})`,
    ];

    const text = `The print is ready.\n\n${rows.join("\n")}`;
    const html = `<p>The print is ready.</p><p>────<br>Lumen Studio<br><a href="${phone}">${label}</a><br><a href="${site}">Website</a></p><blockquote type="cite">Earlier note</blockquote>`;
    const markdown = `The print is ready.\n\n${rows.join("  \n")}`;

    const threads = createMailThreads([
      {
        author: "Avery Finch",
        body: `First update.\n\n-- \n${rows.join("\n")}`,
        from: from.toUpperCase(),
        id: "earlier",
      },
      { author: "Avery Finch", body: text, from, id: "current" },
    ]);

    const context = { thread: threads.get("current") };

    for (const [format, value] of [
      ["html", html],
      ["markdown", markdown],
    ] as const) {
      const quoted = (input: string) =>
        renderMailBody(
          quoteMailBody(parseMailBody({ format, value: input }, context))
        );

      expect(quoted(value), format).not.toMatch(/Lumen Studio/u);
      expect(
        quoted(value.replace(site, "https://other.example/team")),
        format
      ).toMatch(/Lumen Studio/u);
      expect(quoted(value.replace(label, "+1 (202) 555-0134")), format).toMatch(
        /Lumen Studio/u
      );
    }

    const result = parseHtmlEmailBody(html, context);

    expect(result.document.children.map(({ type }) => type)).toStrictEqual([
      "message",
      "signature",
      "quote",
    ]);
    expect(result.document.children[1]?.signatureEvidence).toBeUndefined();

    for (const changed of [
      html.replace(site, "#about"),
      html.replace(phone, "tel:+12025550134"),
    ]) {
      expect(
        parseHtmlEmailBody(changed, context).document.children.some(
          ({ signatureEvidence, type }) =>
            type === "signature" && !keepsAuthoredText(signatureEvidence)
        )
      ).toBe(false);
    }
  });
});

const passCard = [
  "Ada Lind",
  "Quarry Tools",
  "Mill Lane 12",
  "40210 Northport",
  "+49 211 555 0147",
  "www.quarry.example",
].join("\n");

const passSigned = `Kind regards\n\n${passCard}`;
const passOpening = "The valve is fixed.\n\n";

describe("a possible signature in the reply selection", () => {
  test("a possible signature stays in the quote, the rendered body and the text", () => {
    const value = passOpening + passSigned;

    for (const [format, input] of [
      ["text", value],
      ["markdown", value.replaceAll("\n", "  \n")],
      [
        "html",
        `<p>The valve is fixed.</p><p>Kind regards</p><p>${passCard.replaceAll("\n", "<br>")}</p>`,
      ],
    ] as const) {
      const body = parseMailBody({ format, value: input });

      const mark = signatureOf(body);

      expect(
        isElement(mark) && mark.attributes?.signatureEvidence,
        format
      ).toBe("layout");
      expect(renderMailBody(quoteMailBody(body)), format).toMatch(/Ada Lind/u);

      for (const output of ["html", "text"] as const) {
        const rendered = renderMailBody(body, { format: output });

        expect(rendered, format).not.toMatch(/class="moz-signature"|^-- $/mu);
        expect(rendered, format).toMatch(/Ada Lind/u);
      }
    }
  });

  test("a card that the sender showed before leaves the quote like a certain one", () => {
    const value = passOpening + passSigned;
    const mail = { author: "Ada Lind", from: "ada.lind@quarry.example" };

    const thread = createMailThreads([
      { ...mail, body: `The pump is ready.\n\n${passSigned}`, id: "1" },
      { ...mail, body: value, id: "2" },
    ]).get("2");

    const body = parseMailBody({ format: "text", value }, { thread });

    const mark = signatureOf(body);

    expect(mark).toBeDefined();
    expect(
      isElement(mark) ? mark.attributes?.signatureEvidence : "no element"
    ).toBeUndefined();
    expect(renderMailBody(quoteMailBody(body))).not.toMatch(/Ada Lind/u);
    expect(keepsAuthoredText("position")).toBe(false);
    expect(keepsAuthoredText("layout")).toBe(true);
    expect(keepsAuthoredText("sender")).toBe(true);
    expect(keepsAuthoredText(undefined)).toBe(false);
  });
});

const repeatsFrom = "ada.lind@quarry.example";

const repeatsCard =
  "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

const repeatsBody = `The valve is fixed.\n\n${repeatsCard}`;

const repeatsThread = (messages: readonly Partial<ThreadMessage>[]) =>
  createMailThreads(
    messages.map((message, at) => ({
      author: "Ada Lind",
      body: "",
      from: repeatsFrom,
      id: String(at),
      ...message,
    }))
  ).get(String(messages.length - 1));

describe("a known row that is now struck through stays visible", () => {
  const number = "+49 211 555 0147";

  const thread = repeatsThread([
    { body: `The pump is ready.\n\n${repeatsCard}` },
    { body: repeatsBody },
  ]);

  const html = inFormat("html", repeatsBody);

  const sections = (value: string) =>
    parseHtmlEmailBody(value, { thread }).document.children.map(
      ({ signatureEvidence, type }) => [type, signatureEvidence]
    );

  const quoted = (format: "html" | "markdown", value: string) =>
    renderMailBody(quoteMailBody(parseMailBody({ format, value }, { thread })));

  test.each([
    ["markdown", inFormat("markdown", repeatsBody), `~~${number}~~`],
    ["html", html, `<s>${number}</s>`],
    ["html", html, `<del>${number}</del>`],
    [
      "html",
      html,
      `<span style="text-decoration: line-through">${number}</span>`,
    ],
    ["html", html, `<s><div>${number}</div></s>`],
  ] as const)("%s", (format, value, struck) => {
    expect(quoted(format, value)).not.toContain(number);
    expect(quoted(format, value.replace(number, struck))).toContain(number);
  });

  test("in HTML read as text", () => {
    expect(sections(html)).toStrictEqual([
      ["message", undefined],
      ["signature", undefined],
    ]);

    expect(sections(html.replace(number, `<s>${number}</s>`))).toStrictEqual([
      ["message", undefined],
      ["signature", "recurring"],
    ]);
  });
});

describe("Markdown nesting bound", () => {
  test("markers up to the nesting bound keep their Markdown structure", () => {
    expect(lists(markdownToHtml(`Hi Tom.\n\n${"- ".repeat(32)}x\n`))).toBe(32);
    expect(lists(markdownToHtml(`Hi Tom.\n\n${"- ".repeat(40)}x\n`))).toBe(32);
    expect(markdownToHtml(`Hi Tom.\n\n${"- ".repeat(40)}x\n`)).toContain(
      "- - x"
    );
  });

  const quotes = `${"> ".repeat(40)}x`;
  const dashes = `${"- ".repeat(40)}x`;

  test.each([
    [
      "a backtick fence around a tilde row",
      `\`\`\`\n~~~\n${quotes}\n\`\`\`\n`,
      quotes,
    ],
    ["indented code", `Log excerpt:\n\n    ${quotes}\n`, quotes],
    ["a fence in a quote", `> \`\`\`\n> ${quotes}\n> \`\`\`\n`, quotes],
    ["a tilde fence", `~~~\n${dashes}\n~~~\n`, dashes],
  ])(
    "markers beyond the bound keep their characters in %s",
    (_, value, row) => {
      const html = markdownToHtml(value);

      expect(html).toContain("<code>");
      expect(html).toContain(row.replaceAll(">", "&gt;"));
      expect(html).not.toContain("\\");
    }
  );
});

const levels = 300;

const deepInputs: readonly (readonly [string, MailBodyInput])[] = [
  [
    "a Markdown list",
    {
      format: "markdown",
      value: Array.from(
        { length: levels },
        (_, at) => `${"  ".repeat(at)}- step ${at}`
      ).join("\n"),
    },
  ],
  [
    "HTML quotes",
    {
      format: "html",
      value: `${Array.from({ length: levels }, (_, at) => `<blockquote><p>step ${at}</p>`).join("")}${"</blockquote>".repeat(levels)}`,
    },
  ],
  [
    "HTML tables",
    {
      format: "html",
      value: `${Array.from({ length: levels / 3 }, (_, at) => `<table><tr><td>step ${at}`).join("")}${"</td></tr></table>".repeat(levels / 3)}`,
    },
  ],
  [
    "HTML spans around a block and an image",
    {
      format: "html",
      value: `<div>${"<span>".repeat(levels)}step<div>tail</div><img alt="chart" src="cid:c@example.test">${"</span>".repeat(levels)}</div>`,
    },
  ],
];

const depthOf = (nodes: readonly BodyNode[]) => {
  let deepest = 0;
  const pending: [BodyNode, number][] = nodes.map((node) => [node, 1]);

  for (let next = pending.pop(); next; next = pending.pop()) {
    const [node, level] = next;

    if (isElement(node)) {
      deepest = Math.max(deepest, level);

      for (const child of node.children) {
        pending.push([child, level + 1]);
      }
    }
  }

  return deepest;
};

const wordsMissing = (rendered: string, value: string) =>
  (value.match(/step \d+|tail|chart/gu) ?? []).filter(
    (word) => !rendered.includes(word)
  );

describe("bodies nested past the limit", () => {
  test.each(deepInputs)(
    "continue at the deepest level with their text: %s",
    (_, input) => {
      const document = parseMailBody(input);
      const text = renderMailBody(document, { format: "text" });

      expect({
        deep: depthOf(document.children) <= 255,
        glued: /steptail|tailchart/u.test(text),
        html: wordsMissing(renderMailBody(document), input.value),
        quoted: wordsMissing(
          renderMailBody(quoteMailBody(document), { format: "text" }),
          input.value
        ),
        text: wordsMissing(text, input.value),
      }).toStrictEqual({
        deep: true,
        glued: false,
        html: [],
        quoted: [],
        text: [],
      });
    }
  );
});

describe("HTML body tree", () => {
  test("keeps emphasis, explicitly identified mentions and images inside nested reply history", () => {
    const document = parseBodyHtml(
      '<p>Draft</p><div class="gmail_quote"><div class="gmail_attr">On Friday, Sam wrote:</div><blockquote><p>The <span style="font-style: italic">new</span> cover, @<a href="mailto:river@example.test"><b>River</b></a>.</p><img width="80" height="40" alt="Cover" src="cid:cover@example.test"><blockquote><p>First sketch</p></blockquote></blockquote></div><div class="moz-signature">-- <br>Team</div>'
    );

    expect(tags(document.children)).toStrictEqual([
      "p",
      "blockquote",
      "signature",
    ]);

    const [history, prior] = elements(document, "blockquote");

    expect(elements(history, "em")[0]?.children).toStrictEqual([
      { type: "text", value: "new" },
    ]);
    expect(elements(history, "a")[0]?.attributes).toStrictEqual({
      href: "mailto:river@example.test",
      mention: { address: "river@example.test", kind: "mailbox" },
    });
    expect(elements(history, "img")[0]?.attributes?.src).toBe(
      "cid:cover@example.test"
    );
    expect(elements(prior, "img")).toHaveLength(0);
  });

  test("keeps ambiguous tables, signature lookalikes and opaque anchor labels unclassified", () => {
    const document = parseBodyHtml(
      '<div class="gmail_signature">Stamp</div><p>More authored prose</p><table width="100%"><tr><td>North</td><td>South</td></tr></table><a href="mailto:mica@example.test">@Mi<code>ca</code></a><span hidden>secret</span><style>.x {color:red}</style><img src="data:image/png;base64,eg==" alt="Description">'
    );

    expect(elements(document, "signature")).toHaveLength(0);
    expect(elements(document, "a")[0]?.attributes).toStrictEqual({
      href: "mailto:mica@example.test",
    });
    expect(elements(document, "table")[0]?.attributes).toStrictEqual({
      width: "100%",
    });
    expect(elements(document, "img")[0]?.attributes).toStrictEqual({
      alt: "Description",
    });
    expect(JSON.stringify(document)).not.toMatch(
      /secret|color:red|data:image/u
    );
  });

  test("recognizes an unwrapped delimiter and keeps a subsequent Outlook reply with its image", () => {
    const document = parseBodyHtml(
      '<!doctype html><html><head><title>Envelope title</title><style>body{color: red}</style></head><body><p>Answer</p><p>-- <br>Team</p><div id="divRplyFwdMsg"><b>From:</b> Pat</div><p>Earlier <i>draft</i></p><img src="cid:drawing@example.test"></body></html>'
    );

    expect(tags(document.children)).toStrictEqual([
      "p",
      "signature",
      "blockquote",
    ]);

    const [signature] = elements(document, "signature");

    const first = childAt(signature, 0);

    expect(isElement(first) ? first.children : []).toContainEqual({
      type: "text",
      value: "Team",
    });

    const [history] = elements(document, "blockquote");

    expect(textOf(elements(history, "em")[0])).toBe("draft");
    expect(elements(history, "img")[0]?.attributes?.src).toBe(
      "cid:drawing@example.test"
    );
    expect(JSON.stringify(document)).not.toMatch(/Envelope title|color: red/u);
  });

  test("keeps literal delimiter examples in code and inline punctuation as authored text", () => {
    const document = parseBodyHtml(
      "<p>Use -- for a dash.</p><pre>-- <br>Example</pre><p>-- </p><p>Signed</p>"
    );

    expect(tags(document.children)).toStrictEqual(["p", "pre", "signature"]);
    expect(elements(document, "signature")).toHaveLength(1);
  });

  test("keeps headerless image data grids as tables even with newsletter-style spacing", () => {
    const document = parseBodyHtml(
      '<table border="0" cellspacing="0" width="100%"><tr><td><img alt="Blue"></td><td>12</td></tr><tr><td><img alt="Green"></td><td>15</td></tr></table>'
    );

    expect(elements(document, "table")[0]?.attributes).toStrictEqual({
      border: 0,
      cellSpacing: 0,
      width: "100%",
    });
  });

  test("keeps a table used as the signed footer and applies text formatting inside its cells", () => {
    const document = parseBodyHtml(
      '<p>Answer</p><table class="gmail_signature" role="presentation" style="font-style: italic"><tr><td>Spring</td></tr></table>'
    );

    expect(tags(document.children)).toStrictEqual(["p", "signature"]);

    const [signature] = elements(document, "signature");
    const [table] = elements(signature, "table");
    const body = childAt(table, 0);

    expect(isElement(body) && body.tag).toBe("tbody");
    expect(elements(table, "td")[0]?.children).toStrictEqual([
      {
        children: [{ type: "text", value: "Spring" }],
        tag: "em",
        type: "element",
      },
    ]);
  });

  test("a literal mid-line delimiter stays authored before a real encoded signature delimiter", () => {
    const document = parseBodyHtml(
      "<div><em>Example</em>-- <br>Keep the instructions</div><div>&#45;&#45; <br>Team</div><p>Studio</p>"
    );

    expect(tags(document.children)).toStrictEqual(["div", "signature"]);
    expect(elements(document, "signature")).toHaveLength(1);

    const [, signature] = document.children;

    expect(isElement(signature) && tags(signature.children)).toStrictEqual([
      "div",
      "p",
    ]);
  });

  test("preserves a real nested quotation in a Gmail wrapper", () => {
    const document = parseBodyHtml(
      '<div class="gmail_quote"><p>Old answer</p><blockquote>Older question</blockquote></div>'
    );

    expect(elements(document, "blockquote")).toHaveLength(2);
  });

  test("keeps a linked Apple attribution with its reply and leaves other lines in place", () => {
    const author = '<a href="mailto:pip@example.test">Pip</a>';
    const source = `<p>Ready</p><div id="AppleMailSignature">Desk</div><div><br>On Monday, ${author} wrote:<br><br></div>\n<blockquote type="cite">First<div>On Sunday, Finch wrote:</div><blockquote type="cite">Older</blockquote></blockquote><p>Inline answer</p><div>On Friday, Pip wrote:<br>My note</div><blockquote type="cite">Another message</blockquote><div>On Saturday, Pip wrote:</div><blockquote>Excerpt</blockquote>`;
    const document = parseBodyHtml(source);
    const [signature] = elements(document, "signature");

    expect(textOf(childAt(signature, 0))).toBe("Desk");

    const [history, nested] = elements(document, "blockquote");

    expect(elements(history, "a")[0]?.attributes?.href).toBe(
      "mailto:pip@example.test"
    );
    expect(textOf(childAt(childAt(nested, 0), 0))).toBe(
      "On Sunday, Finch wrote:"
    );

    const selected = renderMailBody(
      quoteMailBody(document, { includeQuotes: false })
    );

    expect(selected).toBe(
      '<blockquote type="cite"><p>Ready</p><p>Inline answer</p><div>On Friday, Pip wrote:<br>My note</div><div>On Saturday, Pip wrote:</div></blockquote>'
    );
  });

  test("treats a WebKit paste-as-quotation as authored unless it cites a message", () => {
    const pasted = 'type="cite" class="selected Apple-paste-as-quotation"';

    const document = parseBodyHtml(
      `<div>On Monday, Pip wrote:</div><blockquote ${pasted}>Excerpt</blockquote><blockquote ${pasted} cite="mid:note@example.test">Earlier email</blockquote>`
    );

    const [excerpt, earlier] = elements(document, "blockquote");

    expect(tags(document.children)[0]).toBe("div");
    expect(excerpt?.attributes?.replyHistory).toBeUndefined();
    expect(earlier?.attributes?.replyHistory).toBe(true);
  });

  test("keeps a linked, illustrated contact table intact when marking a footer before reply history", () => {
    const document = parseBodyHtml(
      '<div><p>The sample is ready for inspection.</p><p>Best regards,</p><table><tr><td><img src="cid:grove-mark" width="32" height="16"></td><td>River Linden<br>Field Engineer<br>Grove Supply Ltd<br><a href="tel:+12025550134">Call</a><br><a href="mailto:river@grove.example">Email</a></td></tr></table><blockquote type="cite">Previous reply</blockquote></div>'
    );

    const [signature] = elements(document, "signature");

    expect(signature).toBeDefined();
    expect(elements(signature, "table")).toHaveLength(1);
    expect(elements(signature, "img")[0]?.attributes).toMatchObject({
      height: 16,
      width: 32,
    });
    expect(elements(signature, "a")).toHaveLength(2);
    expect(elements(signature, "blockquote")).toHaveLength(0);
    expect(JSON.stringify(signature)).toContain("Best regards,");
    expect(JSON.stringify(signature)).not.toContain("inspection");
    expect(
      elements(parseBodyHtml(renderMailBody(document)), "signature")
    ).toHaveLength(1);
  });

  test.each([
    `<table><thead><tr><th>Example</th></tr></thead><tbody><tr><td>Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134</td></tr></tbody></table>`,
    `<table><tr><td>Example</td><td>Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134</td></tr></table>`,
    `<pre>Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134</pre>`,
    `<blockquote type="cite">Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134</blockquote>`,
  ])(
    "a contact card in a data table, code example or quoted history is no signature: %s",
    (block) => {
      expect(
        elements(
          parseBodyHtml(`<p>Preview of the supplied record.</p>${block}`),
          "signature"
        )
      ).toHaveLength(0);
    }
  );

  test("splits a BR-delimited paragraph without producing a signature div inside a paragraph", () => {
    const document = parseBodyHtml(
      "<p>The sample is ready.<br><br>Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134</p>"
    );

    expect(tags(document.children)).toStrictEqual(["p", "signature"]);

    const first = childAt(document.children[1], 0);

    expect(isElement(first) && first.tag).toBe("p");
    expect(JSON.stringify(document.children[0])).not.toContain("Best regards,");
    expect(parseBodyHtml(renderMailBody(document))).toStrictEqual(document);
  });

  test("recognizes a divider and icon rows in a formatted card while keeping an authored referral and earlier cards intact", () => {
    const identity = "<p><strong>Avery Finch</strong> | Studio engineer</p>";

    const rows =
      '<table><tr><td>☎</td><td><a href="tel:+12025550129">Call</a></td></tr><tr><td>✉</td><td><a href="mailto:avery@lumen.example"><img src="cid:envelope" width="16" alt="Mail"></a></td></tr></table>';

    const card = `<hr>${identity}${rows}`;
    const html = `<p>The final print is ready.</p>${card}<blockquote type="cite">${card}</blockquote>`;
    const sender = "avery@lumen.example";
    const document = parseBodyHtml(html, { from: sender });
    const [signature] = elements(document, "signature");

    expect(signature?.attributes?.signatureEvidence).toBe("sender");
    expect(tags(signature?.children ?? [])).toStrictEqual(["hr", "p", "table"]);
    expect(textOf(elements(signature, "strong")[0])).toBe("Avery Finch");
    expect(
      elements(signature, "a").map((link) => link.attributes?.href)
    ).toStrictEqual(["tel:+12025550129", "mailto:avery@lumen.example"]);
    expect(
      elements(elements(document, "blockquote")[0], "signature")
    ).toHaveLength(0);

    const rendered = renderMailBody(document);

    expect(
      elements(parseBodyHtml(rendered, { layout: false }), "signature")
    ).toHaveLength(0);
    expect(
      elements(parseBodyHtml(rendered), "signature").filter(
        ({ attributes }) => !keepsAuthoredText(attributes?.signatureEvidence)
      )
    ).toHaveLength(0);

    const nested = "<div>".repeat(28) + identity + "</div>".repeat(28);

    const wrapped = parseBodyHtml(
      `<p>The final print is ready.</p><hr>${nested}${rows}`,
      { from: sender }
    );

    expect(tags(wrapped.children)).toStrictEqual(["p", "signature"]);

    for (const absentOrOther of [undefined, "workshop@other.example"]) {
      expect(
        elements(
          parseBodyHtml(html, { from: absentOrOther, layout: false }),
          "signature"
        )
      ).toHaveLength(0);
      expect(
        elements(
          parseBodyHtml(html, { from: absentOrOther }),
          "signature"
        ).filter(
          ({ attributes }) => !keepsAuthoredText(attributes?.signatureEvidence)
        )
      ).toHaveLength(0);
    }

    for (const [introduction, supplied] of [
      ["For the inspection, contact this engineer:", card],
      ["The selected contact is shown below.", identity + rows],
      [
        "The final print is ready.",
        `<table><tr><th>Formatted example</th></tr><tr><td>${card}</td></tr></table>`,
      ],
    ]) {
      expect(
        elements(
          parseBodyHtml(`<p>${introduction}</p>${supplied}`, { from: sender }),
          "signature"
        )
      ).toHaveLength(0);
    }
  });
});

describe("Markdown body tree", () => {
  test("GFM tables retain column alignment, escaped pipes and formatted cells in the body tree", () => {
    const document = parseBodyMarkdown(
      "| Material | Units |\n| :--- | ---: |\n| *Pine* \\| oak | **7** |\n| Willow |"
    );

    const [table] = elements(document, "table");
    const headers = elements(table, "th");
    const cells = elements(table, "td");

    expect(headers.map((cell) => cell.attributes?.scope)).toStrictEqual([
      "col",
      "col",
    ]);
    expect(headers.map(textOf)).toStrictEqual(["Material", "Units"]);
    expect(headers.map((cell) => cell.attributes?.align)).toStrictEqual([
      "left",
      "right",
    ]);
    expect(cells.map(textOf)).toStrictEqual(["Pine | oak", "7", "Willow", ""]);
    expect(elements(cells[0], "em").map(textOf)).toStrictEqual(["Pine"]);
    expect(elements(cells[1], "strong").map(textOf)).toStrictEqual(["7"]);
    expect(renderMailBody(document)).toContain("<table");

    const plain = renderMailBody(document, { format: "text" });

    expect(plain).toMatch(
      /Material[\s\S]*Units[\s\S]*Pine \| oak[\s\S]*7[\s\S]*Willow/u
    );
    expect(plain).not.toContain("<table");
  });

  test("nested reply history owns the referenced image and the linked mention", () => {
    const document = parseBodyMarkdown(
      "Latest.\n\n> Review from [@Robin](mailto:robin@example.test)\n>\n> > The *earlier* plan\n> >\n> > ![East path][map]\n\n[map]: cid:map@example.test"
    );

    const [outer, inner] = elements(document, "blockquote");

    expect(elements(outer, "a")[0]?.attributes?.mention).toStrictEqual({
      address: "robin@example.test",
      kind: "mailbox",
    });
    expect(elements(inner, "img")[0]?.attributes).toMatchObject({
      alt: "East path",
      src: "cid:map@example.test",
    });
    expect(elements(inner, "em").map(textOf)).toStrictEqual(["earlier"]);
  });

  test("literal HTML, inline code and fenced table examples stay inert", () => {
    const document = parseBodyMarkdown(
      'Keep <b>literal</b> and `<em>*example*</em>`.\n\n~~~md\n| H |\n| - |\n| V |\n-- \n~~~\n\n<img src="cid:ignored@example.test">'
    );

    expect(elements(document, "table")).toHaveLength(0);
    expect(elements(document, "signature")).toHaveLength(0);
    expect(elements(document, "img")).toHaveLength(0);
    expect(elements(document, "em")).toHaveLength(0);
    expect(textOf(document)).toContain("<b>literal</b>");
    expect(textOf(document)).toContain("<em>*example*</em>");
    expect(textOf(document)).toContain("| H |\n| - |\n| V |");
    expect(renderMailBody(document)).toContain("&lt;img");
  });

  test("a signature starts at a standalone mail delimiter and ends before the quoted reply", () => {
    const document = parseBodyMarkdown(
      "Next\n--\n\nConfirmed.\n\n-- \n[Archive desk][address]\n\n> Before.\n\n[address]: mailto:archive@example.test"
    );

    expect(elements(document, "h2").map(textOf)).toStrictEqual(["Next"]);

    const [signature] = elements(document, "signature");

    expect(textOf(signature)).toContain("--");
    expect(renderMailBody(document, { format: "text" })).toContain(
      "Confirmed.\n\n-- \nArchive desk <archive@example.test>\n\n> Before."
    );
    expect(elements(signature, "a")[0]?.attributes?.href).toBe(
      "mailto:archive@example.test"
    );
    expect(elements(signature, "blockquote")).toHaveLength(0);
    expect(
      elements(document, "blockquote").map((node) => textOf(node).trim())
    ).toStrictEqual(["Before."]);
  });

  test("task lists keep their check state in email and unrelated pipe prose stays prose", () => {
    const document = parseBodyMarkdown(
      "What | when?\n\n- [x] Book room\n- [ ] Send reminder"
    );

    expect(elements(document, "table")).toHaveLength(0);
    expect(
      elements(document, "li").map((node) => textOf(node).trim())
    ).toStrictEqual(["[x] Book room", "[ ] Send reminder"]);
  });

  test("links with unsupported schemes keep their readable labels without a destination", () => {
    const document = parseBodyMarkdown(
      "[Agenda](file:///agenda.txt) and ![Floor plan](file:///plan.png)."
    );

    expect(textOf(document)).toContain("Agenda");
    expect(renderMailBody(document)).not.toContain("file:");
  });

  test("recognizes an unmarked Markdown footer and retains its inline formatting and link targets", () => {
    const document = parseBodyMarkdown(
      "The sample is ready for inspection.\n\nBest regards,  \n**River Linden**  \nGrove Supply Ltd  \n[Email](mailto:river@grove.example)  \n[Call](tel:+12025550134)"
    );

    const [signature] = elements(document, "signature");

    expect(signature).toBeDefined();
    expect(textOf(signature)).toContain("Best regards,");
    expect(textOf(signature)).not.toContain("inspection");
    expect(textOf(elements(signature, "strong")[0])).toBe("River Linden");
    expect(elements(signature, "a")[1]?.attributes?.href).toBe(
      "tel:+12025550134"
    );
  });

  test("maps a Markdown rule and inline contact icons to a signature without changing the links or quoted example", () => {
    const card =
      "---\n\n**Avery Finch** | Studio engineer  \n[✉](mailto:avery@lumen.example) · [☎](tel:+12025550129)";

    const sender = "avery@lumen.example";
    const source = `The final print is ready.\n\n${card}`;
    const document = parseBodyMarkdown(source, { from: sender });
    const [signature] = elements(document, "signature");

    expect(signature?.attributes?.signatureEvidence).toBe("sender");
    expect(elements(signature, "hr")).toHaveLength(1);
    expect(
      elements(signature, "a").map((link) => link.attributes?.href)
    ).toStrictEqual(["mailto:avery@lumen.example", "tel:+12025550129"]);

    for (const absentOrOther of [undefined, "support@other.example"]) {
      expect(
        elements(
          parseBodyMarkdown(source, { from: absentOrOther }),
          "signature"
        )
      ).toHaveLength(0);
    }

    const example = card
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n");

    expect(
      elements(
        parseBodyMarkdown(`The sender used this layout:\n\n${example}`, {
          from: sender,
        }),
        "signature"
      )
    ).toHaveLength(0);
  });
});

describe("markdown rendering and extensible elements", () => {
  test("renders incoming HTML and plain-text ASTs to clean, safe Markdown", () => {
    const html = [
      "<h1>Report</h1>",
      "<h3>Details</h3>",
      '<p>See <strong>bold</strong>, <em>italic</em>, <s>old</s>, <code>`a`</code> and <a href="https://ok.example/a(1)">Link</a>.</p>',
      '<p>Bad <a href="javascript:alert(1)">script</a> and <img src="cid:plan@example.test" alt="Plan [1]" width="320" height="200"> and <img src="javascript:x" alt="Fallback">.</p>',
      "<pre><code>```ts\nconst x = 1;\n```\n</code></pre>",
      '<ol start="3"><li>Third<br>line</li><li>Fourth</li></ol>',
      "<ul><li>Alpha<ul><li>Nested</li></ul></li></ul>",
      "<blockquote><p>Quoted</p><blockquote><p>Deeper</p></blockquote></blockquote>",
      "<hr>",
      '<table><caption>Summary</caption><thead><tr><th align="left">Item</th><th align="center">Qty</th><th align="right">Total</th><th>Note</th></tr></thead><tbody><tr><td>A|B</td><td>2</td><td>10</td><td>ok</td></tr></tbody></table>',
      '<table role="presentation"><caption>Layout</caption><tr><td>Col 1</td><td>Col 2</td></tr></table>',
      '<div class="moz-signature"><p>Harbor desk</p></div>',
    ].join("");

    const doc = parseHtmlMailBody(html);
    const md = renderMailBody(doc, { format: "markdown" });

    expect(md).toContain("# Report");
    expect(md).toContain("### Details");
    expect(md).toContain("**bold**");
    expect(md).toContain("*italic*");
    expect(md).toContain("~~old~~");
    expect(md).toContain("`` `a` ``");
    expect(md).toContain("[Link](https://ok.example/a%281%29)");
    expect(md).toContain("Bad script");
    expect(md).not.toMatch(/javascript:/iu);
    expect(md).toContain("![Plan \\[1\\]](cid:plan@example.test)");
    expect(md).toContain("Fallback");
    expect(md).toContain("````\n```ts\nconst x = 1;\n```\n````");
    expect(md).toContain("3. Third  \n   line\n4. Fourth");
    expect(md).toContain("- Alpha\n  - Nested");
    expect(md).toContain("> Quoted\n>\n>> Deeper");
    expect(md).toContain("---");
    expect(md).toContain(
      "Summary\n\n| Item | Qty | Total | Note |\n| :--- | :---: | ---: | --- |\n| A\\|B | 2 | 10 | ok |"
    );
    expect(md).toContain("Layout\n\nCol 1\n\nCol 2");
    expect(md).toContain("-- \nHarbor desk");

    const plainDoc = parseTextMailBody("Hello *world* <tag>.\n-- \nAda");
    expect(renderMailBody(plainDoc, { format: "markdown" })).toBe(
      "Hello \\*world\\* &lt;tag>.\n\n-- \nAda"
    );
  });

  test("handles empty tables, mailbox mentions, uncertain signatures, and blank emphasis in Markdown", () => {
    const doc: MailBodyDocument = {
      children: [
        {
          children: [
            {
              attributes: {
                mention: { address: "ada@example.test", kind: "mailbox" },
              },
              children: [{ type: "text", value: "@Ada" }],
              tag: "a",
              type: "element",
            },
            { type: "text", value: " " },
            {
              children: [{ type: "text", value: "   " }],
              tag: "strong",
              type: "element",
            },
            {
              attributes: { href: "https://example.test" },
              children: [],
              tag: "a",
              type: "element",
            },
          ],
          tag: "p",
          type: "element",
        },
        {
          children: [
            {
              children: [{ type: "text", value: "Empty" }],
              tag: "caption",
              type: "element",
            },
          ],
          tag: "table",
          type: "element",
        },
        {
          children: [],
          tag: "table",
          type: "element",
        },
        {
          attributes: { signatureEvidence: "layout" },
          children: [{ type: "text", value: "Visible footer" }],
          tag: "signature",
          type: "element",
        },
        {
          children: [{ type: "text", value: "-- " }],
          tag: "signature",
          type: "element",
        },
      ],
      type: "document",
    };

    const md = renderMailBody(doc, { format: "markdown" });

    expect(md).toContain("[@Ada](mailto:ada@example.test)");
    expect(md).toContain("[https://example.test](https://example.test)");
    expect(md).toContain("Empty");
    expect(md).toContain("Visible footer");
    expect(md).not.toContain("-- \n");
  });

  test("supports extensible renderElement overrides across markdown, html, and text", () => {
    const html =
      '<p>See <img src="https://files.example/img.png" alt="Chart" width="640" height="480"></p><div class="moz-signature"><p>Ada</p></div>';

    const doc = parseHtmlMailBody(html);

    const customMarkdown = renderMailBody(doc, {
      format: "markdown",
      renderElement(node, { renderChildren, renderDefault }) {
        if (node.tag === "img" && node.attributes?.src) {
          const w = node.attributes.width ?? "auto";
          const h = node.attributes.height ?? "auto";

          return `![${node.attributes.alt ?? ""}](${node.attributes.src} "size=${w}x${h}")`;
        }

        if (node.tag === "signature") {
          return `:::signature\n${renderChildren()}\n:::`;
        }

        return renderDefault();
      },
    });

    expect(customMarkdown).toBe(
      'See ![Chart](https://files.example/img.png "size=640x480")\n\n:::signature\nAda\n:::'
    );

    const customHtml = renderMailBody(doc, {
      format: "html",
      renderElement(node, { renderChildren }) {
        if (node.tag === "signature") {
          return `<footer data-custom="1">${renderChildren()}</footer>`;
        }
      },
    });

    expect(customHtml).toContain('<footer data-custom="1"><p>Ada</p></footer>');

    const customText = renderMailBody(doc, {
      format: "text",
      renderElement(node) {
        if (node.tag === "img") {
          return `[IMG:${node.attributes?.alt ?? ""}]`;
        }
      },
    });

    expect(customText).toContain("[IMG:Chart]");
  });

  test("decodes entities, task lists, ordered starts, and mentions directly from Markdown tokens", () => {
    const md = [
      "#### Heading 4",
      "##### Heading 5",
      "###### Heading 6",
      "",
      "Ready &amp; &#x1F33F; &#0; &#xD800; &unknown; @[@Robin](mailto:robin@example.test) and @ [Robin](mailto:robin@example.test)",
      "",
      "- [x] Done",
      "- [ ] Open",
      "",
      "5. Fifth",
      "6. Sixth",
      "",
      "```",
      "const a = 1 < 2;",
      "```",
      "",
      "<div>raw</div>",
    ].join("\n");

    const doc = parseMarkdownMailBody(md);
    const rendered = renderMailBody(doc, { format: "text" });

    expect(rendered).toContain("Heading 4");
    expect(rendered).toContain("Heading 6");
    expect(rendered).toContain("Ready & 🌿 \uFFFD \uFFFD &unknown;");
    expect(rendered).toContain("- [x] Done");
    expect(rendered).toContain("- [ ] Open");
    expect(rendered).toContain("5. Fifth");
    expect(rendered).toContain("const a = 1 < 2;");
    expect(rendered).toContain("<div>raw</div>");
  });
});
