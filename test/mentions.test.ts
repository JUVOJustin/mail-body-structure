import { expect, test } from "vitest";

import { htmlMailBody, htmlMailText, parseHtmlEmailBody } from "../src/html.ts";
import { parseEmailBody } from "../src/index.ts";
import { mentionFromLink, mentionsInText } from "../src/mentions.ts";

test("Outlook-style links retain separate identities for shortened, repeated display names", () => {
  const html =
    '<p>🌊 @Sam, <a href="mailto:sam.one@example.test"><b>@Sa</b>m</a> and <a href="MAILTO:sam%2Btwo@example.test">@Sam</a>.</p>';

  const result = parseHtmlEmailBody(html);
  expect(result.text).toBe("🌊 @Sam, @Sam and @Sam.");
  expect(result.mentions).toEqual([
    {
      end: 13,
      label: "@Sam",
      start: 9,
      target: { address: "sam.one@example.test", kind: "mailbox" },
    },
    {
      end: 22,
      label: "@Sam",
      start: 18,
      target: { address: "sam+two@example.test", kind: "mailbox" },
    },
  ]);
  expect(result.document.mentions).toEqual(result.mentions);
});

test("Gmail-style plus and at labels need a mailbox link, including an adjacent activator", () => {
  const html =
    '<p><a class="gmail_plusreply" href="mailto:emi@example.test">+Émi</a>, @<a href="mailto:jo@example.test">Jo</a> and +<a href="mailto:ru@example.test">Ru</a>; copy x@<a href="mailto:other@example.test">Other</a>. +Nia @Eli</p>';

  const { text, mentions } = htmlMailBody(html);
  expect(
    mentions.map(({ target, label, start, end }) => [
      label,
      "address" in target ? target.address : target.userId,
      text.slice(start, end),
    ])
  ).toEqual([
    ["+Émi", "emi@example.test", "+Émi"],
    ["@Jo", "jo@example.test", "@Jo"],
    ["+Ru", "ru@example.test", "+Ru"],
  ]);
});

test("Zammad's editor links use an instance-scoped ID and a name or email as the visible text", () => {
  const html =
    '<p><a data-mention-user-id="61" href="https://desk.example.test/#user/profile/61">River Moss</a> or <a data-mention-user-id="62" href="/#user/profile/62">ash@example.test</a>.</p>';

  const { mentions } = htmlMailBody(html);
  expect(mentions.map(({ label, target }) => [label, target])).toEqual([
    [
      "River Moss",
      {
        kind: "zammad-user",
        origin: "https://desk.example.test",
        userId: "61",
      },
    ],
    ["ash@example.test", { kind: "zammad-user", origin: null, userId: "62" }],
  ]);
});

test("foreign user origin and stripped mention attributes stay distinguishable", () => {
  expect(
    mentionFromLink("@River", "https://foreign.example.test/#user/profile/61")
  ).toEqual({
    kind: "zammad-user",
    origin: "https://foreign.example.test",
    userId: "61",
  });
  expect(mentionFromLink("River", "", { zammadUserId: "61" })).toEqual({
    kind: "zammad-user",
    origin: null,
    userId: "61",
  });
  expect(
    mentionFromLink("River", "https://desk.example.test/#user/profile/61")
  ).toBeUndefined();
});

test("normalization preserves offsets through duplicate signature delimiters, collapsed blank lines and nested quotes", () => {
  const link = '<a href="mailto:river@example.test"> @River </a>';
  const html = `<div>🌱 &amp; ${link}  </div><br><br><br><div>On Friday, Fern wrote:</div><blockquote>${link}<br><br><blockquote>${link}</blockquote></blockquote><div>-- </div><div class="gmail_signature">-- <br>${link}</div>`;
  const { text, document, mentions } = parseHtmlEmailBody(html);
  expect(text).toBe(htmlMailText(html));
  expect(mentions).toHaveLength(4);
  expect(
    mentions.map(
      ({ start, end }) =>
        document.children.find(
          (section) => section.start <= start && section.end >= end
        )?.type
    )
  ).toEqual(["message", "quote", "quote", "signature"]);
  expect(mentions.map(({ start }) => start)).toEqual(
    Array.from(text.matchAll(/@River/gu), (m) => m.index)
  );

  for (const { start, end, label } of mentions) {
    expect(text.slice(start, end)).toBe(label);
  }
});

