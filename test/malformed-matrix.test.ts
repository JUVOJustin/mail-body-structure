import assert from "node:assert/strict";

import { test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import {
  compactMailText as compactText,
  parseEmailBody,
} from "../src/index.ts";
import { htmlMailMarkdown, textMailMarkdown } from "../src/markdown.ts";
import { assertLosslessSections } from "./matrix.test-utils.ts";

const renderMarkdown = (markdown: string) => {
  const document = parseMailBody({ format: "markdown", value: markdown });

  return {
    html: renderMailBody(document),
    text: renderMailBody(document, { format: "text" }),
  };
};

const pathsFor = (body: string) => {
  const { children } = parseEmailBody(body);
  assertLosslessSections(body, children);

  const compact = compactText(body, children);

  return {
    compact,
    sections: children.map(({ type }) => ({ kind: type })),
    ...renderMarkdown(body),
  };
};

const expectPreparedParity = (body: string) => {
  const paths = pathsFor(body);
  const flat = parseEmailBody(body, { history: { nested: false } });

  assertLosslessSections(body, flat.children);
  assert.deepEqual(
    flat.children.map(({ type }) => type),
    paths.sections.map(({ kind }) => kind)
  );
  assert.equal(compactText(body, flat.children), paths.compact);

  return paths;
};

test("malformed html / original", () => {
  const markdown = htmlMailMarkdown(
    "<p>Hallo <b>Welt</b></p><p>Zweite Zeile</p>"
  );

  assert.equal(markdown, "Hallo **Welt**\n\nZweite Zeile");

  const rendered = renderMarkdown(markdown);
  assert.match(rendered.text, /Hallo Welt/u);
  assert.match(rendered.text, /Zweite Zeile/u);
  expectPreparedParity(markdown);
});

test("malformed html / invariant broken nesting preserves text and prepared parity", () => {
  const cases = [
    {
      html: "<p>Hallo <b>Welt</p><p>Zweite <i>Zeile</b></i></div>",
      phrases: ["Hallo", "Welt", "Zweite", "Zeile"],
    },
    {
      html: "<p>Dritte <b>Zeile",
      phrases: ["Dritte", "Zeile"],
    },
  ];

  for (const { html, phrases } of cases) {
    const markdown = htmlMailMarkdown(html);

    assert.doesNotMatch(markdown, /<\/?(?:b|i|p|div)\b/u);

    const rendered = renderMarkdown(markdown);

    for (const phrase of phrases) {
      assert.ok(rendered.text.includes(phrase), `dropped ${phrase}`);
      assert.ok(rendered.html.includes(phrase), `html dropped ${phrase}`);
    }

    expectPreparedParity(markdown);
  }
});

test("malformed html / counterexample unclosed comment hides trailing text", () => {
  const markdown = htmlMailMarkdown("<p>Vorher</p><!-- offen <p>Nachher</p>");

  assert.equal(markdown, "Vorher");
  assert.doesNotMatch(markdown, /Nachher/u);
  expectPreparedParity(markdown);

  const hidden = htmlMailMarkdown(
    "<style>.x{color:red}</style><p>Text</p><script>alert(1)</script>"
  );

  assert.equal(hidden, "Text");
  assert.doesNotMatch(hidden, /color:red|alert/u);
  expectPreparedParity(hidden);
});

const replyOriginal = [
  "Meine Antwort.",
  "",
  "From: Alex <alex@example.test>",
  "Sent: Tue, 17 Dec 2026 09:30",
  "To: Sam <sam@example.test>",
  "Subject: Re: Freigabe",
  "",
  "Alte Frage?",
  "",
  "Alte Antwort.",
].join("\n");

test("truncated outlook / original", () => {
  const paths = expectPreparedParity(replyOriginal);

  assert.deepEqual(
    paths.sections.map(({ kind }) => kind),
    ["message", "quote"]
  );
  assert.equal(paths.compact, "Meine Antwort.");
  assert.match(paths.html, /Meine Antwort\./u);
  assert.match(paths.html, /Alte Frage\?/u);
  assert.match(paths.html, /Subject: Re: Freigabe/u);
  assert.doesNotMatch(paths.compact ?? "", /Alte Frage|From:/u);
});

test("truncated outlook / invariant truncated header and attribution keep answer visible", () => {
  const bodies = [
    "Meine Antwort.\n\nFrom: Alex <alex@example.test>\nSent: Tue",
    "Meine Antwort.\n\nFrom: Alex <alex@example.test>\nSent: Tue, 17 Dec 2026 09:30\nSubject:",
    "Meine Antwort.\n\nOn Tuesday, Alex <alex@example.test\nwrote:\n> Alte Frage?",
    "Meine Antwort.\n\nOn Tuesday, Alex wrote:\n> Alte Frage?\n> Zweite Zeile",
  ];

  for (const body of bodies) {
    for (const stored of [body, textMailMarkdown(body)]) {
      const paths = expectPreparedParity(stored);

      assert.deepEqual(
        paths.sections.map(({ kind }) => kind),
        ["message", "quote"]
      );
      assert.equal(paths.compact, "Meine Antwort.");
      assert.match(paths.html, /Meine Antwort\./u);
      assert.match(paths.html, /Alte Frage\?|Sent: Tue|Subject:/u);
    }
  }
});

test("truncated outlook / counterexample date-less header stays one visible message", () => {
  const bodies = [
    "Meine Antwort.\n\nFrom: Alex <alex@example.test>\nSubject: Release\n\nNoch ein Satz.",
    "Meine Antwort.\n\nOn Tuesday, Alex <alex@example.test\n> Alte Frage?",
  ];

  for (const body of bodies) {
    for (const stored of [body, textMailMarkdown(body)]) {
      const paths = expectPreparedParity(stored);

      assert.deepEqual(
        paths.sections.map(({ kind }) => kind),
        ["message"]
      );
      assert.equal(paths.compact, undefined);
      assert.match(paths.html, /Meine Antwort\./u);
      assert.match(paths.html, /Noch ein Satz\.|Alte Frage\?/u);
    }
  }
});

const mixedOriginal = [
  "Hallo,",
  "",
  "Meine Antwort.",
  "",
  "-- ",
  "Team",
  "",
  "On Tuesday, Alex wrote:",
  "> Alte Frage?",
].join("\n");

test("mixed endings / original", () => {
  const paths = expectPreparedParity(mixedOriginal);

  assert.deepEqual(
    paths.sections.map(({ kind }) => kind),
    ["message", "signature", "quote"]
  );
  assert.equal(paths.compact, "Hallo,\n\nMeine Antwort.");
  assert.match(paths.text, /Team/u);
  assert.match(paths.text, /Alte Frage\?/u);
});

test("mixed endings / invariant CRLF and mixed separators keep sections and parity", () => {
  const crlf = mixedOriginal.replaceAll("\n", "\r\n");

  const mixed = mixedOriginal
    .replace("\n\n", "\r\n\r\n")
    .replace("-- \n", "--\r\n")
    .replace(
      "On Tuesday, Alex wrote:\n> Alte Frage?",
      "On Tuesday, Alex wrote:\r\n> Alte Frage?"
    );

  const bareCr = mixedOriginal.replaceAll("\n", "\r");

  for (const body of [crlf, mixed, bareCr]) {
    const paths = expectPreparedParity(body);

    assert.deepEqual(
      paths.sections.map(({ kind }) => kind),
      ["message", "signature", "quote"]
    );
    assert.match(paths.compact ?? "", /Hallo,/u);
    assert.match(paths.compact ?? "", /Meine Antwort\./u);
    assert.doesNotMatch(paths.compact ?? "", /Alte Frage|Team/u);
    assert.match(paths.text, /Team/u);
    assert.match(paths.text, /Alte Frage\?/u);
  }

  const stored = textMailMarkdown("Hallo **fett\r\nZeile 2\n> zitiert\r> alt");
  const rendered = renderMarkdown(stored);

  assert.match(rendered.text, /Hallo \*\*fett/u);
  assert.match(rendered.text, /Zeile 2/u);
  assert.match(rendered.text, /zitiert/u);
  assert.match(rendered.text, /alt/u);
  expectPreparedParity(stored);
});

test("mixed endings / counterexample CRLF stays in compacted message", () => {
  const paths = expectPreparedParity("Hallo\r\n\r\nGruss\r\n-- \nMax\r\n");

  assert.deepEqual(
    paths.sections.map(({ kind }) => kind),
    ["message", "signature"]
  );
  assert.equal(paths.compact, "Hallo\r\n\r\nGruss");
  assert.match(paths.text, /Max/u);
});

test("broken markdown / original", () => {
  const body = [
    "## Ablauf",
    "",
    "- **Erster** Punkt",
    "- Zweiter Punkt",
    "",
    "```js",
    "const x = 1;",
    "```",
  ].join("\n");

  const rendered = renderMarkdown(body);

  assert.match(rendered.html, /<h2>Ablauf<\/h2>/u);
  assert.match(rendered.html, /<strong>Erster<\/strong>/u);
  assert.match(rendered.text, /Zweiter Punkt/u);
  assert.match(rendered.text, /const x = 1;/u);

  const paths = expectPreparedParity(body);
  assert.match(paths.html, /Ablauf/u);
  assert.match(paths.html, /Erster/u);
});

test("broken markdown / invariant unclosed emphasis and link keep text and parity", () => {
  const cases = [
    {
      body: "Text **fett\n\nNächster Absatz",
      phrases: ["Text **fett", "Nächster Absatz"],
    },
    {
      body: "Text [Link](https://example.test/x\n\nNächster Absatz",
      phrases: ["Link", "https://example.test/x", "Nächster Absatz"],
    },
    {
      body: "Text \\",
      phrases: ["Text", "\\"],
    },
  ];

  for (const { body, phrases } of cases) {
    const rendered = renderMarkdown(body);

    for (const phrase of phrases) {
      assert.ok(rendered.text.includes(phrase), `dropped ${phrase}`);
    }

    const paths = expectPreparedParity(body);
    assert.match(paths.html, /Text/u);
  }

  const unsafe =
    "Text [Link](javascript:alert(1)) und <script>alert(1)</script>";

  const rendered = renderMarkdown(unsafe);

  assert.match(rendered.text, /Text Link und/u);
  assert.doesNotMatch(rendered.html, /javascript:|<script/u);
  assert.doesNotMatch(
    expectPreparedParity(unsafe).html,
    /javascript:|<script/u
  );
});

test("broken markdown / counterexample unclosed fence absorbs following paragraph", () => {
  const body = "```js\nconst x = 1;\n\nNächster Absatz";
  const rendered = renderMarkdown(body);

  assert.equal(rendered.html.match(/<pre\b/gu)?.length, 1);
  assert.match(
    rendered.html,
    /<pre[^>]*>[\s\S]*const x = 1;[\s\S]*Nächster Absatz[\s\S]*<\/pre>/u
  );
  assert.doesNotMatch(rendered.html, /<\/pre>\s*<p>Nächster Absatz<\/p>/u);
  assert.match(rendered.text, /const x = 1;/u);
  assert.match(rendered.text, /Nächster Absatz/u);
  expectPreparedParity(body);
});
