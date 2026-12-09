import { expect, test } from "vitest";

import {
  createMailThreads,
  markTextSignature,
  parseEmailBody,
  quotedContentLines,
  startsWithHistory,
} from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { layoutHidesNothing } from "./authored.ts";

const kinds = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type }) => type);

const values = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

test("startsWithHistory accepts whitespace, indented attributions and separators", () => {
  expect(startsWithHistory("  \n\t")).toBe(true);
  expect(startsWithHistory("\n   On Monday, Iris wrote:\n> Ready?")).toBe(true);
  expect(startsWithHistory("\n-----Original Message-----\nFrom: Iris")).toBe(
    true
  );
  expect(startsWithHistory("\nThanks again.")).toBe(false);
});

test("markTextSignature inserts a delimiter only before a matching first line", () => {
  const text = "Danke.\n\nMira Linden\nmira@prism.example\n\n> Alte Frage?";

  expect(markTextSignature(text, "Mira Linden\nmira@prism.example")).toBe(
    "Danke.\n\n-- \nMira Linden\nmira@prism.example\n\n> Alte Frage?"
  );
  expect(markTextSignature(text, "Al")).toBe(text);
  expect(markTextSignature(text, "Someone Else")).toBe(text);
  expect(markTextSignature(`Danke.\n-- \n${text}`, "Mira Linden")).toBe(
    `Danke.\n-- \n${text}`
  );
});

test("quotedContentLines keeps quoted content without headers or separators", () => {
  const quote = [
    "On Monday, Iris wrote:",
    "> Is the **gauge** ready?",
    "-----Original Message-----",
    "From: Iris <iris@example.org>",
    "Subject: Gauge",
    "> ",
    "> Please confirm.",
  ].join("\n");

  expect(quotedContentLines(quote)).toEqual([
    "Is the gauge ready?",
    "Please confirm.",
  ]);
});

test("an Outlook header with a forward subject introduces a forward, not history", () => {
  const source = [
    "Zur Info.",
    "",
    "Von: Iris <iris@example.org>",
    "Gesendet: Montag, 2. März 2026 10:00",
    "Betreff: WG: Messung",
    "",
    "Die Messung ist fertig.",
  ].join("\n");

  expect(kinds(source)).toEqual(["message"]);
});

test("an Outlook header without authored text before it is a pasted message", () => {
  const source = [
    "Von: Iris <iris@example.org>",
    "Gesendet: Montag, 2. März 2026 10:00",
    "Betreff: Messung",
    "",
    "Die Messung ist fertig.",
  ].join("\n");

  expect(kinds(source)).toEqual(["message"]);
});

test("an attribution wrapped onto two lines introduces the quote below it", () => {
  const source = [
    "Passt.",
    "",
    "On Mon, Mar 2, 2026 at 10:00 AM Iris Nord <",
    "iris@example.org> wrote:",
    "",
    "> Is the gauge ready?",
  ].join("\n");

  expect(values(source)).toEqual([
    ["message", "Passt.\n\n"],
    [
      "quote",
      "On Mon, Mar 2, 2026 at 10:00 AM Iris Nord <\niris@example.org> wrote:\n\n> Is the gauge ready?",
    ],
  ]);
});

const earlier = [
  "Guten Morgen Ida,",
  "",
  "die Messwerte für das grüne Prisma liegen jetzt im geteilten Ordner bereit.",
  "",
  "Viele Grüße",
  "Tom",
].join("\n");

const header = [
  "Von: Tom <tom@agency.example>",
  "Gesendet: Montag, 2. März 2026 10:00",
  "An: Ida <ida@client.example>",
  "Betreff: Messwerte",
].join("\n");

const threadFor = (current: string, prior = earlier) =>
  createMailThreads([
    { author: "Tom", body: prior, from: "tom@agency.example", id: "tom" },
    { author: "Ida", body: current, from: "ida@client.example", id: "ida" },
  ]).get("ida");

test("an Outlook line wrapped differently still matches the earlier mail", () => {
  const wrapped = earlier.replace(
    "die Messwerte für das grüne Prisma liegen",
    "die Messwerte für das grüne Prisma\nliegen"
  );

  const current = `Danke!\n\n${header}\n\n${wrapped}`;

  expect(kinds(current, { thread: threadFor(current) })).toEqual([
    "message",
    "quote",
  ]);
});

test("a nested Outlook header inside the history is not an inline answer", () => {
  const older = [
    "Von: Ida <ida@client.example>",
    "Gesendet: Sonntag, 1. März 2026 09:00",
    "An: Tom <tom@agency.example>",
    "Betreff: Messwerte",
  ].join("\n");

  const current = `Danke!\n\n${header}\n\n${earlier}\n\n${older}\n\nWo liegen die Messwerte?`;
  const prior = `${earlier}\n\n> Wo liegen die Messwerte?`;

  expect(kinds(current, { thread: threadFor(current, prior) })).toEqual([
    "message",
    "quote",
  ]);
});

test("a format adapter can veto a boundary that would split its block", () => {
  const source = "Passt.\n\nOn Monday, Iris wrote:\n> Is the gauge ready?";

  expect(kinds(source, { canSplit: () => false })).toEqual(["message"]);
  expect(kinds(source, { canSplit: () => true })).toEqual(["message", "quote"]);
});

test("footer images named by the adapter stay part of the card", () => {
  // An image placeholder that only the adapter recognizes as an image.
  const logo = "[Bild: Logo]";
  const intro = "Die Messung ist fertig.\n\n";

  const card = [
    "Gruß",
    "Mira Linden",
    logo,
    "mira@prism.example",
    "Phone: +1 (202) 555-0147",
  ].join("\n");

  const source = `${intro}${card}`;
  const options: ParseOptions = { isFooterImage: (line) => line === logo };

  // Without the adapter the image row hides nothing; the layout pass may only show a possible card.
  expect(values(source, { layout: false })).toEqual([["message", source]]);
  expect(layoutHidesNothing(source)).toBe(true);
  expect(values(source, options)).toEqual([
    ["message", intro],
    ["signature", card],
  ]);
});
