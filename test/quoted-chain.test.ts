import { describe, expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { MailSection, ParseOptions, ThreadMessage } from "../src/index.ts";
import { evidenceProblems, flat, quotedMails } from "./tree.test-utils.ts";

const ada = "Ada Lind <ada.lind@quarry.example>";
const pip = "Pip Ward <pip.ward@harbor.example>";

const card =
  "Ada Lind\nTooling and fixtures\nHall 3, gate B\nQuarry Tools Northport\nShift A and shift C\nHRB 4711 Northport\nada.lind@quarry.example\n";

const marked = (text: string) =>
  text
    .split("\n")
    .map((row) => (row ? `> ${row}` : ">"))
    .join("\n");

const wrote = (who: string, day: number) =>
  `On Mon, ${day} Mar 2025 at 09:12, ${who} wrote:`;

const chain = (
  firstMail: string,
  { first = ada, middle = ada }: { first?: string; middle?: string } = {}
) =>
  `Thanks, Friday then.\n\n${wrote(middle, 5)}\n${marked(
    `The pump ships on Friday.\n\n${card}\n${wrote(pip, 4)}\n${marked(
      `When does it ship?\n\n${wrote(first, 3)}\n${marked(firstMail)}`
    )}`
  )}\n`;

const signatures = (children: readonly MailSection[]) =>
  quotedMails(children).flatMap((mail) =>
    mail.children
      .filter(({ type }) => type === "signature")
      .map(({ signatureEvidence }) => [
        mail.header?.from?.mailbox ?? mail.header?.from?.name,
        signatureEvidence ?? "none",
      ])
  );

const read = (body: string, options?: ParseOptions) =>
  signatures(parseEmailBody(body, options).children);

const mailbox = "ada.lind@quarry.example";

describe("a chain of three quoted mails of two senders", () => {
  const shown = chain(`The pump is ready.\n\n${card}`);

  test("hides the middle mail's card when the deepest mail showed it", () => {
    expect(read(shown)).toEqual([
      [mailbox, "none"],
      [mailbox, "recurring"],
    ]);
  });

  test("leaves it visible when the deepest mail did not show it", () => {
    expect(read(chain("The pump is ready.\n\nAda\n"))).toEqual([
      [mailbox, "layout"],
    ]);

    expect(
      read(
        chain(`The pump is ready.\n\n${card}`, {
          first: "Bo Reed <bo.reed@quarry.example>",
        })
      )[0]
    ).toEqual([mailbox, "layout"]);
  });

  test("reads every mail on its own without `history.evidence`", () => {
    const alone = parseEmailBody(shown, { history: { evidence: false } });

    expect(signatures(alone.children)).toEqual([
      [mailbox, "layout"],
      [mailbox, "layout"],
    ]);

    expect(
      evidenceProblems(shown, parseEmailBody(shown).children, alone.children)
    ).toEqual([]);
  });

  test("changes nothing above the history", () => {
    for (const from of [undefined, "pip.ward@harbor.example", mailbox]) {
      expect(flat(parseEmailBody(shown, { from }).children)).toEqual(
        parseEmailBody(shown, { from, history: { nested: false } }).children
      );
    }
  });
});

const named = (others: { first?: string; middle?: string }) =>
  chain(`The pump is ready.\n\n${card}`, others);

describe("a quoted header that gives a name alone", () => {
  test("gets the mailbox of the one participant with that name", () => {
    expect(read(named({ middle: "Lind, Ada" }))).toEqual([
      ["Lind, Ada", "none"],
      [mailbox, "recurring"],
    ]);
  });

  test("belongs to nobody when no participant carries the name", () => {
    expect(read(named({ first: "Ada Lind", middle: "Ada Lind" }))).toEqual([]);
    expect(read(named({ middle: "Ada" }))[0]).toEqual([mailbox, "layout"]);
  });

  test("belongs to nobody when two participants share the name", () => {
    const shared = `${named({ middle: "Ada Lind" })}>>>>\n>>>> ${wrote(
      "Ada Lind <ada.lind@harbor.example>",
      2
    )}\n>>>>> Which pump?\n`;

    expect(quotedMails(parseEmailBody(shared).children)).toHaveLength(4);
    expect(read(shared)).toEqual([[mailbox, "layout"]]);
  });

  test("gets the mailbox of an author of the conversation", () => {
    const both = named({ first: "Ada Lind", middle: "Ada Lind" });

    const threads = (authors: readonly Partial<ThreadMessage>[]) =>
      createMailThreads(
        [...authors, { author: "Pip Ward", body: both }].map((mail, i) => ({
          author: "Ada Lind",
          body: "Hello Pip,\n\nplease find the offer attached.\n",
          id: `m${i}`,
          ...mail,
        }))
      );

    const one = threads([{ from: mailbox }]);

    expect(read(both, { thread: one.get("m1") })).toEqual([
      ["Ada Lind", "none"],
      ["Ada Lind", "recurring"],
    ]);

    const two = threads([
      { from: mailbox },
      { from: "ada.lind@harbor.example" },
    ]);

    expect(read(both, { thread: two.get("m2") })).toEqual([]);
  });
});

const conversation = (bodies: readonly string[]) =>
  createMailThreads(
    bodies.map((text, i) => ({
      author: i % 2 ? "Pip Ward" : "Ada Lind",
      body: text,
      from: i % 2 ? "pip.ward@harbor.example" : mailbox,
      id: `m${i}`,
    }))
  );

describe("a quoted mail that copies a message of the conversation", () => {
  const first = `Hello Pip,\n\nthe pump is ready.\n\n${card}`;
  const second = "Hello Ada,\n\nwhen does it ship?\n";
  const third = `Hello Pip,\n\nthe pump ships on Friday.\n\n${card}`;

  const fourth = `Thanks, Friday then.\n\n${wrote(ada, 5)}\n${marked(
    `${third}\n${wrote(pip, 4)}\n${marked(
      `${second}\n${wrote(ada, 3)}\n${marked(first)}`
    )}`
  )}\n`;

  test("is read with the messages before the one that it copies", () => {
    const threads = conversation([first, second, third, fourth]);

    const { children } = parseEmailBody(fourth, {
      from: "pip.ward@harbor.example",
      thread: threads.get("m3"),
    });

    expect(quotedMails(children).map(({ messageId }) => messageId)).toEqual([
      "m2",
      "m1",
      "m0",
    ]);

    const [later, earlier] = signatures(children);

    expect(later).toEqual([mailbox, "none"]);
    expect(earlier[0]).toBe(mailbox);
    expect(earlier[1]).not.toBe("none");

    expect(
      parseEmailBody(third, { from: mailbox, thread: threads.get("m2") })
        .children.filter(({ type }) => type === "signature")
        .map(({ signatureEvidence }) => signatureEvidence)
    ).toEqual([undefined]);
  });

  test("reads the same in whatever order the messages are parsed", () => {
    const options = (threads: ReturnType<typeof conversation>, at: number) => ({
      from: at % 2 ? "pip.ward@harbor.example" : mailbox,
      thread: threads.get(`m${at}`),
    });

    const bodies = [first, second, third, fourth, `Fine.\n\n${fourth}`];
    const forward = conversation(bodies);
    const backward = conversation(bodies);

    const inOrder = bodies.map((body, at) =>
      parseEmailBody(body, options(forward, at))
    );

    const reversed = bodies
      .map((body, at) => [body, at] as const)
      .toReversed()
      .map(([body, at]) => parseEmailBody(body, options(backward, at)))
      .toReversed();

    expect(reversed).toEqual(inOrder);

    expect(parseEmailBody(fourth, options(forward, 3))).toEqual(inOrder[3]);
  });

  test("shows what a mail that the conversation does not hold shows", () => {
    const threads = conversation([fourth]);

    expect(
      read(fourth, {
        from: "pip.ward@harbor.example",
        thread: threads.get("m0"),
      })
    ).toEqual([
      [mailbox, "none"],
      [mailbox, "recurring"],
    ]);
  });
});
