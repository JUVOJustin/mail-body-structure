import { lenzCard } from "./cards.fixture.ts";
import { br, coded } from "./sections.test-utils.ts";
import type {
  Code,
  EarlierMail,
  Format,
  Row,
  RowNote,
  SectionCase,
} from "./sections.test-utils.ts";

const ilka = {
  author: "Ilka Martens",
  from: "i.martens@hansen-bootsbau.example",
};

const ilkaCard = [
  "Ilka Martens",
  "Werkstattbüro",
  "Hansen Bootsbau",
  "Mo–Do 7:30–16 Uhr",
  "hansen-bootsbau.example",
];

const gerd = {
  author: "Gerd Petersen",
  body: [
    "Hallo Frau Martens,",
    "",
    "prima, ich komme am Montag gegen 10 Uhr vorbei.",
    "",
    "Gruß",
    "Gerd Petersen",
  ].join("\n"),
  from: "gerd.petersen@segelclub-schlei.example",
};

const aurora = {
  author: "Aurora Lindqvist",
  from: "aurora.lindqvist@nordljus-design.example",
};

const auroraCard = (phone: string) => [
  "Aurora Lindqvist",
  "Studio Nordljus",
  "Kajgatan 3, 123 45 Northport",
  phone,
  "nordljus-design.example",
];

const tilda = {
  author: "Tilda Okoye",
  body: [
    "Hi Aurora,",
    "",
    "Thanks, the colours look great. Can we see one more option for the cover?",
    "",
    "Best,",
    "Tilda",
  ].join("\n"),
  from: "tilda@okoye-press.example",
};

const firmFooter = [
  "Möller Steuerberatung PartG mbB",
  "Rathausplatz 1 · 12345 Northport",
  "www.moeller-stb.example",
];

const hanna = {
  author: "Hanna Lenz",
  from: "hl@lenz-beratung.example",
};

const hannaMail = (text: string, closing: string) =>
  [
    "Hallo Tobias,",
    "",
    text,
    "",
    closing,
    "Hanna",
    "",
    ...lenzCard.map((row) => (row === "" ? "" : row[1])),
  ].join("\n");

const tobias = {
  author: "Tobias Brandt",
  body: [
    "Hallo Hanna,",
    "",
    "anbei die nächsten Entwürfe für die Startseite.",
    "",
    "Viele Grüße",
    "Tobias",
  ].join("\n"),
  from: "tobias@studio-ostwind.example",
};

const threads: SectionCase[] = [
  {
    ...ilka,
    id: "thread-same-card",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Petersen,"],
      "",
      [
        "T",
        "die Rechnung für die Winterlagerung hängt an. Die Schlüssel liegen im Büro.",
      ],
      "",
      ...coded("S", ilkaCard),
    ],
    scenario: "card that the same sender used in an earlier mail",
    thread: [
      {
        ...ilka,
        body: [
          "Hallo Herr Petersen,",
          "",
          "Ihr Boot kann ab Montag abgeholt werden.",
          "",
          ...ilkaCard,
        ].join("\n"),
      },
      gerd,
    ],
  },
  {
    ...aurora,
    id: "thread-changed-phone",
    lang: "en",
    rows: [
      ["M", "Hi Tilda,"],
      "",
      ["T", "Two more cover options are attached, one with the photo cropped."],
      "",
      ...coded("S", auroraCard("").slice(0, 3)),
      ["*", "+46 31 555 0247"],
      ["S", "nordljus-design.example"],
    ],
    scenario: "recurring card with one changed phone row",
    thread: [
      {
        ...aurora,
        body: [
          "Hi Tilda,",
          "",
          "Here are the first layouts for the catalogue.",
          "",
          ...auroraCard("+46 31 555 0190"),
        ].join("\n"),
      },
      tilda,
    ],
  },
  {
    author: "Jonas Möller",
    from: "j.moeller@moeller-stb.example",
    id: "thread-colleague-footer",
    lang: "de",
    rows: [
      ["M", "Sehr geehrter Herr Kaya,"],
      "",
      [
        "T",
        "Frau Jansen ist ab heute im Urlaub, ich übernehme Ihre Unterlagen bis Ende Januar.",
      ],
      [
        "T",
        "Bitte schicken Sie mir noch die Kontoauszüge von Oktober bis Dezember.",
      ],
      "",
      ["S", "Mit freundlichen Grüßen"],
      ["S", "Jonas Möller"],
      ["S", "Steuerberater"],
      "",
      ...coded("S", firmFooter),
    ],
    scenario:
      "current sender's card with a company footer a colleague also used",
    thread: [
      {
        author: "Svenja Jansen",
        body: [
          "Sehr geehrter Herr Kaya,",
          "",
          "für die Erklärung 2024 fehlen uns noch die Belege zu Ihren Fahrtkosten.",
          "",
          "Mit freundlichen Grüßen",
          "Svenja Jansen",
          "Steuerfachangestellte",
          "",
          ...firmFooter,
        ].join("\n"),
        from: "s.jansen@moeller-stb.example",
      },
      {
        author: "Emre Kaya",
        body: [
          "Hallo Frau Jansen,",
          "",
          "die Belege reiche ich nächste Woche nach.",
          "",
          "Viele Grüße",
          "Emre Kaya",
        ].join("\n"),
        from: "emre.kaya@kaya-gastro.example",
      },
    ],
  },
  {
    author: "Malte Hinrichsen",
    from: "malte@hinrichsen-web.example",
    id: "thread-closing-name",
    lang: "de",
    rows: [
      ["M", "Hi Svea,"],
      "",
      ["T", "passt so, du kannst die Version heute Abend freigeben."],
      "",
      ["S", "Sonnige Grüße aus Kiel"],
      ["S", "Malte"],
    ],
    scenario: "closing and name repeated across mails of the sender",
    thread: [
      {
        author: "Malte Hinrichsen",
        body: [
          "Hi Svea,",
          "",
          "die Startseite ist auf dem Testserver, schau mal drüber.",
          "",
          "Sonnige Grüße aus Kiel",
          "Malte",
        ].join("\n"),
        from: "malte@hinrichsen-web.example",
      },
      {
        author: "Svea Lorenzen",
        body: [
          "Hallo Malte,",
          "",
          "sieht gut aus, nur das Logo ist auf dem Handy zu groß.",
          "",
          "Liebe Grüße",
          "Svea",
        ].join("\n"),
        from: "svea@lorenzen-reisen.example",
      },
      {
        author: "Malte Hinrichsen",
        body: [
          "Hi Svea,",
          "",
          "Logo ist kleiner, bitte noch einmal testen.",
          "",
          "Sonnige Grüße aus Kiel",
          "Malte",
        ].join("\n"),
        from: "malte@hinrichsen-web.example",
      },
      {
        author: "Svea Lorenzen",
        body: [
          "Hallo Malte,",
          "",
          "jetzt passt es. Soll ich die Version freigeben?",
          "",
          "Liebe Grüße",
          "Svea",
        ].join("\n"),
        from: "svea@lorenzen-reisen.example",
      },
    ],
  },
  {
    ...hanna,
    id: "thread-card-bold-tagline",
    lang: "de",
    rows: [
      ["M", "Hallo Tobias,"],
      "",
      ["T", "super, danke! Die Vorschau sieht schon richtig gut aus."],
      [
        "T",
        "Wollen wir am Mittwoch um 10 Uhr telefonieren und die offenen Punkte klären?",
      ],
      "",
      ["S", `Viele Grüße${br}`],
      ["S", "Hanna"],
      "",
      ...lenzCard,
    ],
    scenario:
      "closing, first name and a bold-tagline card that two earlier mails of the sender repeat",
    thread: [
      tobias,
      {
        ...hanna,
        body: hannaMail(
          "danke für die neuen Schriftmuster, ich melde mich morgen dazu.",
          `Viele Grüße${br}`
        ),
      },
      tobias,
      {
        ...hanna,
        body: hannaMail(
          "wir bleiben bei Variante B. Schönes Wochenende!",
          `Liebe Grüße${br}`
        ),
      },
      tobias,
    ],
  },
  {
    ...hanna,
    id: "thread-card-typed-bold-line",
    lang: "de",
    rows: [
      ["M", "Hallo Tobias,"],
      "",
      ["T", "**Bitte gib die Startseite erst nach meinem Okay frei.**"],
      ["T", "Ich schaue sie mir heute Abend in Ruhe an."],
      "",
      ["*", `Bis dann, viele Grüße${br}`],
      ["*", "Hanna"],
      "",
      ...lenzCard.map((row) => (row === "" ? row : (["*", row[1]] as const))),
    ],
    scenario:
      "guard: a typed bold line above a card that earlier mails of the sender repeat",
    thread: [
      tobias,
      {
        ...hanna,
        body: hannaMail(
          "danke für die neuen Schriftmuster, ich melde mich morgen dazu.",
          `Viele Grüße${br}`
        ),
      },
      tobias,
      {
        ...hanna,
        body: hannaMail(
          "wir bleiben bei Variante B. Schönes Wochenende!",
          `Liebe Grüße${br}`
        ),
      },
      tobias,
    ],
  },
];

const codeNames = new Map<string, Code>([
  ["*", "*"],
  ["F", "F"],
  ["F.layout", "F.layout"],
  ["F.recurring", "F.recurring"],
  ["F.sender", "F.sender"],
  ["H", "H"],
  ["H.none", "H.none"],
  ["M", "M"],
  ["Q", "Q"],
  ["S", "S"],
  ["T", "T"],
]);

const expand = (reading: string) =>
  reading.split(" ").flatMap((token) => {
    const [name = "", count = "1"] = token.split("×");
    const code = codeNames.get(name);

    if (!code) {
      throw new Error(`Unknown code ${name} in ${reading}`);
    }

    return Array.from({ length: Number(count) }, () => code);
  });

type Coder = (line: string, at: number) => readonly [Code, RowNote?];

const coderOf = (reading: string) => {
  const [text = "", ...others] = reading.split("; ");

  const byFormat = new Map(
    others.map((part) => {
      const [format = "", ...codes] = part.split(" ");

      return [format, codes.join(" ")] as const;
    })
  );

  const html = byFormat.get("html");
  const markdown = byFormat.get("markdown");

  const textCodes = expand(text);
  const htmlCodes = html === undefined ? textCodes : expand(html);
  const markdownCodes = markdown === undefined ? textCodes : expand(markdown);

  const coder: Coder = (line, at) => {
    const code = textCodes[at];

    if (!code) {
      throw new Error(`No code for ${line} in ${text}`);
    }

    const note: RowNote = {};

    if (htmlCodes[at] !== code) {
      note.html = htmlCodes[at];
    }

    if (markdownCodes[at] !== code) {
      note.markdown = markdownCodes[at];
    }

    return Object.keys(note).length > 0 ? [code, note] : [code];
  };

  return { coder, size: textCodes.length };
};

