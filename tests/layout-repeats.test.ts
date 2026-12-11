import { describe, expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { MailStructure, MailThread, ThreadMessage } from "../src/index.ts";
import { rowKey } from "../src/layout-thread.ts";
import { textChecksum } from "../src/structure.ts";
import { hiddenText, shown } from "./authored.ts";

const from = "ada.lind@quarry.example";

const top = "Kind regards\n\nAda Lind\nQuarry Tools\n";
const address = "Mill Lane 12\n40210 Northport\n";
const contact = "+49 211 555 0147\nwww.quarry.example\n";
const card = `${top}${address}${contact}`;
const slogan = `${top}Tools that last\n${address}${contact}`;

const linked = `${card}[LinkedIn](https://www.linkedin.com/in/ada)\n`;

const notice =
  "\nThis email is confidential and intended only for the addressee.\n";

const legal =
  "\nQuarry Tools GmbH\nManaging director: Ada Lind\nRegister court: Northport HRB 1234\n";

const formats = ["text", "markdown", "html"] as const;

type Format = (typeof formats)[number];

const link = /\[(?<label>[^\]]*)\]\((?<href>[^)]*)\)/gu;

const inFormat = (format: Format, body: string) => {
  if (format === "text") {
    return body;
  }

  return format === "markdown"
    ? body.replaceAll(/(?<=\S)\n(?=\S)/gu, "  \n")
    : body
        .trim()
        .split(/\n{2,}/u)
        .map((paragraph) => `<p>${paragraph.replaceAll("\n", "<br>")}</p>`)
        .join("")
        .replaceAll(link, '<a href="$<href>">$<label></a>');
};

const threadOf = (messages: readonly Partial<ThreadMessage>[]) =>
  createMailThreads(
    messages.map((message, at) => ({
      author: "Ada Lind",
      body: "",
      from,
      id: String(at),
      ...message,
    }))
  ).get(String(messages.length - 1));

const rows = (text: string) =>
  new Set(
    text
      .split("\n")
      .map((row) => row.replace(/^>\s?/u, "").trim())
      .filter((row) => row && row !== "--")
  );

// The rows of the body that agents no longer see once hidden signatures leave the quote.
const hiddenRows = (format: Format, body: string, thread?: MailThread) => {
  const document = parseMailBody(
    { format, value: inFormat(format, body) },
    thread ? { thread } : { from }
  );

  const quoted = rows(
    renderMailBody(quoteMailBody(document), { format: "text" })
  );

  return [...rows(renderMailBody(document, { format: "text" }))].filter(
    (row) => !quoted.has(row)
  );
};

const opening = "The valve is fixed.\n\n";

// The second mail of a sender whose first mail held `earlier`.
const second = (
  format: Format,
  body: string,
  earlier: string,
  first: Partial<ThreadMessage> = {}
) =>
  hiddenRows(
    format,
    body,
    threadOf([{ body: `The pump is ready.\n\n${earlier}`, ...first }, { body }])
  );

