import { describe, expect, test } from "vitest";

import {
  parseEmailBody,
  readMailDirectives,
  writeMailDirectives,
} from "../src/index.ts";
import type { MailSection, QuotedMail } from "../src/index.ts";

const span = (
  source: string,
  start: number,
  end: number,
  type: MailSection["type"],
  rest: Partial<MailSection> = {}
) =>
  ({
    end,
    start,
    type,
    value: source.slice(start, end),
    ...rest,
  }) satisfies MailSection;

const quoted = (
  source: string,
  start: number,
  end: number,
  children: MailSection[],
  rest: Partial<QuotedMail> = {}
) =>
  ({
    children,
    depth: 1,
    end,
    kind: "history",
    quoteDepth: 0,
    start,
    type: "mail",
    value: source.slice(start, end),
    ...rest,
  }) satisfies QuotedMail;

const directiveLines = (...rows: string[]) =>
  [":::mail-body{version=1}", ...rows].join("\n");

const minimalSource = "hello";

const minimalDirectives = directiveLines(":::message{end=5}");

const restorableSections: (
  sections: readonly MailSection[]
) => MailSection[] = (sections) =>
  sections.map((section) => {
    const restored: MailSection = {
      type: section.type,
      start: section.start,
      end: section.end,
      value: section.value,
    };

    if (section.signatureEvidence) {
      restored.signatureEvidence = section.signatureEvidence;
    }

    if (section.quoted) {
      restored.quoted = section.quoted.map((mail) => codecMail(mail));
    }

    return restored;
  });

const codecMail: (mail: QuotedMail) => QuotedMail = (mail) => {
  const restored: QuotedMail = {
    type: "mail",
    kind: mail.kind,
    depth: mail.depth,
    start: mail.start,
    end: mail.end,
    value: mail.value,
    quoteDepth: mail.quoteDepth,
    children: restorableSections(mail.children),
  };

  if (mail.header) {
    restored.header = {
      format: mail.header.format,
      start: mail.header.start,
      end: mail.header.end,
    };
  }

  if (mail.continues) {
    restored.continues = true;
  }

  return restored;
};

const replySource =
  "Thanks.\n\nOn Tue, 4 Mar 2025 at 09:12, Ada Example <ada@example.test> wrote:\n> Old body.\n> -- \n> Ada Example\n";

const replySections: () => MailSection[] = () => [
  span(replySource, 0, 9, "message"),
  span(replySource, 9, 108, "quote", {
    quoted: [
      quoted(
        replySource,
        9,
        108,
        [
          span(replySource, 76, 88, "message"),
          span(replySource, 88, 108, "signature", {
            signatureEvidence: "sender",
          }),
        ],
        {
          depth: 1,
          header: {
            format: "banner",
            start: 9,
            end: 76,
          },
          quoteDepth: 1,
          continues: true,
        }
      ),
    ],
  }),
];

const forwardSource =
  "FYI\n\n---------- Forwarded message ---------\nFrom: Ada Example <ada@example.test>\nDate: Tue, 1 Jan 2030 at 00:00\nSubject: Hello\nTo: Kit Example <kit@example.test>\n\nForwarded body.\n-- \nAda\n";

const forwardSections: () => MailSection[] = () => [
  span(forwardSource, 0, 179, "message", {
    quoted: [
      quoted(
        forwardSource,
        5,
        179,
        [span(forwardSource, 162, 179, "message")],
        {
          depth: 1,
          kind: "forward",
          header: {
            format: "header",
            start: 5,
            end: 162,
          },
          quoteDepth: 0,
        }
      ),
    ],
  }),
  span(forwardSource, 179, 187, "signature"),
];

const forwardWithHistoryKind = () => {
  const sections = forwardSections();
  const mail = sections[0].quoted?.[0];

  if (!mail) {
    throw new Error("The synthetic forward has a quoted mail");
  }

  mail.kind = "history";

  return sections;
};

const forwardWithHeaderPastEnd = () => {
  const sections = forwardSections();
  const mail = sections[0].quoted?.[0];

  if (!mail?.header) {
    throw new Error("The synthetic forward has a header");
  }

  mail.header.end = 999;

  return sections;
};