const rowsBy = (body: string, coder: Coder) => {
  let at = 0;

  return body.split("\n").map((line) => {
    if (line.trim() === "") {
      return "" satisfies Row;
    }

    const [code, note] = coder(line, at);

    at += 1;

    return note
      ? ([code, line, note] satisfies Row)
      : ([code, line] satisfies Row);
  });
};

const readAs = (body: string, reading: string) => {
  const { coder, size } = coderOf(reading);
  const read = rowsBy(body, coder);

  if (read.filter((row) => row !== "").length !== size) {
    throw new Error(
      `The reading ${JSON.stringify(reading)} does not fit ${body}`
    );
  }

  return read;
};

const withBody = (item: SectionCase, body: string) => {
  const joined = item.rows.map((row) => (row === "" ? "" : row[1])).join("\n");

  return joined === body ? item : { ...item, input: { text: body } };
};

interface Mail extends EarlierMail {
  author: string;
  body: string;
}

interface Place {
  id: string;
  lang?: string;
  scenario: string;
  formats?: readonly Format[];
}

const mailAt = (
  place: Place,
  mails: readonly Mail[],
  at: number,
  reading: string
) => {
  const mail = mails[at];

  if (!mail) {
    throw new Error(`No mail at ${at} for ${place.id}`);
  }

  const { author, body, from } = mail;

  const item: SectionCase = {
    author,
    lang: "en",
    later: mails.slice(at + 1),
    ...place,
    rows: readAs(body, reading),
    thread: mails.slice(0, at),
  };

  return withBody(from === undefined ? item : { ...item, from }, body);
};

const lind = "ada.lind@quarry.example";
const ada = { author: "Ada Lind", from: lind };

const reed = {
  author: "Tom Reed",
  body: "Noted, thanks.",
  from: "tom@lathe.example",
};

const quarryCard =
  "Ada Lind\nTooling and fixtures\nHall 3, gate B\nQuarry Tools Northport\nShift A and shift C\nHRB 4711 Northport\nada.lind@quarry.example\n";

const signedCard =
  "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

const officeHours = "\nOffice hours:\n**Monday - Friday 10:00 – 14:00**\n";

const delimitedCard =
  "-- \nAda Lind\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n";

const byAda = (body: string, from?: string) =>
  from === undefined
    ? { author: "Ada Lind", body }
    : { author: "Ada Lind", body, from };

const pumpMails = (first?: string) => [
  byAda(`The pump is ready.\n\n${quarryCard}`, first),
  byAda(`Thanks, that works.\n\n${quarryCard}`, lind),
];

const hoursMails = [
  byAda(`The pump is ready.\n\n${signedCard}${officeHours}`, lind),
  byAda(`Thanks, that works.\n\n${signedCard}${officeHours}`, lind),
];

const pastedMails = (first: string, from?: string) =>
  [
    first,
    `One more thing: the valve leaks.\n\n${first}`,
    `And the gasket is missing too.\n\n${first}`,
  ].map((body) => byAda(body, from));

const questionMails = [
  byAda(
    `The pump is ready.\n\n${signedCard}${officeHours}\nIs the delivery address still correct?\n`,
    lind
  ),
  byAda(
    `Thanks, that works.\n\n${signedCard}${officeHours}\nIs the delivery address still correct?\n`,
    lind
  ),
];

const recurringBlocks: SectionCase[] = [
  mailAt(
    {
      id: "recurring-first-alone",
      scenario:
        "a card in a first mail without a From mailbox stays message alone",
    },
    pumpMails().slice(0, 1),
    0,
    "M×8"
  ),
  mailAt(
    {
      id: "recurring-first-confirmed",
      scenario:
        "a card in a first mail without a From mailbox folds once the next mail of the sender repeats it",
    },
    pumpMails(),
    0,
    "M F.recurring×7"
  ),
  mailAt(
    {
      id: "recurring-second-confirms",
      scenario:
        "the next mail with a From mailbox repeats the card and folds it",
    },
    pumpMails(),
    1,
    "M F.recurring×7"
  ),
  mailAt(
    {
      id: "recurring-hours-alone",
      scenario: "office hours below a card stay message in a single mail",
    },
    hoursMails.slice(0, 1),
    0,
    "M F.sender×7 M M"
  ),
  mailAt(
    {
      id: "recurring-hours-first",
      scenario: "office hours that end two mails join the card above them",
    },
    hoursMails,
    0,
    "M F.sender×7 F.recurring×2"
  ),
  mailAt(
    {
      id: "recurring-hours-second",
      scenario: "office hours join the card in the repeat too",
    },
    hoursMails,
    1,
    "M F.sender×7 F.recurring×2"
  ),
  mailAt(
    {
      id: "recurring-keeps-typed-above",
      scenario:
        "a thanks typed above a recurring block is what the author wrote",
    },
    [
      byAda(`The pump is ready.\n\nThanks in advance!\n${quarryCard}`),
      byAda(
        `One more valve, same size.\n\nThanks in advance!\n${quarryCard}`,
        lind
      ),
    ],
    0,
    "M T F.recurring×7"
  ),
  mailAt(
    {
      id: "recurring-shown-first",
      scenario: "a recurring block folds until the reader was shown it",
    },
    pumpMails(lind),
    0,
    "M F.recurring×7"
  ),
  mailAt(
    {
      id: "recurring-shown-hidden",
      scenario: "once shown, the recurring block is hidden without evidence",
    },
    pumpMails(lind),
    1,
    "M H.none×7"
  ),
  mailAt(
    {
      id: "recurring-sent-again",
      scenario: "a mail that was sent again stays as it is",
    },
    [
      byAda(`The pump is ready.\n\n${quarryCard}`),
      byAda(`The pump is ready.\n\n${quarryCard}`, lind),
    ],
    0,
    "M×8"
  ),
  mailAt(
    {
      id: "recurring-colleague-footer",
      scenario: "a colleague with the same footer confirms nothing",
    },
    [
      byAda(`The pump is ready.\n\n${quarryCard}`),
      {
        author: "Ben Ward",
        body: `I will be on site as well.\n\n${quarryCard}`,
        from: "ben.ward@quarry.example",
      },
    ],
    0,
    "M×8"
  ),
  mailAt(
    {
      id: "recurring-pasted-below-replies",
      scenario:
        "a mail that the sender pasted below two replies keeps its text",
    },
    pastedMails(`Hello Tom,\nthe pump is ready.\n\n${quarryCard}`),
    2,
    "M×10"
  ),
  ...[1, 2].map((at) =>
    mailAt(
      {
        id: `recurring-pasted-unpunctuated-${at}`,
        scenario:
          "an unpunctuated line of a pasted mail is never hidden with its card",
      },
      pastedMails(`Hello Tom,\nthe pump is ready\n\n${quarryCard}`, lind),
      at,
      "M M T H.none×7"
    )
  ),
  mailAt(
    {
      id: "recurring-other-mailbox-contact",
      scenario:
        "a card with another mailbox than the sender's is a contact, not a signature",
    },
    [
      byAda(
        "Please ask our supplier\n\nNora Holt\nHolt Seals\n+49 30 555 0111\nnora@holt.example\n",
        lind
      ),
      byAda(
        "As I said, ask them\n\nNora Holt\nHolt Seals\n+49 30 555 0111\nnora@holt.example\n",
        lind
      ),
    ],
    1,
    "M×5"
  ),
  ...[0, 1].map((at) =>
    mailAt(
      {
        id: `recurring-question-below-${at}`,
        scenario: "a question below the card ends the block above it",
      },
      questionMails,
      at,
      "M F.sender×7 F.recurring×2 T"
    )
  ),
  mailAt(
    {
      id: "recurring-login-below",
      scenario: "a login below the card keeps the rows around it authored",
    },
    [
      byAda(
        `Here are your details.\n\n${quarryCard}Username: [ada.lind](https://quarry.example/login)\n`
      ),
      byAda(
        `As requested, again.\n\n${quarryCard}Username: [ada.lind](https://quarry.example/login)\n`,
        lind
      ),
    ],
    0,
    "M×9"
  ),
];

