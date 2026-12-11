import { expect, test } from "vitest";

import { maxQuotedMails, splitQuotedMails } from "../src/quoted-mails.ts";
import type { SplitMail } from "../src/quoted-mails.ts";

// All names, companies and addresses below are invented.
const linesOf = (text: string) => text.split(/\r\n|[\r\n]/u);

// The mails of one history section, checked to tile it: every line belongs to exactly one
// mail, and inside a mail to its header, to one of its own ranges or to a mail that it quotes.
const split = (text: string, maxDepth?: number) => {
  const lines = linesOf(text);
  const mails = splitQuotedMails(lines, [[0, lines.length]], maxDepth)[0] ?? [];

  const tiles = (nested: readonly SplitMail[], from: number, to: number) => {
    let at = from;

    for (const mail of nested) {
      expect(mail.start).toBe(at);
      expect(mail.bodyStart).toBeGreaterThanOrEqual(mail.start);
      expect(mail.header === undefined).toBe(mail.bodyStart === mail.start);

      let inside = mail.bodyStart;

      for (const part of mail.parts) {
        expect(part.start).toBe(inside);
        expect(part.end).toBeGreaterThan(part.start);
        inside = part.end;

        if (part.type === "quote" && part.mails) {
          tiles(part.mails, part.start, part.end);
        }
      }

      expect(inside).toBe(mail.end);
      at = mail.end;
    }

    expect(at).toBe(to);
  };

  tiles(mails, 0, lines.length);

  return mails;
};

// "format:sender" per mail, with the mails that it quotes in brackets and "…" for history
// that stays unsplit.
const tree = (mails: readonly SplitMail[]): string =>
  mails
    .map((mail) => {
      const from = mail.header?.from;

      const nested = mail.parts
        .flatMap((part) => {
          if (part.type === "own") {
            return [];
          }

          return [part.mails ? tree(part.mails) : "…"];
        })
        .join(" ");

      return `${mail.continues ? "continues" : (mail.header?.format ?? "none")}:${
        from?.mailbox ?? from?.name ?? ""
      }${nested ? `[${nested}]` : ""}`;
    })
    .join(" ");

const own = (text: string, mail: SplitMail) => {
  const lines = linesOf(text);

  return mail.parts
    .flatMap((part) =>
      part.type === "own" ? lines.slice(part.start, part.end) : []
    )
    .filter((line) => line.replaceAll(/[>\s]/gu, ""));
};

const pip = { mailbox: "pip@harbor.example", name: "Pip Ward" };

// Header labels of the documented client languages: sender, date, recipient, subject, copy.
const labels = [
  ["de", "Von", "Gesendet", "An", "Betreff", "Cc"],
  [
    "de, form labels",
    "Absender",
    "Gesendet am",
    "Empfänger",
    "Betreff",
    "Kopie",
  ],
  ["en", "From", "Sent", "To", "Subject", "Cc"],
  ["fr", "De", "Envoyé", "À", "Objet", "Cc"],
  ["nl", "Van", "Verzonden", "Aan", "Onderwerp", "CC"],
  ["es", "De", "Enviado el", "Para", "Asunto", "CC"],
  ["it", "Da", "Inviato", "A", "Oggetto", "Cc"],
  ["pt", "De", "Enviado", "Para", "Assunto", "Cc"],
  ["pt-BR", "De", "Enviada em", "Para", "Assunto", "Cc"],
  ["pl", "Od", "Wysłano", "Do", "Temat", "DW"],
  ["cs", "Od", "Odesláno", "Komu", "Předmět", "Cc"],
  ["sv", "Från", "Skickat", "Till", "Ämne", "Cc"],
  ["da", "Fra", "Sendt", "Til", "Emne", "Cc"],
] as const;

const values = {
  cc: "Kit Moss <kit@harbor.example>",
  date: "Dienstag, 4. März 2025 09:12",
  from: "Pip Ward <pip@harbor.example>",
  subject: "AW: Gate",
  to: "Ada Lind <ada@quarry.example>",
};

const expectedHeader = {
  cc: values.cc,
  date: values.date,
  format: "header",
  from: pip,
  subject: values.subject,
  to: values.to,
};

type Field = keyof typeof values;

const orders: Field[][] = [
  ["from", "date", "to", "cc", "subject"],
  ["from", "date", "subject", "to", "cc"],
  ["subject", "date", "from", "to", "cc"],
  ["date", "from", "to", "cc", "subject"],
  ["from", "to", "cc", "date", "subject"],
];

