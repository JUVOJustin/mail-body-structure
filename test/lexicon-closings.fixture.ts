import {
  kitOf,
  lexiconCase,
  opening,
  openingCodes,
  withCrlf,
} from "./lexicon-kit.test-utils.ts";
import type { SectionCase } from "./sections.test-utils.ts";

type Tier = "H" | "F" | "M" | "S";

interface SignOff {
  concept: string;
  lang: string;
  row: string;
  card: Tier;
  sign?: Tier;
  name?: Tier;
  mark?: string;
  prose: string;
  suffix?: string;
}

const signOffs: readonly SignOff[] = [
  {
    card: "H",
    concept: "closing",
    lang: "de",
    prose:
      "Mit freundlichen Grüßen an Ihr Team bestätige ich den Termin am Freitag.",
    row: "Mit freundlichen Grüßen",
  },
  {
    card: "H",
    concept: "closing",
    lang: "de",
    prose: "Alles Gute für die Messe, wir sehen uns am Montag.",
    row: "Alles Gute",
    suffix: "allthebest",
  },
  {
    card: "H",
    concept: "closing",
    lang: "en",
    prose: "Kind regards to your team, and thanks again for Friday.",
    row: "Kind regards",
  },
  {
    card: "H",
    concept: "closing",
    lang: "en",
    prose: "Cheers to the whole crew for finishing the roof before the rain.",
    row: "Cheers",
    suffix: "everyday",
  },
  {
    card: "H",
    concept: "closing",
    lang: "fr",
    prose:
      "Transmets mes salutations à Claire et dis-lui que la date est fixée.",
    row: "Cordialement",
  },
  {
    card: "H",
    concept: "closing",
    lang: "es",
    prose: "Dale saludos a Lucía y dile que la fecha está confirmada.",
    row: "Un saludo",
  },
  {
    card: "H",
    concept: "closing",
    lang: "it",
    prose: "Porta i miei saluti a Giulia e dille che la data è confermata.",
    row: "Cordiali saluti",
  },
  {
    card: "H",
    concept: "closing",
    lang: "nl",
    prose: "Doe de groeten aan Sanne en zeg dat de datum vaststaat.",
    row: "Met vriendelijke groet",
  },
  {
    card: "H",
    concept: "closing",
    lang: "pt",
    prose: "Dá cumprimentos à Inês e diz-lhe que a data está marcada.",
    row: "Cumprimentos",
  },
  {
    card: "H",
    concept: "closing",
    lang: "pt",
    prose:
      "Com os melhores cumprimentos da equipa, a data está marcada para sexta.",
    row: "Com os melhores cumprimentos",
    suffix: "long",
  },
  {
    card: "S",
    concept: "closing",
    lang: "pl",
    prose:
      "Z wyrazami szacunku dla całego zespołu przesyłam poprawiony harmonogram.",
    row: "Z wyrazami szacunku",
  },
  {
    card: "S",
    concept: "closing",
    lang: "pl",
    prose: "Pozdrawiam też Twoją ekipę, termin jest potwierdzony.",
    row: "Pozdrawiam",
    suffix: "short",
  },
  {
    card: "H",
    concept: "closing",
    lang: "sv",
    prose: "Vänliga hälsningar till hela laget, datumet är bestämt.",
    row: "Vänliga hälsningar",
  },
  {
    card: "H",
    concept: "closing",
    lang: "da",
    prose: "Venlig hilsen til hele holdet, datoen er fastlagt.",
    row: "Venlig hilsen",
  },
  {
    card: "H",
    concept: "closing",
    lang: "da",
    prose: "Med venlig hilsen fra kontoret kan vi bekræfte datoen.",
    row: "Med venlig hilsen",
    suffix: "med",
  },
  {
    card: "H",
    concept: "closing",
    lang: "nb",
    prose: "Vennlig hilsen til hele laget, datoen er bestemt.",
    row: "Vennlig hilsen",
  },
  {
    card: "H",
    concept: "closing",
    lang: "nb",
    prose: "Med vennlig hilsen fra kontoret kan vi bekrefte datoen.",
    row: "Med vennlig hilsen",
    suffix: "med",
  },
  {
    card: "H",
    concept: "closing",
    lang: "fi",
    prose: "Ystävällisin terveisin koko tiimille, päivä on sovittu.",
    row: "Ystävällisin terveisin",
  },
  {
    card: "H",
    concept: "closing",
    lang: "fi",
    prose: "Terveisin Ainolle, ja kerro että päivä on sovittu.",
    row: "Terveisin",
    suffix: "short",
  },
  {
    card: "H",
    concept: "closing",
    lang: "cs",
    prose: "S pozdravem od celého týmu potvrzuji termín v pátek.",
    row: "S pozdravem",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "de",
    prose: "Sommerliche Grüße auch an dein Team, der Termin steht.",
    row: "Sommerliche Grüße",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "it",
    prose: "Un saluto anche da parte di Luca, la data è confermata.",
    row: "Un saluto",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "nl",
    prose: "Groet Sanne van mij en zeg dat de datum vaststaat.",
    row: "Groet",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "pl",
    prose: "Pzdr to skrót, którego Marta nie lubi w mailach.",
    row: "Pzdr",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "da",
    prose: "Hilsen til Mads, og sig at datoen er fastlagt.",
    row: "Hilsen",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "nb",
    prose: "Hilsen til Ingrid, og si at datoen er bestemt.",
    row: "Hilsen",
  },
  {
    card: "F",
    concept: "looseClosing",
    lang: "sv",
    prose: "Hälsningar till Elin, och säg att datumet är bestämt.",
    row: "Hälsningar",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "de",
    prose: "LG und VG sind unsere Abkürzungen für Landgericht und Vergleich.",
    row: "LG",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "en",
    prose: "BR and KR are the two warehouses we use for the spare parts.",
    row: "BR",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "fr",
    prose: "Cdlt, c'est l'abréviation que Claire ne supporte pas.",
    row: "Cdlt",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "nl",
    prose: "MVG staat in ons schema voor maandelijkse verkoopgroei.",
    row: "MVG",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "sv",
    prose: "Mvh betyder något annat i vår tabell över leveranser.",
    row: "Mvh",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "da",
    prose: "Vh står for venstre hånd i tegningen af beslaget.",
    row: "Vh",
  },
  {
    card: "F",
    concept: "closingAbbreviation",
    lang: "nb",
    prose: "Mvh. er forkortelsen vi bruker i interne notater.",
    row: "Mvh.",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "de",
    prose: "Vielen Dank für die schnelle Lieferung, die Teile passen.",
    row: "Vielen Dank",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "en",
    prose: "Thanks again for the quick delivery, the parts fit.",
    row: "Thanks again",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "es",
    prose: "Muchas gracias por la entrega rápida, las piezas encajan.",
    row: "Muchas gracias",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "fr",
    prose: "Merci beaucoup pour la livraison rapide, les pièces vont bien.",
    row: "Merci beaucoup",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "it",
    prose: "Mille grazie per la consegna veloce, i pezzi vanno bene.",
    row: "Mille grazie",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "nl",
    prose: "Bedankt voor de snelle levering, de onderdelen passen.",
    row: "Bedankt",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "thanks",
    lang: "pt",
    prose: "Obrigada pela entrega rápida, as peças servem.",
    row: "Obrigada",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "farewell",
    lang: "de",
    name: "M",
    prose: "Schönes Wochenende hatten wir leider nicht, die Anlage lief durch.",
    row: "Schönes Wochenende",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "farewell",
    lang: "en",
    name: "M",
    prose: "Have a nice day is printed on every receipt they hand out.",
    row: "Have a nice day",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "farewell",
    lang: "fr",
    name: "M",
    prose: "Bonne journée à toute l'équipe, la livraison est arrivée.",
    row: "Bonne journée",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "farewell",
    lang: "it",
    prose: "Ciao a tutti, la consegna è arrivata stamattina.",
    row: "Ciao",
    mark: "!",
    sign: "M",
  },
  {
    card: "F",
    concept: "farewell",
    lang: "nl",
    prose: "Fijne dag gehad op de beurs, de stand stond er goed bij.",
    row: "Fijne dag",
    mark: "!",
    sign: "M",
  },
  {
    card: "H",
    concept: "closingPlacePreposition",
    lang: "de",
    prose: "Viele Grüße aus Berlin hat Lena auch noch ausgerichtet.",
    row: "Viele Grüße aus Berlin",
  },
  {
    card: "H",
    concept: "closingPlacePreposition",
    lang: "en",
    prose:
      "Kind regards from Leeds were in the card that came with the parcel.",
    row: "Kind regards from Leeds",
  },
  {
    card: "H",
    concept: "closingPlacePreposition",
    lang: "es",
    prose: "Saludos desde Sevilla nos mandó también el equipo de montaje.",
    row: "Saludos desde Sevilla",
  },
  {
    card: "H",
    concept: "closingPlacePreposition",
    lang: "fr",
    prose: "Salutations de Lyon, c'est ce que disait la carte jointe au colis.",
    row: "Salutations de Lyon",
  },
  {
    card: "H",
    concept: "closingPlacePreposition",
    lang: "it",
    prose: "Saluti da Torino ci ha scritto anche il montatore.",
    row: "Saluti da Torino",
  },
  {
    card: "F",
    concept: "determiner",
    lang: "de",
    prose: "Die Grüße aus dem Allgäu kamen gestern mit der Lieferung an.",
    row: "Viele Grüße aus dem Allgäu",
  },
  {
    card: "F",
    concept: "determiner",
    lang: "en",
    prose: "Kind regards from the Lake District were all the card said.",
    row: "Kind regards from the Lake District",
  },
  {
    card: "F",
    concept: "determiner",
    lang: "es",
    prose: "Saludos desde el Retiro nos mandó el equipo de montaje.",
    row: "Saludos desde el Retiro",
  },
  {
    card: "F",
    concept: "determiner",
    lang: "fr",
    prose: "Salutations de la Drôme, c'est ce que disait la carte jointe.",
    row: "Salutations de la Drôme",
  },
  {
    card: "F",
    concept: "determiner",
    lang: "it",
    prose: "Saluti da Il Cairo ci ha scritto anche il montatore.",
    row: "Saluti da Il Cairo",
  },
];

