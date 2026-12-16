import type {
  MailStructure,
  ParseOptions,
  QuotedMail,
  QuotedMailHeader,
  ThreadMessage,
} from "../src/index.ts";
import { forwarded, marked, outlook } from "./tree.test-utils.ts";

/** Fields of one quoted mail that a case pins, in the order of `quotedMails`. */
export type MailPin = Partial<Omit<QuotedMail, "children" | "header">> & {
  header?: Partial<QuotedMailHeader>;
  children?: readonly { type?: string; value?: string }[];
};

/** A mail of a case's conversation, with its structure as ranges and the case body by default. */
type ThreadMail = Omit<ThreadMessage, "body" | "structure"> & {
  body?: string;
  structure?: MailStructure["ranges"];
};

/** A body whose quoted mails a case pins as an outline of its sections. */
export interface NestedCase {
  id: string;
  scenario: string;
  /** The text of the mail; or `stored`, the HTML of a mail whose stored text is parsed. */
  body?: string;
  stored?: string;
  /** Parse options besides the thread and the structure. */
  options?: ParseOptions;
  /** Ranges of client markup, by row index; the test adds the checksum of the body. */
  structure?: MailStructure["ranges"];
  /**
   * The conversation, oldest first, and the identifier of the mail under test in it; a mail
   * without body holds the text of the case.
   */
  thread?: {
    mails: readonly ThreadMail[];
    at: string;
  };
  /** Cases that one test checks together, as one old scenario did. */
  group?: string;
  /** `documentOutline` of the sections. */
  outline: string;
  /** Trimmed values of the first sections. */
  values?: readonly string[];
  /** Trimmed values of every message section. */
  messages?: readonly string[];
  /** Fields of the first quoted mails. */
  mails?: readonly MailPin[];
  /** The innermost quoted mail reads like this body alone, from the sender in its header. */
  reads?: string;
  /** Without quoted mails the sections are those of `history.nested: false`. */
  additive?: true;
  /** What the parser should outline instead, while the outline records today's. */
  gap?: { wanted: string; note: string };
}

const ada = "ada.lind@quarry.example";
const adaLind = `Ada Lind <${ada}>`;
const pip = "pip.ward@harbor.example";
const pipWard = `Pip Ward <${pip}>`;
const kiln = "Kiln Desk <desk@kiln.example>";

const headerChain = [
  "Passt, danke.",
  "",
  ...outlook("Pip Ward <pip@harbor.example>", "AW: Tor", kiln),
  "Ist Freitag in Ordnung?",
  "",
  "Mit freundlichen Grüßen",
  "Pip Ward",
  "Harbor GmbH",
  "Tel.: +49 40 555 0199",
  "",
  "-----Ursprüngliche Nachricht-----",
  ...outlook(adaLind, "Tor", kiln),
  "Das Tor ist offen.",
  "",
].join("\n");

const olderHeader = [
  "-----Ursprüngliche Nachricht-----",
  ...outlook(adaLind, "Tor", kiln),
].join("\n");