const shortAnswers = [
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

const shortAnswerCases = shortAnswers.flatMap((answer, index) => {
  const typed = answer
    .split("\n")
    .map(() => "T")
    .join(" ");

  return (
    [
      ["delimited", delimitedCard, "H.none×5"],
      ["card", signedCard, "F.sender×7"],
    ] as const
  ).flatMap(([form, signature, signatureCodes]) => {
    const mails = [
      byAda(
        `Hello Tom,\n\nI checked page one.\n${answer}\n\n${signature}`,
        lind
      ),
      reed,
      byAda(
        `Hello Tom,\n\nPage two is fine too.\n${answer}\n\n${signature}`,
        lind
      ),
    ];

    return [0, 2].map((at) =>
      mailAt(
        {
          id: `short-answer-${index}-${form}-${at}`,
          scenario: `${answer.replace("\n", " / ")} typed above a ${form === "card" ? "card" : "delimited signature"} is what the author wrote`,
        },
        mails,
        at,
        `M M ${typed} ${signatureCodes}`
      )
    );
  });
});

const pastedOffer = `Offer 20 chairs\n\ncan you send it until Friday\n\n${signedCard}`;

const offerMails = [
  byAda(pastedOffer, lind),
  byAda(`Hello Tom,\n\nany news on this\n\n${pastedOffer}`, lind),
];

const greetingMails = [
  byAda(`The pump is ready.\n\nGreetings from Northport\n${signedCard}`, lind),
  byAda(`Thanks, that works.\n\nGreetings from Northport\n${signedCard}`, lind),
];

const fullNameMails = [
  byAda(`The pump is ready.\n\nAda Lind\n\n${delimitedCard}`, lind),
  byAda(`Thanks, that works.\n\nAda Lind\n\n${delimitedCard}`, lind),
];

const typedAbove: SectionCase[] = [
  ...shortAnswerCases,
  mailAt(
    {
      id: "pasted-first-row-0",
      scenario:
        "the first row of a mail that was pasted without a marker is no signature",
    },
    offerMails,
    0,
    "T M F.sender×7"
  ),
  mailAt(
    {
      id: "pasted-first-row-1",
      scenario:
        "the first row of a mail that was pasted without a marker stays message below a new answer",
    },
    offerMails,
    1,
    "M M T M F.sender×7"
  ),
  ...[0, 1].map((at) =>
    mailAt(
      {
        id: `greeting-no-signoff-${at}`,
        scenario: "a greeting that is no sign-off stays above the card",
      },
      greetingMails,
      at,
      "M T F.sender×7"
    )
  ),
  ...[0, 1].map((at) =>
    mailAt(
      {
        id: `full-name-above-delimiter-${at}`,
        scenario:
          "the sender's full name above a delimiter joins the signature",
      },
      fullNameMails,
      at,
      "M F.recurring H.none×5"
    )
  ),
];

const meetTwice = (block: string, sender: string) => [
  byAda(`Hello Tom,\n\nwe meet at the usual place\n\n${block}`, sender),
  reed,
  byAda(`Hello Tom,\n\nreminder for tomorrow\n\n${block}`, sender),
];

const passedContacts = [
  [
    "venue",
    "Hotel Heron\nMill Lane 12\n40210 Northport\nwww.hotel-heron.example\n+49 211 555 0100",
    lind,
    ["M×7", "M×7"],
  ],
  [
    "supplier-no-mailbox",
    "Nora Holt\nHolt Seals Ltd\nwww.holt-seals.example\n+49 30 555 0111",
    lind,
    ["M×6", "M×6"],
  ],
  [
    "supplier-public-provider",
    "Nora Holt\nHolt Seals Ltd\nnora@holt-seals.example\n+49 30 555 0111",
    "ada.lind@gmail.com",
    ["M×6", "M×6"],
  ],
  [
    "colleague-same-domain",
    "Ben Ward\nAccounting\nben.ward@quarry.example\n+49 211 555 0199",
    lind,
    ["M M F.layout×4", "M M F.layout×4"],
  ],
  [
    "own-card-no-signoff",
    "Ada Lind\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147",
    lind,
    ["M M F.recurring×4", "M M H.none×4"],
  ],
] as const;

const passedContactCases = passedContacts.flatMap(
  ([name, block, sender, readings]) =>
    [0, 2].map((at, position) =>
      mailAt(
        {
          id: `passed-contact-${name}-${at}`,
          scenario: `a block that the author passes on twice: ${name}`,
        },
        meetTwice(block, sender),
        at,
        readings[position] ?? ""
      )
    )
);

interface Sender {
  author: string;
  from?: string;
}

const signatureForms = (name: string) =>
  [
    [
      "card",
      `Kind regards\n${name}\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n`,
    ],
    [
      "delimited",
      `-- \n${name}\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n`,
    ],
  ] as const;

const threePages = (line: string, signature: string, sender: Sender) => [
  {
    ...sender,
    body: `Hello Tom,\n\nI checked page one.\n\n${line}\n\n${signature}`,
  },
  reed,
  {
    ...sender,
    body: `Hello Tom,\n\nPage two is fine too.\n\n${line}\n\n${signature}`,
  },
  reed,
  {
    ...sender,
    body: `Hello Tom,\n\nPage three has a typo.\n\n${line}\n\n${signature}`,
  },
];

const nameOf = (author: string) => author.split(" | ")[0] ?? author;

const modesOf = (sender: Sender) =>
  [
    ["from", sender],
    ["no-from", { author: sender.author }],
  ] as const;

const mentions: [string, Sender][] = [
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
  ["Согласовано Ада", { author: "Ада Линд", from: lind }],
  ["Alles gut", { author: "Petra Gut", from: "petra.gut@quarry.example" }],
  ["Text zu lang", { author: "Peter Lang", from: "p.lang@quarry.example" }],
  ["Logo zu klein", { author: "Eva Klein", from: "eva.klein@quarry.example" }],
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
    { author: "Ada Lind | Quarry Marketing", from: lind },
  ],
  ["Freigabe Lind", { author: "Ada Lind", from: "ada.lind@gmail.com" }],
];

const mentionCases = mentions.flatMap(([line, sender], index) =>
  signatureForms(nameOf(sender.author)).flatMap(([form, signature]) =>
    modesOf(sender).flatMap(([mode, who]) =>
      [0, 2, 4].map((at) =>
        mailAt(
          {
            id: `mention-${index}-${form}-${mode}-${at}`,
            scenario: `${line} above a ${form} is what the author wrote`,
          },
          threePages(line, signature, who),
          at,
          "M M T H.none×5"
        )
      )
    )
  )
);

const bareSignature = (name: string) =>
  `${name}\nQuarry Tools\nwww.quarry.example\nTel 0211 5550147\n`;

const bareMentions = [
  ["Termin bei Quarry", "M M F.layout F.recurring×4"],
  ["Budget Quarry 5000 EUR", "M M F.layout H.none×4"],
  ["www.quarry.example/upload", "M M F.layout H.none×4"],
  ["quarry.example/angebot-4711", "M M F.layout H.none×4"],
] as const;

const bareMentionCases = bareMentions.flatMap(([line, repeatedFrom], index) =>
  modesOf(ada).flatMap(([mode, who]) =>
    [0, 2].map((at) => {
      const repeated =
        mode === "from" ? repeatedFrom : "M M F.layout F.recurring×4";

      return mailAt(
        {
          id: `mention-bare-${index}-${mode}-${at}`,
          scenario: `${line} above a card without a sign-off`,
        },
        threePages(line, bareSignature("Ada Lind"), who),
        at,
        at === 0 ? "M M T F.recurring×4" : repeated
      );
    })
  )
);

const mentionedNames: SectionCase[] = [
  ...["Ada Lind", "i. A. Ada Lind", "A. Lind, Ada", "Ada Lind AL"].flatMap(
    (line, index) =>
      [0, 2, 4].map((at) =>
        mailAt(
          {
            id: `name-above-delimiter-${index}-${at}`,
            scenario: `${line} alone above a delimiter joins the signature`,
          },
          threePages(line, signatureForms("Ada Lind")[1][1], ada),
          at,
          "M M F.recurring H.none×5"
        )
      )
  ),
  ...["Ada", "Lind", "i. A. Ada", "Quarry", "Quarry GmbH"].flatMap(
    (line, index) =>
      signatureForms("Ada Lind").flatMap(([form, signature]) =>
        [0, 2, 4].map((at) =>
          mailAt(
            {
              id: `part-name-above-${index}-${form}-${at}`,
              scenario: `${line} alone above a ${form} is what the author wrote`,
            },
            threePages(line, signature, ada),
            at,
            "M M T H.none×5"
          )
        )
      )
  ),
  ...signatureForms("Ada Lind").flatMap(([form, signature]) =>
    [0, 2, 4].map((at) =>
      mailAt(
        {
          id: `loose-signoff-${form}-${at}`,
          scenario: `a loose sign-off with the name above a ${form} stays in view`,
        },
        threePages("LG Ada", signature, ada),
        at,
        "M M F.layout H.none×5"
      )
    )
  ),
  ...["Ada und Lind", "Ada and Lind", "ada lind"].flatMap((line, index) =>
    signatureForms("Ada Lind").flatMap(([form, signature]) =>
      [0, 2, 4].map((at) =>
        mailAt(
          {
            id: `like-name-${index}-${form}-${at}`,
            scenario: `${line} only reads like the sender's name`,
          },
          threePages(line, signature, ada),
          at,
          "M M T H.none×5"
        )
      )
    )
  ),
];

const passedOn = (block: string, sender?: string) => [
  byAda(`Hello Tom,\n\nthe answer from them is below.\n\n${block}`, sender),
  reed,
  byAda(`Hello Tom,\n\nhave you read their answer yet?\n\n${block}`, sender),
];

const supplierReply =
  "Lieferung erfolgt im Mai\nMit freundlichen Grüßen\nSam Low\nLow Chairs Ltd\nsam@low-chairs.example";

const colleagueReferral =
  "Bitte wendet euch an Ben\n\nBen Ward\nQuarry Tools\nben.ward@quarry.example\n+49 211 555 0199";

const otherCards: SectionCase[] = [
  ...(
    [
      ["supplier-closing", supplierReply, lind, "M×7"],
      ["supplier-phone", `${supplierReply}\n+44 20 5550100`, lind, "M×8"],
      [
        "supplier-public-provider",
        `${supplierReply}\n+44 20 5550100`,
        "ada.lind@gmail.com",
        "M×8",
      ],
      ["colleague-referral", colleagueReferral, lind, "M×7"],
      ["colleague-no-from", colleagueReferral, undefined, "M×7"],
    ] as const
  ).flatMap(([name, block, sender, reading]) =>
    [0, 2].map((at) =>
      mailAt(
        {
          id: `other-card-${name}-${at}`,
          scenario: `a card with somebody else's mailbox is not the sender's: ${name}`,
        },
        passedOn(block, sender),
        at,
        reading
      )
    )
  ),
  mailAt(
    {
      id: "other-card-signoff-first-name",
      scenario:
        "the sender's sign-off above a supplier's card does not confirm the card",
    },
    passedOn(
      "Best regards\nAda\n\nSam Low\nLow Chairs Ltd\nsam@low-chairs.example\n+44 20 5550100",
      lind
    ),
    0,
    "M M F.layout×6"
  ),
  mailAt(
    {
      id: "other-card-greeting-first-name",
      scenario:
        "the sender's greeting above a supplier's card does not confirm the card",
    },
    passedOn(
      "LG Ada\n\nSam Low\nLow Chairs Ltd\nsam@low-chairs.example\n+44 20 5550100",
      lind
    ),
    0,
    "M M F.layout×5"
  ),
  mailAt(
    {
      id: "other-card-shared-mailbox",
      scenario:
        "a card with the sender's full name and a shared mailbox elsewhere is the sender's",
    },
    passedOn(
      "Kind regards\nAda Lind // Tooling\nHarbour Works\noffice@harbour.example\nTel 0211 5550147",
      lind
    ),
    0,
    "M M F.recurring×5"
  ),
];

const person = (author: string, from: string) => ({ author, from });

const typedTwice: [string, Sender][] = [
  ["Will do", person("Will Young", "will.young@quarry.example")],
  ["Am Freitag", person("Klaus Freitag", "k.freitag@quarry.example")],
  ["Ok Ada", ada],
  ["In Weiss", person("Jan Weiss", "jan.weiss@quarry.example")],
  ["Ab morgen", person("Abel Morgen", "a.morgen@quarry.example")],
  ["Lang", person("Peter Lang", "peter.lang@quarry.example")],
  ["Weiss", person("Jan Weiss", "jan.weiss@quarry.example")],
  ["Fine", person("Ann Fine", "ann.fine@quarry.example")],
  ["Design ok", person("Tina Roth", "tina@roth-design.example")],
  ["Support ok", person("Quarry Support Team", lind)],
  ["Versand ok", person("Quarry Versand", "versand@quarry.example")],
  ["Quarry Tools", ada],
  ["Quarry Ltd", ada],
  ["www.quarry.example", ada],
  [lind, ada],
  ["ok 👍 Ada", ada],
];

const ownSite = typedTwice.findIndex(([line]) => line === "www.quarry.example");
const ownMailbox = typedTwice.findIndex(([line]) => line === lind);

const typedTwiceReading = (index: number, mode: string, at: number) => {
  const folds = (index === ownSite || index === ownMailbox) && mode === "from";
  const foldsRepeated = index === ownMailbox && at > 0;

  return folds || foldsRepeated ? "M M F.layout H.none×5" : "M M T H.none×5";
};

