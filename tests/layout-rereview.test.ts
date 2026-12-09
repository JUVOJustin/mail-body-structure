import { describe, expect, test } from "vitest";

import { explainedRow } from "../src/card-rows.ts";
import {
  createMailThreads,
  parseEmailBody,
  rowObjection,
} from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { hiddenText } from "./authored.ts";

const from = "ada.lind@quarry.example";

const sections = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(
    ({ type, value, signatureEvidence }) => [type, value, signatureEvidence]
  );

const card =
  "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

const hides = (source: string, row: string) =>
  hiddenText(source, { from }).some(([, value]) => value.includes(row));

test.each([
  "Delivery address: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  "Pickup: Dock 3, 40210 Northport, +49 211 555 0199",
  "Meeting point: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  "Lieferadresse: Mill Lane 14, 40210 Northport, +49 211 555 0199",
])("an address the author gives, such as %s, is no office row", (row) => {
  expect(rowObjection(row)).toBe("label");
  expect(
    hides(`Please deliver the valve tomorrow.\n\n${card}${row}\n`, row)
  ).toBe(false);
  expect(
    hides(
      `Please deliver the valve tomorrow.\n\nKind regards\nAda Lind\n${from}\n${row}\n`,
      row
    )
  ).toBe(false);
});

test.each([
  "Office Berlin: Mill Lane 12, 10115 Berlin, +49 30 555 0100",
  "NORTH: Mill Lane 12 l 40210 Northport l Germany l T: +49 211 555 0147",
])("a region or an office, as in %s, still names an office row", (row) => {
  expect(rowObjection(row)).toBeUndefined();
});

test.each([
  "Telefonrechnung 4711 2233 99",
  "Mobilfunkvertrag 4711 2233 99",
  "Order | 4711 2233 99",
  "Customer no. – 4711 2233 99",
  "Customer no.: 4711 2233 99",
  "New order for Northport 4711 2233 99",
])("a number under %s is a reference, not a phone", (row) => {
  expect(rowObjection(row)).toBe("label");
  expect(
    hides(
      `Please check the order.\n\nKind regards\nAda Lind\n${row}\n${from}\n`,
      row
    )
  ).toBe(false);
});

test.each([
  "Telefon 0211 555 0147",
  "Mobil 0170 555 0000",
  "Durchwahl 0211 555 0147",
  "Fax | 0211 555 0148",
  "Telefon/Fax 0211 555 0147",
])("a dial word or its abbreviation, as in %s, still labels a phone", (row) => {
  expect(rowObjection(row)).toBeUndefined();
});