const block = (
  [, from, date, to, subject, cc]: (typeof labels)[number],
  order: readonly Field[],
  row = (label: string, value: string) => `${label}: ${value}`
) => {
  const label = { cc, date, from, subject, to };

  return order.map((field) => row(label[field], values[field]));
};

test.each(labels.map((row) => [row[0], row] as const))(
  "a header block with %s labels opens a mail in every field order",
  (_language, row) => {
    for (const order of orders) {
      const text = ["Is Friday fine?", "", ...block(row, order), "", "Yes."];
      const mails = split(text.join("\n"));

      expect(tree(mails), order.join(",")).toBe(
        "none:[header:pip@harbor.example]"
      );

      const [, quote] = mails[0].parts;

      expect(quote.type === "quote" && quote.mails?.[0].header).toEqual(
        expectedHeader
      );
    }
  }
);

test.each(labels.map((row) => [row[0], row] as const))(
  "a header block with %s labels reads formatted, quoted and CRLF rows alike",
  (_language, row) => {
    const [order] = orders;

    const variants = [
      block(row, order, (label, value) => `**${label}:** ${value}`),
      block(row, order, (label, value) => `**${label}**: ${value}\\`),
      block(row, order, (label, value) => `> ${label}: ${value}`),
      block(row, order).flatMap((line) => [line, ""]),
    ];

    for (const rows of variants) {
      for (const ending of ["\n", "\r\n"]) {
        const quoted = rows[0].startsWith(">");

        const text = [
          quoted ? "> Is Friday fine?" : "Is Friday fine?",
          ...rows,
          quoted ? "> Yes." : "Yes.",
        ].join(ending);

        const [mail] = split(text);
        const [, quote] = mail.parts;

        expect(quote.type === "quote" && quote.mails?.[0].header).toEqual(
          expectedHeader
        );
      }
    }
  }
);

test.each([
  ["en", "-----Original Message-----"],
  ["de", "-----Ursprüngliche Nachricht-----"],
  ["de", "-----Originalnachricht-----"],
  ["fr", "-----Message d'origine-----"],
  ["it", "-----Messaggio originale-----"],
  ["es", "-----Mensaje original-----"],
  ["pt", "-----Mensagem original-----"],
  ["nl", "-----Oorspronkelijk bericht-----"],
  ["cs", "-----Původní zpráva-----"],
  ["pl", "-----Oryginalna wiadomość-----"],
  ["sv", "-----Ursprungligt meddelande-----"],
  ["da", "-----Oprindelig meddelelse-----"],
  ["en", "---------- Forwarded message ---------"],
  ["de", "-------- Weitergeleitete Nachricht --------"],
  ["fr", "---------- Message transféré ---------"],
  ["es", "---------- Mensaje reenviado ---------"],
  ["it", "---------- Messaggio inoltrato ---------"],
  ["pt", "---------- Mensagem encaminhada ---------"],
  ["nl", "---------- Doorgestuurd bericht ---------"],
  ["pl", "---------- Wiadomość przekazana ---------"],
  ["sv", "---------- Vidarebefordrat meddelande ---------"],
  ["da", "---------- Videresendt meddelelse ---------"],
  ["en", "Begin forwarded message:"],
  ["de", "Anfang der weitergeleiteten Nachricht:"],
  ["rule", "________________________________"],
  ["rule", "---"],
  ["delimiter", "-- "],
])("a %s banner %j belongs to the header below it", (_language, banner) => {
  const header = ["From: Pip Ward", "Date: 4 March 2025 09:12", "To: Ada Lind"];

  // A header without a mailbox or a subject is one only below a banner or a rule.
  expect(tree(split(["Yes.", "", ...header, "", "Fine."].join("\n")))).toBe(
    "none:"
  );

  for (const gap of [[], [""], ["", ""]]) {
    const text = ["Yes.", "", banner, ...gap, ...header, "", "Fine."];
    const mails = split(text.join("\n"));

    expect(tree(mails)).toBe("none:[header:Pip Ward]");

    const [, quote] = mails[0].parts;

    // The mail starts at the banner.
    expect(quote.start).toBe(2);
    expect(quote.type === "quote" && quote.mails?.[0].bodyStart).toBe(
      6 + gap.length
    );
  }
});

