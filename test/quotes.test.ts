import { expect, test } from "vitest";

import {
  createMailThreads,
  isForwardHeader,
  markQuotedLegalFooter,
  parseEmailBody,
} from "../src/index.ts";
import type { SectionKind } from "../src/index.ts";
import { textMailMarkdown } from "../src/markdown.ts";
import { cases, malformedHistory } from "./quotes.fixture.ts";
import {
  bodyOf,
  describeSections,
  preparedPaths,
} from "./sections.test-utils.ts";

describeSections("quotes", cases);

const malformedBody = (id: string) =>
  bodyOf(malformedHistory.find((item) => item.id === id) ?? cases[0]);

const truncated = [0, 1, 2, 3].map((at) =>
  malformedBody(`truncated-history-${at}`)
);

const dateless = [0, 1].map((at) => malformedBody(`truncated-dateless-${at}`));

test("a complete Outlook header reads alike on every prepared path", () => {
  const paths = preparedPaths(malformedBody("truncated-outlook-complete"));

  expect(paths.problems).toStrictEqual([]);
  expect(paths.kinds).toStrictEqual(["message", "quote"]);
  expect(paths.compact).toBe("Meine Antwort.");
  expect(paths.html).toMatch(/Meine Antwort\./u);
  expect(paths.html).toMatch(/Alte Frage\?/u);
  expect(paths.html).toMatch(/Subject: Re: Freigabe/u);
});

const withStored = (bodies: readonly string[]) =>
  bodies
    .flatMap((body) => [body, textMailMarkdown(body)])
    .map((body, at) => [at, body] as const);

test.each(withStored(truncated))(
  "truncated history %i keeps the answer visible on every prepared path",
  (_, body) => {
    const paths = preparedPaths(body);

    expect(paths.problems).toStrictEqual([]);
    expect(paths.kinds).toStrictEqual(["message", "quote"]);
    expect(paths.compact).toBe("Meine Antwort.");
    expect(paths.html).toMatch(/Meine Antwort\./u);
    expect(paths.html).toMatch(/Alte Frage\?|Sent: Tue|Subject:/u);
  }
);

test.each(withStored(dateless))(
  "date-less history %i stays one visible message on every prepared path",
  (_, body) => {
    const paths = preparedPaths(body);

    expect(paths.problems).toStrictEqual([]);
    expect(paths.kinds).toStrictEqual(["message"]);
    expect(paths.compact).toBeUndefined();
    expect(paths.html).toMatch(/Meine Antwort\./u);
    expect(paths.html).toMatch(/Noch ein Satz\.|Alte Frage\?/u);
  }
);

const endings = malformedBody("endings-delimiter-history");

test("a delimited signature above history reads alike on every prepared path", () => {
  const paths = preparedPaths(endings);

  expect(paths.problems).toStrictEqual([]);
  expect(paths.kinds).toStrictEqual(["message", "signature", "quote"]);
  expect(paths.compact).toBe("Hallo,\n\nMeine Antwort.");
  expect(paths.text).toMatch(/Team/u);
  expect(paths.text).toMatch(/Alte Frage\?/u);
});

test.each([
  ["CRLF", endings.replaceAll("\n", "\r\n")],
  [
    "mixed",
    endings
      .replace("\n\n", "\r\n\r\n")
      .replace("-- \n", "--\r\n")
      .replace(
        "On Tuesday, Alex wrote:\n> Alte Frage?",
        "On Tuesday, Alex wrote:\r\n> Alte Frage?"
      ),
  ],
  ["bare CR", endings.replaceAll("\n", "\r")],
])("%s line endings keep the sections and their parity", (_, body) => {
  const paths = preparedPaths(body);

  expect(paths.problems).toStrictEqual([]);
  expect(paths.kinds).toStrictEqual(["message", "signature", "quote"]);
  expect(paths.compact).toMatch(/Hallo,/u);
  expect(paths.compact).toMatch(/Meine Antwort\./u);
  expect(paths.compact).not.toMatch(/Alte Frage|Team/u);
  expect(paths.text).toMatch(/Team/u);
  expect(paths.text).toMatch(/Alte Frage\?/u);
});

test("mixed line endings in stored Markdown keep every row", () => {
  const stored = textMailMarkdown("Hallo **fett\r\nZeile 2\n> zitiert\r> alt");
  const paths = preparedPaths(stored);

  expect(paths.problems).toStrictEqual([]);
  expect(paths.text).toMatch(/Hallo \*\*fett/u);
  expect(paths.text).toMatch(/Zeile 2/u);
  expect(paths.text).toMatch(/zitiert/u);
  expect(paths.text).toMatch(/alt/u);
});

test("a CRLF row above a bare-LF delimiter stays in the compact message", () => {
  const paths = preparedPaths(malformedBody("endings-crlf-signature"));

  expect(paths.problems).toStrictEqual([]);
  expect(paths.kinds).toStrictEqual(["message", "signature"]);
  expect(paths.compact).toBe("Hallo\r\n\r\nGruss");
  expect(paths.text).toMatch(/Max/u);
});

test("a forwarded sender header differs from a forwarding banner", () => {
  const message =
    "FYI\n\nFrom: Alex <alex@example.test>\nSent: Monday\nSubject: Booking\n\nSee you soon.";

  const [forward] = parseEmailBody(message).children.flatMap(
    (section) => section.quoted ?? []
  );

  expect(forward).toBeDefined();

  if (!forward) {
    return;
  }

  expect({
    banner: isForwardHeader(message.replace("From:", "-----"), {
      ...forward,
      kind: "forward",
    }),
    forward: isForwardHeader(message, { ...forward, kind: "forward" }),
    history: isForwardHeader(message, { ...forward, kind: "history" }),
  }).toStrictEqual({ banner: false, forward: true, history: false });
});

test("only repeated contacts join a quoted privacy footer", () => {
  const repeated = "Phone: +44 12345678";

  const lines = [
    "From: Robin",
    "-- ",
    "New answer",
    repeated,
    "Phone: +49 98765432",
    "",
    "Privacy notice",
    "",
    "We process personal data to answer your request.",
    "PS: See below.",
    "Privacy notice",
    "We process personal data for billing.",
  ];

  const thread = createMailThreads([
    { author: "Alex", body: repeated, id: "a" },
    { author: "Robin", body: lines.join("\n"), id: "b" },
  ]).get("b");

  expect(thread).toBeDefined();

  if (!thread) {
    return;
  }

  const kinds: SectionKind[] = lines.map(() => "message");
  markQuotedLegalFooter(lines, kinds, 0, thread);

  expect(
    kinds.flatMap((kind, at) => (kind === "signature" ? [at] : []))
  ).toStrictEqual([3, 5, 6, 7, 8]);
});
