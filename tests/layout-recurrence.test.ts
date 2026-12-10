import { describe, expect, test } from "vitest";

import {
  createMailThreads,
  keepsAuthoredText,
  parseEmailBody,
} from "../src/index.ts";
import type { SignatureEvidence, ThreadMessage } from "../src/index.ts";
import { elementKinds } from "../src/layout-recurrence.ts";
import { hiddenText } from "./authored.ts";

const from = "ada.lind@quarry.example";

// A card that the layout pass takes only with a sender: nothing but its mailbox is a contact.
const card =
  "Ada Lind\nTooling and fixtures\nHall 3, gate B\nQuarry Tools Northport\nShift A and shift C\nHRB 4711 Northport\nada.lind@quarry.example\n";

const signed =
  "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

const hours = "\nOffice hours:\n**Monday - Friday 10:00 – 14:00**\n";

type Mail = Partial<ThreadMessage> & { body: string };

// The sections of one mail of a conversation, as kind, evidence and text.
const read = (mails: readonly Mail[], at: number) => {
  const threads = createMailThreads(
    mails.map((mail, i) => ({ author: "Ada Lind", id: String(i), ...mail }))
  );

  return parseEmailBody(mails[at].body, {
    thread: threads.get(String(at)),
  }).children.map(({ type, value, signatureEvidence }) => [
    type,
    signatureEvidence,
    value.trim(),
  ]);
};

const hidden = (mails: readonly Mail[], at: number) => {
  const threads = createMailThreads(
    mails.map((mail, i) => ({ author: "Ada Lind", id: String(i), ...mail }))
  );

  return hiddenText(mails[at].body, { thread: threads.get(String(at)) });
};

describe("a block that ends two mails of one sender", () => {
  test("folds in a first mail without a From mailbox, and the next mail confirms it", () => {
    const mails = [
      { body: `The pump is ready.\n\n${card}` },
      { body: `Thanks, that works.\n\n${card}`, from },
    ];

    expect(read(mails.slice(0, 1), 0)).toEqual([
      ["message", undefined, `The pump is ready.\n\n${card}`.trim()],
    ]);

    expect(read(mails, 0)).toEqual([
      ["message", undefined, "The pump is ready."],
      ["signature", "recurring", card.trim()],
    ]);

    // Nobody knows whose mailbox the first mail came from, so nothing is hidden.
    expect(hidden(mails, 0)).toEqual([]);
    expect(hidden(mails, 1)).toEqual([]);
  });

  test("joins the card above it and stays visible until it was shown", () => {
    const mails = [
      { body: `The pump is ready.\n\n${signed}${hours}`, from },
      { body: `Thanks, that works.\n\n${signed}${hours}`, from },
    ];

    for (const at of [0, 1]) {
      expect(read(mails, at).at(-1)).toEqual([
        "signature",
        "recurring",
        hours.trim(),
      ]);
    }

    expect(
      read(mails.slice(0, 1), 0).some(
        (section) => section[0] === "message" && section[2] === hours.trim()
      )
    ).toBe(true);
  });

  test("keeps what the author typed above it", () => {
    const closing = "Thanks in advance!\n";

    const mails = [
      { body: `The pump is ready.\n\n${closing}${card}` },
      { body: `One more valve, same size.\n\n${closing}${card}`, from },
    ];

    expect(read(mails, 0)).toEqual([
      ["message", undefined, `The pump is ready.\n\n${closing}`.trim()],
      ["signature", "recurring", card.trim()],
    ]);
  });
});

describe("the evidence of a recurring block", () => {
  test("keeps its text for agents and tells a caller that the block is a signature", () => {
    const evidence: SignatureEvidence = "recurring";

    expect(keepsAuthoredText(evidence)).toBe(true);
  });

  test("gives way to no evidence once the reader was shown the block", () => {
    const mails = [
      { body: `The pump is ready.\n\n${card}`, from },
      { body: `Thanks, that works.\n\n${card}`, from },
    ];

    expect(read(mails, 0).at(-1)).toEqual([
      "signature",
      "recurring",
      card.trim(),
    ]);
    expect(read(mails, 1).at(-1)).toEqual([
      "signature",
      undefined,
      card.trim(),
    ]);
    expect(hidden(mails, 1)).toEqual([["signature", card]]);
  });
});

