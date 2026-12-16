import { ELEMENT_NODE } from "@mdream/js";
import { describe, expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { isHiddenElement } from "../src/markdown.ts";
import { rowCache } from "../src/row-cache.ts";
import { allBodies, testBodies } from "./bodies.test-utils.ts";
import {
  ada,
  chunked,
  defaultChecks,
  failures,
  sectionChecks,
} from "./invariants.test-utils.ts";
import { sectionCode } from "./sections.test-utils.ts";
import { flat, marked, quotedMails } from "./tree.test-utils.ts";

const bodies = allBodies();

const literals = new Set(testBodies());

const caseBodies = bodies.filter((body) => !literals.has(body));

const historyBodies = /^(?:>|\*\*Von|From:|Von:)|wrote:|schrieb|a écrit/mu;

describe("the bodies of the fixtures and tests", () => {
  test("supply enough bodies, with quoted mails among them", () => {
    const mails = bodies
      .filter((body) => historyBodies.test(body))
      .slice(0, 200)
      .reduce(
        (count, body) =>
          count + quotedMails(parseEmailBody(body).children).length,
        0
      );

    expect({
      bodies: bodies.length >= 1476,
      mails: mails > 20,
    }).toStrictEqual({ bodies: true, mails: true });
  });

  test.each(chunked(caseBodies, 250))(
    "fixture bodies %i to %i tile, nest and annotate by default",
    (_, _last, chunk) => {
      expect(failures(chunk, defaultChecks)).toStrictEqual([]);
    }
  );
});

describe("focused invariants", () => {
  test.each([
    "--\nhttps://teams.microsoft.com/l/meetup-join/19%3a0\n____________________\n",
    "Thanks.\n\n-- \nAda Lind\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n____\n",
    "Thanks.\n\n-- \nAda Lind\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n____\n\n\n",
  ])("a meeting block at the end leaves no blank signature: %j", (body) => {
    expect(failures([body], sectionChecks)).toStrictEqual([]);
  });

  test("rows that end with a colon above a typed row tile the body", () => {
    const body = `+49 211 555 0147:\nBest:\nE-Mail: ${ada}:\nThe gate is closed until Monday.\nwww.quarry.example`;

    expect(
      parseEmailBody(body, { from: ada })
        .children.map(({ value }) => value)
        .join("")
    ).toBe(body);
  });

  test("the messages of a thread share row readings without changing their sections", () => {
    const card =
      "Kind regards\nWren Holt\nKiln Desk\n+44 20 7946 0000\nwren@kiln.example";

    const mails = [
      `The kiln is booked for Friday.\n\n${card}`,
      `Is the glaze order confirmed?\n\nSent from my iPhone\n\n> The kiln is booked for Friday.\n>\n> ${card.replaceAll("\n", "\n> ")}`,
      `Please send the invoice to accounts.\n\n${card}`,
    ];

    const from = "wren@kiln.example";

    const read = (order: readonly number[]) => {
      const threads = createMailThreads(
        mails.map((body, i) => ({
          author: "Wren Holt",
          body,
          from,
          id: `${i}`,
        }))
      );

      return order.map((i) =>
        parseEmailBody(mails[i], { from, thread: threads.get(`${i}`) })
      );
    };

    const alone = [0, 1, 2].map((i) => read([i])[0]);

    expect({
      cache: rowCache(),
      reversed: read([2, 1, 0]).toReversed(),
      shared: read([0, 1, 2]),
    }).toStrictEqual({ cache: undefined, reversed: alone, shared: alone });
  });
});

const card =
  "Ada Lind\nTooling and fixtures\nHall 3, gate B\nQuarry Tools Northport\nShift A and shift C\nHRB 4711 Northport\nada.lind@quarry.example\n";

const adaHeader = "Ada Lind <ada.lind@quarry.example>";
const pipHeader = "Pip Ward <pip.ward@harbor.example>";
const pip = "pip.ward@harbor.example";

const wrote = (who: string, day: number) =>
  `On Mon, ${day} Mar 2025 at 09:12, ${who} wrote:`;

const conversation = (mails: readonly string[]) =>
  createMailThreads(
    mails.map((text, i) => ({
      author: i % 2 ? "Pip Ward" : "Ada Lind",
      body: text,
      from: i % 2 ? pip : ada,
      id: `m${i}`,
    }))
  );

const hidden = (body: string, options: ParseOptions) =>
  parseEmailBody(body, options).children.flatMap((section) =>
    /^[HQ]/u.test(sectionCode(section)) ? [[section.type, section.value]] : []
  );

describe("a chain of quoted mails of two senders", () => {
  const shown = `Thanks, Friday then.\n\n${wrote(adaHeader, 5)}\n${marked(
    `The pump ships on Friday.\n\n${card}\n${wrote(pipHeader, 4)}\n${marked(
      `When does it ship?\n\n${wrote(adaHeader, 3)}\n${marked(`The pump is ready.\n\n${card}`)}`
    )}`
  )}\n`;

  test("changes nothing above the history", () => {
    const differences = [undefined, pip, ada].filter(
      (from) =>
        JSON.stringify(flat(parseEmailBody(shown, { from }).children)) !==
        JSON.stringify(
          parseEmailBody(shown, { from, history: { nested: false } }).children
        )
    );

    expect(differences).toStrictEqual([]);
  });

  test("reads the same in whatever order the messages are parsed", () => {
    const first = `Hello Pip,\n\nthe pump is ready.\n\n${card}`;
    const second = "Hello Ada,\n\nwhen does it ship?\n";
    const third = `Hello Pip,\n\nthe pump ships on Friday.\n\n${card}`;

    const fourth = `Thanks, Friday then.\n\n${wrote(adaHeader, 5)}\n${marked(
      `${third}\n${wrote(pipHeader, 4)}\n${marked(
        `${second}\n${wrote(adaHeader, 3)}\n${marked(first)}`
      )}`
    )}\n`;

    const options = (threads: ReturnType<typeof conversation>, at: number) => ({
      from: at % 2 ? pip : ada,
      thread: threads.get(`m${at}`),
    });

    const mails = [first, second, third, fourth, `Fine.\n\n${fourth}`];
    const forward = conversation(mails);
    const backward = conversation(mails);

    const inOrder = mails.map((body, at) =>
      parseEmailBody(body, options(forward, at))
    );

    const reversed = mails
      .map((body, at) => [body, at] as const)
      .toReversed()
      .map(([body, at]) => parseEmailBody(body, options(backward, at)))
      .toReversed();

    expect({
      again: parseEmailBody(fourth, options(forward, 3)),
      reversed,
    }).toStrictEqual({ again: inOrder[3], reversed: inOrder });
  });
});

test("a block that recurs in a quoted mail of the sender hides nothing", () => {
  const signed =
    "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada.lind@quarry.example\n";

  const hours = "\nOffice hours:\n**Monday - Friday 10:00 – 14:00**\n";

  const reply = `Thanks, that works.\n\n${signed + hours}\nOn Mon, 3 Mar 2025 at 09:12, ${adaHeader} wrote:\n${marked(
    `The pump is ready.\n\n${signed + hours}`
  )}\n`;

  const outlook = `Thanks, that works.\n\n${signed}\n**From:** ${adaHeader}\n**Sent:** Monday, 3 March 2025 09:12\n**To:** Pip Ward <pip.ward@harbor.example>\n**Subject:** Pump\n\nThe pump is ready.\n\n${signed}`;

  const differing = [reply, outlook].filter(
    (body) =>
      JSON.stringify(hidden(body, { from: ada })) !==
      JSON.stringify(hidden(body, { from: ada, history: { nested: false } }))
  );

  expect(differing).toStrictEqual([]);
});

test.each([
  [{}, false],
  [{ hidden: "" }, true],
  [{ hidden: "Until-Found" }, false],
  [{ style: "color: red; display : none" }, true],
  [{ hidden: "", style: "display:block" }, false],
  [{ style: "visibility:hidden" }, true],
  [{ style: "visibility: collapse" }, true],
  [{ style: "visibility: visible" }, false],
])("an element with %o is hidden: %s", (attributes, expected) => {
  expect(
    isHiddenElement({
      attributes,
      depth: 0,
      depthMap: new Uint16Array(0),
      index: 0,
      name: "div",
      type: ELEMENT_NODE,
    })
  ).toBe(expected);
});
