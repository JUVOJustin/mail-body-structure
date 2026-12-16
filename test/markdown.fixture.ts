import type { MailMarkdownOptions, MarkdownPlugin } from "../src/markdown.ts";

/**
 * One conversion to Markdown: `input` is HTML for `htmlMailMarkdown`, or plain text for
 * `textMailMarkdown` with `source: "text"`. `output` is today's exact Markdown. `renders` pins
 * how `renderMailBody` shows that Markdown as HTML or text. A known gap records today's output
 * in `output` and the sensible one in `gap.wanted`.
 */
export interface MarkdownCase {
  id: string;
  source?: "text";
  input: string;
  options?: MailMarkdownOptions;
  output: string;
  renders?: { html?: string; text?: string };
  gap?: { wanted: string; note: string };
}

const attachment = "11111111-2222-4333-8444-555555555555";

const stored = new Map([["image004.png@01DA1234.5678ABCD", attachment]]);

const contentImage = (id: string) => {
  const file = stored.get(id);

  return file ? `/files/${file}` : undefined;
};

const sample =
  '<table><tr><td>Cell</td></tr></table><p><u>under</u> https://example.test/a_b <img src="https://t.example/p.gif" width="1" height="1"><img src="cid:x" alt="Two&#10;&#10;lines"></p><pre>one</pre><pre>two</pre>';

const shout: MarkdownPlugin = {
  processTextNode: (node) => ({
    content: node.value.toUpperCase(),
    skip: false,
  }),
};

const failing: MarkdownPlugin = {
  processTextNode: () => {
    throw new Error("plugin failed");
  },
};

const linkCleanup =
  '<p><a href="#">top</a> <a href="https://x.example">x</a></p>';

const preheader = `<div style="display:none;max-height:0">Your reminder${"&zwnj;&nbsp;&#847; &shy; ".repeat(6)}</div><p>Hello Ada,</p><p>Two-factor login becomes mandatory.</p>`;

const filler = "&zwnj;&nbsp;&#847; &shy; ".repeat(6);

const zwsp = "&#8203;".repeat(3);

const hiddenPreheader =
  '<div style="display:none;font-size:1px;max-height:0;overflow:hidden">Spring offers inside</div><p>Visible <span style="DISPLAY: none !important">secret</span>text</p><p hidden>gone</p><p hidden="until-found">found</p>';

const tableWrapper = (content: string) =>
  `<table role="presentation"><tr><td>${content}</td></tr></table>`;

const planTable =
  "<table><tr><th>Plan</th><th>Seats</th></tr><tr><td>Basic</td><td>7</td></tr></table>";

const inertColumns = `<table><thead><tr><th></th><th>Group</th><th>Open<br>items</th><th>Count</th></tr></thead>
  <tbody><tr><td><span style="background:red"></span></td><td>A | B</td><td><a href="https://queue.example">New</a></td><td>6</td></tr>
  <tr><td></td><td></td><td>Total</td><td>6</td></tr></tbody></table>`;

const deepTables = `${"<table><tr><td>".repeat(300)}alpha`;

