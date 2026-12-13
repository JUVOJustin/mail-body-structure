import assert from "node:assert/strict";

import { test } from "vitest";

import {
  createMailThreads,
  parseEmailBody,
  singleSignatureSeparator,
} from "../src/index.ts";
import { layoutHidesNothing } from "./authored.ts";
import { flat } from "./tree.ts";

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
  // The sections, without the mail that the history quotes.
  assert.deepEqual(flat(children), [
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

test.each([
  {
    author: "Léa Dufour",
    first: "Les coordonnées du fournisseur :",
    label: "a supplier's French contact card",
    next: "Je renvoie les coordonnées du fournisseur :",
    tail: "Maison Nacre\nCamille Moreau\ncamille@example.test\n+33 1 23 45 67 89",
  },
  {
    author: "ليلى سالم",
    first: "هذا نص رسالة المورد:",
    label: "a third party's signed Arabic quotation",
    next: "هذا هو النص الذي طلبته:",
    tail: "مع خالص التحية\nسليم ناصر\nدار الفنون",
  },
  {
    author: "青木 海",
    first: "試作品を確認しました。",
    history: {
      answer: "赤い見本です。",
      quote: "On Monday, Robin wrote:\n> Which samples are ready?",
    },
    label: "Japanese packing instructions before an attributed quote",
    next: "次の注文も同じ手順です。",
    tail: "寸法を確認してください\n新品の箱を用意してください\n写真を送ってください",
  },
  {
    author: "Léa Dufour",
    first: "La palette est prête.",
    label: "a French request after the sender's own closing",
    next: "La seconde palette est prête.",
    tail: "Cordialement,\nLéa Dufour\n\nVeuillez confirmer le lieu de livraison.",
  },
  {
    author: "Léa Dufour",
    first: "Voici le texte à relire.",
    label: "a repeated extract found only inside another message",
    next: "La maquette reprend les mots exacts.",
    signOff: true,
    subsequentText: "Merci de corriger le nom de famille.",
    tail: "Cordialement,\nLéa Dufour\nAtelier Boréal",
  },
  {
    author: "青木 海",
    first: "一つ目の予定です。",
    label: "a Japanese instruction following a genuine closing",
    next: "二つ目の予定です。",
    tail: "敬具\n青木 海\n確認してください",
  },
])(
  "thread recurrence preserves $label",
  ({ author, first, next, tail, history, signOff, subsequentText }) => {
    const original = [first, tail, subsequentText].filter(Boolean).join("\n\n");
    const authored = `${next}\n\n${tail}`;

    const body = history
      ? `${authored}\n${history.quote}\n${history.answer}`
      : authored;

    const thread = createMailThreads([
      { author, body: original, id: "first" },
      { author, body, id: "reply" },
    ]).get("reply");

    const expected = history
      ? [
          ["message", `${authored}\n`],
          ["quote", `${history.quote}\n`],
          ["message", history.answer],
        ]
      : [["message", authored]];

    // The layout pass may label a final sign-off with the sender's name as a possible
    // signature, which stays shown.
    assert.deepEqual(
      parseEmailBody(body, { layout: !signOff, thread }).children.map(
        ({ type, value }) => [type, value]
      ),
      expected
    );
    assert.ok(layoutHidesNothing(body, { thread }));
  }
);

// The closing and the name are the signature. The row below them can be a short answer, so
// it stays in view as a possible signature.
test("same-sender repeated closings identify a short contact-free signature in either message", () => {
  const author = "Noé";
  const footer = "Cordialement,\nNoé Laurent\nAtelier Boréal";

  const messages = ["La commande est prête.", "Le colis est parti."].map(
    (intro, id) => ({
      author,
      body: `${intro}\n\n${footer}`,
      id: String(id),
    })
  );

  const threads = createMailThreads(messages);

  for (const { body, id } of messages) {
    const { children } = parseEmailBody(body, { thread: threads.get(id) });
    assert.deepEqual(
      children.map(({ type, signatureEvidence }) => [type, signatureEvidence]),
      [
        ["message", undefined],
        ["signature", undefined],
        ["signature", "layout"],
      ]
    );
    assert.equal(children[1].value, "Cordialement,\nNoé Laurent\n");
    assert.equal(children[2].value, "Atelier Boréal");
    assert.equal(children.map(({ value }) => value).join(""), body);
  }
});

test("a quoted copy at the end of another message cannot establish ownership", () => {
  const author = "Léa Dufour";
  const footer = "Cordialement,\nLéa Dufour\nAtelier Boréal";
  const body = `Voici la version à relire.\n\n${footer}`;

  const peer = `Version précédente :\n${footer
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n")}`;

  const thread = createMailThreads([
    { author, body: peer, id: "first" },
    { author, body, id: "reply" },
  ]).get("reply");

  // The layout pass may label the sign-off as a possible signature, which stays shown.
  assert.deepEqual(
    parseEmailBody(body, { layout: false, thread }).children.map(
      ({ type, value }) => [type, value]
    ),
    [["message", body]]
  );
  assert.ok(layoutHidesNothing(body, { thread }));
});

test("a previously delimited signature confirms an uncased department label", () => {
  const author = "青木 海";
  const footer = "敬具\n青木 海\n企画部";
  const body = `二つ目の予定です。\n\n${footer}`;

  const thread = createMailThreads([
    { author, body: `一つ目の予定です。\n\n-- \n${footer}`, id: "first" },
    { author, body, id: "reply" },
  ]).get("reply");

  const signature = parseEmailBody(body, { thread }).children.at(-1);
  assert.equal(signature.type, "signature");
  assert.equal(signature.value, footer);
});