const typedTwiceCases = typedTwice.flatMap(([line, sender], index) =>
  signatureForms(nameOf(sender.author)).flatMap(([form, signature]) =>
    modesOf(sender).flatMap(([mode, who]) =>
      [0, 2, 4].map((at) =>
        mailAt(
          {
            id: `answer-twice-${index}-${form}-${mode}-${at}`,
            scenario: `${line} typed twice above a ${form} stays what the author wrote`,
          },
          threePages(line, signature, who),
          at,
          typedTwiceReading(index, mode, at)
        )
      )
    )
  )
);

const aboveBareSignature = (line: string, sender: Sender) =>
  [
    "Hello Tom, the same as always.",
    "The same place again.",
    "And once more.",
  ].flatMap((text, index) => [
    ...(index > 0 ? [reed] : []),
    {
      ...sender,
      body: `${text}\n\n${line}\n${bareSignature(nameOf(sender.author))}`,
    },
  ]);

const shownOnce = [
  "M T F.recurring×4",
  "M F.layout F.recurring×4",
  "M F.layout F.recurring×4",
];

const foldedAlways = [
  "M F.layout F.recurring×4",
  "M F.layout F.recurring×4",
  "M F.layout F.recurring×4",
];

const hiddenLater = [
  "M T F.recurring×4",
  "M F.layout H.none×4",
  "M F.layout H.none×4",
];

const foldedThenHidden = [
  "M F.layout F.recurring×4",
  "M F.layout H.none×4",
  "M F.layout H.none×4",
];

const layoutOnly = [
  "M T F.layout×4",
  "M F.layout F.layout×4",
  "M F.layout F.layout×4",
];

const neverFolded = [
  "M T F.recurring×4",
  "M T F.recurring×4",
  "M T F.recurring×4",
];

const typedContact = [
  "M T T T F.recurring×4",
  "M F.layout×3 F.recurring×4",
  "M F.layout×3 F.recurring×4",
];

const typedTwiceAbove = [
  [shownOnce, shownOnce],
  [foldedThenHidden, foldedAlways],
  [foldedThenHidden, foldedAlways],
  [foldedThenHidden, foldedAlways],
  [hiddenLater, shownOnce],
  [foldedThenHidden, foldedAlways],
  [foldedThenHidden, foldedAlways],
  [foldedThenHidden, foldedAlways],
  [layoutOnly, shownOnce],
  [shownOnce, layoutOnly],
  [shownOnce, shownOnce],
  [foldedAlways, shownOnce],
  [foldedAlways, foldedAlways],
  [shownOnce, shownOnce],
  [shownOnce, shownOnce],
  [hiddenLater, shownOnce],
] as const;

const aboveBare: (readonly [
  string,
  Sender,
  readonly string[],
  readonly string[],
])[] = [
  ...typedTwice.map(([line, sender], index) => {
    const [withFrom, withoutFrom] = typedTwiceAbove[index] ?? [
      neverFolded,
      neverFolded,
    ];

    return [line, sender, withFrom, withoutFrom] as const;
  }),
  ["Zimmer 204", ada, shownOnce, shownOnce],
  ["Bestellnummer 4711", ada, shownOnce, shownOnce],
  ["Morgen um 9", ada, shownOnce, shownOnce],
  ["ben@printshop.example", ada, shownOnce, shownOnce],
  [
    "Ben Stone\nben@printshop.example\n0171 5550100",
    ada,
    typedContact,
    typedContact,
  ],
  ["Ben 0171 5550100", ada, neverFolded, neverFolded],
];

const aboveBareCases = aboveBare.flatMap(
  ([line, sender, withFrom, withoutFrom], index) =>
    modesOf(sender).flatMap(([mode, who]) =>
      [0, 2, 4].map((at, position) =>
        mailAt(
          {
            id: `above-bare-${index}-${mode}-${at}`,
            scenario: `${line.replaceAll("\n", " / ")} above a card without a sign-off can be an answer`,
          },
          aboveBareSignature(line, who),
          at,
          (mode === "from" ? withFrom : withoutFrom)[position] ?? ""
        )
      )
    )
);

const belowSignature = (line: string, signature: string) =>
  [
    "I checked page one.",
    "Page two is fine too.",
    "Page three has a typo.",
  ].flatMap((text, index) => [
    ...(index > 0 ? [reed] : []),
    { ...ada, body: `Hello Tom,\n\n${text}\n\n${signature}\n${line}\n` },
  ]);

const confirmedThenHidden = [
  "M M F.recurring×4 F.layout",
  "M M H.none×4 F.layout",
  "M M H.none×4 F.layout",
];

const recurringAbove = [
  "M M F.recurring×4 T",
  "M M F.recurring×4 T",
  "M M F.recurring×4 T",
];

const belowLines = [
  ["Danke", "M M H.none×5 F.layout", recurringAbove],
  ["Thanks", "M M H.none×5 F.layout", recurringAbove],
  ["Tom?", "M M F.layout×5 T", recurringAbove],
  ["Call me", "M M F.layout×5 T", confirmedThenHidden],
  [
    "Bitte um Rückruf",
    "M M F.layout×5 T",
    ["M M F.recurring×4 T", "M M F.recurring×4 T", "M M H.none×4 T"],
  ],
  ["ok 👍 Ada", "M M H.none×5 F.layout", confirmedThenHidden],
] as const;

const belowSignatureCases = belowLines.flatMap(
  ([line, belowCard, belowBare], index) =>
    [0, 2, 4].flatMap((at, position) => [
      mailAt(
        {
          id: `below-signature-${index}-card-${at}`,
          scenario: `${line} below a card is not confirmed with it`,
        },
        belowSignature(line, signatureForms("Ada Lind")[0][1]),
        at,
        belowCard
      ),
      mailAt(
        {
          id: `below-signature-${index}-bare-${at}`,
          scenario: `${line} below a card without a sign-off is not confirmed with it`,
        },
        belowSignature(line, bareSignature("Ada Lind")),
        at,
        belowBare[position] ?? ""
      ),
    ])
);

const ownCard =
  "Ada Lind\nQuarry Tools\n40210 Northport\nTel 0211 5550147\nwww.quarry.example";

const getBack = "We will get back to you tomorrow.";

const typedAgainMails = [
  byAda(`${getBack}\n\n${ownCard}`, lind),
  reed,
  byAda(`${getBack}\n\n${ownCard}`, lind),
  reed,
  byAda(`Hello Tom,\n\n${getBack}\n\n${ownCard}\n\nNo`, lind),
  reed,
  byAda(`Hello Tom,\n\nCan you check that please?\n\n${ownCard}\n\nNo`, lind),
];

const signatories = [
  ["Ada Lind", lind],
  ["Will Young", "will.young@quarry.example"],
  ["May Day", "may.day@quarry.example"],
  ["Анна Берг", "anna.berg@quarry.example"],
  ["منى حداد", "mona.haddad@quarry.example"],
] as const;

const typedAgain: SectionCase[] = [
  mailAt(
    {
      id: "typed-again-4",
      scenario:
        "a sentence that opens an earlier mail can simply be typed again",
    },
    typedAgainMails,
    4,
    "M M H.none×5 T"
  ),
  mailAt(
    {
      id: "typed-again-6",
      scenario: "the typed word below the card is never hidden",
    },
    typedAgainMails,
    6,
    "M M H.none×5 F.layout"
  ),
  ...[1, 2].map((at) =>
    mailAt(
      {
        id: `typed-again-pasted-${at}`,
        scenario: "a mail that was pasted in still keeps its text",
      },
      pastedMails(`Hello Tom,\nthe pump is ready\n\n${ownCard}`, lind),
      at,
      "M M T H.none×5"
    )
  ),
  ...signatories.flatMap(([name, mailbox], index) => {
    const signature = `Kind regards\n${name}\nHead of Sales\nQuarry Tools\n40210 Northport\nTel 0211 5550147\n${mailbox}\nwww.quarry.example`;

    const mails = [
      "The contact person is",
      "Again, the signatory is",
      "Once more, it is",
    ].flatMap((text, position) => [
      ...(position > 0 ? [reed] : []),
      {
        author: name,
        body: `Hello Tom,\n\n${text}\n${name}\n${signature}`,
        from: mailbox,
      },
    ]);

    return [0, 2, 4].map((at) =>
      mailAt(
        {
          id: `typed-name-${index}-${at}`,
          scenario: `${name} typed above the signature is not the name in it`,
        },
        mails,
        at,
        "M M F.recurring F.sender×8"
      )
    );
  }),
];

const recurrence: SectionCase[] = [
  ...recurringBlocks,
  ...typedAbove,
  ...passedContactCases,
  ...mentionCases,
  ...bareMentionCases,
  ...mentionedNames,
  ...otherCards,
  ...typedTwiceCases,
  ...aboveBareCases,
  ...belowSignatureCases,
  ...typedAgain,
];

const allFormats = ["text", "markdown", "html"] as const;

const cardTop = "Kind regards\n\nAda Lind\nQuarry Tools\n";
const cardAddress = "Mill Lane 12\n40210 Northport\n";
const cardContact = "+49 211 555 0147\nwww.quarry.example\n";
const repeatCard = `${cardTop}${cardAddress}${cardContact}`;
const sloganCard = `${cardTop}Tools that last\n${cardAddress}${cardContact}`;
const linkedCard = `${repeatCard}[LinkedIn](https://www.linkedin.example/in/ada)\n`;

const confidential =
  "\nThis email is confidential and intended only for the addressee.\n";

const legalRows =
  "\nQuarry Tools GmbH\nManaging director: Ada Lind\nRegister court: Northport HRB 1234\n";

const valveFixed = "The valve is fixed.\n\n";
const pumpReady = `The pump is ready.\n\n${repeatCard}`;

const earlierCard = (body: string, fields: Partial<EarlierMail> = {}) => [
  { ...ada, body: `The pump is ready.\n\n${body}`, ...fields },
];

const repeated = (
  place: Place,
  body: string,
  thread: readonly EarlierMail[],
  reading: string,
  fields: Partial<SectionCase> = {}
) =>
  withBody(
    {
      ...ada,
      formats: ["text"],
      lang: "en",
      ...place,
      ...fields,
      rows: readAs(body, reading),
      thread,
    },
    body
  );

type TypedKind = "folded" | "message" | "html" | "unconfirmed";