// Each case: the signature with the rows the author typed into it, those rows, and the
// signature that the sender used before.
const typed: [string, string, string[], string?][] = [
  // Between a visible card and its footer.
  [
    "a password above the disclaimer",
    `${slogan}\nPassword Xy7kd\n${notice}`,
    ["Password Xy7kd"],
    `${slogan}${notice}`,
  ],
  [
    "a gate code above the disclaimer",
    `${slogan}\nGate code 4711\n${notice}`,
    ["Gate code 4711"],
    `${slogan}${notice}`,
  ],
  // Rows that look like legal text.
  [
    "an invoice recipient",
    `${card}Invoice to Stone Works GmbH\n`,
    ["Invoice to Stone Works GmbH"],
  ],
  [
    "a company and a note in one row",
    `${card}Quarry Tools GmbH | Use the side door\n`,
    ["Use the side door"],
  ],
  [
    "a note between legal rows",
    `${card}${legal.replace("Managing", "Back On Monday\nManaging")}`,
    ["Back On Monday"],
    `${card}${legal}`,
  ],
  [
    "a request under a register label",
    `${card}Geschäftsführung: Rückruf bis Freitag erbeten\n`,
    ["Rückruf bis Freitag erbeten"],
  ],
  [
    "a request at the end of a disclaimer",
    `${card}${notice.trimEnd().slice(0, -1)}; forward the order to Tom Reed by Friday.\n`,
    ["forward the order to Tom Reed"],
    `${card}${notice}`,
  ],
  ["a new VAT ID", `${card}VAT ID: DE999999999\n`, ["DE999999999"]],
  // Contact rows that are new.
  ["an agency's mailbox", `${card}info@agency.example\n`, ["info@agency"]],
  [
    "a colleague's mailbox",
    `${card}tom.reed@quarry.example\n`,
    ["tom.reed@quarry.example"],
  ],
  [
    "a labelled new phone number",
    `${card}Mobile: +49 170 555 0199\n`,
    ["+49 170 555 0199"],
  ],
  ["a new phone number", `${card}+49 170 555 0199\n`, ["+49 170 555 0199"]],
  // Links on the sender's own site and on profile sites.
  ["a staging site", `${card}https://staging.quarry.example\n`, ["staging."]],
  ["a port", `${card}https://quarry.example:8443\n`, [":8443"]],
  ["a token", `${card}https://quarry.example/#token=Xy7kd\n`, ["Xy7kd"]],
  [
    "a repository",
    `${card}https://github.com/quarry/valve-firmware\n`,
    ["valve-firmware"],
  ],
  [
    "a label on the own site",
    `${card}[Approve Design](https://quarry.example)\n`,
    ["Approve Design"],
  ],
  [
    "a link into the own site",
    `${card}https://quarry.example/checkout\n`,
    ["checkout"],
  ],
  [
    "another site",
    `${card}www.quarry-relaunch.example\n`,
    ["quarry-relaunch.example"],
  ],
  [
    "a document link",
    `${card}[Draft](https://docs.quarry.example/d)\n`,
    ["Draft"],
  ],
  // Rows under the name.
  [
    "a note directly under the name",
    card.replace("Quarry", "Away until Monday\nQuarry"),
    ["Away until Monday"],
  ],
  [
    "a changed code under the company",
    `${top}Gate Code Changed\n${address}${contact}`,
    ["Gate Code Changed"],
  ],
  [
    "a delivery day under the company",
    `${top}Lieferung Freitag\n${address}${contact}`,
    ["Lieferung Freitag"],
  ],
  [
    "a colleague under the company",
    `${top}Tom Reed\n${address}${contact}`,
    ["Tom Reed"],
  ],
  [
    "a note under the company",
    `${top}Away until Monday\n${address}${contact}`,
    ["Away until Monday"],
  ],
  [
    "an instruction under the company",
    `${top}Use the side door\n${address}${contact}`,
    ["Use the side door"],
  ],
  // Rows below the card.
  ["a deadline", `${card}Needed by Friday\n`, ["Needed by Friday"]],
  [
    "a list of names",
    `${card}\nTom Reed\nMia Stone\nBen Wolf\n`,
    ["Tom Reed", "Mia Stone", "Ben Wolf"],
  ],
  [
    "names with roles",
    `${card}\nTom Reed – Buyer\nMia Stone – Accounting\n`,
    ["Tom Reed – Buyer", "Mia Stone – Accounting"],
  ],
  [
    "an invoice address",
    `${card}\nQuarry Holding\nHarbour Street 1\n40213 Northport\n`,
    ["Quarry Holding", "Harbour Street 1", "40213 Northport"],
  ],
  [
    "a delivery address",
    `${card}\nWarehouse 3\nDock Road 7\n40210 Northport\n`,
    ["Warehouse 3", "Dock Road 7"],
  ],
  ["a short answer", `${card}OK\n`, ["OK"]],
];

