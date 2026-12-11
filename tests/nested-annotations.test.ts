import { expect, test } from "vitest";

import {
  annotateMailBody,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type { MailSection, QuotedMail } from "../src/index.ts";
import { testBodies } from "./bodies.ts";
import { flat, quotedMails } from "./tree.ts";

// All names, companies and addresses below are invented.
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

test("quoted mails are blocks inside their history, one colon shorter per level", () => {
  const { children } = parseEmailBody(chain);

  expect(annotateMailBody(chain, children)).toBe(
    [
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
    ].join("\n")
  );
  expect(stripMailAnnotations(annotateMailBody(chain, children))).toBe(chain);
});

test("the nested option off writes one flat history block, as do sections without mails", () => {
  const { children } = parseEmailBody(chain);

  const expected = [
    "Thanks, Friday it is.",
    "",
    ":::history",
    chain.slice(chain.indexOf("On Tue")),
  ].join("\n");

  const off = annotateMailBody(chain, children, { nested: false });

  expect(off).toBe(`${expected}:::\n`);
  expect(annotateMailBody(chain, flat(children))).toBe(off);
  expect(
    annotateMailBody(
      chain,
      parseEmailBody(chain, { history: { nested: false } }).children
    )
  ).toBe(off);
  expect(stripMailAnnotations(off)).toBe(chain);
});

test("omitHidden leaves history out with its mails", () => {
  const { children } = parseEmailBody(chain);

  expect(annotateMailBody(chain, children, { omitHidden: true })).toBe(
    "Thanks, Friday it is.\n\n"
  );
});

const mail = (
  source: string,
  start: number,
  end: number,
  rest: Partial<QuotedMail> = {}
): QuotedMail => ({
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

const history = (source: string, quoted: QuotedMail[]): MailSection[] => [
  { end: source.length, quoted, start: 0, type: "quote", value: source },
];

test("a mail block names its sender when an attribute can hold it", () => {
  const source = "From: x\nold\n";
  const header = { end: 8, format: "header", start: 0 } as const;

  const labelled = (from?: { mailbox?: string; name?: string }) =>
    annotateMailBody(
      source,
      history(source, [mail(source, 0, 12, { header: { ...header, from } })])
    ).split("\n")[1];

  expect(labelled({ mailbox: "pip@harbor.example", name: "Pip Ward" })).toBe(
    ':::mail{from="pip@harbor.example"}'
  );
  expect(labelled({ name: "Pip Ward" })).toBe(':::mail{from="Pip Ward"}');
  expect(labelled({ name: 'Pip "the gate" Ward' })).toBe(":::mail");
  expect(labelled({ name: "Pip\nWard" })).toBe(":::mail");
  expect(labelled({ name: "Pip\0 Ward" })).toBe(':::mail{from="Pip Ward"}');
  expect(labelled()).toBe(":::mail");
  expect(
    annotateMailBody(source, history(source, [mail(source, 0, 12)])).split(
      "\n"
    )[1]
  ).toBe(":::mail");

  for (const from of [{ name: 'Pip "the gate" Ward' }, { name: "{Pip}" }]) {
    const sections = history(source, [
      mail(source, 0, 12, { header: { ...header, from } }),
    ]);

    expect(stripMailAnnotations(annotateMailBody(source, sections))).toBe(
      source
    );
  }
});

test("text that reads like a block of the next level gets longer fences", () => {
  // History that is nothing but a mail block, as flat text.
  const block = ':::mail{from="pip@harbor.example"}\nold\n:::\n';

  const flatHistory = history(block, []).map(
    ({ quoted: _quoted, ...section }) => section
  );

  const annotated = annotateMailBody(block, flatHistory);

  expect(annotated).toBe(`:::::history\n${block}:::::\n`);
  expect(stripMailAnnotations(annotated)).toBe(block);
  // One colon less would be read as a mail of the history.
  expect(stripMailAnnotations(`::::history\n${block}::::\n`)).toBe("old\n");

  // Text around the block keeps the shortest fence: history is split entirely or not at all.
  const around = `> old\n${block}`;

  expect(
    annotateMailBody(around, [
      { end: around.length, start: 0, type: "quote", value: around },
    ])
  ).toBe(`::::history\n${around}::::\n`);

  // A signature block in the text of a quoted mail.
  const text = "From: x\n:::signature\nKit\n:::\n";

  const sections = history(text, [
    mail(text, 0, text.length, {
      header: { end: 8, format: "header", start: 0 },
    }),
  ]);

  const nested = annotateMailBody(text, sections);

  expect(nested).toBe(`::::::history\n:::::mail\n${text}:::::\n::::::\n`);
  expect(stripMailAnnotations(nested)).toBe(text);
});

test("fenced text of 0.7.0 is read as before", () => {
  for (const [annotated, source] of [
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
  ]) {
    expect(stripMailAnnotations(annotated), annotated).toBe(source);
  }

  // A mail block is no block of the body.
  for (const text of [
    ":::mail\nfoo\n:::\n",
    ':::mail{from="x" y}\nfoo\n:::\n',
  ]) {
    expect(stripMailAnnotations(text)).toBe(text);
  }
});

test("rejects quoted mails that do not cover their section, unless they are not written", () => {
  const source = "From: x\nold\nolder\n";
  const header = { end: 8, format: "header", start: 0 } as const;

  const broken: [RegExp, MailSection[]][] = [
    [
      /end at 12; they must cover/u,
      history(source, [mail(source, 0, 12, { header })]),
    ],
    [
      /does not continue its section at 0/u,
      history(source, [mail(source, 8, 18)]),
    ],
    [
      /does not continue its section/u,
      history(source, [mail(source, 0, 18, { value: "other" })]),
    ],
    [
      /does not continue its section/u,
      history(source, [mail(source, 0, 10), mail(source, 10, 18)]),
    ],
    [
      /The mail sections end at 8, before the end of the quoted mail at 18/u,
      history(source, [{ ...mail(source, 0, 18, { header }), children: [] }]),
    ],
    [
      /they must cover a history section/u,
      [
        {
          end: 18,
          quoted: [mail(source, 0, 18)],
          start: 0,
          type: "signature",
          value: source,
        },
      ],
    ],
  ];

  for (const [message, sections] of broken) {
    expect(() => annotateMailBody(source, sections)).toThrow(message);
    expect(() => annotateMailBody(source, sections)).toThrow(RangeError);
    expect(
      stripMailAnnotations(
        annotateMailBody(source, sections, { nested: false })
      )
    ).toBe(source);
  }
});

// Park–Miller with a fixed seed: every product stays below 2^53, so the sequence is exact.
const generator = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};

const fragments = [
  "",
  "",
  " ",
  "Ready for Friday.",
  "Thanks,",
  "Kit Moss",
  "Dock 4, Harbor Lane 2, 12345 Bayville",
  "Phone +49 30 1234 5678",
  "kit.moss@dock.example",
  "-- ",
  "> Is Friday fine?",
  "> > Earlier: yes",
  ">> Earlier still",
  ">",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "> On Mon, 3 Mar 2025 at 17:01, Kit Moss <kit.moss@dock.example> wrote:",
  "From: Pip Ward <pip@harbor.example>",
  "Sent: Tuesday, 4 March 2025 09:12",
  "Subject: RE: Chart",
  "-----Original Message-----",
  ":::",
  "::::",
  ":::::",
  ":::history",
  "::::history",
  ":::mail",
  '::::mail{from="pip@harbor.example"}',
  ':::mail{from="Pip Ward" kind="forward"}',
  ":::signature",
  ':::signature{evidence="layout"}',
  "> :::",
  "> :::signature",
  "   :::::",
  "::",
  '{from="x"}',
  "Sent from my iPhone",
];

const endings = ["\n", "\n", "\r\n", "\r"];

const lineStarts = (body: string, from: number, to: number) => {
  const starts: number[] = [];

  for (const match of body.matchAll(/\r\n|\r|\n/gu)) {
    const at = match.index + match[0].length;

    if (at > from && at < to) {
      starts.push(at);
    }
  }

  return starts;
};

// With and without mail blocks the fences come off exactly, and without mails both are the same.
const roundTrips = (body: string, sections: readonly MailSection[]) => {
  const nested = annotateMailBody(body, sections);
  const off = annotateMailBody(body, sections, { nested: false });

  expect(stripMailAnnotations(nested), JSON.stringify(body)).toBe(body);
  expect(stripMailAnnotations(off), JSON.stringify(body)).toBe(body);
  expect(off).toBe(annotateMailBody(body, flat(sections)));

  if (!sections.some((section) => section.quoted)) {
    expect(nested).toBe(off);
  }
};

// Thousands of bodies: slow under coverage or on a busy runner, so the time limit is its own.
test("random bodies and random trees round trip exactly", () => {
  const draw = generator(20_261_211);

  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(draw() * values.length)];

  const cuts = (body: string, from: number, to: number, share: number) => [
    ...lineStarts(body, from, to).filter(() => draw() < share),
    to,
  ];

  // Mails that cover a range, each with or without a header and with sections of its own.
  const mailsIn = (
    body: string,
    [from, to]: readonly [number, number],
    depth: number,
    kind: QuotedMail["kind"]
  ): QuotedMail[] => {
    let at = from;

    return cuts(body, from, to, 0.2).map((mailEnd) => {
      const inside = lineStarts(body, at, mailEnd);
      const headerEnd = draw() < 0.6 ? (inside[0] ?? mailEnd) : at;

      const quoted: QuotedMail = {
        // A mail that is nothing but its header holds no section.
        children:
          headerEnd < mailEnd
            ? // oxlint-disable-next-line no-use-before-define -- mails and sections nest in turn
              sectionsIn(body, headerEnd, mailEnd, depth + 1)
            : [],
        depth,
        end: mailEnd,
        kind,
        quoteDepth: 0,
        start: at,
        type: "mail",
        value: body.slice(at, mailEnd),
      };

      if (headerEnd > at) {
        quoted.header = {
          end: headerEnd,
          format: "header",
          from: pick([
            undefined,
            { mailbox: "pip@harbor.example" },
            { name: 'Pip "P" Ward' },
          ]),
          start: at,
        };
      }

      at = mailEnd;

      return quoted;
    });
  };

  // Sections that cover a range, with history split into mails down to four levels and
  // forwarded mails in the messages of the body.
  const sectionsIn = (
    body: string,
    from: number,
    to: number,
    depth: number
  ): MailSection[] => {
    let start = from;

    return cuts(body, from, to, 0.3).map((end) => {
      const type = pick(["message", "quote", "quote", "signature"] as const);

      const section: MailSection = {
        end,
        start,
        type,
        value: body.slice(start, end),
      };

      if (type === "signature" && draw() < 0.5) {
        section.signatureEvidence = pick(["sender", "layout"] as const);
      }

      if (type === "quote" && depth < 4 && draw() < 0.7) {
        section.quoted = mailsIn(body, [start, end], depth, "history");
      }

      // A message of the body forwards mails below a note, or from its first line on.
      if (type === "message" && depth === 1 && draw() < 0.4) {
        const first = pick([start, ...lineStarts(body, start, end)]);

        section.quoted = mailsIn(body, [first, end], depth, "forward");
      }

      start = end;

      return section;
    });
  };

  const bodies = new Set<string>();
  let nestedBlocks = 0;

  while (bodies.size < 2500) {
    const mixed = draw() < 0.2;
    const ending = pick(endings);
    const count = Math.floor(draw() * 18);
    let body = "";

    for (let i = 0; i < count; i += 1) {
      body += pick(fragments) + (mixed ? pick(endings) : ending);
    }

    if (draw() < 0.4) {
      body += pick(fragments);
    }

    if (bodies.has(body)) {
      continue;
    }

    bodies.add(body);

    const parsed = parseEmailBody(body).children;

    roundTrips(body, parsed);
    nestedBlocks += quotedMails(parsed).length;

    if (body) {
      roundTrips(body, sectionsIn(body, 0, body.length, 1));
    }
  }

  expect(nestedBlocks).toBeGreaterThan(500);
}, 20_000);

test("the bodies of the other tests round trip with their quoted mails", () => {
  for (const body of testBodies()) {
    for (const options of [{}, { from: "ada.lind@quarry.example" }]) {
      const { children } = parseEmailBody(body, options);
      const annotated = annotateMailBody(body, children);

      expect(stripMailAnnotations(annotated), JSON.stringify(body)).toBe(body);
      expect(
        stripMailAnnotations(
          annotateMailBody(body, children, { nested: false })
        )
      ).toBe(body);

      // Every quoted mail is one block.
      expect(
        annotated.match(/^:{3,}mail(?:\{|$)/gmu)?.length ?? 0
      ).toBeGreaterThanOrEqual(quotedMails(children).length);
    }
  }
});
