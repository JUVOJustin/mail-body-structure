import {
  kitOf,
  lexiconCase,
  opening,
  openingCodes,
  withCrlf,
} from "./lexicon-kit.test-utils.ts";
import type { Kit } from "./lexicon-kit.test-utils.ts";
import type { SectionCase } from "./sections.test-utils.ts";

const closings = new Map(
  Object.entries({
    da: "Venlig hilsen",
    de: "Viele Grüße",
    en: "Kind regards",
    es: "Un saludo",
    fi: "Ystävällisin terveisin",
    fr: "Cordialement",
    it: "Cordiali saluti",
    nb: "Vennlig hilsen",
    nl: "Met vriendelijke groet",
    pl: "Pozdrawiam",
    pt: "Cumprimentos",
    sv: "Vänliga hälsningar",
  })
);

const langOf = (id: string) => id.split(":")[1] ?? "en";

const mailOf = (kit: Kit) => kit.card.at(-1) ?? "";

const siteOf = (kit: Kit) => `www.${mailOf(kit).split("@")[1] ?? ""}`;

const senderOf = (kit: Kit) => `${kit.name} <${mailOf(kit)}>`;

const typedProse = (id: string, prose: string, extra = "") => {
  const kit = kitOf(langOf(id));

  return lexiconCase(
    `${id}:counterexample${extra}`,
    "the words inside a typed sentence stay typed",
    [kit.greeting, "", prose, kit.typed],
    "M T T"
  );
};

const cardCase = (
  id: string,
  scenario: string,
  rows: readonly string[],
  codes: string,
  extra: Partial<SectionCase> = {}
) => {
  const lang = langOf(id);
  const kit = kitOf(lang);

  return lexiconCase(
    id,
    scenario,
    [
      ...opening(kit),
      closings.get(lang) ?? "",
      kit.name,
      kit.card[0] ?? "",
      ...rows,
      mailOf(kit),
    ],
    `${openingCodes} ${codes}`,
    extra
  );
};

const signed = (rows: readonly string[], code = "S") =>
  [code, code, code, ...rows.map(() => code), code].join(" ");

interface Labelled {
  concept: string;
  lang: string;
  row: string;
  prose: string;
  code?: string;
}