const nestedDirectives = (levels: number) => {
  const rows = [":::mail-body{version=1}"];

  for (let level = 0; level < levels; level += 1) {
    rows.push(":::history{end=4}", ":::mail{start=0 end=4 quoteDepth=0}");
  }

  rows.push(":::message{end=4}");

  for (let level = 0; level < levels; level += 1) {
    rows.push(":::");
  }

  return rows.join("\n");
};

describe("mail directives", () => {
  test("writes flat sections with signature evidence", () => {
    const source = "Hello.\n\n> Older\n-- \nKit\n";

    const sections = [
      span(source, 0, 8, "message"),
      span(source, 8, 16, "quote"),
      span(source, 16, 24, "signature", { signatureEvidence: "layout" }),
    ];

    expect(writeMailDirectives(source, sections)).toBe(
      directiveLines(
        ":::message{end=8}",
        ":::history{end=16}",
        ":::signature{end=24 evidence=layout}"
      )
    );
    expect(
      readMailDirectives(source, writeMailDirectives(source, sections))
    ).toEqual(sections);
  });

  test.each(["sender", "layout", "recurring", "position"] as const)(
    "keeps %s signature evidence",
    (evidence) => {
      const source = "-- \nKit\n";

      const sections = [
        {
          ...span(source, 0, source.length, "signature"),
          signatureEvidence: evidence,
        },
      ];

      const directives = writeMailDirectives(source, sections);

      expect(directives).toBe(
        directiveLines(`:::signature{end=8 evidence=${evidence}}`)
      );
      expect(readMailDirectives(source, directives)).toEqual(sections);
    }
  );

  test("writes a header, continuation, quote depth and nested sections", () => {
    const sections = replySections();

    const directives = writeMailDirectives(replySource, sections);

    expect(directives).toBe(
      directiveLines(
        ":::message{end=9}",
        ":::history{end=108}",
        ":::mail{start=9 end=108 quoteDepth=1 header=banner:9:76 continues=true}",
        ":::message{end=88}",
        ":::signature{end=108 evidence=sender}",
        ":::"
      )
    );
    expect(readMailDirectives(replySource, directives)).toEqual(sections);
  });

  test("writes a forwarded mail in a message section", () => {
    const sections = forwardSections();

    const directives = writeMailDirectives(forwardSource, sections);

    expect(directives).toBe(
      directiveLines(
        ":::message{end=179}",
        ":::mail{start=5 end=179 quoteDepth=0 header=header:5:162}",
        ":::message{end=179}",
        ":::",
        ":::signature{end=187}"
      )
    );
    expect(readMailDirectives(forwardSource, directives)).toEqual(sections);
  });

  test.each(["attribution", "banner", "header"] as const)(
    "keeps the %s header format",
    (format) => {
      const sections = replySections();
      const mail = sections[1].quoted?.[0];

      if (!mail?.header) {
        throw new Error("The synthetic reply has a header");
      }

      mail.header.format = format;

      const directives = writeMailDirectives(replySource, sections);

      expect(directives).toContain(
        `:::mail{start=9 end=108 quoteDepth=1 header=${format}:9:76 continues=true}`
      );
      expect(
        readMailDirectives(replySource, directives)?.at(1)?.quoted?.[0]?.header
      ).toEqual({
        format,
        start: 9,
        end: 76,
      });
    }
  );

  test("writes no mail text, sender, subject or referenced message id", () => {
    const sections = replySections();
    const mail = sections[1].quoted?.[0];

    if (!mail?.header) {
      throw new Error("The synthetic reply has a mail with a header");
    }

    mail.messageId = "message-1@example.test";
    mail.header.from = {
      name: "Ada Example",
      mailbox: "ada@example.test",
    };
    mail.header.subject = "Private subject";
    mail.header.date = "Tue, 4 Mar 2025 at 09:12";

    const directives = writeMailDirectives(replySource, sections);

    expect(directives).not.toContain("Ada Example");
    expect(directives).not.toContain("ada@example.test");
    expect(directives).not.toContain("Private subject");
    expect(directives).not.toContain("message-1@example.test");
    expect(directives).not.toContain("Old body");
  });

  test("reads offsets against the given source without re-detecting", () => {
    const sections = readMailDirectives("world", minimalDirectives);

    expect(sections).toEqual([span("world", 0, 5, "message")]);
  });

  test("round trips a parsed reply and forward without volatile fields", () => {
    for (const source of [replySource, forwardSource]) {
      const sections = parseEmailBody(source).children;
      const directives = writeMailDirectives(source, sections);
      const restored = readMailDirectives(source, directives);

      expect(directives.split("\n")[0]).toBe(":::mail-body{version=1}");
      expect(restored).toEqual(restorableSections(sections));
      expect(restored && writeMailDirectives(source, restored)).toBe(
        directives
      );
    }
  });

  test("round trips parsed flat sections", () => {
    const sections = parseEmailBody(replySource, {
      history: { nested: false },
    }).children;

    const directives = writeMailDirectives(replySource, sections);

    expect(directives).not.toContain(":::mail{");
    expect(readMailDirectives(replySource, directives)).toEqual(sections);
  });

  test("round trips an empty source", () => {
    const directives = directiveLines();

    expect(writeMailDirectives("", [])).toBe(directives);
    expect(readMailDirectives("", directives)).toEqual([]);
  });

  test("writes and reads quotes nested to the maximum depth", () => {
    const source = "> a\n";
    const directives = nestedDirectives(32);
    const sections = readMailDirectives(source, directives);

    expect(sections).toHaveLength(1);
    expect(
      readMailDirectives(source, writeMailDirectives(source, sections ?? []))
    ).toEqual(sections);
    expect(readMailDirectives(source, nestedDirectives(33))).toBeUndefined();
  });
});

