import { expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import { parseEmailBody, rowObjection } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { hiddenText } from "./authored.ts";

const from = "ada.lind@quarry.example";

test.each([
  "Customer no. 4711 2233",
  "Order 4711-2233-99",
  "Guest-WLAN 4711 2233 9",
])("a reference number such as %s is no phone channel", (row) => {
  expect(rowObjection(row)).toBe("label");

  const source = `Please ship the replacement valve.\n\nKind regards\nAda Lind\n${row}\n${from}\n`;

  expect(hiddenText(source, { from })).toEqual([]);
});

test.each([
  "Tel. 0211 555 0147",
  "Mobile 0172 555 0000",
  "T 0211 555 0147",
  "+49 211 555 0147",
  "0211 555 0147",
  "Postfach 10 20 30",
  "Amtsgericht Northport HRB 12345",
])("%s stays a card row", (row) => {
  expect(rowObjection(row)).toBeUndefined();
});

test.each(["text", "markdown", "html"] as const)(
  "a footer that the layout found keeps its evidence in %s",
  (format) => {
    const rows = [
      "Please ship the replacement valve.",
      "Ada Lind",
      "www.quarry.example",
      "",
      "VAT ID: DE123456789",
      "Follow Us On Social Media For News And Offers Every Week",
      "This email is confidential and intended only for the addressee.",
    ];

    const value = {
      html: `<p>${rows.slice(0, 3).join("<br>")}</p><p>${rows.slice(4).join("<br>")}</p>`,
      markdown: rows.join("  \n"),
      text: rows.join("\n"),
    }[format];

    const quoted = renderMailBody(
      quoteMailBody(parseMailBody({ format, value }, { from }))
    );

    for (const row of rows.slice(4)) {
      expect(quoted).toContain(row);
    }
  }
);

// A caller that keeps a body whole once it holds a signature.
const withoutSignature = (_: string[], kinds: string[]) =>
  !kinds.includes("signature");

test("a caller's veto on the layout sections keeps the earlier sections", () => {
  const source = [
    "The delivery is still missing.",
    "",
    "Kind regards",
    "",
    "Ada Lind",
    "Quarry Tools",
    "Mill Lane 12",
    "40210 Northport",
    "+49 211 555 0147",
    "www.quarry.example",
    "",
    "On Monday, Tom wrote:",
    "> Is the delivery there?",
    "",
  ].join("\n");

  const types = (options: ParseOptions) =>
    parseEmailBody(source, options).children.map(({ type }) => type);

  expect(types({ from })).toEqual(["message", "signature", "quote"]);
  expect(types({ canSplit: withoutSignature, from })).toEqual([
    "message",
    "quote",
  ]);
  expect(parseEmailBody(source, { canSplit: withoutSignature, from })).toEqual(
    parseEmailBody(source, { canSplit: withoutSignature, from, layout: false })
  );
});
