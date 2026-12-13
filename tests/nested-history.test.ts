import { expect, test } from "vitest";

import { parseMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import {
  annotateMailBody,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type { MailSection, ParseOptions, QuotedMail } from "../src/index.ts";
import { historyDepth } from "../src/quoted-evidence.ts";
import { textChecksum } from "../src/structure.ts";
import { plainLine } from "../src/thread.ts";
import { testBodies } from "./bodies.ts";
import {
  evidenceProblems,
  flat,
  flatProblems,
  quotedMails,
  treeProblems,
} from "./tree.ts";

// All names, companies and addresses below are invented.
const ada = "ada.lind@quarry.example";

const variants: ParseOptions[] = [
  {},
  { from: ada },
  { layout: false },
  { history: { maxDepth: 1 } },
  { from: ada, history: { maxDepth: 3 } },
];

// The tree is additive: without it the sections are the same, and switched off there is none.
const problems = (body: string) =>
  variants.flatMap((options) => {
    const { children } = parseEmailBody(body, options);

    const off = parseEmailBody(body, {
      ...options,
      history: { ...options.history, nested: false },
    }).children;

    const found = treeProblems(body, children, options.history?.maxDepth);

    // Without a sender no quoted mail is evidence, and with one it only adds what recurs.
    if (
      !options.from &&
      JSON.stringify(flat(children)) !== JSON.stringify(off)
    ) {
      found.push("sections differ from the flat parse");
    }

    found.push(...flatProblems(body, children, off));

    // Read on their own, the quoted mails stand where they stand with the mails before them.
    const alone = parseEmailBody(body, {
      ...options,
      history: { ...options.history, evidence: false },
    }).children;

    if (JSON.stringify(flat(alone)) !== JSON.stringify(off)) {
      found.push("sections differ from the flat parse without evidence");
    }

    found.push(...evidenceProblems(body, children, alone));

    if (off.some((section) => section.quoted)) {
      found.push("quoted mails without the option");
    }

    for (const section of children) {
      // Only history without any text, such as a lone quote marker, has no mail.
      if (
        section.type === "quote" &&
        !section.quoted &&
        section.value.split(/[\r\n]/u).some((row) => plainLine(row))
      ) {
        found.push("history without mails");
      }
    }

    for (const mail of quotedMails(alone)) {
      for (const section of mail.children) {
        if (section.signatureEvidence === "recurring") {
          found.push("evidence of other mails in a mail that was read alone");
        }
      }
    }

    return found.map((problem) => `${problem} ${JSON.stringify(options)}`);
  });

test(
  "the bodies of the other tests keep their sections and nest without gaps",
  { timeout: 60_000 },
  () => {
    const bodies = testBodies();

    expect(bodies.length).toBeGreaterThan(200);

    let mails = 0;

    for (const body of bodies) {
      expect(problems(body), JSON.stringify(body)).toEqual([]);
      mails += quotedMails(parseEmailBody(body).children).length;
    }

    expect(mails).toBeGreaterThan(20);
  }
);

// Rows of headers, attributions, banners, quotes and signatures in every order.
const pool = [
  "",
  "",
  "The valve is fixed.",
  "Is Friday fine?",
  "Kind regards",
  "Ada Lind",
  "Quarry Tools",
  "+49 211 555 0147",
  ada,
  "-- ",
  "________________________________",
  "-----Original Message-----",
  "---------- Forwarded message ---------",
  "From: Ada Lind <ada.lind@quarry.example>",
  "**Von:** Pip Ward <pip@harbor.example>",
  "Sent: Tuesday, 4 March 2025 09:12",
  "**Gesendet:** Dienstag, 4. März 2025 09:12",
  "To: Kiln Desk <desk@kiln.example>;",
  "Subject: RE: Valve",
  "**Betreff:** WG: Valve",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "Am 04.03.2025 um 09:12 schrieb Ada Lind:",
  "> On Mon, 3 Mar 2025 at 17:01, Ada Lind <ada.lind@quarry.example> wrote:",
  "> Is the valve fixed?",
  ">",
  "> Kind regards",
  "> Pip Ward",
  ">> The first mail.",
  ">> -- ",
  ">> Ada Lind",
  ">>> Deeper still.",
  "> > Spaced markers.",
  "> From: Pip Ward <pip@harbor.example>",
  "> Sent: Monday, 3 March 2025 17:01",
  "> Subject: Valve",
  "Sent from my iPhone",
];

test(
  "generated bodies keep their sections and nest without gaps",
  { timeout: 60_000 },
  () => {
    let seed = 11;

    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;

      return seed / 2_147_483_648;
    };

    for (let k = 0; k < 1500; k += 1) {
      const rows = Array.from(
        { length: 1 + Math.floor(random() * 30) },
        () => pool[Math.floor(random() * pool.length)]
      );

      const ending = ["\n", "\n", "\n", "\r\n", "\r"][Math.floor(random() * 5)];
      const body = `${rows.join(ending)}${random() < 0.7 ? ending : ""}`;

      expect(problems(body), JSON.stringify(body)).toEqual([]);
    }
  }
);

const mailsOf = (section?: MailSection) => section?.quoted ?? [];

// "format:sender" per mail with the types of its sections, nested mails in brackets.
const outline = (mails: readonly QuotedMail[]): string =>
  mails
    .map((mail) => {
      const sections = mail.children.map((section) =>
        section.quoted ? `[${outline(section.quoted)}]` : section.type
      );

      return `${mail.continues ? "continues" : (mail.header?.format ?? "none")}:${
        mail.header?.from?.mailbox ?? mail.header?.from?.name ?? ""
      }(${sections.join(" ")})`;
    })
    .join(" ");

test.each(["\n", "\r\n"])(
  "a reply chain nests with header fields and UTF-16 offsets (%j)",
  (ending) => {
    const rows = [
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

    const body = rows.join(ending);
    const { children } = parseEmailBody(body, { from: ada });

    const at = (row: number) =>
      rows.slice(0, row).join(ending).length + ending.length;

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
    expect(body.slice(pip.header?.start, pip.header?.end).trim()).toBe(rows[4]);
    // The card repeats the mailbox of the header above it, not the one of the reply's sender.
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

const outlook = (sender: string, subject: string) => [
  `**Von:** ${sender}`,
  "**Gesendet:** Dienstag, 4. März 2025 09:12",
  "**An:** Kiln Desk <desk@kiln.example>",
  `**Betreff:** ${subject}`,
  "",
];

test("a chain of header blocks nests one mail per block", () => {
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
  expect(outline(mailsOf(children.at(-1)))).toBe(
    "header:pip@harbor.example(message signature [header:ada.lind@quarry.example(message)])"
  );

  const [pip] = mailsOf(children.at(-1));
  const [older] = mailsOf(pip.children.at(-1));

  expect(pip.header).toMatchObject({
    date: "Dienstag, 4. März 2025 09:12",
    format: "header",
    subject: "AW: Tor",
    to: "Kiln Desk <desk@kiln.example>",
  });
  // The banner belongs to the header of the mail that it introduces.
  expect(body.slice(older.header?.start, older.header?.end)).toBe(
    [
      "-----Ursprüngliche Nachricht-----",
      ...outlook("Ada Lind <ada.lind@quarry.example>", "Tor"),
    ].join("\n")
  );
  expect(older.quoteDepth).toBe(0);
});

test("a mail continues below an inline answer", () => {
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
  expect(outline(mailsOf(history[0]))).toBe(
    "attribution:pip.ward@harbor.example(message)"
  );
  // The second part has no header of its own and is read with the sender of the first.
  expect(outline(mailsOf(history[1]))).toBe("continues:(message signature)");
  expect(mailsOf(history[1])[0]).toMatchObject({
    continues: true,
    depth: 1,
    quoteDepth: 1,
  });
  expect(mailsOf(history[1])[0].header).toBeUndefined();
  // Without the sender of the first part, the signature would start below the name.
  expect(mailsOf(history[1])[0].children[1].value).toBe(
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
      ranges: [{ end: 9, kind: "history", source: "outlook-header", start: 2 }],
      version: 1,
    },
  });

  const [mail] = mailsOf(children.at(-1));

  expect(treeProblems(body, children)).toEqual([]);
  // The marked history starts at the blank line; the header starts at its sender row.
  expect(mail.start).toBe(body.indexOf("\n**Von:**"));
  expect(mail.header?.start).toBe(body.indexOf("**Von:**"));
  expect(mail.children[0].start).toBe(mail.header?.end);
  expect(stripMailAnnotations(annotateMailBody(body, children))).toBe(body);
});

const chain = (count: number) =>
  Array.from({ length: count }, (_, i) => [
    ...outlook(`Sender ${i + 1} <sender${i + 1}@harbor.example>`, "AW: Tor"),
    `Text ${i + 1}.`,
    "",
  ]).flat();

const deepest = (children: readonly MailSection[]) =>
  Math.max(0, ...quotedMails(children).map(({ depth }) => depth));

test("history is split down to eight levels unless the caller sets another depth", () => {
  const body = ["Passt.", "", ...chain(40)].join("\n");

  const depth = (maxDepth?: number) => {
    const { children } = parseEmailBody(body, { history: { maxDepth } });

    expect(treeProblems(body, children, 32)).toEqual([]);

    return deepest(children);
  };

  expect(deepest(parseEmailBody(body).children)).toBe(8);
  expect(depth()).toBe(8);
  expect(depth(1)).toBe(1);
  expect(depth(2.9)).toBe(2);
  expect(depth(12)).toBe(12);
  expect(depth(99)).toBe(32);
  // A depth outside 1 to 32 counts as the nearest one, and no number as the default.
  expect(depth(0)).toBe(1);
  expect(depth(-3)).toBe(1);
  expect(depth(0.5)).toBe(1);
  expect(depth(Number.NaN)).toBe(8);
  expect(depth(Number.POSITIVE_INFINITY)).toBe(8);
  expect(depth(Number.NEGATIVE_INFINITY)).toBe(8);

  // A caller without types can pass anything.
  for (const value of JSON.parse('["x", "4", null, {}, [], true]')) {
    expect(historyDepth(value)).toBe(8);
  }

  const { children } = parseEmailBody(body, { history: { maxDepth: 2 } });
  const [first] = mailsOf(children.at(-1));
  const [second] = mailsOf(first.children.at(-1));
  const rest = second.children.at(-1);

  // What lies deeper stays one history section without mails, down to the end of the body.
  expect(rest).toMatchObject({ end: body.length, type: "quote" });
  expect(rest?.quoted).toBeUndefined();
  expect(rest?.value).toContain("Sender 40");
});

test("a body is split into at most 32 quoted mails", () => {
  const siblings = Array.from({ length: 50 }, (_, i) => [
    `On Tue, 4 Mar 2025 at 09:${String(i).padStart(2, "0")}, Sender ${i} <sender${i}@harbor.example> wrote:`,
    `> Text ${i}.`,
  ]).flat();

  for (const rows of [siblings, chain(50)]) {
    const body = ["Passt.", "", ...rows].join("\n");
    const { children } = parseEmailBody(body, { history: { maxDepth: 32 } });

    expect(treeProblems(body, children, 32)).toEqual([]);
    expect(quotedMails(children)).toHaveLength(32);
    expect(children.at(-1)?.end).toBe(body.length);
  }
});

const name = "Ada Lind";

// Messages of one sender with and without a signature.
const messages = [
  "The valve is fixed.\n\nKind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada.lind@quarry.example",
  "Please see the plan.\n\n-- \nAda Lind\nQuarry Tools",
  "Erledigt.\n\nMit freundlichen Grüßen\n\nAda Lind\nGeschäftsführerin\n\nQuarry Tools GmbH\nHafenstraße 12\n40213 Düsseldorf\nTel.: +49 211 555 0147\nwww.quarry.example",
  "Is Friday fine?\n\nThe gate is open until six.",
  "Thanks!\n\nSent from my iPhone",
  "Works for me.\n\nBest,\nAda\n\nAda Lind | Quarry Tools | +49 211 555 0147",
  "See the list:\n\n- valve\n- gate\n\nRegards\nAda Lind\n\nQuarry Tools Ltd\nManaging director: Ada Lind\nRegister court: Northport HRB 1234",
  "Short answer.\n\nAda Lind\nHead of Operations\nQuarry Tools\nT +49 211 555 0147\nM +49 171 555 0147\nada.lind@quarry.example\nwww.quarry.example",
];

// Sections as type, evidence and text rows, without quote markers and blank rows.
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

const attributed =
  "On Mon, 3 Mar 2025 at 17:01, Ada Lind <ada.lind@quarry.example> wrote:";

const prefixed = (text: string, prefix: string) =>
  text
    .split("\n")
    .map((row) =>
      `${prefix}${row}`.trimEnd() === prefix.trimEnd()
        ? prefix.trimEnd()
        : `${prefix}${row}`
    );

test.each(messages)(
  "a quoted mail is read like a first message from its sender: %j",
  (message) => {
    for (const layout of [true, false]) {
      const alone = rowsOf(
        parseEmailBody(message, { from: ada, layout }).children
      );

      const quotedOnce = [
        "Thanks.",
        "",
        attributed,
        ...prefixed(message, "> "),
        "",
      ];

      const underHeader = [
        "Danke.",
        "",
        ...outlook(`${name} <${ada}>`, "AW: Ventil"),
        ...message.split("\n"),
        "",
      ];

      const quotedTwice = [
        "Thanks.",
        "",
        "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
        "> Sure.",
        ">",
        `> ${attributed}`,
        ...prefixed(message, ">> "),
        "",
      ];

      for (const [rows, depth] of [
        [quotedOnce, 1],
        [underHeader, 0],
        [quotedTwice, 2],
      ] as const) {
        const body = rows.join("\n");

        // The reply comes from someone else, and its thread is not passed on.
        const { children } = parseEmailBody(body, {
          from: "kit@kiln.example",
          layout,
        });

        const mail = quotedMails(children).at(-1);

        expect(treeProblems(body, children), body).toEqual([]);
        expect(mail?.header?.from?.mailbox, body).toBe(ada);
        expect(rowsOf(mail?.children ?? [], depth), body).toEqual(alone);
      }
    }
  }
);

test("a quoted mail without a mailbox in its header is read without a sender", () => {
  const [message] = messages;
  const alone = rowsOf(parseEmailBody(message).children);

  const body = [
    "Thanks.",
    "",
    "Am 03.03.2025 um 17:01 schrieb Ada Lind:",
    ...prefixed(message, "> "),
  ].join("\n");

  const mail = quotedMails(parseEmailBody(body, { from: ada }).children).at(-1);

  // The sender of the reply is not the sender of the mail that it quotes.
  expect(mail?.header?.from).toEqual({ name });
  expect(rowsOf(mail?.children ?? [], 1)).toEqual(alone);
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
      canSplit(lines, kinds) {
        seen.push(["canSplit", lines.length, kinds.join(",")]);

        return true;
      },
      contactExtensionEnd(lines, start) {
        seen.push(["contactExtensionEnd", lines.length, start]);
      },
      from: ada,
      history: { nested },
      isFooterImage(line) {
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

test("formatted bodies and HTML mail", () => {
  const text = [
    "Friday is fine.",
    "",
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
  ].join("\n");

  // Rendered bodies fold history as one block and carry no tree.
  expect(
    JSON.stringify(parseMailBody({ format: "text", value: text }))
  ).not.toContain('"quoted"');

  const html =
    '<div>Friday is fine.</div><div class="gmail_quote"><div class="gmail_attr">On Tue, 4 Mar 2025 at 09:12, Pip Ward &lt;pip@harbor.example&gt; wrote:</div><blockquote class="gmail_quote"><div>Is Friday fine?</div><div>Kind regards</div><div>Pip Ward</div></blockquote></div>';

  const parsed = parseHtmlEmailBody(html);
  const off = parseHtmlEmailBody(html, { history: { nested: false } });

  expect(treeProblems(parsed.text, parsed.document.children)).toEqual([]);
  expect(outline(quotedMails(parsed.document.children))).toMatch(
    /^attribution:pip@harbor\.example\(/u
  );
  expect(flat(parsed.document.children)).toEqual(off.document.children);
});

// A Gmail reply as its Markdown and the history range that the HTML marks: the attribution
// block and the quotation below it.
const marked = (
  attribution: readonly string[],
  rest: readonly string[] = []
) => {
  const lines = [
    String.raw`Passt, danke\!`,
    "",
    ...attribution,
    "",
    "> Termin ist am Freitag.",
    ...rest,
  ];

  const body = lines.join("\n");

  const { children } = parseEmailBody(body, {
    structure: {
      checksum: textChecksum(body),
      ranges: [
        { end: lines.length, kind: "history", source: "gmail-quote", start: 2 },
      ],
      version: 1,
    },
  });

  expect(treeProblems(body, children)).toEqual([]);
  expect(stripMailAnnotations(annotateMailBody(body, children))).toBe(body);
  expect(children.map(({ type }) => type)).toEqual(["message", "quote"]);
  expect(children[1].start).toBe(body.indexOf(attribution[0]));

  return mailsOf(children[1]);
};

test("rows that the client marks as history above a quotation are its header", () => {
  const mails = marked([
    String.raw`2026-03-02 10:00 Robin \<robin@prism.example\>:`,
  ]);

  expect(mails).toHaveLength(1);
  expect(mails[0]).toMatchObject({ depth: 1, quoteDepth: 1 });
  expect(mails[0].header).toMatchObject({
    date: "2026-03-02 10:00",
    format: "attribution",
    from: { mailbox: "robin@prism.example", name: "Robin" },
  });
  expect(
    mails[0].children.map(({ type, value }) => [type, value.trim()])
  ).toEqual([["message", "> Termin ist am Freitag."]]);
});

test.each([
  [
    "a wrapped row",
    ["2026-03-02 10:00 Robin", String.raw`\<robin@prism.example\>:`],
    { mailbox: "robin@prism.example", name: "Robin" },
  ],
  [
    "a name in a script without case",
    [String.raw`2026年3月2日(月) 10:00 田中 太郎 \<taro@prism.example\>:`],
    { mailbox: "taro@prism.example", name: "田中 太郎" },
  ],
  ["a name alone", ["2026-03-02 10:00 Robin Prism:"], { name: "Robin Prism" }],
  [
    "a wording that is not known",
    ["pon., 3 mar 2025 o 10:00 Robin Prism napisał(a):"],
    undefined,
  ],
])("%s above a marked quotation is its header", (_name, rows, from) => {
  const mails = marked(rows);

  expect(mails).toHaveLength(1);
  expect(mails[0]).toMatchObject({ depth: 1, quoteDepth: 1 });
  expect(mails[0].header?.format).toBe("attribution");
  expect(mails[0].header?.date).toMatch(/10:00$/u);
  expect(mails[0].header?.from).toEqual(from);
});

test.each([
  ["a typed line", ["Das hier kam gestern:"]],
  ["a typed line with a time", ["Kam gestern um 10:30:"]],
  ["a line without a colon", ["2026-03-02 10:00 Robin"]],
  [
    "a sentence above the dated row",
    ["Siehe unten.", "2026-03-02 10:00 Robin:"],
  ],
  [
    "four rows",
    [
      "2026-03-02 10:00",
      "Robin",
      "Prism",
      String.raw`\<robin@prism.example\>:`,
    ],
  ],
])("%s above a marked quotation is no header", (_name, rows) => {
  const mails = marked(rows);

  // The tree of 0.8.0: the rows are text of a mail that nothing introduces.
  expect(mails).toHaveLength(1);
  expect(mails[0].header).toBeUndefined();
  expect(mails[0]).toMatchObject({ depth: 1, quoteDepth: 0 });
  expect(mails[0].children.map(({ type }) => type)).toEqual([
    "message",
    "quote",
  ]);
});

test("only the first rows of a history section introduce the quotation below them", () => {
  const mails = marked(
    [String.raw`2026-03-02 10:00 Robin \<robin@prism.example\>:`],
    ["", "2026-03-01 09:00 Kim:", "", "> > Wann ist der Termin?"]
  );

  // The dated row further down stays text, as in 0.8.0.
  expect(mails.map(({ header }) => header?.from?.mailbox)).toEqual([
    "robin@prism.example",
    undefined,
  ]);
  expect(mails[1].header).toBeUndefined();
});

test("an attribution in a known wording above quoted lines is the header of their mail", () => {
  for (const attribution of [
    ["On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:"],
    ["On 4 Mar 2025, at 09:12, Pip Ward", "<pip@harbor.example> wrote:"],
    ["Am 04.03.2025 um 09:12 schrieb Pip Ward <pip@harbor.example>:"],
  ]) {
    for (const gap of [[], [""]]) {
      const body = [
        "Friday is fine.",
        "",
        ...attribution,
        ...gap,
        "> Is Friday fine?",
      ].join("\n");

      const { children } = parseEmailBody(body);
      const mails = mailsOf(children.at(-1));

      expect(treeProblems(body, children)).toEqual([]);
      expect(mails).toHaveLength(1);
      expect(mails[0]).toMatchObject({ depth: 1, quoteDepth: 1 });
      expect(mails[0].header).toMatchObject({
        format: "attribution",
        from: { mailbox: "pip@harbor.example", name: "Pip Ward" },
      });
      expect(mails[0].children.map(({ type }) => type)).toEqual(["message"]);
    }
  }
});

test("a mail that goes on below an inline answer keeps its tree", () => {
  const body = [
    "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
    "> Is Friday fine?",
    "Yes, 10:00:",
    "> And the gate?",
    "Open.",
  ].join("\n");

  const { children } = parseEmailBody(body);
  const mails = quotedMails(children);

  expect(treeProblems(body, children)).toEqual([]);
  expect(mails.map(({ header }) => header?.format)).toEqual([
    "attribution",
    undefined,
  ]);
  expect(mails[1]).toMatchObject({ continues: true });
});
