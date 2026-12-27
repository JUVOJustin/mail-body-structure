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
  ["Ready.\n\nKind regards,\nSam Doe"],
  ["Jetzt.\nAm 5.3.2025 schrieb Sam Doe:\n> Hallo."],
  ["Hello @Ada<mailto:ada@dock.example>."],
  ["See example.\n-- \nA", { protectedLines: [[1, 3]] }],
  [
    "More\n\nBest regards,\nAda Smith\nPhone: +44 20 7946 0101\nada@dock.example",
    { from: "ada@dock.example" },
  ],
  ["Now\nOn Monday, Kim wrote:\n> Before.", { history: { nested: false } }],
  [`Confirmed.\n\n${chain}`],
  [
    `Delivery details\n${"Please check the attached schedule for delays.\n".repeat(160)}\n${chain}`,
  ],
];

export const html = [
  [
    "<p>Ready 👋</p><div class='gmail_signature'>Ada<br>Hafen GmbH</div><div class='gmail_quote'><blockquote>Earlier</blockquote></div>",
  ],
  ['<p>Hi 👋 <a href="mailto:ada@dock.example">@Ada</a></p>'],
  ['<p><a href="https://target.example">claim.example</a></p>'],
  [
    '<div>Hi</div><div class="gmail_quote"><div class="gmail_attr">On Monday, Sam wrote:</div><blockquote class="gmail_quote">Old</blockquote></div>',
  ],
  [`<div>${reply.replaceAll("<", "&lt;").replaceAll("\r\n", "<br>")}</div>`],
  [
    `<p>New reply</p>${"<blockquote type=cite><p>Earlier reply</p>".repeat(32)}<div>Truncated`,
  ],
];

export const repeats = { text: 30, html: 60, stored: 400 };

export const corpus = async () => {
  const { parseEmailBody, writeMailDirectives } =
    await import("../../dist/index.js");

  const stored = text.map(([body, options]) => [
    body,
    writeMailDirectives(body, parseEmailBody(body, options).children),
  ]);

  return { text, html, stored };
};

export const parser = async (scenario, target, json = false) => {
  if (target !== "js") {
    const { load } = await import("./native.mjs");
    const { transport } = await import("./bridge.mjs");

    const raw = transport(
      load(
        { wasm: `${scenario}-Oz`, compact: `${scenario}-compact` }[target] ??
          target
      ),
      { text: 1, html: 2, stored: 3, compact: 4, markdown: 5, write: 6 }[
        scenario
      ]
    );

    if (json) {
      return raw;
    }

    return (...args) => {
      const result = JSON.parse(raw(...args));

      if (result?.error) {
        throw new RangeError(result.error);
      }

      return result ?? undefined;
    };
  }

  const library =
    scenario === "html"
      ? await import("../../dist/html.js")
      : await import("../../dist/index.js");

  const parse =
    library[
      {
        text: "parseEmailBody",
        html: "parseHtmlEmailBody",
        stored: "readMailDirectives",
      }[scenario]
    ];

  return json ? (...args) => JSON.stringify(parse(...args)) : parse;
};
