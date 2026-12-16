import { describe, expect, test } from "vitest";

import { parseMailBody } from "../src/body.ts";
import { createMailThreads, parseEmailBody } from "../src/index.ts";
import { splitQuotedMails } from "../src/quoted-mails.ts";
import { registerRow } from "../src/register-row.ts";
import { sectionCode } from "./sections.test-utils.ts";
import { grows, linear, ratioOf } from "./timing.test-utils.ts";

const from = "ada.lind@quarry.example";
const card = "Ada Lind\n+49 211 555 0147\nada.lind@quarry.example";
const width = 20_000;

const scaled = (count: number, scale: number) =>
  Math.max(1, Math.round(count * scale));

const pathological = {
  "URL fragments": (w) => `${"#".repeat(w)}`,
  "a rule of dashes and spaces": (w) => `${"- ".repeat(w / 2)}x`,
  "a rule of escaped dashes": (w) => `${"\\-".repeat(w / 2)}x`,
  "a tax field of digits and spaces": (w) =>
    `Steuernummer: 1${" 1".repeat(w / 2)}x`,
  "closing quotes in the middle": (w) => `${'"'.repeat(w)}x"`,
  "dashes after a postal code": (w) =>
    `12345 A${"-".repeat(scaled(45, w / width))}!`,
  "digits after a company number": (w) =>
    `Company no ${"1".repeat(w / 2)}${" ".repeat(w / 2)}x`,
  "dots before a mailbox sign": (w) => `${".".repeat(w)}-.AA`,
  "hyphenated labels without a dot": (w) => "a-".repeat(w / 2),
  "images without a target": (w) => "![](".repeat(w / 4),
  "legal forms": (w) => `Quarry ${"GmbH & Co. KG ".repeat(w / 14)}x`,
  "link labels with open targets": (w) => "[](<".repeat(w / 4),
  "mailbox characters without a domain": (w) => `${"-".repeat(w)}-.-@-.-`,
  "mailbox signs": (w) => `${"@@@".repeat(w / 3)}.\t.@x..`,
  "names after the management": (w) =>
    `Geschäftsführer: ${"Ab ".repeat(w / 3)}x`,
  "nested list markers": (w) => `${" -".repeat(w / 2)}x`,
  "nested ordered markers": (w) => `${"1. ".repeat(w / 3)}x`,
  "nested quote markers": (w) => `${"> ".repeat(w / 2)}x`,
  "profile links": (w) =>
    `${"[LinkedIn](<https://www.linkedin.example/in/ada>) | ".repeat(w / 50)}x`,
  "repeated Webex hosts": (w) => `b${"@.webex.com/f".repeat(w / 13)}\t`,
  "separators in whitespace": (w) => `${"\t".repeat(w)}\t\\\t|\t`,
  "sign-offs with the sender's name": (w) => `${"Best Ada ".repeat(w / 9)}x`,
  "spaced dashes after a postal code": (w) => `12345 A${" -".repeat(w / 2)}!`,
  "spaces after a court": (w) => `Amtsgericht N${" ".repeat(w)}x`,
  "spaces after a register word": (w) => `sitz\t${" ".repeat(w)}\u0000`,
  "spaces after a tax label": (w) => `VAT${" .".repeat(w / 2)}x`,
  "spaces after a tax number": (w) => `Steuernummer 1${" ".repeat(w)}x`,
  "title of capitals": (w) =>
    `A.AAaaaA${"AAAAAAAAAAAA".repeat(scaled(27, w / width))}-`,
  "titled names and a clause": (w) =>
    `Geschäftsführer: ${"Dr. Hans Roth, ".repeat(scaled(28, w / width))}alle einzelvertretungsberechtigt`,
  "titles after the management": (w) =>
    `Geschäftsführer: ${"Dr. ".repeat(scaled(40, w / width))}klein`,
  "web prefix without a mailbox": (w) => `${"ww.".repeat(w / 3)}ww.@A@@`,
} satisfies Record<string, (w: number) => string>;