const rules: MarkdownCase[] = [
  {
    id: "outlook-pre-per-line-stays-one-code-block",
    input: [
      "<p class=MsoNormal>Good morning<o:p></o:p></p>",
      "<pre>bins by row:      left   right<o:p></o:p></pre>",
      "<pre><o:p>&nbsp;</o:p></pre>",
      "<pre>north_bay         4120       7<o:p></o:p></pre>",
      "<p>Then</p>",
      "<pre>another block</pre>",
    ].join("\n"),
    output:
      "Good morning\n\n```\nbins by row:      left   right\n\u00A0\nnorth_bay         4120       7\n```\n\nThen\n\n```\nanother block\n```",
    renders: {
      html: "<p>Good morning</p> <pre><code>bins by row:      left   right\n\u00A0\nnorth_bay         4120       7\n</code></pre> <p>Then</p> <pre><code>another block\n</code></pre> ",
    },
  },
  {
    id: "cid-image-shows-resolved-url-and-pixels-disappear",
    input:
      '<p>Error:<br><img src="cid:image004.png@01DA1234.5678ABCD" alt="Screenshot" width="400"> <img src="cid:%3Cother@example.test%3E" alt="Logo"><img src="https://tracker.example/open.gif" width="1" height="1"></p>',
    options: { contentImage },
    output: `Error:  \n![Screenshot](/files/${attachment}) Logo`,
  },
  {
    id: "image-description-with-blank-line-stays-one-image",
    input:
      '<p><img src="cid:logo" alt="A picture containing text.&#10;&#10;Automatically generated description"></p>',
    options: { contentImage: () => "/files/logo" },
    output:
      "![A picture containing text. Automatically generated description](/files/logo)",
  },
  {
    id: "layout-tables-become-text-blocks",
    input:
      '<table><tr><td><table><tr><td>\n  <font>\n   <span>Example Works</span>\n  </font>\n</td></tr></table></td><td>Robin<br>Click <a href="https://example.test/a?b=1&amp;c=2">here</a>, <a href="javascript:alert(1)">never</a></td></tr></table><p>a <u>b</u> x<sup>2</sup> *not* 1. item</p>',
    output:
      "Example Works\n\nRobin  \nClick [here](https://example.test/a?b=1&c=2), never\n\na b x2 \\*not\\* 1. item",
    renders: {
      html: '<p>Example Works</p> <p>Robin<br>Click <a href="https://example.test/a?b=1&amp;c=2">here</a>, never</p> <p>a b x2 *not* 1. item</p> ',
    },
  },
  {
    id: "empty-outlook-paragraphs-and-signature-delimiter",
    input:
      "<div>Line 1</div><div><br></div><div>&nbsp;</div><div>Line 2</div><p>Regards<br>-- <br>Robin</p>",
    output: "Line 1\n\nLine 2\n\nRegards  \n\\--  \nRobin",
  },
  {
    id: "text-addresses-become-links",
    input:
      '<p>Log: https://example.test/a_b?c=1 from ada_x@example.test, <a href="https://example.test/q_r">https://example.test/q_r</a></p><pre>https://example.test/x_y</pre>',
    output:
      "Log: <https://example.test/a_b?c=1> from ada_x@example.test, [https://example.test/q\\_r](https://example.test/q_r)\n\n```\nhttps://example.test/x_y\n```",
    renders: {
      html: '<p>Log: <a href="https://example.test/a_b?c=1">https://example.test/a_b?c=1</a> from <a href="mailto:ada_x@example.test">ada_x@example.test</a>, <a href="https://example.test/q_r">https://example.test/q_r</a></p> <pre><code>https://example.test/x_y\n</code></pre> ',
    },
  },
  {
    id: "text-mail-shows-lines-quotation-and-signature",
    input: "Hello,\r\n*not bold* 1. no item\r\n> quoted\r\n\r\n-- \r\nRobin",
    output: "Hello,  \n\\*not bold\\* 1. no item\n\n> quoted\n\n\\--  \nRobin",
    renders: {
      html: "<p>Hello,<br>*not bold* 1. no item</p> <blockquote> <p>quoted</p> </blockquote> <p>--<br>Robin</p> ",
    },
    source: "text",
  },
];

