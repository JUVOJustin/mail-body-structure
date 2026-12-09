import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { MailSection, ParseOptions } from "../src/index.ts";
import { shown } from "./authored.ts";

// The confidence of a signature section: no evidence is confirmed, `likely` is hidden but
// uncertain, and `layout` is a possible signature that agents still read.
const tier = ({ type, signatureEvidence }: MailSection) => {
  if (type !== "signature") {
    return "";
  }

  if (signatureEvidence === "layout") {
    return "possible";
  }

  return signatureEvidence ?? "confirmed";
};

const parts = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map((section) => [
    section.type,
    tier(section),
    section.value,
  ]);

/** What an agent would not get to read: quotes and hidden signatures. */
const hidden = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter((section) => !shown(section))
    .map(({ value }) => value)
    .join("");

const from = "ada.lind@quarry.example";
const sender = { from };

// With a From mailbox that the card repeats, the existing card rules find these cards first and
// mark them `sender`; the layout pass reads only what they leave as message.

const card = [
  "Ada Lind",
  "Quarry Tools",
  "Mill Lane 12",
  "40210 Northport",
  "+49 211 555 0147",
  from,
].join("\n");

const notice =
  "This message is confidential and intended only for the named recipient. If you have received it in error, notify the sender and delete it from your system without keeping a copy.";

test("a card under a message is a signature, and the known closing folds into it", () => {
  expect(
    parts(`The valve is fixed.\n\nKind regards\n\n${card}`, sender)
  ).toEqual([
    ["message", "", "The valve is fixed.\n\n"],
    ["signature", "sender", `Kind regards\n\n${card}`],
  ]);
});

test("a mail that is nothing but a card stays visible", () => {
  expect(parts(card, sender)).toEqual([["message", "", card]]);
});

test("a sign-off and a first name never rise above possible", () => {
  expect(hidden("The valve is fixed.\n\nKind regards\nAda", sender)).toBe("");
});

test("contact details typed above a thank-you are content; the card starts at the sender's name", () => {
  const typed =
    "Reach our planner here.\n\nplanning@quarry.example\n+49 211 555 0100\n\nMany thanks in advance\n\n";

  expect(parts(`${typed}${card}`, sender)).toEqual([
    ["message", "", typed],
    ["signature", "sender", card],
  ]);
});

test("a short remark above the card stays authored", () => {
  const authored =
    "Here is my number, call me anytime.\n\n+49 211 555 0147\n\nThanks!\n\n";

  expect(parts(`${authored}${card}`, sender)).toEqual([
    ["message", "", authored],
    ["signature", "sender", card],
  ]);
});

test("a list under a lead-in ends at the sign-off", () => {
  const authored = "The dates are:\n\n- 4 May\n- 11 May\n\n";

  expect(parts(`${authored}Kind regards\n\n${card}`, sender)).toEqual([
    ["message", "", authored],
    ["signature", "sender", `Kind regards\n\n${card}`],
  ]);
});

// A known miss, kept as a test so that a change shows up: nothing tells the end of the list
// from the start of the card, and the safe reading is that the author lists the card too.
test("without a sign-off, a card below a list under a lead-in stays visible", () => {
  const source = `The dates are:\n\n- 4 May\n- 11 May\n\n${card}`;

  expect(hidden(source, sender)).toBe("");
});

test.each([
  [
    "a colleague's card under a lead-in",
    "Please write to our new colleague:\n\nBen Ward\nQuarry Tools\n+49 211 555 0199\nben.ward@quarry.example",
  ],
  [
    "a sample signature under a lead-in",
    `Use this wording:\n\nKind regards\n\n${card}`,
  ],
  [
    "a sentence that mentions a phone",
    "Fine by me.\n\nSent from my iPhone while travelling, sorry for typos.",
  ],
])("%s is content", (_, source) => {
  expect(parts(source, sender)).toEqual([["message", "", source]]);
});

test.each([
  ["a question", "Can you call me back today?"],
  ["another message", "Dear Tom,\n\nI am out of the office until Monday."],
  [
    "more of the same message",
    "One more thing, the gasket is still on order and will arrive on Friday.",
  ],
])("%s below the card stays authored", (_, below) => {
  const source = `The valve is fixed.\n\n${card}\n\n${below}`;

  expect(hidden(source, sender)).toBe("");
  expect(parts(source, sender)).toEqual(
    parts(source, { ...sender, layout: false })
  );
});

