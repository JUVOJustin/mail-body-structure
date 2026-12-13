import { expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { createMailThreads, parseEmailBody } from "../src/index.ts";

const from = "ada.lind@quarry.example";
const card = "Ada Lind\n+49 211 555 0147\nada.lind@quarry.example";
const width = 20_000;

const elapsed = (run: () => void) => {
  const started = performance.now();

  run();

  return performance.now() - started;
};

// The fastest of three runs, so that compiling and collecting garbage do not count.
const fastest = (run: () => void) =>
  Math.min(elapsed(run), elapsed(run), elapsed(run));

// Rows that make an ambiguous pattern try every split of the same characters.
const pathological = {
  "URL fragments": `${"#".repeat(width)}`,
  "a rule of dashes and spaces": `${"- ".repeat(width / 2)}x`,
  "a rule of escaped dashes": `${"\\-".repeat(width / 2)}x`,
  "a tax field of digits and spaces": `Steuernummer: 1${" 1".repeat(width / 2)}x`,
  "closing quotes in the middle": `${'"'.repeat(width)}x"`,
  "dashes after a postal code": `12345 A${"-".repeat(45)}!`,
  "digits after a company number": `Company no ${"1".repeat(width / 2)}${" ".repeat(width / 2)}x`,
  "dots before a mailbox sign": `${".".repeat(width)}-.AA`,
  "hyphenated labels without a dot": "a-".repeat(width / 2),
  "images without a target": "![](".repeat(width / 4),
  "legal forms": `Quarry ${"GmbH & Co. KG ".repeat(width / 14)}x`,
  "link labels with open targets": "[](<".repeat(width / 4),
  "mailbox characters without a domain": `${"-".repeat(width)}-.-@-.-`,
  "mailbox signs": `${"@@@".repeat(width / 3)}.\t.@x..`,
  "names after the management": `Geschäftsführer: ${"Ab ".repeat(width / 3)}x`,
  "nested list markers": `${" -".repeat(width / 2)}x`,
  "nested ordered markers": `${"1. ".repeat(width / 3)}x`,
  "nested quote markers": `${"> ".repeat(width / 2)}x`,
  "profile links": `${"[LinkedIn](<https://www.linkedin.com/in/ada>) | ".repeat(width / 50)}x`,
  "repeated Webex hosts": `b${"@.webex.com/f".repeat(width / 13)}\t`,
  "separators in whitespace": `${"\t".repeat(width)}\t\\\t|\t`,
  "sign-offs with the sender's name": `${"Best Ada ".repeat(width / 9)}x`,
  "spaced dashes after a postal code": `12345 A${" -".repeat(width / 2)}!`,
  "spaces after a court": `Amtsgericht N${" ".repeat(width)}x`,
  "spaces after a register word": `sitz\t${" ".repeat(width)}\u0000`,
  "spaces after a tax label": `VAT${" .".repeat(width / 2)}x`,
  "spaces after a tax number": `Steuernummer 1${" ".repeat(width)}x`,
  "title of capitals": `A.AAaaaA${"AAAAAAAAAAAA".repeat(27)}-`,
  "titled names and a clause": `Geschäftsführer: ${"Dr. Hans Roth, ".repeat(28)}alle einzelvertretungsberechtigt`,
  "titles after the management": `Geschäftsführer: ${"Dr. ".repeat(40)}klein`,
  "web prefix without a mailbox": `${"ww.".repeat(width / 3)}ww.@A@@`,
};

for (const [name, row] of Object.entries(pathological)) {
  test(`a row of ${name} is read in linear time`, () => {
    const bodies = [
      `Hi Tom,\n\n${row}\n\nKind regards\n${card}\n`,
      `Hi Tom, the valve is fixed.\n\nKind regards\n${card}\n${row}\n`,
      `Hi Tom, the valve is fixed.\n\nKind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\n${row}\nwww.quarry.example\n`,
    ];

    for (const body of bodies) {
      expect(fastest(() => parseEmailBody(body, { from }))).toBeLessThan(100);
    }

    const html = `<p>Hi Tom, the valve is fixed.</p><p>Ada Lind<br>${from}<br>${row}</p>`;
    const markdown = `Hi Tom, the valve is fixed.\n\nAda Lind  \n${from}  \n${row}\n`;

    expect(
      fastest(() => parseMailBody({ format: "html", value: html }, { from }))
    ).toBeLessThan(100);
    expect(
      fastest(() =>
        parseMailBody({ format: "markdown", value: markdown }, { from })
      )
    ).toBeLessThan(100);
  });
}

// Attribution words that never close make every split of the row a candidate.
const aboveQuote = {
  "attribution words in reverse order": `x${" schrieb am x".repeat(width / 13)}`,
  "attribution words without a closing": `Am 0:00${" hat x".repeat(width / 6)}`,
};

for (const [name, row] of Object.entries(aboveQuote)) {
  test(`${name} above a quote are read in linear time`, () => {
    const text = `Hi Tom,\n\n${row}\n> Which valve?\n\nKind regards\n${card}\n`;
    const html = `<p>Hi Tom,</p><p>${row}</p><blockquote><p>Which valve?</p></blockquote>`;

    expect(fastest(() => parseEmailBody(text, { from }))).toBeLessThan(100);
    expect(
      fastest(() =>
        parseMailBody({ format: "markdown", value: text }, { from })
      )
    ).toBeLessThan(100);
    expect(
      fastest(() => parseMailBody({ format: "html", value: html }, { from }))
    ).toBeLessThan(100);
  });
}

test("a style value with a long blank run is read in linear time", () => {
  const html = `<p style="color: red${"\t".repeat(width)}x">Hi Tom,</p>`;

  expect(
    fastest(() => parseMailBody({ format: "html", value: html }, { from }))
  ).toBeLessThan(100);
});

const repeat = (count: number, block: string) =>
  Array.from({ length: count }, () => block).join("\n");

// Bodies whose cost grew with the square of their length before.
const growing = {
  "a line of numbers above a card": (lines: number) =>
    `Hi Tom.\n\n${repeat(lines / 10, "4711").replaceAll("\n", " ")}\n${card}\n`,
  "a line of words above a card": (lines: number) =>
    `Hi Tom.\n\n${repeat(lines / 10, "valve").replaceAll("\n", " ")}\n\n${card}\n`,
  "answers between quoted questions": (lines: number) =>
    repeat(lines / 2, "The 40 mm one.\n> Which valve?"),
  "attributions above authored lines": (lines: number) =>
    `${repeat(lines, `On 1.2.2024 10:00 ${from} wrote:`)}\n${card}\n`,
  "contacts in their own paragraphs below a card": (lines: number) =>
    `Hi Tom.\n\nKind regards\n${card}\n\n${repeat(lines / 2, "Tel 0211 5550147\n")}`,
  "dated colon rows between blank lines": (lines: number) =>
    repeat(lines / 2, "Note: 10:00 tom@supplier.example:\n"),
  "delimited rows above quoted lines": (lines: number) =>
    repeat(lines / 3, "-- \nAda Lind\n> Which valve?"),
  "links in their own paragraphs below a delimited card": (lines: number) =>
    `Hi Tom.\n\n-- \n${card}\nQuarry Tools\n\n${Array.from(
      { length: lines / 2 },
      (_, at) => `https://quarry.example/p/${at}\n`
    ).join("\n")}`,
  "meeting blocks with text below": (lines: number) =>
    `${repeat(
      lines / 4,
      "Join\nhttps://teams.microsoft.com/meet/123?p=Ab\n----\nAgenda"
    )}\nKind regards\n${card}\n`,
  "pasted header blocks": (lines: number) =>
    repeat(
      lines / 4,
      `From: ${from}\nSent: 1.2.2024 10:00\nTo: tom@supplier.example\nSubject: Valve`
    ),
};

for (const [name, body] of Object.entries(growing)) {
  test(`${name} scale linearly up to 80,000 lines`, () => {
    const small = body(20_000);
    const large = body(80_000);

    // Warm up, then compare a quarter of the body with the whole: linear is four times.
    parseEmailBody(small, { from });

    const quarter = Math.max(
      elapsed(() => parseEmailBody(small, { from })),
      5
    );

    const whole = elapsed(() => parseEmailBody(large, { from }));

    expect(whole).toBeLessThan(2000);
    expect(whole / quarter).toBeLessThan(10);
  });
}

// A long row beside a card was read word by word for a sign-off, once per split.
test.each([
  ["numbers", "4711"],
  ["words", "valve"],
  ["the sender's names", "Ada"],
])("one long row of %s beside a card is read in linear time", (_, word) => {
  const row = Array.from({ length: 4000 }, () => word).join(" ");

  const bodies = [
    `Hi Tom.\n\n${row}\n${card}\n`,
    `Hi Tom.\n\n${row}\n\n${card}\n`,
    `Hi Tom.\n\n${card}\n${row}\n`,
  ];

  for (const body of bodies) {
    const threads = createMailThreads([
      { author: "Ada Lind", body, from, id: "1" },
    ]);

    expect(
      fastest(() => parseEmailBody(body, { thread: threads.get("1") }))
    ).toBeLessThan(500);
  }
});

const markdownToHtml = (value: string) =>
  renderMailBody(parseMailBody({ format: "markdown", value }), {
    format: "html",
  });

const lists = (html: string) => html.match(/<ul>/gu)?.length ?? 0;

test("markers up to the nesting bound keep their Markdown structure", () => {
  expect(lists(markdownToHtml(`Hi Tom.\n\n${"- ".repeat(32)}x\n`))).toBe(32);
  expect(lists(markdownToHtml(`Hi Tom.\n\n${"- ".repeat(40)}x\n`))).toBe(32);
  expect(markdownToHtml(`Hi Tom.\n\n${"- ".repeat(40)}x\n`)).toContain("- - x");
});

const quotes = `${"> ".repeat(40)}x`;
const dashes = `${"- ".repeat(40)}x`;

test.each([
  [
    "a backtick fence around a tilde row",
    `\`\`\`\n~~~\n${quotes}\n\`\`\`\n`,
    quotes,
  ],
  ["indented code", `Log excerpt:\n\n    ${quotes}\n`, quotes],
  ["a fence in a quote", `> \`\`\`\n> ${quotes}\n> \`\`\`\n`, quotes],
  ["a tilde fence", `~~~\n${dashes}\n~~~\n`, dashes],
])("markers beyond the bound keep their characters in %s", (_, value, row) => {
  const html = markdownToHtml(value);

  expect(html).toContain(`<code>`);
  expect(html).toContain(row.replaceAll(">", "&gt;"));
  expect(html).not.toContain("\\");
});