describe("every row of a hidden card says what it is", () => {
  const head =
    "Please check the parcel.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n";

  const parcel = "Parcel 4711-2233-99 at dock 3";
  const reach = "+49 211 555 0147\nwww.quarry.example\n";

  test("an unexplained row above the last contact row keeps the card visible", () => {
    const source = `${head}${parcel}\n${reach}`;

    expect(sections(source, { from })).toEqual([
      ["message", "Please check the parcel.\n\n", undefined],
      ["signature", source.slice(26), "layout"],
    ]);
  });

  test("an unexplained row below the last contact row ends the card", () => {
    const footer = "Quarry Tools GmbH, Register court: Northport, HRB 12345";
    const source = `${head}${reach}${parcel}\n${footer}\n`;

    expect(sections(source, { from })).toEqual([
      ["message", "Please check the parcel.\n\n", undefined],
      ["signature", `${head.slice(26)}${reach}`, "likely"],
      ["message", `${parcel}\n${footer}\n`, undefined],
    ]);
  });

  test("register rows and a row of profile links are explained", () => {
    const footer =
      "Quarry Tools GmbH, Registered seat: Northport, Commercial register: HRB 12345\n[LinkedIn](https://www.linkedin.com/company/quarry) | [Podcast](https://pod.example/show/1?ref=mail)\n";

    const source = `${head}${reach}${footer}`;

    expect(sections(source, { from })).toEqual([
      ["message", "Please check the parcel.\n\n", undefined],
      ["signature", source.slice(26), "likely"],
    ]);
  });

  test("a card above a forward with a row the author typed stays visible", () => {
    const forward =
      "\n---------- Forwarded message ---------\nFrom: Tom Reed <tom@other.example>\nDate: Mon, 3 Mar 2025 10:00\nSubject: Valve\nTo: Ada Lind <ada.lind@quarry.example>\n\nThe valve ships Friday.\n";

    const source = `Kind regards\nAda Lind\nNew mobile +49 170 1234567\n${from}\n${forward}`;

    expect(hiddenText(source, { from })).toEqual([]);
    expect(
      hiddenText(`Ada Lind\n+49 211 555 0147\n${from}\n${forward}`, { from })
    ).toEqual([["signature", `Ada Lind\n+49 211 555 0147\n${from}\n`]]);
  });

  test.each([
    "Ada Lind",
    "Head of Sales",
    "Quarry Tools GmbH & Co. KG",
    "+49 211 555 0147",
    "Tel. 0211 555 0147",
    "Fon: + 49 211 555-0147",
    "T: +49 211 555 0147 | Mobil: 0170 555 0000",
    "E-Mail: ada.lind@quarry.example",
    "[www.quarry.example](https://links.example/r/1?u=x)",
    "Managing director: Ada Lind",
    "Amtsgericht Northport HRB 12345",
    "Sitz der Gesellschaft: Northport, Handelsregister: Amtsgericht Northport, HRB 1234",
    '![logo.png](https://files.example/att/2/logo.png "size=180x60")',
    "[](https://quarry.example/) | [LinkedIn](https://www.linkedin.com/company/quarry)",
    "-----",
  ])("%s is explained", (row) => {
    expect(explainedRow(row, true)).toBe(true);
  });

  test.each([
    "Parcel 4711-2233-99 at dock 3",
    "New mobile +49 170 1234567",
    "0211 555 0147",
    "Order 4711",
    "[portal](https://quarry.example/portal?u=ada)",
    "[Download](https://quarry.example/rechnung/ab-cd)",
    "My Zoom room: https://zoom.us/my/adalind",
  ])("%s is not explained", (row) => {
    expect(explainedRow(row, true)).toBe(false);
  });

  test("a street counts as an address only next to a postal code", () => {
    expect(explainedRow("Mill Lane 12", true)).toBe(true);
    expect(explainedRow("Mill Lane 12", false)).toBe(false);
  });
});

describe("a row the sender sent before only joins the card from below an earlier card", () => {
  const signed =
    "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

  const parse = (row: string, earlier: string) => {
    const body = `As requested, again.\n\n${signed}${row}\n`;

    const thread = createMailThreads([
      { author: "Ada Lind", body: earlier, from, id: "1" },
      { author: "Ada Lind", body, from, id: "2" },
    ]).get("2");

    return hiddenText(body, { thread });
  };

  test.each([
    "Benutzername: [ada.lind](https://quarry.example/login)",
    "Zugangsdaten: [hier](https://quarry.example/zugang)",
    "Your access: [portal](https://quarry.example/portal?u=ada)",
    "Rechnung: [Download](https://quarry.example/rechnung/ab-cd)",
  ])("%s stays message", (row) => {
    expect(parse(row, `Here are your details.\n\n${signed}${row}\n`)).toEqual(
      []
    );
  });

  const promotion =
    "**NEW: Offers in our [WhatsApp News](https://www.quarry.example/news)**";

  test("a promotion row sent below a card joins the footer", () => {
    expect(parse(promotion, `Done.\n\n${signed}${promotion}\n`)).toEqual([
      ["signature", `${signed}${promotion}\n`],
    ]);
  });

  test("a company name that starts like a credential word is no access label", () => {
    const row =
      "Code Works – Part of [Quarry Group](https://group.example/about/us)";

    expect(parse(row, `Done.\n\n${signed}${row}\n`)).toEqual([
      ["signature", `${signed}${row}\n`],
    ]);
  });

  test("a promotion row sent above a card does not, and ends this card", () => {
    expect(parse(promotion, `Done.\n\n${promotion}\n\n${signed}`)).toEqual([
      ["signature", signed],
    ]);
  });
});