describe.each(formats)("in %s", (format) => {
  test.each(typed)("%s in a first mail hides nothing", (_, signature) => {
    expect(hiddenRows(format, `${opening}${signature}`)).toEqual([]);
  });

  test.each(typed)(
    "%s stays visible after a mail with the clean card",
    (name, signature, added, clean = card) => {
      const body = `${opening}${signature}`;
      const hidden = second(format, body, clean);

      for (const row of added) {
        expect(body).toContain(row);
        expect(hidden.filter((line) => line.includes(row))).toEqual([]);
      }

      // Only rows of the earlier card are ever hidden.
      const earlier = renderMailBody(
        parseMailBody({ format, value: inFormat(format, clean) }),
        { format: "text" }
      );

      expect(hidden.filter((row) => !rows(earlier).has(row))).toEqual([]);

      // A request under a label is no register row, and a block with a request in it
      // gets no signature at all.
      if (format === "text" && name !== "a request under a register label") {
        expect(hidden).toContain("Ada Lind");
      }
    }
  );

  test.each([
    ["a card", card],
    ["a card with a slogan and a disclaimer", `${slogan}${notice}`],
    ["a card with legal rows", `${card}${legal}`],
    ["a card with a linked label", linked],
    ["a card with a short row", card.replace("Quarry Tools", "QT")],
  ])("%s that the sender sent before is hidden", (_, signature) => {
    const hidden = second(format, `${opening}${signature}`, signature);

    for (const row of ["Ada Lind", "Mill Lane 12", "+49 211 555 0147"]) {
      expect(hidden).toContain(row);
    }

    expect(hidden.length).toBe(rows(signature).size);
  });

  test.each([
    ["phone number", "555 0147", "555 0148", "555 0148"],
    ["link target", "/in/ada", "/in/tom", "LinkedIn"],
    ["letter case", "Quarry Tools", "QUARRY Tools", "QUARRY Tools"],
  ])("a changed %s stays visible", (_, before, after, row) => {
    const hidden = second(
      format,
      `${opening}${linked.replace(before, after)}`,
      linked
    );

    expect(hidden.filter((line) => line.includes(row))).toEqual([]);
  });

  test.each([
    ["another mailbox", { from: "tom.reed@lathe.example" }],
    ["a colleague", { from: "ben.ward@quarry.example" }],
    ["an unknown mailbox", { from: undefined }],
  ])("the same card from %s proves nothing", (_, first) => {
    expect(second(format, `${opening}${card}`, card, first)).toEqual([]);
  });
});

const body = `${opening}${card}`;

const hiddenIn = (messages: readonly Partial<ThreadMessage>[]) =>
  hiddenText(messages.at(-1)?.body ?? "", { thread: threadOf(messages) });

describe("the earlier copy must have been visible in a signature", () => {
  test("a card that only the history of an earlier mail held proves nothing", () => {
    const quoted = card.replaceAll(/^/gmu, "> ");

    expect(
      hiddenIn([
        { body: `The pump is ready.\n\nOn Monday, Ada Lind wrote:\n${quoted}` },
        { body },
      ])
    ).toEqual([]);
  });

  test("a card that a delimiter hid in the earlier mail proves nothing", () => {
    const changed = body.replace("Tools\n", "Tools\nNorthport\n");

    expect(
      hiddenIn([
        { body: `The pump is ready.\n-- \n${card.slice(14)}` },
        { body: changed },
      ])
    ).toEqual([]);
  });

  test("a card that client markup hid in the earlier mail proves nothing", () => {
    const earlier = `The pump is ready.\n\n${card}`;

    const structure: MailStructure = {
      checksum: textChecksum(earlier),
      ranges: [
        { end: 10, kind: "signature", source: "signature-container", start: 2 },
      ],
      version: 1,
    };

    expect(hiddenIn([{ body: earlier, structure }, { body }])).toEqual([]);
    expect(hiddenIn([{ body: earlier }, { body }])).not.toEqual([]);
  });

  test("a row of the earlier message's text is no card row", () => {
    const note = "Gate Code Changed";
    const current = `${opening}${top}${note}\n${address}${contact}`;

    const hidden = hiddenIn([
      { body: `The pump is ready.\n${note}\n\n${card}` },
      { body: current },
    ]);

    expect(JSON.stringify(hidden)).toContain("Mill Lane 12");
    expect(JSON.stringify(hidden)).not.toContain(note);
  });

  test("a later message proves nothing", () => {
    const threads = createMailThreads([
      { author: "Ada Lind", body, from, id: "1" },
      {
        author: "Ada Lind",
        body: `The pump is ready.\n\n${card}`,
        from,
        id: "2",
      },
    ]);

    expect(hiddenText(body, { thread: threads.get("1") })).toEqual([]);
  });

  test("another From mailbox than the thread's proves nothing", () => {
    const thread = threadOf([
      { body: `The pump is ready.\n\n${card}` },
      { body },
    ]);

    expect(hiddenText(body, { from: "ada@lathe.example", thread })).toEqual([]);
    expect(hiddenText(body, { from: `Ada <${from}>`, thread })).not.toEqual([]);
  });
});

