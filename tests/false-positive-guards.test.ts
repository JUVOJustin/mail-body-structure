import { expect, test } from "vitest";

import { parseEmailBody } from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";

const parts = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

const authored = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter(({ type }) => type === "message")
    .map(({ value }) => value)
    .join("");

const kinds = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type }) => type);

const history = "\n\nDer Export ist fertig.\n\nViele Grüße\nTom";

// Lead-ins: a sentence before an author's own "…wrote:" line is not a wrapped attribution.
test.each([
  [
    "On another note, we need the fix deployed by Friday.",
    "Here is what the client wrote:",
  ],
  ["Am besten rufen Sie Herrn Falk heute noch an.", "Er schrieb mir gestern:"],
  ["Le client attend une réponse avant vendredi.", "Voici ce qu'il a écrit :"],
])("a sentence before a quoted lead-in stays authored: %s", (first, second) => {
  const source = `${first}\n${second}\n> The export is broken.`;
  expect(authored(source)).toContain(first);
});

test("a wrapped attribution that breaks after the mailbox still starts the history", () => {
  const source =
    "Passt.\n\nOn Mon, Mar 2, 2026 at 10:00 AM Iris Nord <iris@example.org>\nwrote:\n> Is the gauge ready?";

  expect(kinds(source)).toEqual(["message", "quote"]);
});

// Forms that reuse mail header labels stay authored in every language.
test.each([
  [
    "de",
    "bitte folgende Umbuchung vornehmen:\nVon: Lager Hamburg\nAn: Lager Berlin\nDatum: 12.05.2026\nMenge: 40 Paletten\nBitte bestätigen Sie mir das bis morgen.",
  ],
  [
    "en",
    "Please book this transfer:\nFrom: London\nTo: Paris\nDate: 12 May 2026\nPlease confirm by tomorrow.",
  ],
  [
    "en times",
    "Our shift plan:\nFrom: 10:00\nTo: 12:00\nDate: tomorrow\nCan you cover it?",
  ],
  [
    "fr",
    "Merci de réserver ce transfert :\nDe : Lyon\nÀ : Paris\nDate : 12/05/2026\nMerci de confirmer.",
  ],
  [
    "nl",
    "Graag deze overboeking:\nVan: Magazijn Utrecht\nAan: Magazijn Gent\nDatum: 12-05-2026\nGraag bevestigen.",
  ],
  [
    "es",
    "Por favor reservad este traslado:\nDe: Madrid\nPara: Sevilla\nFecha: 12/05/2026\nConfirmad por favor.",
  ],
])("a filled-in form stays authored (%s)", (_, form) => {
  const source = `Hallo,\n\n${form}`;
  expect(kinds(source)).toEqual(["message"]);
});

// Real Outlook headers name a mailbox or a subject, in any client language.
test.each([
  [
    "es",
    "De: Soporte <soporte@agency.example>\nEnviado el: lunes, 2 de marzo de 2026 10:00\nPara: Ida Brandt\nAsunto: RE: Exportación",
  ],
  [
    "pt-br",
    "De: Suporte <suporte@agency.example>\nEnviada em: segunda-feira, 2 de março de 2026 10:00\nPara: Ida Brandt\nAssunto: RE: Exportação",
  ],
  [
    "it",
    "Da: Supporto <supporto@agency.example>\nInviato: lunedì 2 marzo 2026 10:00\nA: Ida Brandt\nOggetto: R: Esportazione",
  ],
  [
    "nl",
    "Van: Support <support@agency.example>\nVerzonden: maandag 2 maart 2026 10:00\nAan: Ida Brandt\nOnderwerp: RE: Export",
  ],
  [
    "pl",
    "Od: Wsparcie <wsparcie@agency.example>\nWysłano: poniedziałek, 2 marca 2026 10:00\nDo: Ida Brandt\nTemat: RE: Eksport",
  ],
  [
    "sv",
    "Från: Support <support@agency.example>\nSkickat: den 2 mars 2026 10:00\nTill: Ida Brandt\nÄmne: SV: Export",
  ],
  [
    "subject without mailbox",
    "Von: Support\nGesendet: Montag, 2. März 2026 10:00\nAn: Ida Brandt\nBetreff: RE: Export",
  ],
])("an Outlook header starts the history (%s)", (_, header) => {
  const source = `Danke, passt.\n\n${header}${history}`;
  expect(kinds(source)).toEqual(["message", "quote"]);
});

test.each([
  ["es", "Asunto: RV: Exportación"],
  ["es", "Asunto: Reenv: Exportación"],
  ["it", "Oggetto: I: Esportazione"],
  ["pt", "Assunto: ENC: Exportação"],
  ["nl", "Onderwerp: Doorst: Export"],
])("a forwarded Outlook mail stays visible (%s)", (_, subject) => {
  const source = `Bitte übernehmen.\n\nDe: Soporte <soporte@agency.example>\nEnviado el: lunes, 2 de marzo de 2026 10:00\nPara: Ida Brandt\n${subject}${history}`;
  expect(kinds(source)).toEqual(["message"]);
});

