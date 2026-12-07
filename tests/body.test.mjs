import assert from "node:assert/strict";

import { test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";

test("the selected input format controls the meaning of the same visible punctuation", () => {
  const value = "The *blue* kite.";
  const plain = parseMailBody({ format: "text", value });
  const md = parseMailBody({ format: "markdown", value });
  assert.equal(renderMailBody(plain), "<p>The *blue* kite.</p>");
  assert.equal(renderMailBody(md).trim(), "<p>The <em>blue</em> kite.</p>");
  assert.equal(renderMailBody(md, { format: "text" }), "The blue kite.");
  assert.equal(renderMailBody(plain, { format: "text" }), value);
  assert.throws(() => parseMailBody({ format: "rtf", value }), TypeError);
});

test("plaintext reply quotes, explicit mention, and signature survive as separate elements", () => {
  const document = parseMailBody({
    format: "text",
    value:
      "Hi @Pip<mailto:pip@example.test>.\r\n\r\nOn Friday, Finch wrote:\r\n> It landed.\r\n>> Where?\r\n-- \r\nSky desk",
  });

  const html = renderMailBody(document);
  assert.match(html, /href="mailto:pip@example\.test"/u);
  assert.ok(html.includes("It landed."));
  assert.equal(html.match(/<blockquote\b/gu)?.length, 2);
  assert.match(html, /class="moz-signature"/u);
  const original = JSON.stringify(document);

  const quoted = renderMailBody(
    quoteMailBody(document, { includeQuotes: false })
  );

  assert.match(quoted, /<blockquote>.*Hi @?(?:<a\b|Pip)/su);
  assert.doesNotMatch(quoted, /Sky desk|It landed|Where\?/u);
  assert.ok(
    renderMailBody(
      quoteMailBody(document, { includeSignatures: true })
    ).includes("Sky desk")
  );
  assert.equal(JSON.stringify(document), original);
});

test("old addressable HTML projection and new table output expose their respective contracts", () => {
  const value =
    "<table><tr><th>Bay</th><th>Tide</th></tr><tr><td>West</td><td>High</td></tr></table>";

  assert.equal(parseHtmlEmailBody(value).text, "BayTide\nWestHigh");
  const document = parseMailBody({ format: "html", value });
  assert.match(renderMailBody(document), /<th\b[^>]*>Bay<\/th>/u);
  assert.match(
    renderMailBody(document, { format: "text" }),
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
  assert.match(
    html,
    /<blockquote>\s*<table\b[^>]*>[\s\S]*?<em>East<\/em>[\s\S]*?src="cid:map@example.test"[\s\S]*?<\/table>\s*<\/blockquote>/u
  );
  const text = renderMailBody(document, { format: "text" });
  assert.match(text, /Sail\s*\|\s*Chart/u);
  assert.ok(text.includes("Harbor"));
  assert.doesNotMatch(text, /<\/?(?:table|img|em)\b/u);
  assert.equal(
    renderMailBody(parseMailBody({ format: "html", value: html }), {
      format: "text",
    }),
    text
  );
});

test("deep documents report the same nesting limit for HTML, text and reply selection", () => {
  let children = [{ type: "text", value: "Deep" }];

  for (let i = 0; i < 260; i += 1) {
    children = [{ children, tag: "div", type: "element" }];
  }

  const doc = { children, type: "document" };
  assert.throws(() => renderMailBody(doc), /nesting/u);
  assert.throws(() => renderMailBody(doc, { format: "text" }), /nesting/u);
  assert.throws(() => quoteMailBody(doc), /nesting/u);
});

test("quoting an email containing just a marked signature yields an empty reply selection", () => {
  const doc = parseMailBody({
    format: "html",
    value: '<div class="moz-signature">Signed</div>\n',
  });

  assert.equal(renderMailBody(quoteMailBody(doc)), "");
});

test("editing a quoted link for an outgoing reply leaves the incoming evidence intact", () => {
  const doc = parseMailBody({
    format: "html",
    value: '<p><a href="mailto:pip@example.test">@Pip</a></p>',
  });

  const reply = quoteMailBody(doc);
  const [link] = reply.children[0].children[0].children;
  link.attributes.href = "https://example.test/other";
  link.attributes.mention.address = "updated@example.test";
  link.children[0].value = "Updated";
  assert.equal(
    renderMailBody(doc),
    '<p><a href="mailto:pip@example.test">@Pip</a></p>'
  );
  assert.equal(
    doc.children[0].children[0].attributes.mention.address,
    "pip@example.test"
  );
});

test("Gmail marks an actual reply and leaves an author's own block quotation ordinary", () => {
  const author = parseMailBody({
    format: "markdown",
    value: "> A line from a book.",
  });

  const body = quoteMailBody(author);
  assert.equal(
    renderMailBody(author, { flavor: "gmail" }).includes("gmail_quote"),
    false
  );
  const html = renderMailBody(body, { flavor: "gmail" });
  assert.equal(html.match(/class="gmail_quote"/gu)?.length, 1);
  assert.equal(
    renderMailBody(parseMailBody({ format: "html", value: html }), {
      flavor: "gmail",
    }),
    html
  );
});

test("source citations and native reply markers retain their distinct meanings", () => {
  const value =
    '<blockquote cite="https://example.test/book">Book</blockquote><blockquote type="cite" cite="mid:note@example.test">Earlier email</blockquote><blockquote cite="file:///notes">Other</blockquote>';

  const tree = parseMailBody({ format: "html", value });
  assert.equal(
    renderMailBody(tree, { flavor: "gmail" }),
    '<blockquote cite="https://example.test/book">Book</blockquote><blockquote class="gmail_quote" cite="mid:note@example.test">Earlier email</blockquote><blockquote>Other</blockquote>'
  );

  const outlook = parseMailBody({
    format: "html",
    value: '<p>New</p><div id="divRplyFwdMsg">From: Pip</div><p>Old</p>',
  });

  assert.match(
    renderMailBody(outlook, { flavor: "gmail" }),
    /New<\/p><blockquote class="gmail_quote">.*Old/su
  );
});

test("Outlook assigns one signature ID outside history and text declares the signature exactly once", () => {
  const history = parseMailBody({
    format: "html",
    value:
      '<blockquote><div class="moz-signature">Earlier desk</div></blockquote>',
  });

  const current = parseMailBody({
    format: "html",
    value: '<div class="gmail_signature">Current desk</div>',
  });

  const body = {
    children: [...history.children, ...current.children, ...current.children],
    type: "document",
  };

  const html = renderMailBody(body, { flavor: "microsoft" });
  assert.equal(html.match(/id="Signature"/gu)?.length, 1);
  assert.match(html, /id="Signature">Current desk</u);
  assert.match(html, /class="moz-signature">Earlier desk</u);
  assert.equal(
    renderMailBody(current, { format: "text" }),
    "-- \nCurrent desk"
  );

  for (const value of [
    '<div id="Signature">-- <br>Desk</div>',
    '<div>-- <br><div class="gmail_signature">Desk</div></div>',
  ]) {
    assert.equal(
      renderMailBody(parseMailBody({ format: "html", value }), {
        format: "text",
      }).match(/^-- $/gmu)?.length,
      1
    );
  }
});
