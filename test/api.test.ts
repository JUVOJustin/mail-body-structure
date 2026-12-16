import { describe, expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import {
  htmlMailStructure,
  htmlMailText,
  htmlToText,
  parseHtmlEmailBody,
  plainMailText,
} from "../src/html.ts";
import {
  alignMailStructure,
  annotateMailBody,
  comparable,
  createMailThreads,
  markTextSignature,
  parseEmailBody,
  quotedContentLines,
  singleSignatureSeparator,
  startsWithHistory,
  stripMailAnnotations,
} from "../src/index.ts";
import type {
  MailSection,
  MailStructure,
  ParseOptions,
  ThreadMessage,
} from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";
import { historyDepth } from "../src/quoted-evidence.ts";
import { textChecksum } from "../src/structure.ts";
import {
  hiddenText,
  inFormat,
  isSignature,
  layoutHidesNothing,
  shown,
} from "./sections.test-utils.ts";
import {
  evidenceProblems,
  flat,
  quotedMails,
  treeProblems,
} from "./tree.test-utils.ts";

interface Span {
  start: number;
  end: number;
  value: string;
}

const tilingProblems = (source: string, spans: readonly Span[]) => {
  const problems: string[] = [];
  let next = 0;

  for (const { end, start, value } of spans) {
    if (start !== next || source.slice(start, end) !== value) {
      problems.push(`${start}-${end}`);
    }

    next = end;
  }

  if (next !== source.length) {
    problems.push(`ends at ${next} of ${source.length}`);
  }

  return problems;
};

const kinds = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type }) => type);

const values = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

const messageText = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter(({ type }) => type === "message")
    .map(({ value }) => value)
    .join("");

const mailsOf = (section?: MailSection) => section?.quoted ?? [];

const ada = "ada.lind@quarry.example";

const withoutSignature = (_: string[], sectionKinds: string[]) =>
  !sectionKinds.includes("signature");

const threadOf = (messages: readonly Partial<ThreadMessage>[]) =>
  createMailThreads(
    messages.map((message, at) => ({
      author: "Ada Lind",
      body: "",
      from: ada,
      id: String(at),
      ...message,
    }))
  ).get(String(messages.length - 1));

const forwarded = (text: string) => {
  const lines = text.split("\n");

  return {
    checksum: textChecksum(text),
    ranges: [
      {
        end: lines.length,
        kind: "forward",
        source: "outlook-header",
        start: lines.findIndex((line) => line.startsWith("**Von:**")),
      },
    ],
    version: 1,
  } satisfies MailStructure;
};

const quoteRows = (text: string) =>
  text
    .split("\n")
    .map((row) => (row ? `> ${row}` : ">"))
    .join("\n");

const wrote = (who: string, day: number) =>
  `On Mon, ${day} Mar 2025 at 09:12, ${who} wrote:`;

const signatures = (children: readonly MailSection[]) =>
  quotedMails(children).flatMap((mail) =>
    mail.children
      .filter(({ type }) => type === "signature")
      .map(({ signatureEvidence }) => [
        mail.header?.from?.mailbox ?? mail.header?.from?.name,
        signatureEvidence ?? "none",
      ])
  );

const outlook = (sender: string, subject: string) => [
  `**Von:** ${sender}`,
  "**Gesendet:** Dienstag, 4. März 2025 09:12",
  "**An:** Kiln Desk <desk@kiln.example>",
  `**Betreff:** ${subject}`,
  "",
];

const headerChain = (count: number) =>
  Array.from({ length: count }, (_, i) => [
    ...outlook(`Sender ${i + 1} <sender${i + 1}@harbor.example>`, "AW: Tor"),
    `Text ${i + 1}.`,
    "",
  ]).flat();

const deepest = (children: readonly MailSection[]) =>
  Math.max(0, ...quotedMails(children).map(({ depth }) => depth));

const rowsOf = (sections: readonly MailSection[], depth = 0) =>
  sections.flatMap(({ signatureEvidence, type, value }) =>
    type === "quote"
      ? []
      : [
          [
            type,
            signatureEvidence,
            value
              .split("\n")
              .map((row) =>
                row.replace(new RegExp(`^(?:> ?){0,${depth}}`, "u"), "")
              )
              .filter((row) => row.trim()),
          ],
        ]
  );

const gmailForward = (above: string, mail: string) =>
  `${above}---------- Forwarded message ---------\nFrom: Ada Lind <ada.lind@quarry.example>\nDate: Mon, 3 Mar 2025 at 09:12\nSubject: Pump\nTo: Pip Ward <pip.ward@harbor.example>\n\n\n${mail}`;

const outlookForward = (above: string, mail: string) =>
  `${above}**Von:** Ada Lind <ada.lind@quarry.example>\n**Gesendet:** Montag, 3. März 2025 09:12\n**An:** Pip Ward <pip.ward@harbor.example>\n**Betreff:** WG: Pump\n\n${mail}`;

const trimmedSections = (text: string, structure?: MailStructure) =>
  parseEmailBody(text, { structure }).children.map(({ type, value }) => [
    type,
    value.trim(),
  ]);

const messageValues = (text: string, structure?: MailStructure) =>
  parseEmailBody(text, { structure })
    .children.filter(({ type }) => type === "message")
    .map(({ value }) => value.trim())
    .join("\n");

const allowSplit = () => true;

const vetoSplit = () => false;