const labelled: readonly Labelled[] = [
  {
    concept: "contactPhoneLabel",
    lang: "de",
    prose: "Mobil bin ich heute nur bis Mittag, danach im Büro.",
    row: "Mobil: 0170 1234567",
  },
  {
    concept: "contactPhoneLabel",
    lang: "en",
    prose: "Mobile reception on site is poor, so call the office.",
    row: "Mobile: 07700 900123",
  },
  {
    concept: "contactPhoneLabel",
    lang: "es",
    prose: "El móvil no tiene cobertura en la obra, llama a la oficina.",
    row: "Móvil: 612 345 678",
  },
  {
    concept: "contactPhoneLabel",
    lang: "fr",
    prose: "Le portable ne capte pas sur le chantier, appelle le bureau.",
    row: "Portable : 06 12 34 56 78",
  },
  {
    concept: "contactPhoneLabel",
    lang: "it",
    prose: "Il cellulare non prende in cantiere, chiama l'ufficio.",
    row: "Cellulare: 333 123 4567",
  },
  {
    concept: "contactPhoneLabel",
    lang: "nl",
    prose: "Mobiel heb ik geen bereik op de bouwplaats, bel het kantoor.",
    row: "Mobiel: 06 12345678",
  },
  {
    concept: "contactPhoneLabel",
    lang: "da",
    prose: "Tlf. nummeret til byggepladsen står i tilbuddet.",
    row: "Tlf. 33 12 34 56",
  },
  {
    concept: "contactPhoneLabel",
    lang: "nb",
    prose: "Tlf. nummeret til byggeplassen står i tilbudet.",
    row: "Tlf. 22 12 34 56",
  },
  {
    concept: "contactPhoneLabel",
    lang: "fi",
    prose: "Puh, se oli pitkä päivä työmaalla.",
    row: "Puh. 09 123 4567",
  },
  {
    concept: "contactMailLabel",
    lang: "en",
    prose: "Email the drawings to the site lead before Friday.",
    row: "Email: office@harbour-tools.example",
  },
  {
    concept: "contactMailLabel",
    lang: "fr",
    prose: "Le courriel du chef de chantier est dans l'offre.",
    row: "Courriel : bureau@atelier-moreau.example",
  },
  {
    concept: "contactMailLabel",
    lang: "sv",
    prose: "E-post till platschefen skickar jag i morgon.",
    row: "E-post: kontor@berg-bygg.example",
  },
  {
    concept: "contactMailLabel",
    lang: "nb",
    prose: "E-post til anleggslederen sender jeg i morgen.",
    row: "E-post: kontor@lie-bygg.example",
  },
  {
    concept: "contactMailLabel",
    lang: "fi",
    prose: "Sähköposti työnjohtajalle lähtee huomenna.",
    row: "Sähköposti: toimisto@virtanen-rakennus.example",
  },
  {
    concept: "contactWebLabel",
    lang: "de",
    prose: "Die Webseite der Baustelle geht am Montag online.",
    row: "Webseite: www.beispiel-werkstatt.example",
  },
  {
    concept: "contactWebLabel",
    lang: "en",
    prose: "The website for the site goes live on Monday.",
    row: "Website: www.harbour-tools.example",
  },
  {
    concept: "streetSuffix",
    lang: "de",
    prose: "Die Straße vor der Baustelle ist ab Montag gesperrt.",
    row: "Hafenstraße 3",
  },
  {
    concept: "streetSuffix",
    lang: "en",
    prose: "The road to the site is closed from Monday.",
    row: "12 Quay Street",
  },
  {
    concept: "addressLabel",
    lang: "de",
    prose: "Die Postanschrift der Baustelle schicke ich morgen.",
    row: "Postanschrift: Postfach 1234, 20457 Hamburg",
  },
  {
    concept: "addressLabel",
    lang: "en",
    prose: "The postal address of the site follows tomorrow.",
    row: "Postal address: PO Box 12, Bristol BS1 4AA",
  },
  {
    concept: "addressLabel",
    lang: "fr",
    prose: "L'adresse postale du chantier suit demain.",
    row: "Adresse postale : BP 12, 69002 Lyon",
  },
  {
    concept: "addressLabel",
    lang: "nl",
    prose: "Het postadres van de bouwplaats volgt morgen.",
    row: "Postadres: Postbus 12, 1011 AB Amsterdam",
  },
];

const labelCases = labelled.flatMap(({ code, concept, lang, prose, row }) => [
  cardCase(
    `${concept}:${lang}:original`,
    `"${row}" is a field of the card`,
    [row],
    signed([row], code)
  ),
  typedProse(`${concept}:${lang}`, prose),
]);

const labelInvariants = [
  cardCase(
    "contactPhoneLabel:de:invariant",
    "a phone label with a dot and no colon",
    ["Tel. 030 1234567"],
    signed(["Tel."])
  ),
  cardCase(
    "contactMailLabel:en:invariant",
    "a one-letter mail label",
    ["E: office@harbour-tools.example"],
    signed(["E"])
  ),
  cardCase(
    "contactWebLabel:en:invariant",
    "a web label in capitals",
    ["WEB: www.harbour-tools.example"],
    signed(["W"])
  ),
  cardCase(
    "streetSuffix:de:invariant",
    "a street written with ss",
    ["Hafenstrasse 3"],
    signed(["H"])
  ),
  cardCase(
    "addressLabel:en:invariant",
    "a visiting address label",
    ["Visiting address: 12 Quay Street, Bristol BS1 4AA"],
    signed(["V"])
  ),
  cardCase(
    "socialNetwork:en:invariant",
    "a profile label of a network is a field of the card",
    ["LinkedIn: https://linkedin.example/in/dana"],
    signed(["L"])
  ),
  withCrlf(
    cardCase(
      "contactPhoneLabel:fi:invariant",
      "the Finnish phone label with CRLF line endings",
      ["Puh. 040 123 4567"],
      signed(["P"])
    )
  ),
  lexiconCase(
    "contactPhoneLabel:fi:counterexample:label-only",
    "a phone label without a number is no field, and the typed line stays",
    [...opening(kitOf("fi")), "Puh.", "", kitOf("fi").typed],
    `${openingCodes} T T`
  ),
];