describe("what recurs without being a signature", () => {
  test("a mail that was sent again stays as it is", () => {
    const body = `The pump is ready.\n\n${card}`;

    expect(read([{ body }, { body, from }], 0)).toEqual([
      ["message", undefined, body.trim()],
    ]);
  });

  test("a colleague with the same footer confirms nothing", () => {
    const mails = [
      { body: `The pump is ready.\n\n${card}` },
      {
        author: "Ben Ward",
        body: `I will be on site as well.\n\n${card}`,
        from: "ben.ward@quarry.example",
      },
    ];

    expect(read(mails, 0)).toHaveLength(1);
  });

  test("a mail that the sender pasted below two replies keeps its text", () => {
    const first = `Hello Tom,\nthe pump is ready.\n\n${card}`;

    const mails = [
      { body: first },
      { body: `One more thing: the valve leaks.\n\n${first}` },
      { body: `And the gasket is missing too.\n\n${first}` },
    ];

    const message = read(mails, 2)
      .filter((section) => section[0] === "message")
      .map((section) => section[2])
      .join("\n");

    expect(message).toContain("Hello Tom,");
    expect(message).toContain("the pump is ready");
  });

  test("an unpunctuated line of a pasted mail is never hidden with its card", () => {
    const first = `Hello Tom,\nthe pump is ready\n\n${card}`;

    const mails = [
      { body: first, from },
      { body: `One more thing: the valve leaks.\n\n${first}`, from },
      { body: `And the gasket is missing too.\n\n${first}`, from },
    ];

    for (const at of [1, 2]) {
      expect(hidden(mails, at)).toEqual([["signature", card]]);
      expect(read(mails, at)[0][2]).toContain("the pump is ready");
    }
  });

  test("a card with another mailbox than the sender's is a contact, not a signature", () => {
    const supplier =
      "Nora Holt\nHolt Seals\n+49 30 555 0111\nnora@holt.example\n";

    const mails = [
      { body: `Please ask our supplier\n\n${supplier}`, from },
      { body: `As I said, ask them\n\n${supplier}`, from },
    ];

    expect(read(mails, 1)).toEqual([
      ["message", undefined, mails[1].body.trim()],
    ]);
  });

  test("a question below the card ends the block above it", () => {
    const question = "\nIs the delivery address still correct?\n";

    const mails = [
      { body: `The pump is ready.\n\n${signed}${hours}${question}`, from },
      { body: `Thanks, that works.\n\n${signed}${hours}${question}`, from },
    ];

    for (const at of [0, 1]) {
      expect(read(mails, at).at(-1)).toEqual([
        "message",
        undefined,
        question.trim(),
      ]);
    }
  });

  test("a login below the card keeps the rows around it authored", () => {
    const login = "Username: [ada.lind](https://quarry.example/login)\n";

    const mails = [
      { body: `Here are your details.\n\n${card}${login}` },
      { body: `As requested, again.\n\n${card}${login}`, from },
    ];

    expect(read(mails, 0)).toHaveLength(1);
  });
});

describe("the kinds of signature elements in a block", () => {
  test("a card holds several, a typed line none", () => {
    expect([...elementKinds(signed.trim().split("\n"))].toSorted()).toEqual([
      "mailbox",
      "phone",
      "postal",
      "sign-off",
    ]);

    expect(elementKinds(["The pump is ready"]).size).toBe(0);
    expect(elementKinds(["District court Northport, HRB 1234"])).toContain(
      "register"
    );
  });
});

// What the sender wrote in a mail, as agents see it: nothing of it is folded or hidden.
const written = (mails: readonly Mail[], at: number) =>
  read(mails, at)
    .filter((section) => section[0] === "message")
    .map((section) => section[2])
    .join("\n");

const reply = {
  author: "Tom Reed",
  body: "Noted, thanks.",
  from: "tom@lathe.example",
};