// A row of up to 64 KiB without a mailbox, below the card in two mails of one sender.
test.each([
  ["one unbroken word", "x".repeat(31_000)],
  ["a label and one unbroken word", `Siedziba: ${"x".repeat(31_000)}`],
  ["dashes after a tax label", `UID: ${"-".repeat(31_000)}`],
  ["an at sign at the end", `${"x".repeat(31_000)}@`],
  ["at signs between spaces", "a@ ".repeat(10_000)],
])(
  "a long row of %s in a thread of one sender is read in linear time",
  (_, row) => {
    const mails = [0, 1].map((at) => ({
      author: "Ada Lind",
      body: `Hello Tom,\n\nText ${at}.\n\nKind regards\n${card}\n${row}`,
      from,
      id: `m${at}`,
    }));

    const run = () => {
      const threads = createMailThreads(mails);

      for (const mail of mails) {
        parseEmailBody(mail.body, { thread: threads.get(mail.id) });
      }
    };

    expect(fastest(run)).toBeLessThan(200);
  }
);

// Marked ends this fence with the list item, so the row below it is no code.
test("a fence that its list item ends shelters no nested row", () => {
  const value = `- Valve\n  \`\`\`\nThe valve is fixed.\n${"- ".repeat(1500)}x\n\`\`\`\n`;

  expect(
    fastest(() => parseMailBody({ format: "markdown", value }))
  ).toBeLessThan(100);
});

