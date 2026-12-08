import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";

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
      id: "previous",
      senderAddress: priorSender,
    },
    {
      author: "Camille",
      body: current,
      id: "current",
      senderAddress: currentSender,
    },
  ];

  const thread = createMailThreads(
    later ? messages.toReversed() : messages
  ).get("current");

  return parseEmailBody(current, { thread }).children.map(({ type, value }) => [
    type,
    value,
  ]);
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

test("a company card stays visible without an exact, earlier, same-mailbox signature", () => {
  for (const [current, prior, sender, currentSender, later] of [
    [original, original],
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
    [original.replace("/contact", "/catalogue"), marked],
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
        id: "1",
        normalizeLine: () => "image:546",
        senderAddress: address,
      },
      {
        author: "A",
        body: current,
        id: "2",
        normalizeLine: () => logoKey,
        senderAddress: address,
      },
    ];

    const types = parseEmailBody(current, {
      thread: createMailThreads(messages).get("2"),
    }).children.map(({ type }) => type);

    expect(types).toEqual(expected);
  }
);