test.each([
  "-----Original Message-----",
  "---------- Forwarded message ---------",
  "Begin forwarded message:",
])("the banner %j alone opens a mail without fields", (banner) => {
  const mails = split(["> Yes.", `> ${banner}`, "> Older text."].join("\n"));

  expect(tree(mails)).toBe("none:[banner:]");
  expect(own("> Yes.\n> x\n> Older text.", mails[0])).toEqual(["> Yes."]);
});

// The documented wordings, with the date that each one holds.
const attributions = [
  [
    "en",
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "Tue, 4 Mar 2025 at 09:12",
  ],
  [
    "en, Apple Mail",
    "On 4 Mar 2025, at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "4 Mar 2025, at 09:12",
  ],
  [
    "en, 12-hour",
    "On 3/4/25 9:12 AM, Pip Ward <pip@harbor.example> wrote:",
    "3/4/25 9:12 AM",
  ],
  [
    "de",
    "Am 04.03.2025 um 09:12 schrieb Pip Ward <pip@harbor.example>:",
    "04.03.2025 um 09:12",
  ],
  [
    "de, Gmail",
    "Am Di., 4. März 2025 um 09:12 Uhr schrieb Pip Ward <pip@harbor.example>:",
    "Di., 4. März 2025 um 09:12 Uhr",
  ],
  [
    "de, sender first",
    "Pip Ward <pip@harbor.example> schrieb am Di., 4. März 2025 um 09:12:",
    "Di., 4. März 2025 um 09:12",
  ],
  [
    "de, perfect",
    "Am Dienstag, 4. März 2025 um 09:12:37 MEZ hat Pip Ward <pip@harbor.example> Folgendes geschrieben:",
    "Dienstag, 4. März 2025 um 09:12:37 MEZ",
  ],
  [
    "de, perfect, sender first",
    "Pip Ward <pip@harbor.example> hat am 04.03.2025 09:12 CET geschrieben:",
    "04.03.2025 09:12 CET",
  ],
  [
    "fr",
    "Le mar. 4 mars 2025 à 09:12, Pip Ward <pip@harbor.example> a écrit :",
    "mar. 4 mars 2025 à 09:12",
  ],
  [
    "nl",
    "Op 4 mrt. 2025 om 09:12 schreef Pip Ward <pip@harbor.example>:",
    "4 mrt. 2025 om 09:12",
  ],
  [
    "es",
    "El mar, 4 mar 2025 a las 9:12, Pip Ward (<pip@harbor.example>) escribió:",
    "mar, 4 mar 2025 a las 9:12",
  ],
  [
    "it",
    "Il giorno mar 4 mar 2025 alle ore 09:12 Pip Ward <pip@harbor.example> ha scritto:",
    "mar 4 mar 2025 alle ore 09:12",
  ],
  [
    "pt",
    "Em ter., 4 de mar. de 2025 às 09:12, Pip Ward <pip@harbor.example> escreveu:",
    "ter., 4 de mar. de 2025 às 09:12",
  ],
] as const;

test.each(attributions)(
  "the %s attribution opens a mail with its sender and date",
  (_language, line, date) => {
    const expected = { date, format: "attribution", from: pip };

    // Above quoted lines, without them, formatted, and quoted itself.
    for (const text of [
      `${line}\n> Is Friday fine?\n>\n> Pip`,
      `${line}\n\n> Is Friday fine?`,
      `${line}\n\nIs Friday fine?\n\nPip`,
      `${line.replace("<", String.raw`\<`).replace(">", String.raw`\>`)}\n> Is Friday fine?`,
      `${line.replace(/<(?<mailbox>[^>]+)>/u, "<[$<mailbox>](mailto:$<mailbox>)>")}\n> Is Friday fine?`,
      `${line}\r\n> Is Friday fine?\r\n`,
    ]) {
      const mails = split(text);

      expect(tree(mails), text).toBe("attribution:pip@harbor.example");
      expect(mails[0].header, text).toEqual(expected);
      expect(mails[0].bodyStart).toBe(1);
    }

    const mails = split(`> Sure.\n> ${line}\n>> Is Friday fine?\n> Regards`);

    expect(tree(mails)).toBe("none:[attribution:pip@harbor.example]");
    expect(mails[0].parts.map(({ type }) => type)).toEqual([
      "own",
      "quote",
      "own",
    ]);
  }
);