test("a plain Graph preview carries explicit identity and keeps uploaded source intact", () => {
  const text =
    "🌊 @Jo Doe<mailto:jo@example.test> says @Doe and a@example.test.\r\n@Ru<mailto:ru@example.test>";

  const document = parseEmailBody(text, { protectedLines: [[1, 2]] });
  expect(document.mentions).toEqual([
    {
      end: 10,
      label: "@Jo Doe",
      start: 3,
      target: { address: "jo@example.test", kind: "mailbox" },
    },
  ]);
  expect(mentionsInText(text)).toHaveLength(2);
  expect(document.children.map((section) => section.value).join("")).toBe(text);
  expect(parseEmailBody("Cc: jo@example.test; @@Fern; @Jo")).not.toHaveProperty(
    "mentions"
  );
});

test("ordinary contact links, example code, aliases without targets and malformed links retain their text", () => {
  const html =
    '<p>@@Fern @firstName <a href="mailto:fern@example.test">Fern</a> <a href="mailto:fern@example.test">fern@example.test</a> <code><a href="mailto:fern@example.test">@Fern</a></code> <pre><a href="mailto:fern@example.test">@Fern</a></pre></p>';

  expect(htmlMailBody(html).mentions).toEqual([]);

  for (const href of [
    "data:text/plain,example",
    "mailto:one@example.test,two@example.test",
    "mailto:one@example.test?bcc=other@example.test",
    "mailto:one%0A@example.test",
    "mailto:%C3%@example.test",
    "mailto:bad..local@example.test",
    "mailto:x@-broken.test",
    "https://user@desk.example.test/#user/profile/1",
  ]) {
    expect(mentionFromLink("@Fern", href)).toBeUndefined();
  }

  expect(
    mentionFromLink("@other@example.test", "mailto:fern@example.test")
  ).toBeUndefined();
  expect(
    mentionFromLink("Fern", "/#user/profile/7", { zammadUserId: "8" })
  ).toBeUndefined();
  expect(
    mentionFromLink("Fern", "/#user/profile/7", { zammadUserId: "0" })
  ).toBeUndefined();
});

test("hidden anchors and literal descendants cannot create identities from HTML examples", () => {
  const link = '<a href="mailto:robin@example.test">@Robin</a>';
  const body = `<p><span hidden>${link}</span><a href="mailto:robin@example.test" aria-hidden="true">@Robin</a><a href="mailto:robin@example.test"><code>@Robin</code></a><a href="mailto:robin@example.test">@Ro<span hidden>bin</span></a><span aria-hidden="true">@</span><a href="mailto:robin@example.test">Robin</a> ${link}</p>`;
  const { text, mentions } = htmlMailBody(body);
  expect(text).toBe(htmlMailText(body));
  expect(mentions.map(({ start, end }) => [start, end])).toEqual([
    [text.lastIndexOf("@Robin"), text.length],
  ]);
});

test("quote prefixes and CRLF keep an explicit mention on the original UTF-16 line", () => {
  const source =
    "🌊 Ready?\r\nOn Monday, Fern wrote:\r\n> @Jo<mailto:jo@example.test> answered.";

  const document = parseEmailBody(source);
  const [mention] = document.mentions ?? [];
  const quote = document.children.find((section) => section.type === "quote");

  expect(mention?.start).toBe(source.indexOf("@Jo"));
  expect(source.slice(mention?.start, mention?.end)).toBe("@Jo");
  expect(mention?.start).toBeGreaterThanOrEqual(quote?.start ?? Number.NaN);
  expect(mention?.end).toBeLessThanOrEqual(quote?.end ?? Number.NaN);
});