const signOffCases = (item: SignOff) => {
  const kit = kitOf(item.lang);
  const id = `${item.concept}:${item.lang}`;
  const tail = item.suffix ? `:${item.suffix}` : "";
  const sign = item.sign ?? item.card;
  const name = item.name ?? item.card;
  const mark = item.mark ?? ",";
  const cardCodes = item.card.repeat(kit.card.length).split("").join(" ");

  return [
    lexiconCase(
      `${id}:original${tail}`,
      `"${item.row}" on its own row above a name and a card`,
      [...opening(kit), item.row, kit.name, ...kit.card],
      `${openingCodes} ${sign} ${name} ${cardCodes}`
    ),
    withCrlf(
      lexiconCase(
        `${id}:invariant${tail}`,
        `"${item.row}${mark}" with a mark, another name and CRLF line endings`,
        [...opening(kit), `${item.row}${mark}`, kit.other, ...kit.card],
        `${openingCodes} ${sign} ${name} ${cardCodes}`
      )
    ),
    lexiconCase(
      `${id}:counterexample${tail}`,
      `"${item.row}" inside a typed sentence stays typed`,
      [kit.greeting, "", item.prose, kit.typed],
      "M T T"
    ),
    lexiconCase(
      `${id}:counterexample${tail}:reply`,
      `a reply that opens with "${item.row}" in a sentence stays typed`,
      [item.prose, "", kit.typed],
      "T T"
    ),
  ];
};

