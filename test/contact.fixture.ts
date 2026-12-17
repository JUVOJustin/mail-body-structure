import assert from "node:assert/strict";

import {
  createMailThreads,
  authoredSections,
  compactMailText as compactText,
  parseEmailBody,
} from "../src/index.ts";
import type { MailSection } from "../src/index.ts";
import { assertLosslessSections } from "./matrix.test-utils.ts";

export const intro = "Die Freigabe steht noch aus.";
const signoff = "Viele Grüße";
export const sender = "Mira Beispiel";
export const senderMailbox = "mira@example.test";
export const senderSite = "www.example.test";
export const company = "Beispiel Systeme GmbH";
export const address = [company, "Mühlweg 7", "12345 Teststadt"];
export const legalNumber = "Amtsgericht Teststadt, HRB 1234";
export const rule = "\\----------------------------------------";

export const terms = [
  "*Bitte beachten Sie unsere [Geschäftsbedingungen](https://example.test/agb) und [Datenschutzerklärung](https://example.test/privacy).*",
  "**Please refer to our [terms and conditions](https://example.test/terms) and [Privacy Policy](https://example.test/privacy).**",
].join("\n");

export const marketing = [
  "Neuigkeiten finden Sie in unserem [Newsletter](https://example.test/news).",
  "[Hier entlang](https://example.test/news) zum Newsletter.",
  "Unser Kongress findet vom 3. bis 5. Juni 2027 statt.",
  "Besuchen Sie uns:",
  "[![Foto](https://example.test/a.png)](https://example.test/social) [![Profil](https://example.test/b.png)](https://example.test/social)",
].join("\n\n");

export const defaultContactRows = [
  address.join("\n"),
  "Tel. +49 30 5550101",
  senderMailbox,
  senderSite,
];

export const legalBlock = ({
  directors = ["Geschäftsführer: Dr. Mira Beispiel, Jonas Muster"],
  fields = [legalNumber, "Sitz Teststadt"],
}: {
  directors?: readonly string[];
  fields?: readonly string[];
} = {}) => [rule, `**${company}**`, ...fields, ...directors, rule].join("\n");

export const contact = (
  rows: readonly string[] = defaultContactRows,
  join = "\n\n"
) => [signoff, sender, ...rows].join(join);

export const messageWithFooter = (
  footer: string,
  rows: readonly string[] = defaultContactRows,
  join = "\n\n"
) => [intro, contact(rows, join), footer].join("\n\n");

const normalize = (value: string) => value.replaceAll("\r\n", "\n");

const sectionText = (sections: readonly MailSection[]) =>
  sections
    .flatMap(({ value }) => {
      const text = normalize(value).trim();

      return text ? [text] : [];
    })
    .join("\n\n");

const authoredText = (body: string, sections: readonly MailSection[]) =>
  sectionText(
    authoredSections(body, sections).filter(({ type }) => type === "message")
  );

const threadOf = (body: string) => {
  const thread = createMailThreads([
    {
      author: sender,
      body,
      from: senderMailbox,
      id: "synthetic",
    },
  ]).get("synthetic");

  assert.ok(thread);

  return thread;
};

export const renderPaths = (body: string) => {
  const thread = threadOf(body);
  const { children: sections } = parseEmailBody(body, { thread });

  assertLosslessSections(body, sections);
  const visibleSections = sections.filter(({ type }) => type === "message");
  const hiddenSections = sections.filter(({ type }) => type !== "message");

  return {
    authored: authoredText(body, sections),
    compact: compactText(body, sections),
    details: sectionText(hiddenSections),
    sections,
    visible: sectionText(visibleSections),
  };
};

export const expectFoldedFooter = (body: string, hidden: readonly string[]) => {
  const rendered = renderPaths(body);

  assert.equal(rendered.visible, intro);
  assert.ok(rendered.details.length > 0, "expected a signature disclosure");
  assert.ok(
    rendered.sections.some(({ type }) => type === "signature"),
    "expected a signature section"
  );
  assert.ok(rendered.visible.includes(intro));

  const last = rendered.sections.findLast(
    ({ value }) => value.trim().length > 0
  );

  assert.ok(last, "expected a last section");
  assert.notEqual(last.type, "message", "expected a folded section at the end");

  for (const phrase of hidden) {
    assert.ok(
      !rendered.visible.includes(phrase),
      `visible text leaked ${phrase}`
    );
    assert.ok(
      rendered.details.includes(phrase),
      `disclosure dropped ${phrase}`
    );
  }
};

export const expectFullyVisible = (body: string) => {
  const rendered = renderPaths(body);

  assert.equal(rendered.visible, body);
  assert.equal(rendered.details, "");
  assert.equal(rendered.compact ?? body, body);
  assert.equal(rendered.authored, body);
};

export const expectVisibleContent = (
  body: string,
  phrases: readonly string[]
) => {
  const rendered = renderPaths(body);

  for (const phrase of phrases) {
    assert.ok(
      rendered.visible.includes(phrase),
      `visible text dropped ${phrase}`
    );
    assert.ok(
      !rendered.details.includes(phrase),
      `disclosure swallowed ${phrase}`
    );
    assert.ok(
      (rendered.compact ?? body).includes(phrase),
      `compact read dropped ${phrase}`
    );
    assert.ok(
      rendered.authored.includes(phrase),
      `authored read dropped ${phrase}`
    );
  }

  return rendered;
};
