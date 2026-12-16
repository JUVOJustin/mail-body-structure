import { describe, expect, test } from "vitest";

import {
  cardObjection,
  createMailThreads,
  isMeetingLink,
  keepsAuthoredText,
  rowObjection,
} from "../src/index.ts";
import type { SignatureEvidence } from "../src/index.ts";
import { lineFeatures } from "../src/layout-features.ts";
import { elementKinds, tailKey } from "../src/layout-recurrence.ts";
import { senderIdentity, splitSignature } from "../src/layout-signature.ts";
import { rowKey, senderWroteFirst } from "../src/layout-thread.ts";
import {
  onDomain,
  organizationDomain,
  registrableDomain,
} from "../src/mail-domain.ts";
import { registerRow } from "../src/register-row.ts";
import { rowCache, withRows } from "../src/row-cache.ts";
import { closingOf } from "../src/signature-lexicon.ts";

const from = "ada.lind@quarry.example";

describe("registerRow", () => {
  test.each([
    "Quarry Tools GmbH · HRB 4711 · Amtsgericht Northport",
    "Quarry Tools GmbH · Sitz Northport · HRB 4711",
    "HRB 4711",
    "HR B 4711",
    "HRB 123456 B",
    "HRB 4711 beim Amtsgericht Northport",
    "Handelsregister: Amtsgericht Northport, HRB 4711",
    "Amtsgericht Northport",
    "Amtsgericht Northport am Deich",
    "Amtsgericht Northport, HRB 4711",
    "Amtsgericht Northport - HRB 4711",
    "Amtsgericht Northport, Deutschland",
    "Amtsgericht Northport, Registernummer HRB 4711",
    "Sitz: Northport, Amtsgericht Northport",
    "Registergericht: Amtsgericht Northport",
    "USt-IdNr. DE123456789",
    "USt-IdNr.: DE 123456789",
    "Ust.-Id.-Nr. DE123456789",
    "Umsatzsteuer-ID: DE123456789",
    "VAT ID: GB123456789",
    "VAT No. 123456789",
    "VAT Reg. No.: GB 123 4567 89",
    "UID: ATU12345678",
    "UID-Nr.: CHE-123.456.789",
    "BTW-nr. NL123456789B01",
    "N° TVA : FR12345678901",
    "P.IVA 01234567890",
    "Partita IVA: IT01234567890",
    "CIF: B12345678",
    "NIP 1234567890",
    "Steuernummer: 12/345/67890",
    "St.-Nr. 123/456/78901",
    "KvK 12345678",
    "SIRET 123 456 789 00012",
    "SIREN 123456789",
    "RCS Paris B 123 456 789",
    "Company No. 1234567",
    "Company number: 1234567",
    "Company Reg. No. 01234567",
    "Company registration number 1234567",
    "Registered in England and Wales",
    "Registered in England No. 1234567",
    "Registered office: 5 Mill Lane",
    "Sede legale: via Roma 1, 00100 Roma",
    "Siège social : 12 rue du Port, 12345 Northport",
    "Sitz: Northport",
    "Sitz der Gesellschaft: Northport am Deich",
    "Geschäftsführer: Jonas Roth",
    "Geschäftsführerin: Ada Lind",
    "Geschäftsführung: Jonas Roth, Ada Lind",
    "Geschäftsführer: Jonas Roth und Ada Lind",
    "Geschäftsführer: Dr. med. Jonas Roth",
    "Geschäftsführer: Prof. Dr. Dr. h.c. Ada Lind",
    "Geschäftsführer: Dipl.-Ing. Jonas Roth (FH), Ada Lind",
    "Geschäftsführer: Jonas Roth und Ada Lind, beide einzelvertretungsberechtigt",
    "Geschäftsführer: Jonas Roth, geschäftsführender Gesellschafter",
    "Geschäftsführer: Jonas Roth · Sitz: Northport",
    "**Geschäftsführer:** Jonas Roth",
    "Managing Directors: Jonas Roth, Ada Lind",
    "Vorstand: Jonas Roth, Ada Lind",
    "Aufsichtsratsvorsitzender: Jonas Roth",
    "Inhaber: Jonas Roth",
  ])("%s is a register row", (row) => {
    expect(registerRow.test(row)).toBe(true);
  });

  test.each([
    "VAT is included",
    "zzgl. USt",
    "zzgl. MwSt. 190 EUR",
    "MwSt 19 % = 1900,00 EUR",
    "Plus VAT of 250 EUR",
    "VAT 1200 USD",
    "VAT 12345678 units",
    "USt in 2024 gezahlt",
    "UID 12345",
    "UID 2024-11-05",
    "BTW is inbegrepen",
    "TVA incluse",
    "NIF pendiente",
    "HRB Auszug anbei",
    "HR B2B 2024",
    "HRB 4711 ist falsch",
    "Steuer-Nr. 5 fehlt",
    "Steuernummer: 12/345 stimmt nicht",
    "KvK uittreksel volgt",
    "SIRET manquant",
    "RCS läuft",
    "NIP 1234567890 jest błędny",
    "CIF B12345678 es incorrecto",
    "nip 1234567 tak",
    "RCS Business 2025 startet",
    "RCS Chat 300 Zeichen",
    "Company no. is 0815",
    "Company number 0815 is wrong",
    "Bitte beim Amtsgericht nachfragen",
    "Amtsgericht Northport hat angerufen",
    "Amtsgericht Northport, Termin am 5.",
    "Amtsgericht Northport, bitte zurückrufen",
    "Sitz: Northport, Termin am 5.",
    "Handelsregister Auszug anbei",
    "Handelsregister: 3 Auszüge",
    "Geschäftsführung ist informiert",
    "Geschäftsführung: Freigabe",
    "Geschäftsführung: Freigabe erteilt",
    "Geschäftsführer: Herr Roth kommt um 10",
    "Managing Director: Approved",
    "Vorstand: tagt am Montag",
    "Inhaber: unbekannt",
    "Sitz: bitte prüfen",
    "Registered in March",
    "Registered in Germany since 2020",
    "Registered office: TBD",
    "Registered office: see attachment",
  ])("%s is a sentence", (row) => {
    expect(registerRow.test(row)).toBe(false);
  });
});