// A sender field or an attribution row of up to 64 KiB inside history, in the three shapes
// that introduce a quoted mail.
const longValue = "ab".repeat(31_000);

test.each([
  [
    "a header block",
    `Thanks.\n\nFrom: ${longValue}\nSent: Tuesday, March 4, 2025 9:12 AM\nTo: Ada Lind\nSubject: Crane\n\nFriday works.\n`,
  ],
  [
    "a quoted header block",
    `Thanks.\n\nOn Tue, 4 Mar 2025 at 09:10, Ada Lind <ada@quarry.example> wrote:\n> From: ${longValue}\n> Sent: Tuesday, March 4, 2025 9:12 AM\n> Subject: Crane\n>\n> Friday works.\n`,
  ],
  [
    "a wrapped attribution",
    `Thanks.\n\nOn Tue, 4 Mar 2025 at 09:11,\n${longValue} wrote:\n> Friday works.\n`,
  ],
  [
    "a wrapped attribution inside history",
    `Thanks.\n\nOn Tue, 4 Mar 2025 at 09:10, Ada Lind <ada@quarry.example> wrote:\n> On Tue, 4 Mar 2025 at 09:11,\n> Pip Ward\n> ${longValue} wrote:\n> > Friday works.\n`,
  ],
  [
    "a header block of at signs",
    `Thanks.\n\nFrom: ${"a@".repeat(31_000)}\nSent: Tuesday, March 4, 2025 9:12 AM\nTo: Ada Lind\nSubject: Crane\n\nFriday works.\n`,
  ],
  [
    "a date of digits",
    `Thanks.\n\nOn ${"1".repeat(62_000)} Pip Ward wrote:\n> Friday works.\n`,
  ],
])("a long row in %s is read in linear time", (_, body) => {
  expect(fastest(() => parseEmailBody(body))).toBeLessThan(200);
  expect(fastest(() => parseEmailBody(body, { from }))).toBeLessThan(200);
});

