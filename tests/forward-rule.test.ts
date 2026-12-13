import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { MailStructure } from "../src/index.ts";
import { textChecksum } from "../src/structure.ts";

// All names, companies and addresses below are invented.
const note = "Please handle this.\n\nKind regards\nWren Holt\n";

const header = [
  "**Von:** Pip Ward <pip@harbor.example>",
  "**Gesendet:** Montag, 3. März 2025 10:00",
  "**An:** Kiln Desk",
  "**Betreff:** Brennplan",
  "",
  "Der Ofen öffnet um acht.",
].join("\n");

// The client marked the header and everything below it as a forwarded message.
const forwarded = (text: string): MailStructure => {
  const lines = text.split("\n");

  return {
    checksum: textChecksum(text),
    ranges: [
      {
        end: lines.length,
        kind: "forward",
        source: "outlook-header",
        start: lines.findIndex((line) => line.startsWith("**Von:**")),
      },
    ],
    version: 1,
  };
};

const kinds = (text: string, structure?: MailStructure) =>
  parseEmailBody(text, { structure }).children.map(({ type }) => type);

test.each(["-- ", "--", "---", "________________________________"])(
  "the rule %j above a marked forward belongs to the forward",
  (rule) => {
    const text = `${note}${rule}\n\n${header}`;

    // The text alone reads the rule and the header as the start of history.
    expect(kinds(text)).toEqual(["message", "quote"]);
    expect(kinds(text, forwarded(text))).toEqual(["message"]);
  }
);

test("a rule that ends marked history stays history above a forward", () => {
  const history =
    "On Mon, 3 Mar 2025 at 09:00, Kiln Desk <desk@kiln.example> wrote:\n> Who fires on Friday?\n---\n";

  const text = `${note}${history}\n${header}`;
  const lines = text.split("\n");
  const structure = forwarded(text);

  structure.ranges.unshift({
    end: lines.indexOf("---") + 1,
    kind: "history",
    source: "gmail-quote",
    start: lines.findIndex((line) => line.startsWith("On Mon")),
  });

  expect(
    parseEmailBody(text, { structure }).children.map(({ type, value }) => [
      type,
      value,
    ])
  ).toEqual([
    ["message", note],
    ["quote", `${history}\n`],
    ["message", header],
  ]);
});

test("a rule that the text does not read as history stays as it was", () => {
  const text = `${note}\nSee the plan below.\n---\nStill open: the glaze.\n\n${header}`;

  expect(kinds(text, forwarded(text))).toEqual(
    kinds(text.split("**Von:**")[0])
  );
});

test("the forward's rule ends the sender's signature for the conversation as before", () => {
  const card =
    "Kind regards\nWren Holt\nKiln Desk\n+44 20 7946 0000\nwren@kiln.example\n";

  const first = `The kiln is booked.\n\n${card}`;
  const second = `Please handle this.\n\n${card}-- \n\n${header}`;
  const from = "wren@kiln.example";

  const sections = (structure?: MailStructure) => {
    const threads = createMailThreads([
      { author: "Wren Holt", body: first, from, id: "a" },
      { author: "Wren Holt", body: second, from, id: "b", structure },
    ]);

    return ["a", "b"].map((id) =>
      parseEmailBody(id === "a" ? first : second, {
        from,
        structure: id === "b" ? structure : undefined,
        thread: threads.get(id),
      }).children.map(({ signatureEvidence, type, value }) => [
        type,
        signatureEvidence,
        value,
      ])
    );
  };

  const [, unmarked] = sections();
  const [, marked] = sections(forwarded(second));

  // Only the rule and the forwarded mail change: the signature above keeps its section.
  expect(marked.slice(0, -1)).toEqual(unmarked.slice(0, -1));
  expect(marked.at(-1)).toEqual(["message", undefined, `-- \n\n${header}`]);
  expect(unmarked.at(-1)?.[0]).toBe("quote");
});