const rowInEveryFormat = (row: string) => {
  const bodies = [
    `Hi Tom,\n\n${row}\n\nKind regards\n${card}\n`,
    `Hi Tom, the valve is fixed.\n\nKind regards\n${card}\n${row}\n`,
    `Hi Tom, the valve is fixed.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\n${row}\nwww.quarry.example\n`,
  ];

  for (const body of bodies) {
    parseEmailBody(body, { from });
  }

  const html = `<p>Hi Tom, the valve is fixed.</p><p>Ada Lind<br>${from}<br>${row}</p>`;
  const markdown = `Hi Tom, the valve is fixed.\n\nAda Lind  \n${from}  \n${row}\n`;

  parseMailBody({ format: "html", value: html }, { from });
  parseMailBody({ format: "markdown", value: markdown }, { from });
};

const aboveQuote = {
  "attribution words in reverse order": (w) =>
    `x${" schrieb am x".repeat(w / 13)}`,
  "attribution words without a closing": (w) =>
    `Am 0:00${" hat x".repeat(w / 6)}`,
} satisfies Record<string, (w: number) => string>;

const rowAboveQuote = (row: string) => {
  const text = `Hi Tom,\n\n${row}\n> Which valve?\n\nKind regards\n${card}\n`;
  const html = `<p>Hi Tom,</p><p>${row}</p><blockquote><p>Which valve?</p></blockquote>`;

  parseEmailBody(text, { from });
  parseMailBody({ format: "markdown", value: text }, { from });
  parseMailBody({ format: "html", value: html }, { from });
};

const profiles = (scale: number) => {
  const row = `${"[a](https://x.y)  ".repeat(scaled(16, scale))}x`;
  const rows = Array.from({ length: scaled(30, scale) }, () => row);

  parseEmailBody(`Hi Tom, fixed.\n\nKind regards\n${card}\n${row}\n`, {
    from,
  });
  parseEmailBody(
    `Hi Tom, fixed.\n\nKind regards\n${card}\n${rows.join("\n")}\n`,
    { from }
  );
};

const style = (scale: number) =>
  parseMailBody(
    {
      format: "html",
      value: `<p style="color: red${"\t".repeat(width * scale)}x">Hi Tom,</p>`,
    },
    { from }
  );

const fence = (scale: number) =>
  parseMailBody({
    format: "markdown",
    value: `- Valve\n  \`\`\`\nThe valve is fixed.\n${"- ".repeat(1500 * scale)}x\n\`\`\`\n`,
  });

describe("a pathological row", () => {
  test.each(Object.entries(pathological))(
    "of %s is read in linear time in text, HTML and Markdown",
    (_, row) => {
      expect(
        grows((scale) => rowInEveryFormat(row(width * scale)))
      ).toBeLessThan(linear);
    }
  );

  test.each(Object.entries(aboveQuote))(
    "of %s above a quote is read in linear time",
    (_, row) => {
      expect(grows((scale) => rowAboveQuote(row(width * scale)))).toBeLessThan(
        linear
      );
    }
  );

  test("of profile links with double spaces is read in linear time", () => {
    expect(grows(profiles)).toBeLessThan(linear);
  });

  test("of a style value with a long blank run is read in linear time", () => {
    expect(grows(style)).toBeLessThan(linear);
  });

  test("in a fenced list item shelters no nested row and is read in linear time", () => {
    expect(grows(fence)).toBeLessThan(linear);
  });
});

const repeat = (count: number, block: string) =>
  Array.from({ length: count }, () => block).join("\n");

