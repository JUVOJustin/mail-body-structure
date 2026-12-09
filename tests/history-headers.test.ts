import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";

const kinds = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

const answer = "Danke, passt so.\n\n";
const history = "Sehr geehrte Frau Brandt,\n\ndie Rechnung 4711 ist beglichen.";

test.each([
  "Am Freitag, 6. Juni 2025 um 12:51:37 MESZ hat Nordlicht Studio \\<post@nordlicht.example\\> Folgendes geschrieben:",
  "Am Dienstag, 10. Februar 2026 um 19:40:15 MEZ hat Ida Brandt <ida@brandt.example> geschrieben:",
  "Ida Brandt \\<ida@brandt.example\\> hat am 17.06.2024 16:07 CEST geschrieben:",
  "ida@brandt.example hat am Ida Brandt 23. September bei 11:09 geschrieben:",
  "Op 3 mrt. 2026 om 09:12 schreef Ida Brandt <ida@brandt.example>:",
  "El mar, 3 mar 2026 a las 9:12, Ida Brandt (<ida@brandt.example>) escribió:",
  "Il giorno mar 3 mar 2026 alle ore 09:12 Ida Brandt <ida@brandt.example> ha scritto:",
  "Em ter., 3 de mar. de 2026 às 09:12, Ida Brandt <ida@brandt.example> escreveu:",
])("a webmail attribution starts the history: %s", (line) => {
  expect(kinds(`${answer}${line}\n\n${history}`)).toEqual([
    ["message", answer],
    ["quote", `${line}\n\n${history}`],
  ]);

  const quotedHistory = `> ${line}\n> \n> ${history.replaceAll("\n", "\n> ")}`;
  expect(kinds(`${answer}${quotedHistory}`)).toEqual([
    ["message", answer],
    ["quote", quotedHistory],
  ]);
});

test.each([
  "Am Montag hat Ida mir geschrieben:",
  "Dazu hat sie am Ende Folgendes geschrieben:",
  "Er hat am Telefon gesagt, er hätte geschrieben:",
  "Am Montag hat Team 2 geschrieben:",
  "Mira hat am 3. Mai geschrieben:",
  "Mira hat am 3. Mai um 10:00 geschrieben:",
  "El equipo 2 escribió:",
  "On Monday, team 2 wrote:",
  "Am 12.03.2025 um 14:30 schrieb mir Ihr Kollege, dass folgendes offen ist:",
  "On 12.03.2025 at 14:30 the system wrote:",
  "Le 12/03/2025 à 14:30, le client a écrit :",
  "Op 12-03-2025 om 14:30 schreef de klant:",
])("prose that mentions writing stays authored: %s", (line) => {
  const source = `${answer}${line}\nBitte heute freigeben.`;
  expect(kinds(source)).toEqual([["message", source]]);
});

test("an authored form with sender and dispatch labels stays authored", () => {
  const source = `${answer}Absender: Lager\nGesendet am: noch offen\nBitte heute freigeben.`;
  expect(kinds(source)).toEqual([["message", source]]);
});

test.each(["Empfänger", "Bis"])(
  "the header label %s is read up to a forward subject after it",
  (label) => {
    const source = `${answer}Von: Support <support@agency.example>\nGesendet: Donnerstag, 5. März 2026 13:23\n${label}: Ida Brandt\nBetreff: WG: Export\n\n${history}`;
    expect(kinds(source)).toEqual([["message", source]]);
  }
);

test.each([
  [
    "**Absender: **Support [support@agency.example](<mailto:support@agency.example>)",
    " **Gesendet am: **22.01.2026 11:50:47",
    " **Betreff: **RE: Export",
    " **Empfänger: **Brandt, Ida [ida@brandt.example](<mailto:ida@brandt.example>)",
  ],
  [
    " **Von:** Support \\<support@agency.example\\>",
    " **Gesendet:** Donnerstag, 05. März 2026 13:23",
    " **Bis:** Ida Brandt \\<ida@brandt.example\\>",
    " **Cc:** Ole Brandt \\<ole@brandt.example\\>",
    " **Betreff:** AW: Export",
  ],
])("an Outlook header with uncommon labels starts the history", (...header) => {
  const block = `${header.join("\n")}\n\n${history}`;
  expect(kinds(`${answer}${block}`)).toEqual([
    ["message", answer],
    ["quote", block],
  ]);
});