test.each(attributions)(
  "the %s attribution without a mailbox names its sender",
  (_language, line) => {
    const named = line.replace(/ \(?<[^>]+>\)?/u, "");
    const mails = split(`${named}\n\nIs Friday fine?`);

    expect(mails[0].header?.from).toEqual({ name: "Pip Ward" });

    const [mail] = split(
      `${named.replace("Pip Ward", "pip@harbor.example")}\n> Is Friday fine?`
    );

    expect(mail.header?.from).toEqual({ mailbox: "pip@harbor.example" });
  }
);

test("an attribution wraps onto a second and a third row", () => {
  const two = split(
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward\n<pip@harbor.example> wrote:\n> Is Friday fine?"
  );

  expect(tree(two)).toBe("attribution:pip@harbor.example");
  expect(two[0].header?.date).toBe("Tue, 4 Mar 2025 at 09:12");
  expect(two[0].bodyStart).toBe(2);

  const three = split(
    "> Am Dienstag, 4. März 2025 um 09:12 Uhr\n> schrieb Pip Ward\n> <pip@harbor.example>:\n>> Is Friday fine?"
  );

  expect(tree(three)).toBe("attribution:pip@harbor.example");
  expect(three[0].bodyStart).toBe(3);
  expect(three[0].quoteDepth).toBe(2);
});

test("a recipient list wraps onto further rows of the header", () => {
  const text = [
    "From: Pip Ward <pip@harbor.example>",
    "Sent: Tuesday, 4 March 2025 09:12",
    "To: Ada Lind <ada@quarry.example>; Kit Moss <kit@harbor.example>;",
    "Wren Holt <wren@kiln.example>",
    "Cc: Ida Brandt <ida@brandt.example>,",
    "Robin Lane <robin@lantern.example>",
    "Subject: RE: Gate",
    "",
    "Is Friday fine?",
  ].join("\n");

  const [mail] = split(text);

  expect(mail.header).toEqual({
    cc: "Ida Brandt <ida@brandt.example>, Robin Lane <robin@lantern.example>",
    date: "Tuesday, 4 March 2025 09:12",
    format: "header",
    from: pip,
    subject: "RE: Gate",
    to: "Ada Lind <ada@quarry.example>; Kit Moss <kit@harbor.example>; Wren Holt <wren@kiln.example>",
  });
  expect(mail.bodyStart).toBe(7);
});

const from = (value: string) =>
  split(`From: ${value}\nSent: 4 March 2025 09:12\nSubject: Gate\n\nYes.`)[0]
    .header?.from;

test("the sender field gives a name, a mailbox or both", () => {
  expect(from("Pip Ward <pip@harbor.example>")).toEqual(pip);
  expect(from("Pip Ward [mailto:pip@harbor.example]")).toEqual(pip);
  expect(from("[Pip Ward](mailto:Pip@Harbor.example)")).toEqual(pip);
  expect(from('"Ward, Pip" <pip@harbor.example>')).toEqual({
    mailbox: "pip@harbor.example",
    name: "Ward, Pip",
  });
  expect(from("pip@harbor.example")).toEqual({ mailbox: "pip@harbor.example" });
  expect(from("<pip@harbor.example>")).toEqual({
    mailbox: "pip@harbor.example",
  });
  expect(from("Pip Ward")).toEqual({ name: "Pip Ward" });
  expect(from("Pip Ward (Harbor Ltd)")).toEqual({
    name: "Pip Ward (Harbor Ltd)",
  });
});

test("the sender's name keeps the quotation marks inside it", () => {
  expect(from('Pip "The Crane" Ward <pip@harbor.example>')).toEqual({
    mailbox: "pip@harbor.example",
    name: 'Pip "The Crane" Ward',
  });
  expect(from("„Pip Ward“ <pip@harbor.example>")).toEqual(pip);
  expect(from('"Pip Ward"')).toEqual({ name: "Pip Ward" });
});

test("a sender field that is too long for one names no sender", () => {
  expect(
    from(`Pip Ward ${"x".repeat(400)} <pip@harbor.example>`)
  ).toBeUndefined();
  expect(from(`${"ab".repeat(4096)}`)).toBeUndefined();

  // The header still opens its mail.
  expect(
    tree(
      split(
        `From: ${"ab".repeat(4096)}\nSent: 4 March 2025 09:12\nSubject: Gate\n\nYes.`
      )
    )
  ).toBe("header:");
});

