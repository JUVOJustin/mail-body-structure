const reply = [
  "Hallo Leo,",
  "können wir am Freitag darüber sprechen?",
  "",
  "Mit freundlichen Grüßen",
  "Ada Beispiel",
  "Hafen GmbH",
  "ada@hafen.example",
  "",
  "Von: Leo Muster <leo@werft.example>",
  "Gesendet: Dienstag, 4. März 2025 09:12",
  "An: Ada Beispiel <ada@hafen.example>",
  "Betreff: AW: Unterlagen",
  "",
  "Die Unterlagen sind da.",
].join("\r\n");

const chain = Array.from(
  { length: 12 },
  (_, i) =>
    `${"> ".repeat(i)}On Tuesday, Sam <sam@dock.example> wrote:\n${"> ".repeat(i + 1)}Is Friday fine?\n${"> ".repeat(i + 1)}`
).join("\n");

export const text = [
  [reply, { from: "ada@hafen.example" }],
  ["Ready.\n-- \nJuniper desk"],
  ["I agree 👋\rOn Tuesday, Sam wrote:\r> Is Friday fine?\rYes, after lunch."],
  ["Keep this sample.\n```\n-- \n> literal\n```\nIs that clear?"],
  [`Confirmed.\n\n${chain}`],
  [
    `Delivery details\n${"Please check the attached schedule for delays.\n".repeat(160)}\n${chain}`,
  ],
];

export const html = [
  [
    "<p>Ready 👋</p><div class='gmail_signature'>Ada<br>Hafen GmbH</div><div class='gmail_quote'><blockquote>Earlier</blockquote></div>",
  ],
  [`<div>${reply.replaceAll("<", "&lt;").replaceAll("\r\n", "<br>")}</div>`],
  [
    `<p>New reply</p>${"<blockquote type=cite><p>Earlier reply</p>".repeat(32)}<div>Truncated`,
  ],
];

export const repeats = { text: 10, html: 12, stored: 2000 };

export const corpus = async () => {
  const { parseEmailBody, writeMailDirectives } =
    await import("../../dist/index.js");

  const stored = text.map(([body, options]) => [
    body,
    writeMailDirectives(body, parseEmailBody(body, options).children),
  ]);

  return { text, html, stored };
};

export const parser = async (scenario, target) => {
  const dir = target === "js" ? "../../dist" : `./dist/${target}`;

  if (scenario === "html") {
    const { parseHtmlEmailBody } = await import(`${dir}/html.js`);

    return parseHtmlEmailBody;
  }

  if (scenario === "stored") {
    const { readMailDirectives } = await import(
      `${dir}/${target === "js" ? "index.js" : "reader.mjs"}`
    );

    return readMailDirectives;
  }

  const { parseEmailBody } = await import(`${dir}/index.js`);

  return parseEmailBody;
};
