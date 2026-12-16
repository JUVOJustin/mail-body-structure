import { expect, test } from "vitest";

import type { BodyNode, MailBodyDocument } from "../src/body-document.ts";
import { parseBodyHtml } from "../src/body-html.ts";
import { renderMailBody } from "../src/body-render.ts";
import {
  htmlMailStructure,
  htmlMailText,
  parseHtmlEmailBody,
  plainMailText,
} from "../src/html.ts";
import { parseEmailBody } from "../src/index.ts";
import type { MailSection } from "../src/index.ts";
import { cases } from "./clients.fixture.ts";
import type {
  ClientCase,
  SectionExpectation,
  StructuredExpectation,
  Texts,
} from "./clients.fixture.ts";
import { gapMessage, gapState } from "./sections.test-utils.ts";

const historyNodes: (document: MailBodyDocument | BodyNode) => BodyNode[] = (
  document
) => {
  if ("type" in document && document.type === "text") {
    return [];
  }

  const own =
    document.type === "element" && document.attributes?.replyHistory
      ? [document]
      : [];

  return [...own, ...document.children.flatMap(historyNodes)];
};

const richHistory = (html: string) =>
  historyNodes(parseBodyHtml(html))
    .map((node) => renderMailBody({ children: [node], type: "document" }))
    .join("");

interface Found {
  has: readonly string[];
  lacks: readonly string[];
}

interface ObservedStructure {
  ranges?: readonly (readonly string[])[];
  parts?: readonly (readonly [string, string])[];
  authored?: string | Found;
  text?: Found;
}

interface Observed {
  joined?: boolean;
  sliced?: boolean;
  sections?: readonly (readonly [string, string])[];
  visible?: Found;
  mentions?: readonly string[];
  documentMentions?: boolean;
  rich?: string | Found;
  rendered?: boolean;
  storedText?: string;
  plain?: string;
  structured?: ObservedStructure;
}

const expectedSection = ([kind, value]: SectionExpectation) => {
  const matcher: string =
    value instanceof RegExp
      ? expect.stringMatching(value)
      : (value ?? expect.any(String));

  return [kind, matcher] as const;
};

const actualSections = (children: readonly MailSection[]) =>
  children.map(({ type, value }) => [type, value.trim()] as const);

const found = (text: string, { has = [], lacks = [] }: Texts) => ({
  has: has.filter((part) => text.includes(part)),
  lacks: lacks.filter((part) => !text.includes(part)),
});

const wanted = ({ has = [], lacks = [] }: Texts) => ({ has, lacks });

const messageValues = (children: readonly MailSection[]) =>
  children.flatMap(({ type, value }) => (type === "message" ? [value] : []));

const structuredView = (item: ClientCase, expected: StructuredExpectation) => {
  const { structure, text } =
    item.subject === undefined
      ? htmlMailStructure(item.html)
      : htmlMailStructure(item.html, { subject: item.subject });

  const { children } = parseEmailBody(text, { structure });

  const authored = messageValues(children)
    .map((value) => value.trim())
    .join("\n");

  const actual: ObservedStructure = {};
  const wants: ObservedStructure = {};

  if (expected.ranges) {
    actual.ranges = structure.ranges.map(({ kind, source }, at) =>
      expected.ranges?.[at]?.length === 1 ? [kind] : [kind, source]
    );
    wants.ranges = expected.ranges;
  }

  if (expected.parts) {
    actual.parts = actualSections(children);
    wants.parts = expected.parts.map(expectedSection);
  }

  if (expected.authoredIs !== undefined) {
    actual.authored = authored;
    wants.authored = expected.authoredIs;
  }

  if (expected.authored) {
    actual.authored = found(authored, expected.authored);
    wants.authored = wanted(expected.authored);
  }

  if (expected.text) {
    actual.text = found(text, { has: expected.text });
    wants.text = { has: expected.text, lacks: [] };
  }

  return { actual, wants };
};

const htmlViews = (item: ClientCase) => {
  const { document, mentions, text } = parseHtmlEmailBody(item.html);

  const actual: Observed = {
    joined: document.children.map(({ value }) => value).join("") === text,
    sliced: document.children.every(
      ({ end, start, value }) => text.slice(start, end) === value
    ),
  };

  const wants: Observed = { joined: true, sliced: true };

  if (item.sections) {
    actual.sections = actualSections(document.children);
    wants.sections = item.sections.map(expectedSection);
  }

  if (item.visible) {
    actual.visible = found(
      messageValues(document.children).join(""),
      item.visible
    );
    wants.visible = wanted(item.visible);
  }

  if (item.mentions) {
    actual.mentions = mentions.map(({ end, start }) => text.slice(start, end));
    actual.documentMentions = document.mentions === mentions;
    wants.mentions = item.mentions;
    wants.documentMentions = true;
  }

  return { actual, wants };
};

const treeViews = (item: ClientCase) => {
  const actual: Observed = {};
  const wants: Observed = {};

  if (item.rich === "none") {
    actual.rich = richHistory(item.html);
    wants.rich = "";
  } else if (item.rich) {
    actual.rich = found(richHistory(item.html), item.rich);
    wants.rich = wanted(item.rich);
  }

  if (item.rendered) {
    actual.rendered = renderMailBody(parseBodyHtml(item.html)).includes(
      item.rendered
    );
    wants.rendered = true;
  }

  return { actual, wants };
};

const storedViews = (item: ClientCase) => {
  const actual: Observed = {};
  const wants: Observed = {};

  if (item.storedText) {
    actual.storedText = htmlMailText(item.html);
    wants.storedText = expect.stringMatching(item.storedText);
  }

  if (item.plain) {
    actual.plain = plainMailText(item.plain.text, item.html);
    wants.plain = item.plain.expected;
  }

  if (item.structured) {
    const view = structuredView(item, item.structured);

    actual.structured = view.actual;
    wants.structured = view.wants;
  }

  return { actual, wants };
};

const storedTypes = (html: string) =>
  parseEmailBody(htmlMailText(html)).children.map(({ type }) => type);

const sameTypes = (actual: readonly string[], expected?: readonly string[]) =>
  expected !== undefined &&
  actual.length === expected.length &&
  actual.every((type, at) => type === expected[at]);

test.each(cases.map((item) => [item.id, item] as const))("%s", (_, item) => {
  const views = [htmlViews(item), treeViews(item), storedViews(item)];
  const stored = item.stored ? storedTypes(item.html) : [];

  const state = gapState(
    !item.stored || sameTypes(stored, item.stored),
    sameTypes(stored, item.gap?.wanted)
  );

  const actual: Observed = Object.assign(
    {},
    ...views.map((view) => view.actual)
  );

  const wants: Observed = Object.assign({}, ...views.map((view) => view.wants));

  expect(actual).toEqual(wants);
  expect(
    { state, stored },
    `${item.client} (${item.lang}): ${item.scenario}\n${gapMessage[state]}`
  ).toStrictEqual({ state: "as recorded", stored: [...(item.stored ?? [])] });
});

const quotesIn = (kinds: readonly string[]) =>
  kinds.filter((kind) => kind === "quote").length;

test.each(
  cases.filter(({ gap }) => gap).map((item) => [item.id, item] as const)
)("known gap %s records no more history than it wants", (_, item) => {
  expect(quotesIn(item.stored ?? [])).toBeLessThanOrEqual(
    quotesIn(item.gap?.wanted ?? [])
  );
});