describe("invalid mail directives", () => {
  test.each<readonly [string, string, string]>([
    [
      "an unknown version",
      ":::mail-body{version=2}\n:::message{end=5}",
      minimalSource,
    ],
    [
      "a version with trailing space",
      ":::mail-body{version=1} \n:::message{end=5}",
      minimalSource,
    ],
    ["empty input", "", minimalSource],
    ["a trailing newline", `${minimalDirectives}\n`, minimalSource],
    ["an extra blank line", `${minimalDirectives}\n\n`, minimalSource],
    ["an extra closing line", `${minimalDirectives}\n:::`, minimalSource],
    ["no sections for a nonempty source", directiveLines(), minimalSource],
    ["an empty source with a stray close", directiveLines(":::"), ""],
    [
      "a malformed section line",
      directiveLines(":::message{end=5"),
      minimalSource,
    ],
    [
      "an unknown section tag",
      directiveLines(":::footer{end=5}"),
      minimalSource,
    ],
    [
      "a nonnumeric section end",
      directiveLines(":::message{end=five}"),
      minimalSource,
    ],
    [
      "a section end before its start",
      directiveLines(
        ":::message{end=5}",
        ":::message{end=4}",
        ":::message{end=11}"
      ),
      "hello world",
    ],
    [
      "a section end past the source",
      directiveLines(":::message{end=6}"),
      minimalSource,
    ],
    [
      "sections before the source end",
      directiveLines(":::message{end=4}"),
      minimalSource,
    ],
    [
      "evidence on a message section",
      directiveLines(":::message{end=5 evidence=layout}"),
      minimalSource,
    ],
    [
      "invalid signature evidence",
      directiveLines(":::signature{end=5 evidence=certainty}"),
      minimalSource,
    ],
    [
      "a history section ending mid-line",
      directiveLines(":::history{end=2}", ":::message{end=6}"),
      "abcdef",
    ],
    [
      "a signature section starting mid-line",
      directiveLines(":::message{end=1}", ":::signature{end=6}"),
      "ab\ncd\n",
    ],
    [
      "a malformed mail directive",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=4 quoteDepth=0",
        ":::"
      ),
      "> a\n",
    ],
    [
      "a mail directive inside a signature section",
      directiveLines(
        ":::signature{end=4}",
        ":::mail{start=0 end=4 quoteDepth=0}",
        ":::"
      ),
      "sig\n",
    ],
    [
      "a history mail starting after its section",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=1 end=4 quoteDepth=0}",
        ":::message{end=4}",
        ":::"
      ),
      "> a\n",
    ],
    [
      "a mail ending before it starts",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=3 end=2 quoteDepth=0}",
        ":::"
      ),
      "> a\n",
    ],
    [
      "a mail ending past its section",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=5 quoteDepth=0}",
        ":::"
      ),
      "> a\n",
    ],
    [
      "a quote depth beyond the source length",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=4 quoteDepth=5}",
        ":::message{end=4}",
        ":::"
      ),
      "> a\n",
    ],
    [
      "an unknown header format",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=4 quoteDepth=0 header=subject:0:2}",
        ":::message{end=4}",
        ":::"
      ),
      "> a\n",
    ],
    [
      "a header starting before its mail",
      directiveLines(
        ":::message{end=6}",
        ":::mail{start=2 end=6 quoteDepth=0 header=header:1:2}",
        ":::message{end=6}",
        ":::"
      ),
      "hello\n",
    ],
    [
      "a header ending before it starts",
      directiveLines(
        ":::message{end=6}",
        ":::mail{start=0 end=6 quoteDepth=0 header=header:2:1}",
        ":::message{end=6}",
        ":::"
      ),
      "hello\n",
    ],
    [
      "a header ending past its mail",
      directiveLines(
        ":::message{end=6}",
        ":::mail{start=0 end=6 quoteDepth=0 header=header:0:7}",
        ":::message{end=6}",
        ":::"
      ),
      "hello\n",
    ],
    [
      "an invalid continues flag",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=4 quoteDepth=0 continues=false}",
        ":::message{end=4}",
        ":::"
      ),
      "> a\n",
    ],
    [
      "a mail without its closing line",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=4 quoteDepth=0}",
        ":::message{end=4}"
      ),
      "> a\n",
    ],
    [
      "a mail with a wrong closing line",
      directiveLines(
        ":::history{end=4}",
        ":::mail{start=0 end=4 quoteDepth=0}",
        ":::message{end=4}",
        ":::extra"
      ),
      "> a\n",
    ],
    [
      "a mail starting mid-line",
      directiveLines(
        ":::message{end=6}",
        ":::mail{start=1 end=6 quoteDepth=0}",
        ":::message{end=6}",
        ":::"
      ),
      "ab\ncd\n",
    ],
    [
      "a header body ending mid-line",
      directiveLines(
        ":::message{end=8}",
        ":::mail{start=0 end=8 quoteDepth=0 header=attribution:0:2}",
        ":::message{end=8}",
        ":::"
      ),
      "abc\ndef\n",
    ],
    ["more than 32 nested mails", nestedDirectives(33), "> a\n"],
  ])("returns undefined for %s", (_name, directives, source) => {
    expect(readMailDirectives(source, directives)).toBeUndefined();
  });
});

