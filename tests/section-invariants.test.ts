import { expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { testBodies } from "./bodies.ts";

const from = "ada.lind@quarry.example";

const variants: ParseOptions[] = [
  {},
  { from },
  { layout: false },
  { from, layout: false },
];

// Sections cover the body without gaps, none is empty, and every signature holds text.
const violations = (body: string) =>
  variants.flatMap((options) => {
    const { children } = parseEmailBody(body, options);
    const found: string[] = [];
    let at = 0;

    for (const section of children) {
      if (
        section.start !== at ||
        section.value !== body.slice(at, section.end)
      ) {
        found.push("gap");
      }

      if (section.end === section.start && body.length > 0) {
        found.push("empty section");
      }

      if (section.type === "signature" && !section.value.trim()) {
        found.push("blank signature");
      }

      at = section.end;
    }

    const html = renderMailBody(
      parseMailBody({ format: "text", value: body }, options),
      { format: "html" }
    );

    if (/<div class="moz-signature">\s*<\/div>/u.test(html)) {
      found.push("empty signature element");
    }

    return found.map((problem) => `${problem} ${JSON.stringify(options)}`);
  });

test(
  "the bodies of the other tests parse into sections that all hold text",
  { timeout: 20_000 },
  () => {
    const bodies = testBodies();

    expect(bodies.length).toBeGreaterThan(200);

    for (const body of bodies) {
      expect(violations(body), JSON.stringify(body)).toEqual([]);
    }
  }
);

// Rows around signatures and meeting invitations, which once left blank signature sections.
const pool = [
  "",
  "",
  "The valve is fixed.",
  "Kind regards",
  "Ada Lind",
  "Quarry Tools",
  "+49 211 555 0147",
  from,
  "-- ",
  "--",
  "Meeting ID: 123 456 789",
  "Join Zoom Meeting",
  "https://us02web.zoom.us/j/8551234",
  "https://teams.microsoft.com/l/meetup-join/19%3a0",
  "Microsoft Teams meeting",
  "____________________",
  "> Is the valve fixed?",
  "Managing director: Ada Lind",
  "Register court: Northport HRB 1234",
];

test.each([
  "--\nhttps://teams.microsoft.com/l/meetup-join/19%3a0\n____________________\n",
  "Thanks.\n\n-- \nAda Lind\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n____\n",
  "Thanks.\n\n-- \nAda Lind\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n____\n\n\n",
])("a meeting block at the end leaves no blank signature: %j", (body) => {
  expect(violations(body)).toEqual([]);
});

test("generated bodies around meeting blocks parse into sections that all hold text", () => {
  let seed = 7;

  const random = () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;

    return seed / 2_147_483_648;
  };

  for (let k = 0; k < 600; k += 1) {
    const rows = Array.from(
      { length: 1 + Math.floor(random() * 14) },
      () => pool[Math.floor(random() * pool.length)]
    );

    const body = `${rows.join(random() < 0.1 ? "\r\n" : "\n")}${random() < 0.7 ? "\n" : ""}`;

    expect(violations(body), JSON.stringify(body)).toEqual([]);
  }
});