test("a row that is too long for an attribution is none", () => {
  const long = "ab ".repeat(200);

  for (const rows of [
    ["> On Tue, 4 Mar 2025 at 09:11,", `> ${long}wrote:`, "> > Deeper."],
    [
      "> On Tue, 4 Mar 2025 at 09:11,",
      "> Ada Lind",
      `> ${long}wrote:`,
      "> > Deeper.",
    ],
  ]) {
    const quoted = [
      "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
      "> Is Friday fine?",
      ">",
      ...rows,
    ].join("\n");

    // The deeper level is a mail that nothing introduces.
    expect(tree(split(quoted))).toBe("attribution:pip@harbor.example[none:]");
  }
});

test("a number in the sender's name is no date", () => {
  const [mail] = split(
    "On Mon, 3 Mar 2025 at 17:01, Harbor 24 GmbH wrote:\n> Is Friday fine?"
  );

  expect(mail.header).toMatchObject({
    date: "Mon, 3 Mar 2025 at 17:01",
    from: { name: "Harbor 24 GmbH" },
  });

  expect(
    split("On Mar 3, 2025, Ada Lind wrote:\n> Is Friday fine?")[0].header
  ).toMatchObject({ date: "Mar 3, 2025", from: { name: "Ada Lind" } });
});

test.each([
  "Am 03.03.2025 um 17:01 schrieb Max Muster:",
  "Am 03.03.2025 um 17:01 schrieb Ada van der Lind:",
  "On Mon, 3 Mar 2025 at 17:01, Harbor Ltd wrote:",
  "On Mon, Mar 3, 2025 at 5:01:07 PM, Team Harbor Sales and Service Desk wrote:",
  "Le lun. 3 mars 2025 à 17:01, Luc Moreau a écrit :",
  "Am 03.03.2025 um 17:01 schrieb max@harbor.example:",
  "On Mon, 3 Mar 2025 at 17:01, 林小明 wrote:",
  "On Mon, 3 Mar 2025 at 17:01, 田中 太郎 wrote:",
  "On Mon, 3 Mar 2025 at 17:01, Le Van Thanh wrote:",
  "On Mon, 3 Mar 2025 at 17:01, La Toya Jones wrote:",
  "On Mon, 3 Mar 2025 at 17:01, An Nguyen wrote:",
  "On Mon, 3 Mar 2025 at 17:01, El Harbor Team wrote:",
  "Le lun. 3 mars 2025 à 17:01, Luc de La Fontaine a écrit :",
  "El lun, 3 mar 2025 a las 17:01, José de los Santos escribió:",
  "On Mon, 3 Mar 2025 at 17:01, Harbor GmbH & Co. KG wrote:",
  "On Mon, 3 Mar 2025 at 17:01, Ada Lind | Harbor wrote:",
])("%s inside a quoted mail opens a mail without quoted lines below", (row) => {
  const quoted = [
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
    ">",
    `> ${row}`,
    "> First mail.",
  ].join("\n");

  expect(tree(split(quoted))).toMatch(
    /^attribution:pip@harbor\.example\[attribution:.+\]$/u
  );
});

const outlook = (sender: string, subject: string) => [
  `**Von:** ${sender}`,
  "**Gesendet:** Dienstag, 4. März 2025 09:12",
  "**An:** Kiln Desk",
  `**Betreff:** ${subject}`,
  "",
];

test("header blocks without quote markers form a chain, also with forward subjects", () => {
  const text = [
    ...outlook("Pip Ward <pip@harbor.example>", "AW: Gate"),
    "Is Friday fine?",
    "",
    ...outlook("Ada Lind <ada@quarry.example>", "WG: Gate"),
    "See below.",
    "",
    ...outlook("Kit Moss <kit@harbor.example>", "Gate"),
    "The gate is open.",
  ].join("\n");

  const mails = split(text);

  expect(tree(mails)).toBe(
    "header:pip@harbor.example[header:ada@quarry.example[header:kit@harbor.example]]"
  );
  expect(own(text, mails[0])).toEqual(["Is Friday fine?"]);
});

