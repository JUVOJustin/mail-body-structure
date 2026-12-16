import { describe, expect, test } from "vitest";

import {
  annotateMailBody,
  keepsAuthoredText,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type {
  MailAnnotationOptions,
  MailSection,
  MailStructure,
  QuotedMail,
  SignatureEvidence,
} from "../src/index.ts";
import { textChecksum } from "../src/structure.ts";
import { flat } from "./tree.test-utils.ts";

type Part = readonly [MailSection["type"], number, SignatureEvidence?];

const sectionsAt = (source: string, parts: readonly Part[]) => {
  const sections: MailSection[] = [];
  let start = 0;

  for (const [type, end, evidence] of parts) {
    const section: MailSection = {
      end,
      start,
      type,
      value: source.slice(start, end),
    };

    if (evidence) {
      section.signatureEvidence = evidence;
    }

    sections.push(section);
    start = end;
  }

  return sections;
};

const authored = (sections: readonly MailSection[]) =>
  sections
    .flatMap((section) =>
      section.type === "message" ||
      (section.type === "signature" &&
        keepsAuthoredText(section.signatureEvidence))
        ? [section.value]
        : []
    )
    .join("");

const mail: (
  source: string,
  start: number,
  end: number,
  rest?: Partial<QuotedMail>
) => QuotedMail = (source, start, end, rest = {}) => ({
  children: [
    {
      end,
      start: rest.header?.end ?? start,
      type: "message",
      value: source.slice(rest.header?.end ?? start, end),
    },
  ],
  depth: 1,
  end,
  kind: "history",
  quoteDepth: 0,
  start,
  type: "mail",
  value: source.slice(start, end),
  ...rest,
});

const history: (source: string, quoted: QuotedMail[]) => MailSection[] = (
  source,
  quoted
) => [{ end: source.length, quoted, start: 0, type: "quote", value: source }];

const parsed = (source: string) => () => parseEmailBody(source).children;

const at = (source: string, parts: readonly Part[]) => () =>
  sectionsAt(source, parts);

const reply =
  "Thanks, see you there.\n\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n";

const ready = "Ready.\nKit Moss\n";

const fences =
  "See the notes:\n:::\n::::note\n   :::: indented\n    :::::: code\n:::history\n-- \n::::\nDock 4\n";

const crlf =
  "\r\n\r\nPlease check <b>{draft}</b> --> ok\r\n\r\n-- \r\n{Kit} <kit@dock.example>\r\n:::\r\n\r\n";

const hidden = "Hi\nKit\nDock\nLegal\n> old\n";

const chain = [
  "Thanks, Friday it is.",
  "",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip.ward@harbor.example> wrote:",
  "> Is Friday fine?",
  ">",
  "> Pip Ward",
  "> Harbor Ltd",
  "> +49 40 555 0199",
  "> pip.ward@harbor.example",
  ">",
  "> Am 03.03.2025 um 17:01 schrieb Ada Lind:",
  ">> The valve is fixed.",
  ">>",
  ">> -- ",
  ">> Ada Lind",
  ">> Quarry Tools",
  "",
].join("\n");

const chainAnnotated = [
  "Thanks, Friday it is.",
  "",
  ":::::::history",
  '::::::mail{from="pip.ward@harbor.example"}',
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip.ward@harbor.example> wrote:",
  "> Is Friday fine?",
  ">",
  ':::::signature{evidence="layout"}',
  "> Pip Ward",
  "> Harbor Ltd",
  "> +49 40 555 0199",
  "> pip.ward@harbor.example",
  ">",
  ":::::",
  ":::::history",
  '::::mail{from="Ada Lind"}',
  "> Am 03.03.2025 um 17:01 schrieb Ada Lind:",
  ">> The valve is fixed.",
  ">>",
  ":::signature",
  ">> -- ",
  ">> Ada Lind",
  ">> Quarry Tools",
  ":::",
  "::::",
  ":::::",
  "::::::",
  ":::::::",
  "",
].join("\n");

const chainFlat = `Thanks, Friday it is.\n\n:::history\n${chain.slice(chain.indexOf("On Tue"))}:::\n`;

const block = ':::mail{from="pip@harbor.example"}\nold\n:::\n';

const blockLater = `> old\n${block}`;

const headerText = "From: x\n:::signature\nKit\n:::\n";

const header = { end: 8, format: "header", start: 0 } as const;

type Options = readonly [] | readonly [MailAnnotationOptions];

type Golden = readonly [
  name: string,
  source: string,
  sections: () => MailSection[],
  options: Options,
  expected: string,
];

const goldens: readonly Golden[] = [
  [
    "a delimited signature",
    "Approved.\n-- \nHarbor desk",
    parsed("Approved.\n-- \nHarbor desk"),
    [],
    "Approved.\n:::signature\n-- \nHarbor desk\n:::",
  ],
  [
    "a reply as one history block",
    reply,
    parsed(reply),
    [{ nested: false }],
    "Thanks, see you there.\n\n:::history\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n:::\n",
  ],
  [
    "a reply with its quoted mail",
    reply,
    parsed(reply),
    [],
    'Thanks, see you there.\n\n::::history\n:::mail{from="pip@harbor.example"}\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n:::\n::::\n',
  ],
  ...(["sender", "layout", "recurring", "position"] as const).map(
    (evidence) =>
      [
        `the ${evidence} evidence of a signature as an attribute`,
        ready,
        at(ready, [
          ["message", 7],
          ["signature", 16, evidence],
        ]),
        [],
        `Ready.\n:::signature{evidence="${evidence}"}\nKit Moss\n:::\n`,
      ] satisfies Golden
  ),
  [
    "fences one colon longer than any colon run that starts a line",
    fences,
    at(fences, [
      ["message", 15],
      ["quote", fences.indexOf("-- ")],
      ["signature", fences.length],
    ]),
    [],
    "See the notes:\n:::::history\n:::\n::::note\n   :::: indented\n    :::::: code\n:::history\n:::::\n:::::signature\n-- \n::::\nDock 4\n:::::\n",
  ],
  [
    "markup, braces and CRLF byte for byte",
    crlf,
    parsed(crlf),
    [],
    "\r\n\r\nPlease check <b>{draft}</b> --> ok\r\n\r\n::::signature\n-- \r\n{Kit} <kit@dock.example>\r\n:::\r\n\r\n::::\n",
  ],
  [
    "lone CR line endings",
    "Ready.\r-- \rKit\r",
    parsed("Ready.\r-- \rKit\r"),
    [],
    "Ready.\r:::signature\n-- \rKit\r:::\n",
  ],
  [
    "empty sections with their fences",
    "Hi\n> old\n",
    at("Hi\n> old\n", [
      ["signature", 0],
      ["message", 3],
      ["quote", 3],
      ["quote", 9],
      ["signature", 9, "layout"],
    ]),
    [],
    ':::signature\n:::\nHi\n:::history\n:::\n:::history\n> old\n:::\n:::signature{evidence="layout"}\n:::\n',
  ],
  [
    "an empty history section of an empty body",
    "",
    at("", [["quote", 0]]),
    [],
    ":::history\n:::\n",
  ],
  [
    "an empty message section of an empty body",
    "",
    at("", [["message", 0]]),
    [],
    "",
  ],
  ["an empty body without sections", "", () => [], [], ""],
  ...["", "\n\n", "Ready.", "Ready.\n\n", "a: b\n::x\n"].map(
    (source) =>
      [
        `message text alone stays as it is: ${JSON.stringify(source)}`,
        source,
        parsed(source),
        [],
        source,
      ] satisfies Golden
  ),
  ...(
    [
      [
        ":::history\nnot history\n:::\n",
        "::::message\n:::history\nnot history\n:::\n::::\n",
      ],
      ["Notes\n:::::", "::::::message\nNotes\n:::::\n::::::"],
      ["  :::", "::::message\n  :::\n::::"],
    ] as const
  ).map(
    ([source, expected]) =>
      [
        `message text that could read as a fence: ${JSON.stringify(source)}`,
        source,
        at(source, [["message", source.length]]),
        [],
        expected,
      ] satisfies Golden
  ),
  [
    "a message section that holds a fence",
    ":::history\nfoo\n:::\n",
    () => [
      { end: 19, start: 0, type: "message", value: ":::history\nfoo\n:::\n" },
    ],
    [],
    "::::message\n:::history\nfoo\n:::\n::::\n",
  ],
  [
    "omitHidden leaves out what authored text hides",
    hidden,
    at(hidden, [
      ["message", 3],
      ["signature", 7, "recurring"],
      ["signature", 12, "position"],
      ["signature", 18],
      ["quote", hidden.length],
    ]),
    [{ omitHidden: true }],
    'Hi\n:::signature{evidence="recurring"}\nKit\n:::\n',
  ],
  [
    "omitHidden leaves out a history of colons",
    "Hi\n> ::::\n",
    at("Hi\n> ::::\n", [
      ["message", 3],
      ["quote", 10],
    ]),
    [{ omitHidden: true }],
    "Hi\n",
  ],
  [
    "quoted mails as blocks inside their history, one colon shorter per level",
    chain,
    parsed(chain),
    [],
    chainAnnotated,
  ],
  [
    "the nested option off writes one flat history block",
    chain,
    parsed(chain),
    [{ nested: false }],
    chainFlat,
  ],
  [
    "sections without quoted mails write one flat history block",
    chain,
    () => flat(parseEmailBody(chain).children),
    [],
    chainFlat,
  ],
  [
    "sections parsed without nesting write one flat history block",
    chain,
    () => parseEmailBody(chain, { history: { nested: false } }).children,
    [],
    chainFlat,
  ],
  [
    "omitHidden leaves history out with its mails",
    chain,
    parsed(chain),
    [{ omitHidden: true }],
    "Thanks, Friday it is.\n\n",
  ],
  [
    "history text that reads like a block of the next level",
    block,
    () => history(block, []).map(({ quoted: _quoted, ...section }) => section),
    [],
    `:::::history\n${block}:::::\n`,
  ],
  [
    "a quoted row above text that reads like a mail block",
    blockLater,
    () => [
      {
        end: blockLater.length,
        start: 0,
        type: "quote",
        value: blockLater,
      },
    ],
    [],
    `::::history\n${blockLater}::::\n`,
  ],
  [
    "a quoted mail whose text reads like a signature block",
    headerText,
    () =>
      history(headerText, [mail(headerText, 0, headerText.length, { header })]),
    [],
    `::::::history\n:::::mail\n${headerText}:::::\n::::::\n`,
  ],
];

describe("annotateMailBody", () => {
  test.each(goldens)("%s", (_, source, sectionsOf, options, expected) => {
    const sections = sectionsOf();
    const annotated = annotateMailBody(source, sections, ...options);

    expect(annotated).toBe(expected);
    expect(stripMailAnnotations(annotateMailBody(source, sections))).toBe(
      source
    );
    expect(
      stripMailAnnotations(
        annotateMailBody(source, sections, { nested: false })
      )
    ).toBe(source);
    expect(
      stripMailAnnotations(
        annotateMailBody(source, sections, { omitHidden: true })
      )
    ).toBe(authored(sections));
  });

  test.each([
    [
      { mailbox: "pip@harbor.example", name: "Pip Ward" },
      ':::mail{from="pip@harbor.example"}',
    ],
    [{ name: "Pip Ward" }, ':::mail{from="Pip Ward"}'],
    [{ name: 'Pip "the gate" Ward' }, ":::mail"],
    [{ name: "Pip\nWard" }, ":::mail"],
    [{ name: "Pip\0 Ward" }, ':::mail{from="Pip Ward"}'],
    [{ name: "{Pip}" }, ':::mail{from="{Pip}"}'],
    [undefined, ":::mail"],
  ] as const)("a mail block from %j opens with %s", (from, opening) => {
    const source = "From: x\nold\n";

    const sections = history(source, [
      mail(source, 0, 12, { header: { ...header, from } }),
    ]);

    const annotated = annotateMailBody(source, sections);

    expect(annotated.split("\n")[1]).toBe(opening);
    expect(stripMailAnnotations(annotated)).toBe(source);
  });

  test("a mail block without a header names nobody", () => {
    const source = "From: x\nold\n";

    expect(
      annotateMailBody(source, history(source, [mail(source, 0, 12)])).split(
        "\n"
      )[1]
    ).toBe(":::mail");
  });
});

const ready11 = "Ready.\nKit\n";

describe("sections that do not cover the source are refused with the cause", () => {
  test.each([
    [
      "an early end",
      ready11,
      () => sectionsAt(ready11, [["message", 7]]),
      /end at 7, before the end of the source at 11/u,
    ],
    [
      "a gap",
      ready11,
      () => [
        { end: 7, start: 0, type: "message", value: "Ready.\n" },
        { end: 11, start: 8, type: "signature", value: "it\n" },
      ],
      /starts at 8 where 7 was expected/u,
    ],
    [
      "another value",
      ready11,
      () => [{ end: 11, start: 0, type: "message", value: "Other text\n" }],
      /value .* differs/u,
    ],
    [
      "an end outside the source",
      ready11,
      () => [{ end: 12, start: 0, type: "message", value: ready11 }],
      /ends at 12/u,
    ],
    [
      "a signature inside a line",
      ready11,
      () =>
        sectionsAt(ready11, [
          ["message", 3],
          ["signature", ready11.length],
        ]),
      /signature section must start at a line boundary, not at 3/u,
    ],
    [
      "a quote that ends inside a line",
      ready11,
      () =>
        sectionsAt(ready11, [
          ["quote", 3],
          ["message", ready11.length],
        ]),
      /quote section must end at a line boundary .* not at 3/u,
    ],
    [
      "a quote that starts between CR and LF",
      "a\r\nb",
      () =>
        sectionsAt("a\r\nb", [
          ["message", 2],
          ["quote", 4],
        ]),
      /quote section must start at a line boundary, not at 2/u,
    ],
    [
      "no sections",
      ready11,
      () => [],
      /The mail sections end at 0, before the end of the source at 11/u,
    ],
  ] satisfies readonly (readonly [
    string,
    string,
    () => MailSection[],
    RegExp,
  ])[])("%s", (_, source, sectionsOf, cause) => {
    const sections = sectionsOf();

    expect(() => annotateMailBody(source, sections)).toThrow(cause);
    expect(() => annotateMailBody(source, sections)).toThrow(RangeError);
  });
});

const older = "From: x\nold\nolder\n";

describe("quoted mails that do not cover their section are refused unless they are not written", () => {
  test.each([
    [
      /end at 12; they must cover/u,
      () => history(older, [mail(older, 0, 12, { header })]),
    ],
    [
      /does not continue its section at 0/u,
      () => history(older, [mail(older, 8, 18)]),
    ],
    [
      /does not continue its section/u,
      () => history(older, [mail(older, 0, 18, { value: "other" })]),
    ],
    [
      /does not continue its section/u,
      () => history(older, [mail(older, 0, 10), mail(older, 10, 18)]),
    ],
    [
      /The mail sections end at 8, before the end of the quoted mail at 18/u,
      () =>
        history(older, [{ ...mail(older, 0, 18, { header }), children: [] }]),
    ],
    [
      /they must cover a history section/u,
      () => [
        {
          end: 18,
          quoted: [mail(older, 0, 18)],
          start: 0,
          type: "signature",
          value: older,
        } satisfies MailSection,
      ],
    ],
  ] satisfies readonly (readonly [RegExp, () => MailSection[]])[])(
    "%s",
    (cause, sectionsOf) => {
      const sections = sectionsOf();

      expect(() => annotateMailBody(older, sections)).toThrow(cause);
      expect(() => annotateMailBody(older, sections)).toThrow(RangeError);
      expect(
        stripMailAnnotations(
          annotateMailBody(older, sections, { nested: false })
        )
      ).toBe(older);
    }
  );
});

describe("stripMailAnnotations", () => {
  test.each([
    "",
    "Ready.\n",
    ":::",
    "::: history\nfoo\n:::\n",
    ":::history\nfoo\n",
    ":::history\r\nfoo\n:::\n",
    ':::signature{evidence="maybe"}\nfoo\n:::\n',
    ":::history\nfoo\n::: \n",
    ":::history\n:::",
    ":::mail\nfoo\n:::\n",
    ':::mail{from="x" y}\nfoo\n:::\n',
    ':::mail{from="pip.ward@harbor.example"}\nfoo\n:::\n',
  ])("leaves %j unchanged", (text) => {
    expect(stripMailAnnotations(text)).toBe(text);
  });

  test.each([
    ["::::message\n:::history\nfoo\n:::\n::::\n", ":::history\nfoo\n:::\n"],
    ["::::history\n:::\nfoo\n::::\n", ":::\nfoo\n"],
    [
      "::::signature\n:::signature\nKit\n:::\n::::\n",
      ":::signature\nKit\n:::\n",
    ],
    ["::::history\n:::history\nfoo\n:::\n::::\n", ":::history\nfoo\n:::\n"],
    ["::::history\n:::signature\nfoo\n:::\n::::\n", ":::signature\nfoo\n:::\n"],
    ["::::history\n> a\n:::mail\nfoo\n:::\n::::\n", "> a\n:::mail\nfoo\n:::\n"],
    ["::::history\n:::mail\nfoo\n::::\n", ":::mail\nfoo\n"],
    [`::::history\n${block}::::\n`, "old\n"],
    [
      'Note\n::::mail{from="Ada Lind" kind="forward"}\nfoo\n:::signature\nAda\n:::\n::::\n',
      "Note\nfoo\nAda\n",
    ],
    [':::mail{kind="forward"}\nfoo\n:::\n', "foo\n"],
  ])("reads %j as %j", (annotated, source) => {
    expect(stripMailAnnotations(annotated)).toBe(source);
  });
});

const card =
  "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

const note = "Bo, see below.\n\n";

const forwarded = `${note}**Von:** Ada Lind <ada.lind@quarry.example>\n**Gesendet:** Montag, 3. März 2025 09:12\n**An:** Pip Ward <pip.ward@harbor.example>\n**Betreff:** WG: Pump\n\nThe pump is ready.\n\n${card}\n**Von:** Pip Ward <pip.ward@harbor.example>\n**Gesendet:** Sonntag, 2. März 2025 17:01\n**An:** Ada Lind <ada.lind@quarry.example>\n**Betreff:** Pump\n\nIs the pump ready?\n\nPip Ward\nHarbor Valves Ltd\n+49 40 555 0199\npip.ward@harbor.example\n`;

const forwardStructure: MailStructure = {
  checksum: textChecksum(forwarded),
  ranges: [
    {
      end: forwarded.split("\n").length,
      kind: "forward",
      source: "outlook-header",
      start: forwarded
        .split("\n")
        .findIndex((line) => line.startsWith("**Von:** Ada")),
    },
  ],
  version: 1,
};

const forwardSections = () =>
  parseEmailBody(forwarded, {
    from: "pip.ward@harbor.example",
    structure: forwardStructure,
  }).children;

describe("a forwarded mail in a message", () => {
  test("is a mail block of the body below the note", () => {
    const annotated = annotateMailBody(forwarded, forwardSections());

    expect(annotated.split("\n").filter((row) => row.startsWith(":"))).toEqual([
      '::::::mail{from="ada.lind@quarry.example" kind="forward"}',
      ':::::signature{evidence="sender"}',
      ":::::",
      ":::::history",
      '::::mail{from="pip.ward@harbor.example"}',
      ':::signature{evidence="layout"}',
      ":::",
      "::::",
      ":::::",
      "::::::",
    ]);
    expect(annotated.startsWith(`${note}::::::mail{`)).toBe(true);
    expect(stripMailAnnotations(annotated)).toBe(forwarded);
  });

  test("stays whole where hidden sections are left out", () => {
    const annotated = annotateMailBody(forwarded, forwardSections(), {
      omitHidden: true,
    });

    expect(stripMailAnnotations(annotated)).toBe(forwarded);
  });

  test("is bare text without nesting", () => {
    const sections = forwardSections();

    expect(annotateMailBody(forwarded, sections, { nested: false })).toBe(
      forwarded
    );
    expect(annotateMailBody(forwarded, flat(sections))).toBe(forwarded);
  });

  test("is refused where it does not fit its section", () => {
    const [section] = forwardSections();
    const [forward] = section.quoted ?? [];

    const withMails: (mails: QuotedMail[]) => MailSection[] = (mails) => [
      { ...section, quoted: mails },
    ];

    expect(() =>
      annotateMailBody(
        forwarded,
        withMails([
          {
            ...forward,
            children: forward.children.slice(0, 1),
            end: forward.children[0].end,
            value: forwarded.slice(forward.start, forward.children[0].end),
          },
        ])
      )
    ).toThrow(/must cover a history section, or a message section/u);
    expect(() =>
      annotateMailBody(forwarded, withMails([{ ...forward, kind: "history" }]))
    ).toThrow(/is of kind history in a message section/u);
  });
});
