import assert from "node:assert/strict";

import { test } from "vitest";

import { footerOptions } from "../src/footer-boundaries.ts";
import {
  createMailThreads,
  markQuotedLegalFooter,
  parseEmailBody,
  withoutClosing,
  isForwardHeader,
  isMobileClientLine,
} from "../src/index.ts";
import type { SectionKind } from "../src/index.ts";

test("preview closing keeps personal text, postscripts and meeting links", () => {
  assert.equal(withoutClosing("Done.\n\nBest regards\nAda"), "Done.");
  assert.equal(
    withoutClosing("Done.\n\nBest regards\nAda\nPS: Tomorrow."),
    "Done.\n\nPS: Tomorrow."
  );

  for (const tail of [
    "Order #4567",
    "https://meet.google.com/abc-defg-hij",
    "Can we reschedule?",
  ]) {
    const text = `Done.\nBest regards\nAda\n${tail}`;
    assert.equal(withoutClosing(text), text);
  }

  assert.ok(isMobileClientLine("Sent from my iPhone"));
  assert.ok(!isMobileClientLine("Sent from my iPhone while travelling"));
});

test("forward headers and explicit forwarding banners are distinguishable", () => {
  const header =
    "From: Alex <alex@example.test>\nSent: Monday\nSubject: Booking\n\nSee you soon.";

  const message = `FYI\n\n${header}`;

  const [forward] = parseEmailBody(message).children.flatMap(
    (p) => p.quoted ?? []
  );

  assert.ok(forward);
  assert.ok(isForwardHeader(message, { ...forward, kind: "forward" }));
  assert.ok(!isForwardHeader(message, { ...forward, kind: "history" }));
  assert.ok(
    !isForwardHeader(message.replace("From:", "-----"), {
      ...forward,
      kind: "forward",
    })
  );
});

test("only repeated contacts join a quoted privacy footer", () => {
  const repeated = "Phone: +44 12345678";

  const lines = [
    "From: Robin",
    "-- ",
    "New answer",
    repeated,
    "Phone: +49 98765432",
    "",
    "Privacy notice",
    "",
    "We process personal data to answer your request.",
    "PS: See below.",
    "Privacy notice",
    "We process personal data for billing.",
  ];

  const thread = createMailThreads([
    { id: "a", body: repeated, author: "Alex" },
    { id: "b", body: lines.join("\n"), author: "Robin" },
  ]).get("b");

  assert.ok(thread);

  const kinds: SectionKind[] = lines.map(() => "message");
  markQuotedLegalFooter(lines, kinds, 0, thread);
  assert.deepEqual(
    kinds.flatMap((kind, i) => (kind === "signature" ? [i] : [])),
    [3, 5, 6, 7, 8]
  );
});

test("register extension needs a closed company block and stops at prose", () => {
  const extend = footerOptions({}).contactExtensionEnd;
  assert.ok(extend);

  const lines = [
    "-----",
    "Sample GmbH",
    "Amtsgericht Berlin HRB 42",
    "Geschäftsführer: Dr. Alex Beispiel ·",
    "Dr. Kim Beispiel",
    "-----",
    "",
    "Please refer to our privacy policy.",
    "Please reply.",
  ];

  const kinds: SectionKind[] = lines.map(() => "message");
  assert.equal(extend(lines, 0, kinds), 8);
  assert.equal(extend(lines, 1, kinds), undefined);
  assert.equal(extend(lines.slice(0, 5), 0, kinds), 0);

  for (const index of [1, 2, 4]) {
    assert.equal(extend(lines.with(index, "I agree."), 0, kinds), 0);
  }

  assert.equal(extend(lines, 0, kinds.with(3, "quote")), 0);
  assert.equal(extend(lines, 0, kinds.with(6, "quote")), 6);
});

test("protected notice examples and adapter vetoes keep text visible", () => {
  const body =
    "Status.\n\nAutomated message. Do not reply.\n\n*** Confidential email for the intended recipient. Notify the sender in case of error. ***";

  assert.equal(parseEmailBody(body).children.at(-1)?.type, "signature");

  for (const options of [
    { protectedLines: [[4, 5] as const] },
    { canSplit: () => false },
  ]) {
    const { children } = parseEmailBody(body, options);
    assert.deepEqual(
      children.map((part) => part.type),
      ["message"]
    );
  }
});