describe("closingOf", () => {
  test.each([
    ["Viele Grüße", "exact"],
    ["Mit freundlichen Grüßen", "exact"],
    ["Hochachtungsvoll", "exact"],
    ["Sommerliche Grüße", "loose"],
    ["Mit besten Grüßen", "exact"],
    ["Kind regards", "exact"],
    ["All the best", "exact"],
    ["Warm wishes", "exact"],
    ["Take care", "exact"],
    ["Yours faithfully", "exact"],
    ["Sincerely yours", "exact"],
    ["Respectfully", "exact"],
    ["Warmly", "exact"],
    ["Met vriendelijke groet", "exact"],
    ["Groetjes", "exact"],
    ["Hoogachtend", "exact"],
    ["Bien à vous", "exact"],
    ["Bien cordialement", "exact"],
    ["Sincères salutations", "exact"],
    ["Amicalement", "exact"],
    ["Bises", "exact"],
    ["Saludos cordiales", "exact"],
    ["Un cordial saludo", "exact"],
    ["Atentamente", "exact"],
    ["Cordiali saluti", "exact"],
    ["Cordialmente", "exact"],
    ["LG", "loose"],
    ["MfG", "loose"],
    ["VLG", "loose"],
    ["Cdlt", "loose"],
    ["MVG", "loose"],
    ["BR", "loose"],
    ["KR", "loose"],
    ["Un saluto", "loose"],
    ["Pzdr", "loose"],
    ["Grüßle", "loose"],
    ["Vielen Dank", "thanks"],
    ["Thank you", "thanks"],
    ["Thx", "thanks"],
    ["Merci beaucoup", "thanks"],
    ["Gracias", "thanks"],
    ["Grazie", "thanks"],
    ["Bedankt", "thanks"],
    ["Obrigada", "thanks"],
    ["Bis bald", "exact"],
    ["Schönen Tag", "farewell"],
    ["Schönes Wochenende", "farewell"],
    ["Have a nice day", "farewell"],
    ["See you soon", "farewell"],
    ["Ciao", "farewell"],
    ["Tschüss", "farewell"],
    ["Servus", "farewell"],
    ["Cheers", "exact"],
    ["Bonne journée", "farewell"],
    ["Belle journée", "farewell"],
    ["Bon week-end", "farewell"],
    ["À bientôt", "farewell"],
    ["Fijn weekend", "farewell"],
    ["Tot ziens", "farewell"],
    ["홍길동 올림", "exact"],
    ["김민수 드림", "exact"],
    ["مع خالص التحية", "exact"],
    ["此致敬礼", "exact"],
    ["S pozdravem", "exact"],
    ["Med vänliga hälsningar", "exact"],
    ["Terveisin", "exact"],
    ["Με εκτίμηση", "exact"],
    ["בברכה", "exact"],
    ["सादर", "exact"],
    ["Tisztelettel", "exact"],
    ["Salam hormat", "exact"],
    ["よろしくお願いいたします", "exact"],
    ["با احترام", "exact"],
    ["Z poważaniem", "exact"],
    ["Com os melhores cumprimentos", "exact"],
    ["Cu stimă", "exact"],
    ["С уважением", "exact"],
    ["Saygılarımla", "exact"],
    ["З повагою", "exact"],
    ["Trân trọng", "exact"],
  ] as const)(
    "%s is a closing of the %s tier, composed or not",
    (closing, tier) => {
      expect(closingOf(closing)?.tier).toBe(tier);
      expect(closingOf(closing.normalize("NFD"))?.tier).toBe(tier);
    }
  );

  test.each([
    ["Danke & LG", { named: false, tier: "loose" }],
    ["Viele Grüße aus Berlin", { named: false, tier: "exact" }],
    ["Beste Grüße, Anna", { named: true, tier: "exact" }],
    ["LG Anna", { named: true, tier: "loose" }],
    ["The valve is fixed", undefined],
    ["Regards from room 12", undefined],
  ] as const)("%s reads as %j", (row, closing) => {
    expect(closingOf(row)).toStrictEqual(closing);
  });
});