describe("a short line above a signature is what the author wrote", () => {
  const delimited =
    "-- \nAda Lind\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n";

  const answers = [
    "Approved",
    "Done",
    "Erledigt",
    "Ja",
    "See attached",
    "siehe Anhang",
    "Freigabe erteilt",
    "OK für mich",
    "Any update",
    "Wann kommt die Lieferung",
    "¿Hay novedades",
    "ご確認お願いします",
    "Proszę o pilny kontakt",
    "Approved\nGo live Friday",
  ];

  test.each(
    answers.flatMap((answer) => [
      [answer, "a delimited signature", delimited],
      [answer, "a card", signed],
    ])
  )("%s above %s", (answer, _, signature) => {
    const mails = [
      {
        body: `Hello Tom,\n\nI checked page one.\n${answer}\n\n${signature}`,
        from,
      },
      reply,
      {
        body: `Hello Tom,\n\nPage two is fine too.\n${answer}\n\n${signature}`,
        from,
      },
    ];

    for (const at of [0, 2]) {
      expect(written(mails, at)).toContain(answer);
    }
  });

  test("the first row of a mail that was pasted without a marker is no signature", () => {
    const first = `Offer 20 chairs\n\ncan you send it until Friday\n\n${signed}`;

    const mails = [
      { body: first, from },
      { body: `Hello Tom,\n\nany news on this\n\n${first}`, from },
    ];

    for (const at of [0, 1]) {
      expect(written(mails, at)).toContain("Offer 20 chairs");
    }
  });

  test("a greeting that is no sign-off stays above the card", () => {
    const closing = "Greetings from Northport\n";

    const mails = [
      { body: `The pump is ready.\n\n${closing}${signed}`, from },
      { body: `Thanks, that works.\n\n${closing}${signed}`, from },
    ];

    for (const at of [0, 1]) {
      expect(written(mails, at)).toContain(closing.trim());
    }
  });

  test("the sender's full name above a delimiter joins the signature", () => {
    const mails = [
      { body: `The pump is ready.\n\nAda Lind\n\n${delimited}`, from },
      { body: `Thanks, that works.\n\nAda Lind\n\n${delimited}`, from },
    ];

    // The name is folded with the signature in both mails. No rule but this pass found it,
    // so the second mail does not hide it.
    for (const at of [0, 1]) {
      expect(read(mails, at)[1]).toEqual([
        "signature",
        "recurring",
        "Ada Lind",
      ]);
      expect(hidden(mails, at).flat()).not.toContain("Ada Lind");
    }
  });
});

describe("a block that nothing ties to the sender is a contact that the author passes on", () => {
  const twice = (block: string, sender: string | undefined = from) => [
    {
      body: `Hello Tom,\n\nwe meet at the usual place\n\n${block}`,
      from: sender,
    },
    reply,
    { body: `Hello Tom,\n\nreminder for tomorrow\n\n${block}`, from: sender },
  ];

  test.each([
    [
      "a venue",
      "Hotel Heron\nMill Lane 12\n40210 Northport\nwww.hotel-heron.example\n+49 211 555 0100",
      from,
    ],
    [
      "a supplier's card without a mailbox",
      "Nora Holt\nHolt Seals Ltd\nwww.holt-seals.example\n+49 30 555 0111",
      from,
    ],
    [
      "a supplier's card from a sender at a public mail provider",
      "Nora Holt\nHolt Seals Ltd\nnora@holt-seals.example\n+49 30 555 0111",
      "ada.lind@gmail.com",
    ],
  ])("%s", (_, block, sender) => {
    const mails = twice(block, sender);

    for (const at of [0, 2]) {
      expect(written(mails, at)).toContain(block);
      expect(hidden(mails, at)).toEqual([]);
    }
  });

  // The layout pass reads this card as it did before; a repeat confirms nothing about it.
  test("a colleague's card on the sender's domain is not confirmed", () => {
    const mails = twice(
      "Ben Ward\nAccounting\nben.ward@quarry.example\n+49 211 555 0199"
    );

    for (const at of [0, 2]) {
      expect(read(mails, at).map((section) => section[1])).not.toContain(
        "recurring"
      );
    }
  });

  test("the sender's own card without a sign-off is a signature", () => {
    const own = "Ada Lind\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147";
    const mails = twice(own);

    expect(read(mails, 0).at(-1)).toEqual(["signature", "recurring", own]);
    expect(hidden(mails, 2)).toEqual([["signature", own]]);
  });
});

