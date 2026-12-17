import { expect, test } from "vitest";

import { isMobileClientLine, withoutClosing } from "../src/index.ts";
import { cases } from "./closings.fixture.ts";
import { describeSections } from "./sections.test-utils.ts";

describeSections("closings", cases);

test("a preview without its closing keeps postscripts", () => {
  expect({
    plain: withoutClosing("Done.\n\nBest regards\nAda"),
    postscript: withoutClosing("Done.\n\nBest regards\nAda\nPS: Tomorrow."),
  }).toStrictEqual({ plain: "Done.", postscript: "Done.\n\nPS: Tomorrow." });
});

test.each([
  ["original", "Done.\n\nBest regards\nAda", "Done."],
  [
    "invariant Dutch closing",
    "Klaar.\n\nMet vriendelijke groet\nAda",
    "Klaar.",
  ],
  ["invariant named closing", "Fertig.\n\nViele Grüße, Ada", "Fertig."],
  [
    "counterexample thanks above a name",
    "Done.\n\nThanks\nAda",
    "Done.\n\nThanks\nAda",
  ],
])("a preview closing in every language: %s", (_, text, preview) => {
  expect(withoutClosing(text)).toBe(preview);
});

test.each([
  "Order #4567",
  "Bestellung 4567",
  "Ticket 4567",
  "https://meet.google.com/abc-defg-hij",
  "Can we reschedule?",
])("a preview keeps its closing above %j", (tail) => {
  const text = `Done.\nBest regards\nAda\n${tail}`;

  expect(withoutClosing(text)).toBe(text);
});

test("a mobile client line needs a device at its end", () => {
  expect({
    device: isMobileClientLine("Sent from my iPhone"),
    sentence: isMobileClientLine("Sent from my iPhone while travelling"),
  }).toStrictEqual({ device: true, sentence: false });
});