const inlineAnswer = [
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

const openedHistory = [
  "Passt, danke.",
  "________________________________",
  "",
  ...outlook("Pip Ward <pip@harbor.example>", "AW: Tor", kiln),
  "Ist Freitag in Ordnung?",
  "",
].join("\n");

const trees: NestedCase[] = [
  {
    body: headerChain,
    id: "header-block-chain",
    mails: [
      {
        header: {
          date: "Dienstag, 4. März 2025 09:12",
          format: "header",
          subject: "AW: Tor",
          to: kiln,
        },
      },
      {
        header: {
          end: headerChain.indexOf(olderHeader) + olderHeader.length,
          start: headerChain.indexOf(olderHeader),
        },
        quoteDepth: 0,
      },
    ],
    outline:
      "message quote[header:pip@harbor.example(message signature.layout quote[header:ada.lind@quarry.example(message)])]",
    scenario: "a chain of header blocks nests one mail per block",
  },
  {
    body: inlineAnswer,
    id: "continues-below-inline-answer",
    mails: [
      {
        header: {
          format: "attribution",
          from: { mailbox: pip, name: "Pip Ward" },
        },
      },
      {
        children: [
          { type: "message" },
          {
            type: "signature",
            value:
              "> Pip Ward\n> Harbor Ltd\n> +49 40 555 0199\n> pip.ward@harbor.example\n",
          },
        ],
        continues: true,
        depth: 1,
        header: undefined,
        quoteDepth: 1,
      },
    ],
    outline:
      "message quote[attribution:pip.ward@harbor.example(message)] message quote[continues:(message signature.layout)] message",
    scenario: "a mail continues below an inline answer",
  },
  {
    body: [
      "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
      "> Is Friday fine?",
      "Yes, 10:00:",
      "> And the gate?",
      "Open.",
    ].join("\n"),
    id: "continues-without-message-above",
    mails: [
      { header: { format: "attribution" } },
      { continues: true, header: undefined },
    ],
    outline:
      "quote[attribution:pip@harbor.example(message)] message quote[continues:(message)] message",
    scenario: "a mail that goes on below an inline answer keeps its tree",
  },
  ...[
    ["On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:"],
    ["On 4 Mar 2025, at 09:12, Pip Ward", "<pip@harbor.example> wrote:"],
    ["Am 04.03.2025 um 09:12 schrieb Pip Ward <pip@harbor.example>:"],
  ].flatMap((attribution, at) =>
    [[], [""]].map(
      (gap) =>
        ({
          body: [
            "Friday is fine.",
            "",
            ...attribution,
            ...gap,
            "> Is Friday fine?",
          ].join("\n"),
          id: `known-attribution-${at + 1}${gap.length > 0 ? "-gap" : ""}`,
          mails: [
            {
              depth: 1,
              header: {
                format: "attribution",
                from: { mailbox: "pip@harbor.example", name: "Pip Ward" },
              },
              quoteDepth: 1,
            },
          ],
          outline: "message quote[attribution:pip@harbor.example(message)]",
          scenario:
            "an attribution in a known wording above quoted lines is the header of their mail",
        }) satisfies NestedCase
    )
  ),
  {
    body: openedHistory,
    id: "header-below-blank-rows",
    mails: [
      {
        header: { start: openedHistory.indexOf("**Von:**") },
        start: openedHistory.indexOf("\n**Von:**"),
      },
    ],
    outline: "message quote[header:pip@harbor.example(message)]",
    scenario:
      "a header starts at its first row, below the blank lines that open the history",
    structure: [
      { end: 9, kind: "history", source: "outlook-header", start: 2 },
    ],
  },
];

const markedBody = (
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

  return {
    body,
    structure: [
      { end: lines.length, kind: "history", source: "gmail-quote", start: 2 },
    ],
  } satisfies Partial<NestedCase>;
};

const robin = String.raw`2026-03-02 10:00 Robin \<robin@prism.example\>:`;

const markedHeaders: NestedCase[] = [
  {
    ...markedBody([robin]),
    id: "marked-dated-attribution",
    mails: [
      {
        children: [{ type: "message", value: "\n> Termin ist am Freitag." }],
        depth: 1,
        header: {
          date: "2026-03-02 10:00",
          format: "attribution",
          from: { mailbox: "robin@prism.example", name: "Robin" },
        },
        quoteDepth: 1,
      },
    ],
    outline: "message quote[attribution:robin@prism.example(message)]",
    scenario:
      "rows that the client marks as history above a quotation are its header",
    values: ["Passt, danke\\!"],
  },
  ...(
    [
      [
        "a wrapped row",
        ["2026-03-02 10:00 Robin", String.raw`\<robin@prism.example\>:`],
        { mailbox: "robin@prism.example", name: "Robin" },
        "robin@prism.example",
        "2026-03-02 10:00",
      ],
      [
        "a name in a script without case",
        [String.raw`2026年3月2日(月) 10:00 田中 太郎 \<taro@prism.example\>:`],
        { mailbox: "taro@prism.example", name: "田中 太郎" },
        "taro@prism.example",
        "2026年3月2日(月) 10:00",
      ],
      [
        "a name alone",
        ["2026-03-02 10:00 Robin Prism:"],
        { name: "Robin Prism" },
        "Robin Prism",
        "2026-03-02 10:00",
      ],
    ] as const
  ).map(
    ([name, rows, from, sender, date], at) =>
      ({
        ...markedBody(rows),
        id: `marked-header-${at + 1}`,
        mails: [
          {
            depth: 1,
            header: { date, format: "attribution", from },
            quoteDepth: 1,
          },
        ],
        outline: `message quote[attribution:${sender}(message)]`,
        scenario: `${name} above a marked quotation is its header`,
      }) satisfies NestedCase
  ),
  {
    ...markedBody(["pon., 3 mar 2025 o 10:00 Robin Prism napisał(a):"]),
    gap: {
      note: "The Polish wording is not known, so the header gives the date without its sender.",
      wanted: "message quote[attribution:Robin Prism(message)]",
    },
    id: "marked-header-unknown-wording",
    mails: [
      {
        depth: 1,
        header: { date: "pon., 3 mar 2025 o 10:00", format: "attribution" },
        quoteDepth: 1,
      },
    ],
    outline: "message quote[attribution:(message)]",
    scenario:
      "a wording that is not known above a marked quotation is its header",
  },
  ...(
    [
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
    ] as const
  ).map(
    ([name, rows], at) =>
      ({
        ...markedBody(rows),
        id: `marked-no-header-${at + 1}`,
        mails: [{ depth: 1, header: undefined, quoteDepth: 0 }],
        outline: "message quote[none:(message quote[none:(message)])]",
        scenario: `${name} above a marked quotation is no header`,
      }) satisfies NestedCase
  ),
  {
    ...markedBody(
      [robin],
      ["", "2026-03-01 09:00 Kim:", "", "> > Wann ist der Termin?"]
    ),
    id: "marked-first-rows-only",
    mails: [
      { header: { from: { mailbox: "robin@prism.example" } } },
      { header: undefined },
    ],
    outline:
      "message quote[attribution:robin@prism.example(message) none:(message quote[none:(message)])]",
    scenario:
      "only the first rows of a history section introduce the quotation below them",
  },
];

const firstMessages = [
  "The valve is fixed.\n\nKind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada.lind@quarry.example",
  "Please see the plan.\n\n-- \nAda Lind\nQuarry Tools",
  "Erledigt.\n\nMit freundlichen Grüßen\n\nAda Lind\nGeschäftsführerin\n\nQuarry Tools GmbH\nHafenweg 3\n12345 Northport\nTel.: +49 211 555 0147\nwww.quarry.example",
  "Is Friday fine?\n\nThe gate is open until six.",
  "Thanks!\n\nSent from my iPhone",
  "Works for me.\n\nBest,\nAda\n\nAda Lind | Quarry Tools | +49 211 555 0147",
  "See the list:\n\n- valve\n- gate\n\nRegards\nAda Lind\n\nQuarry Tools Ltd\nManaging director: Ada Lind\nRegister court: Northport HRB 1234",
  "Short answer.\n\nAda Lind\nHead of Operations\nQuarry Tools\nT +49 211 555 0147\nM +49 171 555 0147\nada.lind@quarry.example\nwww.quarry.example",
];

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

const alone: Record<"layout" | "plain", readonly string[]> = {
  layout: [
    "message signature",
    "message signature",
    "message signature.layout",
    "message",
    "message signature",
    "message signature.layout",
    "message signature.layout",
    "message signature.sender",
  ],
  plain: [
    "message signature",
    "message signature",
    "message",
    "message",
    "message signature",
    "message",
    "message",
    "message signature.sender",
  ],
};

const wrappers = [
  {
    format: "attribution",
    name: "quoted-once",
    rows: (message: string) => [
      "Thanks.",
      "",
      attributed,
      ...prefixed(message, "> "),
      "",
    ],
    tree: (mail: string) => `message quote[attribution:${ada}(${mail})]`,
  },
  {
    format: "header",
    name: "under-header",
    rows: (message: string) => [
      "Danke.",
      "",
      ...outlook(adaLind, "AW: Ventil", kiln),
      ...message.split("\n"),
      "",
    ],
    tree: (mail: string) => `message quote[header:${ada}(${mail})]`,
  },
  {
    format: "attribution",
    name: "quoted-twice",
    rows: (message: string) => [
      "Thanks.",
      "",
      "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
      "> Sure.",
      ">",
      `> ${attributed}`,
      ...prefixed(message, ">> "),
      "",
    ],
    tree: (mail: string) =>
      `message quote[attribution:pip@harbor.example(message quote[attribution:${ada}(${mail})])]`,
  },
] as const;

const readAlone: NestedCase[] = [
  ...firstMessages.flatMap((message, at) =>
    (["layout", "plain"] as const).flatMap((mode) =>
      wrappers.map(
        (wrapper) =>
          ({
            body: wrapper.rows(message).join("\n"),
            group: `first-message-${at + 1}`,
            id: `first-message-${at + 1}-${wrapper.name}-${mode}`,
            options: { from: "kit@kiln.example", layout: mode === "layout" },
            outline: wrapper.tree(alone[mode][at] ?? ""),
            reads: message,
            scenario:
              "a quoted mail is read like a first message from its sender",
          }) satisfies NestedCase
      )
    )
  ),
  {
    body: [
      "Thanks.",
      "",
      "Am 03.03.2025 um 17:01 schrieb Ada Lind:",
      ...prefixed(firstMessages[0] ?? "", "> "),
    ].join("\n"),
    id: "first-message-without-mailbox",
    mails: [{ header: { from: { name: "Ada Lind" } } }],
    options: { from: ada },
    outline: "message quote[attribution:Ada Lind(message signature)]",
    reads: firstMessages[0],
    scenario:
      "a quoted mail without a mailbox in its header is read without a sender",
  },
];

const chainCard =
  "Ada Lind\nTooling and fixtures\nHall 3, gate B\nQuarry Tools Northport\nShift A and shift C\nHRB 4711 Northport\nada.lind@quarry.example\n";

const wrote = (who: string, day: number) =>
  `On Mon, ${day} Mar 2025 at 09:12, ${who} wrote:`;

const quotedChain = (
  firstMail: string,
  {
    first = adaLind,
    middle = adaLind,
  }: { first?: string; middle?: string } = {}
) =>
  `Thanks, Friday then.\n\n${wrote(middle, 5)}\n${marked(
    `The pump ships on Friday.\n\n${chainCard}\n${wrote(pipWard, 4)}\n${marked(
      `When does it ship?\n\n${wrote(first, 3)}\n${marked(firstMail)}`
    )}`
  )}\n`;

const shownChain = quotedChain(`The pump is ready.\n\n${chainCard}`);

const named = (others: { first?: string; middle?: string }) =>
  quotedChain(`The pump is ready.\n\n${chainCard}`, others);

const sharedName = `${named({ middle: "Ada Lind" })}>>>>\n>>>> ${wrote(
  "Ada Lind <ada.lind@harbor.example>",
  2
)}\n>>>>> Which pump?\n`;

const bothNamed = named({ first: "Ada Lind", middle: "Ada Lind" });

const offer = "Hello Pip,\n\nplease find the offer attached.\n";

const nameThread = (authors: readonly Partial<ThreadMail>[]) =>
  [...authors, { author: "Pip Ward", body: bothNamed }].map(
    (mail, at) =>
      ({
        author: "Ada Lind",
        body: offer,
        id: `m${at}`,
        ...mail,
      }) satisfies ThreadMail
  );

const conversation = (bodies: readonly string[]) =>
  bodies.map(
    (text, at) =>
      ({
        author: at % 2 ? "Pip Ward" : "Ada Lind",
        body: text,
        from: at % 2 ? pip : ada,
        id: `m${at}`,
      }) satisfies ThreadMail
  );

const firstOffer = `Hello Pip,\n\nthe pump is ready.\n\n${chainCard}`;
const askShip = "Hello Ada,\n\nwhen does it ship?\n";
const thirdOffer = `Hello Pip,\n\nthe pump ships on Friday.\n\n${chainCard}`;

const fourthOffer = `Thanks, Friday then.\n\n${wrote(adaLind, 5)}\n${marked(
  `${thirdOffer}\n${wrote(pipWard, 4)}\n${marked(
    `${askShip}\n${wrote(adaLind, 3)}\n${marked(firstOffer)}`
  )}`
)}\n`;

const fullConversation = conversation([
  firstOffer,
  askShip,
  thirdOffer,
  fourthOffer,
]);

const shownOutline =
  "message quote[attribution:ada.lind@quarry.example(message signature quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message signature.recurring)])])]";

const chains: NestedCase[] = [
  {
    additive: true,
    body: shownChain,
    id: "chain-card-shown",
    outline: shownOutline,
    scenario:
      "a chain of three quoted mails hides the middle mail's card when the deepest mail showed it",
  },
  ...[pip, ada].map(
    (from) =>
      ({
        additive: true,
        body: shownChain,
        id: `chain-card-shown-from-${from.split(".")[0]}`,
        options: { from },
        outline: shownOutline,
        scenario: "reading the quoted chain changes nothing above the history",
      }) satisfies NestedCase
  ),
  {
    body: quotedChain("The pump is ready.\n\nAda\n"),
    id: "chain-card-not-shown",
    outline:
      "message quote[attribution:ada.lind@quarry.example(message signature.layout quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message)])])]",
    scenario:
      "the middle mail's card stays visible when the deepest mail did not show it",
  },
  {
    body: quotedChain(`The pump is ready.\n\n${chainCard}`, {
      first: "Bo Reed <bo.reed@quarry.example>",
    }),
    id: "chain-card-of-other-sender",
    outline:
      "message quote[attribution:ada.lind@quarry.example(message signature.layout quote[attribution:pip.ward@harbor.example(message quote[attribution:bo.reed@quarry.example(message signature.layout)])])]",
    scenario:
      "the middle mail's card stays visible when another sender's mail showed it",
  },
  {
    body: shownChain,
    id: "chain-without-evidence",
    options: { history: { evidence: false } },
    outline:
      "message quote[attribution:ada.lind@quarry.example(message signature.layout quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message signature.layout)])])]",
    scenario:
      "every mail of the chain is read on its own without `history.evidence`",
  },
  {
    body: named({ middle: "Lind, Ada" }),
    id: "named-one-participant",
    outline:
      "message quote[attribution:Lind, Ada(message signature quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message signature.recurring)])])]",
    scenario:
      "a quoted header that gives a name alone gets the mailbox of the one participant with that name",
  },
  {
    body: bothNamed,
    id: "named-no-participant",
    outline:
      "message quote[attribution:Ada Lind(message quote[attribution:pip.ward@harbor.example(message quote[attribution:Ada Lind(message)])])]",
    scenario: "a name that no participant carries belongs to nobody",
  },
  {
    body: named({ middle: "Ada" }),
    id: "named-first-name-only",
    outline:
      "message quote[attribution:Ada(message quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message signature.layout)])])]",
    scenario: "a first name alone belongs to nobody",
  },
  {
    body: sharedName,
    id: "named-shared-by-two",
    outline:
      "message quote[attribution:Ada Lind(message quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message signature.layout quote[attribution:ada.lind@harbor.example(message)])])])]",
    scenario: "a name that two participants share belongs to nobody",
  },
  {
    body: bothNamed,
    id: "named-author-of-thread",
    outline:
      "message quote[attribution:Ada Lind(message signature quote[attribution:pip.ward@harbor.example(message quote[attribution:Ada Lind(message signature.recurring)])])]",
    scenario: "a name gets the mailbox of an author of the conversation",
    thread: { at: "m1", mails: nameThread([{ from: ada }]) },
  },
  {
    body: bothNamed,
    id: "named-two-authors-of-thread",
    outline:
      "message quote[attribution:Ada Lind(message quote[attribution:pip.ward@harbor.example(message quote[attribution:Ada Lind(message)])])]",
    scenario:
      "a name that two authors of the conversation share belongs to nobody",
    thread: {
      at: "m2",
      mails: nameThread([{ from: ada }, { from: "ada.lind@harbor.example" }]),
    },
  },
  {
    body: fourthOffer,
    group: "copied-thread-messages",
    id: "copies-thread-messages",
    options: { from: pip },
    outline:
      "message quote[attribution:ada.lind@quarry.example#m2(message signature quote[attribution:pip.ward@harbor.example#m1(message quote[attribution:ada.lind@quarry.example#m0(message signature.recurring)])])]",
    scenario:
      "a quoted mail that copies a message of the conversation is read with the messages before it",
    thread: { at: "m3", mails: fullConversation },
  },
  {
    body: thirdOffer,
    group: "copied-thread-messages",
    id: "copied-message-alone",
    options: { from: ada },
    outline: "message signature",
    scenario: "the copied message shows its card to the conversation",
    thread: { at: "m2", mails: fullConversation },
  },
  {
    body: fourthOffer,
    id: "copies-unknown-messages",
    options: { from: pip },
    outline: shownOutline,
    scenario:
      "a quoted mail that the conversation does not hold shows what the mail shows",
    thread: { at: "m0", mails: conversation([fourthOffer]) },
  },
];

const signed =
  "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

const hours = "\nOffice hours:\n**Monday - Friday 10:00 – 14:00**\n";

const supplier =
  "Pip Ward\nHarbor Valves Ltd\nDock Road 4\n20457 Seaport\n+49 40 555 0199\npip.ward@harbor.example\n";

const reply = (who: string, tail: string, earlier = tail) =>
  `Thanks, that works.\n\n${tail}\nOn Mon, 3 Mar 2025 at 09:12, ${who} wrote:\n${marked(
    `The pump is ready.\n\n${earlier}`
  )}\n`;

const outlookReply = (who: string, tail: string) =>
  `Thanks, that works.\n\n${tail}\n**From:** ${who}\n**Sent:** Monday, 3 March 2025 09:12\n**To:** Pip Ward <pip.ward@harbor.example>\n**Subject:** Pump\n\nThe pump is ready.\n\n${tail}`;

const off: ParseOptions = { from: ada, history: { nested: false } };

const withAndWithout = (
  item: Pick<NestedCase, "body" | "id" | "scenario" | "values">,
  outlines: readonly [string, string]
) =>
  [
    { id: item.id, options: { from: ada }, outline: outlines[0] },
    { id: `${item.id}-flat`, options: off, outline: outlines[1] },
  ].map((variant) => ({ ...item, ...variant }) satisfies NestedCase);

const recurringValues = ["Thanks, that works.", signed.trim(), hours.trim()];

const deeper = `Thanks, that works.\n\n${signed}${hours}\nOn Tue, 4 Mar 2025 at 10:40, Pip Ward <pip.ward@harbor.example> wrote:\n> Which pump?\n>\n> On Mon, 3 Mar 2025 at 09:12, ${adaLind} wrote:\n${marked(
  marked(`The pump is ready.\n\n${signed}${hours}`)
)}\n`;

const firstValve = `Hello Pip,\n\ncan you send the valve by Friday?\nDo you need the drawing again?\n\n${signed}`;

const inlineValve = `Hello Ada,\n\nanswers below.\n\n**From:** ${adaLind}\n**Sent:** Monday, 3 March 2025 09:12\n**To:** Pip Ward <pip.ward@harbor.example>\n**Subject:** Valve\n\nHello Pip,\n\ncan you send the valve by Friday?\nYes, it leaves on Thursday.\nDo you need the drawing again?\nNo, we still have it.\n\n${signed}`;

const adaThread = (mails: readonly Partial<ThreadMail>[]) =>
  mails.map(
    (mail, at) =>
      ({
        author: "Ada Lind",
        body: "",
        id: `m${at}`,
        ...mail,
      }) satisfies ThreadMail
  );

const readyReply = reply(adaLind, signed);
const readyOriginal = `The pump is ready.\n\n${signed}`;

const evidence: NestedCase[] = [
  ...withAndWithout(
    {
      body: reply(adaLind, signed + hours),
      id: "recurring-below-attribution",
      scenario:
        "a block that the message and a quoted mail of its sender end with recurs below an attribution",
      values: recurringValues,
    },
    [
      "message signature.sender signature.recurring quote[attribution:ada.lind@quarry.example(message signature.sender message)]",
      "message signature.sender message quote",
    ]
  ),
  ...withAndWithout(
    {
      body: outlookReply(adaLind, signed + hours),
      id: "recurring-below-header-block",
      scenario:
        "a block that the message and a quoted mail of its sender end with recurs below a header block",
      values: recurringValues,
    },
    [
      "message signature.sender signature.recurring quote[header:ada.lind@quarry.example(message signature.sender message)]",
      "message signature.sender message quote",
    ]
  ),
  ...withAndWithout(
    {
      body: outlookReply(adaLind, signed),
      id: "recurring-card-only",
      scenario: "a quoted mail of the sender with the card alone hides nothing",
    },
    [
      "message signature.sender quote[header:ada.lind@quarry.example(message signature.sender)]",
      "message signature.sender quote",
    ]
  ),
  ...[
    ["Bo Reed <bo.reed@quarry.example>", "bo.reed@quarry.example"],
    ["Ada Lind", "Ada Lind"],
    ["Ada Lind <ada.lind@harbor.example>", "ada.lind@harbor.example"],
  ].flatMap(([who, sender], at) =>
    withAndWithout(
      {
        body: reply(who ?? "", signed + hours),
        id: `recurring-needs-mailbox-${at + 1}`,
        scenario: `recurring evidence needs the sender's mailbox in the quoted header: ${who}`,
      },
      [
        `message signature.sender message quote[attribution:${sender}(message signature.layout)]`,
        "message signature.sender message quote",
      ]
    )
  ),
  {
    additive: true,
    body: reply(adaLind, signed + hours),
    id: "recurring-needs-sender",
    outline:
      "message signature.layout quote[attribution:ada.lind@quarry.example(message signature.sender message)]",
    scenario: "recurring evidence needs to know who sends the message",
  },
  ...[
    supplier,
    "Thanks in advance!\nSee you on Friday!\n",
    "Approved.\n",
  ].flatMap((tail, at) =>
    withAndWithout(
      {
        body: reply(adaLind, tail),
        id: `recurring-leaves-rows-${at + 1}`,
        scenario: "a supplier's card and typed rows that repeat stay message",
      },
      [
        "message quote[attribution:ada.lind@quarry.example(message)]",
        "message quote",
      ]
    )
  ),
  {
    body: deeper,
    id: "recurring-from-deeper-mail",
    options: { from: ada },
    outline:
      "message signature.sender signature.recurring quote[attribution:pip.ward@harbor.example(message quote[attribution:ada.lind@quarry.example(message signature.sender message)])]",
    scenario: "a mail that the quoted mail quotes in turn counts",
    values: recurringValues,
  },
  {
    body: deeper,
    id: "recurring-from-deeper-mail-depth-one",
    options: { from: ada, history: { maxDepth: 1 } },
    outline:
      "message signature.sender message quote[attribution:pip.ward@harbor.example(message quote)]",
    scenario: "a deeper mail below the depth limit does not count",
    values: recurringValues,
  },
  {
    body: deeper,
    id: "recurring-from-deeper-mail-flat",
    options: off,
    outline: "message signature.sender message quote",
    scenario: "a deeper mail does not count without quoted mails",
    values: recurringValues,
  },
  {
    additive: true,
    body: inlineValve,
    id: "inline-answers-linked",
    messages: [
      "Hello Ada,\n\nanswers below.",
      "Yes, it leaves on Thursday.",
      "No, we still have it.",
    ],
    options: { from: pip },
    outline:
      "message quote[header:ada.lind@quarry.example#m0(message)] message quote[continues:#m0(message)] message quote[continues:#m0(message signature.layout)]",
    scenario:
      "inline answers keep their sections and the quoted mail links to the message it copies",
    thread: {
      at: "m1",
      mails: adaThread([
        { body: firstValve, from: ada },
        { author: "Pip Ward", body: inlineValve, from: pip },
      ]),
    },
  },
  {
    body: readyReply,
    id: "link-without-thread",
    outline:
      "message signature.layout quote[attribution:ada.lind@quarry.example(message signature.sender)]",
    scenario: "a quoted mail links nothing without a thread",
  },
  {
    body: readyReply,
    id: "link-earlier-message",
    outline:
      "message signature.sender quote[attribution:ada.lind@quarry.example#m0(message signature.sender)]",
    scenario: "a quoted mail links the earlier message that it copies",
    thread: {
      at: "m1",
      mails: adaThread([
        { body: readyOriginal, from: ada },
        { body: readyReply, from: ada },
      ]),
    },
  },
  {
    body: readyReply,
    id: "link-not-later-message",
    outline:
      "message signature.sender quote[attribution:ada.lind@quarry.example(message signature.sender)]",
    scenario: "a quoted mail links no later message",
    thread: {
      at: "m0",
      mails: adaThread([
        { body: readyReply, from: ada },
        { body: readyOriginal, from: ada },
      ]),
    },
  },
  {
    body: readyReply,
    id: "link-not-other-sender",
    outline:
      "message signature.recurring quote[attribution:ada.lind@quarry.example(message signature.sender)]",
    scenario: "a quoted mail links no message of another sender",
    thread: {
      at: "m1",
      mails: adaThread([
        { body: readyOriginal, from: "bo.reed@quarry.example" },
        { body: readyReply },
      ]),
    },
  },
  {
    body: readyReply,
    id: "link-not-message-with-more",
    outline:
      "message signature.sender quote[attribution:ada.lind@quarry.example(message signature.sender)]",
    scenario: "a quoted mail links no message that holds more than it",
    thread: {
      at: "m1",
      mails: adaThread([
        { body: `Noted.\n\nSee below.\n\n${readyReply}`, from: ada },
        { body: readyReply, from: ada },
      ]),
    },
  },
];

const note = "Bo, see below.\n\n";

const banner = (above: string, mail: string) =>
  `${above}---------- Forwarded message ---------\nFrom: Ada Lind <ada.lind@quarry.example>\nDate: Mon, 3 Mar 2025 at 09:12\nSubject: Pump\nTo: Pip Ward <pip.ward@harbor.example>\n\n\n${mail}`;

const block = (above: string, mail: string) =>
  `${above}**Von:** Ada Lind <ada.lind@quarry.example>\n**Gesendet:** Montag, 3. März 2025 09:12\n**An:** Pip Ward <pip.ward@harbor.example>\n**Betreff:** WG: Pump\n\n${mail}`;

const ready = `The pump is ready.\n\n${signed}`;

const olderMail =
  "\n**Von:** Pip Ward <pip.ward@harbor.example>\n**Gesendet:** Sonntag, 2. März 2025 17:01\n**An:** Ada Lind <ada.lind@quarry.example>\n**Betreff:** Pump\n\nIs the pump ready?\n\nPip Ward\nHarbor Valves Ltd\n+49 40 555 0199\npip.ward@harbor.example\n";

const forwardChain = block(note, `${ready}${olderMail}`);
const clientMarked = `${note}Weitergeleitet von Ada:\n\n${ready}`;

const forwards: NestedCase[] = [
  ...[
    ["banner", banner(note, ready)],
    ["header-block", block(note, ready)],
  ].map(
    ([name, body]) =>
      ({
        additive: true,
        body,
        id: `forward-under-${name}`,
        mails: [
          { depth: 1, end: body.length, kind: "forward", start: note.length },
        ],
        options: { from: pip },
        outline:
          "message[forward/header:ada.lind@quarry.example(message signature.sender)]",
        scenario: `a forwarded mail stands below the author's note, under a ${name}`,
      }) satisfies NestedCase
  ),
  {
    additive: true,
    body: banner("", ready),
    id: "forward-without-note",
    mails: [
      {
        header: {
          date: "Mon, 3 Mar 2025 at 09:12",
          format: "header",
          from: { mailbox: ada, name: "Ada Lind" },
          subject: "Pump",
        },
        kind: "forward",
        start: 0,
      },
    ],
    options: { from: pip },
    outline:
      "message[forward/header:ada.lind@quarry.example(message signature.sender)]",
    scenario: "a forwarded mail starts the section without a note",
  },
  {
    additive: true,
    body: forwardChain,
    id: "forward-holds-chain",
    options: { from: pip },
    outline:
      "message[forward/header:ada.lind@quarry.example(message signature.sender quote[header:pip.ward@harbor.example(message signature.layout)])]",
    scenario: "a forwarded mail holds the chain that was forwarded with it",
    structure: [forwarded(forwardChain, "**Von:** Ada")],
  },
  {
    additive: true,
    body: forwardChain,
    id: "forward-holds-chain-depth-one",
    options: {
      from: pip,
      history: { maxDepth: 1 },
    },
    outline:
      "message[forward/header:ada.lind@quarry.example(message signature.sender quote)]",
    scenario: "a forwarded chain below the depth limit stays one quote",
    structure: [forwarded(forwardChain, "**Von:** Ada")],
  },
  {
    additive: true,
    body: clientMarked,
    group: "forward-lead-in",
    id: "forward-unmarked-lead-in",
    options: { from: pip },
    outline: "message",
    scenario: "a lead-in that the client does not mark is the author's text",
  },
  {
    additive: true,
    body: clientMarked,
    group: "forward-lead-in",
    id: "forward-client-marked",
    mails: [{ header: undefined, kind: "forward", start: note.length }],
    options: { from: pip },
    outline: "message[forward/none:(message signature.layout)]",
    scenario:
      "a forwarded mail is found where the client marks it, whatever its header looks like",
    structure: [forwarded(clientMarked, "Weitergeleitet")],
  },
  ...[
    [
      "a form",
      "Please fill in:\n\nFrom: Hamburg\nTo: Bremen\nDate: Friday\nSubject to change.\n\nThanks\n",
    ],
    ["a sentence", "I forwarded the message to Ada: she knows the pump.\n"],
    [
      "a list of fields",
      "The export has these columns:\n\nFrom:\nTo:\nSubject:\nDate:\n",
    ],
  ].map(
    ([name, body], at) =>
      ({
        additive: true,
        body,
        id: `forward-look-alike-${at + 1}`,
        options: { from: pip },
        outline: "message",
        scenario: `${name} that only looks like a forward stays the author's text`,
      }) satisfies NestedCase
  ),
  {
    additive: true,
    body: `Thanks.\n\nOn Tue, 4 Mar 2025 at 10:40, Ada Lind <ada.lind@quarry.example> wrote:\n> See what Pip wrote:\n>\n> ---------- Forwarded message ---------\n> From: Pip Ward <pip.ward@harbor.example>\n> Date: Mon, 3 Mar 2025 at 09:12\n> Subject: Pump\n>\n> Is the pump ready?\n`,
    id: "forward-header-in-quoted-mail",
    mails: [
      { depth: 1, kind: "history" },
      { depth: 2, kind: "history" },
    ],
    options: { from: pip },
    outline:
      "message quote[attribution:ada.lind@quarry.example(message quote[header:pip.ward@harbor.example(message)])]",
    scenario: "a forward header in a quoted mail is history, not a forward",
  },
];

const senderNames = [
  "Tor Halvorsen",
  "Halle Brandt",
  "Ole Lager",
  "納谷 健",
  "確井 一郎",
  "ごとう まき",
  "おおた ひろし",
  "長谷川真理子",
  "Ana Maria Pereira da Silva Santos",
];

const jaReply = [
  "承知しました。木曜日の午前中に受け入れます。",
  "",
  "2026年5月4日 09:20 田中 由美 <yumi.tanaka@kawabata-ind.example>:",
  "> 納品日程のご確認をお願いいたします。",
  "> 木曜日の午前9時以降でよろしいでしょうか。",
].join("\n");

const senders: NestedCase[] = [
  ...senderNames.map(
    (name, at) =>
      ({
        body: `Received.\n\n2026-03-17 10:15 ${name} <ops@prism.example>:\n> The plates arrived.\n> Ready for inspection.`,
        id: `dated-attribution-sender-${at + 1}`,
        mails: [{ header: { from: { mailbox: "ops@prism.example", name } } }],
        messages: ["Received."],
        outline: "message quote[attribution:ops@prism.example(message)]",
        scenario: `a dated attribution above a multi-line reply accepts the sender name ${name}`,
      }) satisfies NestedCase
  ),
  ...[jaReply, jaReply.replace("<", "&lt;").replace(":\n>", ":\n\n>")].map(
    (body, at) =>
      ({
        body,
        group: "dated-mailbox-attributions",
        id: `dated-attribution-ja-${at + 1}`,
        mails: [
          {
            header: {
              date: "2026年5月4日 09:20",
              from: {
                mailbox: "yumi.tanaka@kawabata-ind.example",
                name: "田中 由美",
              },
            },
          },
        ],
        outline:
          "message quote[attribution:yumi.tanaka@kawabata-ind.example(message)]",
        scenario: "a dated mailbox attribution splits quoted history",
      }) satisfies NestedCase
  ),
];

const deliveryIntro = "My comments are below.";

const deliveryQuestions = [
  "Which colours do you prefer?",
  "Can we print in colour?",
  "Is the cover ready?",
  "When should the proof arrive?",
];

const deliveryHeader = [
  "From: Lee &lt;lee@studio.example&gt;",
  "Sent: Friday",
  "Subject: Re: Prints",
];

const contact = [
  "Orchid Print GmbH",
  "Telefon: +49 30 555 0111",
  "E-Mail: desk@studio.example",
];

const numbers = ["Tax ID: 12343226", "HRB 4321"];
const fields = ["Vertreten durch Alex Gray", "Marktstr. 17", "12345 Nordstadt"];
const sent = [...deliveryQuestions, "-- ", ...contact, ...fields, ...numbers];

const details = [
  "Vertreten durch: Alex Gray (Geschäftsführer)",
  "Marktstraße 17",
  "12345 Nordstadt, Deutschland",
];

const policy = '<a href="https://studio.example/privacy">Details</a>';

const privacyEn = [
  "<b>Privacy information</b>",
  `We process your personal data to answer enquiries under Art. 6 GDPR. ${policy}.`,
];

const privacyDe = [
  "<b>Datenschutzinformationen</b>",
  `Zur Bearbeitung Ihrer Nachricht verarbeiten wir Ihre personenbezogenen Daten auf Grundlage von Art. 6 DSGVO. ${policy}.`,
];

const tip =
  'You don’t often get email from lee@studio.example. <a href="https://aka.ms/LearnAboutSenderIdentification">Learn why this is important</a>';

/** The footers that a delivery gateway adds below the card of a sent mail. */
export const gateway = [
  ...contact,
  ...details,
  numbers.join(" - "),
  ...privacyDe,
  ...privacyEn,
];

/** Alternate layouts of the delivered card, each a footer below the quoted copy. */
export const deliveredLayouts = [
  gateway,
  [...contact, ...numbers, ...privacyEn],
  [
    ...contact,
    numbers.join(" | "),
    privacyEn[0] ?? "",
    (privacyEn[1] ?? "").replace(
      "GDPR. ",
      "GDPR. For details, please consult our "
    ),
  ],
  [...contact, numbers.toReversed().join(" | "), ...privacyEn],
  [
    contact[0] ?? "",
    ...details,
    contact[2] ?? "",
    contact[1] ?? "",
    numbers.join(" · "),
    ...privacyDe,
  ],
];

const unrefined = () => {
  throw new Error("The footer of a matched mail needs no refinement.");
};

const delivered: NestedCase[] = deliveredLayouts.map(
  (extra, at) =>
    ({
      id: `delivered-layout-${at + 1}`,
      messages: [deliveryIntro],
      options: { refineQuotedFooter: unrefined },
      outline:
        "message quote[header:lee@studio.example#sent(message signature signature.layout)]",
      scenario:
        "an alternate layout of the same delivered card stays inside the matched mail",
      stored: [deliveryIntro, ...deliveryHeader, tip, ...sent, ...extra]
        .map((line) => `<p>${line}</p>`)
        .join(""),
      thread: {
        at: "reply",
        mails: [
          { author: "Kim", body: "", id: "older" },
          {
            author: "Lee",
            body: sent.join("\n"),
            from: "lee@studio.example",
            id: "sent",
          },
          { author: "Kim", id: "reply" },
        ],
      },
    }) satisfies NestedCase
);

/** The note above a forward in the rule cases. */
export const handOver = "Please handle this.\n\nKind regards\nWren Holt\n";

/** An Outlook header block that the rule cases forward. */
export const kilnForward = [
  "**Von:** Pip Ward <pip@harbor.example>",
  "**Gesendet:** Montag, 3. März 2025 10:00",
  "**An:** Kiln Desk",
  "**Betreff:** Brennplan",
  "",
  "Der Ofen öffnet um acht.",
].join("\n");

const wren = "wren@kiln.example";

const wrenCard =
  "Kind regards\nWren Holt\nKiln Desk\n+44 20 7946 0000\nwren@kiln.example\n";

const kilnBooked = `The kiln is booked.\n\n${wrenCard}`;
const wrenForward = `Please handle this.\n\n${wrenCard}-- \n\n${kilnForward}`;

const wrenThread = (
  at: string,
  structure: MailStructure["ranges"] | undefined
) => ({
  at,
  mails: [
    { author: "Wren Holt", body: kilnBooked, from: wren, id: "a" },
    { author: "Wren Holt", body: wrenForward, from: wren, id: "b", structure },
  ],
});

const rules: NestedCase[] = [
  ...["-- ", "--", "---", "________________________________"].flatMap(
    (rule, at) => {
      const body = `${handOver}${rule}\n\n${kilnForward}`;
      const signedNote = ["Please handle this.", "Kind regards\nWren Holt"];
      const ruled = `${rule}\n\n${kilnForward}`;
      const apart = rule.startsWith("_");

      return [
        {
          body,
          group: `rule-above-forward-${at + 1}`,
          id: `rule-above-forward-${at + 1}`,
          outline: `message signature.layout ${apart ? "message " : ""}quote[header:pip@harbor.example(message)]`,
          scenario: `the rule ${rule} above an unmarked forward`,
          values: apart
            ? [...signedNote, rule, kilnForward]
            : [...signedNote, ruled],
        },
        {
          body,
          group: `rule-above-forward-${at + 1}`,
          id: `rule-above-forward-${at + 1}-marked`,
          outline:
            "message signature.layout message[forward/header:pip@harbor.example(message)]",
          scenario: `the rule ${rule} above a marked forward belongs to the forward`,
          structure: [forwarded(body, "**Von:**")],
          values: [...signedNote, ruled],
        },
      ] satisfies NestedCase[];
    }
  ),
  ...[false, true].flatMap((withMarks) => {
    const range = forwarded(wrenForward, "**Von:**");
    const structure = withMarks ? [range] : undefined;
    const suffix = withMarks ? "-marked" : "";

    return [
      {
        body: kilnBooked,
        group: "forward-rule-card",
        id: `forward-rule-earlier-card${suffix}`,
        options: { from: wren },
        outline: "message signature",
        scenario:
          "the sender's earlier card is read the same next to a forward",
        thread: wrenThread("a", structure),
        values: ["The kiln is booked.", wrenCard.trim()],
      },
      {
        body: wrenForward,
        group: "forward-rule-card",
        id: `forward-rule-card${suffix}`,
        options: { from: wren },
        outline: `message signature ${withMarks ? "message[forward/" : "quote["}header:pip@harbor.example(message)]`,
        scenario:
          "the forward's rule ends the sender's signature for the conversation as before",
        structure,
        thread: wrenThread("b", structure),
        values: [
          "Please handle this.",
          wrenCard.trim(),
          `-- \n\n${kilnForward}`,
        ],
      },
    ] satisfies NestedCase[];
  }),
];

const datedLines: NestedCase[] = [
  ...[
    "Please call before 2026-03-17 10:15 or email Robin <robin@north.example>:",
    "Send the draft on 12.03.2026 14:30 to <ops@north.example>:",
    "Bitte bis 17.03.2026 10:15 antworten an Hannah <hannah@nordlicht.example>:",
    "2026-03-17 10:15 please send the invoice to Alice <alice@north.example>:",
    "2026-03-17 10:15 Meeting with Alice <alice@north.example>:",
    "2026-03-17 10:15 Call Alice <alice@north.example>:",
  ].map((line, at) => {
    const body = `${line}\n> Remember to include the packing list.\n> Gate four closes at five.`;

    return {
      body,
      group: "dated-mailbox-attributions",
      id: `typed-date-line-${at + 1}`,
      outline: "message",
      scenario: "a typed sentence with a date and a mailbox stays message text",
      values: [body],
    } satisfies NestedCase;
  }),
  {
    body: "Schedule update:\n2026-05-04 09:20 Robin Lane <robin@harbor-works.example>:\nDeliveries move to gate 3.",
    group: "dated-mailbox-attributions",
    id: "dated-schedule-line",
    outline: "message",
    scenario: "a dated schedule line with a mailbox is no attribution",
    values: [
      "Schedule update:\n2026-05-04 09:20 Robin Lane <robin@harbor-works.example>:\nDeliveries move to gate 3.",
    ],
  },
];

/** Every case, by id. */
export const cases: readonly NestedCase[] = [
  ...trees,
  ...markedHeaders,
  ...readAlone,
  ...chains,
  ...evidence,
  ...forwards,
  ...senders,
  ...datedLines,
  ...rules,
  ...delivered,
];
