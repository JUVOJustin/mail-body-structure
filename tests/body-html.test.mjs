import { expect, test } from "vitest";

import { parseBodyHtml } from "../src/body-html.ts";
import { quoteMailBody } from "../src/body-quote.ts";
import { renderMailBody } from "../src/body-render.ts";
import { keepsAuthoredText } from "../src/index.ts";

const elements = (node, tag) => {
  const found = [];

  if (node.tag === tag) {
    found.push(node);
  }

  for (const child of node.children ?? []) {
    found.push(...elements(child, tag));
  }

  return found;
};

test("keeps emphasis, explicitly identified mentions and images inside nested reply history", () => {
  const source =
    '<p>Draft</p><div class="gmail_quote"><div class="gmail_attr">On Friday, Sam wrote:</div><blockquote><p>The <span style="font-style: italic">new</span> cover, @<a href="mailto:river@example.test"><b>River</b></a>.</p><img width="80" height="40" alt="Cover" src="cid:cover@example.test"><blockquote><p>First sketch</p></blockquote></blockquote></div><div class="moz-signature">-- <br>Team</div>';

  const document = parseBodyHtml(source);
  expect(document.children.map((node) => node.tag)).toEqual([
    "p",
    "blockquote",
    "signature",
  ]);
  const [history, prior] = elements(document, "blockquote");
  expect(elements(history, "em")[0].children).toEqual([
    { type: "text", value: "new" },
  ]);
  expect(elements(history, "a")[0].attributes).toEqual({
    href: "mailto:river@example.test",
    mention: { address: "river@example.test", kind: "mailbox" },
  });
  expect(elements(history, "img")[0].attributes?.src).toBe(
    "cid:cover@example.test"
  );
  expect(elements(prior, "img")).toHaveLength(0);
});

test("keeps ambiguous tables, signature lookalikes and opaque anchor labels unclassified", () => {
  const source =
    '<div class="gmail_signature">Stamp</div><p>More authored prose</p><table width="100%"><tr><td>North</td><td>South</td></tr></table><a href="mailto:mica@example.test">@Mi<code>ca</code></a><span hidden>secret</span><style>.x {color:red}</style><img src="data:image/png;base64,eg==" alt="Description">';

  const document = parseBodyHtml(source);
  expect(elements(document, "signature")).toHaveLength(0);
  expect(elements(document, "a")[0].attributes).toEqual({
    href: "mailto:mica@example.test",
  });
  expect(elements(document, "table")[0].attributes).toEqual({ width: "100%" });
  expect(elements(document, "img")[0].attributes).toEqual({
    alt: "Description",
  });
  expect(JSON.stringify(document)).not.toMatch(/secret|color:red|data:image/u);
});

test("recognizes an unwrapped delimiter and keeps a subsequent Outlook reply with its image", () => {
  const source =
    '<!doctype html><html><head><title>Envelope title</title><style>body{color: red}</style></head><body><p>Answer</p><p>-- <br>Team</p><div id="divRplyFwdMsg"><b>From:</b> Pat</div><p>Earlier <i>draft</i></p><img src="cid:drawing@example.test"></body></html>';

  const document = parseBodyHtml(source);
  expect(document.children.map((node) => node.tag)).toEqual([
    "p",
    "signature",
    "blockquote",
  ]);
  const [signature] = elements(document, "signature");
  expect(signature.children[0].children).toContainEqual({
    type: "text",
    value: "Team",
  });
  const [history] = elements(document, "blockquote");
  expect(elements(history, "em")[0].children[0].value).toBe("draft");
  expect(elements(history, "img")[0].attributes.src).toBe(
    "cid:drawing@example.test"
  );
  expect(JSON.stringify(document)).not.toMatch(/Envelope title|color: red/u);
});

test("keeps literal delimiter examples in code and inline punctuation as authored text", () => {
  const document = parseBodyHtml(
    "<p>Use -- for a dash.</p><pre>-- <br>Example</pre><p>-- </p><p>Signed</p>"
  );

  expect(document.children.map((node) => node.tag)).toEqual([
    "p",
    "pre",
    "signature",
  ]);
  expect(elements(document, "signature")).toHaveLength(1);
});