const signatureForms = (name: string) =>
  [
    [
      "a card",
      `Kind regards\n${name}\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n`,
    ],
    [
      "a delimited signature",
      `-- \n${name}\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n`,
    ],
  ] as const;

const ada = { author: "Ada Lind", from };

const mentioning = (
  line: string,
  signature: string,
  sender: { author: string; from?: string }
) => [
  {
    ...sender,
    body: `Hello Tom,\n\nI checked page one.\n\n${line}\n\n${signature}`,
  },
  reply,
  {
    ...sender,
    body: `Hello Tom,\n\nPage two is fine too.\n\n${line}\n\n${signature}`,
  },
  reply,
  {
    ...sender,
    body: `Hello Tom,\n\nPage three has a typo.\n\n${line}\n\n${signature}`,
  },
];

const nameOf = (author: string) => author.split(" | ")[0];

describe("a typed line that mentions the sender is what the author wrote", () => {
  const cases: [string, { author: string; from: string }][] = [
    ["Freigabe Quarry", ada],
    ["Quarry Website offline", ada],
    ["Termin bei Quarry", ada],
    ["Rechnung an Quarry GmbH", ada],
    ["Budget Quarry 5000 EUR", ada],
    ["Deadline Quarry Freitag 12 Uhr", ada],
    ["Quarry Login ada / Winter2026", ada],
    ["Approved by Ada", ada],
    ["Aprobado por Ada", ada],
    ["Validé pour Quarry", ada],
    ["Ada hier", ada],
    ["Ada (heute im Homeoffice)", ada],
    ["Quarry の件 承認", ada],
    ["Angebot 20 Stühle Quarry", ada],
    ["Согласовано Ада", { author: "Ада Линд", from }],
    ["Alles gut", { author: "Petra Gut", from: "petra.gut@quarry.example" }],
    ["Text zu lang", { author: "Peter Lang", from: "p.lang@quarry.example" }],
    [
      "Logo zu klein",
      { author: "Eva Klein", from: "eva.klein@quarry.example" },
    ],
    [
      "Sommer Kampagne stoppen",
      { author: "Maria Sommer", from: "m.sommer@quarry.example" },
    ],
    [
      "Bestellung stornieren",
      { author: "Quarry Bestellung", from: "bestellung@quarry.example" },
    ],
    [
      "Rechnung fehlt noch",
      { author: "Buchhaltung Quarry", from: "rechnung@quarry.example" },
    ],
    [
      "Einkauf wartet noch",
      { author: "Ada Lind", from: "einkauf@quarry.example" },
    ],
    [
      "Marketing Budget erhöhen",
      { author: "Ada Lind | Quarry Marketing", from },
    ],
    ["Freigabe Lind", { author: "Ada Lind", from: "ada.lind@gmail.com" }],
  ];

  test.each(
    cases.flatMap(([line, sender]) =>
      signatureForms(nameOf(sender.author)).flatMap(([form, signature]) => [
        [line, form, "with", signature, sender],
        [line, form, "without", signature, { author: sender.author }],
      ])
    )
  )("%s above %s, %s a From mailbox", (line, _, __, signature, sender) => {
    const mails = mentioning(line, signature, sender);

    for (const at of [0, 2, 4]) {
      expect(written(mails, at)).toContain(line);
    }
  });

  const bare = "Ada Lind\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n";

  test.each([
    "Termin bei Quarry",
    "Budget Quarry 5000 EUR",
    "www.quarry.example/upload",
    "quarry.example/angebot-4711",
  ])("%s above a card without a sign-off", (line) => {
    // The layout pass may fold the line with the card, as it did before. No repeat confirms
    // it, and the second mail does not hide it.
    for (const sender of [ada, { author: "Ada Lind" }]) {
      const mails = mentioning(line, bare, sender);

      for (const at of [0, 2]) {
        const sections = read(mails, at);

        expect(
          sections.filter(
            (section) =>
              section[1] === "recurring" && String(section[2]).includes(line)
          )
        ).toEqual([]);
        expect(JSON.stringify(hidden(mails, at))).not.toContain(line);
      }
    }
  });

  test.each(["Ada Lind", "i. A. Ada Lind", "A. Lind, Ada", "Ada Lind AL"])(
    "%s alone above a delimiter still joins the signature",
    (line) => {
      const mails = mentioning(line, signatureForms("Ada Lind")[1][1], ada);

      for (const at of [0, 2, 4]) {
        expect(read(mails, at)).toContainEqual([
          "signature",
          "recurring",
          line,
        ]);
      }
    }
  );

  // One name, the company or a greeting with a name can each be an answer.
  test.each(["Ada", "Lind", "i. A. Ada", "LG Ada", "Quarry", "Quarry GmbH"])(
    "%s alone above a signature stays what the author wrote",
    (line) => {
      for (const [, signature] of signatureForms("Ada Lind")) {
        const mails = mentioning(line, signature, ada);

        for (const at of [0, 2, 4]) {
          expect(written(mails, at)).toContain(line);
        }
      }
    }
  );
});

