import { describe, expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { ParseOptions, ThreadMessage } from "../src/index.ts";
import { hiddenText } from "./authored.ts";
import { flat, quotedMails } from "./tree.ts";

// All names, companies and addresses below are invented.
const from = "ada.lind@quarry.example";
const ada = "Ada Lind <ada.lind@quarry.example>";

const signed =
  "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

// Rows below a card that no rule takes on their own.
const hours = "\nOffice hours:\n**Monday - Friday 10:00 – 14:00**\n";

const supplier =
  "Pip Ward\nHarbor Valves Ltd\nDock Road 4\n20457 Seaport\n+49 40 555 0199\npip.ward@harbor.example\n";

const marked = (text: string) =>
  text
    .split("\n")
    .map((row) => (row ? `> ${row}` : ">"))
    .join("\n");

// A reply that ends with `tail` and quotes an earlier mail of `who` that ends with it too.
const reply = (who: string, tail: string, earlier = tail) =>
  `Thanks, that works.\n\n${tail}\nOn Mon, 3 Mar 2025 at 09:12, ${who} wrote:\n${marked(
    `The pump is ready.\n\n${earlier}`
  )}\n`;

const outlook = (who: string, tail: string) =>
  `Thanks, that works.\n\n${tail}\n**From:** ${who}\n**Sent:** Monday, 3 March 2025 09:12\n**To:** Pip Ward <pip.ward@harbor.example>\n**Subject:** Pump\n\nThe pump is ready.\n\n${tail}`;

const sections = (body: string, options?: ParseOptions) =>
  parseEmailBody(body, options).children.map(
    ({ type, signatureEvidence, value }) => [
      type,
      signatureEvidence,
      value.trim(),
    ]
  );

const off: ParseOptions = { from, history: { nested: false } };

describe("a block that the message and a mail that it quotes from its sender end with", () => {
  test.each([
    ["an attribution", reply(ada, signed + hours)],
    ["a header block", outlook(ada, signed + hours)],
  ])("recurs below %s, without a thread", (_name, body) => {
    expect(sections(body, { from }).slice(0, 3)).toEqual([
      ["message", undefined, "Thanks, that works."],
      ["signature", "sender", signed.trim()],
      ["signature", "recurring", hours.trim()],
    ]);

    expect(sections(body, off).slice(0, 3)).toEqual([
      ["message", undefined, "Thanks, that works."],
      ["signature", "sender", signed.trim()],
      ["message", undefined, hours.trim()],
    ]);
  });

  test("hides nothing: a quoted mail was never shown to the reader", () => {
    for (const body of [reply(ada, signed + hours), outlook(ada, signed)]) {
      expect(hiddenText(body, { from })).toEqual(hiddenText(body, off));
    }
  });

  test("needs the sender's mailbox in the quoted header", () => {
    for (const who of [
      // A colleague on the same domain.
      "Bo Reed <bo.reed@quarry.example>",
      // A name can belong to somebody else.
      "Ada Lind",
      "Ada Lind <ada.lind@harbor.example>",
    ]) {
      const body = reply(who, signed + hours);

      expect(sections(body, { from }), who).toEqual(sections(body, off));
    }
  });

  test("needs to know who sends the message", () => {
    const body = reply(ada, signed + hours);

    expect(flat(parseEmailBody(body).children)).toEqual(
      parseEmailBody(body, { history: { nested: false } }).children
    );
  });

  test("leaves a supplier's card and typed rows that repeat as message", () => {
    for (const tail of [
      supplier,
      "Thanks in advance!\nSee you on Friday!\n",
      "Approved.\n",
    ]) {
      const body = reply(ada, tail);

      expect(sections(body, { from }), tail).toEqual(sections(body, off));
      expect(sections(body, { from })[0][0]).toBe("message");
    }
  });

  test("counts a mail that the quoted mail quotes in turn", () => {
    const body = `Thanks, that works.\n\n${signed}${hours}\nOn Tue, 4 Mar 2025 at 10:40, Pip Ward <pip.ward@harbor.example> wrote:\n> Which pump?\n>\n> On Mon, 3 Mar 2025 at 09:12, ${ada} wrote:\n${marked(
      marked(`The pump is ready.\n\n${signed}${hours}`)
    )}\n`;

    expect(sections(body, { from })[2]).toEqual([
      "signature",
      "recurring",
      hours.trim(),
    ]);

    // Below the level that is split, nobody reads the mail.
    expect(
      sections(body, { from, history: { maxDepth: 1 } }).slice(0, 3)
    ).toEqual(sections(body, off).slice(0, 3));
  });
});

type Mail = Partial<ThreadMessage> & { body: string };

const threadsOf = (mails: readonly Mail[]) =>
  createMailThreads(
    mails.map((mail, i) => ({ author: "Ada Lind", id: `m${i}`, ...mail }))
  );

// The messages that the quoted mails of one message of a conversation are linked to.
const linked = (conversation: readonly Mail[], at: number) =>
  quotedMails(
    parseEmailBody(conversation[at].body, {
      thread: threadsOf(conversation).get(`m${at}`),
    }).children
  ).map(({ messageId }) => messageId);

describe("quoted mails next to a thread", () => {
  const pip = "pip.ward@harbor.example";

  // Pip answers inside Ada's mail, which the conversation holds.
  const first = `Hello Pip,\n\ncan you send the valve by Friday?\nDo you need the drawing again?\n\n${signed}`;

  const inline = `Hello Ada,\n\nanswers below.\n\n**From:** ${ada}\n**Sent:** Monday, 3 March 2025 09:12\n**To:** Pip Ward <pip.ward@harbor.example>\n**Subject:** Valve\n\nHello Pip,\n\ncan you send the valve by Friday?\nYes, it leaves on Thursday.\nDo you need the drawing again?\nNo, we still have it.\n\n${signed}`;

  const mails: Mail[] = [
    { body: first, from },
    { author: "Pip Ward", body: inline, from: pip },
  ];

  test("leave inline answers and their sections as they are", () => {
    const thread = threadsOf(mails).get("m1");
    const on = parseEmailBody(inline, { from: pip, thread });

    const flatOnly = parseEmailBody(inline, {
      from: pip,
      history: { nested: false },
      thread,
    });

    expect(flat(on.children)).toEqual(flatOnly.children);

    expect(
      on.children
        .filter(({ type }) => type === "message")
        .map(({ value }) => value.trim())
    ).toEqual([
      "Hello Ada,\n\nanswers below.",
      "Yes, it leaves on Thursday.",
      "No, we still have it.",
    ]);
  });

  test("link a quoted mail to the message that it copies", () => {
    const thread = threadsOf(mails).get("m1");
    const on = parseEmailBody(inline, { from: pip, thread });

    expect(quotedMails(on.children).map(({ messageId }) => messageId)).toEqual([
      "m0",
      "m0",
      "m0",
    ]);
  });

  test("link nothing without a thread, to a later message or to another sender's mail", () => {
    const body = reply(ada, signed);

    const original = `The pump is ready.\n\n${signed}`;

    expect(quotedMails(parseEmailBody(body).children)[0].messageId).toBe(
      undefined
    );

    expect(
      linked(
        [
          { body: original, from },
          { body, from },
        ],
        1
      )
    ).toEqual(["m0"]);

    // The copy stands before its original, or the original came from another mailbox.
    expect(
      linked(
        [
          { body, from },
          { body: original, from },
        ],
        0
      )
    ).toEqual([undefined]);

    expect(
      linked([{ body: original, from: "bo.reed@quarry.example" }, { body }], 1)
    ).toEqual([undefined]);

    // A message that only quotes the mail is not its original.
    expect(
      linked(
        [
          { body: `Noted.\n\nSee below.\n\n${body}`, from },
          { body, from },
        ],
        1
      )
    ).toEqual([undefined]);
  });
});