// Many rows that each read like an attribution of the longest kind, inside a quoted mail.
const attributionRows = (row: string) => {
  const rows = [
    "Thanks.",
    "",
    "On Tue, 4 Mar 2025 at 09:10, Ada Lind <ada@quarry.example> wrote:",
  ];

  for (let size = 0; size < 63_000; size += row.length + 1) {
    rows.push(row);
  }

  return rows.join("\n");
};

test.each([
  ["a date of digits", `> On ${"1".repeat(388)} wrote:`],
  ["a French date of digits", `> Le ${"1".repeat(385)} a écrit :`],
  ["digits after a time", `> On 1:11, ${"1".repeat(380)} wrote:`],
  ["numbers after a time", `> On 1:11 ${"1 ".repeat(190)}wrote:`],
  ["times after a time", `> On 1:11 ${"1:1 ".repeat(95)}wrote:`],
  ["at signs after a time", `> Am 1:11 schrieb ${"a@".repeat(190)}:`],
  ["dotted digits before a date", `> ${"1.".repeat(190)} schrieb am 1:11:`],
])("64 KiB of attribution rows with %s are read in linear time", (_, row) => {
  const body = attributionRows(row);

  expect(fastest(() => parseEmailBody(body))).toBeLessThan(100);
  expect(fastest(() => parseEmailBody(body, { from }))).toBeLessThan(100);
});
