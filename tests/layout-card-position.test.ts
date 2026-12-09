import { describe, expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";

const from = "ada.lind@quarry.example";

const top = "Kind regards\n\nAda Lind\nQuarry Tools\n";
const address = "Mill Lane 12\n40210 Northport\n";
const contact = "+49 211 555 0147\nwww.quarry.example\n";
const card = `${top}${address}${contact}`;

const formats = (body: string) =>
  [
    ["text", body],
    ["markdown", body.replaceAll(/(?<=\S)\n(?=\S)/gu, "  \n")],
    [
      "html",
      body
        .trim()
        .split(/\n{2,}/u)
        .map((paragraph) => `<p>${paragraph.replaceAll("\n", "<br>")}</p>`)
        .join(""),
    ],
  ] as const;

const rows = (text: string) =>
  new Set(
    text
      .split("\n")
      .map((row) => row.replace(/^>\s?/u, "").trim())
      .filter((row) => row && row !== "--")
  );

// The rows of the body that agents no longer see once hidden signatures leave the quote.
const hiddenRows = (format: "html" | "markdown" | "text", value: string) => {
  const body = parseMailBody({ format, value }, { from });
  const shown = rows(renderMailBody(quoteMailBody(body), { format: "text" }));

  return [...rows(renderMailBody(body, { format: "text" }))].filter(
    (row) => !shown.has(row)
  );
};

// Each case: the body and the rows the author typed into or below the card.
const authored: [string, string, string[]][] = [
  [
    "a note under the company",
    `The valve is fixed.\n\n${top}Away until Monday\n${address}${contact}`,
    ["Away until Monday"],
  ],
  [
    "an instruction under the company",
    `The valve arrives tomorrow.\n\n${top}Use the side door\n${address}${contact}`,
    ["Use the side door"],
  ],
  [
    "a deadline below the card",
    `Please send the offer.\n\n${card}Needed by Friday\n`,
    ["Needed by Friday"],
  ],
  [
    "a link into the sender's site",
    `Can you check why the checkout fails?\n\n${card}https://quarry.example/checkout\n`,
    ["https://quarry.example/checkout"],
  ],
  [
    "another site",
    `Our relaunch is live now.\n\n${card}www.quarry-relaunch.example\n`,
    ["www.quarry-relaunch.example"],
  ],
  [
    "a document link",
    `Please review the draft.\n\n${card}[Draft](https://docs.quarry.example/d)\n`,
    ["Draft"],
  ],
  [
    "a new phone number",
    `I have a new phone.\n\n${card}+49 170 555 0199\n`,
    ["+49 170 555 0199"],
  ],
  [
    "a list of names",
    `Please add these users to the portal.\n\n${card}\nTom Reed\nMia Stone\nBen Wolf\n`,
    ["Tom Reed", "Mia Stone", "Ben Wolf"],
  ],
  [
    "names with roles",
    `Please add these users to the portal.\n\n${card}\nTom Reed – Buyer\nMia Stone – Accounting\n`,
    ["Tom Reed – Buyer", "Mia Stone – Accounting"],
  ],
  [
    "an invoice address",
    `Please invoice our head office.\n\n${card}\nQuarry Holding\nHarbour Street 1\n40213 Northport\n`,
    ["Quarry Holding", "Harbour Street 1", "40213 Northport"],
  ],
  [
    "a delivery address",
    `Please send the replacement to our warehouse.\n\n${card}\nWarehouse 3\nDock Road 7\n40210 Northport\n`,
    ["Warehouse 3", "Dock Road 7"],
  ],
];

describe("rows that the author typed into or below a card are never hidden", () => {
  for (const [name, body, typed] of authored) {
    test.each(formats(body))(`${name} (%s)`, (format, value) => {
      const hidden = hiddenRows(format, value);

      for (const row of typed) {
        expect(
          hidden.some((line) => line.includes(row)),
          `${row} in ${JSON.stringify(hidden)}`
        ).toBe(false);
      }
    });
  }

  test("a row below the card ends the card, which stays hidden", () => {
    expect(
      hiddenRows("text", `Please send the offer.\n\n${card}Needed by Friday\n`)
    ).toEqual([...rows(card)]);
  });
});

// The rows of `expected` that a hidden row starts with, as rendered links add their target.
const hides = (hidden: readonly string[], expected: readonly string[]) =>
  expected.filter((row) => hidden.some((line) => line.startsWith(row)));

const full = [
  "Kind regards",
  "",
  "Ada Lind",
  "Head of Sales",
  "Procurement",
  "Quarry Tools GmbH",
  "Mill Lane 12",
  "40210 Northport",
  "Tel. +49 211 555 0147",
  "Mobile +49 170 555 0199",
  "www.quarry.example",
  "",
  "Quarry Tools GmbH",
  "Managing director: Ada Lind",
  "Register court: Northport HRB 12345",
  "VAT ID: DE123456789",
].join("\n");

describe("a full card still gets hidden", () => {
  test.each(formats(`The valve is fixed.\n\n${full}\n`))(
    "with a role, a department and a legal footer (%s)",
    (format, value) => {
      const expected = [
        "Ada Lind",
        "Head of Sales",
        "Procurement",
        "Mobile +49 170 555 0199",
        "Register court: Northport HRB 12345",
      ];

      expect(hides(hiddenRows(format, value), expected)).toEqual(expected);
    }
  );

  test.each(
    formats(
      "The valve is fixed.\n\nBest\nAda Lind\nQuarry Tools\nT +49 211 555 0147\nada.lind@quarry.example\nQuarry Tools\nMill Lane 12\n40210 Northport\nwww.quarry.example\n"
    )
  )("with its address below the contact rows (%s)", (format, value) => {
    const expected = ["Ada Lind", "Mill Lane 12", "www.quarry.example"];

    expect(hides(hiddenRows(format, value), expected)).toEqual(expected);
  });
});

describe("a promotion row below the card's contact rows", () => {
  const promotion =
    "NEU: Unsere Neuigkeiten jetzt auch per [WhatsApp News](https://news.example/wa)";

  test("ends the card, which stays hidden", () => {
    const hidden = hiddenRows(
      "text",
      `The valve is fixed.\n\n${card}${promotion}\n`
    );

    expect(hidden).toEqual(
      expect.arrayContaining(["Ada Lind", "www.quarry.example"])
    );
    expect(hidden.some((row) => row.includes("WhatsApp"))).toBe(false);
  });

  test("with an order number keeps the card visible", () => {
    expect(
      hiddenRows(
        "text",
        `The valve is fixed.\n\n${card}Bestellnummer: 4711-22\n`
      )
    ).toEqual([]);
  });
});
