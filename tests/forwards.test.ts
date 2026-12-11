import { describe, expect, test } from "vitest";

import {
  annotateMailBody,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type {
  MailSection,
  MailStructure,
  ParseOptions,
  QuotedMail,
} from "../src/index.ts";
import { textChecksum } from "../src/structure.ts";
import { flat, quotedMails, treeProblems } from "./tree.ts";

// All names, companies and addresses below are invented.
const pip = "pip.ward@harbor.example";

const card =
  "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

const note = "Bo, see below.\n\n";

// A forward as a webmail client writes it into plain text.
const banner = (above: string, mail: string) =>
  `${above}---------- Forwarded message ---------\nFrom: Ada Lind <ada.lind@quarry.example>\nDate: Mon, 3 Mar 2025 at 09:12\nSubject: Pump\nTo: Pip Ward <pip.ward@harbor.example>\n\n\n${mail}`;

// A forward as a desktop client writes it: a header block with a forward subject.
const block = (above: string, mail: string) =>
  `${above}**Von:** Ada Lind <ada.lind@quarry.example>\n**Gesendet:** Montag, 3. März 2025 09:12\n**An:** Pip Ward <pip.ward@harbor.example>\n**Betreff:** WG: Pump\n\n${mail}`;

const ready = `The pump is ready.\n\n${card}`;

// The mail that the forwarded mail answers, below its own header.
const older =
  "\n**Von:** Pip Ward <pip.ward@harbor.example>\n**Gesendet:** Sonntag, 2. März 2025 17:01\n**An:** Ada Lind <ada.lind@quarry.example>\n**Betreff:** Pump\n\nIs the pump ready?\n\nPip Ward\nHarbor Valves Ltd\n+49 40 555 0199\npip.ward@harbor.example\n";

// Client markup that marks the text from a row on as a forwarded message.
const forwardedFrom = (text: string, row: string): MailStructure => {
  const lines = text.split("\n");

  return {
    checksum: textChecksum(text),
    ranges: [
      {
        end: lines.length,
        kind: "forward",
        source: "outlook-header",
        start: lines.findIndex((line) => line.startsWith(row)),
      },
    ],
    version: 1,
  };
};

const outline = (sections: readonly MailSection[]): unknown[] =>
  sections.map(({ quoted, signatureEvidence, type }) => [
    type,
    ...(signatureEvidence ? [signatureEvidence] : []),
    ...(quoted
      ? [
          quoted.map((mail) => [
            mail.kind,
            mail.header?.from?.mailbox,
            outline(mail.children),
          ]),
        ]
      : []),
  ]);

const parse = (body: string, options?: ParseOptions) =>
  parseEmailBody(body, { from: pip, ...options });

const ada = "ada.lind@quarry.example";

// The flat sections are those of 0.7.0, and the tree below them has no gaps.
const additive = (body: string, options?: ParseOptions) => {
  const { children } = parse(body, options);

  expect(treeProblems(body, children)).toEqual([]);

  expect(flat(children)).toEqual(
    parse(body, { ...options, history: { nested: false } }).children
  );

  return children;
};

describe("a forwarded mail in a message", () => {
  test.each([
    ["a banner", banner],
    ["a header block", block],
  ])("stands below the author's note, under %s", (_name, forward) => {
    const body = forward(note, ready);
    const children = additive(body);

    expect(outline(children)).toEqual([
      ["message", [["forward", ada, [["message"], ["signature", "sender"]]]]],
    ]);

    const [mail] = quotedMails(children);

    // The note is the text of the section above the mail.
    expect(body.slice(0, mail.start)).toBe(note);
    expect(mail.end).toBe(body.length);
    expect(mail.depth).toBe(1);
    expect(body.slice(mail.header?.end, mail.end)).toContain(ready);
  });

  test("starts the section without a note", () => {
    const body = banner("", ready);
    const [mail] = quotedMails(additive(body));

    expect(mail).toMatchObject({ kind: "forward", start: 0 });

    expect(mail.header).toMatchObject({
      date: "Mon, 3 Mar 2025 at 09:12",
      format: "header",
      from: { mailbox: ada, name: "Ada Lind" },
      subject: "Pump",
    });
  });

  test("holds the chain that was forwarded with it", () => {
    const body = block(note, `${ready}${older}`);
    const structure = forwardedFrom(body, "**Von:** Ada");

    // The client marked the forward, so its history stays authored text.
    expect(parse(body, { structure }).children.map(({ type }) => type)).toEqual(
      ["message"]
    );

    expect(outline(additive(body, { structure }))).toEqual([
      [
        "message",
        [
          [
            "forward",
            ada,
            [
              ["message"],
              ["signature", "sender"],
              [
                "quote",
                [["history", pip, [["message"], ["signature", "layout"]]]],
              ],
            ],
          ],
        ],
      ],
    ]);

    // Below the level that is split, the history of the forward stays one section.
    expect(
      outline(additive(body, { history: { maxDepth: 1 }, structure }))
    ).toEqual([
      [
        "message",
        [["forward", ada, [["message"], ["signature", "sender"], ["quote"]]]],
      ],
    ]);
  });

  test("is found where the client marks it, whatever its header looks like", () => {
    const body = `${note}Weitergeleitet von Ada:\n\n${ready}`;
    const structure = forwardedFrom(body, "Weitergeleitet");

    // Nothing in the text tells that a mail starts here.
    expect(outline(additive(body))).toEqual([["message"]]);

    const [mail] = quotedMails(additive(body, { structure }));

    expect(mail).toMatchObject({ kind: "forward", start: note.length });
    expect(mail.header).toBe(undefined);
  });

  test("is no mail without `history.nested`", () => {
    const body = banner(note, ready);

    expect(
      parse(body, { history: { nested: false } }).children.some(
        (section) => section.quoted
      )
    ).toBe(false);
  });
});

describe("rows that only look like a forward", () => {
  test.each([
    [
      "a form",
      "Please fill in:\n\nFrom: Hamburg\nTo: Bremen\nDate: Friday\nSubject to change.\n\nThanks\n",
    ],
    ["a sentence", "I forwarded the message to Ada: she knows the pump.\n"],
    [
      "a list of fields",
      "The export has these columns:\n\nFrom:\nTo:\nSubject:\nDate:\n",
    ],
  ])("%s stays the author's text", (_name, body) => {
    expect(outline(additive(body))).toEqual([["message"]]);
  });

  test("a header in a quoted mail is history, not a forward", () => {
    const body = `Thanks.\n\nOn Tue, 4 Mar 2025 at 10:40, Ada Lind <ada.lind@quarry.example> wrote:\n> See what Pip wrote:\n>\n> ---------- Forwarded message ---------\n> From: Pip Ward <pip.ward@harbor.example>\n> Date: Mon, 3 Mar 2025 at 09:12\n> Subject: Pump\n>\n> Is the pump ready?\n`;

    expect(
      quotedMails(additive(body)).map(({ depth, kind }) => [kind, depth])
    ).toEqual([
      ["history", 1],
      ["history", 2],
    ]);
  });
});

describe("annotations of a forwarded mail", () => {
  const body = block(note, `${ready}${older}`);

  const { children } = parse(body, {
    structure: forwardedFrom(body, "**Von:** Ada"),
  });

  test("write it as a mail block of the body, below the note", () => {
    const annotated = annotateMailBody(body, children);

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
    expect(stripMailAnnotations(annotated)).toBe(body);
  });

  test("keep it whole where hidden sections are left out", () => {
    const annotated = annotateMailBody(body, children, { omitHidden: true });

    // A forward is content of the message: nothing of it is history of the conversation.
    expect(stripMailAnnotations(annotated)).toBe(body);
  });

  test("write the message as bare text without nesting", () => {
    expect(annotateMailBody(body, children, { nested: false })).toBe(body);
    expect(annotateMailBody(body, flat(children))).toBe(body);
  });

  test("leave a mail block of the body alone unless it is a forward", () => {
    for (const text of [
      ":::mail\nfoo\n:::\n",
      ':::mail{from="pip.ward@harbor.example"}\nfoo\n:::\n',
    ]) {
      expect(stripMailAnnotations(text)).toBe(text);
    }

    expect(
      stripMailAnnotations(
        'Note\n::::mail{from="Ada Lind" kind="forward"}\nfoo\n:::signature\nAda\n:::\n::::\n'
      )
    ).toBe("Note\nfoo\nAda\n");

    expect(stripMailAnnotations(':::mail{kind="forward"}\nfoo\n:::\n')).toBe(
      "foo\n"
    );
  });

  test("refuse mails that do not fit their section", () => {
    const [section] = children;
    const [mail] = section.quoted ?? [];

    const withMails = (mails: QuotedMail[]): MailSection[] => [
      { ...section, quoted: mails },
    ];

    // A forward runs to the end of its message.
    expect(() =>
      annotateMailBody(
        body,
        withMails([
          {
            ...mail,
            children: mail.children.slice(0, 1),
            end: mail.children[0].end,
            value: body.slice(mail.start, mail.children[0].end),
          },
        ])
      )
    ).toThrow(/must cover a history section, or a message section/u);

    expect(() =>
      annotateMailBody(body, withMails([{ ...mail, kind: "history" }]))
    ).toThrow(/is of kind history in a message section/u);
  });
});
