import { expect, test } from "vitest";

import { parseBodyHtml } from "../src/body-html.ts";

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