const teamClosings = new Map(
  Object.entries({
    de: "Viele Grüße",
    en: "Kind regards",
    es: "Un saludo",
    fr: "Cordialement",
    it: "Cordiali saluti",
    nl: "Met vriendelijke groet",
  })
);

const teams: readonly (readonly [string, string, string, string])[] = [
  [
    "yourDeterminer",
    "de",
    "Ihr Beispiel Team",
    "Ihr Team hat die Anlage gestern pünktlich übergeben.",
  ],
  [
    "yourDeterminer",
    "en",
    "Your Harbour Tools team",
    "Your team handed the site over on time yesterday.",
  ],
  [
    "yourDeterminer",
    "es",
    "Su equipo",
    "Su equipo entregó la obra ayer a tiempo.",
  ],
  [
    "yourDeterminer",
    "fr",
    "Votre équipe",
    "Votre équipe a livré le chantier hier à l'heure.",
  ],
  [
    "yourDeterminer",
    "it",
    "Il vostro Conti team",
    "Il vostro team ha consegnato il cantiere ieri.",
  ],
  [
    "yourDeterminer",
    "nl",
    "Uw Jansen team",
    "Uw team heeft de locatie gisteren op tijd opgeleverd.",
  ],
  [
    "teamNoun",
    "en",
    "The Harbour Tools crew",
    "The crew handed the site over on time yesterday.",
  ],
  [
    "teamNoun",
    "es",
    "Todo el equipo",
    "Todo el equipo entregó la obra ayer a tiempo.",
  ],
  [
    "teamNoun",
    "fr",
    "Toute l'équipe",
    "Toute l'équipe a livré le chantier hier à l'heure.",
  ],
  [
    "teamNoun",
    "it",
    "La nostra squadra",
    "La nostra squadra ha consegnato il cantiere ieri.",
  ],
  [
    "supportNoun",
    "en",
    "Harbour Tools Support",
    "Harbour Tools support answered within the hour.",
  ],
];

const teamCases = teams.flatMap(([concept, lang, row, prose]) => {
  const kit = kitOf(lang);
  const closing = teamClosings.get(lang) ?? "";

  return [
    lexiconCase(
      `${concept}:${lang}:original`,
      `a team "${row}" signs below a closing`,
      [...opening(kit), closing, row, ...kit.card],
      `${openingCodes} H H H H H`
    ),
    withCrlf(
      lexiconCase(
        `${concept}:${lang}:invariant`,
        `the team "${row}" with CRLF line endings`,
        [...opening(kit), closing, row, ...kit.card],
        `${openingCodes} H H H H H`
      )
    ),
    lexiconCase(
      `${concept}:${lang}:counterexample`,
      `"${row}" words in a typed sentence stay typed`,
      [kit.greeting, "", prose, kit.typed],
      "M T T"
    ),
  ];
});

export const cases: SectionCase[] = [
  ...signOffs.flatMap(signOffCases),
  ...teamCases,
];
