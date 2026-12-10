import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import { hiddenText, layoutHidesNothing } from "./authored.ts";

const address = "replies@clay.example";

const card = [
  "![Emblem](cid:seal)",
  "Clay Studio",
  "+33 1 00 00 00 02",
  "[Site](https://clay.example/contact)",
  "Avis de confidentialité",
].join("\n");

const marked = `Le four est prêt.\n\n-- \n${card}`;
const intro = "Les essais sont terminés.";
const original = `${intro}\n\n${card}`;

const parts = (
  current = original,
  prior = marked,
  priorSender = address,
  currentSender = address,
  later = false
) => {
  const messages = [
    {
      author: "Camille",
      body: prior,
      from: priorSender,
      id: "previous",
    },
    {
      author: "Camille",
      body: current,
      from: currentSender,
      id: "current",
    },
  ];

  const thread = createMailThreads(
    later ? messages.toReversed() : messages
  ).get("current");

  // The layout pass may label an unconfirmed card as a possible signature, which stays shown.
  expect(layoutHidesNothing(current, { thread })).toBe(true);

  return parseEmailBody(current, { layout: false, thread }).children.map(
    ({ type, value }) => [type, value]
  );
};

test("a sender’s previously delimited company footer can end a message or precede quoted history", () => {
  for (const history of [
    "",
    "\n\nOn Monday, Iris wrote:\n> Is the glaze ready?",
  ]) {
    const current = original + history;
    const result = parts(current, marked.replaceAll("\n", "\r\n"));
    expect(result.find(([kind]) => kind === "signature")?.[1].trim()).toBe(
      card
    );
    expect(result.map(([, value]) => value).join("")).toBe(current);
    expect(result[0][1].trim()).toBe(intro);

    if (history) {
      expect(result.at(-1)?.[0]).toBe("quote");
    }
  }
});

test("compares contact addresses without case while retaining destinations and original text", () => {
  const footer = [
    "![Emblem](cid:seal)",
    "Clay Studio",
    "[+33 1 00 00 00 02](tel:+33100000002)",
    "[Clay.Example](HTTPS://Clay.Example/Team?ref=AbC)",
    "Avis de confidentialité",
  ].join("\n");

  const current = `${intro}\n\n${footer}`;

  const earlierFooter = footer
    .replace("tel:", "TEL:")
    .replace("[Clay.Example]", "[clay.example]")
    .replace("HTTPS://Clay.Example", "https://CLAY.EXAMPLE");

  const prior = `Ready.\n\n-- \n${earlierFooter}`;
  expect(
    parts(
      current,
      prior,
      "Studio <RéPlies@CLAY.EXAMPLE>",
      "réplies@clay.example"
    )
  ).toEqual([
    ["message", `${intro}\n\n`],
    ["signature", footer],
  ]);

  for (const edit of [
    footer.replace("/Team", "/team"),
    footer.replace("AbC", "abc"),
    footer.replace("tel:+33100000002", "tel:+33100000003"),
  ]) {
    const changed = `${intro}\n\n${edit}`;
    expect(parts(changed, prior, address, address)).toEqual([
      ["message", changed],
    ]);
  }
});

test("a repeated mail link confirms the footer even when its label and target change case", () => {
  const first = "[Replies@Clay.Example](MAILTO:Replies@CLAY.EXAMPLE)";

  const current = original.replace(
    "Clay Studio",
    `Clay Studio\n${first.toLowerCase()}`
  );

  const previous = marked.replace("Clay Studio", `Clay Studio\n${first}`);

  const thread = createMailThreads([
    { author: "Camille", body: previous, from: address, id: "1" },
    { author: "Camille", body: current, from: address, id: "2" },
  ]).get("2");

  const footer = parseEmailBody(current, { thread }).children.at(-1);
  expect(footer.type).toBe("signature");
  expect(footer.signatureEvidence).toBeUndefined();
  expect(
    parseEmailBody(current, { from: address }).children.at(-1).signatureEvidence
  ).toBe("sender");
});

test("a company card without a separator is hidden only where the layout pass showed it before", () => {
  const thread = createMailThreads([
    { author: "Camille", body: original, from: address, id: "1" },
    { author: "Camille", body: original, from: address, id: "2" },
  ]);

  const hidden = (id, layout) =>
    hiddenText(original, { layout, thread: thread.get(id) });

  expect(hidden("1", true)).toEqual([]);
  expect(hidden("2", false)).toEqual([]);
  expect(JSON.stringify(hidden("2", true))).toContain("Clay Studio");
});

test("a company card stays visible without an exact, earlier, same-mailbox signature", () => {
  for (const [current, prior, sender, currentSender, later] of [
    [original, marked, "other@clay.example"],
    [original, marked, "", ""],
    [original, marked, address, address, true],
    [
      original,
      `Ancienne réponse :\n${marked
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n")}`,
    ],
    [original, `---------- Forwarded message ---------\n${marked}`],
    [original, `From: Ana\nDate: Monday\n${marked}`],
    [original, ["~~~text", marked, "~~~"].join("\n")],
    [original.replace("00 02", "00 03"), marked],
    [`${original}\n\nVeuillez téléphoner demain.`, marked],
    [`${original}\n\nP.S. Please call.`, marked],
    [`Voici les coordonnées :\n\n${card}`, marked],
  ]) {
    expect(parts(current, prior, sender, currentSender, later)).toEqual([
      ["message", current],
    ]);
  }
});

test.each([
  ["image:546", "/contact", ["message", "signature"]],
  ["image:798", "/contact", ["message"]],
  ["image:546", "/other", ["message"]],
])(
  "matches verified logo %s and literal destination %s",
  (logoKey, destination, expected) => {
    const current = original
      .replace("cid:seal", "cid:current")
      .replace("/contact", destination);

    const messages = [
      {
        author: "A",
        body: marked,
        from: address,
        id: "1",
        normalizeLine: () => "image:546",
      },
      {
        author: "A",
        body: current,
        from: address,
        id: "2",
        normalizeLine: () => logoKey,
      },
    ];

    const thread = createMailThreads(messages).get("2");

    const types = parseEmailBody(current, {
      layout: false,
      thread,
    }).children.map(({ type }) => type);

    expect(types).toEqual(expected);
    expect(layoutHidesNothing(current, { thread })).toBe(true);
  }
);