test("identical rows keep their own position and a failed parse releases its row cache", () => {
  const row = "[Ada](mailto:ada@quarry.example)";
  const failure = new Error("hook failed");

  expect(() =>
    withRows(() => {
      const first = lineFeatures(row, 2, 1);
      const repeated = withRows(() => lineFeatures(row, 9));

      expect(repeated).toStrictEqual({ ...first, gap: 0, index: 9 });
      expect(first).toMatchObject({ gap: 1, index: 2 });
      throw failure;
    })
  ).toThrow(failure);
  expect(rowCache()).toBeUndefined();
});

const disclaimer =
  "The content of this message is confidential and intended only for the named recipient. Please refer to our [privacy policy](https://solara.example/privacy), [legal notice](https://solara.example/legal) or [contact page](https://solara.example/contact).";

describe("rowObjection", () => {
  test.each([
    ["Can you call me back today?", "question"],
    ["Please confirm the delivery address", "request"],
    ["P.S. The drawings are attached", "postscript"],
    ["I will be on site from Monday onwards", "first-person"],
    ["the gasket is still on order and arrives on friday", "sentence"],
    ["Login: ada.lind@quarry.example", "label"],
    [`[${from}](mailto:orders@quarry.example)`, "link"],
    ["[+49 211 555 0147](tel:+492115550199)", "link"],
    ["Customer no. 4711 2233", "label"],
    ["Order 4711-2233-99", "label"],
    ["Guest-WLAN 4711 2233 9", "label"],
    ["NORTH: Mill Lane 12 l 40210 Northport", "label"],
    ["Order: 40210 Northport, 0211 555 0147", "label"],
    [
      "Delivery address: Mill Lane 14, 40210 Northport, +49 211 555 0199",
      "label",
    ],
    ["Pickup: Dock 3, 40210 Northport, +49 211 555 0199", "label"],
    ["Meeting point: Mill Lane 14, 40210 Northport, +49 211 555 0199", "label"],
    ["Lieferadresse: Mill Lane 14, 40210 Northport, +49 211 555 0199", "label"],
    ["Telefonrechnung 4711 2233 99", "label"],
    ["Mobilfunkvertrag 4711 2233 99", "label"],
    ["Order | 4711 2233 99", "label"],
    ["Customer no. – 4711 2233 99", "label"],
    ["Customer no.: 4711 2233 99", "label"],
    ["New order for Northport 4711 2233 99", "label"],
    [
      disclaimer.replace("contact).", "contact) and approve the changes."),
      "request",
    ],
  ])("%s is no card row: %s", (row, objection) => {
    expect(rowObjection(row)).toBe(objection);
  });

  test.each([
    "Ada Lind",
    "Phone: +49 211 555 0147",
    "Direct: +49 211 555 0148",
    "LinkedIn: [Ada Lind](https://social.example/ada)",
    "Managing Directors: Ada Lind, Ben Ward",
    `[${from}](mailto:${from})`,
    "[Web](https://quarry.example) | [Social](https://social.example/quarry)",
    "Registered office: Northport",
    "Tel. 0211 555 0147",
    "Mobile 0172 555 0000",
    "T 0211 555 0147",
    "+49 211 555 0147",
    "0211 555 0147",
    "Postfach 10 20 30",
    "Amtsgericht Northport HRB 12345",
    "NORTH: Mill Lane 12 l 40210 Northport l Germany l T: +49 211 555 0147",
    "WEST: 99 Quarry Plaza, Suite 500 l Northport, NY 10001 l USA l T: +1 212 555 0100",
    "Office Berlin: Mill Lane 12, 12345 Northport, +49 30 555 0100",
    "Telefon 0211 555 0147",
    "Mobil 0170 555 0000",
    "Durchwahl 0211 555 0147",
    "Fax | 0211 555 0148",
    "Telefon/Fax 0211 555 0147",
    disclaimer,
  ])("%s can be a card row", (row) => {
    expect(rowObjection(row)).toBeUndefined();
  });
});