test("keeps headerless image data grids as tables even with newsletter-style spacing", () => {
  const document = parseBodyHtml(
    '<table border="0" cellspacing="0" width="100%"><tr><td><img alt="Blue"></td><td>12</td></tr><tr><td><img alt="Green"></td><td>15</td></tr></table>'
  );

  expect(elements(document, "table")[0].attributes).toEqual({
    border: 0,
    cellSpacing: 0,
    width: "100%",
  });
});

test("keeps a table used as the signed footer and applies text formatting inside its cells", () => {
  const document = parseBodyHtml(
    '<p>Answer</p><table class="gmail_signature" role="presentation" style="font-style: italic"><tr><td>Spring</td></tr></table>'
  );

  expect(document.children.map((node) => node.tag)).toEqual(["p", "signature"]);
  const [signature] = elements(document, "signature");
  const [table] = elements(signature, "table");
  expect(table.children[0].tag).toBe("tbody");
  expect(elements(table, "td")[0].children).toEqual([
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

  expect(document.children.map((node) => node.tag)).toEqual([
    "div",
    "signature",
  ]);
  expect(elements(document, "signature")).toHaveLength(1);
  expect(document.children[1].children.map((node) => node.tag)).toEqual([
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
  expect(signature.children[0].value).toBe("Desk");
  const [history, nested] = elements(document, "blockquote");
  expect(elements(history, "a")[0].attributes.href).toBe(
    "mailto:pip@example.test"
  );
  expect(nested.children[0].children[0].value).toBe("On Sunday, Finch wrote:");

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
  expect(document.children[0].tag).toBe("div");
  expect(excerpt.attributes?.replyHistory).toBeUndefined();
  expect(earlier.attributes?.replyHistory).toBe(true);
});

test("keeps a linked, illustrated contact table intact when marking a footer before reply history", () => {
  const html =
    '<div><p>The sample is ready for inspection.</p><p>Best regards,</p><table><tr><td><img src="cid:grove-mark" width="32" height="16"></td><td>River Linden<br>Field Engineer<br>Grove Supply Ltd<br><a href="tel:+12025550134">Call</a><br><a href="mailto:river@grove.example">Email</a></td></tr></table><blockquote type="cite">Previous reply</blockquote></div>';

  const document = parseBodyHtml(html);
  const [signature] = elements(document, "signature");
  expect(signature).toBeDefined();
  expect(elements(signature, "table")).toHaveLength(1);
  expect(elements(signature, "img")[0].attributes).toMatchObject({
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

test("data tables, code examples and contact cards inside quoted history remain in their sections", () => {
  const card =
    "Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134";

  for (const protectedBlock of [
    `<table><thead><tr><th>Example</th></tr></thead><tbody><tr><td>${card}</td></tr></tbody></table>`,
    `<table><tr><td>Example</td><td>${card}</td></tr></table>`,
    `<pre>${card}</pre>`,
    `<blockquote type="cite">${card}</blockquote>`,
  ]) {
    expect(
      elements(
        parseBodyHtml(
          `<p>Preview of the supplied record.</p>${protectedBlock}`
        ),
        "signature"
      )
    ).toHaveLength(0);
  }
});

test("splits a BR-delimited paragraph without producing a signature div inside a paragraph", () => {
  const html =
    "<p>The sample is ready.<br><br>Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134</p>";

  const document = parseBodyHtml(html);
  expect(document.children.map((node) => node.tag)).toEqual(["p", "signature"]);
  expect(document.children[1].children[0].tag).toBe("p");
  expect(JSON.stringify(document.children[0])).not.toContain("Best regards,");
  expect(parseBodyHtml(renderMailBody(document))).toEqual(document);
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
  expect(signature?.children.map((node) => node.tag)).toEqual([
    "hr",
    "p",
    "table",
  ]);
  expect(elements(signature, "strong")[0].children[0].value).toBe(
    "Avery Finch"
  );
  expect(elements(signature, "a").map((link) => link.attributes.href)).toEqual([
    "tel:+12025550129",
    "mailto:avery@lumen.example",
  ]);
  expect(
    elements(elements(document, "blockquote")[0], "signature")
  ).toHaveLength(0);
  // Without a sender the layout pass may label the rendered card as a possible signature,
  // which stays authored.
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

  expect(wrapped.children.map((node) => node.tag)).toEqual(["p", "signature"]);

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
