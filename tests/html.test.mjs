import assert from "node:assert/strict";

import { test } from "vitest";

import {
  htmlMailText,
  htmlToText,
  parseHtmlEmailBody,
  plainMailText,
} from "../src/html.ts";

test("HTML sections address the normalized body text", () => {
  const html = [
    "<p>The archive has three blue jars.</p>",
    "<p>On Sunday, Wren wrote:</p>",
    "<blockquote><p>How many jars remain?</p></blockquote>",
    '<div class="moz-signature">-- <br>Clay workshop</div>',
  ].join("");

  const { text, document } = parseHtmlEmailBody(html);
  assert.deepEqual(
    document.children.map(({ type }) => type),
    ["message", "quote", "signature"]
  );
  assert.equal(
    document.children[0].value.trim(),
    "The archive has three blue jars."
  );
  assert.match(document.children[1].value, /> How many jars remain\?/u);
  assert.match(document.children[2].value, /Clay workshop/u);
  assert.equal(document.children.map(({ value }) => value).join(""), text);

  for (const { start, end, value } of document.children) {
    assert.equal(text.slice(start, end), value);
  }
});

test("a marked container followed by more authored prose cannot end the plain alternative", () => {
  const html =
    '<p>Draft stamp:</p><span class="gmail_signature">Mica lab</span><p>Only use it on the amber vial.</p>';

  const plain = "Draft stamp:\nMica lab\nOnly use it on the amber vial.";
  assert.equal(plainMailText(plain, html), plain);

  const emptyCitation = html.replace(
    "</span>",
    '</span><blockquote type="cite"></blockquote>'
  );

  assert.equal(plainMailText(plain, emptyCitation), plain);
});

test("the end of a Gmail signature preserves a request before quoted history", () => {
  const request = "Please confirm the appointment by Friday.";

  const quote =
    '<div class="gmail_quote">On Monday, Wren wrote:<blockquote>What time?</blockquote></div>';

  for (const separator of ["", "-- <br>"]) {
    const html = `<p>Booked.</p><div class="gmail_signature">${separator}Pottery desk</div><p>${request}</p>${quote}`;
    const { document, text } = parseHtmlEmailBody(html);
    assert.deepEqual(
      document.children.map(({ type, value }) => [type, value.trim()]),
      [
        ["message", "Booked."],
        ["signature", "-- \nPottery desk"],
        ["message", request],
        ["quote", "On Monday, Wren wrote:\n\n> What time?"],
      ]
    );
    assert.equal(document.children.map(({ value }) => value).join(""), text);
  }
});

test("entity decoding and quoted attribute syntax preserve visible Unicode text", () => {
  const html =
    '<p title="angle > horizon">Angle &gt; 30&deg; &amp; rising.</p>';

  const { text, document } = parseHtmlEmailBody(html);
  assert.equal(text, "Angle > 30° & rising.");
  assert.deepEqual(document.children, [
    { end: text.length, start: 0, type: "message", value: text },
  ]);
});

test("keeps explicitly cited Apple history and its signature separate from inline answers", () => {
  const html =
    '<div><p>Booked 🚲</p>-- <br><div id="AppleMailSignature">-- <br>Harbor desk</div><div><blockquote type="cite">Ask <a href="mailto:p@example.test">@Pip</a><blockquote type="cite">Earlier</blockquote></blockquote><blockquote type="cite">More history</blockquote></div><p>Answer <a href="mailto:r@example.test">@Robin</a></p><blockquote type="cite" class="selected Apple-paste-as-quotation">Excerpt</blockquote><blockquote>Another excerpt</blockquote></div>';

  const { document, text, mentions } = parseHtmlEmailBody(html);
  assert.deepEqual(
    document.children.map((section) => section.type),
    ["message", "signature", "quote", "message"]
  );
  assert.equal(document.children[1].value.trimEnd(), "-- \nHarbor desk");
  assert.match(
    document.children[2].value,
    /Ask @Pip[\s\S]*Earlier[\s\S]*More history/u
  );
  assert.match(
    document.children[3].value,
    /Answer @Robin[\s\S]*Excerpt[\s\S]*Another excerpt/u
  );
  assert.equal(document.children.map(({ value }) => value).join(""), text);

  for (const section of document.children) {
    assert.equal(text.slice(section.start, section.end), section.value);
  }

  assert.deepEqual(
    mentions.map(({ start, end }) => text.slice(start, end)),
    ["@Pip", "@Robin"]
  );
  assert.equal(document.mentions, mentions);
});

test("protects examples and data cells in the normalized source while preserving adjacent declared signatures and history", () => {
  const card =
    "Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134";

  for (const example of [
    `<pre>${card}</pre>`,
    `<table><tr><th>Example</th></tr><tr><td>${card}</td></tr></table>`,
  ]) {
    const body = `<p>Preview of the supplied record.</p>${example}`;
    const standalone = parseHtmlEmailBody(body);
    assert.deepEqual(
      standalone.document.children.map(({ type }) => type),
      ["message"]
    );
    const html = `${body}<div class="moz-signature">-- <br>Signed by the workshop</div><blockquote type="cite">Earlier correspondence</blockquote>`;
    const { document, text } = parseHtmlEmailBody(html);
    assert.deepEqual(
      document.children.map(({ type }) => type),
      ["message", "signature", "quote"]
    );
    assert.match(document.children[0].value, /river@grove\.example/u);
    assert.match(document.children[1].value, /Signed by the workshop/u);
    assert.equal(document.children.map(({ value }) => value).join(""), text);
  }
});

