import { expect, test } from "vitest";

import { parseEmailBody } from "../src/index.ts";
import type { MailSection, ParseOptions } from "../src/index.ts";
import { shown } from "./authored.ts";

const tier = ({ type, signatureEvidence }: MailSection) => {
  if (type !== "signature") {
    return "";
  }

  if (signatureEvidence === "layout") {
    return "possible";
  }

  return signatureEvidence ?? "confirmed";
};

const parts = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map((section) => [
    section.type,
    tier(section),
    section.value,
  ]);

const kinds = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(({ type, value }) => [
    type,
    value,
  ]);

const hidden = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter((section) => !shown(section))
    .map(({ value }) => value)
    .join("");

// One card, eleven languages. Only the sentence and the sign-off change; the sign-off is
// deliberately one that no closing list would hold.
const cases = [
  [
    "German",
    "Die Lieferung ist heute angekommen und vollständig.",
    "Bis bald aus dem Norden",
    "Straße",
  ],
  [
    "English",
    "The delivery arrived today and nothing is missing.",
    "Cheers from the harbour",
    "Street",
  ],
  [
    "French",
    "La livraison est arrivée aujourd'hui et elle est complète.",
    "Bien à vous depuis Lyon",
    "Rue",
  ],
  [
    "Dutch",
    "De levering is vandaag aangekomen en alles is compleet.",
    "Groetjes uit het noorden",
    "Straat",
  ],
  [
    "Spanish",
    "La entrega ha llegado hoy y no falta nada.",
    "Un abrazo desde Sevilla",
    "Calle",
  ],
  [
    "Italian",
    "La consegna è arrivata oggi ed è completa.",
    "Un caro saluto da Torino",
    "Via",
  ],
  [
    "Portuguese",
    "A entrega chegou hoje e não falta nada.",
    "Um abraço do Porto",
    "Rua",
  ],
  [
    "Polish",
    "Dostawa dotarła dzisiaj i niczego nie brakuje.",
    "Serdeczności z Gdańska",
    "Ulica",
  ],
  [
    "Czech",
    "Zásilka dnes dorazila a nic v ní nechybí.",
    "Zdravím z Brna",
    "Ulice",
  ],
  [
    "Swedish",
    "Leveransen kom fram i dag och inget saknas.",
    "Hälsningar från hamnen",
    "Gatan",
  ],
  [
    "Danish",
    "Leverancen kom frem i dag, og intet mangler.",
    "Hilsner fra havnen",
    "Gade",
  ],
] as const;

const from = "ada.lind@quarry.example";

const card = (street: string) =>
  [
    "Ada Lind",
    "Quarry Tools",
    `${street} 12`,
    "40210 Northport",
    "+49 211 555 0147",
    from,
    "www.quarry.example",
  ].join("\n");

// With the sender's mailbox in the card, the existing card rules find it first.
test.each(cases)(
  "%s: the card is found and the unknown sign-off stays",
  (_, sentence, signOff, street) => {
    const source = `${sentence}\n\n${signOff}\n\n${card(street)}`;

    expect(parts(source, { from })).toEqual([
      ["message", "", `${sentence}\n\n${signOff}\n\n`],
      ["signature", "sender", card(street)],
    ]);
  }
);

// Without a sender, only the layout finds the card, and it cannot tell whose card it is: a
// possible signature, which agents still read.
test.each(cases)(
  "%s: without any sender identity the card is still found",
  (_, sentence, signOff, street) => {
    const source = `${sentence}\n\n${signOff}\n\n${card(street)}`;

    expect(parts(source)).toEqual([
      ["message", "", `${sentence}\n\n${signOff}\n\n`],
      ["signature", "possible", card(street)],
    ]);
    expect(parts(source, { layout: false })).toEqual([["message", "", source]]);
  }
);

test.each(cases)(
  "%s: the same sentences without a card stay authored",
  (_, sentence, signOff) => {
    // A sign-off and a first name carry no way to reach the sender: "possible" at most.
    expect(hidden(`${sentence}\n\n${signOff}\n\nAda`, { from })).toBe("");
  }
);

// History is the existing rules' work; these cases check that the layout pass leaves it alone.
// Header blocks: the labels differ per client language, the shape does not.
const headers = [
  ["German", ["Von", "Gesendet", "An", "Betreff"]],
  ["English", ["From", "Sent", "To", "Subject"]],
  ["French", ["De", "Envoyé", "À", "Objet"]],
  ["Dutch", ["Van", "Verzonden", "Aan", "Onderwerp"]],
  ["Spanish", ["De", "Enviado el", "Para", "Asunto"]],
  ["Italian", ["Da", "Inviato", "A", "Oggetto"]],
  ["Portuguese", ["De", "Enviada em", "Para", "Assunto"]],
  ["Polish", ["Od", "Wysłano", "Do", "Temat"]],
  ["Czech", ["Od", "Odesláno", "Komu", "Předmět"]],
  ["Swedish", ["Från", "Skickat", "Till", "Ämne"]],
  ["Danish", ["Fra", "Sendt", "Til", "Emne"]],
] as const;

test.each(headers)(
  "%s: a reply header block starts the history",
  (_, [sender, sent, to, subject]) => {
    const reply = "Thanks, that solved it.\n\n";

    const history = [
      `${sender}: Tom Reed <tom@lathe.example>`,
      `${sent}: 14.07.2026 08:13`,
      `${to}: Ada Lind <${from}>`,
      `${subject}: RE: Export`,
      "",
      "The export runs again.",
    ].join("\n");

    expect(kinds(`${reply}${history}`)).toEqual([
      ["message", reply],
      ["quote", history],
    ]);
  }
);

test.each([
  "Am 14.07.2026 um 08:13 schrieb Tom Reed <tom@lathe.example>:",
  "On 14 Jul 2026, at 08:13, Tom Reed <tom@lathe.example> wrote:",
  "Le 14/07/2026 à 08:13, Tom Reed <tom@lathe.example> a écrit :",
  "Op 14-07-2026 om 08:13 schreef Tom Reed <tom@lathe.example>:",
  "El 14/07/2026 a las 08:13, Tom Reed <tom@lathe.example> escribió:",
  "Il giorno 14/07/2026 alle 08:13 Tom Reed <tom@lathe.example> ha scritto:",
  "Em 14/07/2026 às 08:13, Tom Reed <tom@lathe.example> escreveu:",
])(
  "a dated attribution starts the history whatever its language: %s",
  (line) => {
    const source = `Thanks, that solved it.\n\n${line}\n> The export runs again.\n> Tom`;

    expect(kinds(source)).toEqual([
      ["message", "Thanks, that solved it.\n\n"],
      ["quote", `${line}\n> The export runs again.\n> Tom`],
    ]);
  }
);