const options: MarkdownCase[] = [
  {
    id: "options-default-rules",
    input: sample,
    output:
      "Cell\n\nunder <https://example.test/a_b> Two lines\n\n```\none\ntwo\n```",
  },
  {
    id: "options-layout-blocks-off",
    input: sample,
    options: { layoutBlocks: false },
    output:
      "| Cell |\n| --- |\n\nunder <https://example.test/a_b> Two lines\n\n```\none\ntwo\n```",
  },
  {
    id: "options-inline-spans-off",
    input: sample,
    options: { inlineSpans: false },
    output:
      "Cell\n\n<u>under</u> <https://example.test/a_b> Two lines\n\n```\none\ntwo\n```",
  },
  {
    id: "options-tracking-pixels-off",
    input: sample,
    options: { trackingPixels: false },
    output:
      "Cell\n\nunder <https://example.test/a_b> ![](https://t.example/p.gif)Two lines\n\n```\none\ntwo\n```",
  },
  {
    id: "options-image-alt-off",
    input: sample,
    options: { contentImage: () => "/f", imageAlt: false },
    output:
      "Cell\n\nunder <https://example.test/a_b> ![Two\n\nlines](/f)\n\n```\none\ntwo\n```",
  },
  {
    id: "options-text-addresses-off",
    input: sample,
    options: { textAddresses: false },
    output:
      "Cell\n\nunder https://example.test/a\\_b Two lines\n\n```\none\ntwo\n```",
  },
  {
    id: "options-preformatted-lines-off",
    input: sample,
    options: { preformattedLines: false },
    output:
      "Cell\n\nunder <https://example.test/a_b> Two lines\n\n```\none\n```\n\n```\ntwo\n```",
  },
  {
    id: "options-plugins-run-after-the-rules",
    input: "<p>quiet</p>",
    options: { plugins: [shout] },
    output: "QUIET",
  },
  {
    id: "options-tag-overrides-replace-the-rules",
    input:
      "<table><tr><td>a</td><td>b</td></tr></table><p><u>u</u> <x-note>n</x-note></p>",
    options: {
      tagOverrides: {
        td: "span",
        u: { enter: "_", exit: "_" },
        "x-note": "em",
      },
    },
    output: "ab\n\n_u_ *n*",
  },
  {
    id: "options-max-nesting",
    input: `${"<blockquote>".repeat(5)}deep`,
    options: { maxNesting: 2 },
    output: "> > deep",
  },
  {
    id: "links-without-text-or-image-disappear",
    input:
      '<p>A <a href="https://t.example/c"><img src="https://t.example/p.gif" width="1" height="1"></a> B <a href="https://x.example/e"></a> C</p>',
    output: "A  B  C",
  },
  {
    id: "image-in-code-shows-alt-text",
    input:
      '<pre>size <img src="cid:x" alt="chart\n\nimage"> ok</pre><p><code>x<img src="a.png" alt="inline"></code></p>',
    output: "```\nsize chart image ok\n```\n\n`x inline`",
  },
  {
    id: "clean-default",
    input: linkCleanup,
    output: "top [x](https://x.example)",
  },
  {
    id: "clean-empty-keeps-default",
    input: linkCleanup,
    options: { clean: {} },
    output: "top [x](https://x.example)",
  },
  {
    id: "clean-urls-keeps-other-rules",
    input: linkCleanup,
    options: { clean: { urls: true } },
    output: "top [x](https://x.example)",
  },
  {
    id: "clean-empty-links-off",
    input: linkCleanup,
    options: { clean: { emptyLinks: false } },
    output: "[top](#) [x](https://x.example)",
  },
  {
    gap: {
      note: "docs/markdown.md, Images without a target: an image with a script target becomes its alt text as text, and without alt text it disappears. A tag override that writes an img keeps an empty image.",
      wanted: "s",
    },
    id: "tag-override-image-with-script-target-and-no-alt",
    input: '<span src="javascript:x">s</span>',
    options: { tagOverrides: { span: "img" } },
    output: "![]()s",
  },
];

