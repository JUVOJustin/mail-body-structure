import { describe, expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { htmlMailMarkdown, textMailMarkdown } from "../src/markdown.ts";
import type { MailMarkdownOptions, MarkdownPlugin } from "../src/markdown.ts";

const elapsed = (run: () => void) => {
  const started = performance.now();

  run();

  return performance.now() - started;
};

// The fastest of three runs, so that compiling and collecting garbage do not count.
const fastest = (run: () => void) =>
  Math.min(elapsed(run), elapsed(run), elapsed(run));

/** The Markdown read back and rendered as HTML and as text, as a reply would show it. */
const roundTrip = (markdown: string) => {
  const document = parseMailBody({ format: "markdown", value: markdown });

  return {
    html: renderMailBody(document),
    text: renderMailBody(document, { format: "text" }),
  };
};

describe("malformed HTML", () => {
  // Each result is what a browser shows for the same markup, as Markdown.
  const cases: [string, string, string][] = [
    [
      "unclosed tags",
      "<p>alpha <b>bravo <i>charlie<p>delta",
      "alpha **bravo *charlie***\n\ndelta",
    ],
    [
      "misnested tags",
      "<b>alpha <i>bravo</b> charlie</i> delta",
      "**alpha *bravo*** charlie delta",
    ],
    [
      "stray closing tags",
      "alpha</td></tr></table> bravo</div></p>",
      "alpha bravo",
    ],
    ["an unterminated comment", "alpha <!-- bravo", "alpha"],
    ["an unterminated script", "alpha <script>bravo", "alpha"],
    ["an unterminated style", "alpha <style>bravo", "alpha"],
    [
      "CDATA, a comment in HTML",
      "alpha <![CDATA[bravo]]> charlie",
      "alpha charlie",
    ],
    [
      "duplicate html and body",
      "<html><body>alpha</body></html><html><body>bravo</body></html>",
      "alpha\n\nbravo",
    ],
    [
      "unquoted attributes",
      "<p class=note id=x>alpha <a href=https://x.example/a>bravo</a></p>",
      "alpha [bravo](https://x.example/a)",
    ],
    [
      "a quote that swallows markup up to the next quote",
      "<p id='y data=\"z>alpha</p><img src=a alt='d>e'>",
      "e'>",
    ],
    [
      "an attribute value that never ends",
      '<p title="open>alpha</p><p>bravo</p>',
      "",
    ],
    [
      "broken and unknown entities",
      "alpha&nbsp bravo &#xZZ; charlie &#0; delta &#x110000; echo &bogus; &#55296; &amp",
      "alpha\u00A0 bravo &#xZZ; charlie \uFFFD delta \uFFFD echo &bogus; \uFFFD \\&",
    ],
    [
      "null bytes and control characters",
      "alpha\u0000bravo\u0001\u0007 charlie\u001B\u007F delta\tend",
      "alphabravo charlie delta end",
    ],
    [
      "character references to controls and line breaks",
      "<p>a&#1;b&#x7f;c&#27;d&#13;e\ff&#xD800;g&#x85;h</p><pre>x&#0;y&#13;z</pre>",
      "abcd\ne f\uFFFDg…h\n\n```\nx\uFFFDy\nz\n```",
    ],
    [
      "lone surrogates",
      "alpha \uD800 bravo \uDFFF charlie",
      "alpha \uFFFD bravo \uFFFD charlie",
    ],
    ["a byte order mark", "\uFEFF<p>alpha</p>", "alpha"],
    [
      "CRLF and CR line endings",
      "<p>alpha\r\nbravo\rcharlie</p><pre>one\r\ntwo</pre>",
      "alpha bravo charlie\n\n```\none\ntwo\n```",
    ],
    [
      "right-to-left text and emoji",
      "<p dir=rtl>שלום עולם مرحبا 👩‍👩‍👧 🇩🇪</p>",
      "שלום עולם مرحبا 👩‍👩‍👧 🇩🇪",
    ],
    [
      "zero-width characters",
      "<p>al\u200Bpha\u200C bra\u200Dvo \u2060 charlie</p>",
      "al\u200Bpha\u200C bra\u200Dvo \u2060 charlie",
    ],
    [
      "base and meta noise",
      "<base href='https://x.example/'><meta charset=utf-8><p>alpha <a href='rel'>bravo</a> <img src='i.png' alt=charlie></p>",
      "alpha [bravo](https://x.example/rel) ![charlie](https://x.example/i.png)",
    ],
    ["a fragment without html", "alpha <b>bravo</b>", "alpha **bravo**"],
    [
      "angle brackets as text",
      "a < b > c << d <3",
      "a &lt; b > c &lt;&lt; d &lt;3",
    ],
    ["tag soup", "<<p>>alpha</</p>> <p <p>bravo", "&lt;\n\n\\>alpha>\n\nbravo"],
    [
      "nested links, each closing the one before",
      `${'<a href="https://x.example">'.repeat(5)}alpha`,
      "[alpha](https://x.example)",
    ],
    ["the empty string", "", ""],
    ["only whitespace", " \n\t \r\n ", ""],
    ["only comments", "<!-- a --><!-- b -->", ""],
  ];

  test.each(cases)("%s", (_name, html, markdown) => {
    expect(htmlMailMarkdown(html)).toBe(markdown);

    const { html: rendered, text } = roundTrip(markdown);
    expect(rendered).not.toMatch(/[\0\uD800-\uDFFF]/u);
    expect(text).not.toMatch(/[\0\uD800-\uDFFF]/u);
  });

  test("plain text with odd line endings, controls and surrogates", () => {
    expect(
      textMailMarkdown(
        "\uFEFFalpha\r\nbravo\rcharlie\u0000\r\n\r\n> delta \uD83D\n\t\n"
      )
    ).toBe("alpha  \nbravo  \ncharlie\n\n> delta \uFFFD");
    expect(textMailMarkdown("")).toBe("");
    expect(textMailMarkdown(" \n\t\r\n")).toBe("");
  });

  test("data tables nested past mdream's table depth lose their text without layoutBlocks", () => {
    const html = `${"<table><tr><td>".repeat(300)}alpha`;

    expect(htmlMailMarkdown(html)).toBe("alpha");
    expect(htmlMailMarkdown(html, { layoutBlocks: false })).not.toContain(
      "alpha"
    );
  });
});

const nested = (open: string, close: string, depth: number) =>
  `${open.repeat(depth)}alpha omega${close.repeat(depth)}`;

describe("extremes", () => {
  const cases: [string, () => string, number, string][] = [
    [
      "10,000 nested div",
      () => nested("<div>", "</div>", 10_000),
      500,
      "alpha omega",
    ],
    [
      "10,000 nested tables",
      () => nested("<table><tr><td>", "</td></tr></table>", 10_000),
      500,
      "alpha omega",
    ],
    [
      "10,000 nested blockquote",
      () => nested("<blockquote>", "</blockquote>", 10_000),
      500,
      `${"> ".repeat(32)}alpha omega`,
    ],
    [
      "10,000 unclosed div",
      () => `${"<div>".repeat(10_000)}alpha omega`,
      500,
      "alpha omega",
    ],
    [
      "10,000 nested lists",
      () => nested("<ul><li>", "</li></ul>", 10_000),
      500,
      `${"  ".repeat(31)}- alpha omega`,
    ],
    [
      "a 5 MB body",
      () => "<p>alpha bravo charlie delta echo foxtrot.</p>\n".repeat(120_000),
      5000,
      "foxtrot.\n\nalpha",
    ],
    [
      "one 1 MB line without spaces",
      () => `<p>${"x".repeat(1_000_000)}</p>`,
      500,
      "xxxxxxxx",
    ],
    [
      "a 1 MB run of address characters without an at sign",
      () => `<p>${"a.".repeat(500_000)}</p>`,
      500,
      "a.a.a.",
    ],
    [
      "50,000 images",
      () => '<img src="https://i.example/a.png" alt="pic">'.repeat(50_000),
      3000,
      "![pic](https://i.example/a.png)![pic]",
    ],
    [
      "1 MB attribute values",
      () =>
        `<a href="https://x.example/${"a".repeat(1_000_000)}" title="${"t".repeat(1_000_000)}">alpha omega</a>`,
      500,
      "[alpha omega](https://x.example/aaaa",
    ],
  ];

  test.each(cases)(
    "%s converts within the bound and keeps its text",
    (_name, build, bound, kept) => {
      const html = build();
      let markdown = "";

      expect(
        fastest(() => {
          markdown = htmlMailMarkdown(html);
        })
      ).toBeLessThan(bound);
      expect(markdown).toContain(kept);
      expect(fastest(() => roundTrip(markdown))).toBeLessThan(bound * 2);
    },
    60_000
  );

  const texts: [string, () => string, number, string][] = [
    [
      "10,000 quote markers on one line",
      () => `${"> ".repeat(10_000)}alpha`,
      500,
      "alpha",
    ],
    [
      "10,000 lines quoted up to 300 levels",
      () =>
        Array.from(
          { length: 10_000 },
          (_, i) => `${">".repeat(i % 300)} alpha`
        ).join("\n"),
      2000,
      "alpha",
    ],
    [
      "a 5 MB text",
      () => "alpha bravo charlie delta echo foxtrot.\n".repeat(130_000),
      5000,
      "foxtrot.  \nalpha",
    ],
    ["one 1 MB word", () => "a".repeat(1_000_000), 500, "aaaa"],
    // The final check reads it with marked, whose GFM mail address scan takes most of the time.
    ["a 1 MB run of at signs", () => "a@".repeat(500_000), 1000, "a@a@"],
  ];

  test.each(texts)(
    "text: %s converts within the bound and keeps its text",
    (_name, build, bound, kept) => {
      const text = build();
      let markdown = "";

      expect(
        fastest(() => {
          markdown = textMailMarkdown(text);
        })
      ).toBeLessThan(bound);
      expect(markdown).toContain(kept);
      expect(fastest(() => roundTrip(markdown))).toBeLessThan(bound * 2);
    },
    60_000
  );
});

describe("fallback", () => {
  const failing: MarkdownPlugin = {
    processTextNode: () => {
      throw new Error("plugin failed");
    },
  };

  test("a failing conversion returns the body's text, escaped as Markdown", () => {
    const markdown = htmlMailMarkdown(
      "<p>*alpha* [bravo](c) # charlie</p><p>1. delta<br>- echo<br>&lt;tag&gt; under_score</p><blockquote>quoted</blockquote>",
      { plugins: [failing] }
    );

    expect(markdown).toBe(
      "\\*alpha\\* \\[bravo\\](c) # charlie  \n1\\. delta  \n\\- echo  \n&lt;tag\\> under\\_score  \nquoted"
    );
    expect(roundTrip(markdown).text).toBe(
      "*alpha* [bravo](c) # charlie\n1. delta\n- echo\n<tag> under_score\nquoted"
    );
  });

  test("the fallback also covers plain text and leading block markers", () => {
    expect(
      textMailMarkdown("# alpha\n\n+ bravo\n=====\n    indented", {
        plugins: [failing],
      })
    ).toBe("\\# alpha  \n\\+ bravo  \n\\=====  \nindented");
  });
});

// Park–Miller: every product stays below 2^53, so the sequence is exact and does not repeat
// within the inputs drawn here.
const generator = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};

