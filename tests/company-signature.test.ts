import { expect, test } from "vitest";

import { parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";

const sections = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

// Text outside every signature section, whatever its evidence.
const authored = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter(({ type }) => type === "message")
    .map(({ value }) => value)
    .join("");

const sender = "l.vogel@hafenwerk.example";
const request = "Bitte prüfen Sie den Export.\n\n";

const card = [
  "Mit freundlichen Grüßen",
  "",
  "Lena Vogel",
  " Projektleitung IT",
  "",
  "![logo.png](cid:logo)",
  "",
  "Hafenwerk GmbH &amp; Co. KG",
  "",
  "Kaistraße 12",
  "",
  "D-21107 Hamburg/Wilhelmsburg",
  "",
  "Germany",
  "",
  " [www.hafenwerk.example](<https://www.hafenwerk.example/>)",
  "",
  "Fon: +49 40 5550 1010",
  "",
  ` [${sender}](<mailto:${sender}>)`,
  "",
].join("\n");

const legalBlock = [
  "------------------------------------------------------------",
  " **Hafenwerk GmbH &amp; Co. KG**",
  " Kommanditgesellschaft Sitz Hamburg, Amtsgericht Hamburg, HRA 12345",
  " Geschäftsführer: Max Beispiel, Erika Muster",
  "",
].join("\n");

const terms = [
  "-- ",
  "",
  " ------------------------------------------------------------",
  "",
  "*Bitte beachten Sie unsere* [*Allgemeinen Verkaufsbedingungen*](<https://www.hafenwerk.example/agb>)",
  " *Please refer to our* [*Terms and Conditions of Sale*](<https://www.hafenwerk.example/terms>)",
].join("\n");

const history =
  "\n\nVon: Support <support@agency.example>\nGesendet: Montag, 2. März 2026 10:00\nAn: Lena Vogel\nBetreff: Export\n\nDer Export ist fertig.";

test.each([
  ["", sender],
  [history, sender],
])(
  "a postal card, a ruled legal block and delimited terms form one signature",
  (after, from) => {
    const source = `${request}${card}\n${legalBlock}\n${terms}${after}`;
    const parts = sections(source, { from });
    const firstQuote = parts.findIndex(([kind]) => kind === "quote");
    const own = firstQuote === -1 ? parts : parts.slice(0, firstQuote);

    expect(own[0]).toEqual(["message", request]);
    expect(own.slice(1).every(([kind]) => kind === "signature")).toBe(true);
    expect(authored(source, { from })).toBe(request);
  }
);

test("a ruled legal block joins the card when an extension stops at its rule", () => {
  const source = `${request}${card}\n${legalBlock}\n${terms}${history}`;

  const options: ParseOptions = {
    contactExtensionEnd: (lines, start) =>
      /^-{5,}$/u.test(lines[start].trim()) ? start : undefined,
    from: sender,
  };

  expect(authored(source, options)).toBe(request);
});

test("a request after a ruled card stays authored", () => {
  const source = `${request}${card}\n------------------------------\nBitte rufen Sie mich morgen an.`;
  expect(authored(source, { from: sender })).toContain(
    "Bitte rufen Sie mich morgen an."
  );
});

test.each([
  "PS: Ich schicke die vertrauliche Datei separat an den Empfänger.",
  "Können Sie die vertrauliche Preisliste an den Empfänger senden?",
  "Bitte leiten Sie die Unterlagen an die Geschäftsführung weiter?",
  "Please send the confidential report to the recipient today.",
  "Bitte den vertraulichen Bericht an den Empfänger senden.",
  "Veuillez transmettre le dossier confidentiel au destinataire.",
])(
  "authored text after a card that mentions a notice stays visible: %s",
  (note) => {
    const source = `${request}${card}\n${note}`;
    expect(authored(source, { from: sender })).toContain(note);
  }
);

test("a postal line keeps the sender card open until its contacts", () => {
  const source = `${request}${card}`;
  expect(sections(source, { from: sender })).toEqual([
    ["message", request],
    ["signature", card],
  ]);
});

const branch = [
  "Viele Grüße",
  "",
  "Ole Hansen",
  "",
  "Nordlicht Daten GmbH",
  "",
  "Ole Hansen // Backoffice",
  "",
  "Standort Küste",
  "",
  "Deichweg 2 // 25813 Husum",
  "",
  "+49 4841 000 0000 // o.hansen@nordlicht.example // https://nordlicht.example",
  "",
].join("\n");

const footer = [
  "*Zentrale*",
  "",
  "Werftstraße 27 // 24103 Kiel",
  "",
  "Vertretungsberechtigte Geschäftsführer:",
  "",
  "Anna Beispiel // Bert Muster",
  "",
  "Amtsgericht Kiel // HRB 54321 // USt-ID DE 123 456 789",
  "",
  " [![social](cid:fb)](<https://social.example/nordlicht>) [![social](cid:in)](<https://network.example/nordlicht>)",
  "",
  "![nordlicht_signatur.png](cid:sig)",
  "",
  "Die Informationen zur Datenverarbeitung im Rahmen unserer Geschäftstätigkeit finden Sie in unseren [Datenschutzhinweisen](<https://nordlicht.example/datenschutz>).",
  "",
  "#teamDu ist eine Initiative, um Kollegen und Partnern das Du anzubieten. Details unter [Team Du](<https://teamdu.example/>)",
  "",
].join("\n");

test("a long legal footer after a branch card joins the signature", () => {
  const source = `Vielen Dank für die Info.\n\n${branch}${footer}\nAm 3. März 2026 um 09:12 schrieb Support <support@agency.example>:\n\n> Die Rechnung ist da.`;

  expect(authored(source, { from: "o.hansen@nordlicht.example" })).toBe(
    "Vielen Dank für die Info.\n\n"
  );
});

const labelled = [
  "Best,",
  "",
  "Jonas Berg",
  "",
  "COO",
  "",
  "Mobil: +49 170 0000 0000",
  "",
  "E-Mail: jonas@bergsoft.example",
  "",
  "Website: www.bergsoft.example",
  "",
  "LinkedIn: Zum LinkedIn Profil",
  "",
  "Bergsoft GmbH | Ringstraße 5 | 10115 Berlin",
  "",
  "______________________________",
  "",
  "Diese E-Mail kann vertrauliche und/oder rechtlich geschützte Informationen enthalten. Wenn Sie nicht der richtige Adressat sind, informieren Sie bitte sofort den Absender und vernichten Sie diese E-Mail.",
  "",
  "This e-mail may contain confidential and/or privileged information. If you are not the intended recipient, please notify the sender immediately and destroy this e-mail.",
].join("\n");

test("a labelled card keeps its company line and confidentiality notice", () => {
  const source = `Thanks, that works.\n\n${labelled}`;

  expect(authored(source, { from: "jonas@bergsoft.example" })).toBe(
    "Thanks, that works.\n\n"
  );
});

test.each([
  [
    "authored text after a lone rule",
    "------------------------------\n\nRufen Sie mich morgen an?",
    false,
  ],
  ["a lone rule before the history", "------------------------------", true],
])("%s decides the tail by what follows the rule", (_, after, hidden) => {
  const source = `${request}${card}\n${after}\n\nOn Monday, Tom wrote:\n> Der Export ist fertig.`;
  const visible = authored(source, { from: sender });

  expect(visible.includes("------")).toBe(!hidden);
});

test("a closing card without the sender stays visible before authored text", () => {
  const plain = [
    "Viele Grüße",
    "Mira Linden",
    "Field Engineer",
    "mira@prism.example",
    "Phone: +1 (202) 555-0147",
  ].join("\n");

  const note = "Rufen Sie mich bitte morgen an.";
  const source = `${request}${plain}\n\n${note}`;
  expect(authored(source)).toContain(plain);
  expect(authored(source)).toContain(note);
});

test("a forwarded heading below a card ends the search for a signature", () => {
  const source = `${request}${card}\n---------- Forwarded message ---------\n${card}`;
  expect(authored(source, { from: sender })).toBe(source);
});

test("an extension can carry a confirmed card past its last contact", () => {
  const notice = "Ein interner Vermerk ohne Kontaktdaten";
  const source = `${request}${card}${notice}\n`;
  const at = source.split("\n").indexOf(notice);

  const options: ParseOptions = {
    contactExtensionEnd: (_, start) => (start === at ? at + 1 : undefined),
    from: sender,
  };

  expect(authored(source, options)).toBe(request);
});
