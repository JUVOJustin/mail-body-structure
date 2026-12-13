import { marked } from "marked";
import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";

const original = [
  "Which print run should we choose?",
  "What colour do you prefer?",
  "When can you deliver?",
  "Please confirm the reference number.",
  "Check the cover as well.",
];

const card = [
  "-- ",
  "Orchid Print Ltd",
  "Market Street 17",
  "Phone: +44 12345678",
  "desk@orchid.example",
];

const expanded = [
  card[0],
  card[1],
  "Represented by: Alex Gray",
  card[2],
  "12345 Example City, Germany",
  card[3],
  card[4],
  "HRB 4321",
  "Privacy notice",
  "We process your personal data to respond to enquiries.",
];

const inline = "Use the spring edition.";
const intro = "Please see below.";

const read = (
  footer: string[],
  answer = inline,
  prior = card,
  html = false
) => {
  const lines = [
    intro,
    "From: Alex",
    "Sent: Monday",
    "Subject: Re: Edition",
    original[0],
    answer,
    ...original.slice(1),
    "",
    ...card,
    "",
    ...footer,
  ];

  const source = html
    ? htmlMailMarkdown(lines.map((line) => para(line)).join(""))
    : lines.join("\n");

  const thread = createMailThreads([
    { id: "a", author: "Alex", body: [...original, ...prior].join("\n") },
    { id: "b", author: "Sam", body: source },
  ]).get("b");

  return parseEmailBody(source, { thread })
    .children.filter((s) => s.type === "message")
    .map((s) => s.value.trim());
};

test("a repeated quoted card with delivery details stays in Outlook history", () => {
  expect(read(expanded)).toEqual([intro, inline]);
  expect(read(expanded, inline, card, true)).toEqual([intro, inline]);
  expect(read(expanded, "")).toEqual([intro]);
  expect(read([...expanded, "PS: Please return the sample."])).toEqual([
    intro,
    inline,
    "PS: Please return the sample.",
  ]);
  expect(read(card)).toEqual([intro, inline]);
});

test("new answers and changes to a quoted contact stay visible", () => {
  for (const change of [
    "HRB 4321 is obsolete, please change it.",
    "Phone: +44 55555555",
    "new@orchid.example",
    "Please confirm the delivery date.",
  ]) {
    const footer = expanded.with(7, change);
    expect(read(footer).join("\n")).toContain(change);
  }

  expect(read(expanded.slice(1)).join("\n")).toContain(expanded[2]);
  expect(read(expanded, inline, card.slice(1)).join("\n")).toContain(
    expanded[2]
  );
  expect(read(expanded.with(6, "other@orchid.example")).join("\n")).toContain(
    expanded[2]
  );
});

const para = (s: string, bold = false) =>
  `<p class="MsoNormal">${bold ? "<b>" : ""}<span>${s}<o:p></o:p></span>${bold ? "</b>" : ""}</p>`;

const grid = (role = "", bold = true) =>
  `<table ${role}><thead><tr><td>${para("Team", bold)}</td><td>${para("Status", bold)}</td></tr></thead><tbody>${["North", "South", "East", "West"].map((team) => `<tr><td>${para(team)}</td><td>${para("Open")}</td></tr>`).join("")}</tbody></table>`;

const render = (input: string) =>
  marked.parse(htmlMailMarkdown(input), { async: false });

test("Word cells with emphasized thead labels form a data grid", () => {
  const html = render(grid());
  expect(html.match(/<tr>/gu)).toHaveLength(5);
  expect(html).toContain("West");
  expect(html).toContain("Team");
  expect(html.match(/<td>/gu)).toHaveLength(8);
  expect(
    render(grid().replace("West<o:p></o:p>", "West<o:p> kept</o:p>"))
  ).toContain("kept");
  expect(render(grid('role="presentation"'))).not.toContain("<table>");
  expect(render(grid("", false))).not.toContain("<table>");
});

const report = (title: string, n = 5) =>
  para(`${title}\uE70E`, true) +
  Array.from(
    { length: n },
    (_, i) => para(`Field ${i}`, true) + (i === 2 ? "" : para(`Value ${i}`))
  ).join("");

test("repeated Office sections keep labels, missing values and surrounding text", () => {
  const source =
    para("Review please.") +
    report("First") +
    report("Second") +
    para('<a href="https://orchid.example">Details</a>');

  const html = render(source);
  expect(html.match(/<table>/gu)).toHaveLength(2);
  expect(html).toContain("Review please.");
  expect(html).toContain("First");
  expect(html).toContain('href="https://orchid.example"');
  expect(
    html.match(/<td><strong>Field 2<\/strong><\/td>\s*<td><\/td>/gu)
  ).toHaveLength(2);
  expect(
    html.match(/<td><strong>Field 3<\/strong><\/td>\s*<td>Value 3<\/td>/gu)
  ).toHaveLength(2);
  expect(htmlMailMarkdown(source, { tables: "flatten" })).not.toContain("|");
});

test("ordinary emphasis, short lists, quoted and signed paragraphs are not reports", () => {
  const source = report("Alpha") + report("Beta");

  for (const html of [
    source.replaceAll("\uE70E", ""),
    report("One"),
    report("A", 2) + report("B", 2),
    `<blockquote>${source}</blockquote>`,
    `<div class="gmail_signature">${source}</div>`,
  ]) {
    expect(render(html)).not.toContain("<table>");
  }
});

test("preformatted text and multiline technical monospace use safe fences", () => {
  const code = "trace()\n    at main()\n```";

  for (const style of [
    "white-space:pre",
    "white-space: pre-wrap",
    "font-family: Consolas, monospace",
  ]) {
    expect(
      htmlMailMarkdown(
        `<div style="${style}">${code.replaceAll("\n", "<br>")}</div>`
      )
    ).toBe(`\`\`\`\`\n${code}\n\`\`\`\``);
  }

  expect(
    htmlMailMarkdown('<div style="white-space:pre">log\n  warning</div>')
  ).toBe("```\nlog\n  warning\n```");
  expect(
    htmlMailMarkdown('<div style="white-space:pre">log\n  warning</div>', {
      preformattedLines: false,
    })
  ).not.toContain("```");

  for (const source of [
    '<div style="font-family:monospace">Thanks<br>Alex</div>',
    '<div style="white-space:pre-wrap">Text<br>    <a href="https://orchid.example">Link</a></div>',
    '<div style="font-family:monospace">Thanks<br>   Alex</div>',
    '<div style="white-space:pre-wrap">Please reply.<br>Thanks!</div>',
    '<div style="white-space:pre-wrap"><a href="https://orchid.example">Site</a></div>',
  ]) {
    expect(htmlMailMarkdown(source)).not.toContain("```");
  }
});