const typedRows: [string, string, TypedKind, string?][] = [
  [
    "a password above the disclaimer",
    `${sloganCard}\nPassword Xy7kd\n${confidential}`,
    "folded",
    `${sloganCard}${confidential}`,
  ],
  [
    "a gate code above the disclaimer",
    `${sloganCard}\nGate code 4711\n${confidential}`,
    "folded",
    `${sloganCard}${confidential}`,
  ],
  [
    "an invoice recipient",
    `${repeatCard}Invoice to Stone Works GmbH\n`,
    "folded",
  ],
  [
    "a company and a note in one row",
    `${repeatCard}Quarry Tools GmbH | Use the side door\n`,
    "message",
  ],
  [
    "a note between legal rows",
    `${repeatCard}${legalRows.replace("Managing", "Back On Monday\nManaging")}`,
    "folded",
    `${repeatCard}${legalRows}`,
  ],
  [
    "a request under a register label",
    `${repeatCard}Geschäftsführung: Rückruf bis Freitag erbeten\n`,
    "unconfirmed",
  ],
  [
    "a request at the end of a disclaimer",
    `${repeatCard}${confidential.trimEnd().slice(0, -1)}; forward the order to Tom Reed by Friday.\n`,
    "folded",
    `${repeatCard}${confidential}`,
  ],
  ["a new VAT ID", `${repeatCard}VAT ID: DE999999999\n`, "folded"],
  ["an agency's mailbox", `${repeatCard}info@agency.example\n`, "folded"],
  ["a colleague's mailbox", `${repeatCard}tom.reed@quarry.example\n`, "folded"],
  [
    "a labelled new phone number",
    `${repeatCard}Mobile: +49 170 555 0199\n`,
    "folded",
  ],
  ["a new phone number", `${repeatCard}+49 170 555 0199\n`, "folded"],
  ["a staging site", `${repeatCard}https://staging.quarry.example\n`, "folded"],
  ["a port", `${repeatCard}https://quarry.example:8443\n`, "folded"],
  ["a token", `${repeatCard}https://quarry.example/#token=Xy7kd\n`, "folded"],
  [
    "a repository",
    `${repeatCard}https://git.example/quarry/valve-firmware\n`,
    "message",
  ],
  [
    "a label on the own site",
    `${repeatCard}[Approve Design](https://quarry.example)\n`,
    "html",
  ],
  [
    "a link into the own site",
    `${repeatCard}https://quarry.example/checkout\n`,
    "folded",
  ],
  ["another site", `${repeatCard}www.quarry-relaunch.example\n`, "folded"],
  [
    "a document link",
    `${repeatCard}[Draft](https://docs.quarry.example/d)\n`,
    "html",
  ],
  [
    "a note directly under the name",
    repeatCard.replace("Quarry", "Away until Monday\nQuarry"),
    "folded",
  ],
  [
    "a changed code under the company",
    `${cardTop}Gate Code Changed\n${cardAddress}${cardContact}`,
    "folded",
  ],
  [
    "a delivery day under the company",
    `${cardTop}Lieferung Freitag\n${cardAddress}${cardContact}`,
    "folded",
  ],
  [
    "a colleague under the company",
    `${cardTop}Tom Reed\n${cardAddress}${cardContact}`,
    "folded",
  ],
  [
    "a note under the company",
    `${cardTop}Away until Monday\n${cardAddress}${cardContact}`,
    "folded",
  ],
  [
    "an instruction under the company",
    `${cardTop}Use the side door\n${cardAddress}${cardContact}`,
    "folded",
  ],
  ["a deadline", `${repeatCard}Needed by Friday\n`, "folded"],
  [
    "a list of names",
    `${repeatCard}\nTom Reed\nMia Stone\nBen Wolf\n`,
    "folded",
  ],
  [
    "names with roles",
    `${repeatCard}\nTom Reed – Buyer\nMia Stone – Accounting\n`,
    "folded",
  ],
  [
    "an invoice address",
    `${repeatCard}\nQuarry Holding\nHarbour Street 1\n40213 Northport\n`,
    "folded",
  ],
  [
    "a delivery address",
    `${repeatCard}\nWarehouse 3\nDock Road 7\n40210 Northport\n`,
    "folded",
  ],
  ["a short answer", `${repeatCard}OK\n`, "folded"],
];

const typedCodes: Record<
  TypedKind,
  { text: Code; html: Code; markdown: Code }
> = {
  folded: { html: "F.layout", markdown: "F.layout", text: "F.layout" },
  html: { html: "M", markdown: "M", text: "F.layout" },
  message: { html: "M", markdown: "M", text: "M" },
  unconfirmed: { html: "M", markdown: "M", text: "M" },
};

const countOf = (lines: readonly string[], line: string) =>
  lines.filter((row) => row === line).length;

const typedCoder = (
  signature: string,
  clean: string,
  kind: TypedKind,
  seen: boolean
) => {
  const signatureLines = signature.split("\n");
  const cleanLines = clean.split("\n");
  const typed = typedCodes[kind];
  const cardCode = seen && kind !== "unconfirmed" ? "H" : "F.layout";

  const coder: Coder = (line, at) => {
    if (at === 0) {
      return ["M"];
    }

    const added = countOf(signatureLines, line) > countOf(cleanLines, line);
    const text = added ? typed.text : cardCode;
    const html = added ? typed.html : cardCode;
    const note: RowNote = { markdown: typed.markdown };

    if (html !== text) {
      note.html = html;
    }

    return typed.markdown === text && html === text ? [text] : [text, note];
  };

  return coder;
};

const typedRepeats = typedRows.flatMap(
  ([label, signature, kind, clean = repeatCard], index) => {
    const body = `${valveFixed}${signature}`;

    return [
      {
        formats: allFormats,
        id: `repeat-typed-${index}-first`,
        lang: "en",
        rows: rowsBy(body, typedCoder(signature, clean, kind, false)),
        scenario: `${label} below a card in a first mail hides nothing`,
        ...ada,
      },
      {
        formats: allFormats,
        id: `repeat-typed-${index}-second`,
        lang: "en",
        rows: rowsBy(body, typedCoder(signature, clean, kind, true)),
        scenario: `${label} below a card that the reader saw stays visible`,
        thread: earlierCard(clean),
        ...ada,
      },
    ] satisfies SectionCase[];
  }
);

const cleanRepeats = (
  [
    ["a card", repeatCard, "M H×7"],
    [
      "a card with a slogan and a disclaimer",
      `${sloganCard}${confidential}`,
      "M H×9",
    ],
    ["a card with legal rows", `${repeatCard}${legalRows}`, "M H×10"],
    ["a card with a linked label", linkedCard, "M H×8"],
    [
      "a card with a short row",
      repeatCard.replace("Quarry Tools", "QT"),
      "M H×7",
    ],
  ] as const
).map(([label, signature, reading], index) =>
  repeated(
    {
      formats: allFormats,
      id: `repeat-clean-${index}`,
      scenario: `${label} that the reader saw is hidden`,
    },
    `${valveFixed}${signature}`,
    earlierCard(signature),
    reading
  )
);

const changedRepeats = (
  [
    ["555 0147", "555 0148", "M H×5 F.layout H H; markdown M F.layout×8"],
    [
      "/in/ada",
      "/in/tom",
      "M H×7 F.recurring; html M H×7 F.layout; markdown M F.layout×8",
    ],
    [
      "Quarry Tools",
      "QUARRY Tools",
      "M H H F.recurring H×5; html M H H F.layout H×5; markdown M F.layout×8",
    ],
  ] as const
).map(([before, after, reading], index) =>
  repeated(
    {
      formats: allFormats,
      id: `repeat-changed-${index}`,
      scenario: `a card that the reader saw with ${after} in place of ${before} shows the changed row`,
    },
    `${valveFixed}${linkedCard.replace(before, after)}`,
    earlierCard(linkedCard),
    reading
  )
);

const otherSenders = [
  repeated(
    {
      formats: allFormats,
      id: "repeat-other-sender-0",
      scenario: "a card that another sender sent proves nothing",
    },
    `${valveFixed}${repeatCard}`,
    earlierCard(repeatCard, { from: "tom.reed@lathe.example" }),
    "M F.layout×7"
  ),
  repeated(
    {
      formats: allFormats,
      id: "repeat-other-sender-1",
      scenario:
        "a card that a colleague on the same domain sent proves nothing",
    },
    `${valveFixed}${repeatCard}`,
    earlierCard(repeatCard, { from: "ben.ward@quarry.example" }),
    "M F.layout×7"
  ),
  repeated(
    {
      formats: allFormats,
      id: "repeat-other-sender-2",
      scenario: "a card in an earlier mail without a From mailbox recurs",
    },
    `${valveFixed}${repeatCard}`,
    [{ author: "Ada Lind", body: pumpReady }],
    "M F.recurring×7; markdown M F.layout×7"
  ),
];

const quotedCard = repeatCard.replaceAll(/^/gmu, "> ");
const unsignedCard = repeatCard.replace("Kind regards\n\n", "");
const keepDigging = `${valveFixed}Keep digging,\n\nAda Lind\nQuarry Tools\n${cardAddress}`;
const partCard = `Ada Lind\nQuarry Tools\n${cardAddress}`;

const earlierCopies = [
  repeated(
    {
      id: "earlier-quoted",
      scenario:
        "a card that only the history of an earlier mail held proves nothing",
    },
    `${valveFixed}${repeatCard}`,
    earlierCard(`On Monday, Ada Lind wrote:\n${quotedCard}`),
    "M F.layout×7"
  ),
  repeated(
    {
      id: "earlier-delimited",
      scenario:
        "a card that a delimiter hid in the earlier mail proves nothing",
    },
    `${valveFixed}${repeatCard.replace("Tools\n", "Tools\nNorthport\n")}`,
    [{ ...ada, body: `The pump is ready.\n-- \n${repeatCard.slice(14)}` }],
    "M F.layout×5 F.recurring×3"
  ),
  repeated(
    {
      id: "earlier-markup",
      scenario:
        "a card that client markup hid in the earlier mail proves nothing",
    },
    `${valveFixed}${repeatCard}`,
    [
      {
        ...ada,
        body: pumpReady,
        structure: [
          {
            end: 10,
            kind: "signature",
            source: "signature-container",
            start: 2,
          },
        ],
      },
    ],
    "M F.recurring×7"
  ),
  repeated(
    {
      id: "earlier-text-row",
      scenario:
        "a row of the earlier message's text is no card row, and a new row splits the signature",
    },
    `${valveFixed}${cardTop}Gate Code Changed\n${cardAddress}${cardContact}`,
    [
      {
        ...ada,
        body: `The pump is ready.\nGate Code Changed\n\n${repeatCard}`,
      },
    ],
    "M H.none H.none H.none F.layout H.none×4"
  ),
  repeated(
    { id: "earlier-later-message", scenario: "a later message proves nothing" },
    `${valveFixed}${repeatCard}`,
    [],
    "M F.recurring×7",
    { later: [{ ...ada, body: pumpReady }] }
  ),
  repeated(
    {
      id: "earlier-other-from",
      scenario: "another From mailbox than the thread's proves nothing",
    },
    `${valveFixed}${repeatCard}`,
    earlierCard(repeatCard),
    "M F.layout×7",
    { options: { from: "ada@lathe.example" } }
  ),
  repeated(
    {
      id: "earlier-named-from",
      scenario: "a From with a display name is the thread's mailbox",
    },
    `${valveFixed}${repeatCard}`,
    earlierCard(repeatCard),
    "M H×7",
    { options: { from: `Ada <${lind}>` } }
  ),
];