interface Generated {
  html: string;
  /** Words a reader of the mail sees. */
  visible: string[];
  /** Words in elements that `hiddenContent` drops. */
  hidden: string[];
  /** Words in elements every conversion drops. */
  dropped: string[];
}

// Words are numbered across all inputs, so no word is part of another or of two neighbours.
let wordCount = 0;

const generate = (random: () => number): Generated => {
  const visible: string[] = [];
  const hidden: string[] = [];
  const dropped: string[] = [];

  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)];

  const word = (into: string[]) => {
    wordCount += 1;
    const value = `w${wordCount}x`;
    into.push(value);

    return value;
  };

  const separators = [
    " ",
    " ",
    "&nbsp;",
    "\n",
    "\r\n",
    " &amp; ",
    " 🙂 ",
    " &zwnj;",
    " مرحبا ",
    "\u0000",
    ", ",
  ];

  const text = (into: string[]) =>
    Array.from({ length: 1 + Math.floor(random() * 3) }, () => word(into)).join(
      pick(separators)
    );

  const inlineTags = [
    "b",
    "i",
    "strong",
    "em",
    "u",
    "sup",
    "sub",
    "span",
    "font",
    "s",
    "code",
    "o:p",
  ];

  const blockTags = ["p", "div", "blockquote", "h1", "h3", "center", "pre"];

  // Each choice draws its word only when chosen.
  const images = [
    (into: string[]) =>
      `<img src="https://i.example/p.png" alt="${word(into)}">`,
    (into: string[]) =>
      `<img src="data:image/png;base64,iVBORw0KGgo=" alt="${word(into)}">`,
    (into: string[]) => `<img src="cid:part@x.example" alt="${word(into)}">`,
    () =>
      `<img src="https://t.example/o.gif" width="1" height="1" alt="${word(dropped)}">`,
    () =>
      `<img src="https://t.example/o.gif" style="display:none" alt="${word(dropped)}">`,
    () => "<br>",
    () => "<br><br>",
    () => "<hr>",
  ];

  const ignored = [
    () => `<style>.${word(dropped)}{color:red}</style>`,
    () => `<script>var ${word(dropped)} = 1;</script>`,
    () => `<!-- ${word(dropped)} -->`,
    () => `<!--[if mso]><v:rect>${word(dropped)}</v:rect><![endif]-->`,
  ];

  const hrefs = [
    "https://x.example/a_b",
    "mailto:a@x.example",
    "tel:+15550100",
    "#top",
  ];

  const malformed = [
    () => pick(["</td></tr></table>", "</div>", "</p>", "</b>", "</li>"]),
    (into: string[]) => `<b>${text(into)}<i>${text(into)}</b>${text(into)}</i>`,
  ];

  /**
   * Markup with words in `into`. Inside hidden content, markup is well formed and holds no link:
   * a parser's error recovery, like a nested link, can move content out of the hidden element.
   */
  const node = (depth: number, into: string[], strict = false): string => {
    const roll = random();

    if (depth > 6 || roll < 0.3) {
      return text(into);
    }

    if (roll < 0.45) {
      const tag = pick(inlineTags);
      const inner = node(depth + 1, into, strict);

      return !strict && random() < 0.1
        ? `<${tag}>${inner}`
        : `<${tag}>${inner}</${tag}>`;
    }

    if (roll < 0.55) {
      return strict
        ? text(into)
        : `<a href="${pick(hrefs)}">${node(depth + 1, into)}</a>`;
    }

    if (roll < 0.62) {
      const children = Array.from(
        { length: 1 + Math.floor(random() * 3) },
        () => node(depth + 1, into, strict)
      );

      const list = pick(["ul", "ol"]);

      return `<${list}>${children.map((child) => `<li>${child}</li>`).join("")}</${list}>`;
    }

    if (roll < 0.7) {
      const cells = Array.from(
        { length: 1 + Math.floor(random() * 3) },
        () => `<td>${node(depth + 1, into, strict)}</td>`
      );

      return `<table${random() < 0.5 ? " width=600" : ""}><tr>${cells.join("")}</tr></table>`;
    }

    if (roll < 0.76) {
      return pick(images)(into);
    }

    if (roll < 0.8) {
      return pick(ignored)();
    }

    if (roll < 0.84) {
      return random() < 0.5
        ? `<span style="display:none">${text(hidden)}</span>`
        : `<div style="display:none">${node(depth + 1, hidden, true)}</div>`;
    }

    if (roll < 0.92) {
      return strict ? text(into) : pick(malformed)(into);
    }

    const tag = pick(blockTags);

    const children = Array.from({ length: 1 + Math.floor(random() * 3) }, () =>
      node(depth + 1, into, strict)
    );

    return `<${tag} class=MsoNormal>${children.join("")}</${tag}>`;
  };

  const first = wordCount;

  const head =
    random() < 0.3 ? `<head><title>${word(dropped)}</title></head>` : "";

  const nodes = Array.from({ length: 1 + Math.floor(random() * 6) }, () =>
    node(0, visible)
  );

  // A body of markup alone, such as one `<br>`, gets a word, so every input is distinct.
  if (wordCount === first) {
    nodes.push(text(visible));
  }

  const body = nodes.join(pick(["", "\n", "\r\n"]));

  const html =
    random() < 0.5
      ? `<html>${head}<body>${body}</body></html>`
      : `${head}${body}`;

  return { dropped, hidden, html, visible };
};