const clients: MarkdownCase[] = [
  {
    id: "outlook-msonormal-and-signature-table",
    input: `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><style><!-- p.MsoNormal {margin:0cm;} --></style><!--[if gte mso 9]><xml><o:shapedefaults spidmax="1026" /></xml><![endif]--></head><body lang=EN-US><div class=WordSection1><p class=MsoNormal>Hello Sam,<o:p></o:p></p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoNormal>the <b>pallets</b> ship on <i>Tuesday</i>.<o:p></o:p></p><p class=MsoNormal><o:p>&nbsp;</o:p></p><table class=MsoNormalTable border=0 cellpadding=0><tr><td style='padding:0'><p class=MsoNormal><b>Rowan Vale</b><o:p></o:p></p><p class=MsoNormal>Harbor Supplies | <a href="https://harbor.example">harbor.example</a><o:p></o:p></p></td></tr></table><p class=MsoNormal><o:p>&nbsp;</o:p></p></div></body></html>`,
    output:
      "Hello Sam,\n\nthe **pallets** ship on *Tuesday*.\n\n**Rowan Vale**\n\nHarbor Supplies | [harbor.example](https://harbor.example)",
  },
  {
    id: "outlook-vml-button-appears-once",
    input:
      '<p>Before</p><!--[if mso]><v:roundrect href="https://shop.example/go"><center>Open shop</center></v:roundrect><![endif]--><!--[if !mso]><!--><a href="https://shop.example/go">Open shop</a><!--<![endif]--><div style="mso-hide:all"><a href="https://shop.example/help">Help</a></div><p>After</p>',
    output:
      "Before\n\n[Open shop](https://shop.example/go)\n\n[Help](https://shop.example/help)\n\nAfter",
  },
  {
    id: "outlook-reply-header-keeps-labels",
    input:
      '<div style="border:none;border-top:solid #E1E1E1 1.0pt;padding:3.0pt 0cm 0cm 0cm"><p class="MsoNormal"><b>From:</b> Pat Reed &lt;pat@tide.example&gt;<br><b>Sent:</b> Monday, 2 March 2026 10:00<br><b>Subject:</b> Pallets</p></div>',
    output:
      "**From:** Pat Reed &lt;pat@tide.example>  \n**Sent:** Monday, 2 March 2026 10:00  \n**Subject:** Pallets",
  },
  {
    id: "gmail-div-lines-signature-and-quote",
    input: `<div dir="ltr"><div>Hi Quinn,</div><div><br></div><div>line one</div><div>line two</div><div><br></div><div>Thanks</div><div><br clear="all"><div><br></div><span class="gmail_signature_prefix">-- </span><br><div dir="ltr" class="gmail_signature"><div dir="ltr">Jo Fenn<div>Tide Works</div></div></div></div></div><br><div class="gmail_quote"><div dir="ltr" class="gmail_attr">On Mon, 2 Mar 2026 at 10:00, Pat Reed wrote:<br></div><blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex"><div dir="ltr">Earlier question?</div></blockquote></div>`,
    output:
      "Hi Quinn,\n\nline one\n\nline two\n\nThanks\n\n\\--  \n\nJo Fenn\n\nTide Works\n\nOn Mon, 2 Mar 2026 at 10:00, Pat Reed wrote:  \n\n> Earlier question?",
  },
  {
    id: "apple-mail-cited-replies-nest",
    input:
      '<html><body dir="auto">Sounds good.<br><br><div dir="ltr">Sent from my phone</div><blockquote type="cite"><div dir="ltr">Can we meet?<br><blockquote type="cite">Older text</blockquote></div></blockquote></body></html>',
    output:
      "Sounds good.  \n\nSent from my phone\n\n> Can we meet?  \n> > Older text",
  },
  {
    id: "hidden-preheader-disappears",
    input: hiddenPreheader,
    output: "Visible text\n\nfound",
  },
  {
    id: "hidden-preheader-stays-without-hidden-content",
    input: hiddenPreheader,
    options: { hiddenContent: false },
    output: "Spring offers inside\n\nVisible secrettext\n\ngone\n\nfound",
  },
  {
    id: "spacer-and-tracking-images-disappear",
    input:
      '<p>A<img src="https://t.example/a.gif" style="width:1px;height:1px">B<img src="https://t.example/b.gif" width="0" height="0">C<img src="https://t.example/c.gif" style="display:none">D<img src="https://t.example/d.gif" width="1px" height="1px">E<img src="https://t.example/e.gif" style="visibility:hidden">F<img src="https://t.example/logo.png" width="120" alt="Logo"></p>',
    output: "A B C D E F![Logo](https://t.example/logo.png)",
  },
  {
    id: "data-image-keeps-alt-text",
    input:
      '<p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" alt="Chart"></p>',
    output: "Chart",
  },
  {
    id: "target-mailto-and-tel-links-stay-links",
    input:
      '<p><a href="https://quay.example/path_a">https://quay.example/path_a</a> <a href="mailto:desk@quay.example">desk@quay.example</a> <a href="tel:+15550100">+1 555 0100</a> <a href="mailto:desk@quay.example">Write us</a></p>',
    output:
      "[https://quay.example/path\\_a](https://quay.example/path_a) [desk@quay.example](mailto:desk@quay.example) [+1 555 0100](tel:+15550100) [Write us](mailto:desk@quay.example)",
  },
  {
    id: "newsletter-layout-and-data-table",
    input:
      '<table width="100%"><tr><td align="center"><table width="600"><tr><td><h1>Spring update</h1></td></tr><tr><td><table><tr><td width="50%"><p>Left column</p></td><td width="50%"><p>Right column</p></td></tr></table></td></tr><tr><td><a href="https://news.example/more">Read more</a></td></tr></table></td></tr></table><table><tr><th>Item</th><th>Qty</th></tr><tr><td>Bolts</td><td>40</td></tr></table>',
    output:
      "# Spring update\n\nLeft column\n\nRight column\n\n[Read more](https://news.example/more)\n\n| Item | Qty |\n| --- | --- |\n| Bolts | 40 |",
  },
  {
    id: "head-style-script-and-title-stay-out",
    input:
      "<html><head><title>Mail title</title><style>p{color:red}</style><script>alert(1)</script></head><body><style>.x{}</style><p>Body</p></body></html>",
    output: "Body",
  },
  {
    id: "double-line-breaks-separate-paragraphs",
    input:
      "<div>First line<br>second line<br><br>Second paragraph<br><br><br><br>Third</div>",
    output: "First line  \nsecond line  \n\nSecond paragraph  \n\nThird",
  },
  {
    id: "lists-headings-and-emphasis",
    input:
      '<p>Steps:</p><ul><li>One</li><li>Two<ul><li>Nested</li></ul></li></ul><ol start="3"><li>Three</li><li>Four</li></ol><h2>Heading</h2><p><strong>bold</strong> <em>italic</em> <b>b</b> <i>i</i> <s>gone</s></p>',
    output:
      "Steps:\n\n- One\n- Two\n  - Nested\n\n3. Three\n4. Four\n\n## Heading\n\n**bold** *italic* **b** *i* ~~gone~~",
  },
  {
    id: "blockquote-in-layout-table",
    input:
      "<table><tr><td><blockquote>Quoted in a table</blockquote><p>after</p></td></tr></table>",
    output: "> Quoted in a table\n\nafter",
  },
];

