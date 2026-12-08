import assert from "node:assert/strict";

import { test } from "vitest";

import { parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";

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
  assert.deepEqual(parseEmailBody(source).children, [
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
    assert.deepEqual(parts(source, { from: other }), [
      ["message", `${opening + footer}\n\n`],
      ["quote", history],
    ]);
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
  assertAuthored(opening + footer);
  assertAuthored(opening + footer, { from: "different@prism.example" });
  const request = "Please enter 47321 in your spreadsheet";
  assertAuthored(opening + footer.replace(address, request), { from: mailbox });
});

test("a descriptive campaign note below a sender's card belongs to the signature", () => {
  const opening = "Could you send the dimensions?\n\n";

  const footer = [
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

  const history = "On Monday, Robin wrote:\n> Is the box ready?";

  for (const note of [
    "\\#perDuWeek (perDuWeek) ist eine Mitarbeiter-Initiative, um Kollegen und Partnern das „Du“ anzubieten. Details unter [Per Du Week](https://week.example/)",
    "**#CedarWeek** is our employee initiative for shorter meetings. Details at [Cedar Week](https://prism.example/week).",
  ]) {
    const signature = `${footer}\n\n${note}\n\n`;

    assert.deepEqual(
      parts(`${opening}${signature}${history}`, { from: mailbox }),
      [
        ["message", opening],
        ["signature", signature],
        ["quote", history],
      ]
    );
    assertAuthored(`${opening}${footer}\n\n${note}`);
  }

  for (const request of [
    "\\#CedarWeek Bitte melden Sie sich bis Freitag an.",
    "\\#CedarWeek Melden Sie sich bis Freitag an.",
    "\\#CedarWeek Kommen Sie am Freitag vorbei?",
    "\\#CedarWeek Kindly confirm the meeting.",
  ]) {
    const source = `${opening}${footer}\n\n${request}\n\n${history}`;
    const [type, value] = parts(source, { from: mailbox }).at(-2) ?? [];

    assert.deepEqual([type, value?.trim()], ["message", request]);
  }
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
  assertSigned(literal, explicit);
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
  "Order: 123456789012",
  "VAT ID: AB123456789",
  "☎ +12345678901234567",
  "☛ Please send the draft to Mira",
  "🌐 https://prism.example/gallery",
  "🌐 https://prism.example/mira@prism.example",
  "Please reply to mira@prism.example",
  "Use tel:+12025550129 tomorrow",
  "https://prism.example/?tel:+12025550129",
])("does not mistake %s for a second contact channel", (tail) => {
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
