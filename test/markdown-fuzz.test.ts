import { describe, expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { htmlMailMarkdown, textMailMarkdown } from "../src/markdown.ts";
import type { MailMarkdownOptions } from "../src/markdown.ts";
import { generator } from "./random.test-utils.ts";

const roundTrip = (markdown: string) => {
  const document = parseMailBody({ format: "markdown", value: markdown });

  return {
    html: renderMailBody(document),
    text: renderMailBody(document, { format: "text" }),
  };
};

interface Generated {
  html: string;

  visible: string[];

  hidden: string[];

  dropped: string[];
}

const createCounter = () => ({ count: 0 });

type Counter = ReturnType<typeof createCounter>;

const generate: (random: () => number, counter: Counter) => Generated = (
  random,
  counter
) => {
  const visible: string[] = [];
  const hidden: string[] = [];
  const dropped: string[] = [];

  const pick = <Item>(items: readonly Item[]) =>
    items[Math.floor(random() * items.length)];

  const word = (into: string[]) => {
    counter.count += 1;
    const value = `w${counter.count}x`;
    into.push(value);

    return value;
  };

  const separators = [
    " ",
    " ",
    "&nbsp;",
    "\n",
    "\r\n",
    " &amp; ",
    " 🙂 ",
    " &zwnj;",
    " مرحبا ",
    "\u0000",
    ", ",
  ];

  const text = (into: string[]) =>
    Array.from({ length: 1 + Math.floor(random() * 3) }, () => word(into)).join(
      pick(separators)
    );

  const inlineTags = [
    "b",
    "i",
    "strong",
    "em",
    "u",
    "sup",
    "sub",
    "span",
    "font",
    "s",
    "code",
    "o:p",
  ];

  const blockTags = ["p", "div", "blockquote", "h1", "h3", "center", "pre"];

  const images = [
    (into: string[]) =>
      `<img src="https://i.example/p.png" alt="${word(into)}">`,
    (into: string[]) =>
      `<img src="data:image/png;base64,iVBORw0KGgo=" alt="${word(into)}">`,
    (into: string[]) => `<img src="cid:part@x.example" alt="${word(into)}">`,
    () =>
      `<img src="https://t.example/o.gif" width="1" height="1" alt="${word(dropped)}">`,
    () =>
      `<img src="https://t.example/o.gif" style="display:none" alt="${word(dropped)}">`,
    () => "<br>",
    () => "<br><br>",
    () => "<hr>",
  ];

  const ignored = [
    () => `<style>.${word(dropped)}{color:red}</style>`,
    () => `<script>var ${word(dropped)} = 1;</script>`,
    () => `<!-- ${word(dropped)} -->`,
    () => `<!--[if mso]><v:rect>${word(dropped)}</v:rect><![endif]-->`,
  ];

  const hrefs = [
    "https://x.example/a_b",
    "mailto:a@x.example",
    "tel:+15550100",
    "#top",
  ];

  const malformed = [
    () => pick(["</td></tr></table>", "</div>", "</p>", "</b>", "</li>"]),
    (into: string[]) => `<b>${text(into)}<i>${text(into)}</b>${text(into)}</i>`,
  ];

  const node: (depth: number, into: string[], strict?: boolean) => string = (
    depth,
    into,
    strict = false
  ) => {
    const roll = random();

    if (depth > 6 || roll < 0.3) {
      return text(into);
    }

    if (roll < 0.45) {
      const tag = pick(inlineTags);
      const inner = node(depth + 1, into, strict);

      return !strict && random() < 0.1
        ? `<${tag}>${inner}`
        : `<${tag}>${inner}</${tag}>`;
    }

    if (roll < 0.55) {
      return strict
        ? text(into)
        : `<a href="${pick(hrefs)}">${node(depth + 1, into)}</a>`;
    }

    if (roll < 0.62) {
      const children = Array.from(
        { length: 1 + Math.floor(random() * 3) },
        () => node(depth + 1, into, strict)
      );

      const list = pick(["ul", "ol"]);

      return `<${list}>${children.map((child) => `<li>${child}</li>`).join("")}</${list}>`;
    }

    if (roll < 0.7) {
      const cells = Array.from(
        { length: 1 + Math.floor(random() * 3) },
        () => `<td>${node(depth + 1, into, strict)}</td>`
      );

      return `<table${random() < 0.5 ? " width=600" : ""}><tr>${cells.join("")}</tr></table>`;
    }

    if (roll < 0.76) {
      return pick(images)(into);
    }

    if (roll < 0.8) {
      return pick(ignored)();
    }

    if (roll < 0.84) {
      return random() < 0.5
        ? `<span style="display:none">${text(hidden)}</span>`
        : `<div style="display:none">${node(depth + 1, hidden, true)}</div>`;
    }

    if (roll < 0.92) {
      return strict ? text(into) : pick(malformed)(into);
    }

    const tag = pick(blockTags);

    const children = Array.from({ length: 1 + Math.floor(random() * 3) }, () =>
      node(depth + 1, into, strict)
    );

    return `<${tag} class=MsoNormal>${children.join("")}</${tag}>`;
  };

  const first = counter.count;

  const head =
    random() < 0.3 ? `<head><title>${word(dropped)}</title></head>` : "";

  const nodes = Array.from({ length: 1 + Math.floor(random() * 6) }, () =>
    node(0, visible)
  );

  if (counter.count === first) {
    nodes.push(text(visible));
  }

  const body = nodes.join(pick(["", "\n", "\r\n"]));

  const html =
    random() < 0.5
      ? `<html>${head}<body>${body}</body></html>`
      : `${head}${body}`;

  return { dropped, hidden, html, visible };
};

const missing = (expected: readonly string[], output: string) =>
  expected.filter((word) => !output.includes(word));

const present = (expected: readonly string[], output: string) =>
  expected.filter((word) => output.includes(word));

const counter = createCounter();

const htmlInputs = (() => {
  const random = generator(20_261_210);

  return Array.from({ length: 600 }, () => generate(random, counter));
})();

const textInputs = (() => {
  const draw = generator(7919);

  return Array.from({ length: 600 }, () => {
    const start = counter.count;

    const written = Array.from(
      { length: 1 + Math.floor(draw() * 30) },
      (_, at) => `w${start + at}x`
    );

    counter.count += written.length;

    const lines = written.map(
      (word) =>
        `${">".repeat(Math.floor(draw() * 4))}${draw() < 0.2 ? "" : " "}${word}${draw() < 0.1 ? "\n" : ""}`
    );

    return { text: lines.join(draw() < 0.2 ? "\r\n" : "\n"), written };
  });
})();

const chunkSize = 150;

const chunked = <Item>(items: readonly Item[]) =>
  Array.from(
    { length: Math.ceil(items.length / chunkSize) },
    (_, at) =>
      [
        at * chunkSize,
        items.slice(at * chunkSize, (at + 1) * chunkSize),
      ] as const
  );

const modes: [string, MailMarkdownOptions][] = [
  ["by default", {}],
  ["without hiddenContent", { hiddenContent: false }],
];

const htmlRuns = modes.flatMap(([mode, options]) =>
  chunked(htmlInputs).map(
    ([from, chunk]) => [mode, from, options, chunk] as const
  )
);

const lostWords = (
  { dropped, hidden, html, visible }: Generated,
  options: MailMarkdownOptions
) => {
  const markdown = htmlMailMarkdown(html, options);
  const hides = options.hiddenContent !== false;
  const shown = hides ? visible : [...visible, ...hidden];
  const left = hides ? [...dropped, ...hidden] : dropped;
  const rendered = roundTrip(markdown);

  const failure = {
    kept: present(left, markdown),
    lost: missing(shown, markdown),
    lostInHtml: missing(shown, rendered.html),
    lostInText: missing(shown, rendered.text),
  };

  return Object.values(failure).some((words) => words.length)
    ? [{ html, markdown, ...failure }]
    : [];
};

describe("generated mail", () => {
  test("the generator produces distinct inputs and distinct markup", () => {
    const templates = new Set(
      htmlInputs.map(({ html }) => html.replaceAll(/w\d+x/gu, "w"))
    );

    expect(new Set(htmlInputs.map(({ html }) => html)).size).toBe(
      htmlInputs.length
    );
    expect(templates.size).toBeGreaterThan(htmlInputs.length * 0.95);
  });

  test.each(htmlRuns)(
    "every visible word reaches the Markdown and its rendering %s (from %i)",
    (_mode, _from, options, chunk) => {
      expect(chunk.flatMap((input) => lostWords(input, options))).toStrictEqual(
        []
      );
    }
  );
});

describe("generated text", () => {
  test("the generator produces distinct texts", () => {
    expect(new Set(textInputs.map(({ text }) => text)).size).toBe(600);
  });

  test.each(chunked(textInputs))(
    "every word reaches the Markdown and its rendering (from %i)",
    (_, chunk) => {
      const failures = chunk.flatMap(({ text, written }) => {
        const markdown = textMailMarkdown(text);
        const rendered = roundTrip(markdown);

        const lost = [
          ...missing(written, markdown),
          ...missing(written, rendered.text),
        ];

        return lost.length ? [{ lost, text }] : [];
      });

      expect(failures).toStrictEqual([]);
    }
  );
});