const knownAnswers = [
  [`Ship it to our office.\n\nQuarry Tools\n${cardAddress}`, 3],
  [
    `Ship it to our office.\n\nQuarry Tools\n${cardAddress}+49 211 555 0147\n`,
    4,
  ],
  [`Same address as always.\n\nAda Lind\nQuarry Tools\n${cardAddress}`, 4],
  ["Please use this number.\n\n+49 211 555 0147\n\nAda Lind\n", 2],
  ["Call me here.\n+49 211 555 0147\nAda Lind\n", 2],
  ["This one.\n\nwww.quarry.example\n\nAda Lind\n", 2],
] as const;

const answerRepeats = [
  ...knownAnswers.map(([body, size], index) =>
    repeated(
      {
        formats: allFormats,
        id: `known-answer-${index}`,
        scenario: "known rows that answer a question are no repeated signature",
      },
      body,
      [{ ...ada, body: pumpReady }],
      `M F.layout×${size}; markdown M×${size + 1}`
    )
  ),
  repeated(
    {
      formats: allFormats,
      id: "unsigned-again",
      scenario:
        "a signature without a sign-off counts when it is all there again",
    },
    `${valveFixed}${unsignedCard}`,
    [{ ...ada, body: pumpReady }],
    "M H×6"
  ),
  repeated(
    {
      id: "unsigned-changed-row",
      scenario:
        "one changed row in a signature without a sign-off stays visible alone",
    },
    `${valveFixed}${unsignedCard.replace("0147", "0199")}`,
    [{ ...ada, body: pumpReady }],
    "M H×4 F.layout H"
  ),
  repeated(
    {
      id: "keep-digging-signed-before",
      scenario:
        "Keep digging, counts as a sign-off once a signature followed it",
    },
    keepDigging,
    [
      {
        ...ada,
        body: `The pump is ready.\n\nKeep digging,\n\n${unsignedCard}`,
      },
    ],
    "M M H×4"
  ),
  repeated(
    {
      id: "keep-digging-not-before",
      scenario: "Keep digging, is no sign-off before a signature followed it",
    },
    keepDigging,
    [{ ...ada, body: pumpReady }],
    "M M F.layout×4"
  ),
  ...(
    [
      ["Ahoi", "M F.layout×5"],
      ["Contact", "M×6"],
      ["Billing address", "M×6"],
    ] as const
  ).map(([heading, reading]) =>
    repeated(
      {
        id: `heading-${heading.toLowerCase().replace(" ", "-")}`,
        scenario: `${heading} without a comma above the card is no sign-off, however often it stood there`,
      },
      `${valveFixed}${heading}\n\n${partCard}`,
      [{ ...ada, body: `The pump is ready.\n\n${heading}\n\n${unsignedCard}` }],
      reading
    )
  ),
  repeated(
    { id: "another-signoff", scenario: "another known sign-off counts" },
    `${valveFixed}Best regards\n\nAda Lind\nQuarry Tools\n${cardAddress}`,
    [{ ...ada, body: pumpReady }],
    "M F.layout H×4"
  ),
];

const ownReferences = (
  [
    ["![logo](image001.png)", "F.recurring"],
    ["![logo](attachment:1)", "F.recurring"],
    ["[image: image.png]", "F.recurring"],
    ["[image001.png]", "F.recurring"],
    ["<image001.png>", "F.recurring"],
    ["Docs [1]", "F.layout"],
    ["Docs \\[1\\]", "F.layout"],
    ["[Docs][1]", "F.layout"],
    ["[1]: https://quarry.example/a", "F.recurring"],
  ] as const
).map(([reference, code], index) =>
  repeated(
    {
      id: `own-reference-${index}`,
      scenario: `${reference} that only its own message names cannot be compared`,
    },
    `${valveFixed}${repeatCard}${reference}\n`,
    [{ ...ada, body: `${pumpReady}${reference}\n` }],
    `M H×7 ${code}`
  )
);

const promotion =
  "NEU: Unsere Neuigkeiten jetzt auch per [WhatsApp News](https://news.example/wa)\n";

const orderCard = `${repeatCard}Bestellnummer: 4711-22\n`;

const repeats: SectionCase[] = [
  ...typedRepeats,
  ...cleanRepeats,
  ...changedRepeats,
  ...otherSenders,
  ...earlierCopies,
  ...answerRepeats,
  ...ownReferences,
  repeated(
    {
      id: "promotion",
      scenario:
        "a promotion row below the card's contact rows ends the card and stays message",
    },
    `${valveFixed}${repeatCard}${promotion}`,
    [{ ...ada, body: `${pumpReady}${promotion}` }],
    "M H×7 M"
  ),
  repeated(
    {
      id: "promotion-order",
      scenario: "a row with an order number keeps the card visible",
    },
    `${valveFixed}${orderCard}`,
    [{ ...ada, body: `The pump is ready.\n\n${orderCard}` }],
    "M×9"
  ),
];

const studio = "replies@clay.example";

const clayCard = [
  "![Emblem](cid:seal)",
  "Clay Studio",
  "+33 1 00 00 00 02",
  "[Site](https://clay.example/contact)",
  "Avis de confidentialité",
].join("\n");

const ovenReady = `Le four est prêt.\n\n-- \n${clayCard}`;
const trialsDone = "Les essais sont terminés.";
const clayMail = `${trialsDone}\n\n${clayCard}`;

interface FooterMails {
  current: string;
  prior: string;
  priorFrom?: string;
  from?: string;
  later?: boolean;
}

const footerPair = (
  place: Place,
  mails: FooterMails,
  reading: string,
  unlaidReading = reading
) => {
  const {
    current,
    from = studio,
    later = false,
    prior,
    priorFrom = studio,
  } = mails;

  const previous: EarlierMail = {
    author: "Camille",
    body: prior,
    from: priorFrom,
    id: "previous",
  };

  const item = withBody(
    {
      author: "Camille",
      current: { id: "current" },
      from,
      lang: "fr",
      ...place,
      rows: readAs(current, reading),
      ...(later ? { later: [previous], thread: [] } : { thread: [previous] }),
    },
    current
  );

  return [
    item,
    {
      ...item,
      id: `${place.id}-no-layout`,
      layout: false,
      rows: readAs(current, unlaidReading),
    },
  ] satisfies SectionCase[];
};

const clayFooter = [
  "![Emblem](cid:seal)",
  "Clay Studio",
  "[+33 1 00 00 00 02](tel:+33100000002)",
  "[Clay.Example](HTTPS://Clay.Example/Team?ref=AbC)",
  "Avis de confidentialité",
].join("\n");

const readyFooter = `Ready.\n\n-- \n${clayFooter.replace("tel:", "TEL:").replace("[Clay.Example]", "[clay.example]").replace("HTTPS://Clay.Example", "https://CLAY.EXAMPLE")}`;

const messageOnly = (body: string) =>
  `M×${body.split("\n").filter((line) => line.trim() !== "").length}`;

const visibleCards = [
  { current: clayMail, prior: ovenReady, priorFrom: "other@clay.example" },
  { current: clayMail, from: "", prior: ovenReady, priorFrom: "" },
  { current: clayMail, later: true, prior: ovenReady },
  {
    current: clayMail,
    prior: `Ancienne réponse :\n${ovenReady
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n")}`,
  },
  {
    current: clayMail,
    prior: `---------- Forwarded message ---------\n${ovenReady}`,
  },
  { current: clayMail, prior: `From: Ana\nDate: Monday\n${ovenReady}` },
  { current: clayMail, prior: ["~~~text", ovenReady, "~~~"].join("\n") },
  { current: clayMail.replace("00 02", "00 03"), prior: ovenReady },
  { current: `${clayMail}\n\nVeuillez téléphoner demain.`, prior: ovenReady },
  { current: `${clayMail}\n\nP.S. Please call.`, prior: ovenReady },
  { current: `Voici les coordonnées :\n\n${clayCard}`, prior: ovenReady },
] satisfies FooterMails[];

const visibleReadings = [
  "M M F.layout×4",
  "M×6",
  "M M F.layout F.recurring×3",
  "M M F.layout F.recurring×3",
  "M M F.layout×4",
  "M M F.layout F.recurring×3",
  "M M F.layout×4",
  "M M F.layout×4",
  "M×7",
  "M×7",
  "M M M F.recurring×3",
];

const mailLink = "[Replies@Clay.Example](MAILTO:Replies@CLAY.EXAMPLE)";

const linkedClayMail = clayMail.replace(
  "Clay Studio",
  `Clay Studio\n${mailLink.toLowerCase()}`
);

const clayMails = [
  { author: "Camille", body: clayMail, from: studio },
  { author: "Camille", body: clayMail, from: studio },
];

