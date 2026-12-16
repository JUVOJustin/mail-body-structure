import { describe, expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import {
  htmlMailMarkdown,
  isSafeMarkdown,
  removeFillerRuns,
  textMailMarkdown,
} from "../src/markdown.ts";
import { grows, linear, quarter, ratioOf } from "./timing.test-utils.ts";

const roundTrip = (markdown: string) => {
  const document = parseMailBody({ format: "markdown", value: markdown });

  return {
    html: renderMailBody(document),
    text: renderMailBody(document, { format: "text" }),
  };
};

const nested = (open: string, close: string, depth: number) =>
  `${open.repeat(depth)}alpha omega${close.repeat(depth)}`;

const htmlExtremes: [string, (scale: number) => string, string][] = [
  [
    "10,000 nested div",
    (s) => nested("<div>", "</div>", 10_000 * s),
    "alpha omega",
  ],
  [
    "10,000 nested tables",
    (s) => nested("<table><tr><td>", "</td></tr></table>", 10_000 * s),
    "alpha omega",
  ],
  [
    "10,000 nested blockquote",
    (s) => nested("<blockquote>", "</blockquote>", 10_000 * s),
    `${"> ".repeat(32)}alpha omega`,
  ],
  [
    "10,000 unclosed div",
    (s) => `${"<div>".repeat(10_000 * s)}alpha omega`,
    "alpha omega",
  ],
  [
    "10,000 nested lists",
    (s) => nested("<ul><li>", "</li></ul>", 10_000 * s),
    `${"  ".repeat(31)}- alpha omega`,
  ],
  [
    "one 1 MB line without spaces",
    (s) => `<p>${"x".repeat(1_000_000 * s)}</p>`,
    "xxxxxxxx",
  ],
  [
    "a 1 MB run of address characters without an at sign",
    (s) => `<p>${"a.".repeat(500_000 * s)}</p>`,
    "a.a.a.",
  ],
  [
    "50,000 images",
    (s) => '<img src="https://i.example/a.png" alt="pic">'.repeat(50_000 * s),
    "![pic](https://i.example/a.png)![pic]",
  ],
  [
    "1 MB attribute values",
    (s) =>
      `<a href="https://x.example/${"a".repeat(1_000_000 * s)}" title="${"t".repeat(1_000_000 * s)}">alpha omega</a>`,
    "[alpha omega](https://x.example/aaaa",
  ],
];

const textExtremes: [string, (scale: number) => string, string][] = [
  [
    "10,000 quote markers on one line",
    (s) => `${"> ".repeat(10_000 * s)}alpha`,
    "alpha",
  ],
  [
    "10,000 lines quoted up to 300 levels",
    (s) =>
      Array.from(
        { length: 10_000 * s },
        (_, i) => `${">".repeat(i % 300)} alpha`
      ).join("\n"),
    "alpha",
  ],
  ["one 1 MB word", (s) => "a".repeat(1_000_000 * s), "aaaa"],
  ["a 1 MB run of at signs", (s) => "a@".repeat(500_000 * s), "a@a@"],
];

const convertsLinearly = (
  build: (scale: number) => string,
  convert: (input: string) => string
) => {
  const inputs = new Map([quarter, 1].map((scale) => [scale, build(scale)]));
  let markdown = "";

  const ratio = grows((scale) => {
    markdown = convert(inputs.get(scale) ?? "");
    roundTrip(markdown);
  });

  return { markdown, ratio };
};

const filler = (scale: number) => {
  const run = "‌ ͏ ".repeat(30_000 * scale);
  const alternating = "‌a".repeat(30_000 * scale);

  return [
    removeFillerRuns(`x${run}y`),
    removeFillerRuns(alternating) === alternating,
  ];
};

const emphasis = (scale: number) =>
  `a ${"*a ".repeat(2500 * scale)}b${" a*".repeat(2500 * scale)}`;

describe("Markdown conversion", () => {
  test.each(htmlExtremes)(
    "of %s grows linearly and keeps its text",
    (_, build, kept) => {
      const { markdown, ratio } = convertsLinearly(build, htmlMailMarkdown);

      expect({
        kept: markdown.includes(kept),
        linear: ratio < linear,
      }).toStrictEqual({
        kept: true,
        linear: true,
      });
    }
  );

  test.each(textExtremes)(
    "of text with %s grows linearly and keeps its text",
    (_, build, kept) => {
      const { markdown, ratio } = convertsLinearly(build, textMailMarkdown);

      expect({
        kept: markdown.includes(kept),
        linear: ratio < linear,
      }).toStrictEqual({
        kept: true,
        linear: true,
      });
    }
  );

  test("of long filler runs and alternating characters grows linearly", () => {
    expect({
      kept: filler(1),
      linear:
        grows((scale) => {
          filler(scale);
        }) < linear,
    }).toStrictEqual({ kept: ["x y", true], linear: true });
  });

  test("checks unreadable nested emphasis in linear time and finds it unsafe", () => {
    const large = emphasis(1);

    const small = emphasis(quarter);
    let safe = true;

    const ratio = ratioOf(
      () => isSafeMarkdown(small),
      () => {
        safe = isSafeMarkdown(large);
      },
      1
    );

    expect({ linear: ratio < linear, safe }).toStrictEqual({
      linear: true,
      safe: false,
    });
  });
});

const sentence = "alpha bravo charlie delta echo foxtrot.";

const volumes = [
  {
    convert: htmlMailMarkdown,
    format: "HTML",
    input: `<p>${sentence}</p>\n`,
    separator: "\n\n",
  },
  {
    convert: textMailMarkdown,
    format: "text",
    input: `${sentence}\n`,
    separator: "  \n",
  },
];

const megabyte = 1_000_000;

describe.each(volumes)(
  "a volume of $format",
  ({ convert, input, separator }) => {
    const markdownOf = (count: number) =>
      (sentence + separator).repeat(count - 1) + sentence;

    const counts = [0.5, 2].map((size) =>
      Math.round((size * megabyte) / input.length)
    );

    test("converts every line of 1,000 lines to Markdown and renders it completely", () => {
      const markdown = markdownOf(1000);
      const rendered = roundTrip(markdown);

      expect({
        html: rendered.html.split(sentence).length,
        markdown: convert(input.repeat(1000)),
        text: rendered.text,
      }).toStrictEqual({
        html: 1001,
        markdown,
        text: markdown.replaceAll("  \n", "\n"),
      });
    });

    test("converts 2 MB in linear time from 0.5 MB", () => {
      const [small, large] = counts.map((count) => input.repeat(count));

      expect(
        ratioOf(
          () => convert(small),
          () => convert(large)
        )
      ).toBeLessThan(linear);
    });

    test("renders 2 MB of Markdown in linear time from 0.5 MB", () => {
      const [small, large] = counts.map(markdownOf);

      expect(
        ratioOf(
          () => roundTrip(small),
          () => roundTrip(large)
        )
      ).toBeLessThan(linear);
    });
  }
);

test("wide content near the nesting limit parses and renders in linear time", () => {
  const counts: number[] = [];

  const wide = (items: number) => {
    const lists = parseMailBody({
      format: "html",
      value: `${"<div>".repeat(254)}<ul>${"<li>x</li>".repeat(items)}</ul>${"</div>".repeat(254)}`,
    });

    const spans = parseMailBody({
      format: "html",
      value: `${"<div>".repeat(300)}${"<span>y</span>".repeat(items)}${"</div>".repeat(300)}`,
    });

    counts.push(
      renderMailBody(lists, { format: "text" }).match(/x/gu)?.length ?? 0,
      renderMailBody(spans).match(/y/gu)?.length ?? 0
    );
  };

  const ratio = ratioOf(
    () => wide(50_000),
    () => wide(200_000)
  );

  expect({ counts: counts.slice(0, 4), linear: ratio < linear }).toStrictEqual({
    counts: [50_000, 50_000, 200_000, 200_000],
    linear: true,
  });
});
