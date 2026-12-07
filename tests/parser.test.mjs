import assert from "node:assert/strict";

import { test } from "vitest";

import {
  createMailThreads,
  parseEmailBody,
  singleSignatureSeparator,
} from "../src/index.ts";

test("a document retains the precise source span of every reply, quotation and signature", () => {
  const lines = [
    "The moon dial is ready 🌘.",
    "On Tuesday, Finch wrote:",
    "> Which needle turns?",
    "The copper one.",
    "-- ",
    "Night observatory",
  ];

  for (const newline of ["\r\n", "\n"]) {
    const source = lines.join(newline) + newline;
    const document = parseEmailBody(source);
    assert.equal(document.type, "document");
    assert.deepEqual(
      document.children.map(({ type, value }) => [type, value]),
      [
        ["message", lines[0] + newline],
        ["quote", [lines[1], lines[2], ""].join(newline)],
        ["message", lines[3] + newline],
        ["signature", [lines[4], lines[5], ""].join(newline)],
      ]
    );
    let next = 0;

    for (const node of document.children) {
      assert.equal(node.start, next);
      assert.equal(node.value, source.slice(node.start, node.end));
      next = node.end;
    }

    assert.equal(next, source.length);
  }
});

test("an empty body has an addressable authored section", () => {
  assert.deepEqual(parseEmailBody(""), {
    children: [{ end: 0, start: 0, type: "message", value: "" }],
    type: "document",
  });
});

test("a passage quoted by its author and an unsigned valediction stay readable", () => {
  const source = [
    "Inscription on the first ring:",
    "> Beware the singing sands.",
    "Best regards,",
    "The second ring is still being polished.",
  ].join("\n");

  assert.deepEqual(parseEmailBody(source).children, [
    { end: source.length, start: 0, type: "message", value: source },
  ]);
});

test("thread comparison recovers a response interleaved with an earlier mail", () => {
  const first = [
    "Has the purple lantern been lit?",
    "Was the silver lantern moved to the west arch?",
    "The wick should remain dry.",
  ];

  const intro = "Here are my field notes.";
  const answer = "The silver lantern is still by the east arch.";

  const reply = [
    intro,
    "From: Lark <lark@example.org>",
    "Sent: Thursday",
    "Subject: Lantern survey",
    "",
    first[0],
    first[1],
    answer,
    first[2],
  ].join("\n");

  const threads = createMailThreads([
    { author: "Lark", body: first.join("\n"), id: "lanterns" },
    { author: "Finch", body: reply, id: "inspection" },
  ]);

  const thread = threads.get("inspection");
  assert.ok(thread);
  const document = parseEmailBody(reply, { thread });
  assert.deepEqual(
    document.children
      .values()
      .filter(({ type }) => type === "message")
      .map(({ value }) => value.trim())
      .toArray(),
    [intro, answer]
  );
  assert.equal(document.children.map(({ value }) => value).join(""), reply);
});

test("a format adapter can preserve literal notation inside an authored passage", () => {
  const excerpt = "The knot diagram reads:\n-- \nwrap twice\nthen pull.";
  const source = `${excerpt}\nOn Friday, Iris wrote:\n> Which knot held?`;
  const document = parseEmailBody(source, { protectedLines: [[1, 3]] });
  assert.deepEqual(
    document.children.map(({ type, value }) => [type, value]),
    [
      ["message", `${excerpt}\n`],
      ["quote", "On Friday, Iris wrote:\n> Which knot held?"],
    ]
  );
});

test("only adjacent unindented signature separators collapse", () => {
  for (const newline of ["\n", "\r\n", "\r"]) {
    const prefix = ["Hello.", "-- ", "  ", ""].join(newline);
    const indented = `${prefix} --${newline}Indented example`;
    assert.equal(singleSignatureSeparator(indented), indented);
    const signature = ["-- ", "Workshop"].join(newline);
    assert.equal(
      singleSignatureSeparator(prefix + signature),
      `Hello.${newline}${signature}`
    );
  }
});

test("formatted Outlook headers retain the separator and original UTF-16 spans", () => {
  const authored = "Crème brûlée 🌗\r\n";

  const history =
    "---\r\n\r\n**Fr\\om**: Iris\r\n[Sent](https://example.org): Monday\r\nPhotograph attached.";

  const { children } = parseEmailBody(authored + history);
  assert.deepEqual(children, [
    { end: authored.length, start: 0, type: "message", value: authored },
    {
      end: authored.length + history.length,
      start: authored.length,
      type: "quote",
      value: history,
    },
  ]);
});

test("quoted signatures stay in history while the footer adapter sees authored replies", () => {
  const body = [
    "Answer one.",
    "On Friday, Iris wrote:",
    "> -- ",
    "> Sent from my iPhone",
    "Here is the second answer.",
    "> Another question",
    "Final answer.",
  ].join("\n");

  const scanned = [];

  const { children } = parseEmailBody(body, {
    isFooterImage(line) {
      scanned.push(line);

      return false;
    },
  });

  assert.deepEqual(scanned, [
    "Answer one.",
    "Here is the second answer.",
    "Final answer.",
  ]);
  assert.deepEqual(
    children.map(({ type }) => type),
    ["message", "quote", "message", "quote", "message"]
  );
});

test("protected Outlook headers and quoted lines stay authored", () => {
  const body = [
    "Literal transcription",
    "From: Finch",
    "Date: Sunday",
    "On Friday, Iris wrote:",
    "> -- ",
    "End of transcription.",
  ].join("\r");

  assert.deepEqual(
    parseEmailBody(body, { protectedLines: [[1, 5]] }).children,
    [{ end: body.length, start: 0, type: "message", value: body }]
  );
});