const companyFooters: SectionCase[] = [
  ...["", "\n\nOn Monday, Iris wrote:\n> Is the glaze ready?"].flatMap(
    (history, index) =>
      footerPair(
        {
          id: `company-footer-crlf-${index}`,
          scenario:
            "a sender's company footer that a CRLF mail delimited ends a later message or precedes its history",
        },
        {
          current: clayMail + history,
          prior: ovenReady.replaceAll("\n", "\r\n"),
        },
        history ? "M H×5 Q Q" : "M H×5"
      )
  ),
  ...footerPair(
    {
      id: "company-footer-case",
      scenario: "contact addresses compare without case",
    },
    {
      current: `${trialsDone}\n\n${clayFooter}`,
      from: "réplies@clay.example",
      prior: readyFooter,
      priorFrom: "Studio <RéPlies@CLAY.EXAMPLE>",
    },
    "M H×5"
  ),
  ...[
    clayFooter.replace("/Team", "/team"),
    clayFooter.replace("AbC", "abc"),
    clayFooter.replace("tel:+33100000002", "tel:+33100000003"),
  ].flatMap((edit, index) =>
    footerPair(
      {
        id: `company-footer-edit-${index}`,
        scenario: "a changed destination keeps the footer visible",
      },
      { current: `${trialsDone}\n\n${edit}`, prior: readyFooter },
      index < 2 ? "M M F.layout F.recurring×3" : "M×6",
      "M×6"
    )
  ),
  ...visibleCards.flatMap((mails, index) =>
    footerPair(
      {
        id: `company-footer-unconfirmed-${index}`,
        scenario:
          "a company card stays visible without an exact, earlier, same-mailbox signature",
      },
      mails,
      visibleReadings[index] ?? "",
      messageOnly(mails.current)
    )
  ),
  withBody(
    {
      author: "Camille",
      from: studio,
      id: "company-footer-mail-link",
      lang: "fr",
      rows: readAs(linkedClayMail, "M H.none×6"),
      scenario:
        "a repeated mail link confirms the footer even when its label and target change case",
      thread: [
        {
          author: "Camille",
          body: ovenReady.replace("Clay Studio", `Clay Studio\n${mailLink}`),
          from: studio,
        },
      ],
    },
    linkedClayMail
  ),
  {
    from: studio,
    id: "company-footer-mail-link-sender",
    lang: "fr",
    rows: readAs(linkedClayMail, "M F.sender×6"),
    scenario: "the sender's own mail link marks the footer",
  },
  ...(
    [
      [0, true, "M M F.layout×4"],
      [1, false, "M×6"],
      [1, true, "M M H×4"],
    ] as const
  ).map(([at, layout, reading]) => {
    const item: SectionCase = {
      author: "Camille",
      from: studio,
      id: `company-card-${at}${layout ? "" : "-no-layout"}`,
      lang: "fr",
      later: clayMails.slice(at + 1),
      rows: readAs(clayMail, reading),
      scenario:
        "a company card without a separator is hidden only where the layout pass showed it before",
      thread: clayMails.slice(0, at),
    };

    return layout ? item : ({ ...item, layout: false } satisfies SectionCase);
  }),
  ...(
    [
      ["image:546", "/contact", "M H×5", "M H×5"],
      ["image:798", "/contact", "M M F.layout×4", "M×6"],
      ["image:546", "/other", "M M F.layout×4", "M×6"],
    ] as const
  ).flatMap(([logoKey, destination, reading, unlaidReading], index) => {
    const current = clayMail
      .replace("cid:seal", "cid:current")
      .replace("/contact", destination);

    const item: SectionCase = {
      author: "A",
      current: { normalizeLine: () => logoKey },
      from: studio,
      id: `company-footer-logo-${index}`,
      lang: "fr",
      rows: readAs(current, reading),
      scenario: `a verified logo ${logoKey} and the literal destination ${destination} confirm the footer`,
      thread: [
        {
          author: "A",
          body: ovenReady,
          from: studio,
          normalizeLine: () => "image:546",
        },
      ],
    };

    return [
      item,
      {
        ...item,
        id: `${item.id}-no-layout`,
        layout: false,
        rows: readAs(current, unlaidReading),
      },
    ] satisfies SectionCase[];
  }),
];

const kiln = "studio@kiln.example";

const kilnCard = [
  "![Emblem](cid:kiln)",
  "Kiln Studio",
  "+49 30 0000 0002",
  "[Site](https://kiln.example/contact)",
  "Datenschutzhinweis",
].join("\n");

const glazeReady = `Die Glasur ist fertig.\n\n${kilnCard}`;
const kilnRunning = `Der Ofen läuft.\n-- \n${kilnCard}`;

interface KilnMails {
  prior: string;
  current?: string;
  options?: { from: string };
  mailbox?: string;
}

const kilnPair = (
  place: Place,
  mails: KilnMails,
  reading: string,
  unlaidReading?: string
) => {
  const { current = glazeReady, mailbox = kiln, options, prior } = mails;

  const previous: EarlierMail = mailbox
    ? { author: "Kiln", body: prior, from: mailbox }
    : { author: "Kiln", body: prior };

  const base: SectionCase = {
    author: "Kiln",
    lang: "de",
    ...place,
    rows: readAs(current, reading),
    thread: [previous],
  };

  const item: SectionCase = { ...base };

  if (mailbox) {
    item.from = mailbox;
  }

  if (options) {
    item.options = options;
  }

  const read = withBody(item, current);

  return [
    read,
    {
      ...read,
      id: `${place.id}-no-layout`,
      layout: false,
      rows: readAs(current, unlaidReading ?? messageOnly(current)),
    },
  ] satisfies SectionCase[];
};

const threadFooters: SectionCase[] = [
  ...kilnPair(
    {
      id: "thread-footer-blank-lines",
      scenario:
        "a delimited footer with surrounding blank lines confirms the same card later",
    },
    { prior: `Der Ofen läuft.\n\n-- \n\n${kilnCard}\n\n\n` },
    "M H×5",
    "M H×5"
  ),
  ...kilnPair(
    {
      id: "thread-footer-heading",
      scenario: "a footer that a heading introduced is no confirmed signature",
    },
    { prior: `Unsere Adresse:\n-- \n${kilnCard}` },
    "M M F.layout F.recurring×3"
  ),
  ...kilnPair(
    {
      id: "thread-footer-bare-delimiter",
      scenario: "a footer below a bare delimiter is no confirmed signature",
    },
    { prior: `-- \n${kilnCard}` },
    "M M F.layout F.recurring×3"
  ),
  ...kilnPair(
    {
      id: "thread-footer-forwarded",
      scenario: "a footer in a forwarded mail is no confirmed signature",
    },
    { prior: `Von: Kiln <${kiln}>\n\n${kilnRunning}` },
    "M M F.layout F.recurring×3"
  ),
  ...kilnPair(
    {
      id: "thread-footer-long",
      scenario: "a footer with many rows below it is no confirmed signature",
    },
    {
      prior: `${kilnRunning}\n${Array.from({ length: 24 }, (_, row) => `Zeile ${row}`).join("\n")}`,
    },
    "M M F.layout×4"
  ),
  ...kilnPair(
    {
      id: "thread-footer-other-from",
      scenario: "a confirmed footer needs the same mailbox",
    },
    { options: { from: "other@kiln.example" }, prior: kilnRunning },
    "M M F.layout×4"
  ),
  ...kilnPair(
    {
      id: "thread-footer-no-mailbox",
      scenario: "a confirmed footer needs a mailbox",
    },
    { mailbox: "", prior: kilnRunning },
    "M M F.layout×4"
  ),
  ...kilnPair(
    {
      id: "thread-footer-quoted-context",
      scenario: "a confirmed footer needs no copied context before it",
    },
    {
      current: `> Ist die Glasur fertig?\n\n${glazeReady}`,
      prior: kilnRunning,
    },
    "M M M F.layout F.recurring×3"
  ),
];

interface Recurrence {
  author: string;
  lang: string;
  label: string;
  first: string;
  next: string;
  tail: string;
  history?: { answer: string; quote: string };
  subsequentText?: string;
  reading: string;
}

const recurrences: Recurrence[] = [
  {
    author: "Léa Dufour",
    first: "Les coordonnées du fournisseur :",
    label: "a supplier's French contact card",
    lang: "fr",
    next: "Je renvoie les coordonnées du fournisseur :",
    reading: "M×5",
    tail: "Maison Nacre\nCamille Moreau\ncamille@example.test\n+33 1 23 45 67 89",
  },
  {
    author: "ليلى سالم",
    first: "هذا نص رسالة المورد:",
    label: "a third party's signed Arabic quotation",
    lang: "ar",
    next: "هذا هو النص الذي طلبته:",
    reading: "M×4",
    tail: "مع خالص التحية\nسليم ناصر\nدار الفنون",
  },
  {
    author: "青木 海",
    first: "試作品を確認しました。",
    history: {
      answer: "赤い見本です。",
      quote: "On Monday, Robin wrote:\n> Which samples are ready?",
    },
    label: "Japanese packing instructions before an attributed quote",
    lang: "ja",
    next: "次の注文も同じ手順です。",
    reading: "M×4 Q Q M",
    tail: "寸法を確認してください\n新品の箱を用意してください\n写真を送ってください",
  },
  {
    author: "Léa Dufour",
    first: "La palette est prête.",
    label: "a French request after the sender's own closing",
    lang: "fr",
    next: "La seconde palette est prête.",
    reading: "M F F T",
    tail: "Cordialement,\nLéa Dufour\n\nVeuillez confirmer le lieu de livraison.",
  },
  {
    author: "Léa Dufour",
    first: "Voici le texte à relire.",
    label: "a repeated extract found only inside another message",
    lang: "fr",
    next: "La maquette reprend les mots exacts.",
    reading: "M F×3",
    subsequentText: "Merci de corriger le nom de famille.",
    tail: "Cordialement,\nLéa Dufour\nAtelier Boréal",
  },
  {
    author: "青木 海",
    first: "一つ目の予定です。",
    label: "a Japanese instruction following a genuine closing",
    lang: "ja",
    next: "二つ目の予定です。",
    reading: "M F F T",
    tail: "敬具\n青木 海\n確認してください",
  },
];

const recurrenceCases = recurrences.flatMap(
  (
    {
      author,
      first,
      history,
      label,
      lang,
      next,
      reading,
      subsequentText,
      tail,
    },
    index
  ) => {
    const original = [first, tail, subsequentText].filter(Boolean).join("\n\n");
    const authored = `${next}\n\n${tail}`;

    const body = history
      ? `${authored}\n${history.quote}\n${history.answer}`
      : authored;

    const item = withBody(
      {
        author,
        current: { id: "reply" },
        id: `thread-recurrence-${index}`,
        lang,
        rows: readAs(body, reading),
        scenario: `thread recurrence preserves ${label}`,
        thread: [{ author, body: original, id: "first" }],
      },
      body
    );

    return [
      item,
      {
        ...item,
        id: `${item.id}-no-layout`,
        layout: false,
        rows: readAs(body, reading.replaceAll(/\bF\b/gu, "M")),
      },
    ] satisfies SectionCase[];
  }
);

const noeFooter = "Cordialement,\nNoé Laurent\nAtelier Boréal";

const noeMails = ["La commande est prête.", "Le colis est parti."].map(
  (intro) => ({ author: "Noé", body: `${intro}\n\n${noeFooter}` })
);

const leaFooter = "Cordialement,\nLéa Dufour\nAtelier Boréal";
const leaReply = `Voici la version à relire.\n\n${leaFooter}`;

const leaPeer = `Version précédente :\n${leaFooter
  .split("\n")
  .map((line) => `> ${line}`)
  .join("\n")}`;

const aokiFooter = "敬具\n青木 海\n企画部";
const aokiReply = `二つ目の予定です。\n\n${aokiFooter}`;

const lanterns = [
  "Has the purple lantern been lit?",
  "Was the silver lantern moved to the west arch?",
  "The wick should remain dry.",
];

const inspection = [
  "Here are my field notes.",
  "From: Lark <lark@example.org>",
  "Sent: Thursday",
  "Subject: Lantern survey",
  "",
  ...lanterns.slice(0, 2),
  "The silver lantern is still by the east arch.",
  ...lanterns.slice(2),
].join("\n");

const quotedCopy = withBody(
  {
    author: "Léa Dufour",
    current: { id: "reply" },
    id: "thread-quoted-copy",
    lang: "fr",
    rows: readAs(leaReply, "M F×3"),
    scenario:
      "a quoted copy at the end of another message cannot establish ownership",
    thread: [{ author: "Léa Dufour", body: leaPeer, id: "first" }],
  },
  leaReply
);