const passedOn = (block: string, sender: string | undefined) => [
  {
    body: `Hello Tom,\n\nthe answer from them is below.\n\n${block}`,
    from: sender,
  },
  reply,
  {
    body: `Hello Tom,\n\nhave you read their answer yet?\n\n${block}`,
    from: sender,
  },
];

describe("a card with somebody else's mailbox is not the sender's", () => {
  const supplier =
    "Lieferung erfolgt im Mai\nMit freundlichen Grüßen\nSam Low\nLow Chairs Ltd\nsam@low-chairs.example";

  const colleague =
    "Bitte wendet euch an Ben\n\nBen Ward\nQuarry Tools\nben.ward@quarry.example\n+49 211 555 0199";

  test.each([
    ["a supplier's closing that was pasted in", supplier, from],
    ["the same with a phone number", `${supplier}\n+44 20 5550100`, from],
    [
      "the same from a sender at a public mail provider",
      `${supplier}\n+44 20 5550100`,
      "ada.lind@gmail.com",
    ],
    ["a colleague's card below a referral", colleague, from],
    ["a colleague's card without a From mailbox", colleague, undefined],
  ])("%s", (_, block, sender) => {
    const mails = passedOn(block, sender);

    for (const at of [0, 2]) {
      expect(read(mails, at).map((section) => section[1])).not.toContain(
        "recurring"
      );
      expect(hidden(mails, at)).toEqual([]);
    }
  });

  // The layout pass decides about these as it did before; the recurrence pass adds nothing.
  test.each([
    ["the sender's sign-off and first name", "Best regards\nAda"],
    ["a greeting with the sender's first name", "LG Ada"],
  ])("%s above a supplier's card does not confirm the card", (_, closing) => {
    const mails = passedOn(
      `${closing}\n\nSam Low\nLow Chairs Ltd\nsam@low-chairs.example\n+44 20 5550100`,
      from
    );

    expect(read(mails, 0).map((section) => section[1])).not.toContain(
      "recurring"
    );
  });

  test("a card with the sender's full name and a shared mailbox elsewhere is the sender's", () => {
    const own =
      "Kind regards\nAda Lind // Tooling\nHarbour Works\noffice@harbour.example\nTel 0211 5550147";

    const mails = passedOn(own, from);

    expect(read(mails, 0).at(-1)).toEqual(["signature", "recurring", own]);
  });
});

// Review round 3. A line that somebody types twice recurs like a signature does, so nothing
// that only this pass calls a signature is ever hidden, and what reads like an answer is not
// folded either.
const rowsOf = (text: string) => text.split("\n");

// The rows of a mail that this pass confirmed as a signature.
const confirmed = (mails: readonly Mail[], at: number) =>
  read(mails, at)
    .filter((section) => section[1] === "recurring")
    .flatMap((section) => rowsOf(String(section[2])));

// The rows of a mail that stay message.
const kept = (mails: readonly Mail[], at: number) => rowsOf(written(mails, at));

// The earlier rules take these lines themselves, as they did in 0.6.1: a link or a mailbox
// alone above a sign-off, and a short line above or below a card that the layout pass reads
// as part of it. This pass must not confirm them; what those rules do is not its matter.
const layoutTakes = new Set(["www.quarry.example", from]);