const fillers: MarkdownCase[] = [
  {
    id: "preheader-filler-run-disappears",
    input: preheader,
    output: "Hello Ada,\n\nTwo-factor login becomes mandatory.",
  },
  {
    id: "preheader-filler-run-disappears-where-shown",
    input: preheader,
    options: { hiddenContent: false },
    output:
      "Your reminder\n\nHello Ada,\n\nTwo-factor login becomes mandatory.",
  },
  {
    id: "filler-run-between-words",
    input: `<p>Hi${filler}there</p>`,
    output: "Hi there",
  },
  {
    id: "filler-runs-off",
    input: `<p>Hi${filler}</p>`,
    options: { fillerRuns: false },
    output: `Hi${"&zwnj;\u00A0\u034F \u00AD ".repeat(6).trimEnd()}`,
  },
  {
    id: "single-zwnj-in-word-stays",
    input: "<p>می&zwnj;خواهم</p>",
    output: "می&zwnj;خواهم",
  },
  {
    id: "soft-hyphens-in-word-stay",
    input: "<p>Donau&shy;dampf&shy;schiff</p>",
    output: "Donau­dampf­schiff",
  },
  {
    id: "zwj-emoji-sequence-stays",
    input: "<p>👨&zwj;👩&zwj;👧&zwj;👦</p>",
    output: "👨&zwj;👩&zwj;👧&zwj;👦",
  },
  {
    id: "image-without-target-keeps-escaped-alt-text",
    input:
      '<p>Logo: <img src="cid:missing@x.example" alt="Harbor *Works* [EU]"></p>',
    output: String.raw`Logo: Harbor \*Works\* \[EU\]`,
  },
  {
    id: "image-without-target-and-alt-disappears",
    input:
      '<p>A<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="">B</p>',
    output: "A B",
  },
  {
    id: "image-without-src",
    input: '<p>A <img alt="Map"> B <img> C</p>',
    output: "A Map B  C",
  },
  {
    id: "image-without-target-in-link",
    input:
      '<p><a href="https://harbor.example/"><img src="cid:logo@x.example" alt="Harbor"></a></p>',
    output: "[Harbor](https://harbor.example/)",
  },
  {
    id: "image-without-target-in-pre",
    input: '<pre><img src="cid:a@x.example" alt="Plan"></pre>',
    output: "```\nPlan\n```",
  },
];