const markedCard = (text: string): MailStructure => ({
  checksum: textChecksum(text),
  ranges: [
    { end: 11, kind: "signature", source: "signature-container", start: 2 },
  ],
  version: 1,
});

describe("what the caller changes after building the threads does not count", () => {
  const current = `${body}Gate Code Changed\n`;

  const mails = (): ThreadMessage[] => {
    const earlier = `The pump is ready.\n\n${card}Gate Code Changed\n`;

    return [
      {
        author: "Ada Lind",
        body: earlier,
        from,
        id: "1",
        structure: markedCard(earlier),
      },
      { author: "Ada Lind", body: current, from, id: "2" },
    ];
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
    const messages = mails();
    const threads = createMailThreads(messages);

    change(messages);

    expect(hiddenText(current, { thread: threads.get("2") })).toEqual([]);
  });
});

test("a new row splits the signature, and only that part is visible", () => {
  const current = `${opening}${top}Gate Code Changed\n${address}${contact}`;

  const thread = threadOf([
    { body: `The pump is ready.\n\n${card}` },
    { body: current },
  ]);

  expect(
    parseEmailBody(current, { thread }).children.map(
      ({ signatureEvidence, type, value }) => [type, value, signatureEvidence]
    )
  ).toEqual([
    ["message", opening, undefined],
    ["signature", top, undefined],
    ["signature", "Gate Code Changed\n", "layout"],
    ["signature", `${address}${contact}`, undefined],
  ]);
});

describe("known rows that answer a question are no repeated signature", () => {
  const earlier = `The pump is ready.\n\n${card}`;

  const hidden = (value: string, before = earlier) =>
    formats.map((format) =>
      hiddenRows(format, value, threadOf([{ body: before }, { body: value }]))
    );

  const nothing = [[], [], []];

  test.each([
    `Ship it to our office.\n\nQuarry Tools\n${address}`,
    `Ship it to our office.\n\nQuarry Tools\n${address}+49 211 555 0147\n`,
    `Same address as always.\n\nAda Lind\nQuarry Tools\n${address}`,
    "Please use this number.\n\n+49 211 555 0147\n\nAda Lind\n",
    "Call me here.\n+49 211 555 0147\nAda Lind\n",
    "This one.\n\nwww.quarry.example\n\nAda Lind\n",
  ])("%j", (value) => {
    expect(hidden(value)).toEqual(nothing);
  });

  const unsigned = card.replace("Kind regards\n\n", "");

  test("a signature without a sign-off counts when it is all there again", () => {
    for (const found of hidden(`${opening}${unsigned}`)) {
      expect(found).toHaveLength(6);
    }
  });

  test("one changed row in it stays visible alone", () => {
    const value = `${opening}${unsigned.replace("0147", "0199")}`;

    expect(hiddenIn([{ body: earlier }, { body: value }])).toEqual([
      ["signature", `Ada Lind\nQuarry Tools\n${address}`],
      ["signature", "www.quarry.example\n"],
    ]);
  });

  test("Keep digging, counts as a sign-off once a signature followed it", () => {
    const signOff = "Keep digging,";
    const part = `Ada Lind\nQuarry Tools\n${address}`;
    const current = { body: `${opening}${signOff}\n\n${part}` };

    expect(
      hiddenIn([
        { body: `The pump is ready.\n\n${signOff}\n\n${unsigned}` },
        current,
      ])
    ).toEqual([["signature", part]]);
    expect(hiddenIn([{ body: earlier }, current])).toEqual([]);
  });

  // "Ahoi" reads like "Contact" or "Billing address": a short heading above a card that the
  // sender sends as content, twice as well.
  test("a short line without a comma above the card is no sign-off, however often it stood there", () => {
    const part = `Ada Lind\nQuarry Tools\n${address}`;

    for (const heading of ["Ahoi", "Contact", "Billing address"]) {
      expect(
        hiddenIn([
          { body: `The pump is ready.\n\n${heading}\n\n${unsigned}` },
          { body: `${opening}${heading}\n\n${part}` },
        ])
      ).toEqual([]);
    }
  });

  test("another known sign-off counts", () => {
    expect(
      hiddenIn([
        { body: earlier },
        {
          body: `${opening}Best regards\n\nAda Lind\nQuarry Tools\n${address}`,
        },
      ])
    ).toEqual([["signature", `Ada Lind\nQuarry Tools\n${address}`]]);
  });
});

