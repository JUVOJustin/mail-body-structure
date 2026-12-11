import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import { layoutHidesNothing } from "./authored.ts";

const address = "studio@kiln.example";

const card = [
  "![Emblem](cid:kiln)",
  "Kiln Studio",
  "+49 30 0000 0002",
  "[Site](https://kiln.example/contact)",
  "Datenschutzhinweis",
].join("\n");

const intro = "Die Glasur ist fertig.";
const current = `${intro}\n\n${card}`;

const footerKind = (
  prior: string,
  body = current,
  options: { from?: string; priorFrom?: string; currentFrom?: string } = {}
) => {
  const { priorFrom = address, currentFrom = address, from } = options;

  const thread = createMailThreads([
    { author: "Kiln", body: prior, from: priorFrom || undefined, id: "1" },
    { author: "Kiln", body, from: currentFrom || undefined, id: "2" },
  ]).get("2");

  // The layout pass may label an unconfirmed card as a possible signature, which stays shown.
  expect(layoutHidesNothing(body, { from, thread })).toBe(true);

  return parseEmailBody(body, { from, layout: false, thread }).children.at(-1)
    ?.type;
};

test("a delimited footer with surrounding blank lines confirms the same card later", () => {
  expect(footerKind(`Der Ofen läuft.\n\n-- \n\n${card}\n\n\n`)).toBe(
    "signature"
  );
});

test.each([
  ["a heading that introduces the delimiter", `Unsere Adresse:\n-- \n${card}`],
  ["a delimiter without text before it", `-- \n${card}`],
  [
    "a forwarded copy",
    `Von: Kiln <${address}>\n\nDer Ofen läuft.\n-- \n${card}`,
  ],
  [
    "a card longer than a footer",
    `Der Ofen läuft.\n-- \n${card}\n${Array.from({ length: 24 }, (_, i) => `Zeile ${i}`).join("\n")}`,
  ],
])("%s does not confirm a footer", (_, prior) => {
  expect(footerKind(prior)).toBe("message");
});

test("a confirmed footer needs the same mailbox and no copied context before it", () => {
  const prior = `Der Ofen läuft.\n-- \n${card}`;

  expect(footerKind(prior, current, { from: "other@kiln.example" })).toBe(
    "message"
  );
  expect(footerKind(prior, current, { currentFrom: "", priorFrom: "" })).toBe(
    "message"
  );
  expect(footerKind(prior, `> Ist die Glasur fertig?\n\n${current}`)).toBe(
    "message"
  );
});

test("thread indexing preserves escapes and normalizes every occurrence with its own callback", () => {
  const calls: string[] = [];

  const threads = createMailThreads(
    ["one", "two"].map((id) => ({
      author: "Robin",
      body: "Robin \\ \r\n\r\n> [**Robin**](https://robin.example)",
      id,
      normalizeLine: (line) => {
        calls.push(line);

        return line || id;
      },
    }))
  );

  expect(threads.get("two")?.index.lines).toEqual([
    ["robin", "one", "robin"],
    ["robin", "two", "robin"],
  ]);
  expect(calls).toHaveLength(6);
});