test("HTML data-table and preformatted protection retains explicit source delimiters and reply attributions", () => {
  for (const wrap of [
    (body) => `<pre>${body}</pre>`,
    (body) =>
      `<table><tr><th>Transcription</th></tr><tr><td>${body}</td></tr></table>`,
  ]) {
    const { document, text } = parseHtmlEmailBody(
      wrap(
        "Ready.<br>-- <br>Archive desk<br>On Friday, Pip wrote:<br>&gt; Earlier"
      )
    );

    assert.deepEqual(
      document.children.map(({ type }) => type),
      ["message", "signature", "quote"]
    );
    assert.equal(document.children.map(({ value }) => value).join(""), text);
  }
});

test("an Outlook reply header starts history in any language, without a date row and with received ID prefixes", () => {
  const values = ["Wren", "Tuesday", "Ash", "Jars"];

  const outlook = (prefix, labels) =>
    [
      "<div>Please use the blue jars.</div>",
      `<div id="${prefix}appendonsend"></div>`,
      '<hr style="display:inline-block;width:98%" tabindex="-1">',
      `<div id="${prefix}divRplyFwdMsg" dir="ltr"><font>`,
      labels.map((label, i) => `<b>${label}</b> ${values[i]}`).join("<br>"),
      "</font><div>&nbsp;</div></div>",
      "<div>Which jars should we use?</div>",
    ].join("");

  for (const [prefix, labels] of [
    ["", ["Od:", "Wysłane:", "Do:", "Temat:"]],
    ["x_", ["差出人:", "送信日時:", "宛先:", "件名:"]],
    ["x_x_", ["Von:", "An:", "Cc:", "Betreff:"]],
  ]) {
    const { text, document } = parseHtmlEmailBody(outlook(prefix, labels));
    const header = labels.map((label, i) => `> ${label} ${values[i]}`);

    assert.deepEqual(
      document.children.map(({ type, value }) => [type, value.trim()]),
      [
        ["message", "Please use the blue jars."],
        ["quote", [...header, "> ", "> Which jars should we use?"].join("\n")],
      ]
    );
    assert.equal(document.children.map(({ value }) => value).join(""), text);
  }
});

test("an Outlook reply header folds only the rest of its own container", () => {
  const { document } = parseHtmlEmailBody(
    [
      '<div><div>Please use the blue jars.</div><hr><div id="divRplyFwdMsg"><b>Od:</b> Wren</div>',
      "<div>Which jars?</div></div>",
      "<p>Ash will collect them.</p>",
    ].join("")
  );

  assert.deepEqual(
    document.children.map(({ type, value }) => [type, value.trim()]),
    [
      ["message", "Please use the blue jars."],
      ["quote", "> Od: Wren\n> Which jars?"],
      ["message", "Ash will collect them."],
    ]
  );
});

test("a rule or send anchor without an Outlook reply header stays authored", () => {
  const { document } = parseHtmlEmailBody(
    '<div>Please use the blue jars.</div><div id="appendonsend"></div><hr><div>Ash will collect them.</div>'
  );

  assert.deepEqual(
    document.children.map(({ type }) => type),
    ["message"]
  );
});

test("preformatted text ends its line before the next block", () => {
  assert.equal(
    htmlToText("<pre>tide 06:10\nlow 12:40</pre><h2>Moorings</h2>"),
    "tide 06:10\nlow 12:40\nMoorings"
  );
  assert.equal(
    htmlToText("<pre>bay 4</pre><p>Ready.</p><pre>bay 5\n</pre><h3>Next</h3>"),
    "bay 4\nReady.\nbay 5\nNext"
  );
  assert.equal(
    htmlMailText("<pre>Hello crew,</pre><pre>see the chart.</pre>"),
    "Hello crew,\nsee the chart."
  );

  // The break a `pre` writes replaces the next one, as the text read before it had one.
  for (const [html, text] of [
    ["<div><pre>a</pre></div><div>b</div>", "a\nb"],
    ["<pre>a</pre>\n<p>b</p>", "a\nb"],
    ["<pre>a</pre>\n\n<p>b</p>", "a\n\nb"],
    ["<pre>a</pre> b", "a\nb"],
    ["<pre>a</pre>&nbsp; <span>b</span> c", "a\nb c"],
    ["<pre>a</pre><br><br>b", "a\n\nb"],
    ["<blockquote><pre>a</pre></blockquote>c", "a\nc"],
    ["<pre>a</pre><pre>  b</pre>", "a\n  b"],
    ["<div><pre>a\n</pre></div><div>b</div>", "a\n\nb"],
  ]) {
    assert.equal(htmlToText(html), text, html);

    if (!html.includes("blockquote")) {
      assert.equal(htmlMailText(html), text, html);
    }
  }
});