const card = [
  "Ada Lind",
  "Quarry Tools",
  "Mill Lane 12",
  "40210 Northport",
  "+49 211 555 0147",
  "www.quarry.example",
];

describe("cardObjection", () => {
  test.each([
    ["a card", card, [], undefined],
    [
      "a card with an order label",
      [...card, "Order: 123456789012"],
      [],
      "label",
    ],
    [
      "a card below a lead that hands it over",
      card,
      ["Please write to our new colleague:"],
      "introduced",
    ],
    [
      "a card below a lead that announces it",
      card,
      ["Their contact details are below."],
      "introduced",
    ],
    [
      "a card below a question that asks for it",
      ["Ada Lind", from],
      ["Where should we ship it, and how do we reach you?"],
      "introduced",
    ],
    [
      "a card below a quoted question that asks for it",
      ["Ada Lind", from],
      ["> Where should we ship it, and how do we reach you?"],
      "introduced",
    ],
    [
      "a signed card below a question",
      ["Kind regards", "Ada Lind", from],
      ["Can you call me back today?"],
      undefined,
    ],
    [
      "a card below a paragraph that ends with a question",
      ["Ada Lind", from],
      ["Can you confirm the date?", ""],
      undefined,
    ],
    [
      "a card below a quoted paragraph that ends with a question",
      ["Ada Lind", from],
      ["> Can you confirm the date?", ""],
      undefined,
    ],
  ] as const)("%s", (_, rows, above, objection) => {
    expect(
      above.length > 0 ? cardObjection(rows, above) : cardObjection(rows)
    ).toBe(objection);
  });
});