test("quote markers nest mails, and a mail goes on below the one that it quotes", () => {
  const text = [
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
    ">",
    "> Am 03.03.2025 um 17:01 schrieb Ada Lind <ada@quarry.example>:",
    ">> First mail.",
    ">",
    ">> Ada Lind",
    ">",
    "> Pip",
  ].join("\n");

  const mails = split(text);

  expect(tree(mails)).toBe(
    "attribution:pip@harbor.example[attribution:ada@quarry.example]"
  );
  expect(mails[0].quoteDepth).toBe(1);
  // The blank line that separates two quoted paragraphs with fewer markers ends no mail,
  // and the one above the outer mail's next line belongs to that mail.
  expect(own(text, mails[0])).toEqual(["> Is Friday fine?", "> Pip"]);
  expect(
    mails[0].parts.map(({ end, start, type }) => [type, start, end])
  ).toEqual([
    ["own", 1, 3],
    ["quote", 3, 7],
    ["own", 7, 9],
  ]);
});

test("header blocks and quote markers mix", () => {
  const text = [
    ...outlook("Pip Ward <pip@harbor.example>", "AW: Gate"),
    "Is Friday fine?",
    "",
    "On Mon, 3 Mar 2025 at 17:01, Ada Lind <ada@quarry.example> wrote:",
    "> First mail.",
    ">",
    "> -----Original Message-----",
    "> From: Kit Moss <kit@harbor.example>",
    "> Sent: Monday, March 3, 2025 9:00 AM",
    "> Subject: Gate",
    ">",
    "> The gate is open.",
    "",
    ...outlook("Wren Holt <wren@kiln.example>", "Kiln"),
    "Unrelated older mail.",
  ].join("\n");

  // A header that is quoted less deeply ends the quoted mails and continues the chain.
  expect(tree(split(text))).toBe(
    "header:pip@harbor.example[attribution:ada@quarry.example[header:kit@harbor.example] header:wren@kiln.example]"
  );
});

test("a deeper quote level that nothing introduces is a mail without a header", () => {
  const text = [
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
    ">>",
    ">> Which gate?",
    ">>> The north gate.",
    "> Pip",
  ].join("\n");

  const mails = split(text);

  expect(tree(mails)).toBe("attribution:pip@harbor.example[none:[none:]]");

  const [, quote] = mails[0].parts;

  // The quoted blank line above the deeper block opens it.
  expect([quote.start, quote.end]).toEqual([2, 5]);
});

test("history that starts without a boundary is a mail without a header", () => {
  const mails = split("\n> Is Friday fine?\n> Pip\n");

  expect(tree(mails)).toBe("none:");
  expect(mails[0]).toMatchObject({
    bodyStart: 0,
    end: 4,
    quoteDepth: 1,
    start: 0,
  });
});

test("a mail continues below the inline answer that interrupted it", () => {
  const lines = [
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
    "Yes.",
    "> And the gate?",
    "Open.",
    "On Mon, 3 Mar 2025 at 17:01, Ada Lind <ada@quarry.example> wrote:",
    "> First mail.",
  ];

  const [first, second, third] = splitQuotedMails(lines, [
    [0, 2],
    [3, 4],
    [5, 7],
  ]);

  expect(tree(first ?? [])).toBe("attribution:pip@harbor.example");
  expect(tree(second ?? [])).toBe("continues:");
  expect(second?.[0]).toMatchObject({ quoteDepth: 1, sender: pip });
  expect(second?.[0].header).toBeUndefined();
  expect(tree(third ?? [])).toBe("attribution:ada@quarry.example");
});