describe("invalid sections passed to writeMailDirectives", () => {
  test.each<readonly [string, string, MailSection[], RegExp]>([
    [
      "a gap before the source end",
      "hello\n",
      [span("hello\n", 0, 3, "message")],
      /end at 3, before the end of the source at 6/u,
    ],
    [
      "a gap between sections",
      "hello\n",
      [span("hello\n", 0, 2, "message"), span("hello\n", 3, 6, "message")],
      /starts at 3 where 2 was expected/u,
    ],
    [
      "a section end past the source",
      "hello\n",
      [{ end: 99, start: 0, type: "message", value: "hello\n" }],
      /ends at 99, outside 0 to 6/u,
    ],
    [
      "a section end before its start",
      "hello\n",
      [{ end: -1, start: 0, type: "message", value: "" }],
      /ends at -1, outside 0 to 6/u,
    ],
    [
      "a value different from its source range",
      "hello\n",
      [{ end: 6, start: 0, type: "message", value: "other!" }],
      /value of the mail section from 0 to 6 differs/u,
    ],
    [
      "a quote starting mid-line",
      "ab\ncd\n",
      [span("ab\ncd\n", 0, 1, "message"), span("ab\ncd\n", 1, 6, "quote")],
      /A quote section must start at a line boundary, not at 1/u,
    ],
    [
      "a quote ending mid-line",
      "abcdefgh",
      [span("abcdefgh", 0, 2, "quote"), span("abcdefgh", 2, 8, "message")],
      /A quote section must end at a line boundary or the end of the source, not at 2/u,
    ],
    [
      "a forwarded mail marked as history",
      forwardSource,
      forwardWithHistoryKind(),
      /is of kind history in a message section/u,
    ],
    [
      "a forwarded mail whose header is outside its range",
      forwardSource,
      forwardWithHeaderPastEnd(),
      /does not continue its section/u,
    ],
  ])("throws a RangeError for %s", (_name, source, sections, message) => {
    expect(() => writeMailDirectives(source, sections)).toThrow(RangeError);
    expect(() => writeMailDirectives(source, sections)).toThrow(message);
  });
});