const missing = (expected: readonly string[], output: string) =>
  expected.filter((word) => !output.includes(word));

const present = (expected: readonly string[], output: string) =>
  expected.filter((word) => output.includes(word));

describe("generated mail", () => {
  const random = generator(20_261_210);
  const inputs = Array.from({ length: 600 }, () => generate(random));

  test("the generator produces distinct inputs and distinct markup", () => {
    const templates = new Set(
      inputs.map(({ html }) => html.replaceAll(/w\d+x/gu, "w"))
    );

    expect(new Set(inputs.map(({ html }) => html)).size).toBe(inputs.length);
    expect(templates.size).toBeGreaterThan(inputs.length * 0.95);
  });

  const modes: [string, MailMarkdownOptions][] = [
    ["by default", {}],
    ["without hiddenContent", { hiddenContent: false }],
  ];

  test.each(modes)(
    "every visible word reaches the Markdown and its rendering %s",
    (_name, options) => {
      // Every input is checked, and the report lists each one that loses or keeps a word.
      const failures = inputs.flatMap(({ dropped, hidden, html, visible }) => {
        const markdown = htmlMailMarkdown(html, options);
        const hides = options.hiddenContent !== false;
        const shown = hides ? visible : [...visible, ...hidden];
        const left = hides ? [...dropped, ...hidden] : dropped;
        const rendered = roundTrip(markdown);

        const failure = {
          kept: present(left, markdown),
          lost: missing(shown, markdown),
          lostInHtml: missing(shown, rendered.html),
          lostInText: missing(shown, rendered.text),
        };

        return Object.values(failure).some((list) => list.length)
          ? [{ html, markdown, ...failure }]
          : [];
      });

      expect(failures).toEqual([]);
    },
    60_000
  );

  test("every word of generated text reaches the Markdown and its rendering", () => {
    const draw = generator(7919);
    const texts = new Set<string>();

    for (let i = 0; i < 600; i += 1) {
      const start = wordCount;

      const written = Array.from(
        { length: 1 + Math.floor(draw() * 30) },
        (_, n) => `w${start + n}x`
      );

      wordCount += written.length;

      const lines = written.map(
        (word) =>
          `${">".repeat(Math.floor(draw() * 4))}${draw() < 0.2 ? "" : " "}${word}${draw() < 0.1 ? "\n" : ""}`
      );

      const text = lines.join(draw() < 0.2 ? "\r\n" : "\n");

      texts.add(text);

      const markdown = textMailMarkdown(text);
      const rendered = roundTrip(markdown);

      expect({ missing: missing(written, markdown), text }).toEqual({
        missing: [],
        text,
      });
      expect({ missing: missing(written, rendered.text), text }).toEqual({
        missing: [],
        text,
      });
    }

    expect(texts.size).toBe(600);
  });
});
