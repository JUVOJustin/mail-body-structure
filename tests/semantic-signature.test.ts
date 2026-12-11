import assert from "node:assert/strict";

import { test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { layoutHidesNothing } from "./authored.ts";
import { flat } from "./tree.ts";

const name = "Mira Linden";
const organization = "Prism Supply Ltd";
const mailbox = "mira@prism.example";
const phone = "Phone: +1 (202) 555-0147";
const site = "https://prism.example";
const logo = "![Prism](cid:prism-mark)";

const card = [name, "Field Engineer", organization, mailbox, phone, site];
const signed = ["Gruß", ...card];
const prose = "Die Messung am grünen Prisma ist abgeschlossen 🟢.";
const quoted = "On Friday, Iris wrote:\r\n> Is the gauge ready?";

const parts = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

const assertAuthored = (source: string, options?: ParseOptions) =>
  assert.deepEqual(parts(source, options), [["message", source]]);

// The heuristic keeps a block authored; the layout pass may only label it as a possible
// signature, which agents still see.
const assertShown = (source: string, options?: ParseOptions) => {
  assertAuthored(source, { ...options, layout: false });
  assert.ok(layoutHidesNothing(source, options));
};

const assertSigned = (body: string, footer: string, options?: ParseOptions) =>
  assert.deepEqual(parts(body + footer, options), [
    ["message", body],
    ["signature", footer],
  ]);

test("a spaced contact signature before history preserves the exact UTF-16 boundaries", () => {
  const message = `${prose}\r\n\r\n`;

  const signature = `${[
    ...signed,
    "Registered office: Willow Quay",
    "Confidential correspondence.",
  ].join("\r\n\r\n")}\r\n\r\n`;

  const source = message + signature + quoted;
  // The sections, without the mail that the history quotes.
  assert.deepEqual(flat(parseEmailBody(source).children), [
    { end: message.length, start: 0, type: "message", value: message },
    {
      end: message.length + signature.length,
      start: message.length,
      type: "signature",
      value: signature,
    },
    {
      end: source.length,
      start: message.length + signature.length,
      type: "quote",
      value: quoted,
    },
  ]);
});

test("a logo-led block starts below an authored thank-you; a compact closing belongs to its card", () => {
  const cases = [
    {
      body: "The parcel has arrived.\nThank you!\n\n",
      footer: [logo, ...card].join("\n"),
    },
    {
      body: "The parcel has arrived.\n",
      footer: ["Cheers,", name, organization, `${mailbox} | ${phone}`].join(
        "\n"
      ),
    },
  ];

  for (const { body, footer } of cases) {
    assertSigned(body, footer, { from: mailbox });
  }
});

test("a spaced postal card with profile links is a suggestion from the first message", () => {
  const opening = "Is the sample ready?\n\nThank you\\!\n\n";

  const footer = [
    logo,
    "**Nora Marsh**",
    "Coordinator",
    "**Cedar Workshop**",
    "Heather Lane 7",
    "48721 Fernwick",
    "Phone: +1 (202) 555-0134",
    "Website: [www.cedar.example](<https://www.cedar.example>)",
    "E-Mail: [Nora.Marsh@cedar.example](<mailto:Nora.Marsh@cedar.example>)",
    "Follow us:",
    "[Federated](<https://federated.example/cedar>) \\| [YouTube](<https://links.example/redirect/42>)",
  ].join("\n\n");

  const history = "On Monday, Robin wrote:\n> Is the box ready?";
  const source = `${opening + footer}\n\n${history}`;
  const from = "nora.marsh@cedar.example";
  const { children } = parseEmailBody(source, { from });

  assert.deepEqual(
    children.map(({ type, value, signatureEvidence }) => [
      type,
      value,
      signatureEvidence,
    ]),
    [
      ["message", opening, undefined],
      ["signature", `${footer}\n\n`, "sender"],
      ["quote", history, undefined],
    ]
  );

  for (const other of [undefined, "robin@cedar.example"]) {
    assert.deepEqual(parts(source, { from: other, layout: false }), [
      ["message", `${opening + footer}\n\n`],
      ["quote", history],
    ]);
    assert.ok(layoutHidesNothing(source, { from: other }));
  }

  const action = "[Upload invoice](<https://billing.example/upload>)";

  const withRequest = parseEmailBody(`${opening + footer}\n\n${action}`, {
    from,
  });

  assert.equal(withRequest.children.at(-1)?.type, "message");
  assert.ok(withRequest.children.at(-1)?.value.includes(action));
});

test("a sender's signed contact card accepts a joined street and postal locality before history", () => {
  const opening = "Could you send the dimensions?\n\n";
  const address = "Harbour Lane 7 // 47321 Hazel Bay (West Dock)";

  const footer = [
    "Best regards,",
    "",
    "Mira",
    "",
    "**Orchid Glass**",
    "*Built for daylight.*",
    "**Mira Linden** // Workshop",
    address,
    `+1 (202) 555-0147 // ${mailbox} // ${site}`,
    "Registered office: Willow Quay",
    logo,
    "Please see our [Privacy Policy](https://prism.example/privacy).",
  ].join("\n");

  const tail =
    "\\#CedarWeek Please review the updated price list before [Cedar Week](https://prism.example/week).";

  const history = "On Monday, Robin wrote:\n> Is the box ready?";
  const source = `${opening}${footer}\n\n${tail}\n\n${history}`;
  const document = parseEmailBody(source, { from: mailbox.toUpperCase() });

  assert.deepEqual(
    document.children.map(({ type, value, signatureEvidence }) => [
      type,
      value.trim(),
      signatureEvidence,
    ]),
    [
      ["message", opening.trim(), undefined],
      ["signature", footer, undefined],
      ["message", tail, undefined],
      ["quote", history, undefined],
    ]
  );
  assert.equal(document.children.map((part) => part.value).join(""), source);
  assertShown(opening + footer);
  assertShown(opening + footer, { from: "different@prism.example" });
  const request = "Please enter 47321 in your spreadsheet";
  assertAuthored(opening + footer.replace(address, request), { from: mailbox });
});

const templateOpening = "Could you send the dimensions?\n\n";
const templateHistory = "On Monday, Robin wrote:\n> Is the box ready?";

const templateCard = [
  "Best regards,",
  "",
  "Mira",
  "",
  "**Orchid Glass**",
  "**Mira Linden** // Workshop",
  "Harbour Lane 7 // 47321 Hazel Bay (West Dock)",
  `+1 (202) 555-0147 // ${mailbox} // ${site}`,
  "Please see our [Privacy Policy](https://prism.example/privacy).",
].join("\n");

// `sentBefore` lets the sender's earlier mail repeat the footer and tail, which
// confirms that a sentence after the card is template text.
const templateSections = (
  tail: string,
  footer = templateCard,
  sentBefore = true
) => {
  const source = `${templateOpening}${footer}\n\n${tail}\n\n${templateHistory}`;

  const thread = createMailThreads([
    {
      author: "Mira Linden",
      body: `Here are the samples.\n\n${sentBefore ? `${footer}\n\n${tail}` : footer}`,
      from: mailbox,
      id: "earlier",
    },
    { author: "Mira Linden", body: source, from: mailbox, id: "current" },
  ]).get("current");

  return parseEmailBody(source, { from: mailbox, thread }).children.map(
    ({ type, value, signatureEvidence }) => [
      type,
      value.trim(),
      signatureEvidence,
    ]
  );
};

// A card without its legal notice: position alone still attributes the tail.
const personalCard = templateCard.split("\n").slice(0, -1).join("\n");

// A paragraph that the sender sent before below the card can still be typed twice, so it
// stays in view as a possible signature.
test("template paragraphs between a card and the history are a signature that stays visible", () => {
  for (const footer of [templateCard, personalCard]) {
    for (const tail of [
      "\\#OffeneWerkstatt (OffeneWerkstatt) ist eine Aktion unseres Teams: Jeden ersten Freitag im Monat zeigen wir Gästen die Fertigung. Details unter [Offene Werkstatt](https://week.example/?utm_source=signature)",
      "\\#OffeneWerkstatt (OffeneWerkstatt) ist eine Aktion unseres Teams: Jeden ersten Freitag\nim Monat zeigen wir Gästen die Fertigung. Details unter [Offene Werkstatt](https://week.example/)",
      "**#CedarWeek** is our employee initiative for shorter meetings. Details at [Cedar Week](https://prism.example/week).",
      "Wir sind umgezogen! Ab dem 1. Januar finden Sie uns in der Lindenallee 5.\n\nAusgezeichnet als Familienfreundliches Unternehmen 2026",
      "Notre atelier est certifié ISO 9001. Plus d’informations sur [notre site](https://prism.example/iso).",
    ]) {
      assert.deepEqual(templateSections(tail, footer), [
        ["message", templateOpening.trim(), undefined],
        ["signature", footer, undefined],
        ["signature", tail, "layout"],
        ["quote", templateHistory, undefined],
      ]);
    }
  }
});

test("a template sentence the sender did not send before stays authored", () => {
  for (const tail of [
    "**#CedarWeek** is our employee initiative for shorter meetings. Details at [Cedar Week](https://prism.example/week).",
    "Die Lieferung an Lager 3 ist storniert, der Termin am Freitag entfällt.",
    "Wir benötigen die Unterlagen bis Freitag.",
    "We need the signed quote before Friday.",
    "Graag de offerte vóór vrijdag sturen naar ons kantoor.",
    "Vi chiedo di inviare il preventivo entro venerdì.",
    "Necesitamos la factura corregida antes del viernes.",
  ]) {
    assert.deepEqual(templateSections(tail, templateCard, false), [
      ["message", templateOpening.trim(), undefined],
      ["signature", templateCard, undefined],
      ["message", tail, undefined],
      ["quote", templateHistory, undefined],
    ]);

    const source = `${templateOpening}${templateCard}\n\n${tail}\n\n${templateHistory}`;

    assert.ok(
      parseEmailBody(source, { from: mailbox }).children.some(
        ({ type, value }) => type === "message" && value.includes(tail)
      )
    );
  }
});

test("template paragraphs join the signature only up to the first authored paragraph", () => {
  const note = "Our new office opens in May.";
  const question = "Can you visit us there?";

  assert.deepEqual(templateSections(`${note}\n\n${question}`).slice(1, -1), [
    ["signature", templateCard, undefined],
    ["signature", note, "layout"],
    ["message", question, undefined],
  ]);
});

test("authored text after a card stays in the message", () => {
  for (const tail of [
    "\\#CedarWeek Bitte melden Sie sich bis Freitag an.",
    "\\#CedarWeek Melden Sie sich bis Freitag an.",
    "\\#CedarWeek Kommen Sie am Freitag vorbei?",
    "\\#CedarWeek Kindly confirm the meeting.",
    "\\#Wichtig Die Lieferung muss spätestens am Freitag bei uns sein.",
    "Wir bitten um Rückmeldung bis Montag.",
    "\\#Reminder The invoice must reach accounting by Friday.",
    "\\#OffeneWerkstatt Schick mir einfach die Datei bis morgen.",
    "Die Zeichnungen schicke ich separat, die Datei ist zu groß.",
    "I will send the drawings separately.",
    "PS: The invoice is attached.",
    "Is the delivery address still correct?",
    "Ihr Ansprechpartner vor Ort: Theo Brandt",
    "[Upload invoice](<https://billing.example/upload>)",
  ]) {
    for (const footer of [templateCard, personalCard]) {
      const sections = templateSections(tail, footer);

      assert.deepEqual(sections.at(-3), ["signature", footer, undefined]);
      assert.deepEqual(sections.at(-2), ["message", tail, undefined]);
    }
  }

  const note = "Wir sind umgezogen.";
  const tooMany = [note, note, note, note].join("\n\n");
  assert.deepEqual(templateSections(tooMany).at(-2), [
    "message",
    tooMany,
    undefined,
  ]);

  const tooLong = `Wir sind umgezogen. ${"Lindenallee 5. ".repeat(90)}`.trim();
  assert.deepEqual(templateSections(tooLong).at(-2), [
    "message",
    tooLong,
    undefined,
  ]);
});

test("a referral after a personal sign-off keeps the instruction and contact details authored", () => {
  for (const instruction of [
    "Bitte rufen Sie die Hotline an",
    "Ihr Ansprechpartner vor Ort ist Robin",
    "Please call the service desk",
    "*Bitte rufen Sie die Hotline an*",
    "You can reach the regional desk here",
  ]) {
    const source = [
      prose,
      "",
      "Viele Grüße",
      name,
      instruction,
      phone,
      "www.partner.example",
    ].join("\n");

    assertAuthored(source, { from: mailbox });
  }
});

test("separates a Chinese contact card without any closing or labels", () => {
  const opening = "样品已经寄出。\n\n";
  const footer = [logo, "林玥", mailbox, "+1 (202) 555-0147"].join("\n");
  assertSigned(opening, footer, { from: mailbox });
});

test("explicit boundaries take precedence and a signed reply preserves a postscript", () => {
  const contact = signed.join("\n");
  const postscript = "P.S. Please send the calibration file.";
  const source = [prose, "", contact, "", postscript].join("\n");
  assert.deepEqual(
    parseEmailBody(source).children.map(({ type, value }) => [
      type,
      value.trim(),
    ]),
    [
      ["message", prose],
      ["signature", contact],
      ["message", postscript],
    ]
  );

  const literal = `${prose}\n\n${contact}\n\n`;
  const explicit = "-- \nPrinted correspondence only.";
  assertSigned(literal, explicit, { layout: false });
  assert.ok(layoutHidesNothing(literal + explicit));
});

const authored: { label: string; lines: string[]; options?: ParseOptions }[] = [
  {
    label: "an explicitly recommended contact",
    lines: ["For the inspection, contact this engineer:", "", ...card],
  },
  {
    label: "a screenshot and contact details collected as evidence",
    lines: [
      "The checkout displayed this error:",
      "",
      "![Error message](cid:error-shot)",
      `Account: ${mailbox}`,
      `Failing URL: ${site}`,
      phone,
    ],
  },
  {
    label: "several entries in a mailing list",
    lines: [
      "Send the invoice to these addresses:",
      "",
      mailbox,
      "accounts@prism.example",
      "billing@prism.example",
    ],
  },
  {
    label: "a repeated link in plain text and Markdown",
    lines: [prose, "", "Best regards,", site, `[Portal](${site})`, site],
  },
  {
    label: "a directory containing only phone numbers",
    lines: [
      "The following extensions answer after hours:",
      "",
      phone,
      "Phone: +1 (202) 555-0182",
      "Phone: +1 (202) 555-0191",
    ],
  },
  {
    label: "a legal question with a reference URL",
    lines: [
      "Which registered office should we put on the replacement form?",
      "",
      "The recipient marked the previous correspondence as confidential.",
      `See the draft at ${site}/forms.`,
    ],
  },
  {
    label: "a closing with no contact card",
    lines: [prose, "", "Danke und Grüße", name],
  },
  {
    label: "a card followed by new authored work",
    lines: [
      "Here are the approval steps.",
      "",
      ...card,
      "",
      "This engineer will sign off only after we have sent the certificate.",
    ],
  },
  {
    label: "a fenced contact-card example",
    lines: ["Template preview:", "```text", ...signed, "```"],
    options: { protectedLines: [[1, signed.length + 3]] },
  },
];

test.each(authored)(
  "keeps $label as authored content",
  ({ lines, options }) => {
    const body = lines.join("\n");
    assert.deepEqual(parseEmailBody(body, options).children, [
      { end: body.length, start: 0, type: "message", value: body },
    ]);
  }
);

test.each(["هالة سالم", "मीरा कपूर"])(
  "recognizes the bare uncased name %s on a logo-led card",
  (person) => {
    const body = "✓\n\n";
    const footer = [logo, person, mailbox, "+1 (202) 555-0147"].join("\n");
    assertSigned(body, footer, { from: mailbox });
  }
);

test("keeps the legal block and its images together while leaving the following request visible", () => {
  const body = "Sind die Unterlagen vollständig?\n\n";

  const footer = [
    "Gruß",
    "Mira",
    "**Prism Supply Ltd**",
    "*Tools for tomorrow.*",
    "**Mira Linden** // Workshop",
    `${mailbox} // ${site}`,
    "Registered office: Willow Quay",
    "VAT ID: AB123456",
    logo,
    "Please refer to our [Privacy Policy](https://prism.example/privacy).",
  ].join("\n");

  for (const request of [
    "AGB bitte morgen prüfen.",
    "Please send the updated invoice",
    "Can you call me?",
  ]) {
    const sections = parseEmailBody(`${body + footer}\n\n${request}`, {
      from: mailbox,
    }).children;

    assert.deepEqual(
      sections.map(({ type, value }) => [type, value.trim()]),
      [
        ["message", body.trim()],
        ["signature", footer],
        ["message", request],
      ]
    );
  }
});

test.each(["Impressum", "AGB", "Haftungsausschluss"])(
  "keeps %s in an unmarked sender-matched contact card",
  (heading) => {
    assertSigned(`${prose}\n\n`, [...card, heading].join("\n"), {
      from: mailbox,
    });
  }
);

test("distant channels cannot corroborate a contact block across a gallery", () => {
  const body = [
    prose,
    "",
    "Best regards,",
    name,
    mailbox,
    ...Array.from({ length: 14 }, () => logo),
    phone,
  ].join("\n");

  assertAuthored(body);
});

test("uses a divider, compact identity and pictogram contact fields across scripts", () => {
  const sources = [
    [
      "━━━━━━",
      "**هالة سالم** │ تصميم",
      "✉️ البريد: mira@prism.example",
      "☎️ هاتف: ‎+٩٧١ ٢ ٥٥٥ ٠١٤٧",
    ],
    [
      "✦ ✦ ✦",
      "मीरा कपूर | डिज़ाइन",
      "📩 ईमेल: mira@prism.example",
      "📞 +९१ २२ ५५५५ ०१४७",
    ],
    [
      "────────",
      "林玥 ｜ 設計",
      "✉　電郵：ｍｉｒａ＠ｐｒｉｓｍ．ｅｘａｍｐｌｅ",
      "☎　＋８１ ３ ５５５５ ０１４７",
    ],
    [
      "━━━━━━",
      "**Mira Linden** · Studio",
      "✉ mira@prism.example   │   🌐 https://prism.example",
    ],
  ];

  for (const lines of sources) {
    const message = "✓\r\n\r\n";
    const footer = lines.join("\r\n");

    assertSigned(message, footer, { from: mailbox });
  }
});

const oneChannel = [prose, "", "Best regards,", name, `🌐 ${site}`].join("\n");

test.each([mailbox, phone])(
  "accepts %s as a second contact channel",
  (tail) => {
    assert.deepEqual(
      parts(`${oneChannel}\n${tail}`).map(([type]) => type),
      ["message", "signature"]
    );
  }
);

test.each([
  "☎ 12-04",
  "VAT ID: AB123456789",
  "☎ +12345678901234567",
  "🌐 https://prism.example/gallery",
  "🌐 https://prism.example/mira@prism.example",
  "https://prism.example/?tel:+12025550129",
])("does not mistake %s for a second contact channel", (tail) => {
  assertShown(`${oneChannel}\n${tail}`);
});

test.each([
  "Order: 123456789012",
  "☛ Please send the draft to Mira",
  "Please reply to mira@prism.example",
  "Use tel:+12025550129 tomorrow",
])("keeps the authored row %s and the card above it as message", (tail) => {
  assertAuthored(`${oneChannel}\n${tail}`);
});

test("keeps local-script mailboxes and formatted phone labels in their original spelling", () => {
  const opening = "The parcel is ready.\n\n";

  const footer = [
    "सादर",
    "मीरा कपूर",
    "✉️ संपर्क: तारा@उदाहरण.भारत",
    "**Telefon:** +49 1234 56789",
  ].join("\n");

  assertSigned(opening, footer);
});

test("an explicitly introduced closing and legal contact card remain an example in prose", () => {
  const body = [
    "Use this wording:",
    "",
    "Cordialement,",
    "",
    name,
    organization,
    mailbox,
    phone,
    site,
    "Mentions légales",
  ].join("\n");

  assertAuthored(body);
});

const illustrated = [
  "━━━━━━",
  "**Mira Linden** | Studio",
  `✉ ${mailbox}`,
  "☎ +1 (202) 555-0147",
].join("\n");

test("accepts the illustrated card without a referral", () => {
  assertSigned(`${prose}\n\n`, illustrated, { from: mailbox });
});

test.each([
  "Directory:",
  "The selected contact is shown below.",
  "Hier sind ihre Kontaktdaten.",
  "Vous trouverez ses coordonnées ci-dessous.",
  "以下是对方的联系方式。",
  "担当者の連絡先は以下のとおりです。",
])("keeps the illustrated card under the referral %s", (intro) => {
  assertAuthored(`${intro}\n\n${illustrated}`, { from: mailbox });
});

test("operational paragraphs below a compact closing stay authored", () => {
  for (const lines of [
    [
      "Zugang Staging",
      "https://staging.prism.example",
      "Login: mira@prism.example",
    ],
    [
      "Rechnung an: office@prism.example",
      "Portal: https://prism.example/upload",
    ],
    ["Merci de me rappeler au", "+33 1 00 00 00 01", mailbox],
    ["بيانات الحساب للتحويل", "IBAN DE02 1234 5678", mailbox, phone],
    ["ご連絡は下記までお願いします", "+81 3 0000 0000", mailbox],
    ["Vorgang: +49 123 456789", mailbox],
  ]) {
    const source = [prose, "", "Viele Grüße", "Mira", "", ...lines].join("\n");
    assertAuthored(source);
  }
});

const legalCard = (contact: string) =>
  [logo, name, contact, phone, "Mentions légales"].join("\n");

test("an unmarked legal card records that only the sender supports its classification", () => {
  const opening = `${prose}\n\n`;
  const footer = legalCard(mailbox);
  const { children } = parseEmailBody(opening + footer, { from: mailbox });

  assert.deepEqual(
    children.map(({ type, value, signatureEvidence }) => [
      type,
      value,
      signatureEvidence,
    ]),
    [
      ["message", opening, undefined],
      ["signature", footer, "sender"],
    ]
  );
});

test.each([
  { contact: mailbox, label: "missing sender" },
  { contact: mailbox, from: "desk@prism.example", label: "different sender" },
])("shows an unmarked legal card with $label", ({ from, contact }) => {
  assertShown(`${prose}\n\n${legalCard(contact)}`, { from });
});

test.each([
  {
    contact: "[mira@prism.example](mailto:other@prism.example)",
    from: mailbox,
    label: "different mailto destination",
  },
  {
    contact: "[mira@prism.example](https://prism.example/account)",
    from: mailbox,
    label: "mailbox label on a web link",
  },
])("keeps an unmarked legal card authored with $label", ({ from, contact }) => {
  assertAuthored(`${prose}\n\n${legalCard(contact)}`, { from });
});

test("a contact card supplied as an inline answer remains authored", () => {
  const reply = [
    "Confirmed.",
    "",
    "Best regards,",
    "Robin Lane",
    "robin@example.test",
    "+1 202 555 0148",
  ].join("\n");

  const source = [
    "> Who will meet us?",
    reply,
    "> What time?",
    "Tomorrow.",
  ].join("\n");

  assertAuthored(source);

  const attributed = parseEmailBody(
    `On Monday, Iris wrote:\n${source}`
  ).children;

  assert.deepEqual(
    attributed.map(({ type }) => type),
    ["quote", "message", "quote", "message"]
  );
  assert.equal(attributed[1].value.trimEnd(), reply);
});