describe("isMeetingLink", () => {
  test.each([
    "https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0",
    "https://aka.ms/JoinTeamsMeeting?omkt=en-US",
    "https://us02web.zoom.us/j/85512345678?pwd=abc",
    "https://quarry.webex.com/quarry/j.php?MTID=m123",
    "https://quarry.webex.com/meet/ada.lind",
    "https://meet.google.com/abc-defg-hij",
    "https://teams.microsoft.com/meet/38412345678?p=Ab1cD2",
    "https://teams.live.com/meet/9387654321?p=Ab1cD2",
    "https://zoom.us/my/quarry.desk",
    "https://us02web.zoom.us/w/85512345678?tk=abc",
    "https://meet.jit.si/QuarryValveReview",
  ])("%s is a meeting link", (link) => {
    expect(isMeetingLink(link)).toBe(true);
  });

  test("a link of the sender's own site is no meeting link", () => {
    expect(isMeetingLink("https://quarry.example/j/855")).toBe(false);
  });
});

describe("mail domains", () => {
  test.each([
    ["quarry.example", "quarry.example"],
    ["mail.quarry.example", "quarry.example"],
    ["quarry.co.uk", "quarry.co.uk"],
    ["mail.quarry.co.uk", "quarry.co.uk"],
    ["lathe.com.au", "lathe.com.au"],
    ["mill.co.at", "mill.co.at"],
    ["co.uk", "co.uk"],
  ])("the registrable domain of %s is %s", (host, domain) => {
    expect(registrableDomain(host)).toBe(domain);
  });

  test.each([
    ["www.quarry.example", "quarry.example", true],
    ["ada@quarry.example", "quarry.example", true],
    ["othercorp.example", "corp.example", false],
    ["corp.example.test", "corp.example", false],
  ])("%s on %s: %s", (address, domain, on) => {
    expect(onDomain(address, domain)).toBe(on);
  });

  test.each([
    ["ada@gmail.co.uk", undefined],
    ["ada@quarry.co.uk", "quarry.co.uk"],
  ])("the organization of %s is %s", (mailbox, domain) => {
    expect(organizationDomain(mailbox)).toBe(domain);
  });

  test("a sender on a second-level country domain is named by the organization", () => {
    expect(senderIdentity("ada.lind@quarry.co.uk")).toMatchObject({
      domain: "quarry",
      site: "quarry.co.uk",
    });
  });
});

test("only the mailbox that wrote a row first repeats it", () => {
  const row = "Lathe Works Ltd, Mill Lane 12, Northport";

  const threads = createMailThreads([
    {
      author: "",
      body: `Done.\n\n${row}`,
      from: "tom@lathe.example",
      id: "1",
    },
    { author: "", body: `Thanks.\n\n${row}`, from, id: "2" },
    {
      author: "",
      body: `Fine.\n\n${row}`,
      from: "eve@lathe.example",
      id: "3",
    },
    {
      author: "",
      body: `Sent.\n\n${row}`,
      from: "tom@lathe.example",
      id: "4",
    },
  ]);

  expect(
    [...threads.values()].map((thread) => senderWroteFirst(thread)(row))
  ).toStrictEqual([false, false, false, true]);
});

test("a quoted closing is never the signature's closing", () => {
  const rows = [
    "Tom confirmed it.",
    "> Best",
    "Ada Lind",
    "Quarry Tools",
    "+49 211 555 0147",
    from,
  ];

  const split = splitSignature(
    rows.map((row, index) => lineFeatures(row, index)),
    {
      protectedLine: (index) => rows[index].startsWith(">"),
      sender: senderIdentity(from),
    }
  );

  expect(split?.start).toBe(2);
});

