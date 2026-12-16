import { readdirSync, readFileSync } from "node:fs";

import { cases as cards } from "./cards.fixture.ts";
import { cases as clients } from "./clients.fixture.ts";
import { cases as closings } from "./closings.fixture.ts";
import { cases as markdown } from "./markdown.fixture.ts";
import { cases as nested } from "./nested.fixture.ts";
import { cases as quotes } from "./quotes.fixture.ts";
import { bodyOf } from "./sections.test-utils.ts";
import type { SectionCase } from "./sections.test-utils.ts";
import { cases as threads } from "./threads.fixture.ts";
import { cases as typedText } from "./typed-text.fixture.ts";

const directory = new URL(".", import.meta.url);

const quoted = /"(?:[^"\\\n]|\\.)*\\n(?:[^"\\\n]|\\.)*"/gu;
const template = /`(?:[^`$\\]|\\.)*\n(?:[^`$\\]|\\.)*`/gu;

const harvested = /^(?!tmp-).+\.(?:test|fixture)\.(?:ts|mjs)$/u;

const decode = (literal: string) => {
  try {
    const value: unknown = JSON.parse(literal);

    return String(value);
  } catch {
    return "";
  }
};

const literalsOf = (source: string) => [
  ...[...source.matchAll(quoted)].map(([literal]) => decode(literal)),
  ...[...source.matchAll(template)].map(([literal]) =>
    decode(
      `"${literal
        .slice(1, -1)
        .replaceAll(/\\(?<char>[`$])/gu, "$<char>")
        .replaceAll('"', String.raw`\"`)
        .replaceAll("\n", String.raw`\n`)}"`
    )
  ),
];

/** Multi-line string literals without interpolation in the test and fixture files. */
export const testBodies = () => {
  const bodies = new Set<string>();

  for (const name of readdirSync(directory)) {
    if (harvested.test(name)) {
      const source = readFileSync(new URL(name, directory), "utf-8");

      for (const body of literalsOf(source)) {
        if (body) {
          bodies.add(body);
        }
      }
    }
  }

  return [...bodies];
};

/** Every section case of the domain fixtures. */
export const sectionCases: readonly SectionCase[] = [
  ...closings,
  ...cards,
  ...typedText,
  ...threads,
  ...quotes,
];

const present = (texts: readonly (string | undefined)[]) =>
  texts.flatMap((text) => (text === undefined ? [] : [text]));

const caseBodies = (item: SectionCase) => [
  bodyOf(item),
  ...present((item.thread ?? []).flatMap(({ body, html }) => [body, html])),
  ...present(Object.values(item.input ?? {})),
];

const textInputs = present([
  ...nested.flatMap(({ body, thread }) => [
    body,
    ...(thread?.mails ?? []).map((mail) => mail.body),
  ]),
  ...present(clients.map(({ plain }) => plain?.text)),
  ...markdown.flatMap(({ input, source }) =>
    source === "text" ? [input] : []
  ),
]);

/**
 * The bodies that the sweeps read: every text, thread mail and exact input of the section
 * fixtures, the bodies of the nested cases, the plain text of the client cases, the text inputs
 * of the Markdown cases, and the multi-line literals of the test and fixture files, each once.
 */
export const allBodies = () => [
  ...new Set([
    ...sectionCases.flatMap(caseBodies),
    ...textInputs,
    ...testBodies(),
  ]),
];
