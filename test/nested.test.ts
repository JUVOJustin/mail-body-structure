import { describe, expect, test } from "vitest";

import {
  annotateMailBody,
  createMailThreads,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type { MailSection, MailStructure, ParseOptions } from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";
import { textChecksum } from "../src/structure.ts";
import { cases } from "./nested.fixture.ts";
import type { NestedCase } from "./nested.fixture.ts";
import { gapMessage, gapState } from "./sections.test-utils.ts";
import {
  documentOutline,
  evidenceProblems,
  flat,
  quotedMails,
  treeProblems,
} from "./tree.test-utils.ts";

const bodyOf = (item: NestedCase) =>
  item.stored === undefined ? (item.body ?? "") : htmlMailMarkdown(item.stored);

const structureOf = (
  text: string,
  ranges: NonNullable<NestedCase["structure"]>
) =>
  ({
    checksum: textChecksum(text),
    ranges: ranges.map((range) => ({ ...range })),
    version: 1,
  }) satisfies MailStructure;

const parse = (item: NestedCase, history?: ParseOptions["history"]) => {
  const body = bodyOf(item);
  const options: ParseOptions = { ...item.options };

  if (history) {
    options.history = history;
  }

  if (item.structure) {
    options.structure = structureOf(body, item.structure);
  }

  if (item.thread) {
    const mails = item.thread.mails.map(({ structure, ...mail }) => {
      const text = mail.body ?? body;

      return structure
        ? { ...mail, body: text, structure: structureOf(text, structure) }
        : { ...mail, body: text };
    });

    options.thread = createMailThreads(mails).get(item.thread.at);
  }

  return { body, children: parseEmailBody(body, options).children };
};

const ownRows = (sections: readonly MailSection[], depth: number) => {
  const marker = new RegExp(`^(?:> ?){0,${depth}}`, "u");

  return sections.flatMap(({ signatureEvidence, type, value }) =>
    type === "quote"
      ? []
      : [
          [
            type,
            signatureEvidence,
            value
              .split("\n")
              .map((row) => row.replace(marker, ""))
              .filter((row) => row.trim()),
          ],
        ]
  );
};

const pinnable = (children: readonly MailSection[]) =>
  quotedMails(children).map((mail) => ({
    ...mail,
    continues: mail.continues,
    header: mail.header,
  }));

const messagesOf = (sections: readonly MailSection[]) =>
  sections.flatMap(({ type, value }) =>
    type === "message" ? [value.trim()] : []
  );

const labelled = (list: readonly NestedCase[]) =>
  list.map((item) => [item.id, item] as const);

const groupsOf = (list: readonly NestedCase[]) => {
  const groups = new Map<string, NestedCase[]>();

  for (const item of list) {
    const name = item.group ?? item.id;
    const group = groups.get(name);

    if (group) {
      group.push(item);
    } else {
      groups.set(name, [item]);
    }
  }

  return [...groups];
};

test("every nested case is well formed", () => {
  const ids = cases.map(({ id }) => id);

  expect(ids.filter((id, at) => ids.indexOf(id) !== at)).toStrictEqual([]);
  expect(
    cases.filter(({ gap, outline }) => gap && gap.wanted === outline)
  ).toStrictEqual([]);
  expect(
    cases.filter(
      ({ body, stored }) => (body === undefined) === (stored === undefined)
    )
  ).toStrictEqual([]);
});

const expectCase = (item: NestedCase) => {
  const { body, children } = parse(item);
  const pinned = item.mails ?? [];

  expect(documentOutline(children), item.id).toBe(item.outline);
  expect(
    treeProblems(body, children, item.options?.history?.maxDepth),
    item.id
  ).toStrictEqual([]);
  expect(pinnable(children).slice(0, pinned.length), item.id).toMatchObject(
    pinned
  );
  expect(
    children
      .slice(0, item.values?.length ?? 0)
      .map(({ value }) => value.trim()),
    item.id
  ).toStrictEqual(item.values ?? []);
  expect(item.messages && messagesOf(children), item.id).toStrictEqual(
    item.messages
  );
  expect(stripMailAnnotations(annotateMailBody(body, children)), item.id).toBe(
    body
  );
  expect(
    evidenceProblems(
      body,
      children,
      parse(item, { ...item.options?.history, evidence: false }).children
    ),
    item.id
  ).toStrictEqual([]);
  expect(
    item.additive && flat(children),
    `${item.id} without quoted mails`
  ).toEqual(item.additive && parse(item, { nested: false }).children);
};

describe("nested quoted mails", () => {
  test.each(groupsOf(cases.filter(({ gap }) => !gap)))("%s", (_, items) => {
    for (const item of items) {
      expectCase(item);
    }
  });
});

describe("a quoted mail reads like the same mail alone", () => {
  test.each(groupsOf(cases.filter(({ reads }) => reads !== undefined)))(
    "%s",
    (_, items) => {
      for (const item of items) {
        const mail = quotedMails(parse(item).children).at(-1);
        const from = mail?.header?.from?.mailbox;

        const alone = parseEmailBody(
          item.reads ?? "",
          from ? { from, layout: item.options?.layout } : undefined
        ).children;

        expect(
          ownRows(mail?.children ?? [], mail?.quoteDepth ?? 0),
          item.id
        ).toStrictEqual(ownRows(alone, 0));
      }
    }
  );
});

describe("known gaps of nested quoted mails", () => {
  test.each(labelled(cases.filter(({ gap }) => gap)))("%s", (_, item) => {
    const { body, children } = parse(item);
    const actual = documentOutline(children);

    const state = gapState(
      actual === item.outline,
      actual === item.gap?.wanted
    );

    expect(
      state,
      `${gapMessage[state]}\nactual: ${actual}\nwanted: ${item.gap?.wanted}`
    ).toBe("as recorded");
    expect(pinnable(children)).toMatchObject(item.mails ?? []);
    expect(stripMailAnnotations(annotateMailBody(body, children))).toBe(body);
  });
});