describe("HTML compares what its text does not spell", () => {
  test("a link target in the text of an HTML mail", () => {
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

describe("a known row that is now struck through stays visible", () => {
  const number = "+49 211 555 0147";
  const earlier = { body: `The pump is ready.\n\n${card}` };
  const thread = threadOf([earlier, { body }]);
  const html = inFormat("html", body);

  const sections = (value: string) =>
    parseHtmlEmailBody(value, { thread }).document.children.map(
      ({ signatureEvidence, type }) => [type, signatureEvidence]
    );

  const quoted = (format: "html" | "markdown", value: string) =>
    renderMailBody(quoteMailBody(parseMailBody({ format, value }, { thread })));

  test.each([
    ["markdown", inFormat("markdown", body), `~~${number}~~`],
    ["html", html, `<s>${number}</s>`],
    ["html", html, `<del>${number}</del>`],
    [
      "html",
      html,
      `<span style="text-decoration: line-through">${number}</span>`,
    ],
    ["html", html, `<s><div>${number}</div></s>`],
  ] as const)("%s", (format, value, struck) => {
    expect(quoted(format, value)).not.toContain(number);
    expect(quoted(format, value.replace(number, struck))).toContain(number);
  });

  test("in HTML read as text", () => {
    expect(sections(html)).toEqual([
      ["message", undefined],
      ["signature", undefined],
    ]);
    // The block recurs, so it is a signature, and it stays visible.
    expect(sections(html.replace(number, `<s>${number}</s>`))).toEqual([
      ["message", undefined],
      ["signature", "recurring"],
    ]);
  });
});

describe("rows are the same when a reader sees and reaches the same", () => {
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
  ])("%s proves nothing outside its own message", (row) => {
    expect(rowKey(row)).toBeUndefined();

    const current = `${body}${row}\n`;

    expect(
      hiddenIn([
        { body: `The pump is ready.\n\n${card}${row}\n` },
        { body: current },
      ])
        .map(([, value]) => value)
        .join("")
    ).not.toContain(row);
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

  test("an image that only its own message names cannot be compared", () => {
    expect(rowKey("![logo.png](cid:image001.png)")).toBeUndefined();
    expect(rowKey("[cid:image001.png]")).toBeUndefined();
    expect(
      rowKey("![logo.png](cid:image001.png)", () => "\u0000image:1\u0000")
    ).toBe("\u0000image:1\u0000");
  });
});

describe("a promotion row below the card's contact rows", () => {
  const promotion =
    "NEU: Unsere Neuigkeiten jetzt auch per [WhatsApp News](https://news.example/wa)\n";

  test("ends the card and stays message, however often it was sent", () => {
    const current = `${body}${promotion}`;

    expect(
      hiddenIn([
        { body: `The pump is ready.\n\n${card}${promotion}` },
        { body: current },
      ])
    ).toEqual([["signature", card]]);
  });

  test("with an order number keeps the card visible", () => {
    const order = `${card}Bestellnummer: 4711-22\n`;

    expect(
      hiddenIn([
        { body: `The pump is ready.\n\n${order}` },
        { body: `${opening}${order}` },
      ])
    ).toEqual([]);
  });
});
