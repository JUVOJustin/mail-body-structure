import { codedLines, textOf } from "./sections.test-utils.ts";
import type { SectionCase } from "./sections.test-utils.ts";

/** An invented correspondent of one language: a greeting, a typed line, a writer and a card. */
export interface Kit {
  greeting: string;
  typed: string;
  name: string;
  other: string;
  card: readonly string[];
}

export const kits = new Map(
  Object.entries({
    cs: {
      card: [
        "Dvořák Stavby s.r.o.",
        "Tel. +420 222 123 456",
        "tereza@dvorak-stavby.example",
      ],
      greeting: "Dobrý den,",
      name: "Tereza Dvořáková",
      other: "Pavel Novotný",
      typed: "výkresy nové stavby dorazily, posílám je dál stavbyvedoucímu.",
    },
    da: {
      card: ["Holm Byg ApS", "Tlf. +45 33 12 34 56", "line@holm-byg.example"],
      greeting: "Hej Mads,",
      name: "Line Holm",
      other: "Søren Dahl",
      typed:
        "tegningerne til det nye byggeri er kommet, og jeg sender dem videre.",
    },
    de: {
      card: [
        "Beispiel Werkstatt GmbH",
        "Tel. +49 30 1234567",
        "anna@beispiel-werkstatt.example",
      ],
      greeting: "Hallo Jonas,",
      name: "Anna Beispiel",
      other: "Lena Brandt",
      typed:
        "die Unterlagen für das Projekt sind angekommen, ich gebe sie an die Bauleitung weiter.",
    },
    en: {
      card: [
        "Harbour Tools Ltd",
        "T: +44 20 7946 0958",
        "dana@harbour-tools.example",
      ],
      greeting: "Hi Sam,",
      name: "Dana Whitfield",
      other: "Owen Price",
      typed:
        "The drawings for the new site arrived, and I passed them on to the site lead.",
    },
    es: {
      card: [
        "Talleres Ortega S.L.",
        "Tel. +34 912 345 678",
        "lucia@talleres-ortega.example",
      ],
      greeting: "Hola Javier:",
      name: "Lucía Ortega",
      other: "Pablo Ruiz",
      typed:
        "los planos de la obra nueva ya han llegado y se los he pasado al jefe de obra.",
    },
    fi: {
      card: [
        "Virtanen Rakennus Oy",
        "Puh. +358 9 123 4567",
        "mikko@virtanen-rakennus.example",
      ],
      greeting: "Hei Aino,",
      name: "Mikko Virtanen",
      other: "Laura Mäkinen",
      typed:
        "uuden työmaan piirustukset tulivat, ja välitin ne työnjohtajalle.",
    },
    fr: {
      card: [
        "Atelier Moreau SARL",
        "Tél. +33 1 23 45 67 89",
        "julien@atelier-moreau.example",
      ],
      greeting: "Bonjour Claire,",
      name: "Julien Moreau",
      other: "Camille Petit",
      typed:
        "les plans du nouveau site sont arrivés et je les ai transmis au chef de chantier.",
    },
    it: {
      card: [
        "Conti Arredi S.r.l.",
        "Tel. +39 02 1234 5678",
        "giulia@conti-arredi.example",
      ],
      greeting: "Buongiorno Marco,",
      name: "Giulia Conti",
      other: "Luca Ferri",
      typed:
        "i disegni del nuovo cantiere sono arrivati e li ho girati al capocantiere.",
    },
    nb: {
      card: ["Lie Bygg AS", "Tlf. +47 22 12 34 56", "ola@lie-bygg.example"],
      greeting: "Hei Ingrid,",
      name: "Ola Lie",
      other: "Kari Nilsen",
      typed:
        "tegningene til det nye bygget er kommet, og jeg sender dem videre.",
    },
    nl: {
      card: [
        "Jansen Techniek B.V.",
        "Tel. +31 20 123 4567",
        "pieter@jansen-techniek.example",
      ],
      greeting: "Beste Sanne,",
      name: "Pieter Jansen",
      other: "Eva Visser",
      typed:
        "de tekeningen voor de nieuwe locatie zijn binnen en ik heb ze doorgestuurd naar de uitvoerder.",
    },
    pl: {
      card: [
        "Nowak Usługi Sp. z o.o.",
        "Tel. +48 22 123 45 67",
        "marta@nowak-uslugi.example",
      ],
      greeting: "Dzień dobry,",
      name: "Marta Nowak",
      other: "Piotr Wójcik",
      typed:
        "rysunki nowej budowy dotarły i przekazałam je kierownikowi budowy.",
    },
    pt: {
      card: [
        "Costa Engenharia Lda.",
        "Tel. +351 21 123 4567",
        "rui@costa-engenharia.example",
      ],
      greeting: "Olá Inês,",
      name: "Rui Costa",
      other: "Ana Lopes",
      typed: "os desenhos da obra nova já chegaram e passei-os ao encarregado.",
    },
    sv: {
      card: ["Berg Bygg AB", "Tel. +46 8 123 456 78", "erik@berg-bygg.example"],
      greeting: "Hej Elin,",
      name: "Erik Berg",
      other: "Sara Lind",
      typed:
        "ritningarna till det nya bygget har kommit och jag skickar dem vidare.",
    },
  })
);

/** The kit of a language. */
export const kitOf = (lang: string) => {
  const kit = kits.get(lang);

  if (!kit) {
    throw new Error(`No kit for ${lang}`);
  }

  return kit;
};

/** A case from its body and one code per non-blank row, as `codedLines` reads them. */
export const lexiconCase = (
  id: string,
  scenario: string,
  body: readonly string[],
  codes: string,
  extra: Partial<SectionCase> = {}
) => {
  const [, lang = "x"] = id.split(":");

  return {
    id,
    lang,
    rows: codedLines(body.join("\n"), codes),
    scenario,
    ...extra,
  } satisfies SectionCase;
};

/** The same case with CRLF line endings. */
export const withCrlf = (item: SectionCase) =>
  ({
    ...item,
    input: { text: textOf(item.rows).replaceAll("\n", "\r\n") },
  }) satisfies SectionCase;

/** The greeting and the typed line of a kit, then a blank line. */
export const opening = (kit: Kit) => [kit.greeting, "", kit.typed, ""];

/** Codes for the opening rows. */
export const openingCodes = "M T";