describe("source ranges", () => {
  const spanRows = [
    "The moon dial is ready 🌘.",
    "On Tuesday, Finch wrote:",
    "> Which needle turns?",
    "The copper one.",
    "-- ",
    "Night observatory",
  ];

  test.each(["\r\n", "\n"])(
    "a document keeps the exact span of every reply, quote and signature (%j)",
    (newline) => {
      const source = spanRows.join(newline) + newline;
      const document = parseEmailBody(source);

      expect(document.type).toBe("document");
      expect(document.children.map(({ type, value }) => [type, value])).toEqual(
        [
          ["message", spanRows[0] + newline],
          ["quote", [spanRows[1], spanRows[2], ""].join(newline)],
          ["message", spanRows[3] + newline],
          ["signature", [spanRows[4], spanRows[5], ""].join(newline)],
        ]
      );
      expect(tilingProblems(source, document.children)).toEqual([]);
    }
  );

  test("an empty body has an addressable authored section", () => {
    expect(parseEmailBody("")).toEqual({
      children: [{ end: 0, start: 0, type: "message", value: "" }],
      type: "document",
    });
  });

  test("formatted Outlook headers keep the separator and the UTF-16 spans", () => {
    const authored = "Crème brûlée 🌗\r\n";

    const history =
      "---\r\n\r\n**Fr\\om**: Iris\r\n[Sent](https://example.org): Monday\r\nPhotograph attached.";

    expect(flat(parseEmailBody(authored + history).children)).toEqual([
      { end: authored.length, start: 0, type: "message", value: authored },
      {
        end: authored.length + history.length,
        start: authored.length,
        type: "quote",
        value: history,
      },
    ]);
  });

  test("a spaced contact signature before history keeps the UTF-16 boundaries", () => {
    const message =
      "Die Messung am grünen Prisma ist abgeschlossen 🟢.\r\n\r\n";

    const signature = `${[
      "Gruß",
      "Mira Linden",
      "Field Engineer",
      "Prism Supply Ltd",
      "mira@prism.example",
      "Phone: +1 (202) 555-0147",
      "https://prism.example",
      "Registered office: Willow Quay",
      "Confidential correspondence.",
    ].join("\r\n\r\n")}\r\n\r\n`;

    const quoted = "On Friday, Iris wrote:\r\n> Is the gauge ready?";
    const source = message + signature + quoted;

    expect(flat(parseEmailBody(source).children)).toEqual([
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

  test.each([
    [
      "French",
      "Bonjour Léa,\n\nLes panneaux sont bien arrivés ce matin. Il manque deux attaches dans le petit colis. Pourriez-vous les joindre à la prochaine livraison ?",
      "Bien cordialement,\nCamille Vernier\nCoordination des ateliers\ncamille@argile.example\n+33 1 00 00 00 00",
    ],
    [
      "Arabic",
      "الأستاذة هدى المحترمة،\n\nالسلام عليكم. وصلتنا الصناديق الثلاثة صباح اليوم. يمكن للسائق استلام العبوات الفارغة من البوابة الشرقية بعد الساعة الثانية. هل يناسبكم هذا الموعد؟",
      "مع أطيب التحيات،\nريم نوار\nمسؤولة المختبر\nreem@nada.example\n+966 11 000 0000",
    ],
    [
      "Japanese",
      "森先生\n\nお世話になっております。計測室の水野です。来月の機材貸出について、木曜の午前に十五分ほどご相談できますでしょうか。午後でしたら三時以降に伺えます。",
      "よろしくお願いいたします。\n水野 澪\n計測室\nmizuno@aoba.example\n+81 3 0000 0000",
    ],
  ])("a signed %s letter keeps exact offsets", (_, body, signature) => {
    const authored = `${body}\n\n`;
    const source = authored + signature;

    expect(
      parseEmailBody(source).children.map(({ end, start, type, value }) => ({
        end,
        start,
        type,
        value,
      }))
    ).toEqual([
      { end: authored.length, start: 0, type: "message", value: authored },
      {
        end: source.length,
        start: authored.length,
        type: "signature",
        value: signature,
      },
    ]);
  });

  const chainRows = [
    "Thanks, Friday it is 🌗.",
    "",
    "Ada",
    "",
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip.ward@harbor.example> wrote:",
    "> Is Friday fine? 🌗",
    ">",
    "> Pip Ward",
    "> Harbor Ltd",
    "> +49 40 555 0199",
    "> pip.ward@harbor.example",
    ">",
    "> Am 03.03.2025 um 17:01 schrieb Ada Lind <ada.lind@quarry.example>:",
    ">> The valve is fixed.",
    ">>",
    ">> -- ",
    ">> Ada Lind",
    ">> Quarry Tools",
    "",
  ];

  test.each(["\n", "\r\n"])(
    "a reply chain nests with header fields and UTF-16 offsets (%j)",
    (ending) => {
      const body = chainRows.join(ending);
      const { children } = parseEmailBody(body, { from: ada });

      const at = (row: number) =>
        chainRows.slice(0, row).join(ending).length + ending.length;

      expect(treeProblems(body, children)).toEqual([]);
      expect(children.map(({ type }) => type)).toEqual(["message", "quote"]);

      const [pip, ...rest] = mailsOf(children[1]);

      expect(rest).toEqual([]);
      expect(pip.continues).toBeUndefined();
      expect(pip).toMatchObject({
        depth: 1,
        end: body.length,
        kind: "history",
        quoteDepth: 1,
        start: children[1].start,
        type: "mail",
      });
      expect(pip.header).toEqual({
        date: "Tue, 4 Mar 2025 at 09:12",
        end: at(5),
        format: "attribution",
        from: { mailbox: "pip.ward@harbor.example", name: "Pip Ward" },
        start: children[1].start,
      });
      expect(body.slice(pip.header?.start, pip.header?.end).trim()).toBe(
        chainRows[4]
      );
      expect(
        pip.children.map(({ signatureEvidence, start, type }) => [
          type,
          start,
          signatureEvidence,
        ])
      ).toEqual([
        ["message", at(5), undefined],
        ["signature", at(7), "sender"],
        ["quote", at(12), undefined],
      ]);

      const [older] = mailsOf(pip.children[2]);

      expect(older).toMatchObject({ depth: 2, quoteDepth: 2, start: at(12) });
      expect(older.header).toMatchObject({
        date: "03.03.2025 um 17:01",
        end: at(13),
        from: { mailbox: ada, name: "Ada Lind" },
      });
      expect(older.children.map(({ type, value }) => [type, value])).toEqual([
        ["message", `>> The valve is fixed.${ending}>>${ending}`],
        [
          "signature",
          `>> -- ${ending}>> Ada Lind${ending}>> Quarry Tools${ending}`,
        ],
      ]);
    }
  );
});

describe("text conventions", () => {
  test.each([
    ["  \n\t", true],
    ["\n   On Monday, Iris wrote:\n> Ready?", true],
    ["\n-----Original Message-----\nFrom: Iris", true],
    ["\nThanks again.", false],
  ])("startsWithHistory(%j) is %s", (text, expected) => {
    expect(startsWithHistory(text)).toBe(expected);
  });

  const unsigned = "Danke.\n\nMira Linden\nmira@prism.example\n\n> Alte Frage?";

  test.each([
    [
      unsigned,
      "Mira Linden\nmira@prism.example",
      "Danke.\n\n-- \nMira Linden\nmira@prism.example\n\n> Alte Frage?",
    ],
    [unsigned, "Al", unsigned],
    [unsigned, "Someone Else", unsigned],
    [`Danke.\n-- \n${unsigned}`, "Mira Linden", `Danke.\n-- \n${unsigned}`],
  ])(
    "markTextSignature inserts a delimiter only before a matching first line: %j, %j",
    (text, signature, expected) => {
      expect(markTextSignature(text, signature)).toBe(expected);
    }
  );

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

  test.each(["\n", "\r\n", "\r"])(
    "only adjacent unindented signature separators collapse (%j)",
    (newline) => {
      const prefix = ["Hello.", "-- ", "  ", ""].join(newline);
      const indented = `${prefix} --${newline}Indented example`;
      const signature = ["-- ", "Workshop"].join(newline);

      expect(singleSignatureSeparator(indented)).toBe(indented);
      expect(singleSignatureSeparator(prefix + signature)).toBe(
        `Hello.${newline}${signature}`
      );
    }
  );
});

describe("callbacks", () => {
  test.each([
    [vetoSplit, ["message"]],
    [allowSplit, ["message", "quote"]],
  ] as const)(
    "a format adapter can veto a boundary that would split its block (%#)",
    (canSplit, expected) => {
      expect(
        kinds("Passt.\n\nOn Monday, Iris wrote:\n> Is the gauge ready?", {
          canSplit,
        })
      ).toEqual(expected);
    }
  );

  test.each([
    "The valve is fixed.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n\nOn Monday, Tom wrote:\n> Is the delivery there?\n",
    "The delivery is still missing.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n\nOn Monday, Tom wrote:\n> Is the delivery there?\n",
  ])(
    "canSplit is asked once, and once more about the earlier split after a veto: %j",
    (source) => {
      const asked = (verdict: (kinds: readonly string[]) => boolean) => {
        let calls = 0;

        const types = parseEmailBody(source, {
          canSplit: (_, sectionKinds) => {
            calls += 1;

            return verdict(sectionKinds);
          },
          from: ada,
        }).children.map(({ type }) => type);

        return { calls, types };
      };

      expect(kinds(source, { from: ada })).toEqual([
        "message",
        "signature",
        "quote",
      ]);
      expect(asked(() => true)).toEqual({
        calls: 1,
        types: ["message", "signature", "quote"],
      });
      expect(
        asked((sectionKinds) => !sectionKinds.includes("signature"))
      ).toEqual({ calls: 2, types: ["message", "quote"] });
      expect(
        parseEmailBody(source, { canSplit: withoutSignature, from: ada })
      ).toEqual(
        parseEmailBody(source, {
          canSplit: withoutSignature,
          from: ada,
          layout: false,
        })
      );
    }
  );

  test("footer images named by the adapter stay part of the card", () => {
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

    expect(values(source, { layout: false })).toEqual([["message", source]]);
    expect(layoutHidesNothing(source)).toBe(true);
    expect(values(source, { isFooterImage: (line) => line === logo })).toEqual([
      ["message", intro],
      ["signature", card],
    ]);
  });

  test("the footer adapter sees authored rows only, not quoted signatures", () => {
    const body = [
      "Answer one.",
      "On Friday, Iris wrote:",
      "> -- ",
      "> Sent from my iPhone",
      "Here is the second answer.",
      "> Another question",
      "Final answer.",
    ].join("\n");

    const scanned: string[] = [];

    const types = kinds(body, {
      isFooterImage: (line) => {
        scanned.push(line);

        return false;
      },
    });

    expect(scanned).toEqual([
      "Answer one.",
      "Here is the second answer.",
      "Final answer.",
    ]);
    expect(types).toEqual(["message", "quote", "message", "quote", "message"]);
  });

  describe("contactExtensionEnd", () => {
    const sender = "l.vogel@hafenwerk.example";
    const request = "Bitte prüfen Sie den Export.\n\n";

    const card = [
      "Mit freundlichen Grüßen",
      "",
      "Lena Vogel",
      " Projektleitung IT",
      "",
      "![logo.png](cid:logo)",
      "",
      "Hafenwerk GmbH &amp; Co. KG",
      "",
      "Kaistraße 12",
      "",
      "D-12345 Northport/Westhafen",
      "",
      "Germany",
      "",
      " [www.hafenwerk.example](<https://www.hafenwerk.example/>)",
      "",
      "Fon: +49 40 5550 1010",
      "",
      ` [${sender}](<mailto:${sender}>)`,
      "",
    ].join("\n");

    const legalBlock = [
      "------------------------------------------------------------",
      " **Hafenwerk GmbH &amp; Co. KG**",
      " Kommanditgesellschaft Sitz Northport, Amtsgericht Northport, HRA 12345",
      " Geschäftsführer: Max Beispiel, Erika Muster",
      "",
    ].join("\n");

    const terms = [
      "-- ",
      "",
      " ------------------------------------------------------------",
      "",
      "*Bitte beachten Sie unsere* [*Allgemeinen Verkaufsbedingungen*](<https://www.hafenwerk.example/agb>)",
      " *Please refer to our* [*Terms and Conditions of Sale*](<https://www.hafenwerk.example/terms>)",
    ].join("\n");

    const history =
      "\n\nVon: Support <support@agency.example>\nGesendet: Montag, 2. März 2026 10:00\nAn: Lena Vogel\nBetreff: Export\n\nDer Export ist fertig.";

    test("a ruled legal block joins the card when an extension stops at its rule", () => {
      const source = `${request}${card}\n${legalBlock}\n${terms}${history}`;

      expect(
        messageText(source, {
          contactExtensionEnd: (lines, start) =>
            /^-{5,}$/u.test(lines[start].trim()) ? start : undefined,
          from: sender,
        })
      ).toBe(request);
    });

    test("an extension can carry a confirmed card past its last contact", () => {
      const notice = "Ein interner Vermerk ohne Kontaktdaten";
      const source = `${request}${card}${notice}\n`;
      const at = source.split("\n").indexOf(notice);

      expect(
        messageText(source, {
          contactExtensionEnd: (_, start) =>
            start === at ? at + 1 : undefined,
          from: sender,
        })
      ).toBe(request);
    });
  });

  test("callbacks and the thread of the caller see the message only", () => {
    const body = [
      "Friday is fine.",
      "",
      "Ada Lind",
      "Quarry Tools",
      "",
      "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
      "> Is Friday fine?",
      ">",
      "> Kind regards",
      "> Pip Ward",
      "> Harbor Ltd",
      "> +49 40 555 0199",
      "> ![logo](https://harbor.example/logo.png)",
    ].join("\n");

    const calls = (nested: boolean) => {
      const seen: unknown[] = [];

      const { children } = parseEmailBody(body, {
        canSplit: (lines, sectionKinds) => {
          seen.push(["canSplit", lines.length, sectionKinds.join(",")]);

          return true;
        },
        contactExtensionEnd: (lines, start) => {
          seen.push(["contactExtensionEnd", lines.length, start]);
        },
        from: ada,
        history: { nested },
        isFooterImage: (line) => {
          seen.push(["isFooterImage", line]);

          return false;
        },
      });

      return { children, seen };
    };

    const on = calls(true);
    const off = calls(false);

    expect(on.seen).toEqual(off.seen);
    expect(flat(on.children)).toEqual(off.children);
    expect(quotedMails(on.children)).toHaveLength(1);
    expect(JSON.stringify(on.seen)).not.toContain("harbor.example");
  });

  describe("refineQuotedFooter on a delivered Outlook copy", () => {
    const intro = "My comments are below.";

    const questions = [
      "Which colours do you prefer?",
      "Can we print in colour?",
      "Is the cover ready?",
      "When should the proof arrive?",
    ];

    const header = [
      "From: Lee &lt;lee@studio.example&gt;",
      "Sent: Friday",
      "Subject: Re: Prints",
    ];

    const tip =
      'You don’t often get email from lee@studio.example. <a href="https://aka.ms/LearnAboutSenderIdentification">Learn why this is important</a>';

    const policy = '<a href="https://studio.example/privacy">Details</a>';

    const contact = [
      "Orchid Print GmbH",
      "Telefon: +49 30 555 0111",
      "E-Mail: desk@studio.example",
    ];

    const numbers = ["Tax ID: 12343226", "HRB 4321"];

    const fields = [
      "Vertreten durch Alex Gray",
      "Marktstr. 17",
      "12345 Nordstadt",
    ];

    const sent = [...questions, "-- ", ...contact, ...fields, ...numbers];

    const details = [
      "Vertreten durch: Alex Gray (Geschäftsführer)",
      "Marktstraße 17",
      "12345 Nordstadt, Deutschland",
    ];

    const en = [
      "<b>Privacy information</b>",
      `We process your personal data to answer enquiries under Art. 6 GDPR. ${policy}.`,
    ];

    const de = [
      "<b>Datenschutzinformationen</b>",
      `Zur Bearbeitung Ihrer Nachricht verarbeiten wir Ihre personenbezogenen Daten auf Grundlage von Art. 6 DSGVO. ${policy}.`,
    ];

    const gateway = [...contact, ...details, numbers.join(" - "), ...de, ...en];

    const compare = (prior: string[], copy: string[], older = "") => {
      const body = htmlMailMarkdown(
        [intro, ...header, ...copy].map((line) => `<p>${line}</p>`).join("")
      );

      const thread = createMailThreads([
        { author: "Kim", body: older, id: "older" },
        {
          author: "Lee",
          body: prior.join("\n"),
          from: "lee@studio.example",
          id: "sent",
        },
        { author: "Kim", body, id: "reply" },
      ]).get("reply");

      let refined = false;

      const parts = parseEmailBody(body, {
        refineQuotedFooter: () => {
          refined = true;
        },
        thread,
      }).children;

      const answer = parts
        .filter((part) => part.type === "message")
        .map((part) => part.value.trim())
        .join("\n");

      return { answer, body, parts, refined };
    };

    test.each([
      [gateway],
      [[...contact, ...numbers, ...en]],
      [
        [
          ...contact,
          numbers.join(" | "),
          en[0],
          en[1].replace("GDPR. ", "GDPR. For details, please consult our "),
        ],
      ],
      [[...contact, numbers.toReversed().join(" | "), ...en]],
      [
        [
          contact[0],
          ...details,
          contact[2],
          contact[1],
          numbers.join(" · "),
          ...de,
        ],
      ],
    ])(
      "alternate layouts of the same card stay inside the matched mail, which needs no refining (%#)",
      (extra) => {
        const { answer, body, parts, refined } = compare(sent, [
          tip,
          ...sent,
          ...extra,
        ]);

        expect(parts.map((part) => part.value).join("")).toBe(body);
        expect(answer).toBe(intro);
        expect(parts.map((part) => part.type)).toEqual(["message", "quote"]);
        expect(parts[1].quoted?.map((mail) => mail.messageId)).toEqual([
          "sent",
        ]);
        expect(refined).toBe(false);

        const reply = sent.toSpliced(2, 0, "Yes");

        expect(
          compare(sent, [...reply, ...extra, "No"], "Yes\nNo").answer
        ).toBe(`${intro}\nYes\nNo`);
      }
    );
  });
});

describe("threads", () => {
  test("indexing keeps escapes and normalizes every occurrence with its own callback", () => {
    const calls: string[] = [];

    const threads = createMailThreads(
      ["one", "two"].map((id) => ({
        author: "Robin",
        body: "Robin \\ \r\n\r\n> [**Robin**](https://robin.example)",
        id,
        normalizeLine: (line: string) => {
          calls.push(line);

          return line || id;
        },
      }))
    );

    expect(threads.get("two")?.index.lines).toEqual([
      ["robin", "one", "robin"],
      ["robin", "two", "robin"],
    ]);
    expect(calls).toHaveLength(6);
  });

  describe("what the caller changes after building the threads does not count", () => {
    const card =
      "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

    const current = `The valve is fixed.\n\n${card}Gate Code Changed\n`;

    const mails = () => {
      const earlier = `The pump is ready.\n\n${card}Gate Code Changed\n`;

      return [
        {
          author: "Ada Lind",
          body: earlier,
          from: ada,
          id: "1",
          structure: {
            checksum: textChecksum(earlier),
            ranges: [
              {
                end: 11,
                kind: "signature",
                source: "signature-container",
                start: 2,
              },
            ],
            version: 1,
          },
        },
        { author: "Ada Lind", body: current, from: ada, id: "2" },
      ] satisfies ThreadMessage[];
    };

    test.each<[string, (messages: ThreadMessage[]) => void]>([
      [
        "the order",
        (messages) => {
          messages.push(messages.shift() ?? messages[0]);
        },
      ],
      [
        "a body",
        ([first]) => {
          first.body = current;
        },
      ],
      [
        "the client markup evidence",
        ([first]) => {
          first.structure?.ranges.splice(0);
        },
      ],
      [
        "a range of it",
        ([first]) => {
          Object.assign(first.structure?.ranges[0] ?? {}, { end: 99 });
        },
      ],
    ])("%s", (_, change) => {
      const messages: ThreadMessage[] = mails();
      const threads = createMailThreads(messages);

      change(messages);

      expect(hiddenText(current, { thread: threads.get("2") })).toEqual([]);
    });
  });

  describe("HTML compares what its text does not spell", () => {
    const opening = "The valve is fixed.\n\n";

    const card =
      "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

    test("a link target in the text of an HTML mail", () => {
      const linked = `${card}[LinkedIn](https://www.linkedin.example/in/ada)\n`;
      const value = inFormat("html", `${opening}${linked}`);

      const thread = threadOf([
        { body: `The pump is ready.\n\n${linked}` },
        { body: parseHtmlEmailBody(value).text },
      ]);

      const hidden = (source: string) =>
        parseHtmlEmailBody(source, { thread })
          .document.children.filter((section) => !shown(section))
          .map((section) => section.value)
          .join("");

      expect(hidden(value)).toContain("LinkedIn");

      const changed = hidden(value.replace("/in/ada", "/in/tom"));

      expect(changed).toContain("Mill Lane 12");
      expect(changed).not.toContain("LinkedIn");
    });

    test("an image in a rich signature", () => {
      const thread = threadOf([
        { body: `The pump is ready.\n\n${card}` },
        { body: `${opening}${card}` },
      ]);

      const quote = (value: string) =>
        renderMailBody(
          quoteMailBody(parseMailBody({ format: "html", value }, { thread }))
        );

      const image =
        '<img src="https://quarry.example/new.png" width="90" height="30">';

      expect(quote(inFormat("html", `${opening}${card}`))).not.toContain(
        "Mill Lane 12"
      );
      expect(
        quote(
          inFormat("html", `${opening}${card}`).replace(
            "Mill Lane",
            `${image}<br>Mill Lane`
          )
        )
      ).toContain("new.png");
    });
  });

  describe("forward rules and the conversation", () => {
    const note = "Please handle this.\n\nKind regards\nWren Holt\n";

    const header = [
      "**Von:** Pip Ward <pip@harbor.example>",
      "**Gesendet:** Montag, 3. März 2025 10:00",
      "**An:** Kiln Desk",
      "**Betreff:** Brennplan",
      "",
      "Der Ofen öffnet um acht.",
    ].join("\n");

    test("a rule that the text does not read as history stays as it was", () => {
      const text = `${note}\nSee the plan below.\n---\nStill open: the glaze.\n\n${header}`;

      expect(kinds(text, { structure: forwarded(text) })).toEqual(
        kinds(text.split("**Von:**")[0], { structure: undefined })
      );
    });

    test("the forward's rule ends the sender's signature for the conversation as before", () => {
      const card =
        "Kind regards\nWren Holt\nKiln Desk\n+44 20 7946 0000\nwren@kiln.example\n";

      const first = `The kiln is booked.\n\n${card}`;
      const second = `Please handle this.\n\n${card}-- \n\n${header}`;
      const from = "wren@kiln.example";

      const sections = (structure?: MailStructure) => {
        const threads = createMailThreads([
          { author: "Wren Holt", body: first, from, id: "a" },
          { author: "Wren Holt", body: second, from, id: "b", structure },
        ]);

        return ["a", "b"].map((id) =>
          parseEmailBody(id === "a" ? first : second, {
            from,
            structure: id === "b" ? structure : undefined,
            thread: threads.get(id),
          }).children.map(({ signatureEvidence, type, value }) => [
            type,
            signatureEvidence,
            value,
          ])
        );
      };

      const [, unmarked] = sections();
      const [, marked] = sections(forwarded(second));

      expect(marked.slice(0, -1)).toEqual(unmarked.slice(0, -1));
      expect(marked.at(-1)).toEqual(["message", undefined, `-- \n\n${header}`]);
      expect(unmarked.at(-1)?.[0]).toBe("quote");
    });
  });
});

describe("quoted mails and the messages of a thread", () => {
  const person = "Ada Lind <ada.lind@quarry.example>";

  describe("messageId links", () => {
    const signed =
      "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

    const reply = `Thanks, that works.\n\n${signed}\nOn Mon, 3 Mar 2025 at 09:12, ${person} wrote:\n${quoteRows(
      `The pump is ready.\n\n${signed}`
    )}\n`;

    type Mail = Partial<ThreadMessage> & { body: string };

    const threadsOf = (mails: readonly Mail[]) =>
      createMailThreads(
        mails.map((mail, i) => ({ author: "Ada Lind", id: `m${i}`, ...mail }))
      );

    const linked = (conversation: readonly Mail[], at: number) =>
      quotedMails(
        parseEmailBody(conversation[at].body, {
          thread: threadsOf(conversation).get(`m${at}`),
        }).children
      ).map(({ messageId }) => messageId);

    test("link a quoted mail to the message that it copies", () => {
      const first = `Hello Pip,\n\ncan you send the valve by Friday?\nDo you need the drawing again?\n\n${signed}`;

      const inline = `Hello Ada,\n\nanswers below.\n\n**From:** ${person}\n**Sent:** Monday, 3 March 2025 09:12\n**To:** Pip Ward <pip.ward@harbor.example>\n**Subject:** Valve\n\nHello Pip,\n\ncan you send the valve by Friday?\nYes, it leaves on Thursday.\nDo you need the drawing again?\nNo, we still have it.\n\n${signed}`;

      const pip = "pip.ward@harbor.example";

      const thread = threadsOf([
        { body: first, from: ada },
        { author: "Pip Ward", body: inline, from: pip },
      ]).get("m1");

      const on = parseEmailBody(inline, { from: pip, thread });

      expect(
        quotedMails(on.children).map(({ messageId }) => messageId)
      ).toEqual(["m0", "m0", "m0"]);
    });

    test("link nothing without a thread, to a later message or to another sender's mail", () => {
      const original = `The pump is ready.\n\n${signed}`;

      expect(quotedMails(parseEmailBody(reply).children)[0].messageId).toBe(
        undefined
      );
      expect(
        linked(
          [
            { body: original, from: ada },
            { body: reply, from: ada },
          ],
          1
        )
      ).toEqual(["m0"]);
      expect(
        linked(
          [
            { body: reply, from: ada },
            { body: original, from: ada },
          ],
          0
        )
      ).toEqual([undefined]);
      expect(
        linked(
          [{ body: original, from: "bo.reed@quarry.example" }, { body: reply }],
          1
        )
      ).toEqual([undefined]);
      expect(
        linked(
          [
            { body: `Noted.\n\nSee below.\n\n${reply}`, from: ada },
            { body: reply, from: ada },
          ],
          1
        )
      ).toEqual([undefined]);
    });
  });

  describe("a chain of three quoted mails of two senders", () => {
    const pip = "Pip Ward <pip.ward@harbor.example>";

    const card =
      "Ada Lind\nTooling and fixtures\nHall 3, gate B\nQuarry Tools Northport\nShift A and shift C\nHRB 4711 Northport\nada.lind@quarry.example\n";

    test("reads every mail on its own without `history.evidence`", () => {
      const chained = `Thanks, Friday then.\n\n${wrote(person, 5)}\n${quoteRows(
        `The pump ships on Friday.\n\n${card}\n${wrote(pip, 4)}\n${quoteRows(
          `When does it ship?\n\n${wrote(person, 3)}\n${quoteRows(`The pump is ready.\n\n${card}`)}`
        )}`
      )}\n`;

      const alone = parseEmailBody(chained, { history: { evidence: false } });

      expect(signatures(alone.children)).toEqual([
        [ada, "layout"],
        [ada, "layout"],
      ]);
      expect(
        evidenceProblems(
          chained,
          parseEmailBody(chained).children,
          alone.children
        )
      ).toEqual([]);
    });

    test("a quoted mail that copies a message is read with the messages before it", () => {
      const first = `Hello Pip,\n\nthe pump is ready.\n\n${card}`;
      const second = "Hello Ada,\n\nwhen does it ship?\n";
      const third = `Hello Pip,\n\nthe pump ships on Friday.\n\n${card}`;

      const fourth = `Thanks, Friday then.\n\n${wrote(person, 5)}\n${quoteRows(
        `${third}\n${wrote(pip, 4)}\n${quoteRows(
          `${second}\n${wrote(person, 3)}\n${quoteRows(first)}`
        )}`
      )}\n`;

      const threads = createMailThreads(
        [first, second, third, fourth].map((text, i) => ({
          author: i % 2 ? "Pip Ward" : "Ada Lind",
          body: text,
          from: i % 2 ? "pip.ward@harbor.example" : ada,
          id: `m${i}`,
        }))
      );

      const { children } = parseEmailBody(fourth, {
        from: "pip.ward@harbor.example",
        thread: threads.get("m3"),
      });

      expect(quotedMails(children).map(({ messageId }) => messageId)).toEqual([
        "m2",
        "m1",
        "m0",
      ]);

      const [later, earlier] = signatures(children);

      expect(later).toEqual([ada, "none"]);
      expect(earlier[0]).toBe(ada);
      expect(earlier[1]).not.toBe("none");
      expect(
        parseEmailBody(third, { from: ada, thread: threads.get("m2") })
          .children.filter(({ type }) => type === "signature")
          .map(({ signatureEvidence }) => signatureEvidence)
      ).toEqual([undefined]);
    });
  });
});

describe("nested history", () => {
  test("a chain of header blocks nests one mail per block, with its fields", () => {
    const body = [
      "Passt, danke.",
      "",
      ...outlook("Pip Ward <pip@harbor.example>", "AW: Tor"),
      "Ist Freitag in Ordnung?",
      "",
      "Mit freundlichen Grüßen",
      "Pip Ward",
      "Harbor GmbH",
      "Tel.: +49 40 555 0199",
      "",
      "-----Ursprüngliche Nachricht-----",
      ...outlook("Ada Lind <ada.lind@quarry.example>", "Tor"),
      "Das Tor ist offen.",
      "",
    ].join("\n");

    const { children } = parseEmailBody(body);

    expect(treeProblems(body, children)).toEqual([]);

    const [pip] = mailsOf(children.at(-1));
    const [older] = mailsOf(pip.children.at(-1));

    expect(pip.header).toMatchObject({
      date: "Dienstag, 4. März 2025 09:12",
      format: "header",
      from: { mailbox: "pip@harbor.example" },
      subject: "AW: Tor",
      to: "Kiln Desk <desk@kiln.example>",
    });
    expect(older.header?.from?.mailbox).toBe(ada);
    expect(body.slice(older.header?.start, older.header?.end)).toBe(
      [
        "-----Ursprüngliche Nachricht-----",
        ...outlook("Ada Lind <ada.lind@quarry.example>", "Tor"),
      ].join("\n")
    );
    expect(older.quoteDepth).toBe(0);
  });

  test("a mail continues below an inline answer, without a header", () => {
    const body = [
      "See my answers below.",
      "",
      "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip.ward@harbor.example> wrote:",
      "> Is Friday fine?",
      "",
      "Yes, Friday is fine.",
      "",
      "> And is the gate open?",
      ">",
      "> Pip Ward",
      "> Harbor Ltd",
      "> +49 40 555 0199",
      "> pip.ward@harbor.example",
      "",
      "It is open until six.",
      "",
    ].join("\n");

    const { children } = parseEmailBody(body);
    const history = children.filter(({ type }) => type === "quote");

    expect(treeProblems(body, children)).toEqual([]);
    expect(history).toHaveLength(2);
    expect(mailsOf(history[0])[0].header?.format).toBe("attribution");

    const [continued] = mailsOf(history[1]);

    expect(continued).toMatchObject({
      continues: true,
      depth: 1,
      quoteDepth: 1,
    });
    expect(continued.header).toBeUndefined();
    expect(continued.children.map(({ type }) => type)).toEqual([
      "message",
      "signature",
    ]);
    expect(continued.children[1].value).toBe(
      "> Pip Ward\n> Harbor Ltd\n> +49 40 555 0199\n> pip.ward@harbor.example\n"
    );
  });

  test("a header starts at its first row, below the blank lines that open the history", () => {
    const body = [
      "Passt, danke.",
      "________________________________",
      "",
      ...outlook("Pip Ward <pip@harbor.example>", "AW: Tor"),
      "Ist Freitag in Ordnung?",
      "",
    ].join("\n");

    const { children } = parseEmailBody(body, {
      structure: {
        checksum: textChecksum(body),
        ranges: [
          { end: 9, kind: "history", source: "outlook-header", start: 2 },
        ],
        version: 1,
      },
    });

    const [mail] = mailsOf(children.at(-1));

    expect(treeProblems(body, children)).toEqual([]);
    expect(mail.start).toBe(body.indexOf("\n**Von:**"));
    expect(mail.header?.start).toBe(body.indexOf("**Von:**"));
    expect(mail.children[0].start).toBe(mail.header?.end);
    expect(stripMailAnnotations(annotateMailBody(body, children))).toBe(body);
  });

  describe("history is split down to eight levels unless the caller sets another depth", () => {
    const body = ["Passt.", "", ...headerChain(40)].join("\n");

    test.each([
      [undefined, 8],
      [1, 1],
      [2.9, 2],
      [12, 12],
      [99, 32],
      [0, 1],
      [-3, 1],
      [0.5, 1],
      [Number.NaN, 8],
      [Number.POSITIVE_INFINITY, 8],
      [Number.NEGATIVE_INFINITY, 8],
    ])("maxDepth %s splits down to %i levels", (maxDepth, levels) => {
      const { children } = parseEmailBody(body, { history: { maxDepth } });

      expect(treeProblems(body, children, 32)).toEqual([]);
      expect(deepest(children)).toBe(levels);
    });

    test("without options, and with values that are no number", () => {
      const notNumbers: (number | undefined)[] = JSON.parse(
        '["x", "4", null, {}, [], true]'
      );

      expect(deepest(parseEmailBody(body).children)).toBe(8);
      expect(notNumbers.map((value) => historyDepth(value))).toEqual([
        8, 8, 8, 8, 8, 8,
      ]);
    });

    test("history below the deepest level stays one quote", () => {
      const { children } = parseEmailBody(body, { history: { maxDepth: 2 } });
      const [first] = mailsOf(children.at(-1));
      const [second] = mailsOf(first.children.at(-1));
      const rest = second.children.at(-1);

      expect(rest).toMatchObject({ end: body.length, type: "quote" });
      expect(rest?.quoted).toBeUndefined();
      expect(rest?.value).toContain("Sender 40");
    });
  });

  test.each(["siblings", "a chain"])(
    "a body is split into at most 32 quoted mails: %s",
    (arrangement) => {
      const siblings = Array.from({ length: 50 }, (_, i) => [
        `On Tue, 4 Mar 2025 at 09:${String(i).padStart(2, "0")}, Sender ${i} <sender${i}@harbor.example> wrote:`,
        `> Text ${i}.`,
      ]).flat();

      const rows = arrangement === "siblings" ? siblings : headerChain(50);
      const body = ["Passt.", "", ...rows].join("\n");
      const { children } = parseEmailBody(body, { history: { maxDepth: 32 } });

      expect(treeProblems(body, children, 32)).toEqual([]);
      expect(quotedMails(children)).toHaveLength(32);
      expect(children.at(-1)?.end).toBe(body.length);
    }
  );

  test("a quoted mail without a mailbox in its header is read without a sender", () => {
    const message =
      "The valve is fixed.\n\nKind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada.lind@quarry.example";

    const alone = rowsOf(parseEmailBody(message).children);

    const body = [
      "Thanks.",
      "",
      "Am 03.03.2025 um 17:01 schrieb Ada Lind:",
      ...message
        .split("\n")
        .map((row) => (`> ${row}`.trimEnd() === ">" ? ">" : `> ${row}`)),
    ].join("\n");

    const mail = quotedMails(parseEmailBody(body, { from: ada }).children).at(
      -1
    );

    expect(mail?.header?.from).toEqual({ name: "Ada Lind" });
    expect(rowsOf(mail?.children ?? [], 1)).toEqual(alone);
  });

  test("formatted bodies and HTML mail hold quoted mails only where they parse sections", () => {
    const text = [
      "Friday is fine.",
      "",
      "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
      "> Is Friday fine?",
    ].join("\n");

    expect(
      JSON.stringify(parseMailBody({ format: "text", value: text }))
    ).not.toContain('"quoted"');

    const html =
      '<div>Friday is fine.</div><div class="gmail_quote"><div class="gmail_attr">On Tue, 4 Mar 2025 at 09:12, Pip Ward &lt;pip@harbor.example&gt; wrote:</div><blockquote class="gmail_quote"><div>Is Friday fine?</div><div>Kind regards</div><div>Pip Ward</div></blockquote></div>';

    const parsed = parseHtmlEmailBody(html);
    const off = parseHtmlEmailBody(html, { history: { nested: false } });
    const [mail] = quotedMails(parsed.document.children);

    expect(treeProblems(parsed.text, parsed.document.children)).toEqual([]);
    expect(mail.header).toMatchObject({
      format: "attribution",
      from: { mailbox: "pip@harbor.example" },
    });
    expect(flat(parsed.document.children)).toEqual(off.document.children);
  });

  describe("a forwarded mail in a message", () => {
    const pip = "pip.ward@harbor.example";

    const card =
      "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

    const note = "Bo, see below.\n\n";
    const ready = `The pump is ready.\n\n${card}`;

    const additive = (body: string) => {
      const { children } = parseEmailBody(body, { from: pip });

      expect(treeProblems(body, children)).toEqual([]);
      expect(flat(children)).toEqual(
        parseEmailBody(body, { from: pip, history: { nested: false } }).children
      );

      return children;
    };

    test.each([
      ["a banner", gmailForward],
      ["a header block", outlookForward],
    ])(
      "runs from below the author's note to the end, under %s",
      (_, forward) => {
        const body = forward(note, ready);
        const [mail, ...rest] = quotedMails(additive(body));

        expect(rest).toEqual([]);
        expect(mail.kind).toBe("forward");
        expect(body.slice(0, mail.start)).toBe(note);
        expect(mail.end).toBe(body.length);
        expect(mail.depth).toBe(1);
        expect(body.slice(mail.header?.end, mail.end)).toContain(ready);
      }
    );

    test("starts the section without a note and reads its header fields", () => {
      const [mail] = quotedMails(additive(gmailForward("", ready)));

      expect(mail).toMatchObject({ kind: "forward", start: 0 });
      expect(mail.header).toMatchObject({
        date: "Mon, 3 Mar 2025 at 09:12",
        format: "header",
        from: { mailbox: ada, name: "Ada Lind" },
        subject: "Pump",
      });
    });

    test("is no mail without `history.nested`", () => {
      expect(
        parseEmailBody(gmailForward(note, ready), {
          from: pip,
          history: { nested: false },
        }).children.some((section) => section.quoted)
      ).toBe(false);
    });
  });
});

describe("client markup evidence", () => {
  const request = "Can you send twelve blue jars by Friday?";

  const gmailReply = `<div dir="ltr">${request}</div><br><div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Mar 2025 at 10:00, Wren Holt &lt;wren@example.test&gt; wrote:</div><blockquote class="gmail_quote">Our kiln opens at eight.</blockquote></div>`;

  const signed = `<div>${request}</div><div><br></div><div class="gmail_signature">Wren Holt<br>Kiln Desk<br>+44 20 7946 0000</div>`;

  test("htmlMailStructure names the client markup behind every range", () => {
    expect(htmlMailStructure(gmailReply).structure.ranges).toEqual([
      expect.objectContaining({
        kind: "history",
        source: "attribution-marker",
      }),
      expect.objectContaining({ kind: "history", source: "gmail-quote" }),
    ]);
    expect(htmlMailStructure(signed).structure.ranges).toEqual([
      expect.objectContaining({
        kind: "signature",
        source: "signature-container",
      }),
    ]);
  });

  test.each([gmailReply, signed])(
    "the stored text parses like the HTML it came from: %j",
    (html) => {
      const { structure, text } = htmlMailStructure(html);

      expect(parseEmailBody(text, { structure }).children).toEqual(
        parseHtmlEmailBody(html).document.children
      );
    }
  );

  test("a structure survives JSON storage", () => {
    const { structure, text } = htmlMailStructure(gmailReply);
    const json = JSON.stringify(structure);
    const stored: MailStructure = JSON.parse(json);

    expect(trimmedSections(text, stored)).toEqual(
      trimmedSections(text, structure)
    );
  });

  test("another text ignores the structure", () => {
    const { structure, text } = htmlMailStructure(gmailReply);
    const edited = text.replace("twelve", "eleven");

    expect(trimmedSections(edited, structure)).toEqual(trimmedSections(edited));
  });

  test("alignMailStructure transfers history to a Markdown rendering of the same mail", () => {
    const { structure, text } = htmlMailStructure(gmailReply);

    const markdown = [
      `**${request}**`,
      "",
      "On Mon, 3 Mar 2025 at 10:00, Wren Holt \\<[wren@example.test](<mailto:wren@example.test>)\\> wrote:",
      "",
      "> Our kiln opens at eight.",
    ].join("\n");

    const aligned = alignMailStructure(structure, text, markdown);

    expect(aligned?.ranges.length).toBeGreaterThan(0);
    expect(aligned?.ranges.every(({ kind }) => kind === "history")).toBe(true);
    expect(messageValues(markdown, aligned)).toBe(`**${request}**`);
  });

  test("alignMailStructure transfers a signature to the plain-text alternative", () => {
    const { structure, text } = htmlMailStructure(signed);
    const plain = `${request}\n\nWren Holt\nKiln Desk\n+44 20 7946 0000`;

    expect(
      trimmedSections(plain, alignMailStructure(structure, text, plain))
    ).toEqual([
      ["message", request],
      ["signature", "Wren Holt\nKiln Desk\n+44 20 7946 0000"],
    ]);
  });

  test("a line whose words come from two ranges stays authored", () => {
    const { structure, text } = htmlMailStructure(signed);
    const joined = `${request} Wren Holt\nKiln Desk\n+44 20 7946 0000`;

    expect(
      messageValues(joined, alignMailStructure(structure, text, joined))
    ).toContain(request);
  });

  test("alignMailStructure refuses a structure that belongs to another text", () => {
    const { structure } = htmlMailStructure(signed);

    expect(alignMailStructure(structure, "Other text", request)).toBe(
      undefined
    );
  });
});

describe("stored text of HTML mail", () => {
  test.each([
    ['class="moz-signature"', "\r\n"],
    ['id="AppleMailS&#105;gnature"', "\n"],
  ])(
    "a multipart reply preview takes the plain wording and delimits the HTML-marked signature: %s",
    (marker, newline) => {
      const html = `<p>Ready to collect.</p><div ${marker}>Orchard desk<br>West shed</div><p>On Friday, Rowan wrote:</p><blockquote>Which basket?</blockquote>`;

      const lines = [
        "The green basket is ready.",
        "Orchard desk",
        "West shed",
        "On Friday, Rowan wrote:",
        "> Which basket?",
      ];

      const text = plainMailText(lines.join(newline), html);

      expect(text).toBe([lines[0], "-- ", ...lines.slice(1)].join(newline));

      const { children } = parseEmailBody(text);

      expect(children.map(({ type }) => type)).toEqual([
        "message",
        "signature",
        "quote",
      ]);
      expect(children[0].value.trim()).toBe(lines[0]);
      expect(tilingProblems(text, children)).toEqual([]);
    }
  );

  test("a marked container followed by more authored prose cannot end the plain alternative", () => {
    const html =
      '<p>Draft stamp:</p><span class="gmail_signature">Mica lab</span><p>Only use it on the amber vial.</p>';

    const plain = "Draft stamp:\nMica lab\nOnly use it on the amber vial.";

    expect(plainMailText(plain, html)).toBe(plain);
    expect(
      plainMailText(
        plain,
        html.replace("</span>", '</span><blockquote type="cite"></blockquote>')
      )
    ).toBe(plain);
  });

  test("an HTML-only reply keeps a fresh answer below quoted history", () => {
    const text = htmlMailText(
      "<p>On Friday, Rowan wrote:</p><blockquote>Red or green?</blockquote><p>Green, please.</p>"
    );

    expect(
      parseEmailBody(text).children.map(({ type, value }) => [
        type,
        value.trim(),
      ])
    ).toEqual([
      ["quote", "On Friday, Rowan wrote:\n\n> Red or green?"],
      ["message", "Green, please."],
    ]);
  });

  test("entity decoding and quoted attribute syntax keep visible Unicode text", () => {
    const { document, text } = parseHtmlEmailBody(
      '<p title="angle > horizon">Angle &gt; 30&deg; &amp; rising.</p>'
    );

    expect(text).toBe("Angle > 30° & rising.");
    expect(document.children).toEqual([
      { end: text.length, start: 0, type: "message", value: text },
    ]);
  });

  test.each([
    [
      "<pre>tide 06:10\nlow 12:40</pre><h2>Moorings</h2>",
      "tide 06:10\nlow 12:40\nMoorings",
    ],
    [
      "<pre>bay 4</pre><p>Ready.</p><pre>bay 5\n</pre><h3>Next</h3>",
      "bay 4\nReady.\nbay 5\nNext",
    ],
    ["<div><pre>a</pre></div><div>b</div>", "a\nb"],
    ["<pre>a</pre>\n<p>b</p>", "a\nb"],
    ["<pre>a</pre>\n\n<p>b</p>", "a\n\nb"],
    ["<pre>a</pre> b", "a\nb"],
    ["<pre>a</pre>&nbsp; <span>b</span> c", "a\nb c"],
    ["<pre>a</pre><br><br>b", "a\n\nb"],
    ["<pre>a</pre><pre>  b</pre>", "a\n  b"],
    ["<div><pre>a\n</pre></div><div>b</div>", "a\n\nb"],
  ])(
    "preformatted text ends its line before the next block: %j",
    (html, text) => {
      expect(htmlToText(html)).toBe(text);
    }
  );

  test.each([
    [
      "<pre>Hello crew,</pre><pre>see the chart.</pre>",
      "Hello crew,\nsee the chart.",
    ],
    ["<div><pre>a</pre></div><div>b</div>", "a\nb"],
    ["<pre>a</pre>\n<p>b</p>", "a\nb"],
    ["<pre>a</pre>\n\n<p>b</p>", "a\n\nb"],
    ["<pre>a</pre> b", "a\nb"],
    ["<pre>a</pre>&nbsp; <span>b</span> c", "a\nb c"],
    ["<pre>a</pre><br><br>b", "a\n\nb"],
    ["<pre>a</pre><pre>  b</pre>", "a\n  b"],
    ["<div><pre>a\n</pre></div><div>b</div>", "a\n\nb"],
  ])("htmlMailText ends preformatted lines the same way: %j", (html, text) => {
    expect(htmlMailText(html)).toBe(text);
  });

  test("preformatted text in a blockquote ends its line", () => {
    expect(htmlToText("<blockquote><pre>a</pre></blockquote>c")).toBe("a\nc");
  });
});

describe("other formats", () => {
  test.each([{ from: ada, layout: false }, { layout: false }])(
    "layout: false leaves the existing rules alone (%o)",
    (options) => {
      const source =
        "The valve is fixed.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example";

      expect(
        parseEmailBody(source, options).children.map(
          ({ signatureEvidence, type, value }) => [
            type,
            value,
            signatureEvidence,
          ]
        )
      ).toEqual([["message", source, undefined]]);
    }
  );

  test("layout: false reaches the body parsers", () => {
    const body = parseMailBody(
      {
        format: "text",
        value:
          "The valve is fixed.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example",
      },
      { from: ada, layout: false }
    );

    expect(body.children.some(isSignature)).toBe(false);
  });

  const footerRows = [
    "Please ship the replacement valve.",
    "Ada Lind",
    "www.quarry.example",
    "",
    "VAT ID: DE123456789",
    "Follow Us On Social Media For News And Offers Every Week",
    "This email is confidential and intended only for the addressee.",
  ];

  test.each([
    ["text", footerRows.join("\n")],
    ["markdown", footerRows.join("  \n")],
    [
      "html",
      `<p>${footerRows.slice(0, 3).join("<br>")}</p><p>${footerRows.slice(4).join("<br>")}</p>`,
    ],
  ] as const)(
    "a footer that the layout found keeps its evidence in %s",
    (format, value) => {
      const quoted = renderMailBody(
        quoteMailBody(parseMailBody({ format, value }, { from: ada }))
      );

      for (const row of footerRows.slice(4)) {
        expect(quoted).toContain(row);
      }
    }
  );

  describe("> blocks without an attribution in a body tree", () => {
    const body = [
      "Hi Marco,",
      "",
      "> Can you ship the remaining 30 units on Tuesday?",
      "",
      "Yes, Tuesday works.",
      "",
      "> Do you still need our new invoice address?",
      "",
      "No, accounting already updated it.",
    ].join("\n");

    const earlier = [
      "Hi Elif,",
      "",
      "Can you ship the remaining 30 units on Tuesday?",
      "Do you still need our new invoice address?",
      "",
      "Marco",
    ].join("\n");

    const history = '"replyHistory":true';

    test("are no reply history without a thread", () => {
      expect(
        JSON.stringify(parseMailBody({ format: "text", value: body }))
      ).not.toContain(history);
    });

    test("are reply history when an earlier mail holds their text", () => {
      const thread = createMailThreads([
        { author: "Marco Ferri", body: earlier, id: "0" },
        { author: "Elif Aydın", body, id: "1" },
      ]).get("1");

      expect(
        JSON.stringify(
          parseMailBody({ format: "text", value: body }, { thread })
        )
      ).toContain(history);
    });
  });

  test("comparable joins only pieces of one link that spell its address", () => {
    const jonas = "j.reed@reed-onlinemarketing.example";

    expect(
      comparable(
        `[j.reed@reed-onlinemar](mailto:${jonas}) [keting.example](mailto:${jonas})`
      )
    ).toBe(comparable(`[${jonas}](mailto:${jonas})`));
    expect(
      comparable(
        "[Termin](https://cal.example/a) [buchen](https://cal.example/a)"
      )
    ).toBe("termin buchen");
  });
});