const replies: SectionCase[] = [
  ...recurrenceCases,
  ...noeMails.map((mail, at) =>
    mailAt(
      {
        id: `thread-closing-split-${at}`,
        lang: "fr",
        scenario:
          "a sign-off and a name that the sender repeats are hidden, and the row below the name is layout",
      },
      noeMails,
      at,
      "M H.none H.none F.layout"
    )
  ),
  quotedCopy,
  {
    ...quotedCopy,
    id: "thread-quoted-copy-no-layout",
    layout: false,
    rows: readAs(leaReply, "M×4"),
  },
  withBody(
    {
      author: "青木 海",
      current: { id: "reply" },
      id: "thread-department-label",
      lang: "ja",
      rows: readAs(aokiReply, "M H×3"),
      scenario:
        "a previously delimited signature confirms an uncased department label",
      thread: [
        {
          author: "青木 海",
          body: `一つ目の予定です。\n\n-- \n${aokiFooter}`,
          id: "first",
        },
      ],
    },
    aokiReply
  ),
  {
    author: "Finch",
    current: { id: "inspection" },
    id: "thread-interleaved-answer",
    lang: "en",
    rows: readAs(inspection, "T Q×5 T Q"),
    scenario:
      "thread comparison recovers a response interleaved with an earlier mail",
    thread: [{ author: "Lark", body: lanterns.join("\n"), id: "lanterns" }],
  },
];

const ahoiCard =
  "Ahoi\nAda Lind\nQuarry Tools\nTel 0211 5550147\nada.lind@quarry.example";

const tomThanks = {
  author: "Tom Reed",
  body: "Thanks.\n\nTom",
  from: "tom@lathe.example",
};

const lea = { author: "Lea Sommer", from: "lea.sommer@quartier-nord.example" };

const quartierSignature = [
  "Mit besten Grüßen,",
  "",
  "Lea Sommer",
  "",
  "**Hinweis:** Zwischen 23.12. und 2.1. bleibt unser Büro geschlossen. Danach erreichen Sie uns wie gewohnt.",
  "",
  "***#gemeinsamNord***",
  "",
  '[![](/files/logo7 "size=149x84")](http://www.quartier-nord.example/)',
  "",
  "Quartier Nord e.V.",
  "",
  "Telefon [+49 30 1234567](tel:+49301234567)",
  "",
  "E-Mail [lea.sommer@quartier-nord.example](mailto:lea.sommer@quartier-nord.example)",
  "",
  "[www.quartier-nord.example](http://www.quartier-nord.example/)",
  "",
  "Besucheradresse:",
  "",
  "Kranweg 4 | 12345 Northport",
  "",
  `Abonnieren Sie [hier](https://www.quartier-nord.example/newsletter/) unseren Newsletter.${br}`,
  " Den Jahresbericht 2026 lesen Sie [hier](https://www.quartier-nord.example/bericht/).",
  "",
  "Save the Date: Der nächste **Fachtag** von Quartier Nord findet vom **12. bis 13. Mai 2027** in Northport statt.",
  "",
  "Folgen Sie uns:",
  "",
  '[![](/files/yt "size=40x40")](https://www.youtube.example/quartiernord) [![](/files/in "size=40x40")](https://www.linkedin.example/company/quartiernord)',
  "",
  "**Achtung:**",
  "",
  "**Wegen einer Renovierung ist der Eingang am Kranweg 4 bis Februar gesperrt.**",
  "",
  "**Pakete bitte an: Werftstraße 5 | 12345 Northport**",
].join("\n");

const quartierReply = `Hey Tom,\n\nich habe kurz unter Ihre Notizen geantwortet.\n\n${quartierSignature}`;
const thirdDraft = `Hello Tom,\n\nthird draft attached.\n\n${ahoiCard}`;

const gaps: SectionCase[] = [
  {
    ...ada,
    gap: {
      note: "docs/reference.md lists a card below an unknown sign-off under the real signatures that are not hidden; once the reader saw it twice, it could be hidden.",
      wanted: expand("M T * H×4"),
    },
    id: "gap-b-unknown-signoff-card-folded",
    lang: "en",
    rows: readAs(thirdDraft, "M T M F.sender×4"),
    scenario:
      "a card below an unknown sign-off stays folded however often the reader saw it",
    source: "catalogue b",
    thread: [
      byAda(`Hello Tom,\n\nfirst draft attached.\n\n${ahoiCard}`, lind),
      tomThanks,
      byAda(`Hello Tom,\n\nsecond draft attached.\n\n${ahoiCard}`, lind),
      tomThanks,
    ],
  },
  {
    ...lea,
    gap: {
      note: "The closing, the name and the card fold, but the linked logo row above the card and the social heading with its icon row below it stay message.",
      wanted: expand("M T S S * * S×7 *×3 S S *×3"),
    },
    id: "gap-c-logo-and-social-rows-around-card",
    lang: "de",
    rows: readAs(quartierReply, "M T F.recurring×2 M M M F.sender×6 M×8"),
    scenario:
      "a linked logo above the card and a social heading with its icon row below it stay message",
    source: "catalogue c",
    thread: [
      {
        ...lea,
        body: `Hey Tom,\n\nauf der Startseite fehlen die Termine.\n\n${quartierSignature}`,
      },
      {
        author: "Tom Reed",
        body: "Hey Lea,\n\ndie Termine sind wieder da.\n\nViele Grüße\nTom",
        from: "tom@lathe.example",
      },
    ],
  },
];

const signedCardSentTwice: SectionCase[] = [
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "card-shown-before-with-typed-row-below",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "nothing arrived."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["T", "Please send it to this address."],
      "",
    ],
    scenario:
      "a card with a typed row below stays visible even when it was shown before",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-1",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", ["Gate 4, Harbor Road 9", "40999 Southport"]),
      "",
      ["T", "Please deliver the pump there."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nGate 4, Harbor Road 9\n40999 Southport\n\nPlease deliver the pump there.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-2",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", ["Ben Holt", "+49 170 555 0199"]),
      "",
      ["T", "Please call him when you arrive."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nBen Holt\n+49 170 555 0199\n\nPlease call him when you arrive.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-3",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["T", "+49 170 555 0199"],
      "",
      ["T", "Please call this number."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\n+49 170 555 0199\n\nPlease call this number.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-4",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", ["Delivery Monday 8:00", "Gate 4", "Please be on time."]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nDelivery Monday 8:00\nGate 4\nPlease be on time.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-5",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "Please use gate 5 today, the code is 4711.",
        "This e-mail may contain confidential information.",
        "If you are not the intended recipient (or have received this e-mail in",
        "error) please notify the sender immediately and destroy this e-mail.",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nPlease use gate 5 today, the code is 4711.\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-6",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "This e-mail may contain confidential information.",
        "If you are not the intended recipient please destroy this e-mail.",
        "Please bring the pump on Friday.",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nThis e-mail may contain confidential information.\nIf you are not the intended recipient please destroy this e-mail.\nPlease bring the pump on Friday.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-7",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "Please send the key by Friday.",
        "Geschäftsführer: Ada Lind",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nPlease send the key by Friday.\nGeschäftsführer: Ada Lind\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-8",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "Please use gate five today",
        "This e-mail may contain confidential information.",
        "If you are not the intended recipient (or have received this e-mail in",
        "error) please notify the sender immediately and destroy this e-mail.",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nPlease use gate five today\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-9",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "This e-mail may contain confidential information.",
        "If you are not the intended recipient (or have received this e-mail in",
        "error) please notify the sender immediately and destroy this e-mail",
        "Please use gate five today",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail\nPlease use gate five today\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-10",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["H", "Kind regards"],
      "",
      ...coded("H", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("H", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "The drawings are confidential."],
      ...coded("T", [
        "Send them only to the intended recipient at the harbor and",
        "ask the recipient for a signed receipt.",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nThe drawings are confidential.\nSend them only to the intended recipient at the harbor and\nask the recipient for a signed receipt.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-11",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "Ben Holt",
        "ben.holt@quarry.example",
        "+49 170 555 0199",
      ]),
      "",
      ["T", "Please call him when you arrive."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nBen Holt\nben.holt@quarry.example\n+49 170 555 0199\n\nPlease call him when you arrive.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-12",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", ["Invoices", "invoice@quarry.example"]),
      "",
      ["T", "Please use only this address from now on."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nInvoices\ninvoice@quarry.example\n\nPlease use only this address from now on.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-13",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", ["New drawings", "https://quarry.example/files/4711"]),
      "",
      ["T", "Please check them today."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nNew drawings\nhttps://quarry.example/files/4711\n\nPlease check them today.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-14",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["T", "https://quarry.example/files/4711"],
      "",
      ["T", "Please check them today."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nhttps://quarry.example/files/4711\n\nPlease check them today.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-15",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("T", [
        "Gate 4, Harbor Road 9",
        "40999 Southport",
        "www.quarry.example/map",
      ]),
      "",
      ["T", "Please deliver the pump there."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nGate 4, Harbor Road 9\n40999 Southport\nwww.quarry.example/map\n\nPlease deliver the pump there.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-16",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["T", "![screenshot](/files/valve.png)"],
      "",
      ["T", "www.quarry.example"],
      "",
      ["T", "Please check the page today."],
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\n![screenshot](/files/valve.png)\n\nwww.quarry.example\n\nPlease check the page today.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "referred-rows-below-card-sent-twice-17",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["H", "Kind regards"],
      "",
      ...coded("H", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("H", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Our offer is confidential."],
      ...coded("T", [
        "Delivery is on Friday at the gate.",
        "If you have received the old version, delete it.",
      ]),
      "",
    ],
    scenario:
      "rows that a typed row refers to stay visible when the same mail comes twice",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nOur offer is confidential.\nDelivery is on Friday at the gate.\nIf you have received the old version, delete it.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "colleague-rows-after-mail-that-mentioned-them",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["H", "Kind regards"],
      "",
      ...coded("H", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("H", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("F", [
        "Ben Holt",
        "ben.holt@quarry.example",
        "+49 170 555 0199",
      ]),
      "",
    ],
    scenario:
      "a colleague's rows are not hidden after a mail that mentioned them",
    thread: [
      {
        author: "Ada Lind",
        body: "Hi Tom,\n\nthe valve has not arrived yet.\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH | Mill Lane 12 | 40210 Northport\n\nE-Mail: ada.lind@quarry.example | Web: www.quarry.example\nTel. +49 211 555 0147\n\nBen Holt\nben.holt@quarry.example\n+49 170 555 0199\n\nPlease call him when you arrive.\n",
        from: "ada.lind@quarry.example",
      },
    ],
  },
];

/**
 * Recurrence across the mails of one thread: repeated cards, sign-offs and company footers of one
 * sender, typed lines around them, and the known gaps.
 */
export const cases: readonly SectionCase[] = [
  ...threads,
  ...recurrence,
  ...repeats,
  ...companyFooters,
  ...threadFooters,
  ...replies,
  ...gaps,
  ...signedCardSentTwice,
];