interface Role {
  concept: string;
  lang: string;
  row: string;
  prose: string;
}

const roles: readonly Role[] = [
  {
    concept: "roleLabel",
    lang: "de",
    prose: "Die Abteilung Vertrieb meldet sich am Montag.",
    row: "Abteilung: Vertrieb",
  },
  {
    concept: "roleLabel",
    lang: "en",
    prose: "The department will call you back on Monday.",
    row: "Department: Sales",
  },
  {
    concept: "roleLabel",
    lang: "es",
    prose: "El departamento de ventas te llama el lunes.",
    row: "Departamento: Ventas",
  },
  {
    concept: "roleLabel",
    lang: "fr",
    prose: "Le poste de chef de chantier est encore libre.",
    row: "Fonction : Commercial",
  },
  {
    concept: "roleLabel",
    lang: "it",
    prose: "Il reparto vendite ti richiama lunedì.",
    row: "Reparto: Vendite",
  },
  {
    concept: "roleLabel",
    lang: "nl",
    prose: "De afdeling verkoop belt je maandag terug.",
    row: "Afdeling: Verkoop",
  },
];

const roleCase = (id: string, scenario: string, row: string) => {
  const kit = kitOf(langOf(id));

  return lexiconCase(
    id,
    scenario,
    ["Ok.", "", "--", row, kit.name, ...kit.card],
    "M H H H H H H"
  );
};

const roleCases = [
  ...roles.flatMap(({ lang, prose, row }) => [
    roleCase(
      `roleLabel:${lang}:original`,
      `"${row}" below a bare -- starts the card`,
      row
    ),
    typedProse(`roleLabel:${lang}`, prose),
  ]),
  withCrlf(
    roleCase(
      "roleLabel:en:invariant",
      "a job title field with CRLF line endings",
      "Job title: Site Manager"
    )
  ),
];

const titles: readonly (readonly [string, string, string])[] = [
  [
    "academicTitle:de",
    "Dipl.-Ing. Anna Beispiel",
    "Das Diplom der Ingenieurin liegt dem Angebot bei.",
  ],
  [
    "courtesyTitle:de",
    "Frau Anna Beispiel",
    "Frau Brandt kommt am Montag auf die Baustelle.",
  ],
  [
    "courtesyTitle:en",
    "Mrs Dana Whitfield",
    "Mrs Price visits the site on Monday.",
  ],
];

const titleCases = [
  ...titles.flatMap(([key, name, prose]) => {
    const lang = langOf(key);
    const kit = kitOf(lang);

    return [
      lexiconCase(
        `${key}:original`,
        `"${name}" names the writer with a title above the card`,
        [...opening(kit), closings.get(lang) ?? "", name, ...kit.card],
        `${openingCodes} S S S S S`
      ),
      typedProse(key, prose),
    ];
  }),
  lexiconCase(
    "academicTitle:en:invariant",
    "an international title before the name",
    [
      ...opening(kitOf("en")),
      "Kind regards",
      "Dr. Dana Whitfield",
      ...kitOf("en").card,
    ],
    `${openingCodes} S S S S S`
  ),
  lexiconCase(
    "courtesyTitle:en:invariant",
    "a courtesy title with a dot",
    [
      ...opening(kitOf("en")),
      "Kind regards",
      "Ms. Dana Whitfield",
      ...kitOf("en").card,
    ],
    `${openingCodes} S S S S S`
  ),
];