const readerForm: MarkdownCase[] = [
  ...(
    [
      ["heading", `<p>${zwsp}# Title</p>`, String.raw`\# Title`],
      ["list", `<p>${zwsp}- item</p>`, String.raw`\- item`],
      ["ordered-list", `<p>${zwsp}1. item</p>`, String.raw`1\. item`],
      ["quote", `<p>${zwsp}&gt; q</p>`, String.raw`\> q`],
      ["setext", `<p>x<br>${zwsp}===</p>`, "x  \n\\==="],
    ] as const
  ).map(([name, input, output]) => ({
    id: `removed-filler-leaves-no-${name}`,
    input,
    output,
  })),
  {
    id: "filler-in-link-target-stays",
    input: `<a href="https://ok.example/a${zwsp}b">link</a>`,
    output: "[link](https://ok.example/a​​​b)",
  },
  {
    id: "filler-references-in-pre-stay",
    input: "<pre>&amp;zwnj;&amp;zwnj;&amp;zwnj; preheader</pre>",
    output: "```\n&zwnj;&zwnj;&zwnj; preheader\n```",
  },
  {
    id: "filler-references-in-code-stay",
    input: "<p><code>&amp;shy;&amp;shy;&amp;shy;</code></p>",
    output: "`&shy;&shy;&shy;`",
  },
  {
    id: "soft-hyphen-run-disappears",
    input: "<p>ab&#173;&#173;&#173;cd</p>",
    output: "abcd",
  },
  ...(
    [
      ["heading", '<p><img alt="# Heading"></p>', String.raw`\# Heading`],
      ["list", '<p><img alt="- item"> x</p>', String.raw`\- item x`],
      ["ordered-list", '<p><img alt="1) x"></p>', String.raw`1\) x`],
      ["setext", '<p>Text<br><img alt="==="></p>', "Text  \n\\==="],
      ["list-item", '<ul><li><img alt="# h"></li></ul>', String.raw`- \# h`],
      [
        "address",
        '<p><img alt="https://e.example/a_b*c www.e.example"></p>',
        String.raw`https\://e.example/a\_b\*c www\.e.example`,
      ],
      ["space", '<div><img alt="Map"> x</div>', "Map x"],
    ] as const
  ).map(([name, input, output]) => ({
    id: `alt-text-stays-text-${name}`,
    input,
    output,
  })),
  {
    id: "hidden-visibility-keeps-visible-descendant",
    input:
      '<div style="visibility:hidden">Gone<p style="visibility:visible">Shown</p><img src="https://x.example/a.png" alt="A"></div>',
    output: "Shown",
  },
  {
    id: "hidden-attribute-shown-by-display",
    input: '<div hidden style="display:block">Shown</div>',
    output: "Shown",
  },
  {
    id: "hidden-and-display-none-hide-all",
    input:
      '<div hidden>gone</div><div style="display:none"><p style="display:block">gone too</p></div>',
    output: "",
  },
  {
    id: "visibility-hidden-hides-blocks-whole",
    input:
      '<div style="visibility:hidden"><ul><li>a</li><li>b</li></ul><h2>head</h2><hr></div>after',
    output: "after",
  },
  {
    id: "visibility-initial-shows-again",
    input:
      '<div style="visibility:hidden"><div style="visibility:initial">x</div></div>',
    output: "x",
  },
  {
    id: "image-with-blank-src-keeps-alt-text",
    input: '<p><img alt="Map" src="  "> x</p>',
    output: "Map x",
  },
];

const malformed: MarkdownCase[] = (
  [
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
      "alpha  bravo &#xZZ; charlie � delta � echo &bogus; � \\&",
    ],
    [
      "null bytes and control characters",
      "alpha\u0000bravo\u0001\u0007 charlie\u001B\u007F delta\tend",
      "alphabravo charlie delta end",
    ],
    [
      "character references to controls and line breaks",
      "<p>a&#1;b&#x7f;c&#27;d&#13;e\ff&#xD800;g&#x85;h</p><pre>x&#0;y&#13;z</pre>",
      "abcd\ne f�g…h\n\n```\nx�y\nz\n```",
    ],
    [
      "lone surrogates",
      "alpha \uD800 bravo \uDFFF charlie",
      "alpha � bravo � charlie",
    ],
    ["a byte order mark", "﻿<p>alpha</p>", "alpha"],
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
      "<p>al​pha‌ bra‍vo ⁠ charlie</p>",
      "al​pha‌ bra‍vo ⁠ charlie",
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
  ] as const
).map(([name, input, output]) => ({
  id: `malformed: ${name}`,
  input,
  output,
}));