const growing = {
  "a line of numbers above a card": (lines) =>
    `Hi Tom.\n\n${repeat(lines / 10, "4711").replaceAll("\n", " ")}\n${card}\n`,
  "a line of words above a card": (lines) =>
    `Hi Tom.\n\n${repeat(lines / 10, "valve").replaceAll("\n", " ")}\n\n${card}\n`,
  "answers between quoted questions": (lines) =>
    repeat(lines / 2, "The 40 mm one.\n> Which valve?"),
  "attributions above authored lines": (lines) =>
    `${repeat(lines, `On 1.2.2024 10:00 ${from} wrote:`)}\n${card}\n`,
  "contacts in their own paragraphs below a card": (lines) =>
    `Hi Tom.\n\nKind regards\n${card}\n\n${repeat(lines / 2, "Tel 0211 5550147\n")}`,
  "dated colon rows between blank lines": (lines) =>
    repeat(lines / 2, "Note: 10:00 tom@supplier.example:\n"),
  "delimited rows above quoted lines": (lines) =>
    repeat(lines / 3, "-- \nAda Lind\n> Which valve?"),
  "links in their own paragraphs below a delimited card": (lines) =>
    `Hi Tom.\n\n-- \n${card}\nQuarry Tools\n\n${Array.from(
      { length: lines / 2 },
      (_, at) => `https://quarry.example/p/${at}\n`
    ).join("\n")}`,
  "meeting blocks with text below": (lines) =>
    `${repeat(
      lines / 4,
      "Join\nhttps://teams.microsoft.com/meet/123?p=Ab\n----\nAgenda"
    )}\nKind regards\n${card}\n`,
  "mobile client lines below name rows": (lines) =>
    repeat(lines / 2, "Anna\nSent from my iPhone"),
  "pasted header blocks": (lines) =>
    repeat(
      lines / 4,
      `From: ${from}\nSent: 1.2.2024 10:00\nTo: tom@supplier.example\nSubject: Valve`
    ),
} satisfies Record<string, (lines: number) => string>;

describe("a body that grows", () => {
  test.each(Object.entries(growing))(
    "by %s from 20,000 to 80,000 lines grows linearly",
    (_, body) => {
      const small = body(20_000);
      const large = body(80_000);

      expect(
        ratioOf(
          () => parseEmailBody(small, { from }),
          () => parseEmailBody(large, { from })
        )
      ).toBeLessThan(linear);
    }
  );

  test.each([
    ["numbers", "4711"],
    ["words", "valve"],
    ["the sender's names", "Ada"],
  ])(
    "by one long row of %s beside a card in a thread grows linearly",
    (_, word) => {
      const beside = (scale: number) => {
        const row = Array.from({ length: 4000 * scale }, () => word).join(" ");

        for (const body of [
          `Hi Tom.\n\n${row}\n${card}\n`,
          `Hi Tom.\n\n${row}\n\n${card}\n`,
          `Hi Tom.\n\n${card}\n${row}\n`,
        ]) {
          const threads = createMailThreads([
            { author: "Ada Lind", body, from, id: "1" },
          ]);

          parseEmailBody(body, { thread: threads.get("1") });
        }
      };

      expect(grows(beside)).toBeLessThan(linear);
    }
  );

  test.each([
    ["one unbroken word", (n: number) => "x".repeat(n)],
    [
      "a label and one unbroken word",
      (n: number) => `Siedziba: ${"x".repeat(n)}`,
    ],
    ["dashes after a tax label", (n: number) => `UID: ${"-".repeat(n)}`],
    ["an at sign at the end", (n: number) => `${"x".repeat(n)}@`],
    ["at signs between spaces", (n: number) => "a@ ".repeat(n / 3.1)],
  ])(
    "by a long row of %s in a thread of one sender grows linearly",
    (_, row) => {
      const thread = (scale: number) => {
        const mails = [0, 1].map((at) => ({
          author: "Ada Lind",
          body: `Hello Tom,\n\nText ${at}.\n\nKind regards\n${card}\n${row(31_000 * scale)}`,
          from,
          id: `m${at}`,
        }));

        const threads = createMailThreads(mails);

        for (const mail of mails) {
          parseEmailBody(mail.body, { thread: threads.get(mail.id) });
        }
      };

      expect(grows(thread)).toBeLessThan(linear);
    }
  );
});

const longValue = (scale: number) => "ab".repeat(31_000 * scale);

const headerRows = {
  "a header block": (scale) =>
    `Thanks.\n\nFrom: ${longValue(scale)}\nSent: Tuesday, March 4, 2025 9:12 AM\nTo: Ada Lind\nSubject: Crane\n\nFriday works.\n`,
  "a quoted header block": (scale) =>
    `Thanks.\n\nOn Tue, 4 Mar 2025 at 09:10, Ada Lind <ada@quarry.example> wrote:\n> From: ${longValue(scale)}\n> Sent: Tuesday, March 4, 2025 9:12 AM\n> Subject: Crane\n>\n> Friday works.\n`,
  "a wrapped attribution": (scale) =>
    `Thanks.\n\nOn Tue, 4 Mar 2025 at 09:11,\n${longValue(scale)} wrote:\n> Friday works.\n`,
  "a wrapped attribution inside history": (scale) =>
    `Thanks.\n\nOn Tue, 4 Mar 2025 at 09:10, Ada Lind <ada@quarry.example> wrote:\n> On Tue, 4 Mar 2025 at 09:11,\n> Pip Ward\n> ${longValue(scale)} wrote:\n> > Friday works.\n`,
  "a header block of at signs": (scale) =>
    `Thanks.\n\nFrom: ${"a@".repeat(31_000 * scale)}\nSent: Tuesday, March 4, 2025 9:12 AM\nTo: Ada Lind\nSubject: Crane\n\nFriday works.\n`,
  "a date of digits": (scale) =>
    `Thanks.\n\nOn ${"1".repeat(62_000 * scale)} Pip Ward wrote:\n> Friday works.\n`,
} satisfies Record<string, (scale: number) => string>;

const attributionRows = (row: string, size: number) => {
  const rows = [
    "Thanks.",
    "",
    "On Tue, 4 Mar 2025 at 09:10, Ada Lind <ada@quarry.example> wrote:",
  ];

  for (let length = 0; length < size; length += row.length + 1) {
    rows.push(row);
  }

  return rows.join("\n");
};

const attributionRow = {
  "a date of digits": (scale) =>
    `> On ${"1".repeat(scaled(388, scale))} wrote:`,
  "a French date of digits": (scale) =>
    `> Le ${"1".repeat(scaled(385, scale))} a écrit :`,
  "digits after a time": (scale) =>
    `> On 1:11, ${"1".repeat(scaled(380, scale))} wrote:`,
  "numbers after a time": (scale) =>
    `> On 1:11 ${"1 ".repeat(scaled(190, scale))}wrote:`,
  "times after a time": (scale) =>
    `> On 1:11 ${"1:1 ".repeat(scaled(95, scale))}wrote:`,
  "at signs after a time": (scale) =>
    `> Am 1:11 schrieb ${"a@".repeat(scaled(190, scale))}:`,
  "dotted digits before a date": (scale) =>
    `> ${"1.".repeat(scaled(190, scale))} schrieb am 1:11:`,
} satisfies Record<string, (scale: number) => string>;

const split = (scale: number) => {
  const long = `From: ${"a".repeat(200_000 * scale)}`;

  const rows = Array.from(
    { length: 20_000 * scale },
    (_, i) => `> row ${i}: ${"x".repeat(40)}`
  );

  const lines = [
    long,
    ...rows,
    long.replace("From", "On"),
    `${"> ".repeat(200)}deep`,
  ];

  splitQuotedMails(lines, [[0, lines.length]]);
};

describe("history", () => {
  test.each(Object.entries(headerRows))(
    "with a long row in %s is read in linear time",
    (_, body) => {
      const read = (scale: number) => {
        parseEmailBody(body(scale));
        parseEmailBody(body(scale), { from });
      };

      expect(grows(read)).toBeLessThan(linear);
    }
  );

  test.each(Object.entries(attributionRow))(
    "of 64 KiB of attribution rows with %s is read in linear time",
    (_, row) => {
      const read = (scale: number) => {
        const body = attributionRows(row(scale), 63_000 * scale);

        parseEmailBody(body);
        parseEmailBody(body, { from });
      };

      expect(grows(read)).toBeLessThan(linear);
    }
  );

  test("long rows and long histories split in linear time", () => {
    expect(grows(split)).toBeLessThan(linear);
  });
});

const registerWidth = 40_000;

const adversarial = {
  "a company number before spaces": (w) =>
    `Company number 1234${" ".repeat(w)}x`,
  "a court and capital words": (w) => `Amtsgericht ${"Ab ".repeat(w / 3)}x`,
  "a court before spaces": (w) => `Amtsgericht N${" ".repeat(w)}x`,
  "a court's place with fillers": (w) =>
    `Sitz der Gesellschaft: A ${"am ".repeat(w / 3)}`,
  "a registered country": (w) => `Registered in A ${"and ".repeat(w / 4)}`,
  "a section before spaces": (w) => `HRB${" ".repeat(w)}1`,
  "a tax label and its words": (w) => `VAT${" No.".repeat(w / 4)}x`,
  "a tax label before dots": (w) => `USt${" .".repeat(w / 2)}x`,
  "a tax number before spaces": (w) => `Steuernummer 1${" ".repeat(w)}x`,
  "a tax number of digits and spaces": (w) => `VAT ${"1 ".repeat(w / 2)}x`,
  "digits of a company number": (w) =>
    `Company no ${"1".repeat(w / 2)}${" ".repeat(w / 2)}x`,
  "labels of a court": (w) => "Amtsgericht Ab Cd Ef ".repeat(w / 21),
  "labels of a tax number": (w) => "Steuernummer 1 2 3 4 5 ".repeat(w / 23),
  "labels of the management": (w) => "Geschäftsführer: Ab ".repeat(w / 20),
  "names and connectors": (w) => `Geschäftsführer: A ${"von ".repeat(w / 4)}x`,
  "names with commas": (w) => `Geschäftsführer: ${"A, ".repeat(w / 3)}x`,
  "names with titles and a clause": (w) =>
    `Geschäftsführer: ${"Dr. Hans Roth, ".repeat(scaled(28, w / registerWidth))}alle einzelvertretungsberechtigt`,
  "tax labels": (w) => "VAT ".repeat(w / 4),
  "titles after a connector": (w) =>
    `Managing Directors: A ${"von Dr. ".repeat(scaled(40, w / registerWidth))}x`,
  "titles before a word in lower case": (w) =>
    `Geschäftsführer: ${"Dr. ".repeat(scaled(40, w / registerWidth))}klein`,
  "titles of a professor": (w) =>
    `Managing Directors: ${"Prof. ".repeat(scaled(40, w / registerWidth))}x`,
} satisfies Record<string, (w: number) => string>;

test.each(Object.entries(adversarial))(
  "a register row of %s is read in linear time",
  (_, row) => {
    expect(
      grows((scale) => {
        registerRow.test(row(registerWidth * scale));
      })
    ).toBeLessThan(linear);
  }
);

const bare =
  "Ada Lind\nQuarry Tools\n40210 Northport\nTel 0211 5550147\nwww.quarry.example";

const hiddenRows = (body: string) =>
  parseEmailBody(body, { from })
    .children.flatMap((section) =>
      /^[HQ]/u.test(sectionCode(section)) ? section.value.split("\n") : []
    )
    .filter((row) => row.trim());

const items = (start: number, count: number) =>
  Array.from({ length: count }, (_, at) => `Item ${start + at} is done`);

describe("a delimited signature far longer than a card", () => {
  test("hides no row for being far below the delimiter", () => {
    const body = `Hello Tom,\n\n-- \n${bare}\n${items(0, 500).join("\n")}\n`;

    expect(hiddenRows(body)).toStrictEqual(["-- ", ...bare.split("\n")]);
  });

  test("stays in view when its only contact stands far from both ends", () => {
    const body = `Hello Tom,\n\n-- \nAda Lind\n${items(0, 250).join("\n")}\nTel 0211 5550147\n${items(250, 250).join("\n")}\n`;

    expect(hiddenRows(body)).toStrictEqual(["-- "]);
  });
});