test.each([
  [
    "a filled-in form",
    ["Von: Lager Hamburg", "An: Lager Berlin", "Datum: 12.05.2026"],
  ],
  [
    "a form without a date",
    ["Absender: Lager", "Gesendet am: noch offen", "Betreff: Umlagerung"],
  ],
  [
    "a contact form",
    [
      "Name: Pip Ward",
      "E-Mail: pip@harbor.example",
      "Datum: 12.05.2026",
      "Nachricht: Bitte um Rückruf",
    ],
  ],
  [
    "rows of a quoted table",
    ["| Von: | An: | Datum: |", "| Hamburg | Berlin | 12.05.2026 |"],
  ],
  ["a route on one row", ["Von: Hamburg An: Berlin Datum: 12.05.2026 09:12"]],
  [
    "a sentence that ends like an attribution",
    ["As the supplier wrote:", "the gate stays closed."],
  ],
  [
    "a dated sentence about writing",
    ["On Monday the supplier wrote:", "the gate stays closed."],
  ],
  [
    "a sentence with a time",
    ["On 12.03.2025 at 14:30 the system wrote:", "Gate closed."],
  ],
  [
    "a German lead-in with a time",
    [
      "Am 12.03.2025 um 14:30 schrieb mir Ihr Kollege, dass folgendes noch offen ist und geklärt werden muss:",
      "Das Tor.",
    ],
  ],
  [
    "a German sentence about what a customer wrote",
    ["Am Montag schrieb mir der Kunde um 14:30 Max Muster:", "Das Tor."],
  ],
  [
    "a German sentence with an article",
    ["Am 12.03.2025 um 14:30 schrieb der Kunde:", "Das Tor."],
  ],
  [
    "an English sentence with a pronoun",
    ["On Monday at 14:30 the customer wrote me:", "Gate closed."],
  ],
  [
    "an English sentence that names who was written to",
    ["On 12.03.2025 at 14:30 Our Supplier Told Us And Then Wrote:", "Gate."],
  ],
  [
    "a French sentence with an article",
    ["Le 12.03.2025 à 14:30, le client nous a écrit :", "Le portail."],
  ],
  [
    "a French sentence with a capital demonstrative",
    ["Le 12.03.2025 à 14:30, Ce Client a écrit :", "Le portail."],
  ],
  ...[
    "On Monday at 14:30 His Manager wrote:",
    "On Monday at 14:30 Their Lawyer wrote:",
    "On Monday at 14:30 This Customer wrote:",
    "On Monday at 14:30 Someone wrote:",
    "On Monday at 14:30 Everyone wrote:",
    "Le 12.03.2025 à 14:30, Son Avocat a écrit :",
    "Le 12.03.2025 à 14:30, Quelqu'un a écrit :",
    "El 12.03.2025 a las 14:30, Su Abogado escribió:",
    "El 12.03.2025 a las 14:30, Este Cliente escribió:",
    "El lunes a las 14:30 Usted escribió:",
    "El lunes a las 14:30 Alguien escribió:",
    "Il 12.03.2025 alle 14:30 Questo Cliente ha scritto:",
    "Il lunedì alle 14:30 Lei ha scritto:",
    "Il lunedì alle 14:30 Qualcuno ha scritto:",
    "Am 12.03.2025 um 14:30 schrieb Jemand Vom Lager:",
    "Am 12.03. um 14:30 schrieb Herr Müller Folgendes:",
    "On Mon, 3 Mar 2025 at 17:01, ada lind wrote:",
    "On Mon, 3 Mar 2025 at 17:01, Harbor 24 GmbH wrote:",
  ].map((row): [string, string[]] => [`the phrase "${row}"`, [row, "Gate."]]),
  [
    "a forwarded message in a sentence",
    ["Please read the forwarded message below.", "It names the gate."],
  ],
  ["a rule", ["---", "Next topic: the gate."]],
  ["a signature delimiter", ["-- ", "Pip Ward", "Harbor Ltd"]],
])("%s inside a quoted mail opens no mail", (_name, rows) => {
  // In a mail below a header block, and in one that is quoted with markers.
  const plain = [
    ...outlook("Pip Ward <pip@harbor.example>", "AW: Gate"),
    "Is Friday fine?",
    "",
    ...rows,
    "",
    "Regards",
  ].join("\n");

  expect(tree(split(plain)), plain).toBe("header:pip@harbor.example");

  const quoted = [
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
    ">",
    ...rows.map((row) => `> ${row}`),
    ">",
    "> Regards",
  ].join("\n");

  expect(tree(split(quoted)), quoted).toBe("attribution:pip@harbor.example");
});

test("a header row that is quoted at another level belongs to no header", () => {
  const text = [
    "> From: Pip Ward <pip@harbor.example>",
    ">> Sent: Tuesday, 4 March 2025 09:12",
    "> Subject: Gate",
  ].join("\n");

  expect(tree(split(text))).toBe("none:[none:]");
});

const chain = (count: number) =>
  Array.from({ length: count }, (_, i) => [
    ...outlook(`Sender ${i + 1} <sender${i + 1}@harbor.example>`, "Gate"),
    `Text ${i + 1}.`,
    "",
  ]).flat();