test("a forwarded message below the card leaves the run to the author", () => {
  const forwarded = [
    "---------- Forwarded message ---------",
    "From: Tom Reed <tom@lathe.example>",
    "Date: 14.07.2026 08:13",
    "Subject: Valve",
    `To: Ada Lind <${from}>`,
    "",
    "The valve leaks again.",
  ].join("\n");

  const source = `Can you take this?\n\n${card}\n\n${forwarded}`;

  expect(hidden(source, sender)).toBe(
    hidden(source, { ...sender, layout: false })
  );
  expect(parts(source, sender).at(-1)?.[2]).toContain("The valve leaks again.");
});

test("a mobile client line is a signature", () => {
  expect(parts("Fine by me.\n\nSent from my iPhone")).toEqual([
    ["message", "", "Fine by me.\n\n"],
    ["signature", "confirmed", "Sent from my iPhone"],
  ]);
});

test("the standard delimiter is explicit", () => {
  expect(
    parts("The valve is fixed.\n-- \nAda\nCan you call me?", sender)
  ).toEqual([
    ["message", "", "The valve is fixed.\n"],
    ["signature", "confirmed", "-- \nAda\nCan you call me?"],
  ]);
});

test("a disclaimer under a card folds into the signature", () => {
  const body = (text: string) =>
    `${text}\n\nKind regards\n\n${card}\n\n${notice}`;

  expect(parts(body("The valve leaks."), sender)).toEqual([
    ["message", "", "The valve leaks.\n\n"],
    ["signature", "sender", `Kind regards\n\n${card}\n\n${notice}`],
  ]);

  const threads = createMailThreads([
    { author: "Ada Lind", body: body("The valve leaks."), from, id: "1" },
    {
      author: "Tom Reed",
      body: "We will send a fitter tomorrow.\n\nTom",
      from: "tom@lathe.example",
      id: "2",
    },
    { author: "Ada Lind", body: body("Tomorrow works."), from, id: "3" },
  ]);

  // The thread supplies the From mailbox.
  expect(parts(body("Tomorrow works."), { thread: threads.get("3") })).toEqual([
    ["message", "", "Tomorrow works.\n\n"],
    ["signature", "sender", `Kind regards\n\n${card}\n\n${notice}`],
  ]);
});

test("a referral sentence introduces a card like a colon does", () => {
  const source = `Their contact details are below.\n\n${card}`;

  expect(parts(source, sender)).toEqual([["message", "", source]]);
});

const conversation = () => {
  const first = `The valve in hall three leaks again.\n\nKind regards\n\n${card}\n\n${notice}`;
  const answer = "We will send a fitter tomorrow morning.\n\nTom";

  const colleague = `I will be on site as well.\n\nBen Ward\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0199\nben.ward@quarry.example\n\n${notice}`;

  const supplier = "Nora Holt\nHolt Seals\n+49 30 555 0111\nnora@holt.example";

  const bodies = {
    again: `As said, these are the supplier's details.\n\n${supplier}`,
    answer,
    colleague,
    first,
    supplier: `These are the supplier's details.\n\n${supplier}`,
  };

  const threads = createMailThreads([
    { author: "Ada Lind", body: bodies.first, from, id: "first" },
    {
      author: "Tom Reed",
      body: bodies.answer,
      from: "tom@lathe.example",
      id: "answer",
    },
    {
      author: "Ben Ward",
      body: bodies.colleague,
      from: "ben.ward@quarry.example",
      id: "colleague",
    },
    { author: "Ada Lind", body: bodies.supplier, from, id: "supplier" },
    { author: "Ada Lind", body: bodies.again, from, id: "again" },
  ]);

  return { bodies, supplier, threads };
};

test("a colleague's first mail shares the organization's footer", () => {
  const { bodies, threads } = conversation();

  const sections = parts(bodies.colleague, {
    thread: threads.get("colleague"),
  });

  expect(sections.map(([type, confidence]) => [type, confidence])).toEqual([
    ["message", ""],
    ["signature", "sender"],
  ]);
  expect(sections[0][2]).toBe("I will be on site as well.\n\n");
});

test("a third party's card stays readable however often the sender repeats it", () => {
  const { bodies, supplier, threads } = conversation();
  const thread = threads.get("again");

  expect(hidden(bodies.again, { thread })).toBe("");
  expect(
    hidden(`As said, these are the supplier's details:\n\n${supplier}`, {
      thread,
    })
  ).toBe("");
});

test("lines inside a protected block are content", () => {
  const source = `Paste this into the footer field.\n\n\`\`\`text\n${card}\n\`\`\``;

  expect(parts(source, { ...sender, protectedLines: [[2, 10]] })).toEqual([
    ["message", "", source],
  ]);
});
