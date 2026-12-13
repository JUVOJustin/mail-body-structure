import { marked } from "marked";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import {
  contentId,
  htmlMailMarkdown,
  isUnsafeTarget,
  joinPreformattedLines,
  removeFillerRuns,
  textMailMarkdown,
} from "../src/markdown.ts";
import type { MarkdownPlugin } from "../src/markdown.ts";

const attachment = "11111111-2222-4333-8444-555555555555";

const stored = new Map([["image004.png@01DD87E7.470F40C0", attachment]]);

const contentImage = (id: string) => {
  const file = stored.get(id);

  return file ? `/files/${file}` : undefined;
};

// The `href` and `src` values a browser reads from rendered HTML.
const targets = (html: string) => {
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

const render = (markdown: string) =>
  renderMailBody(parseMailBody({ format: "markdown", value: markdown }));

describe("rules", () => {
  test("an Outlook pre per line of a plain-text mail stays one code block with its columns", () => {
    const markdown = htmlMailMarkdown(
      [
        "<p class=MsoNormal>Good morning<o:p></o:p></p>",
        "<pre>bins by row:      left   right<o:p></o:p></pre>",
        "<pre><o:p>&nbsp;</o:p></pre>",
        "<pre>north_bay         4120       7<o:p></o:p></pre>",
        "<p>Then</p>",
        "<pre>another block</pre>",
      ].join("\n")
    );

    expect(markdown).toBe(
      "Good morning\n\n```\nbins by row:      left   right\n \nnorth_bay         4120       7\n```\n\nThen\n\n```\nanother block\n```"
    );
    expect(render(markdown).match(/<pre>/gu)).toHaveLength(2);
  });

  test("a cid image shows the URL the resolver returns; others keep their alt text as text and pixels disappear", () => {
    const markdown = htmlMailMarkdown(
      '<p>Error:<br><img src="cid:image004.png@01DD87E7.470F40C0" alt="Screenshot" width="400"> <img src="cid:%3Cother@example.test%3E" alt="Logo"><img src="https://tracker.example/open.gif" width="1" height="1"></p>',
      { contentImage }
    );

    expect(markdown).toBe(`Error:  \n![Screenshot](/files/${attachment}) Logo`);
    expect(markdown).not.toContain("tracker.example");
  });

  test("the resolver receives the decoded Content-ID without angle brackets", () => {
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

    expect(seen).toEqual(["part.1@example.test", "plain@example.test"]);
    expect(contentId(" <part.2@example.test> ")).toBe("part.2@example.test");
  });

  test("an image description with a blank line stays one Markdown image", () => {
    expect(
      htmlMailMarkdown(
        '<p><img src="cid:logo" alt="A picture containing text.&#10;&#10;Automatically generated description"></p>',
        { contentImage: () => "/files/logo" }
      )
    ).toBe(
      "![A picture containing text. Automatically generated description](/files/logo)"
    );
  });

  test("layout tables become text blocks, links stay links, and no markup reaches the screen literally", () => {
    const markdown = htmlMailMarkdown(
      '<table><tr><td><table><tr><td>\n  <font>\n   <span>Example Works</span>\n  </font>\n</td></tr></table></td><td>Robin<br>Click <a href="https://example.test/a?b=1&amp;c=2">here</a>, <a href="javascript:alert(1)">never</a></td></tr></table><p>a <u>b</u> x<sup>2</sup> *not* 1. item</p>'
    );

    expect(markdown).toBe(
      "Example Works\n\nRobin  \nClick [here](https://example.test/a?b=1&c=2), never\n\na b x2 \\*not\\* 1. item"
    );
    expect(render(markdown)).not.toContain("&lt;");
  });

  test("empty Outlook paragraphs do not pile up blank lines and a signature delimiter stays recognizable", () => {
    expect(
      htmlMailMarkdown(
        "<div>Line 1</div><div><br></div><div>&nbsp;</div><div>Line 2</div><p>Regards<br>-- <br>Robin</p>"
      )
    ).toBe("Line 1\n\nLine 2\n\nRegards  \n\\--  \nRobin");
  });

  test("web addresses written as text become explicit links and mail addresses stay as written, so they remain links", () => {
    const markdown = htmlMailMarkdown(
      '<p>Log: https://example.test/a_b?c=1 from ada_x@example.test, <a href="https://example.test/q_r">https://example.test/q_r</a></p><pre>https://example.test/x_y</pre>'
    );

    expect(markdown).toBe(
      "Log: <https://example.test/a_b?c=1> from ada_x@example.test, [https://example.test/q\\_r](https://example.test/q_r)\n\n```\nhttps://example.test/x_y\n```"
    );

    const html = render(markdown);
    expect(html).toContain('href="https://example.test/a_b?c=1"');
    expect(html).toContain('href="mailto:ada_x@example.test"');
  });

  test("a mail without HTML becomes Markdown that shows its lines, quotation and signature as written", () => {
    const markdown = textMailMarkdown(
      "Hello,\r\n*not bold* 1. no item\r\n> quoted\r\n\r\n-- \r\nRobin"
    );

    expect(markdown).toBe(
      "Hello,  \n\\*not bold\\* 1. no item\n\n> quoted\n\n\\--  \nRobin"
    );

    const html = render(markdown);
    expect(html).toMatch(/<blockquote>\s*<p>quoted<\/p>\s*<\/blockquote>/u);
    expect(html).not.toContain("<em>");
  });

  test("joinPreformattedLines joins adjacent fences of the same marker only", () => {
    expect(
      joinPreformattedLines(
        "```\none\n```\n\n```\ntwo\n```\n\n\n\ntext\n \n\n~~~\nthree\n~~~"
      )
    ).toBe("```\none\ntwo\n```\n\ntext\n\n~~~\nthree\n~~~");
  });
});

describe("options", () => {
  const sample =
    '<table><tr><td>Cell</td></tr></table><p><u>under</u> https://example.test/a_b <img src="https://t.example/p.gif" width="1" height="1"><img src="cid:x" alt="Two&#10;&#10;lines"></p><pre>one</pre><pre>two</pre>';

  test("the defaults apply every rule", () => {
    expect(htmlMailMarkdown(sample)).toBe(
      "Cell\n\nunder <https://example.test/a_b> Two lines\n\n```\none\ntwo\n```"
    );
  });

  test("each rule can be switched off on its own", () => {
    expect(htmlMailMarkdown(sample, { layoutBlocks: false })).toContain(
      "| Cell |"
    );
    expect(htmlMailMarkdown(sample, { inlineSpans: false })).toContain(
      "<u>under</u>"
    );
    expect(htmlMailMarkdown(sample, { trackingPixels: false })).toContain(
      "![](https://t.example/p.gif)"
    );
    expect(
      htmlMailMarkdown(sample, { contentImage: () => "/f", imageAlt: false })
    ).toContain("![Two\n\nlines](/f)");
    expect(htmlMailMarkdown(sample, { textAddresses: false })).toContain(
      "https://example.test/a\\_b"
    );
    expect(htmlMailMarkdown(sample, { preformattedLines: false })).toContain(
      "```\none\n```\n\n```\ntwo\n```"
    );
  });

  test("extra mdream plugins run after the rules", () => {
    const shout: MarkdownPlugin = {
      processTextNode: (node) => ({
        content: node.value.toUpperCase(),
        skip: false,
      }),
    };

    expect(htmlMailMarkdown("<p>quiet</p>", { plugins: [shout] })).toBe(
      "QUIET"
    );
  });

  test("tag overrides apply after the rules, so they can replace them", () => {
    expect(
      htmlMailMarkdown(
        "<table><tr><td>a</td><td>b</td></tr></table><p><u>u</u> <x-note>n</x-note></p>",
        {
          tagOverrides: {
            td: "span",
            u: { enter: "_", exit: "_" },
            "x-note": "em",
          },
        }
      )
    ).toBe("ab\n\n_u_ *n*");
  });

  test("lists and quotations deeper than maxNesting continue at that level", () => {
    expect(
      htmlMailMarkdown(`${"<blockquote>".repeat(5)}deep`, { maxNesting: 2 })
    ).toBe("> > deep");
  });

  test("links without text or image disappear, for example around a tracking pixel", () => {
    expect(
      htmlMailMarkdown(
        '<p>A <a href="https://t.example/c"><img src="https://t.example/p.gif" width="1" height="1"></a> B <a href="https://x.example/e"></a> C</p>'
      )
    ).toBe("A  B  C");
  });

  test("an image in code shows its alt text", () => {
    expect(
      htmlMailMarkdown(
        '<pre>size <img src="cid:x" alt="chart\n\nimage"> ok</pre><p><code>x<img src="a.png" alt="inline"></code></p>'
      )
    ).toBe("```\nsize chart image ok\n```\n\n`x inline`");
  });

  test("the clean option merges over the default link cleanup", () => {
    const html = '<p><a href="#">top</a> <a href="https://x.example">x</a></p>';

    expect(htmlMailMarkdown(html)).toBe("top [x](https://x.example)");
    expect(htmlMailMarkdown(html, { clean: {} })).toBe(
      "top [x](https://x.example)"
    );
    expect(htmlMailMarkdown(html, { clean: { urls: true } })).toBe(
      "top [x](https://x.example)"
    );
    expect(htmlMailMarkdown(html, { clean: { emptyLinks: false } })).toBe(
      "[top](#) [x](https://x.example)"
    );
  });

  test("script and data targets never reach the Markdown", () => {
    const html =
      '<p><a href="javascript:alert(1)">Run</a> <a href=" JaVa\tScript:x">Tab</a> <a href="jav&#x61;script:x">Ref</a> <a href="vbscript:x">VB</a> <a href="data:text/html,hi">Doc</a> <img src="javascript:alert(1)" alt="Pic"> <img src="VBScript:x" alt="Old"> <a href="javascript:x"><img src="https://img.example/a.png" alt="Logo"></a> <a href="https://ok.example/">Ok</a></p>';

    const expected =
      "Run Tab Ref VB Doc Pic Old ![Logo](https://img.example/a.png) [Ok](https://ok.example/)";

    const injected: MarkdownPlugin = {
      processAttributes(node) {
        if (node.name === "a") {
          // oxlint-disable-next-line eslint/no-script-url -- the conversion must drop it
          node.attributes.href = "javascript:alert(2)";
        }
      },
    };

    for (const options of [
      {},
      { clean: {} },
      { clean: { urls: true } },
      { clean: { emptyLinkText: false, emptyLinks: false } },
    ]) {
      expect(htmlMailMarkdown(html, options)).toBe(expected);
    }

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

  test("character references cannot hide a script target, and destinations keep their ampersands", () => {
    const unsafe = [
      '<a href="javascript&colon;alert(1)">colon</a>',
      '<a href="java&Tab;script:alert(1)">tab</a>',
      '<a href="&Tab;javascript:alert(1)">lead</a>',
      '<a href="javascript&NewLine;:alert(1)">line</a>',
      '<a href="data&colon;text/html,hi">data</a>',
      '<a href="vbscript&#58;x">vb</a>',
      '<a href="javascript&amp;colon;alert(1)">once</a>',
      '<a href="javascript&amp;amp;colon;alert(1)">twice</a>',
      '<img src="javascript&colon;alert(1)" alt="pic">',
      '<img src="java&Tab;script:alert(1)" alt="tab pic">',
    ];

    const markdown = unsafe.map((html) =>
      htmlMailMarkdown(html, { clean: { urls: true } })
    );

    expect(markdown).toEqual([
      "colon",
      "tab",
      "lead",
      "line",
      "data",
      "vb",
      "once",
      "twice",
      "pic",
      "tab pic",
    ]);
    expect(
      htmlMailMarkdown('<span src="javascript:x">s</span>', {
        tagOverrides: { span: "img" },
      })
    ).toBe("![]()s");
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

    expect(targets(marked.parse(kept, { async: false }))).toEqual([
      "https://img.example/a.png?x=1&y=2&amp;z",
      "https://ok.example/?a=1&colon;b&c=2",
    ]);

    for (const value of markdown) {
      for (const target of targets(marked.parse(value, { async: false }))) {
        expect(target.replaceAll(/[\p{Cc}\s]/gu, "")).not.toMatch(
          /^(?:javascript|vbscript|data):/iu
        );
      }
    }
  });
});

describe("mail clients", () => {
  test("Outlook: MsoNormal paragraphs, o:p, conditional head markup and a signature table", () => {
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><style><!-- p.MsoNormal {margin:0cm;} --></style><!--[if gte mso 9]><xml><o:shapedefaults spidmax="1026" /></xml><![endif]--></head><body lang=EN-US><div class=WordSection1><p class=MsoNormal>Hello Sam,<o:p></o:p></p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoNormal>the <b>pallets</b> ship on <i>Tuesday</i>.<o:p></o:p></p><p class=MsoNormal><o:p>&nbsp;</o:p></p><table class=MsoNormalTable border=0 cellpadding=0><tr><td style='padding:0'><p class=MsoNormal><b>Rowan Vale</b><o:p></o:p></p><p class=MsoNormal>Harbor Supplies | <a href="https://harbor.example">harbor.example</a><o:p></o:p></p></td></tr></table><p class=MsoNormal><o:p>&nbsp;</o:p></p></div></body></html>`;

    expect(htmlMailMarkdown(html)).toBe(
      "Hello Sam,\n\nthe **pallets** ship on *Tuesday*.\n\n**Rowan Vale**\n\nHarbor Supplies | [harbor.example](https://harbor.example)"
    );
  });

  test("Outlook: a VML button in a conditional comment appears once, from its HTML fallback", () => {
    expect(
      htmlMailMarkdown(
        '<p>Before</p><!--[if mso]><v:roundrect href="https://shop.example/go"><center>Open shop</center></v:roundrect><![endif]--><!--[if !mso]><!--><a href="https://shop.example/go">Open shop</a><!--<![endif]--><div style="mso-hide:all"><a href="https://shop.example/help">Help</a></div><p>After</p>'
      )
    ).toBe(
      "Before\n\n[Open shop](https://shop.example/go)\n\n[Help](https://shop.example/help)\n\nAfter"
    );
  });

  test("Outlook: a reply header keeps its labels and lines", () => {
    expect(
      htmlMailMarkdown(
        '<div style="border:none;border-top:solid #E1E1E1 1.0pt;padding:3.0pt 0cm 0cm 0cm"><p class="MsoNormal"><b>From:</b> Pat Reed &lt;pat@tide.example&gt;<br><b>Sent:</b> Monday, 2 March 2026 10:00<br><b>Subject:</b> Pallets</p></div>'
      )
    ).toBe(
      "**From:** Pat Reed &lt;pat@tide.example>  \n**Sent:** Monday, 2 March 2026 10:00  \n**Subject:** Pallets"
    );
  });

  test("Gmail: each div line becomes a paragraph, and signature and quote stay readable", () => {
    const html = `<div dir="ltr"><div>Hi Quinn,</div><div><br></div><div>line one</div><div>line two</div><div><br></div><div>Thanks</div><div><br clear="all"><div><br></div><span class="gmail_signature_prefix">-- </span><br><div dir="ltr" class="gmail_signature"><div dir="ltr">Jo Fenn<div>Tide Works</div></div></div></div></div><br><div class="gmail_quote"><div dir="ltr" class="gmail_attr">On Mon, 2 Mar 2026 at 10:00, Pat Reed wrote:<br></div><blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex"><div dir="ltr">Earlier question?</div></blockquote></div>`;

    // Gmail separates paragraphs with an empty div, which a Markdown paragraph per div loses.
    expect(htmlMailMarkdown(html)).toBe(
      "Hi Quinn,\n\nline one\n\nline two\n\nThanks\n\n\\--  \n\nJo Fenn\n\nTide Works\n\nOn Mon, 2 Mar 2026 at 10:00, Pat Reed wrote:  \n\n> Earlier question?"
    );
  });

  test("Apple Mail: cited replies become nested Markdown quotations", () => {
    expect(
      htmlMailMarkdown(
        '<html><body dir="auto">Sounds good.<br><br><div dir="ltr">Sent from my phone</div><blockquote type="cite"><div dir="ltr">Can we meet?<br><blockquote type="cite">Older text</blockquote></div></blockquote></body></html>'
      )
    ).toBe(
      "Sounds good.  \n\nSent from my phone\n\n> Can we meet?  \n> > Older text"
    );
  });

  test("a hidden preheader disappears by default and stays with hiddenContent off", () => {
    const html =
      '<div style="display:none;font-size:1px;max-height:0;overflow:hidden">Spring offers inside</div><p>Visible <span style="DISPLAY: none !important">secret</span>text</p><p hidden>gone</p><p hidden="until-found">found</p>';

    expect(htmlMailMarkdown(html)).toBe("Visible text\n\nfound");
    expect(htmlMailMarkdown(html, { hiddenContent: false })).toBe(
      "Spring offers inside\n\nVisible secrettext\n\ngone\n\nfound"
    );
  });

  test("spacer and tracking images disappear however they are sized or hidden", () => {
    expect(
      htmlMailMarkdown(
        '<p>A<img src="https://t.example/a.gif" style="width:1px;height:1px">B<img src="https://t.example/b.gif" width="0" height="0">C<img src="https://t.example/c.gif" style="display:none">D<img src="https://t.example/d.gif" width="1px" height="1px">E<img src="https://t.example/e.gif" style="visibility:hidden">F<img src="https://t.example/logo.png" width="120" alt="Logo"></p>'
      )
    ).toBe("A B C D E F![Logo](https://t.example/logo.png)");
  });

  test("a data: image keeps its alt text as text without the embedded bytes", () => {
    expect(
      htmlMailMarkdown(
        '<p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" alt="Chart"></p>'
      )
    ).toBe("Chart");
  });

  test("links that show their target, mailto: and tel: links stay links", () => {
    expect(
      htmlMailMarkdown(
        '<p><a href="https://quay.example/path_a">https://quay.example/path_a</a> <a href="mailto:desk@quay.example">desk@quay.example</a> <a href="tel:+15550100">+1 555 0100</a> <a href="mailto:desk@quay.example">Write us</a></p>'
      )
    ).toBe(
      "[https://quay.example/path\\_a](https://quay.example/path_a) [desk@quay.example](mailto:desk@quay.example) [+1 555 0100](tel:+15550100) [Write us](mailto:desk@quay.example)"
    );
  });

  test("nested newsletter layout tables read in source order; a data table keeps its grid", () => {
    expect(
      htmlMailMarkdown(
        '<table width="100%"><tr><td align="center"><table width="600"><tr><td><h1>Spring update</h1></td></tr><tr><td><table><tr><td width="50%"><p>Left column</p></td><td width="50%"><p>Right column</p></td></tr></table></td></tr><tr><td><a href="https://news.example/more">Read more</a></td></tr></table></td></tr></table><table><tr><th>Item</th><th>Qty</th></tr><tr><td>Bolts</td><td>40</td></tr></table>'
      )
    ).toBe(
      "# Spring update\n\nLeft column\n\nRight column\n\n[Read more](https://news.example/more)\n\n| Item | Qty |\n| --- | --- |\n| Bolts | 40 |"
    );
  });

  test("head, style, script and title content stays out", () => {
    expect(
      htmlMailMarkdown(
        "<html><head><title>Mail title</title><style>p{color:red}</style><script>alert(1)</script></head><body><style>.x{}</style><p>Body</p></body></html>"
      )
    ).toBe("Body");
  });

  test("double line breaks separate paragraphs and longer runs collapse", () => {
    expect(
      htmlMailMarkdown(
        "<div>First line<br>second line<br><br>Second paragraph<br><br><br><br>Third</div>"
      )
    ).toBe("First line  \nsecond line  \n\nSecond paragraph  \n\nThird");
  });

  test("lists, headings, emphasis and strike-through keep their Markdown", () => {
    expect(
      htmlMailMarkdown(
        '<p>Steps:</p><ul><li>One</li><li>Two<ul><li>Nested</li></ul></li></ul><ol start="3"><li>Three</li><li>Four</li></ol><h2>Heading</h2><p><strong>bold</strong> <em>italic</em> <b>b</b> <i>i</i> <s>gone</s></p>'
      )
    ).toBe(
      "Steps:\n\n- One\n- Two\n  - Nested\n\n3. Three\n4. Four\n\n## Heading\n\n**bold** *italic* **b** *i* ~~gone~~"
    );
  });

  test("a blockquote inside a layout table stays a quotation", () => {
    expect(
      htmlMailMarkdown(
        "<table><tr><td><blockquote>Quoted in a table</blockquote><p>after</p></td></tr></table>"
      )
    ).toBe("> Quoted in a table\n\nafter");
  });
});

describe("preheader filler and images without a target", () => {
  const filler = "&zwnj;&nbsp;&#847; &shy; ".repeat(6);

  test("a preheader's filler run disappears, also where the preheader is shown", () => {
    const html = `<div style="display:none;max-height:0">Your reminder${filler}</div><p>Hello Ada,</p><p>Two-factor login becomes mandatory.</p>`;

    expect(htmlMailMarkdown(html)).toBe(
      "Hello Ada,\n\nTwo-factor login becomes mandatory."
    );
    expect(htmlMailMarkdown(html, { hiddenContent: false })).toBe(
      "Your reminder\n\nHello Ada,\n\nTwo-factor login becomes mandatory."
    );
    expect(htmlMailMarkdown(`<p>Hi${filler}there</p>`)).toBe("Hi there");
    expect(
      htmlMailMarkdown(`<p>Hi${filler}</p>`, { fillerRuns: false })
    ).toContain("&zwnj;");
  });

  test("single invisible characters in words stay", () => {
    expect(htmlMailMarkdown("<p>می&zwnj;خواهم</p>")).toBe("می&zwnj;خواهم");
    expect(htmlMailMarkdown("<p>Donau&shy;dampf&shy;schiff</p>")).toBe(
      "Donau\u00ADdampf\u00ADschiff"
    );
    expect(htmlMailMarkdown("<p>👨&zwj;👩&zwj;👧&zwj;👦</p>")).toBe(
      "👨&zwj;👩&zwj;👧&zwj;👦"
    );
    expect(removeFillerRuns("a\u200C \u200C b")).toBe("a\u200C \u200C b");
    expect(removeFillerRuns("a \u200C\u034F\u00AD b")).toBe("a  b");
    expect(removeFillerRuns("a\u200C \u034F \u00ADb")).toBe("a b");
    expect(removeFillerRuns("ab\u00AD\u00AD\u00ADcd")).toBe("abcd");
  });

  test("an image without a target keeps its alt text as text, and one without alt text disappears", () => {
    expect(
      htmlMailMarkdown(
        '<p>Logo: <img src="cid:missing@x.example" alt="Harbor *Works* [EU]"></p>'
      )
    ).toBe(String.raw`Logo: Harbor \*Works\* \[EU\]`);
    expect(
      htmlMailMarkdown(
        '<p>A<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="">B</p>'
      )
    ).toBe("A B");
    // Like a tracking pixel, a left-out image keeps the spaces around it.
    expect(htmlMailMarkdown('<p>A <img alt="Map"> B <img> C</p>')).toBe(
      "A Map B  C"
    );
    expect(
      htmlMailMarkdown(
        '<p><a href="https://harbor.example/"><img src="cid:logo@x.example" alt="Harbor"></a></p>'
      )
    ).toBe("[Harbor](https://harbor.example/)");
    expect(
      htmlMailMarkdown('<pre><img src="cid:a@x.example" alt="Plan"></pre>')
    ).toBe("```\nPlan\n```");
  });

  test("long filler runs and alternating characters convert in linear time", () => {
    const run = "\u200C \u034F ".repeat(30_000);
    const alternating = "\u200Ca".repeat(30_000);
    const started = performance.now();

    expect(removeFillerRuns(`x${run}y`)).toBe("x y");
    expect(removeFillerRuns(alternating)).toBe(alternating);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("text a reader sees keeps its form", () => {
  test("removed filler does not turn text into Markdown structure, and code and targets keep theirs", () => {
    const zwsp = "&#8203;".repeat(3);

    expect(
      [
        `<p>${zwsp}# Title</p>`,
        `<p>${zwsp}- item</p>`,
        `<p>${zwsp}1. item</p>`,
        `<p>${zwsp}&gt; q</p>`,
        `<p>x<br>${zwsp}===</p>`,
      ].map((html) => htmlMailMarkdown(html))
    ).toEqual([
      String.raw`\# Title`,
      String.raw`\- item`,
      String.raw`1\. item`,
      String.raw`\> q`,
      "x  \n\\===",
    ]);
    expect(
      htmlMailMarkdown(`<a href="https://ok.example/a${zwsp}b">link</a>`)
    ).toBe("[link](https://ok.example/a\u200B\u200B\u200Bb)");
    expect(
      htmlMailMarkdown("<pre>&amp;zwnj;&amp;zwnj;&amp;zwnj; preheader</pre>")
    ).toBe("```\n&zwnj;&zwnj;&zwnj; preheader\n```");
    expect(
      htmlMailMarkdown("<p><code>&amp;shy;&amp;shy;&amp;shy;</code></p>")
    ).toBe("`&shy;&shy;&shy;`");
    expect(htmlMailMarkdown("<p>ab&#173;&#173;&#173;cd</p>")).toBe("abcd");
  });

  test("alt text written as text stays text at the start of a line and keeps the space after it", () => {
    expect(
      [
        '<p><img alt="# Heading"></p>',
        '<p><img alt="- item"> x</p>',
        '<p><img alt="1) x"></p>',
        '<p>Text<br><img alt="==="></p>',
        '<ul><li><img alt="# h"></li></ul>',
        '<p><img alt="https://e.example/a_b*c www.e.example"></p>',
        '<div><img alt="Map"> x</div>',
      ].map((html) => htmlMailMarkdown(html))
    ).toEqual([
      String.raw`\# Heading`,
      String.raw`\- item x`,
      String.raw`1\) x`,
      "Text  \n\\===",
      String.raw`- \# h`,
      String.raw`https\://e.example/a\_b\*c www\.e.example`,
      "Map x",
    ]);
  });

  test("hidden content follows the browser: visible descendants and shown hidden elements stay", () => {
    expect(
      htmlMailMarkdown(
        '<div style="visibility:hidden">Gone<p style="visibility:visible">Shown</p><img src="https://x.example/a.png" alt="A"></div>'
      )
    ).toBe("Shown");
    expect(
      htmlMailMarkdown('<div hidden style="display:block">Shown</div>')
    ).toBe("Shown");
    expect(
      htmlMailMarkdown(
        '<div hidden>gone</div><div style="display:none"><p style="display:block">gone too</p></div>'
      )
    ).toBe("");
    expect(
      htmlMailMarkdown(
        '<div style="visibility:hidden"><ul><li>a</li><li>b</li></ul><h2>head</h2><hr></div>after'
      )
    ).toBe("after");
    expect(
      htmlMailMarkdown(
        '<div style="visibility:hidden"><div style="visibility:initial">x</div></div>'
      )
    ).toBe("x");
    expect(htmlMailMarkdown('<p><img alt="Map" src="  "> x</p>')).toBe("Map x");
  });
});