const footerRow = (
  id: string,
  scenario: string,
  rows: readonly string[],
  code: string
) => {
  const lang = langOf(id);
  const kit = kitOf(lang);

  return lexiconCase(
    id,
    scenario,
    [
      ...opening(kit),
      closings.get(lang) ?? "",
      kit.name,
      ...kit.card,
      siteOf(kit),
      "",
      ...rows,
    ],
    `${openingCodes} S S S S S S ${rows.map(() => code).join(" ")}`,
    { from: senderOf(kit) }
  );
};

const footerRows: readonly (readonly [string, string, string])[] = [
  [
    "footerPageLabel:de",
    "Impressum: https://beispiel-werkstatt.example/impressum\nDatenschutzerklärung: https://beispiel-werkstatt.example/datenschutz",
    "Das Impressum der Baustellenseite ergänze ich am Montag.",
  ],
  [
    "footerPageLabel:en",
    "Imprint: https://harbour-tools.example/imprint\nPrivacy policy: https://harbour-tools.example/privacy",
    "The imprint of the site page follows on Monday.",
  ],
  [
    "footerPageLabel:fr",
    "Mentions légales : https://atelier-moreau.example/mentions\nFormulaire de contact : https://atelier-moreau.example/contact",
    "Les mentions légales de la page suivent lundi.",
  ],
  [
    "socialHeading:de",
    "Folgen Sie uns:\n[LinkedIn](https://linkedin.example/beispiel) | [Instagram](https://instagram.example/beispiel)",
    "Folgen Sie uns bitte zur Baustelle, der Weg ist ausgeschildert.",
  ],
  [
    "socialHeading:en",
    "Follow us:\n[LinkedIn](https://linkedin.example/harbour) | [Instagram](https://instagram.example/harbour)",
    "Follow us to the site, the road is signposted.",
  ],
  [
    "socialHeading:es",
    "Síguenos:\n[LinkedIn](https://linkedin.example/ortega) | [Instagram](https://instagram.example/ortega)",
    "Síguenos hasta la obra, el camino está señalizado.",
  ],
  [
    "socialHeading:fr",
    "Suivez-nous :\n[LinkedIn](https://linkedin.example/moreau) | [Instagram](https://instagram.example/moreau)",
    "Suivez-nous jusqu'au chantier, la route est balisée.",
  ],
  [
    "socialHeading:it",
    "Seguici:\n[LinkedIn](https://linkedin.example/conti) | [Instagram](https://instagram.example/conti)",
    "Seguici fino al cantiere, la strada è segnalata.",
  ],
];

const footerCases = [
  ...footerRows.flatMap(([key, rows, prose]) => [
    footerRow(
      `${key}:original`,
      "the footer row below the card belongs to it",
      rows.split("\n"),
      "S"
    ),
    typedProse(key, prose),
  ]),
  withCrlf(
    footerRow(
      "footerPageLabel:de:invariant",
      "page labels with CRLF line endings",
      [
        "AGB: https://beispiel-werkstatt.example/agb",
        "Karriere: https://beispiel-werkstatt.example/karriere",
      ],
      "S"
    )
  ),
  footerRow(
    "socialHeading:en:invariant",
    "another social heading",
    ["Find us on:", "[LinkedIn](https://linkedin.example/harbour)"],
    "S"
  ),
];

const legalHeadings: readonly (readonly [string, string, string])[] = [
  ["de", "Impressum", "Das Impressum fehlt noch auf der Baustellenseite."],
  ["en", "Disclaimer", "The disclaimer on the site page is still missing."],
  ["es", "Aviso legal", "El aviso legal todavía falta en la página."],
  [
    "fr",
    "Mentions légales",
    "Les mentions légales manquent encore sur la page.",
  ],
  [
    "it",
    "Informativa sulla privacy",
    "L'informativa sulla privacy manca ancora sulla pagina.",
  ],
  [
    "nl",
    "Privacyverklaring",
    "De privacyverklaring ontbreekt nog op de pagina.",
  ],
  ["pl", "Nota prawna", "Nota prawna wciąż brakuje na stronie."],
  [
    "pt",
    "Política de privacidade",
    "A política de privacidade ainda falta na página.",
  ],
];