const sender = "max@beispiel.example";
const card = `Viele Grüße\nMax Beispiel\n+49 30 1234567\n${sender}`;

test.each([
  "Geschäftsführer Meier möchte den Vertrag zum Monatsende kündigen.",
  "This message is intended as a reminder that the payment is due on Friday.",
  "Registered office hours change to 9 to 5 from next week.",
])("a sentence that starts like a legal field stays authored: %s", (line) => {
  const source = `Danke.\n\n${card}\n${line}`;
  expect(authored(source)).toContain(line);
});

test("a legal field with a label still joins the card", () => {
  const source = `Danke.\n\n${card}\nGeschäftsführer: Max Beispiel, Erika Muster\nAmtsgericht Berlin HRB 12345`;
  expect(parts(source).at(-1)?.[0]).toBe("signature");
  expect(authored(source)).toBe("Danke.\n\n");
});

test.each([
  "Bitte Rückruf heute noch",
  "Please call back today",
  "Merci de rappeler",
  "Graag terugbellen",
  "Por favor llamar hoy",
  "Per favore richiamare",
  "Dringend",
])("a request row inside a card keeps the card visible: %s", (row) => {
  const source = `Danke.\n\nViele Grüße\nMax Beispiel\n${row}\n+49 30 1234567\n${sender}`;
  expect(authored(source)).toContain(row);
});

test("two hyphens used as a divider before a question stay authored", () => {
  const source =
    "erste Frage: Wann kommt die Lieferung?\n--\nzweite Frage: Können Sie bitte die Rechnung korrigieren?\nDanke";

  expect(kinds(source)).toEqual(["message"]);
});

test("two hyphens before a card still delimit the signature", () => {
  const source = `Danke für die Lieferung.\n--\nMax Beispiel\nBeispiel GmbH\n+49 30 1234567`;
  expect(parts(source)).toEqual([
    ["message", "Danke für die Lieferung.\n"],
    ["signature", "--\nMax Beispiel\nBeispiel GmbH\n+49 30 1234567"],
  ]);
});

test("the standard delimiter with its space stays explicit, even before a question", () => {
  const source =
    "Danke für die Lieferung.\n-- \nMax Beispiel\nRückfragen? +49 30 1234567";

  expect(kinds(source)).toEqual(["message", "signature"]);
});

test.each([
  "Sent from my iPhone",
  "Get Outlook for Android",
  "Von meinem iPhone gesendet",
  "Gesendet von Outlook für iOS",
  "Envoyé de mon iPhone",
  "Verstuurd vanaf mijn iPhone",
  "Enviado desde mi iPhone",
  "Inviato da iPhone",
  "Enviado do meu iPhone",
])("a mobile client line is a signature: %s", (line) => {
  expect(parts(`Passt so.\n\n${line}`)).toEqual([
    ["message", "Passt so.\n\n"],
    ["signature", line],
  ]);
});

test("a sentence that only mentions a phone stays authored", () => {
  const source =
    "Passt so.\n\nSent from my iPhone while travelling, sorry for typos.";

  expect(kinds(source)).toEqual(["message"]);
});

const disclaimerCard = `Viele Grüße\nMax Beispiel\nBeispiel GmbH\n+49 30 1234567\n${sender}`;

test.each([
  [
    "nl",
    "Dit bericht is vertrouwelijk. Bent u niet de beoogde geadresseerde, verwijder het dan.",
  ],
  [
    "es",
    "Este mensaje es confidencial. Si lo ha recibido por error, elimínelo.",
  ],
  [
    "it",
    "Questo messaggio è riservato. Se lo avete ricevuto per errore, cancellatelo.",
  ],
  ["pt", "Esta mensagem é confidencial. Se a recebeu por engano, apague-a."],
])("a confidentiality notice after a card joins it (%s)", (_, notice) => {
  const source = `Danke.\n\n${disclaimerCard}\n\n${notice}\n\nOn Monday, Tom wrote:\n> Ready?`;
  expect(authored(source, { from: sender })).toBe("Danke.\n\n");
});

test.each([
  "Graag het vertrouwelijke rapport vandaag naar de ontvanger sturen.",
  "Por favor envíe el informe confidencial al destinatario hoy.",
  "Per favore inviate il rapporto riservato al destinatario oggi.",
  "Por favor envie o relatório confidencial ao destinatário hoje.",
])("a request that mentions confidentiality stays authored: %s", (note) => {
  const source = `Danke.\n\n${disclaimerCard}\n\n${note}\n\nOn Monday, Tom wrote:\n> Ready?`;
  expect(authored(source, { from: sender })).toContain(note);
});
