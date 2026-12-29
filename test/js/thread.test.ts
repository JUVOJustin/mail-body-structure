import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseMailBody, renderMailBody } from "../../dist/body.js";
import { createMailThreads, parseEmailBody } from "../../dist/index.js";

const copied = [
  "The first draft: ![plan.png](/files/1)",
  "Labels follow.",
  "Approval is open.",
];

const nearlyCopied = [
  "The first draft: ![other.png](/files/2)",
  ...copied.slice(1),
].join("\n");

const reply = [
  "Fine.",
  "From: Ada <ada@quarry.example>",
  "Sent: Friday",
  ...copied,
].join("\n");

const messagesFrom = (first: string) => [
  { author: "Ada", body: first, from: "ada@quarry.example", id: "0" },
  { author: "Pip", body: reply, from: "pip@harbor.example", id: "1" },
];

const messages = messagesFrom(copied.join("\n"));

const image = (name: string) => `The first draft: ![${name}](/files/1)`;

const normalizeLine = (line: string) =>
  line.replaceAll(/!\[[^\]]*\]\([^)]*\)/gu, "#picture");

const types = (thread: ReturnType<typeof createMailThreads>) =>
  parseEmailBody(reply, { thread: thread.get("1") }).children.map(
    ({ type }) => type
  );

describe("a thread index shared by the messages of a thread", () => {
  test("many alternating threads keep their own correspondence", () => {
    const threads = Array.from({ length: 9 }, (_, i) =>
      createMailThreads(i % 2 ? messages : messagesFrom(nearlyCopied))
    );

    const near = types(threads[0]);
    const copy = ["message", "quote"];
    assert.notDeepEqual(near, copy);

    for (let round = 0; round < 3; round += 1) {
      for (const [i, thread] of threads.entries()) {
        assert.deepEqual(types(thread), i % 2 ? copy : near);
      }
    }
  });

  test("a replaced or appended message is read again", () => {
    const threads = createMailThreads(messagesFrom(nearlyCopied));
    const near = types(threads);
    assert.notDeepEqual(near, ["message", "quote"]);

    const other = createMailThreads(messages).get("0");
    const target = threads.get("1");
    assert.ok(target?.index.messages && other?.index.messages);

    Object.assign(target.index.messages, [other.index.messages[0]]);
    Object.assign(target.index.lines, [other.index.lines[0]]);
    assert.deepEqual(types(threads), ["message", "quote"]);

    target.index.messages[0].body = nearlyCopied;
    Object.assign(target.index.lines, [
      createMailThreads(messagesFrom(nearlyCopied)).get("0")?.index.lines[0],
    ]);
    assert.deepEqual(types(threads), near);
  });

  test("a different normalizeLine is applied to a known thread", () => {
    const [head, from, sent, , ...rest] = reply.split("\n");
    const body = [head, from, sent, image("b.png"), ...rest].join("\n");
    const [first, second] = messages;

    const threads = createMailThreads([
      { ...first, body: [image("a.png"), ...rest].join("\n") },
      { ...second, body },
    ]);

    const thread = threads.get("1");
    assert.ok(thread?.index.messages);

    const kinds = () =>
      parseEmailBody(body, { thread }).children.map(({ type }) => type);

    const before = kinds();

    for (const message of thread.index.messages) {
      message.normalizeLine = normalizeLine;
    }

    thread.normalizeLine = normalizeLine;
    assert.notDeepEqual(kinds(), before);
    assert.deepEqual(kinds(), ["message", "quote"]);
  });

  test("an index built by the caller parses like the one it copies", () => {
    const thread = createMailThreads(messages).get("1");
    assert.ok(thread);
    const copy = { ...thread, index: { ...thread.index } };
    assert.deepEqual(
      parseEmailBody(reply, { thread: copy }),
      parseEmailBody(reply, { thread })
    );
  });
});

describe("a hook of renderMailBody", () => {
  test("is asked once per element in document order and cannot edit the body", () => {
    const asked: string[] = [];

    const document = parseMailBody(
      "<blockquote><p>One <b>two</b></p><p>Three</p></blockquote>",
      { format: "html" }
    );

    const text = renderMailBody(document, {
      format: "text",
      renderElement: (element, { renderChildren, renderDefault }) => {
        asked.push(element.tag);
        element.children.length = 0;

        if (element.tag === "blockquote") {
          return `${renderChildren()}|${renderDefault()}`;
        }

        return element.tag === "strong" ? "2" : undefined;
      },
    });

    assert.deepEqual(asked, ["blockquote", "p", "strong", "p"]);
    assert.equal(text, "One 2\n\nThree|> One 2\n>\n> Three");
  });
});
