import { describe, expect, test } from "vitest";

import {
  ada,
  chunked,
  failures,
  nestedChecks,
  sectionChecks,
} from "./invariants.test-utils.ts";
import { pick, sweepGenerator } from "./random.test-utils.ts";

const historyPool = [
  "",
  "",
  "The valve is fixed.",
  "Is Friday fine?",
  "Kind regards",
  "Ada Lind",
  "Quarry Tools",
  "+49 211 555 0147",
  ada,
  "-- ",
  "________________________________",
  "-----Original Message-----",
  "---------- Forwarded message ---------",
  "From: Ada Lind <ada.lind@quarry.example>",
  "**Von:** Pip Ward <pip@harbor.example>",
  "Sent: Tuesday, 4 March 2025 09:12",
  "**Gesendet:** Dienstag, 4. März 2025 09:12",
  "To: Kiln Desk <desk@kiln.example>;",
  "Subject: RE: Valve",
  "**Betreff:** WG: Valve",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "Am 04.03.2025 um 09:12 schrieb Ada Lind:",
  "> On Mon, 3 Mar 2025 at 17:01, Ada Lind <ada.lind@quarry.example> wrote:",
  "> Is the valve fixed?",
  ">",
  "> Kind regards",
  "> Pip Ward",
  ">> The first mail.",
  ">> -- ",
  ">> Ada Lind",
  ">>> Deeper still.",
  "> > Spaced markers.",
  "> From: Pip Ward <pip@harbor.example>",
  "> Sent: Monday, 3 March 2025 17:01",
  "> Subject: Valve",
  "Sent from my iPhone",
];

const historyBodiesOf = () => {
  const draw = sweepGenerator(11);

  return Array.from({ length: 1500 }, () => {
    const rows = Array.from({ length: 1 + Math.floor(draw() * 30) }, () =>
      pick(draw, historyPool)
    );

    const ending = pick(draw, ["\n", "\n", "\n", "\r\n", "\r"]);

    return `${rows.join(ending)}${draw() < 0.7 ? ending : ""}`;
  });
};

const meetingPool = [
  "",
  "",
  "The valve is fixed.",
  "Kind regards",
  "Ada Lind",
  "Quarry Tools",
  "+49 211 555 0147",
  ada,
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

const meetingBodiesOf = () => {
  const draw = sweepGenerator(7);

  return Array.from({ length: 600 }, () => {
    const rows = Array.from({ length: 1 + Math.floor(draw() * 14) }, () =>
      pick(draw, meetingPool)
    );

    const joined = rows.join(draw() < 0.1 ? "\r\n" : "\n");

    return `${joined}${draw() < 0.7 ? "\n" : ""}`;
  });
};

describe("generated bodies", () => {
  test.each(chunked(historyBodiesOf(), 100))(
    "of history rows from %i to %i keep their sections and nest without gaps",
    (_, _last, chunk) => {
      expect(failures(chunk, nestedChecks)).toStrictEqual([]);
    }
  );

  test.each(chunked(meetingBodiesOf(), 200))(
    "around meeting blocks from %i to %i parse into sections that all hold text",
    (_, _last, chunk) => {
      expect(failures(chunk, sectionChecks)).toStrictEqual([]);
    }
  );
});
