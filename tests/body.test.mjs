import assert from "node:assert/strict";

import { test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import { createMailThreads, keepsAuthoredText } from "../src/index.ts";

test("the selected input format controls the meaning of the same visible punctuation", () => {
  const value = "The *blue* kite.";
  const plain = parseMailBody({ format: "text", value });
  const md = parseMailBody({ format: "markdown", value });
  assert.equal(renderMailBody(plain), "<p>The *blue* kite.</p>");
  assert.equal(renderMailBody(md).trim(), "<p>The <em>blue</em> kite.</p>");
  assert.equal(renderMailBody(md, { format: "text" }), "The blue kite.");
  assert.equal(renderMailBody(plain, { format: "text" }), value);
  const prose = "Pale  green\t🌿\nnext\u00A0leaf.\n\n";

  for (const [source, expected] of [
    ["Ready.", "Ready."],
    ["Ready &amp; signed.", "Ready & signed."],
  ]) {
    const message = parseMailBody({
      format: "markdown",
      value: prose + source,
    });

    assert.equal(
      renderMailBody(message),
      `<p>Pale green 🌿 next\u00A0leaf.</p> <p>${source}</p> `
    );
    assert.equal(
      renderMailBody(message, { format: "text" }),
      `Pale green 🌿 next\u00A0leaf.\n\n${expected}`
    );
  }

  assert.throws(() => parseMailBody({ format: "rtf", value }), TypeError);
});

test("plaintext reply quotes, explicit mention, and signature survive as separate elements", () => {
  const document = parseMailBody({
    format: "text",
    value:
      "Hi 🌿 @Pip<mailto:pip@example.test> and @Finch<mailto:finch@example.test>.\r\n\r\nOn Friday, Finch wrote:\r\n> It landed.\r\n>> Where, @Finch<mailto:finch@example.test>?\r\n-- \r\nSky desk",
  });

  const html = renderMailBody(document);
  assert.ok(
    html.includes(
      'Hi 🌿 <a href="mailto:pip@example.test">@Pip</a> and <a href="mailto:finch@example.test">@Finch</a>.'
    )
  );
  assert.ok(
    html.includes(
      '<blockquote type="cite"><p>Where, <a href="mailto:finch@example.test">@Finch</a>?</p></blockquote>'
    )
  );
  assert.ok(html.includes("It landed."));
  assert.equal(html.match(/<blockquote\b/gu)?.length, 2);
  assert.match(html, /class="moz-signature"/u);
  const original = JSON.stringify(document);

  const quoted = renderMailBody(
    quoteMailBody(document, { includeQuotes: false })
  );

  assert.match(quoted, /<blockquote type="cite">.*Hi 🌿 <a\b/su);
  assert.doesNotMatch(quoted, /Sky desk|It landed|Where,/u);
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
  const leaf = { type: "text", value: "Deep" };
  let children = [{ children: [leaf], tag: "signature", type: "element" }];

  for (let i = 1; i < 256; i += 1) {
    children = [{ children, tag: "div", type: "element" }];
  }

  const atLimit = { children, type: "document" };
  assert.match(renderMailBody(atLimit), /Deep/u);
  assert.deepEqual(quoteMailBody(atLimit).children, []);
  assert.throws(
    () => quoteMailBody(atLimit, { includeSignatures: true }),
    /nesting/u
  );

  const doc = {
    children: [{ children, tag: "div", type: "element" }],
    type: "document",
  };

  assert.throws(() => renderMailBody(doc), /nesting/u);
  assert.throws(() => renderMailBody(doc, { format: "text" }), /nesting/u);
  assert.throws(() => quoteMailBody(doc), /nesting/u);
});

// The deepest element level of a document.
const depth = (nodes) => {
  let deepest = 0;
  const pending = nodes.map((node) => [node, 1]);

  while (pending.length) {
    const [node, level] = pending.pop();

    if (node.type === "element") {
      deepest = Math.max(deepest, level);
      pending.push(...node.children.map((child) => [child, level + 1]));
    }
  }

  return deepest;
};

test("parsed bodies nested past the limit continue at the deepest level with their text", () => {
  const levels = 300;

  const inputs = [
    {
      format: "markdown",
      value: Array.from(
        { length: levels },
        (_, i) => `${"  ".repeat(i)}- step ${i}`
      ).join("\n"),
    },
    {
      format: "html",
      value: `${Array.from({ length: levels }, (_, i) => `<blockquote><p>step ${i}</p>`).join("")}${"</blockquote>".repeat(levels)}`,
    },
    {
      format: "html",
      value: `${Array.from({ length: levels / 3 }, (_, i) => `<table><tr><td>step ${i}`).join("")}${"</td></tr></table>".repeat(levels / 3)}`,
    },
    {
      format: "html",
      value: `<div>${"<span>".repeat(levels)}step<div>tail</div><img alt="chart" src="cid:c@example.test">${"</span>".repeat(levels)}</div>`,
    },
  ];

  for (const input of inputs) {
    const document = parseMailBody(input);
    assert.ok(depth(document.children) <= 255);

    const html = renderMailBody(document);
    const text = renderMailBody(document, { format: "text" });
    const quoted = renderMailBody(quoteMailBody(document), { format: "text" });

    for (const word of input.value.match(/step \d+|tail|chart/gu)) {
      assert.ok(html.includes(word), word);
      assert.ok(text.includes(word), word);
      assert.ok(quoted.includes(word), word);
    }

    assert.doesNotMatch(text, /steptail|tailchart/u);
  }
});

test(
  "wide content near the nesting limit parses and renders in linear time",
  { timeout: 20_000 },
  () => {
    for (const items of [50_000, 200_000]) {
      const started = performance.now();

      const lists = parseMailBody({
        format: "html",
        value: `${"<div>".repeat(254)}<ul>${"<li>x</li>".repeat(items)}</ul>${"</div>".repeat(254)}`,
      });

      const spans = parseMailBody({
        format: "html",
        value: `${"<div>".repeat(300)}${"<span>y</span>".repeat(items)}${"</div>".repeat(300)}`,
      });

      assert.equal(
        renderMailBody(lists, { format: "text" }).match(/x/gu)?.length,
        items
      );
      assert.equal(renderMailBody(spans).match(/y/gu)?.length, items);
      assert.ok(performance.now() - started < 10_000);
    }
  }
);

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

test("reply selection preserves an authored quote inside known history on HTML reimport", () => {
  const author = parseMailBody({
    format: "markdown",
    value: "> A line from a book.",
  });

  const reply = quoteMailBody(author);
  const html = renderMailBody(reply);
  assert.match(html, /^<blockquote type="cite"><blockquote>/u);
  const reimported = parseMailBody({ format: "html", value: html });
  assert.equal(reimported.children[0].attributes.replyHistory, true);
  assert.equal(
    reimported.children[0].children[0].attributes?.replyHistory,
    undefined
  );
  assert.equal(renderMailBody(reimported), html);
});

test("source citations and native reply markers retain their distinct meanings", () => {
  const value =
    '<blockquote cite="https://example.test/book">Book</blockquote><blockquote type="cite" cite="mid:note@example.test">Earlier email</blockquote><blockquote cite="file:///notes">Other</blockquote>';

  const tree = parseMailBody({ format: "html", value });
  assert.equal(
    renderMailBody(tree),
    '<blockquote cite="https://example.test/book">Book</blockquote><blockquote type="cite" cite="mid:note@example.test">Earlier email</blockquote><blockquote>Other</blockquote>'
  );

  const outlook = parseMailBody({
    format: "html",
    value: '<p>New</p><div id="divRplyFwdMsg">From: Pip</div><p>Old</p>',
  });

  assert.match(
    renderMailBody(outlook),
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
  assert.equal(
    html,
    '<div class="moz-signature">Harbor desk</div><blockquote type="cite"><p>Old reply</p><div class="moz-signature">Earlier desk</div></blockquote>'
  );
  assert.deepEqual(parseMailBody({ format: "html", value: html }), tree);
  assert.equal(
    renderMailBody(tree, { format: "text" }),
    "-- \nHarbor desk\n\n> Old reply\n>\n> -- \n> Earlier desk"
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
  ]) {
    const body = parseMailBody(
      { format, value },
      { from: author.toLowerCase() }
    );

    const mark = body.children.find(({ tag }) => tag === "signature");

    assert.equal(mark?.attributes?.signatureEvidence, "sender", format);
    assert.match(renderMailBody(quoteMailBody(body)), /Avery Finch/u);

    for (const output of ["html", "text"]) {
      const rendered = renderMailBody(body, { format: output });
      assert.doesNotMatch(rendered, /class="moz-signature"|^-- $/mu);

      const roundtrip = parseMailBody({ format: output, value: rendered });
      assert.match(renderMailBody(quoteMailBody(roundtrip)), /Avery Finch/u);
    }
  }

  const cited = `${html}<blockquote type="cite">Earlier note</blockquote>`;
  const result = parseHtmlEmailBody(cited, { from: author.toLowerCase() });

  const mark = result.document.children.find(
    ({ type }) => type === "signature"
  );

  assert.equal(mark?.signatureEvidence, "sender");
  assert.equal(result.text.slice(mark.start, mark.end), mark.value);
  assert.ok(result.text.includes(label) && !result.text.includes(author));
  assert.ok(
    !parseHtmlEmailBody(cited, { from: label }).document.children.some(
      ({ type }) => type === "signature"
    )
  );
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
  ]) {
    const quoted = (input) =>
      renderMailBody(
        quoteMailBody(parseMailBody({ format, value: input }, context))
      );

    assert.doesNotMatch(quoted(value), /Lumen Studio/u, format);
    assert.match(
      quoted(value.replace(site, "https://other.example/team")),
      /Lumen Studio/u,
      format
    );
    assert.match(
      quoted(value.replace(label, "+1 (202) 555-0134")),
      /Lumen Studio/u,
      format
    );
  }

  const result = parseHtmlEmailBody(html, context);

  assert.deepEqual(
    result.document.children.map(({ type }) => type),
    ["message", "signature", "quote"]
  );
  assert.equal(result.document.children[1].signatureEvidence, undefined);

  for (const changed of [
    html.replace(site, "#about"),
    html.replace(phone, "tel:+12025550134"),
  ]) {
    // The layout pass may still label the card as a possible signature, which stays shown.
    assert.ok(
      !parseHtmlEmailBody(changed, context).document.children.some(
        ({ type, signatureEvidence }) =>
          type === "signature" && !keepsAuthoredText(signatureEvidence)
      )
    );
  }
});