const outgoing = [
  "Guten Morgen Ida,",
  "",
  "der Export läuft wieder, wir haben den Filter angepasst.",
  "",
  "Ich bin heute bis 17 Uhr erreichbar.",
  "",
  "Viele Grüße",
  "Tom",
].join("\n");

const threadFor = (current: string) =>
  createMailThreads([
    {
      author: "Tom Support",
      body: outgoing,
      from: "support@agency.example",
      id: "outgoing",
    },
    {
      author: "Ida Brandt",
      body: current,
      from: "ida@brandt.example",
      id: "current",
    },
  ]).get("current");

const header = [
  "**Von:** Support \\<support@agency.example\\>",
  " **Gesendet:** Dienstag, 14. Juli 2026 08:13",
  " **An:** Ida Brandt \\<ida@brandt.example\\>",
  " **Betreff:** RE: Export",
].join("\n");

const reply = "Danke dir, klappt jetzt!\n\nIda\n\n";

const historyParts = (current: string) => {
  const thread = threadFor(current);
  const parts = kinds(current, { thread });
  const firstQuote = parts.findIndex(([kind]) => kind === "quote");

  return { firstQuote, parts };
};

test("a flattened preview of the quoted mail after an Outlook header stays in the history", () => {
  const preview =
    "Guten Morgen Ida, der Export läuft wieder, wir haben den Filter angepasst. Ich bin heute bis 17 Uhr erreichbar.";

  const current = `${reply}${header}\n\n${preview}\n\n${outgoing}`;
  const { firstQuote, parts } = historyParts(current);

  expect(parts.slice(firstQuote).map(([kind]) => kind)).toEqual(["quote"]);
  expect(
    parts
      .slice(0, firstQuote)
      .map(([, value]) => value)
      .join("")
  ).toBe(reply);
});

test("a preview line with an added sentence stays authored", () => {
  const added = "Bitte storniert die Überweisung sofort.";

  const preview = `${outgoing.replaceAll(/\n+/gu, " ")} ${added}`;
  const current = `${reply}${header}\n\n${preview}\n\n${outgoing}`;
  const { parts } = historyParts(current);

  expect(
    parts
      .filter(([kind]) => kind === "message")
      .map(([, value]) => value)
      .join("")
  ).toContain(added);
  expect(parts.at(-1)?.[0]).toBe("quote");
});

test("a preview may name a field label that the quoted card leaves out", () => {
  const signed = `${outgoing}\n\ntom@agency.example`;
  const preview = `${outgoing.replaceAll(/\n+/gu, " ")} E-Mail: tom@agency.example`;
  const current = `${reply}${header}\n\n${preview}\n\n${signed}`;

  const thread = createMailThreads([
    { author: "Tom", body: signed, from: "support@agency.example", id: "1" },
    { author: "Ida", body: current, from: "ida@brandt.example", id: "2" },
  ]).get("2");

  expect(kinds(current, { thread })).toEqual([
    ["message", reply],
    ["quote", `${header}\n\n${preview}\n\n${signed}`],
  ]);
});

test("images inside a quoted Outlook mail stay in the history", () => {
  const quotedCopy = outgoing.replace(
    "\n\nIch bin",
    "\n\n![image001.png](cid:image001.png@01DA)\n\nIch bin"
  );

  const current = `${reply}${header}\n\n${quotedCopy}\n\n![image002.png](cid:image002.png@01DA)`;
  const { firstQuote, parts } = historyParts(current);

  expect(parts.slice(firstQuote).map(([kind]) => kind)).toEqual(["quote"]);
});

test("an inline answer in a quoted Outlook mail keeps its own screenshot", () => {
  const answered = outgoing.replace(
    "angepasst.\n\n",
    "angepasst.\n\nBei mir fehlt noch die Spalte Lagerort, siehe Bild:\n\n![shot.png](cid:shot.png@01DA)\n\n"
  );

  const current = `${reply}${header}\n\n${answered}`;

  const authored = kinds(current, { thread: threadFor(current) })
    .filter(([kind]) => kind === "message")
    .map(([, value]) => value)
    .join("");

  expect(authored).toContain("Spalte Lagerort");
  expect(authored).toContain("![shot.png]");
});
