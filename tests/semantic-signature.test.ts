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
    assert.deepEqual(
      parseEmailBody(body + footer, { senderAddress: mailbox }).children.map(
        ({ type, value }) => [type, value]
      ),
      [
        ["message", body],
        ["signature", footer],
      ]
    );
  }
});

test.each([
  {
    body: "Nous avons reçu les relevés.",
    label: "French",
    lines: ["Cordialement,", "Élise Brume", mailbox, phone],
  },
  {
    body: "El informe está listo.",
    label: "Spanish",
    lines: ["Saludos cordiales,", "Inés Arroyo", mailbox, phone],
  },
  {
    body: "Przesyłka dotarła.",
    label: "Polish",
    lines: ["Pozdrawiam,", "Łucja Wrona", mailbox, phone],
  },
  {
    body: "样品已经寄出。",
    label: "a Chinese contact card without any closing or labels",
    lines: [logo, "林玥", "contact@prism.example", "+1 (202) 555-0147"],
  },
])("separates the footer in $label", ({ body, lines }) => {
  const message = `${body}\n\n`;
  const footer = lines.join("\n");

  assert.deepEqual(
    parseEmailBody(message + footer, {
      senderAddress: lines.includes(logo) ? "contact@prism.example" : undefined,
    }).children.map(({ type, value }) => [type, value]),
    [
      ["message", message],
      ["signature", footer],
    ]
  );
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
  assert.deepEqual(
    parseEmailBody(literal + explicit).children.map(({ type, value }) => [
      type,
      value,
    ]),
    [
      ["message", literal],
      ["signature", explicit],
    ]
  );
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

test("recognizes compact names in uncased scripts using the same two contact channels", () => {
  for (const person of ["هالة سالم", "मीरा कपूर"]) {
    const body = "✓\n\n";
    const footer = [logo, person, mailbox, "+1 (202) 555-0147"].join("\n");
    assert.deepEqual(
      parseEmailBody(body + footer, { senderAddress: mailbox }).children.map(
        ({ value }) => value
      ),
      [body, footer]
    );
  }
});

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
      senderAddress: mailbox,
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

test("legal headings stay with a sender-matched contact card in several languages", () => {
  for (const heading of [
    "Impressum",
    "AGB",
    "Haftungsausschluss",
    "Mentions légales",
    "Aviso legal",
    "Nota prawna",
  ]) {
    const footer = [...card, heading].join("\n");

    const sections = parseEmailBody(`${prose}\n\n${footer}`, {
      senderAddress: mailbox,
    }).children;

    assert.deepEqual(
      sections.map(({ type, value }) => [type, value.trim()]),
      [
        ["message", prose],
        ["signature", footer],
      ]
    );
    const referral = `Here are their contact details.\n\n${footer}`;
    assert.deepEqual(
      parseEmailBody(referral).children.map(({ value }) => value),
      [referral]
    );
  }
});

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

  assert.deepEqual(
    parseEmailBody(body).children.map(({ type, value }) => [type, value]),
    [["message", body]]
  );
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

    const sections = parseEmailBody(message + footer, {
      senderAddress: mailbox,
    }).children;

    assert.deepEqual(
      sections.map(({ type, value }) => [type, value]),
      [
        ["message", message],
        ["signature", footer],
      ]
    );
    const directory = `Directory:\r\n\r\n${footer}`;
    assert.deepEqual(
      parseEmailBody(directory).children.map(({ type }) => type),
      ["message"]
    );
  }
});

test("ornamental breaks, fiscal numbers and gallery links cannot prove a second contact channel", () => {
  for (const tail of [
    "☎ 12-04",
    "Order: 123456789012",
    "VAT ID: AB123456789",
    "☎ +12345678901234567",
    "☛ Please send the draft to Mira",
    "🌐 https://prism.example/gallery",
    "🌐 https://prism.example/mira@prism.example",
    "Please reply to mira@prism.example",
    "Please email mira@prism.example",
    "Use tel:+12025550129 tomorrow",
    "https://prism.example/?tel:+12025550129",
  ]) {
    const body = [
      prose,
      "",
      "━━━━",
      name,
      "🌐 https://prism.example",
      tail,
    ].join("\n");

    assert.deepEqual(
      parseEmailBody(body).children.map(({ type }) => type),
      ["message"],
      tail
    );
  }
});

test("keeps local-script mailboxes and formatted phone labels in their original spelling", () => {
  const opening = "The parcel is ready.\n\n";

  const footer = [
    "सादर",
    "मीरा कपूर",
    "✉️ संपर्क: तारा@उदाहरण.भारत",
    "**Telefon:** +49 1234 56789",
  ].join("\n");

  assert.deepEqual(
    parseEmailBody(opening + footer).children.map(({ type, value }) => [
      type,
      value,
    ]),
    [
      ["message", opening],
      ["signature", footer],
    ]
  );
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

  assert.deepEqual(
    parseEmailBody(body).children.map(({ type, value }) => [type, value]),
    [["message", body]]
  );
});

test("keeps the same illustrated card under a referral in different languages", () => {
  const personal = [
    "━━━━━━",
    "**Mira Linden** | Studio",
    "✉ mira@prism.example",
    "☎ +1 (202) 555-0147",
  ].join("\n");

  for (const intro of [
    "The selected contact is shown below.",
    "Hier sind ihre Kontaktdaten.",
    "Vous trouverez ses coordonnées ci-dessous.",
    "以下是对方的联系方式。",
    "担当者の連絡先は以下のとおりです。",
  ]) {
    const body = `${intro}\n\n${personal}`;
    assert.deepEqual(
      parseEmailBody(body).children.map(({ type, value }) => [type, value]),
      [["message", body]]
    );
  }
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
    assert.deepEqual(
      parseEmailBody(source).children.map(({ type, value }) => [type, value]),
      [["message", source]]
    );
  }
});

test("a contact card needs the sender's mailbox even when it contains a legal notice", () => {
  for (const link of [
    mailbox,
    "[mira@prism.example](mailto:other@prism.example)",
    "[mira@prism.example](https://prism.example/account)",
  ]) {
    const footer = [logo, name, link, phone, "Mentions légales"].join("\n");
    const body = `${prose}\n\n${footer}`;

    for (const senderAddress of [undefined, "desk@prism.example", mailbox]) {
      const expected =
        senderAddress === mailbox && link === mailbox
          ? ["message", "signature"]
          : ["message"];

      assert.deepEqual(
        parseEmailBody(body, { senderAddress }).children.map(
          ({ type }) => type
        ),
        expected
      );
    }
  }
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

  assert.deepEqual(
    parseEmailBody(source).children.map(({ type, value }) => [type, value]),
    [["message", source]]
  );

  const attributed = parseEmailBody(
    `On Monday, Iris wrote:\n${source}`
  ).children;

  assert.deepEqual(
    attributed.map(({ type }) => type),
    ["quote", "message", "quote", "message"]
  );
  assert.equal(attributed[1].value.trimEnd(), reply);
});