const person = (author: string, mailbox: string) => ({
  author,
  from: mailbox,
});

const answers: [string, string, { author: string; from: string }][] = [
  [
    "a short word beside a name",
    "Will do",
    person("Will Young", "will.young@quarry.example"),
  ],
  [
    "a short word beside a name",
    "Am Freitag",
    person("Klaus Freitag", "k.freitag@quarry.example"),
  ],
  ["a short word beside a name", "Ok Ada", ada],
  [
    "a short word beside a name",
    "In Weiss",
    person("Jan Weiss", "jan.weiss@quarry.example"),
  ],
  [
    "a short word beside a name",
    "Ab morgen",
    person("Abel Morgen", "a.morgen@quarry.example"),
  ],
  [
    "a name that is an everyday word",
    "Lang",
    person("Peter Lang", "peter.lang@quarry.example"),
  ],
  [
    "a name that is an everyday word",
    "Weiss",
    person("Jan Weiss", "jan.weiss@quarry.example"),
  ],
  [
    "a name that is an everyday word",
    "Fine",
    person("Ann Fine", "ann.fine@quarry.example"),
  ],
  [
    "a word of the domain",
    "Design ok",
    person("Tina Roth", "tina@roth-design.example"),
  ],
  [
    "a word of the author label",
    "Support ok",
    person("Quarry Support Team", "ada.lind@quarry.example"),
  ],
  [
    "a word of a role mailbox",
    "Versand ok",
    person("Quarry Versand", "versand@quarry.example"),
  ],
  ["the company", "Quarry Tools", ada],
  ["the company", "Quarry Ltd", ada],
  ["the site", "www.quarry.example", ada],
  ["the own mailbox", from, ada],
  ["an emoji and the name", "ok 👍 Ada", ada],
];

describe("an answer that the sender types twice stays what the author wrote", () => {
  test.each(
    answers.flatMap(([kind, line, sender]) =>
      signatureForms(nameOf(sender.author)).flatMap(([form, signature]) => [
        [kind, line, form, "with", signature, sender],
        [kind, line, form, "without", signature, { author: sender.author }],
      ])
    )
  )(
    "%s: %s above %s, %s a From mailbox",
    (_, line, __, ___, signature, sender) => {
      const mails = mentioning(line, signature, sender);

      for (const at of [0, 2, 4]) {
        expect(confirmed(mails, at)).not.toContain(line);

        if (!layoutTakes.has(line)) {
          expect(kept(mails, at)).toContain(line);
        }
      }
    }
  );
});

// A card without a sign-off, with the typed line directly above it.
const bareCard = (name: string) =>
  `${name}\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n`;

const aboveBare = (line: string, sender: { author: string; from?: string }) =>
  [
    "Hello Tom, the same as always.",
    "The same place again.",
    "And once more.",
  ].flatMap((text, i) => [
    ...(i ? [reply] : []),
    {
      ...sender,
      body: `${text}\n\n${line}\n${bareCard(nameOf(sender.author))}`,
    },
  ]);

describe("what stands above a card without a sign-off can be an answer", () => {
  test.each([
    ...answers.map(([, line, sender]) => [line, sender] as const),
    ["Zimmer 204", ada],
    ["Bestellnummer 4711", ada],
    ["Morgen um 9", ada],
    ["ben@printshop.example", ada],
    ["Ben Stone\nben@printshop.example\n0171 5550100", ada],
    ["Ben 0171 5550100", ada],
  ] as const)("%s", (line, sender) => {
    for (const who of [sender, { author: sender.author }]) {
      const mails = aboveBare(line, who);

      // In the third mail the layout pass may fold the line with the card, as it did before.
      // This pass confirms it in none.
      for (const at of [0, 2, 4]) {
        // A line that reads like a row of the card stands in it once.
        const cardRows = rowsOf(bareCard(nameOf(sender.author)));

        for (const row of rowsOf(line)) {
          expect(
            confirmed(mails, at).filter((found) => found === row)
          ).toHaveLength(
            cardRows.includes(row) && confirmed(mails, at).length > 0 ? 1 : 0
          );
        }
      }
    }
  });
});