const robustness: MarkdownCase[] = [
  {
    id: "text-with-odd-line-endings-controls-and-surrogates",
    input: "﻿alpha\r\nbravo\rcharlie\u0000\r\n\r\n> delta \uD83D\n\t\n",
    output: "alpha  \nbravo  \ncharlie\n\n> delta �",
    source: "text",
  },
  { id: "text-empty", input: "", output: "", source: "text" },
  {
    id: "text-only-whitespace",
    input: " \n\t\r\n",
    output: "",
    source: "text",
  },
  {
    id: "tables-nested-past-mdream-depth-keep-text-with-layout-blocks",
    input: deepTables,
    output: "alpha",
  },
  {
    gap: {
      note: "Upstream in mdream, documented in docs/markdown.md Limits (Nesting past the limit flattens): without layoutBlocks, tables nested more than about 250 levels lose their text. Every word a reader sees should reach the Markdown.",
      wanted: "alpha",
    },
    id: "tables-nested-past-mdream-depth-lose-text-without-layout-blocks",
    input: deepTables,
    options: { layoutBlocks: false },
    output: `| ${"<table><tr><td>".repeat(169)}<table><tr>${"</tr><tr>".repeat(129)}</tr></table>${"</td></tr></table>".repeat(169)} |\n| --- |`,
  },
  {
    id: "failing-conversion-falls-back-to-escaped-text",
    input:
      "<p>*alpha* [bravo](c) # charlie</p><p>1. delta<br>- echo<br>&lt;tag&gt; under_score</p><blockquote>quoted</blockquote>",
    options: { plugins: [failing] },
    output:
      "\\*alpha\\* \\[bravo\\](c) # charlie  \n1\\. delta  \n\\- echo  \n&lt;tag\\> under\\_score  \nquoted",
    renders: {
      text: "*alpha* [bravo](c) # charlie\n1. delta\n- echo\n<tag> under_score\nquoted",
    },
  },
  {
    id: "failing-conversion-of-text-escapes-block-markers",
    input: "# alpha\n\n+ bravo\n=====\n    indented",
    options: { plugins: [failing] },
    output: "\\# alpha  \n\\+ bravo  \n\\=====  \nindented",
    source: "text",
  },
  {
    id: "text-keeps-mdream-line-start-before-address",
    input: "-https://x.example",
    output: "-<https://x.example>",
    source: "text",
  },
  {
    id: "text-keeps-equals-signs",
    input: "= =",
    output: "= =",
    source: "text",
  },
  {
    id: "text-keeps-dashes-before-mail-address",
    input: "--- a@b.example",
    output: "--- a@b.example",
    source: "text",
  },
  {
    id: "text-ignores-max-nesting-not-a-number",
    input: "> > a",
    options: { maxNesting: Number.NaN },
    output: "> > a",
    source: "text",
  },
  {
    id: "negative-max-nesting-flattens",
    input: "<li>a</li>",
    options: { maxNesting: -1 },
    output: "a",
  },
];

const tables: MarkdownCase[] = [
  {
    id: "table-inert-columns-disappear",
    input: inertColumns,
    output: [
      "| Group | Open items | Count |",
      "| --- | --- | --- |",
      "| A \\| B | [New](https://queue.example) | 6 |",
      "|  | Total | 6 |",
    ].join("\n"),
  },
  {
    id: "table-with-content-in-every-column-flattens",
    input: inertColumns.replace(
      '<span style="background:red"></span>',
      "Important"
    ),
    output:
      "Group\n\nOpen  \nitems\n\nCount\n\nImportant\n\nA | B\n\n[New](https://queue.example)\n\n6\n\nTotal\n\n6",
  },
  {
    id: "table-quoted-report-keeps-breaks-warnings-and-images",
    input: `<blockquote>${tableWrapper(planTable.replace("Basic", '<img src="cid:i" alt="Logo"> Basic<br><a href="https://b.example">a.example</a>'))}</blockquote>`,
    options: { contentImage: () => "/asset", suspiciousLinks: "mark" },
    output:
      '> | Plan | Seats |\n> | --- | --- |\n> | ![Logo](/asset) Basic · [a.example](https://b.example "mail:host-mismatch") | 7 |',
  },
  {
    id: "table-analysis-bounded-in-deep-layouts",
    input: `${"<table><tr><td>".repeat(7000)}${planTable}${"</td></tr></table>".repeat(7000)}`,
    output: "Plan Seats\n\nBasic 7",
  },
];

/** Every Markdown conversion pair, by topic. */
export const cases: readonly MarkdownCase[] = [
  ...rules,
  ...options,
  ...clients,
  ...fillers,
  ...readerForm,
  ...malformed,
  ...robustness,
  ...tables,
];