test("history below the depth cap stays one range", () => {
  const text = chain(12).join("\n");

  const depthOf = (mails: readonly SplitMail[]): number =>
    mails.length
      ? 1 +
        Math.max(
          0,
          ...mails.flatMap((mail) =>
            mail.parts.map((part) =>
              part.type === "quote" && part.mails ? depthOf(part.mails) : 0
            )
          )
        )
      : 0;

  expect(depthOf(split(text))).toBe(8);
  expect(depthOf(split(text, 3))).toBe(3);
  expect(depthOf(split(text, 32))).toBe(12);
  expect(tree(split(text, 2))).toBe(
    "header:sender1@harbor.example[header:sender2@harbor.example[…]]"
  );

  const [first] = split(text, 1);

  // Everything below the first mail's text is one unsplit range to the end.
  expect(first.parts.map(({ type }) => type)).toEqual(["own", "quote"]);
  expect(first.parts[1].end).toBe(chain(12).length);
});

test("a quote level below the depth cap stays one range and the mail above goes on", () => {
  const text = [
    "> one",
    ">> two",
    ">>> three",
    ">>>> four",
    ">> two again",
    "> one again",
  ].join("\n");

  const mails = split(text, 2);

  expect(tree(mails)).toBe("none:[none:[…]]");

  const [, quote] = mails[0].parts;
  const inner = quote.type === "quote" ? quote.mails?.[0] : undefined;

  expect(
    inner?.parts.map(({ end, start, type }) => [type, start, end])
  ).toEqual([
    ["own", 1, 2],
    ["quote", 2, 4],
    ["own", 4, 5],
  ]);
});

test("a body is split into a limited number of mails", () => {
  const count = (mails: readonly SplitMail[]): number =>
    mails.reduce(
      (sum, mail) =>
        sum +
        1 +
        mail.parts.reduce(
          (inner, part) =>
            inner +
            (part.type === "quote" && part.mails ? count(part.mails) : 0),
          0
        ),
      0
    );

  // Siblings: each attribution is quoted less deeply than the mail above it.
  const siblings = Array.from({ length: 40 }, (_, i) => [
    `On Tue, 4 Mar 2025 at 09:${String(i).padStart(2, "0")}, Sender ${i} <sender${i}@harbor.example> wrote:`,
    `> Text ${i}.`,
  ]).flat();

  const mails = split(siblings.join("\n"), 32);

  expect(count(mails)).toBe(maxQuotedMails);
  // What follows the last mail that is split stays inside it, unsplit.
  expect(mails.at(-1)?.end).toBe(siblings.length);
  expect(mails.at(-1)?.parts.at(-1)).toMatchObject({ type: "quote" });
  expect(mails.at(-1)?.parts.at(-1)).not.toHaveProperty("mails");

  const lines = chain(40);
  const half = chain(20).length;

  const [first, second, third] = splitQuotedMails(
    lines,
    [
      [0, half],
      [half, lines.length - 5],
      [lines.length - 5, lines.length],
    ],
    32
  );

  expect(count(first ?? [])).toBe(20);
  expect(count(second ?? [])).toBe(12);
  // A section after the cap is not split at all.
  expect(third).toBeUndefined();
});

test("blank lines that open a section stand in the mail above its header", () => {
  const [mail] = split(
    "\n>\n\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?"
  );

  expect(mail).toMatchObject({ bodyStart: 4, headerStart: 3, start: 0 });

  const [banner] = split(
    "\n-----Original Message-----\n\nFrom: Pip Ward <pip@harbor.example>\nSent: 4 March 2025 09:12\n\nYes."
  );

  // The banner is the first row of the header.
  expect(banner).toMatchObject({ bodyStart: 5, headerStart: 1, start: 0 });
  expect(split("> Is Friday fine?")[0].headerStart).toBeUndefined();
});

test("a section without text holds no mail", () => {
  expect(splitQuotedMails(["", "  ", ""], [[0, 3]])).toEqual([undefined]);
});

test("long rows and long histories split in linear time", () => {
  const long = `From: ${"a".repeat(200_000)}`;

  const rows = Array.from(
    { length: 20_000 },
    (_, i) => `> row ${i}: ${"x".repeat(40)}`
  );

  const started = performance.now();

  split(
    [long, ...rows, long.replace("From", "On"), `${"> ".repeat(200)}deep`].join(
      "\n"
    )
  );

  expect(performance.now() - started).toBeLessThan(2000);
});