const legalCases = [
  ...legalHeadings.flatMap(([lang, heading, prose]) => [
    footerRow(
      `legalNoticeHeading:${lang}:original`,
      `"${heading}:" heads a legal block below the card`,
      [
        `${heading}:`,
        `${kitOf(lang).card[0] ?? ""}, ${kitOf(lang).card[1] ?? ""}`,
      ],
      "S"
    ),
    typedProse(`legalNoticeHeading:${lang}`, prose),
  ]),
  withCrlf(
    footerRow(
      "legalNoticeHeading:en:invariant",
      "a legal heading with CRLF line endings",
      ["Privacy policy:", "Harbour Tools Ltd, 12 Quay Street, Bristol BS1 4AA"],
      "S"
    )
  ),
];

const logoRows: readonly (readonly [string, string, string])[] = [
  [
    "de",
    "Firmenlogo",
    "Das Firmenlogo für die Bauschilder schicke ich morgen.",
  ],
  ["en", "Logo", "The logo for the site boards follows tomorrow."],
  ["es", "Logotipo", "El logotipo para los carteles de obra llega mañana."],
  ["pl", "Logotyp", "Logotyp na tablice budowy wyślę jutro."],
];

const logoCases = [
  ...logoRows.flatMap(([lang, alt, prose]) => [
    cardCase(
      `logoWord:${lang}:original`,
      `an image called "${alt}" in the card is part of it`,
      [`![${alt}](https://cdn.example/brand.png)`],
      signed(["L"])
    ),
    typedProse(`logoWord:${lang}`, prose),
  ]),
  cardCase(
    "logoWord:en:invariant",
    "an image whose alternative text names the company and the logo",
    ["![Harbour Tools logo](https://cdn.example/brand.png)"],
    signed(["L"])
  ),
];

const contentHeadings: readonly (readonly [string, string, string])[] = [
  [
    "de",
    "Lieferadresse:",
    "Die Lieferadresse ist dieselbe wie beim letzten Auftrag.",
  ],
  [
    "en",
    "Delivery address:",
    "The delivery address is the same as for the last order.",
  ],
  [
    "es",
    "Dirección de envío:",
    "La dirección de envío es la misma que en el último pedido.",
  ],
  [
    "fr",
    "Adresse de livraison :",
    "L'adresse de livraison est la même que la dernière fois.",
  ],
  [
    "it",
    "Spedizione:",
    "La spedizione va allo stesso indirizzo dell'ultimo ordine.",
  ],
  [
    "nl",
    "Afleveradres:",
    "Het afleveradres is hetzelfde als bij de vorige bestelling.",
  ],
  [
    "pl",
    "Adres dostawy:",
    "Adres dostawy jest taki sam jak przy ostatnim zamówieniu.",
  ],
];

const headingCase = (id: string, scenario: string, heading: string) => {
  const lang = langOf(id);
  const kit = kitOf(lang);

  return lexiconCase(
    id,
    scenario,
    [
      kit.greeting,
      "",
      heading,
      kit.other,
      kit.card[0] ?? "",
      kit.card[1] ?? "",
    ],
    "M T T T T",
    { from: senderOf(kit) }
  );
};

const contentCases = [
  ...contentHeadings.flatMap(([lang, heading, prose]) => [
    headingCase(
      `contentHeading:${lang}:original`,
      `"${heading}" heads an address the writer typed`,
      heading
    ),
    typedProse(`contentHeading:${lang}`, prose),
  ]),
  headingCase(
    "contentHeading:en:invariant",
    "a heading without a colon",
    "Ship to"
  ),
];