const belowSignature = (line: string, signature: string) =>
  [
    "I checked page one.",
    "Page two is fine too.",
    "Page three has a typo.",
  ].flatMap((text, i) => [
    ...(i ? [reply] : []),
    { ...ada, body: `Hello Tom,\n\n${text}\n\n${signature}\n${line}\n` },
  ]);

describe("a short line below a signature is not confirmed with it", () => {
  test.each(
    [
      "Danke",
      "Thanks",
      "Tom?",
      "Call me",
      "Bitte um Rückruf",
      "ok 👍 Ada",
    ].flatMap((line) =>
      [
        ["a card with a sign-off", signatureForms("Ada Lind")[0][1]],
        ["a card without a sign-off", bareCard("Ada Lind")],
      ].map(([form, signature]) => [line, form, signature])
    )
  )("%s below %s", (line, _, signature) => {
    const mails = belowSignature(line, signature);

    for (const at of [0, 2, 4]) {
      expect(confirmed(mails, at)).not.toContain(line);
    }
  });
});

// Review round 4.
const hiddenRows = (mails: readonly Mail[], at: number) =>
  hidden(mails, at).flatMap((section) => rowsOf(section[1]));

describe("a sentence that opens an earlier mail can simply be typed again", () => {
  const own =
    "Ada Lind\nQuarry Tools\n40210 Northport\nTel 0211 5550147\nwww.quarry.example";

  const again = "We will get back to you tomorrow.";

  const mails = [
    { body: `${again}\n\n${own}`, from },
    reply,
    { body: `${again}\n\n${own}`, from },
    reply,
    { body: `Hello Tom,\n\n${again}\n\n${own}\n\nNo`, from },
    reply,
    { body: `Hello Tom,\n\nCan you check that please?\n\n${own}\n\nNo`, from },
  ];

  test("the typed word below the card is never hidden", () => {
    for (const at of [4, 6]) {
      expect(hiddenRows(mails, at)).not.toContain("No");
      expect(hiddenRows(mails, at)).not.toContain(again);
    }

    expect(kept(mails, 4)).toContain("No");
  });

  test("a mail that was pasted in still keeps its text", () => {
    const first = `Hello Tom,\nthe pump is ready\n\n${own}`;

    const pasted = [
      { body: first, from },
      { body: `One more thing: the valve leaks.\n\n${first}`, from },
      { body: `And the gasket is missing too.\n\n${first}`, from },
    ];

    for (const at of [1, 2]) {
      expect(hiddenRows(pasted, at)).not.toContain("the pump is ready");
    }
  });
});

describe("a name that the sender types above the signature is not the name in it", () => {
  test.each([
    ["Ada Lind", "ada.lind@quarry.example"],
    ["Will Young", "will.young@quarry.example"],
    ["May Day", "may.day@quarry.example"],
    ["Анна Берг", "anna.berg@quarry.example"],
    ["منى حداد", "mona.haddad@quarry.example"],
  ])("%s", (name, mailbox) => {
    const signature = `Kind regards\n${name}\nHead of Sales\nQuarry Tools\n40210 Northport\nTel 0211 5550147\n${mailbox}\nwww.quarry.example`;

    const mails = [
      "The contact person is",
      "Again, the signatory is",
      "Once more, it is",
    ].flatMap((text, i) => [
      ...(i ? [reply] : []),
      {
        author: name,
        body: `Hello Tom,\n\n${text}\n${name}\n${signature}`,
        from: mailbox,
      },
    ]);

    for (const at of [0, 2, 4]) {
      const sections = read(mails, at);
      const shown = sections.flatMap((section) => rowsOf(String(section[2])));

      // The typed copy and the copy in the signature are both there.
      expect(shown.filter((row) => row === name)).toHaveLength(2);
      expect(hiddenRows(mails, at)).not.toContain(name);
    }
  });
});

describe("a line that only reads like the sender's name stays what the author wrote", () => {
  test.each(["Ada und Lind", "Ada and Lind", "ada lind"])("%s", (line) => {
    for (const [, signature] of signatureForms("Ada Lind")) {
      const mails = mentioning(line, signature, ada);

      for (const at of [0, 2, 4]) {
        expect(kept(mails, at)).toContain(line);
      }
    }
  });
});
