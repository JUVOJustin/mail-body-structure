import { expect, test } from "vitest";

import {
  annotateMailBody,
  keepsAuthoredText,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type {
  MailSection,
  ParseOptions,
  SignatureEvidence,
} from "../src/index.ts";

// Sections from line-aligned cut points; the last one ends the body.
const sectionsAt = (
  source: string,
  parts: readonly [MailSection["type"], number, SignatureEvidence?][]
) => {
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

const roundTrips = (source: string, sections: readonly MailSection[]) => {
  expect(stripMailAnnotations(annotateMailBody(source, sections))).toBe(source);
  expect(
    stripMailAnnotations(annotateMailBody(source, sections, { nested: false }))
  ).toBe(source);
  expect(
    stripMailAnnotations(
      annotateMailBody(source, sections, { omitHidden: true })
    )
  ).toBe(authored(sections));
};

test("marks history and signatures and leaves message text bare", () => {
  const source = "Approved.\n-- \nHarbor desk";
  const { children } = parseEmailBody(source);
  const annotated = annotateMailBody(source, children);

  expect(annotated).toBe("Approved.\n:::signature\n-- \nHarbor desk\n:::");
  expect(stripMailAnnotations(annotated)).toBe(source);

  const reply =
    "Thanks, see you there.\n\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n";

  const sections = parseEmailBody(reply).children;

  expect(sections.map((section) => section.type)).toEqual(["message", "quote"]);
  expect(annotateMailBody(reply, sections, { nested: false })).toBe(
    "Thanks, see you there.\n\n:::history\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n:::\n"
  );
  // The mail that the history quotes is a block of its own inside it.
  expect(annotateMailBody(reply, sections)).toBe(
    'Thanks, see you there.\n\n::::history\n:::mail{from="pip@harbor.example"}\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n:::\n::::\n'
  );
  roundTrips(reply, sections);
});

test("writes the evidence of a signature as an attribute", () => {
  const source = "Ready.\nKit Moss\n";

  for (const evidence of [
    "sender",
    "layout",
    "recurring",
    "position",
  ] as const) {
    const sections = sectionsAt(source, [
      ["message", 7],
      ["signature", 16, evidence],
    ]);

    expect(annotateMailBody(source, sections)).toBe(
      `Ready.\n:::signature{evidence="${evidence}"}\nKit Moss\n:::\n`
    );
    roundTrips(source, sections);
  }
});

test("a fence is one colon longer than any colon run that starts a line", () => {
  const source =
    "See the notes:\n:::\n::::note\n   :::: indented\n    :::::: code\n:::history\n-- \n::::\nDock 4\n";

  const sections = sectionsAt(source, [
    ["message", 15],
    ["quote", source.indexOf("-- ")],
    ["signature", source.length],
  ]);

  const annotated = annotateMailBody(source, sections);

  expect(annotated).toBe(
    "See the notes:\n:::::history\n:::\n::::note\n   :::: indented\n    :::::: code\n:::history\n:::::\n:::::signature\n-- \n::::\nDock 4\n:::::\n"
  );
  roundTrips(source, sections);
});

test("content stays byte for byte, with markup, braces and line endings", () => {
  const source =
    "\r\n\r\nPlease check <b>{draft}</b> --> ok\r\n\r\n-- \r\n{Kit} <kit@dock.example>\r\n:::\r\n\r\n";

  const { children } = parseEmailBody(source);

  expect(children.map((section) => section.type)).toEqual([
    "message",
    "signature",
  ]);

  const annotated = annotateMailBody(source, children);

  expect(annotated).toBe(
    "\r\n\r\nPlease check <b>{draft}</b> --> ok\r\n\r\n::::signature\n-- \r\n{Kit} <kit@dock.example>\r\n:::\r\n\r\n::::\n"
  );
  roundTrips(source, children);

  const lone = "Ready.\r-- \rKit\r";
  const sections = parseEmailBody(lone).children;

  expect(annotateMailBody(lone, sections)).toBe(
    "Ready.\r:::signature\n-- \rKit\r:::\n"
  );
  roundTrips(lone, sections);
});

test("empty sections keep their fences", () => {
  const source = "Hi\n> old\n";

  const sections = sectionsAt(source, [
    ["signature", 0],
    ["message", 3],
    ["quote", 3],
    ["quote", 9],
    ["signature", 9, "layout"],
  ]);

  expect(annotateMailBody(source, sections)).toBe(
    ':::signature\n:::\nHi\n:::history\n:::\n:::history\n> old\n:::\n:::signature{evidence="layout"}\n:::\n'
  );
  roundTrips(source, sections);
  roundTrips("", sectionsAt("", [["quote", 0]]));
  roundTrips("", sectionsAt("", [["message", 0]]));
  roundTrips("", []);
});

test("a body of message text alone stays as it is unless a line could read as a fence", () => {
  for (const source of ["", "\n\n", "Ready.", "Ready.\n\n", "a: b\n::x\n"]) {
    const sections = parseEmailBody(source).children;

    expect(annotateMailBody(source, sections)).toBe(source);
    roundTrips(source, sections);
  }

  for (const source of [
    ":::history\nnot history\n:::\n",
    "Notes\n:::::",
    "  :::",
  ]) {
    const sections = sectionsAt(source, [["message", source.length]]);
    const annotated = annotateMailBody(source, sections);

    expect(annotated.startsWith(":".repeat(4))).toBe(true);
    expect(annotated).toContain("message\n");
    roundTrips(source, sections);
  }

  expect(
    annotateMailBody(":::history\nfoo\n:::\n", [
      { end: 19, start: 0, type: "message", value: ":::history\nfoo\n:::\n" },
    ])
  ).toBe("::::message\n:::history\nfoo\n:::\n::::\n");
});

test("omitHidden leaves out what authored text hides", () => {
  const source = "Hi\nKit\nDock\nLegal\n> old\n";

  const sections = sectionsAt(source, [
    ["message", 3],
    ["signature", 7, "recurring"],
    ["signature", 12, "position"],
    ["signature", 18],
    ["quote", source.length],
  ]);

  expect(annotateMailBody(source, sections, { omitHidden: true })).toBe(
    'Hi\n:::signature{evidence="recurring"}\nKit\n:::\n'
  );
  roundTrips(source, sections);

  // What remains decides the fence, and message text alone stays bare.
  const colons = "Hi\n> ::::\n";

  const quoted = sectionsAt(colons, [
    ["message", 3],
    ["quote", colons.length],
  ]);

  expect(annotateMailBody(colons, quoted, { omitHidden: true })).toBe("Hi\n");
});

test("rejects sections that do not cover the source or split a line, naming the cause", () => {
  const source = "Ready.\nKit\n";

  expect(() =>
    annotateMailBody(source, sectionsAt(source, [["message", 7]]))
  ).toThrow(/end at 7, before the end of the source at 11/u);
  expect(() =>
    annotateMailBody(source, [
      { end: 7, start: 0, type: "message", value: "Ready.\n" },
      { end: 11, start: 8, type: "signature", value: "it\n" },
    ])
  ).toThrow(/starts at 8 where 7 was expected/u);
  expect(() =>
    annotateMailBody(source, [
      { end: 11, start: 0, type: "message", value: "Other text\n" },
    ])
  ).toThrow(/value .* differs/u);
  expect(() =>
    annotateMailBody(source, [
      { end: 12, start: 0, type: "message", value: source },
    ])
  ).toThrow(/ends at 12/u);
  expect(() =>
    annotateMailBody(
      source,
      sectionsAt(source, [
        ["message", 3],
        ["signature", source.length],
      ])
    )
  ).toThrow(/signature section must start at a line boundary, not at 3/u);
  expect(() =>
    annotateMailBody(
      source,
      sectionsAt(source, [
        ["quote", 3],
        ["message", source.length],
      ])
    )
  ).toThrow(/quote section must end at a line boundary .* not at 3/u);
  expect(() =>
    annotateMailBody(
      "a\r\nb",
      sectionsAt("a\r\nb", [
        ["message", 2],
        ["quote", 4],
      ])
    )
  ).toThrow(/quote section must start at a line boundary, not at 2/u);
  expect(() => annotateMailBody(source, [])).toThrow(RangeError);
});

test("text without valid fences comes back unchanged", () => {
  for (const text of [
    "",
    "Ready.\n",
    ":::",
    "::: history\nfoo\n:::\n",
    ":::history\nfoo\n",
    ":::history\r\nfoo\n:::\n",
    ':::signature{evidence="maybe"}\nfoo\n:::\n',
    ":::history\nfoo\n::: \n",
    ":::history\n:::",
  ]) {
    expect(stripMailAnnotations(text)).toBe(text);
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
  "Can you send the chart?",
  "Thanks,",
  "Best regards,",
  "Kit Moss",
  "Dock 4, Harbor Lane 2, 12345 Bayville",
  "Phone +49 30 1234 5678",
  "kit.moss@dock.example",
  "https://dock.example",
  "-- ",
  "--",
  "> Is Friday fine?",
  "> > Earlier: yes",
  ">",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "From: Pip Ward <pip@harbor.example>",
  "Sent: Tuesday, 4 March 2025 09:12",
  "Subject: RE: Chart",
  ":::",
  "::::",
  ":::history",
  ':::signature{evidence="layout"}',
  "   :::::",
  "    :::::::",
  "::",
  ":",
  "{",
  "}",
  '{evidence="sender"}',
  "<b>bold</b> <br>",
  "-->",
  "<!-- note -->",
  "Sent from my iPhone",
  "\t:::\t",
];

const endings = ["\n", "\n", "\r\n", "\r"];

test("random bodies round trip exactly", () => {
  const draw = generator(20_261_210);

  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(draw() * values.length)];

  const variants: ParseOptions[] = [
    {},
    { from: "kit.moss@dock.example" },
    { layout: false },
  ];

  const evidence: (SignatureEvidence | undefined)[] = [
    undefined,
    "sender",
    "layout",
    "recurring",
    "position",
  ];

  const bodies = new Set<string>();
  let attempts = 0;

  while (bodies.size < 2000) {
    attempts += 1;
    const mixed = draw() < 0.2;
    const ending = pick(endings);
    const count = Math.floor(draw() * 14);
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

    const parsed = parseEmailBody(body, variants[bodies.size % 3]).children;
    roundTrips(body, parsed);

    // Random sections at line starts, including empty ones.
    const starts = [0];

    for (const match of body.matchAll(/\r\n|\r|\n/gu)) {
      starts.push(match.index + match[0].length);
    }

    const cuts = [...starts.filter(() => draw() < 0.35), body.length].toSorted(
      (a, b) => a - b
    );

    const parts: [MailSection["type"], number, SignatureEvidence?][] = cuts.map(
      (end) => {
        const type = pick(["message", "quote", "signature"] as const);

        return type === "signature" ? [type, end, pick(evidence)] : [type, end];
      }
    );

    // Only the last section may end without a line ending.
    const sections = sectionsAt(body, parts);
    roundTrips(body, sections);

    const annotated = annotateMailBody(body, sections);
    const fenced = sections.filter((section) => section.type !== "message");

    const longest = Math.max(
      0,
      ...annotated.split(/\r\n|\r|\n/u).map((line) => {
        const indent = /^ {0,3}/u.exec(line)?.[0].length ?? 0;

        return /^:*/u.exec(line.slice(indent))?.[0].length ?? 0;
      })
    );

    const fences = annotated
      .split(/\r\n|\r|\n/u)
      .filter((line) => line.startsWith(":".repeat(longest)));

    if (fenced.length) {
      expect(fences).toHaveLength(fenced.length * 2);
    }
  }

  expect(bodies.size).toBe(2000);
  expect(attempts).toBeGreaterThanOrEqual(2000);
});