const formCase = (
  id: string,
  scenario: string,
  fields: readonly string[],
  codes: string
) => {
  const kit = kitOf("en");

  return lexiconCase(
    id,
    scenario,
    [
      ...fields,
      "",
      "Do you deliver to Bristol?",
      "",
      "Kind regards",
      "Owen Price",
      "Price Builders",
      "owen@price-builders.example",
    ],
    codes,
    { from: "website@harbour-tools.example", lang: langOf(id) || kit.greeting }
  );
};

const forms: readonly (readonly [string, string, string])[] = [
  ["de", "Ihr Name: Owen Price", "E-Mail-Adresse: owen@price-builders.example"],
  ["en", "Full name: Owen Price", "Email: owen@price-builders.example"],
  ["es", "Nombre: Owen Price", "Correo: owen@price-builders.example"],
  ["fr", "Nom : Owen Price", "Courriel : owen@price-builders.example"],
  ["it", "Nome: Owen Price", "Email: owen@price-builders.example"],
];

const formCases = [
  ...forms.flatMap(([lang, name, mail]) => [
    formCase(
      `formNameLabel:${lang}:original`,
      "a relayed web form names its writer, whose signature folds",
      [name, mail],
      "M M T S S S S"
    ),
    formCase(
      `formNameLabel:${lang}:counterexample`,
      "without a name field the writer is unknown and the signature stays",
      ["Firma: Price Builders", mail],
      "M M T M M M M"
    ),
  ]),
  ...forms
    .slice(0, 4)
    .flatMap(([lang, name, mail]) => [
      formCase(
        `formMailLabel:${lang}:original`,
        "a relayed web form gives its writer's mailbox",
        [name, mail],
        "M M T S S S S"
      ),
      formCase(
        `formMailLabel:${lang}:counterexample`,
        "a field without a mailbox label names no writer",
        [name, "Firma: owen@price-builders.example"],
        "M M T M M M M"
      ),
    ]),
  formCase(
    "formNameLabel:en:invariant",
    "the fields in bold",
    ["**Name:** Owen Price", "**Email:** owen@price-builders.example"],
    "M M T S S S S"
  ),
  formCase(
    "formMailLabel:en:invariant",
    "the mailbox as a link",
    [
      "Name: Owen Price",
      "Email: [owen@price-builders.example](mailto:owen@price-builders.example)",
    ],
    "M M T S S S S"
  ),
];

const relayCase = (id: string, scenario: string, from: string, codes: string) =>
  lexiconCase(
    id,
    scenario,
    [
      "Name: Owen Price",
      "E-Mail: owen@price-builders.example",
      "",
      "Do you deliver to Bristol?",
      "",
      "Kind regards",
      "Owen Price",
      "Price Builders",
      "owen@price-builders.example",
    ],
    codes,
    { from }
  );

const relayCases = [
  relayCase(
    "relayMailbox:en:original",
    "a website mailbox relays the form",
    "wordpress@harbour-tools.example",
    "M M T S S S S"
  ),
  relayCase(
    "relayMailbox:de:original",
    "a form mailbox relays the form",
    "kontaktformular@beispiel-werkstatt.example",
    "M M T S S S S"
  ),
  relayCase(
    "relayMailbox:en:counterexample",
    "a person's mailbox does not relay a form",
    "dana@harbour-tools.example",
    "M M T M M M M"
  ),
  relayCase(
    "relayMailbox:de:counterexample",
    "a mailbox that only starts like a relay does not relay a form",
    "formularbau@beispiel-werkstatt.example",
    "M M T M M M M"
  ),
  relayCase(
    "relayMailbox:en:invariant",
    "a no-reply mailbox relays the form",
    "no-reply@harbour-tools.example",
    "M M T S S S S"
  ),
];

export const cases: SectionCase[] = [
  ...labelCases,
  ...labelInvariants,
  ...roleCases,
  ...titleCases,
  ...footerCases,
  ...legalCases,
  ...logoCases,
  ...contentCases,
  ...formCases,
  ...relayCases,
];