describe("a released meeting invitation holds only its own rows", () => {
  const signed =
    "The valve is fixed.\n\nKind regards\n\nAda Lind\n+49 211 555 0147\nada.lind@quarry.example\n";

  const zoom = "Join Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n";

  test("its headings stop at a blank line below a delimited signature", () => {
    const source = `Thanks.\n\n-- \nAda Lind\n\n${zoom}____\n`;

    for (const layout of [true, false]) {
      expect(sections(source, { layout })).toEqual([
        ["message", "Thanks.\n\n", undefined],
        ["signature", "-- \nAda Lind\n\n", undefined],
        ["message", `${zoom}____\n`, undefined],
      ]);
    }
  });

  test("the register rows above it stay in the signature", () => {
    const legal =
      "Quarry Tools GmbH\nManaging director: Ada Lind\nRegister court: Northport HRB 1234\n\n";

    expect(
      sections(`${signed}${legal}${zoom}`, { from, layout: false })
    ).toEqual([
      ["message", "The valve is fixed.\n\n", undefined],
      ["signature", signed.slice(21), undefined],
      ["signature", legal, "position"],
      ["message", zoom, undefined],
    ]);
  });

  test("rows directly above and below that are no meeting rows stay in the signature", () => {
    const source = `${signed}Managing director: Ada Lind\n${zoom}Meeting ID: 855 1234\nRegister court: Northport HRB 1234\n`;

    expect(sections(source, { from, layout: false }).slice(2)).toEqual([
      ["signature", "Managing director: Ada Lind\n", "position"],
      ["message", `${zoom}Meeting ID: 855 1234\n`, undefined],
      ["signature", "Register court: Northport HRB 1234\n", "position"],
    ]);
  });
});

test("canSplit is asked once, and once more about the earlier split after a veto", () => {
  const source =
    "The valve is fixed.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n\nOn Monday, Tom wrote:\n> Is the delivery there?\n";

  const asked = (verdict: (kinds: readonly string[]) => boolean) => {
    let calls = 0;

    const types = parseEmailBody(source, {
      canSplit: (_, kinds) => {
        calls += 1;

        return verdict(kinds);
      },
      from,
    }).children.map(({ type }) => type);

    return { calls, types };
  };

  expect(asked(() => true)).toEqual({
    calls: 1,
    types: ["message", "signature", "quote"],
  });
  expect(asked((kinds) => !kinds.includes("signature"))).toEqual({
    calls: 2,
    types: ["message", "quote"],
  });
});

describe("a meeting block reaches the invitation's topic, time and details", () => {
  const signed =
    "See you on Friday.\n\nKind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada.lind@quarry.example\n\n";

  const teams =
    "Microsoft Teams meeting\nJoin now <https://teams.microsoft.com/meet/38412345678?p=Ab1cD2>\n";

  // The invitation below the card stays message, whatever the layout pass reads.
  const keeps = (invitation: string) => {
    for (const layout of [true, false]) {
      const [type, value] =
        sections(`${signed}${invitation}`, { from, layout }).at(-1) ?? [];

      expect([type, String(value).trim()]).toEqual([
        "message",
        invitation.trim(),
      ]);
    }
  };

  test("a topic and a time above the link, across a blank line", () => {
    keeps(`Valve review\nDec 12, 10:00 Berlin\n\n${teams}`);
  });

  test("labelled topic and time rows below an invitation line", () => {
    keeps(
      "Ada Lind is inviting you to a scheduled Zoom meeting.\n\nTopic: Valve review\nTime: Dec 12, 2026 10:00 AM Berlin\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/85512345678?pwd=abc\n\nMeeting ID: 855 1234 5678\nPasscode: 123456\n"
    );
  });

  test("dial-in rows below the link, across a blank line", () => {
    keeps(
      `${teams}Meeting ID: 384 123 456 78\nPasscode: Ab1cD2\n\nDial in by phone\n+49 69 1234 5678,,123456789# Germany, Frankfurt\nPhone conference ID: 123 456 789#\n`
    );
  });

  test("an agenda row below the link", () => {
    keeps(`${teams}Agenda: valve tests, delivery plan\n`);
  });

  test("a dial-in section after a rule inside a ruled block", () => {
    const rule = "_".repeat(40);

    keeps(
      `${rule}\n${teams}Meeting ID: 384 123 456 78\n${"_".repeat(20)}\nDial in by phone\n+49 69 1234 5678,,123456789# Germany, Frankfurt\nKonferenz-ID: 123 456 789#\n${rule}\n`
    );
  });
});
