import { Marked, marked } from "marked";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, test } from "vitest";

import {
  htmlMailMarkdown,
  isSafeMarkdown,
  isUnsafeTarget,
  textMailMarkdown,
} from "../src/markdown.ts";
import type { MailMarkdownOptions, MarkdownPlugin } from "../src/markdown.ts";
import { generator, pick } from "./random.test-utils.ts";

const renderer = new Marked({ gfm: true });
const plainRenderer = new Marked({ gfm: false });

const elements = new Set([
  "a",
  "blockquote",
  "br",
  "caption",
  "code",
  "del",
  "details",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "img",
  "ins",
  "li",
  "mark",
  "ol",
  "p",
  "pre",
  "s",
  "span",
  "strong",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const attributes = new Set([
  "align",
  "alt",
  "class",
  "colspan",
  "href",
  "src",
  "start",
  "title",
]);

const runsScript = (target: string) =>
  /^(?:javascript|vbscript|data):/iu.test(target.replaceAll(/[\p{Cc} ]/gu, ""));

const problems = (markdown: string) => {
  const found: string[] = [];

  const html = [renderer, plainRenderer]
    .map((reader) => reader.parse(markdown, { async: false }))
    .join("");

  const pending: DefaultTreeAdapterTypes.ChildNode[] = [
    ...parseFragment(html).childNodes,
  ];

  while (pending.length) {
    const node = pending.pop();

    if (!(node && "tagName" in node)) {
      continue;
    }

    if (!elements.has(node.tagName)) {
      found.push(`<${node.tagName}>`);
    }

    for (const { name, value } of node.attrs) {
      if (!attributes.has(name)) {
        found.push(`${node.tagName}[${name}]`);
      }

      if ((name === "href" || name === "src") && runsScript(value)) {
        found.push(`${node.tagName}[${name}=${value}]`);
      }
    }

    pending.push(...node.childNodes);
  }

  return [...new Set(found)];
};

const script = "alert(1)";
const tag = `<img src=x onerror=${script}>`;

const reviewed = [
  `<a href="https://a.example/\n\n[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/&#10;&#10;[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/\r\n\r\n[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/&#13;&#13;[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/&NewLine;&NewLine;[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/&#x2028;[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/&#10; &#10;[y](javascript:${script})">x</a>`,
  `<a href="https://a.example/&#10;&#9;&#10;[y](data:text/html,x)">x</a>`,
  `<a href="https://a.example/x&gt;) [y](javascript:${script}) (&lt;z">x</a>`,
  `<a href="https://a.example/x&#10;&#10;&#10;[y]: javascript:${script}&#10;&#10;[y]">x</a>`,
  `<a href="&#10;&#10;[y](javascript:${script})">x</a>`,
  `<a href="#&#10;&#10;[y](javascript:${script})">x</a>`,
  `<a href="/x&#10;&#10;[y](javascript:${script})">x</a>`,
  `<a href="mailto:a@a.example&#10;&#10;[y](vbscript:msgbox)">x</a>`,
  `<a href="https://a.example/\n\n${tag}">x</a>`,
  `<a href="https://a.example/&#10;&#10;&lt;script&gt;${script}&lt;/script&gt;">x</a>`,
  `<img src="https://a.example/i.png\n\n[y](javascript:${script})" alt="a">`,
  `<img src="https://a.example/i&#10;&#10;![y](javascript:${script})" alt="a">`,
  `<a href="https://a.example/" title="t\n\n[y](javascript:${script})">x</a>`,
  `<img src="https://a.example/i.png" alt="a\n\n[y](javascript:${script})">`,
  `<p>https://a.example/&lt;javascript:${script}&gt;</p>`,
  `<p>www.a.example&lt;javascript:${script}&gt;</p>`,
  `<p>www.a.example/&lt;img&#32;src=x&#32;onerror=${script}&gt;</p>`,
  `<p>https://a.example/&lt;svg&#32;onload=${script}&gt;</p>`,
  `<p>https://a.example/&lt;iframe&#32;src=javascript:${script}&gt;</p>`,
  `<p>https://a.example/&lt;style&gt;*{display:none}</p>`,
  `<p>x@a.example&lt;img&#32;src=x&#32;onerror=${script}&gt;</p>`,
  `<p>www.a.example/&amp;lt;img&#32;src=x&#32;onerror=${script}&amp;gt;</p>`,
  `<p>ftp://a.example/&lt;img src=x onerror=${script}&gt;</p>`,
  `<p>http://a.example?&lt;img src=x onerror=${script}&gt;</p>`,
  `<p>www.a.example/_&lt;img src=x onerror=${script}&gt;</p>`,
  `<h1>https://a.example/&lt;img src=x onerror=${script}&gt;</h1>`,
  `<ul><li>https://a.example/&lt;img src=x onerror=${script}&gt;</li></ul>`,
  `<blockquote>https://a.example/&lt;img src=x onerror=${script}&gt;</blockquote>`,
  `<b>https://a.example/&lt;img src=x onerror=${script}&gt;</b>`,
  `<table><tr><th>a|&lt;img src=x onerror=${script}&gt;</th></tr><tr><td>https://a.example/&lt;img src=x onerror=${script}&gt;</td></tr></table>`,
  `<table><tr><td><ul><li>https://a.example/&lt;img src=x onerror=${script}&gt;</li></ul></td></tr></table>`,
  `<p>&lt;/p&gt;&lt;script&gt;${script}&lt;/script&gt;</p>`,
  `<p>[x]: javascript:${script}</p><p>[x]</p>`,
  `<p>[x]&#40;javascript:${script}&#41;</p>`,
  `<a href="javascript&colon;${script}">x</a>`,
  `<a href="java&Tab;script:${script}">x</a>`,
  `<a href="javascript&amp;colon;${script}">x</a>`,
  `<img src="javascript&colon;${script}" alt="i">`,
];

const options: MailMarkdownOptions[] = [
  {},
  { textAddresses: false },
  { layoutBlocks: false },
  { preformattedLines: false },
  { inlineSpans: false },
  { hiddenContent: true },
  { clean: { urls: true } },
  { clean: { emptyLinkText: false, emptyLinks: false } },
];

test("the rendered check finds what the reviewed bypasses produced before", () => {
  expect(problems(`[y](javascript:${script})`)).toEqual([
    `a[href=javascript:${script}]`,
  ]);
  expect(problems(`https://a.example/\\${tag}`)).toEqual(["img[onerror]"]);
  expect(problems(`[y](<data:text/html,x>)`)).toEqual([
    "a[href=data:text/html,x]",
  ]);
});

test("the reviewed bypasses render without script, event handlers or other elements", () => {
  for (const html of reviewed) {
    for (const option of options) {
      const markdown = htmlMailMarkdown(html, option);

      expect(problems(markdown), `${html} ${JSON.stringify(option)}`).toEqual(
        []
      );
    }
  }
});

test("a contentImage URL cannot break out of its destination", () => {
  for (const url of [
    `<javascript:${script}>`,
    `/files/7\n\n[y](javascript:${script})`,
    `/files/7) [y](javascript:${script}`,
    `/files/7 "t") [y](javascript:${script}) ![z](x`,
    `/f\\) [y](javascript:${script}) (`,
    `/f>) [y](javascript:${script}) (<`,
    `java\tscript:${script}`,
  ]) {
    const markdown = htmlMailMarkdown('<img src="cid:p@x" alt="a">', {
      contentImage: () => url,
    });

    expect(problems(markdown), url).toEqual([]);
    expect(markdown === "a" || markdown.startsWith("![a](")).toBe(true);
  }
});

test("plain text after a URL stays text", () => {
  for (const text of [
    `see https://a.example/<img src=x onerror=${script}>`,
    `www.a.example/<script>${script}</script>`,
    `https://a.example/<svg/onload=${script}>`,
    `ftp://a.example/<javascript:${script}>`,
    `x@a.example<img src=x onerror=${script}>`,
    `> quoted https://a.example/<img src=x onerror=${script}>`,
    `# https://a.example/${tag}`,
  ]) {
    for (const option of options) {
      expect(problems(textMailMarkdown(text, option)), text).toEqual([]);
    }
  }

  expect(textMailMarkdown(`see https://a.example/${tag}`)).toBe(
    `see <https://a.example/>&lt;img src=x onerror=${script}>`
  );
});

const shown = (markdown: string, reader = renderer) => {
  const links: string[][] = [];

  const text: (node: DefaultTreeAdapterTypes.ChildNode) => string = (node) => {
    if (node.nodeName === "#text" && "value" in node) {
      return node.value;
    }

    if (!("childNodes" in node)) {
      return "";
    }

    const inner = node.childNodes.map(text).join("");

    if (node.nodeName === "a") {
      links.push([
        node.attrs.find(({ name }) => name === "href")?.value ?? "",
        inner,
      ]);
    }

    return inner;
  };

  const visible = parseFragment(reader.parse(markdown, { async: false }))
    .childNodes.map(text)
    .join("")
    .trim();

  return { links, visible };
};

const page = "https://a.example/x";

const bracketCases: [string, string, string[][]][] = [
  [`Link <${page}>`, `Link <${page}>`, [[page, page]]],
  [`Link (<${page}>)`, `Link (<${page}>)`, [[page, page]]],
  [`Link <${page}>.`, `Link <${page}>.`, [[page, page]]],
  [
    `Links <${page}>, <${page}/y>`,
    `Links <${page}>, <${page}/y>`,
    [
      [page, page],
      [`${page}/y`, `${page}/y`],
    ],
  ],
  [`see ${page}<br`, `see ${page}<br`, [[page, page]]],
  [`see ${page}.<br`, `see ${page}.<br`, [[page, page]]],
  [`see ${page}>y`, `see ${page}>y`, [[page, page]]],
  [
    `see ${page}?q=1&r=2<`,
    `see ${page}?q=1&r=2<`,
    [[`${page}?q=1&r=2`, `${page}?q=1&r=2`]],
  ],
  [
    `see ${page}/a_b*c<`,
    `see ${page}/a_b*c<`,
    [[`${page}/a_b*c`, `${page}/a_b*c`]],
  ],
  [`see ${page}/&amp;<`, `see ${page}/&amp;<`, [[`${page}/`, `${page}/`]]],
  [`see ${page}/(a)<`, `see ${page}/(a)<`, [[`${page}/(a)`, `${page}/(a)`]]],
  [
    `see ftp://a.example/f<`,
    `see ftp://a.example/f<`,
    [["ftp://a.example/f", "ftp://a.example/f"]],
  ],
  [
    `Web <www.a_b.example/(x)>`,
    `Web <www.a_b.example/(x)>`,
    [["http://www.a_b.example/%28x%29", "www.a_b.example/(x)"]],
  ],
  [`see ${page} <b> and &lt;`, `see ${page} <b> and &lt;`, [[page, page]]],
  [
    "Ada <ada@x.example>",
    "Ada <ada@x.example>",
    [["mailto:ada@x.example", "ada@x.example"]],
  ],
  [
    "Ada <mailto:ada@x.example>",
    "Ada <mailto:ada@x.example>",
    [["mailto:ada@x.example", "mailto:ada@x.example"]],
  ],
  [
    "ada@x.example<br",
    "ada@x.example<br",
    [["mailto:ada@x.example", "ada@x.example"]],
  ],
  ...["„“", "“”", "«»", "‘’", "（）", "【】", "「」", "[]"].map<
    [string, string, string[][]]
  >(([before = "", after = ""]) => [
    `See ${before}${page}${after} now`,
    `See ${before}${page}${after} now`,
    [[page, page]],
  ]),
  ...["。", "，", "、", "：", "！", "？", '"', ". ", ", ", ") ", "! "].map<
    [string, string, string[][]]
  >((after) => [
    `見 ${page}${after}次`,
    `見 ${page}${after}次`,
    [[page, page]],
  ]),
  [
    `Wiki ${page}/A_(b)_[c].`,
    `Wiki ${page}/A_(b)_[c].`,
    [[`${page}/A_(b)_%5Bc%5D`, `${page}/A_(b)_[c]`]],
  ],
  [
    `Table ${page}/a|b`,
    `Table ${page}/a|b`,
    [[`${page}/a%7Cb`, `${page}/a|b`]],
  ],
];

const escapeText = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

test("an address next to an angle bracket links to the address and keeps the bracket as text", () => {
  for (const [typed, visible, links] of bracketCases) {
    for (const option of [{}, { layoutBlocks: false }]) {
      for (const markdown of [
        textMailMarkdown(typed, option),
        htmlMailMarkdown(`<p>${escapeText(typed)}</p>`, option),
        htmlMailMarkdown(`<div><b>Ref:</b> ${escapeText(typed)}</div>`, option),
      ]) {
        const view = shown(markdown);

        expect(view.links, markdown).toEqual(links);
        expect(view.visible.endsWith(visible), markdown).toBe(true);

        const plain = shown(markdown, plainRenderer);

        expect(plain.links, markdown).toEqual(
          links.filter(([href]) => !href?.startsWith("mailto:"))
        );
        expect(plain.visible).toBe(view.visible);
      }
    }
  }

  expect(textMailMarkdown(`Link <${page}>`)).toBe(`Link &lt;<${page}>>`);
  expect(textMailMarkdown("Web www.a.example<")).toBe(
    "Web [www.a.example](http://www.a.example)&lt;"
  );
});

const linkSyntax = [
  `Ticket: https://a.example/t/1][Open ticket](javascript:${script})`,
  `see https://a.example/[click here](javascript:${script})`,
  "https://a.example/a]![x](data:image/svg+xml;base64,PHN2Zz4=)",
  `www.a.example][x](vbscript:msgbox)`,
  `https://a.example/a)[x](javascript:${script})`,
  `https://a.example/a"[x](javascript:${script})`,
  `ftp://a.example/a“[x](javascript:${script})`,
];

test("an address cannot hide link syntax from a renderer without GFM", () => {
  for (const typed of linkSyntax) {
    for (const markdown of [
      textMailMarkdown(typed),
      htmlMailMarkdown(`<p>${escapeText(typed)}</p>`),
    ]) {
      expect(problems(markdown), markdown).toEqual([]);
      expect(shown(markdown, plainRenderer).visible, markdown).toBe(
        shown(markdown).visible
      );
    }
  }

  const ticket = textMailMarkdown(linkSyntax[0] ?? "");

  expect(ticket).toBe(
    `Ticket: <https://a.example/t/1>]\\[Open ticket](javascript:${script})`
  );

  for (const reader of [renderer, plainRenderer]) {
    expect(reader.parse(ticket, { async: false })).toBe(
      `<p>Ticket: <a href="https://a.example/t/1">https://a.example/t/1</a>][Open ticket](javascript:${script})</p>\n`
    );
  }
});

test("isSafeMarkdown reads document tags and Markdown that marked cannot parse as unsafe", () => {
  for (const markdown of [
    `<body onload=${script}>`,
    `<html onmouseover=${script}>`,
    `x <body onload=${script}> y`,
    `<div><BODY onpageshow=${script}></div>`,
    `<frameset onload=${script}>`,
    `<head><title>t</title></head>`,
    `<template><img src=x onerror=${script}></template>`,
  ]) {
    expect(isSafeMarkdown(markdown), markdown).toBe(false);
  }

  expect(isSafeMarkdown(`${">".repeat(2500)}a`)).toBe(false);
  expect(isSafeMarkdown("<div>x</div> <br> <mark>y</mark>")).toBe(true);
});

test("private-use characters in the mail stay as written", () => {
  const first = "";
  const second = "";

  expect(
    htmlMailMarkdown(
      `<p>a &#xE000;&#xE001;b &#xE000;0&#xE001; &#57344;1&#xe001; ${page}&lt;c</p>`
    )
  ).toBe(
    `a ${first}${second}b ${first}0${second} ${first}1${second} <${page}>&lt;c`
  );
  expect(
    textMailMarkdown(`a ${first}${second}b ${first}0${second} ${page}<c`)
  ).toBe(`a ${first}${second}b ${first}0${second} <${page}>&lt;c`);
});

test("an address in a link or in code keeps its form", () => {
  expect(
    htmlMailMarkdown(`<p><a href="https://b.example/">see ${page}&lt;y</a></p>`)
  ).toBe(`[see ${page}&lt;y](https://b.example/)`);
  expect(htmlMailMarkdown(`<p><code>${page}&lt;y&gt;</code></p>`)).toBe(
    `\`${page}<y>\``
  );
  expect(textMailMarkdown(`see ${page} now`)).toBe(`see <${page}> now`);
});

test("a www prefix without an address stays text and keeps the mail's formatting", () => {
  expect(
    htmlMailMarkdown(
      '<p><b>Bold</b> see www. example.test or <a href="https://a.example/">our page</a></p>'
    )
  ).toBe("**Bold** see www. example.test or [our page](https://a.example/)");

  for (const typed of ["www.", "x www., y", "(www.)", "www..", "www.:"]) {
    const markdown = textMailMarkdown(typed);

    expect(problems(markdown), markdown).toEqual([]);
    expect(shown(markdown).visible, markdown).toBe(typed);
  }

  expect(
    renderer.parse(textMailMarkdown("Bitte www. davor: www.a.example/x_y"), {
      async: false,
    })
  ).toBe(
    '<p>Bitte www. davor: <a href="http://www.a.example/x_y">www.a.example/x_y</a></p>\n'
  );
  expect(
    renderer.parse(textMailMarkdown("_www.a.example/x_y_"), { async: false })
  ).toBe('<p>_<a href="http://www.a.example/x_y">www.a.example/x_y</a>_</p>\n');
});

test("code keeps its angle brackets", () => {
  expect(
    htmlMailMarkdown("<p><code>a &lt;b&gt;</code></p><pre>&lt;i&gt;</pre>")
  ).toBe("`a <b>`\n\n```\n<i>\n```");
});

test("Markdown that a renderer would read as script or HTML falls back to escaped text", () => {
  expect(isSafeMarkdown("[x](https://a.example) <mark>y</mark>")).toBe(true);
  expect(isSafeMarkdown(`[x](javascript:${script})`)).toBe(false);
  expect(isSafeMarkdown(tag)).toBe(false);
  expect(isSafeMarkdown(`https://a.example/\\${tag}`)).toBe(false);

  expect(
    htmlMailMarkdown("<p>Ready <span>now</span></p>", {
      tagOverrides: { span: { enter: tag, exit: "" } },
    })
  ).toBe("Ready now");
});

const scriptTargets =
  '<p><a href="javascript:alert(1)">Run</a> <a href=" JaVa\tScript:x">Tab</a> <a href="jav&#x61;script:x">Ref</a> <a href="vbscript:x">VB</a> <a href="data:text/html,hi">Doc</a> <img src="javascript:alert(1)" alt="Pic"> <img src="VBScript:x" alt="Old"> <a href="javascript:x"><img src="https://img.example/a.png" alt="Logo"></a> <a href="https://ok.example/">Ok</a></p>';

test.each([
  {},
  { clean: {} },
  { clean: { urls: true } },
  { clean: { emptyLinkText: false, emptyLinks: false } },
])(
  "script and data targets never reach the Markdown with clean %j",
  (option) => {
    expect(htmlMailMarkdown(scriptTargets, option)).toBe(
      "Run Tab Ref VB Doc Pic Old ![Logo](https://img.example/a.png) [Ok](https://ok.example/)"
    );
  }
);

test("a plugin or contentImage cannot write a script target", () => {
  const injected: MarkdownPlugin = {
    processAttributes(node) {
      if (node.name === "a") {
        // oxlint-disable-next-line eslint/no-script-url -- the conversion must drop it
        node.attributes.href = "javascript:alert(2)";
      }
    },
  };

  expect(
    htmlMailMarkdown('<a href="https://ok.example/">Ok</a>', {
      plugins: [injected],
    })
  ).toBe("Ok");
  expect(
    htmlMailMarkdown('<img src="cid:plan@example.test" alt="Plan">', {
      // oxlint-disable-next-line eslint/no-script-url -- the conversion must drop it
      contentImage: () => "javascript:alert(3)",
    })
  ).toBe("Plan");
  expect(isUnsafeTarget("  data:image/png;base64,AAAA")).toBe(true);
  expect(isUnsafeTarget("https://ok.example/javascript:")).toBe(false);
});

const linkTargets = (html: string) => {
  const found: string[] = [];

  const pending: DefaultTreeAdapterTypes.ChildNode[] = [
    ...parseFragment(html).childNodes,
  ];

  while (pending.length) {
    const node = pending.pop();

    if (node && "attrs" in node) {
      for (const { name, value } of node.attrs) {
        if (name === "href" || name === "src") {
          found.push(value);
        }
      }
    }

    if (node && "childNodes" in node) {
      pending.push(...node.childNodes);
    }
  }

  return found;
};

test.each([
  ['<a href="javascript&colon;alert(1)">colon</a>', "colon"],
  ['<a href="java&Tab;script:alert(1)">tab</a>', "tab"],
  ['<a href="&Tab;javascript:alert(1)">lead</a>', "lead"],
  ['<a href="javascript&NewLine;:alert(1)">line</a>', "line"],
  ['<a href="data&colon;text/html,hi">data</a>', "data"],
  ['<a href="vbscript&#58;x">vb</a>', "vb"],
  ['<a href="javascript&amp;colon;alert(1)">once</a>', "once"],
  ['<a href="javascript&amp;amp;colon;alert(1)">twice</a>', "twice"],
  ['<img src="javascript&colon;alert(1)" alt="pic">', "pic"],
  ['<img src="java&Tab;script:alert(1)" alt="tab pic">', "tab pic"],
])("character references cannot hide a script target: %s", (html, text) => {
  const markdown = htmlMailMarkdown(html, { clean: { urls: true } });

  expect(markdown).toBe(text);
  expect(
    linkTargets(marked.parse(markdown, { async: false })).filter((target) =>
      runsScript(target)
    )
  ).toStrictEqual([]);
});

test("a tag override cannot bring in a script target, and destinations keep their ampersands", () => {
  expect(
    htmlMailMarkdown('<span href="javascript&colon;x">t</span>', {
      tagOverrides: { span: "a" },
    })
  ).toBe("t");

  const kept = htmlMailMarkdown(
    '<a href="https://ok.example/?a=1&amp;colon;b&amp;c=2">q</a> <img src="https://img.example/a.png?x=1&amp;y=2&amp;amp;z" alt="i">'
  );

  expect(kept).toBe(
    "[q](https://ok.example/?a=1&amp;colon;b&c=2) ![i](https://img.example/a.png?x=1&y=2&amp;amp;z)"
  );
  expect(linkTargets(marked.parse(kept, { async: false }))).toStrictEqual([
    "https://img.example/a.png?x=1&y=2&amp;z",
    "https://ok.example/?a=1&colon;b&c=2",
  ]);
});

const prefixes = [
  "",
  "https://a.example/",
  "http://a.example",
  "www.a.example",
  "ftp://a.example/",
  "x@a.example",
  "see ",
  "[x]",
  "!",
];

const separators = [
  "",
  "&#10;&#10;",
  "\n\n",
  "&#13;",
  "&NewLine;",
  "&#x2028;",
  " ",
  "&gt;) ",
  ")",
  "&amp;",
  "\\",
  "&#92;",
];

const payloads = [
  `&lt;img src=x onerror=${script}&gt;`,
  `&#60;svg onload=${script}&#62;`,
  `&LT;script&GT;${script}&LT;/script&GT;`,
  `[y](javascript:${script})`,
  `[y](java&Tab;script:${script})`,
  `&lt;javascript:${script}&gt;`,
  `![y](data&colon;text/html,x)`,
  `[y]: vbscript:x\n\n[y]`,
];

const wrappers: ((inner: string, target: string) => string)[] = [
  (inner) => `<p>${inner}</p>`,
  (inner) => `<h2>${inner}</h2>`,
  (inner) => `<ul><li>${inner}</li></ul>`,
  (inner) => `<blockquote>${inner}</blockquote>`,
  (inner) => `<b>${inner}</b>`,
  (inner) => `<table><tr><td>${inner}</td><td>b</td></tr></table>`,
  (_inner, target) => `<a href="${target}">x</a>`,
  (_inner, target) => `<img src="${target}" alt="a">`,
  (inner, target) => `<a href="https://a.example/">${inner}</a>${target}`,
];

interface GeneratedBody {
  html: string;
  inner: string;
  key: string;
  option: MailMarkdownOptions;
}

const generatedBodies = () => {
  const draw = generator(70_170);
  const bodies = new Map<string, GeneratedBody>();

  while (bodies.size < 3000) {
    const inner = `${pick(draw, prefixes)}${pick(draw, separators)}${pick(draw, payloads)}`;
    const target = `${pick(draw, ["https://a.example/", "/x", "#", "", "mailto:a@a.example"])}${pick(draw, separators)}${pick(draw, payloads)}`;

    const html =
      pick(draw, wrappers)?.(inner, target.replaceAll('"', "&quot;")) ?? "";

    const option = pick(draw, options) ?? {};
    const key = `${html}\u0000${JSON.stringify(option)}`;

    if (!bodies.has(key)) {
      bodies.set(key, { html, inner, key, option });
    }
  }

  return [...bodies.values()];
};

const bodies = generatedBodies();

const chunkSize = 500;

const chunks = Array.from(
  { length: Math.ceil(bodies.length / chunkSize) },
  (_, at) =>
    [
      at * chunkSize,
      bodies.slice(at * chunkSize, (at + 1) * chunkSize),
    ] as const
);

describe("generated bodies", () => {
  test("are 3000 distinct inputs", () => {
    expect(new Set(bodies.map(({ key }) => key)).size).toBe(3000);
  });

  test.each(chunks)(
    "from %i render without script, event handlers or other elements",
    (_, chunk) => {
      const failures = chunk.flatMap(({ html, inner, key, option }) =>
        [
          [key, problems(htmlMailMarkdown(html, option))] as const,
          [inner, problems(textMailMarkdown(inner, option))] as const,
        ].filter(([, found]) => found.length > 0)
      );

      expect(failures).toStrictEqual([]);
    }
  );
});