describe("rowKey: rows are the same when a reader sees and reaches the same", () => {
  test.each([
    ["[www.quarry.example](http://www.quarry.example/)", "www.quarry.example"],
    [`[${from}](mailto:${from})`, from],
    ["Ada   Lind ", "Ada Lind"],
  ])("%s and %s", (a, b) => {
    expect(rowKey(a)).toBe(rowKey(b));
  });

  test.each([
    [
      "[Draft](https://quarry.example/new)",
      "[Draft](https://quarry.example/old)",
    ],
    [`[${from}](mailto:${from}?subject=Order)`, from],
    ["Code xY7", "Code Xy7"],
    ["ada_lind@quarry.example", "adalind@quarry.example"],
    [
      "![logo](https://quarry.example/1.png)",
      "![logo](https://quarry.example/2.png)",
    ],
    [
      "[quarry.example](http://quarry.example)",
      "[quarry.example](https://quarry.example)",
    ],
    [
      "[www.quarry.example](mailto:www.quarry.example)",
      "[www.quarry.example](http://www.quarry.example)",
    ],
    [
      "[https://quarry.example/a](https://quarry.example/a)",
      "[https://quarry.example/a](https://quarry.example/a/)",
    ],
    ["+49 211 555 0147", "~~+49 211 555 0147~~"],
  ])("but not %s and %s", (a, b) => {
    expect(rowKey(a)).toBeDefined();
    expect(rowKey(a)).not.toBe(rowKey(b));
  });

  test.each([
    "![logo](image001.png)",
    "![logo](attachment:1)",
    "[image: image.png]",
    "[image001.png]",
    "<image001.png>",
    "Docs [1]",
    "Docs \\[1\\]",
    "[Docs][1]",
    "[1]: https://quarry.example/a",
    "![logo.png](cid:image001.png)",
    "[cid:image001.png]",
  ])("%s proves nothing outside its own message", (row) => {
    expect(rowKey(row)).toBeUndefined();
  });

  test.each([
    "![logo](https://quarry.example/1.png)",
    "![logo](/api/attachments/1)",
    "Ada Lind <ada.lind@quarry.example>",
    "Shop <https://quarry.example/shop>",
    "[![logo](https://quarry.example/1.png)](https://quarry.example)",
  ])("%s reads the same in every message", (row) => {
    expect(rowKey(row)).toBeDefined();
  });

  test("an image that its own message names compares by the identity a caller gives it", () => {
    expect(
      rowKey("![logo.png](cid:image001.png)", () => "\u0000image:1\u0000")
    ).toBe("\u0000image:1\u0000");
  });
});

const icons = (id: number, nested: boolean) =>
  Array.from({ length: 5 }, (_, i) => {
    const uuid = `00000000-0000-4000-8000-${String(100 * id + i).padStart(12, "0")}`;
    const image = `![Symbol ${i}](/files/downloads/${uuid} "size=${i ? "24x24" : "160x45"}")`;

    const url = i
      ? `https://channel${i}.example/company/solara-werk`
      : "https://solara.example/";

    return nested ? `[${image}](${url})` : `${image} [${url}](${url})`;
  }).join(" ");

const normalizeLine = (line: string) =>
  line.replaceAll(
    /!\[[^\]]*\]\(\/files\/downloads\/[a-f\d-]+(?<hash>\d) "size=\d+x\d+"\)/gu,
    "\u0000image:$<hash>\u0000"
  );

test("tailKey: a linked icon and an icon beside its address compare alike without losing the destination", () => {
  const key = tailKey(icons(1, true), normalizeLine);

  expect(key).toBe(tailKey(icons(2, false), normalizeLine));
  expect(key).not.toBe(
    tailKey(icons(1, true).replace("channel1.", "different."), normalizeLine)
  );
});

describe("elementKinds", () => {
  test("a card holds several kinds of signature elements", () => {
    expect(
      [
        ...elementKinds([
          "Kind regards",
          "Ada Lind",
          "Quarry Tools",
          "Mill Lane 12",
          "40210 Northport",
          "+49 211 555 0147",
          "ada.lind@quarry.example",
        ]),
      ].toSorted()
    ).toStrictEqual(["mailbox", "phone", "postal", "sign-off"]);
  });

  test("a typed line holds none", () => {
    expect(elementKinds(["The pump is ready"]).size).toBe(0);
  });

  test("a register row is one", () => {
    expect(elementKinds(["District court Northport, HRB 1234"])).toContain(
      "register"
    );
  });
});

test.each([
  ["sender", true],
  ["layout", true],
  ["recurring", true],
  ["position", false],
  [undefined, false],
] satisfies readonly (readonly [SignatureEvidence | undefined, boolean])[])(
  "keepsAuthoredText(%s) is %s",
  (evidence, keeps) => {
    expect(keepsAuthoredText(evidence)).toBe(keeps);
  }
);
