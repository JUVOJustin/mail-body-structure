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
    de: "Viele Grüße",
    en: "Kind regards",
    es: "Un saludo",
    fr: "Cordialement",
    it: "Cordiali saluti",
    nl: "Met vriendelijke groet",
    pl: "Pozdrawiam",
    pt: "Cumprimentos",
  })
);

const closingOf = (lang: string) => closings.get(lang) ?? "";

const cardCodes = (kit: Kit, code: string) =>
  kit.card.map(() => code).join(" ");

const siteOf = (kit: Kit) => `www.${kit.card.at(-1)?.split("@")[1] ?? ""}`;

const typedProse = (id: string, prose: string, extra = "") => {
  const kit = kitOf(id.split(":")[1] ?? "en");

  return lexiconCase(
    `${id}:counterexample${extra}`,
    "the words inside a typed sentence stay typed",
    [kit.greeting, "", prose, kit.typed],
    "M T T"
  );
};

const firstPersonRows: readonly (readonly [string, string, string])[] = [
  [
    "de",
    "Ich habe die neuen Zeichnungen auf {site}/plaene gelegt",
    "Neu: Online-Shop unter {site}/shop",
  ],
  [
    "en",
    "I uploaded the new drawings to {site}/plans",
    "Visit our new online shop at {site}/shop",
  ],
  [
    "es",
    "Yo subí los planos nuevos a {site}/planos",
    "Visite nuestra nueva tienda en {site}/tienda",
  ],
  [
    "fr",
    "J'ai mis les nouveaux plans sur {site}/plans",
    "Découvrez notre nouvelle boutique sur {site}/boutique",
  ],
  [
    "it",
    "Io ho caricato i disegni nuovi su {site}/disegni",
    "Visitate il nostro nuovo negozio su {site}/negozio",
  ],
  [
    "nl",
    "Ik heb de nieuwe tekeningen op {site}/tekeningen gezet",
    "Bezoek onze nieuwe webshop op {site}/webshop",
  ],
  ["pl", "Ja wrzuciłam nowe rysunki na {site}/rysunki", ""],
  [
    "pt",
    "Eu carreguei os desenhos novos em {site}/desenhos",
    "Visite a nossa nova loja em {site}/loja",
  ],
];

const afterCard = (lang: string, row: string) => {
  const kit = kitOf(lang);
  const site = siteOf(kit);

  return [
    ...opening(kit),
    closingOf(lang),
    kit.name,
    ...kit.card,
    site,
    "",
    row.replace("{site}", site),
  ];
};

const afterCardCodes = (lang: string, last: string) =>
  `${openingCodes} S S ${cardCodes(kitOf(lang), "S")} S ${last}`;

const proDrop: readonly (readonly [string, string])[] = [
  ["es", "Subí los planos nuevos a {site}/planos para la obra."],
  ["it", "Ho caricato i disegni nuovi su {site}/disegni per il cantiere."],
  ["pl", "Wrzuciłam nowe rysunki na {site}/rysunki dla kierownika budowy."],
  ["pt", "Carreguei os desenhos novos em {site}/desenhos para a obra."],
];

const firstPersonCases = [
  ...firstPersonRows.flatMap(([lang, own, promo]) => [
    lexiconCase(
      `firstPerson:${lang}:original`,
      "a line the writer typed below the card, with its own website, stays typed",
      afterCard(lang, own),
      afterCardCodes(lang, "T")
    ),
    promo
      ? lexiconCase(
          `firstPerson:${lang}:counterexample`,
          "a promotion of the own website below the card speaks of nobody and folds",
          afterCard(lang, promo),
          afterCardCodes(lang, "S")
        )
      : typedProse(
          `firstPerson:${lang}`,
          "Ja też dostałam rysunki, Maja prześle resztę jutro."
        ),
  ]),
  ...proDrop.map(([lang, row]) =>
    lexiconCase(
      `firstPerson:${lang}:invariant:pro-drop`,
      "a typed sentence without a pronoun stays typed: its sentence protects it, not a first-person word",
      afterCard(lang, row),
      afterCardCodes(lang, "T")
    )
  ),
  lexiconCase(
    "firstPerson:pl:invariant:pro-drop-fragment",
    "a short typed line without a pronoun and without sentence punctuation below the card",
    afterCard("pl", "Wrzuciłam nowe rysunki na {site}/rysunki"),
    afterCardCodes("pl", "S"),
    {
      gap: {
        note: "Below a card, a paragraph without sentence punctuation or under five words reads as template text unless it has a first-person word; Polish, Spanish, Italian and Portuguese drop the pronoun. Counting four-word sentences as prose shows 89 hidden corpus rows, so the guard needs evidence beyond length.",
        wanted: ["M", "T", "S", "S", "S", "S", "S", "S", "T"],
      },
    }
  ),
];

interface Note {
  codes: string;
  concept: string;
  lang: string;
  note: string;
  prose: string;
}

const notes: readonly Note[] = [
  {
    codes: "S S",
    concept: "relativeDay",
    lang: "de",
    note: "Heute im Außendienst",
    prose: "Heute kommt der Gutachter, morgen die Fenster.",
  },
  {
    codes: "S S",
    concept: "relativeDay",
    lang: "en",
    note: "Off today",
    prose: "The surveyor comes today and the windows tomorrow.",
  },
  {
    codes: "S S",
    concept: "relativeDay",
    lang: "es",
    note: "Hoy",
    prose: "Hoy viene el perito y mañana las ventanas.",
  },
  {
    codes: "S S",
    concept: "relativeDay",
    lang: "fr",
    note: "Aujourd'hui",
    prose: "L'expert passe aujourd'hui et les fenêtres arrivent demain.",
  },
  {
    codes: "S S",
    concept: "relativeDay",
    lang: "it",
    note: "Oggi",
    prose: "Oggi viene il perito e domani le finestre.",
  },
  {
    codes: "S S",
    concept: "relativeDay",
    lang: "nl",
    note: "Vandaag",
    prose: "Vandaag komt de keurmeester en morgen de ramen.",
  },
  {
    codes: "S S",
    concept: "weekday",
    lang: "de",
    note: "Freitags auf der Baustelle",
    prose: "Am Freitag kommt der Gutachter auf die Baustelle.",
  },
  {
    codes: "S S",
    concept: "weekday",
    lang: "en",
    note: "On site Fridays",
    prose: "The surveyor visits the site on Friday morning.",
  },
  {
    codes: "S S",
    concept: "weekday",
    lang: "fr",
    note: "Vendredi",
    prose: "L'expert passe vendredi sur le chantier.",
  },
  {
    codes: "S S",
    concept: "monthName",
    lang: "de",
    note: "Im August auf der Baustelle",
    prose: "Im August kommt der Gutachter auf die Baustelle.",
  },
  {
    codes: "S S",
    concept: "monthName",
    lang: "en",
    note: "On site in August",
    prose: "The surveyor visits the site in August.",
  },
  {
    codes: "S S",
    concept: "monthName",
    lang: "fr",
    note: "Août",
    prose: "L'expert passe en août sur le chantier.",
  },
  {
    codes: "S S",
    concept: "dayPart",
    lang: "de",
    note: "Nur vormittags im Büro",
    prose: "Der Gutachter kommt vormittags auf die Baustelle.",
  },
  {
    codes: "S S",
    concept: "dayPart",
    lang: "en",
    note: "Mornings Only",
    prose: "The surveyor visits the site in the morning.",
  },
  {
    codes: "S S",
    concept: "timePreposition",
    lang: "de",
    note: "Bis Freitag",
    prose: "Bis Freitag brauchen wir die Pläne vom Statiker.",
  },
  {
    codes: "S S",
    concept: "timePreposition",
    lang: "en",
    note: "Until Friday",
    prose: "We need the engineer's plans until Friday at the latest.",
  },
  {
    codes: "S S",
    concept: "timePreposition",
    lang: "es",
    note: "Hasta Agosto",
    prose: "Necesitamos los planos hasta el viernes como muy tarde.",
  },
  {
    codes: "S S",
    concept: "timePreposition",
    lang: "fr",
    note: "Jusqu'à Vendredi",
    prose: "Il nous faut les plans jusqu'à vendredi au plus tard.",
  },
  {
    codes: "S S",
    concept: "timePreposition",
    lang: "it",
    note: "Fino a Venerdì",
    prose: "Ci servono i disegni fino a venerdì al più tardi.",
  },
  {
    codes: "S S",
    concept: "timePreposition",
    lang: "nl",
    note: "Tot Vrijdag",
    prose: "We hebben de tekeningen tot vrijdag nodig.",
  },
  {
    codes: "S S",
    concept: "absence",
    lang: "de",
    note: "Ab morgen im Urlaub",
    prose: "Der Urlaub der Bauleitung verschiebt den Termin.",
  },
  {
    codes: "S S",
    concept: "absence",
    lang: "en",
    note: "Annual Leave",
    prose: "The site lead's vacation moves the handover.",
  },
  {
    codes: "S S",
    concept: "absence",
    lang: "es",
    note: "Vacaciones",
    prose: "Las vacaciones del jefe de obra retrasan la entrega.",
  },
  {
    codes: "S S",
    concept: "absence",
    lang: "fr",
    note: "En Congé",
    prose: "Le congé du chef de chantier décale la réception.",
  },
  {
    codes: "S S",
    concept: "absence",
    lang: "it",
    note: "In Ferie",
    prose: "Le ferie del capocantiere spostano la consegna.",
  },
  {
    codes: "S S",
    concept: "absence",
    lang: "nl",
    note: "Met Vakantie",
    prose: "De vakantie van de uitvoerder verschuift de oplevering.",
  },
  {
    codes: "S S",
    concept: "statusWord",
    lang: "de",
    note: "Freigabe erteilt",
    prose: "Die Freigabe ist erteilt, die Fenster werden bestellt.",
  },
  {
    codes: "S S",
    concept: "statusWord",
    lang: "en",
    note: "Approved",
    prose: "The plans are approved, so the windows can be ordered.",
  },
  {
    codes: "S S",
    concept: "seasonWish",
    lang: "de",
    note: "Frohe Weihnachten",
    prose: "Frohe Weihnachten auch an die Bauleitung!",
  },
  {
    codes: "S S",
    concept: "seasonWish",
    lang: "en",
    note: "Merry Christmas",
    prose: "Merry Christmas to the whole site crew as well!",
  },
];

const firstName = (kit: Kit) => kit.name.split(" ")[0] ?? kit.name;

const noteCases = notes.flatMap(({ codes, concept, lang, note, prose }) => {
  const kit = kitOf(lang);

  return [
    lexiconCase(
      `${concept}:${lang}:original`,
      `"${note}" below the closing and the first name is a note for this mail`,
      [...opening(kit), closingOf(lang), firstName(kit), note],
      `${openingCodes} ${codes} T`
    ),
    typedProse(`${concept}:${lang}`, prose),
  ];
});

const noteInvariants = [...new Set(notes.map(({ concept }) => concept))].map(
  (concept) => {
    const { codes, lang, note } =
      notes.find((item) => item.concept === concept) ?? notes[0];

    const kit = kitOf(lang);

    return withCrlf(
      lexiconCase(
        `${concept}:${lang}:invariant`,
        `"${note}" a blank line below the closing and the first name, with CRLF line endings`,
        [...opening(kit), closingOf(lang), firstName(kit), "", note],
        `${openingCodes} ${codes} T`
      )
    );
  }
);

const senderOf = (kit: Kit) => `${kit.name} <${kit.card.at(-1) ?? ""}>`;

const places = new Map(
  Object.entries({
    de: ["Hafenweg 3", "20457 Hamburg"],
    en: ["12 Quay Street", "Bristol BS1 4AA"],
    es: ["Calle Mayor 12", "28013 Madrid"],
    fr: ["12 rue du Port", "69002 Lyon"],
    it: ["Via Roma 12", "20121 Milano"],
    nl: ["Havenstraat 12", "1011 AB Amsterdam"],
  })
);

const addressCard = (kit: Kit, lang: string) => [
  kit.name,
  kit.card[0] ?? "",
  ...(places.get(lang) ?? []),
  kit.card[1] ?? "",
  siteOf(kit),
];

const answerCase = (
  id: string,
  scenario: string,
  lead: string,
  codes: string
) => {
  const lang = id.split(":")[1] ?? "en";
  const kit = kitOf(lang);
  const card = addressCard(kit, lang);

  return lexiconCase(
    id,
    scenario,
    [kit.greeting, "", lead, "", ...card],
    codes,
    {
      author: kit.name,
      current: { id: "2.2" },
      from: senderOf(kit),
      thread: [
        {
          author: kit.name,
          body: [kit.greeting, "", kit.typed, "", ...card].join("\n"),
          from: kit.card.at(-1),
          id: "2.0",
        },
        {
          author: kit.other,
          body: `${kit.typed}\n\n${kit.other}`,
          from: "colleague@lathe.example",
          id: "2.1",
        },
      ],
    }
  );
};

const leadIns: readonly (readonly [string, string, string, string, string])[] =
  [
    [
      "de",
      "Bitte hierhin.",
      "Hier ist alles für Montag vorbereitet.",
      "F F F F F F",
      "S S S S S S",
    ],
    [
      "en",
      "Send it here.",
      "Here is everything for Monday.",
      "F F F F F F",
      "H H H H H H",
    ],
    [
      "es",
      "Envíalo aquí.",
      "Aquí está todo listo para el lunes.",
      "M M M S S S",
      "S S S S S S",
    ],
    [
      "fr",
      "Envoyez-le ici.",
      "Ici tout est prêt pour lundi.",
      "F F F F F F",
      "S S S S S S",
    ],
    [
      "it",
      "Mandalo qui.",
      "Qui è tutto pronto per lunedì.",
      "F F F F F F",
      "S S S S S S",
    ],
  ];

const leadInCases = [
  ...leadIns.flatMap(([lang, lead, other, kept, hidden]) => [
    answerCase(
      `leadIn:${lang}:original`,
      `the sender's own card sent as the answer below "${lead}" stays in view`,
      lead,
      `M T ${kept}`
    ),
    answerCase(
      `leadIn:${lang}:counterexample`,
      `"${other}" does not hand over the card below it, which is a signature again`,
      other,
      `M T ${hidden}`
    ),
  ]),
  answerCase(
    "leadIn:en:invariant",
    "the lead-in ends with an exclamation mark instead",
    "Put it here!",
    "M T F F F F F F"
  ),
];

const belowRows: readonly (readonly [string, string, string])[] = [
  [
    "de",
    "Kannst du die Zeilen unten prüfen?",
    "Die Zeilen unten stammen aus dem alten Angebot.",
  ],
  [
    "en",
    "Can you check the lines below?",
    "The lines below come from the old offer.",
  ],
  [
    "es",
    "¿Puedes revisar las líneas de abajo?",
    "Las líneas de abajo vienen de la oferta antigua.",
  ],
  [
    "fr",
    "Peux-tu vérifier les lignes ci-dessous ?",
    "Les lignes ci-dessous viennent de l'ancienne offre.",
  ],
  [
    "it",
    "Puoi controllare le righe qui sotto?",
    "Le righe qui sotto vengono dalla vecchia offerta.",
  ],
  [
    "nl",
    "Kun je de regels hieronder nakijken?",
    "De regels hieronder komen uit de oude offerte.",
  ],
];

const belowCase = (
  id: string,
  scenario: string,
  lead: string,
  code: string
) => {
  const kit = kitOf(id.split(":")[1] ?? "en");
  const card = [kit.name, ...kit.card];

  return lexiconCase(
    id,
    scenario,
    [kit.greeting, "", lead, "", ...card],
    `M T ${card.map(() => code).join(" ")}`,
    { from: senderOf(kit) }
  );
};

const belowCases = [
  ...belowRows.flatMap(([lang, asks, says]) => [
    belowCase(
      `belowWord:${lang}:original`,
      "a question about the rows below keeps them typed",
      asks,
      "T"
    ),
    belowCase(
      `belowWord:${lang}:counterexample`,
      "a statement about the rows below asks nothing, and the card folds",
      says,
      "S"
    ),
  ]),
  belowCase(
    "belowWord:en:invariant",
    "another word for below in the question keeps the rows typed too",
    "Is the address underneath still right?",
    "T"
  ),
];

const notices: readonly (readonly [string, string, string])[] = [
  [
    "de",
    "Diese E-Mail ist vertraulich. Wenn Sie sie irrtümlich erhalten haben, geben Sie mir bitte kurz Bescheid und löschen Sie sie.",
    "Geben Sie mir bitte kurz Bescheid, ob der Freitag passt.",
  ],
  [
    "en",
    "This e-mail may contain confidential information. If you are not the intended recipient, please notify me and delete it.",
    "Please let me know whether Friday works for the handover.",
  ],
  [
    "fr",
    "Ce courriel est confidentiel. Si vous l'avez reçu par erreur, prévenez-moi et supprimez-le.",
    "Prévenez-moi si vendredi vous convient pour la réception.",
  ],
];

const noticeCases = notices.flatMap(([lang, notice, prose]) => {
  const kit = kitOf(lang);

  const body = [
    ...opening(kit),
    closingOf(lang),
    kit.name,
    ...kit.card,
    "",
    notice,
  ];

  return [
    lang === "en"
      ? lexiconCase(
          "notifyMe:en:original",
          "a one-person office's notice asks to be told of a misdirected mail",
          body,
          `${openingCodes} S S ${cardCodes(kit, "S")} M`,
          {
            gap: {
              note: "The disclaimer check drops 'notify me', but the paragraph check below a card still reads 'me' as the writer speaking and keeps the notice. It is shown, not hidden, so no typed text is at risk.",
              wanted: ["M", "T", "H", "H", "H", "H", "H", "H"],
            },
          }
        )
      : lexiconCase(
          `notifyMe:${lang}:original`,
          "a one-person office's notice asks to be told of a misdirected mail and stays hidden",
          body,
          `${openingCodes} H H ${cardCodes(kit, "H")} H`
        ),
    typedProse(`notifyMe:${lang}`, prose),
  ];
});

const noticeInvariant = withCrlf(
  lexiconCase(
    "notifyMe:de:invariant",
    "another request to be told, with CRLF line endings",
    [
      ...opening(kitOf("de")),
      "Viele Grüße",
      "Lena Brandt",
      ...kitOf("de").card,
      "",
      "Diese E-Mail ist vertraulich. Wenn Sie sie irrtümlich erhalten haben, benachrichtigen Sie mich bitte und löschen Sie sie.",
    ],
    `${openingCodes} H H H H H H`
  )
);

const referrals: readonly (readonly [string, string, string])[] = [
  [
    "referralLead:de",
    "Bitte wenden Sie sich an Lena",
    "Lena ist ab Montag zuständig",
  ],
  [
    "referralLead:en",
    "Please contact the site office",
    "The site office opens at eight",
  ],
  [
    "referralLead:es",
    "Contacte directamente con Pablo",
    "Pablo lleva la obra desde el lunes",
  ],
  [
    "referralLead:fr",
    "Contactez Camille directement",
    "Camille reprend le dossier lundi",
  ],
  [
    "referral:de",
    "Hier sind die Kontaktdaten von Lena",
    "Lena übernimmt die Daten ab Montag",
  ],
  [
    "referral:en",
    "Here are their contact details",
    "Their details are in the offer",
  ],
  [
    "referral:es",
    "Estos son los datos de contacto de Pablo",
    "Pablo tiene los datos de la obra",
  ],
  ["referral:fr", "Voici ses coordonnées", "Camille a les données du chantier"],
];

const referralCase = (
  id: string,
  scenario: string,
  lead: string,
  code: string
) => {
  const kit = kitOf(id.split(":")[1] ?? "en");
  const domain = kit.card.at(-1)?.split("@")[1] ?? "";
  const colleague = kit.other.split(" ")[0]?.toLowerCase() ?? "";

  const card = [
    kit.other,
    kit.card[0] ?? "",
    `${colleague}@${domain}`,
    kit.card[1] ?? "",
  ];

  return lexiconCase(
    id,
    scenario,
    [kit.greeting, "", kit.typed, "", lead, "", ...card],
    `M T T ${card.map(() => code).join(" ")}`,
    { from: senderOf(kit) }
  );
};

const referralCases = [
  ...referrals.flatMap(([key, lead, other]) => [
    referralCase(
      `${key}:original`,
      `"${lead}" introduces a colleague's card, which stays typed`,
      lead,
      "T"
    ),
    key.endsWith(":en")
      ? typedProse(key, `${lead} when the crane arrives, then we can start.`)
      : referralCase(
          `${key}:counterexample`,
          `"${other}" introduces nothing, and the card below it folds`,
          other,
          "S"
        ),
  ]),
  referralCase(
    "referralLead:de:invariant",
    "the referral ends with a colon",
    "Bitte rufen Sie Lena an:",
    "T"
  ),
  referralCase(
    "referral:en:invariant",
    "the referral names the selected contact",
    "These are the selected contact's details",
    "T"
  ),
];

const helpTeams = new Map(
  Object.entries({
    de: "Ihr Beispiel Werkstatt Team",
    en: "The Harbour Tools team",
    es: "El equipo de Talleres Ortega",
    fr: "L'équipe Atelier Moreau",
    it: "Il vostro Conti team",
    nl: "Uw Jansen team",
  })
);

const helpRows: readonly (readonly [string, string, string, string])[] = [
  [
    "helpLead:de",
    "Fragen? Unser [Hilfe-Center](https://hilfe.beispiel-werkstatt.example) ist jederzeit erreichbar.",
    "Fragen? Antworten Sie einfach, ich nehme sie in die Tagesordnung auf.",
    "M",
  ],
  [
    "helpLead:en",
    "Questions? Reach us any time via our [help center](https://help.harbour-tools.example).",
    "Questions? Just reply and I'll add them to the agenda.",
    "M",
  ],
  [
    "helpLead:es",
    "¿Preguntas? Visite nuestro [centro de ayuda](https://ayuda.talleres-ortega.example).",
    "¿Preguntas? Respóndeme y las añado al orden del día.",
    "M",
  ],
  [
    "helpLead:fr",
    "Des questions ? Consultez notre [centre d'aide](https://aide.atelier-moreau.example).",
    "Des questions ? Répondez-moi et je les ajoute à l'ordre du jour.",
    "M",
  ],
  [
    "helpLead:it",
    "Domande? Consultate le nostre [FAQ](https://faq.conti-arredi.example).",
    "Domande? Rispondimi e le aggiungo all'ordine del giorno.",
    "M",
  ],
  [
    "helpLead:nl",
    "Vragen? Bekijk onze [FAQ](https://faq.jansen-techniek.example).",
    "Vragen? Antwoord gewoon, dan zet ik ze op de agenda.",
    "M",
  ],
  [
    "helpPage:de",
    "Fragen? Unser [Kundenservice](https://service.beispiel-werkstatt.example) ist jederzeit erreichbar.",
    "Fragen? Unsere [Baustelle](https://bau.beispiel-werkstatt.example) ist jederzeit erreichbar.",
    "S",
  ],
  [
    "helpPage:en",
    "Questions? Reach us via our [customer service](https://service.harbour-tools.example).",
    "Questions? Reach us via our [site diary](https://diary.harbour-tools.example).",
    "S",
  ],
  [
    "helpPage:es",
    "¿Preguntas? Visite nuestro [centro de ayuda](https://ayuda.talleres-ortega.example).",
    "¿Preguntas? Visite nuestra [obra](https://obra.talleres-ortega.example).",
    "S",
  ],
  [
    "helpPage:fr",
    "Des questions ? Consultez notre [centre d'aide](https://aide.atelier-moreau.example).",
    "Des questions ? Consultez notre [chantier](https://chantier.atelier-moreau.example).",
    "S",
  ],
];

const helpCase = (
  id: string,
  scenario: string,
  row: string,
  code: string,
  open = false
) => {
  const lang = id.split(":")[1] ?? "en";
  const kit = kitOf(lang);

  return lexiconCase(
    id,
    scenario,
    [...opening(kit), closingOf(lang), helpTeams.get(lang) ?? "", "", row],
    `${openingCodes} ${open ? "* *" : "S S"} ${code}`
  );
};

const helpCases = [
  ...helpRows.flatMap(([key, row, other, otherCode]) => [
    helpCase(
      `${key}:original`,
      "a help row below the team closing of a notification is part of the footer",
      row,
      "S"
    ),
    helpCase(
      `${key}:counterexample`,
      otherCode === "M"
        ? "a question that opens a typed answer stays typed"
        : "a link that names no help page leaves the row in the message",
      other,
      "T",
      true
    ),
  ]),
  withCrlf(
    helpCase(
      "helpLead:en:invariant",
      "the help row with CRLF line endings",
      "Need help? Reach us any time via our [help center](https://help.harbour-tools.example).",
      "S"
    )
  ),
  helpCase(
    "helpPage:en:invariant",
    "a help label with an article",
    "Questions? Visit [the help desk](https://help.harbour-tools.example).",
    "S"
  ),
];

const tails: readonly (readonly [string, string, string])[] = [
  [
    "event:de",
    "Neuigkeiten finden Sie in unserem [Newsletter](https://beispiel-werkstatt.example/news).\nUnser Kongress findet vom 3. bis 5. Juni 2027 statt.",
    "S",
  ],
  [
    "event:en",
    "News in our [newsletter](https://harbour-tools.example/news).\nOur conference runs from 3 to 5 June 2027.",
    "S",
  ],
  [
    "eventChange:de",
    "Neuigkeiten finden Sie in unserem [Newsletter](https://beispiel-werkstatt.example/news).\nDer Kongress findet nicht am 3. bis 5. Juni 2027 statt.",
    "T",
  ],
  [
    "eventChange:en",
    "News in our [newsletter](https://harbour-tools.example/news).\nThe conference on 5 June 2027 was postponed.",
    "T",
  ],
  ["attentionHeading:de", "**Wichtig:**", "S"],
  ["attentionHeading:en", "**Important:**", "S"],
  [
    "addressWord:de",
    "**Neue Adresse: Hafenweg 3, 20457 Hamburg**\nBeispiel Werkstatt GmbH\nAmtsgericht Hamburg, HRB 12345",
    "S",
  ],
  ["addressWord:en", "**New address: 1200 Harbor Drive, Seattle 98101**", "S"],
  ["relocationWord:de", "**Seit 1. März am neuen Standort**", "S"],
  ["relocationWord:en", "**Moved to 1200 Harbor Drive on 1 March**", "S"],
];

const tailProse = new Map(
  Object.entries({
    "addressWord:de":
      "Die Adresse der Baustelle ist Hafenweg 3, 20457 Hamburg.",
    "addressWord:en":
      "The address of the site is 1200 Harbor Drive, Seattle 98101.",
    "attentionHeading:de": "Wichtig: Bitte unterschreiben Sie bis Freitag.",
    "attentionHeading:en": "Important: please sign by Friday.",
    "event:de": "Der Kongress findet vom 3. bis 5. Juni 2027 in Halle 4 statt.",
    "event:en": "The conference runs from 3 to 5 June 2027 in hall 4.",
    "eventChange:de":
      "Die Tagung am 5. Juni 2027 entfällt, wir treffen uns stattdessen am Montag.",
    "eventChange:en": "The conference is not on 5 June 2027 but a week later.",
    "relocationWord:de": "Das Lager ist seit 1. März am neuen Standort.",
    "relocationWord:en": "The warehouse moved to 1200 Harbor Drive on 1 March.",
  })
);

const tailCase = (id: string, scenario: string, rows: string, code: string) => {
  const lang = id.split(":")[1] ?? "en";
  const kit = kitOf(lang);
  const [street = "", city = ""] = places.get(lang) ?? [];

  return lexiconCase(
    id,
    scenario,
    [
      kit.greeting,
      "",
      kit.typed,
      "",
      closingOf(lang),
      "",
      kit.name,
      "",
      kit.card[0] ?? "",
      street,
      city,
      "",
      kit.card[1] ?? "",
      "",
      kit.card[2] ?? "",
      "",
      siteOf(kit),
      "",
      ...rows.split("\n"),
    ],
    `M T S S S S S S S S ${rows
      .split("\n")
      .map(() => code)
      .join(" ")}`,
    { author: kit.name, from: senderOf(kit), thread: [] }
  );
};

const tailCases = [
  ...tails.flatMap(([key, row, code]) => [
    tailCase(
      `${key}:original`,
      code === "S"
        ? "a campaign or notice row below the card belongs to the footer"
        : "a changed event below the card is news for this mail and stays typed",
      row,
      code
    ),
    typedProse(key, tailProse.get(key) ?? ""),
  ]),
  ...[
    [
      "event:de:invariant",
      "Neuigkeiten finden Sie in unserem [Newsletter](https://beispiel-werkstatt.example/news).\n**Save the date: Kongress am 5. Juni 2027**",
      "S",
    ],
    [
      "eventChange:en:invariant",
      "News in our [newsletter](https://harbour-tools.example/news).\nThe conference on 5 June 2027 is cancelled.",
      "T",
    ],
    ["attentionHeading:de:invariant", "**Achtung:**", "S"],
    [
      "addressWord:de:invariant",
      "**Unsere Anschrift: Hafenweg 3, 20457 Hamburg**\nBeispiel Werkstatt GmbH\nAmtsgericht Hamburg, HRB 12345",
      "S",
    ],
    [
      "relocationWord:en:invariant",
      "**Located at 1200 Harbor Drive since 2027**",
      "S",
    ],
  ].map(([id = "", row = "", code = ""]) =>
    withCrlf(
      tailCase(id, "the same kind of row with CRLF line endings", row, code)
    )
  ),
];

const meetings: readonly (readonly [string, string, string])[] = [
  ["de", "Besprechung beitreten", "Kenncode: 4711"],
  ["en", "Join the meeting", "Passcode: 4711"],
  ["es", "Unirse a la reunión", "ID: 855 1234 5678"],
  ["fr", "Rejoindre la réunion", "ID: 855 1234 5678"],
  ["it", "Partecipa alla riunione", "ID: 855 1234 5678"],
  ["nl", "Deelnemen aan de vergadering", "ID: 855 1234 5678"],
];

const zoom = "https://us02web.zoom.us/j/8551234";

const meetingCase = (
  id: string,
  scenario: string,
  rows: readonly string[],
  codes: string
) => {
  const kit = kitOf(id.split(":")[1] ?? "en");

  return lexiconCase(
    id,
    scenario,
    [kit.greeting, "", kit.typed, "", "-- ", kit.name, "", ...rows],
    `M T S S ${codes}`
  );
};

const meetingCases = [
  ...meetings.flatMap(([lang, heading, detail]) => [
    meetingCase(
      `meetingWord:${lang}:original`,
      `"${heading}" heads the join link of a meeting block`,
      [heading, zoom, detail],
      "M M M"
    ),
    meetingCase(
      `meetingJoin:${lang}:original`,
      `"${heading}" heads the join link of a meeting block`,
      [heading, zoom],
      "M M"
    ),
    typedProse(
      `meetingWord:${lang}`,
      `${heading} ${lang === "de" ? "können wir auch morgen." : "— tomorrow works as well."}`
    ),
    typedProse(
      `meetingJoin:${lang}`,
      `${heading} ${lang === "de" ? "können wir auch morgen." : "— tomorrow works as well."}`
    ),
  ]),
  meetingCase(
    "meetingService:en:invariant",
    "a service name heads the join link",
    ["Zoom", zoom],
    "M M"
  ),
  meetingCase(
    "meetingWord:en:invariant",
    "a meeting heading two rows above the link",
    ["Weekly site call", "Join on your computer", zoom],
    "M M M"
  ),
  meetingCase(
    "meetingJoin:de:invariant",
    "the join heading with a detail row",
    ["Klicken Sie hier, um teilzunehmen", zoom, "Passwort: 4711"],
    "M M M"
  ),
  meetingCase(
    "dialIn:de:original",
    "a dial-in row below the link belongs to the block",
    ["Besprechung beitreten", zoom, "Einwahl: +49 30 1234 5678"],
    "M M M"
  ),
  meetingCase(
    "dialIn:en:original",
    "a dial-in row below the link belongs to the block",
    ["Join the meeting", zoom, "Meeting ID: 855 1234 5678"],
    "M M M"
  ),
  meetingCase(
    "dialIn:en:invariant",
    "a PIN row below the link",
    ["Join the meeting", zoom, "PIN: 4711"],
    "M M M"
  ),
  meetingCase(
    "meetingDetail:de:original",
    "a password row below the link belongs to the block",
    ["Besprechung beitreten", zoom, "Passwort: 4711"],
    "M M M"
  ),
  meetingCase(
    "meetingDetail:en:original",
    "a tap-to-join row below the link belongs to the block",
    ["Join the meeting", zoom, "One tap mobile: +441234567890,,8551234#"],
    "M M M"
  ),
  meetingCase(
    "meetingDetail:en:invariant",
    "a password row below the link",
    ["Join the meeting", zoom, "Password: 4711"],
    "M M M"
  ),
  typedProse("dialIn:de", "Die Einwahl klappt bei mir erst ab Montag wieder."),
  typedProse("dialIn:en", "The dial-in only works for me from Monday."),
  typedProse(
    "meetingDetail:de",
    "Das Passwort für die Pläne schicke ich separat."
  ),
  typedProse(
    "meetingDetail:en",
    "I'll send the password for the plans separately."
  ),
  ...[
    [
      "de",
      "Thema: Bauabnahme",
      "Das Thema der Bauabnahme klären wir am Montag.",
    ],
    [
      "en",
      "Topic: Site handover",
      "The topic of the handover is still open until Monday.",
    ],
    [
      "es",
      "Tema: Entrega de obra",
      "El tema de la entrega queda abierto hasta el lunes.",
    ],
    [
      "fr",
      "Sujet : Réception du chantier",
      "Le sujet de la réception reste ouvert jusqu'à lundi.",
    ],
    [
      "it",
      "Ordine del giorno: Consegna",
      "L'ordine del giorno della consegna resta aperto fino a lunedì.",
    ],
  ].flatMap(([lang = "", field = "", prose = ""]) => [
    meetingCase(
      `agendaLabel:${lang}:original`,
      `"${field}" below a heading belongs to the block`,
      ["Site handover", field, zoom],
      "M M M"
    ),
    typedProse(`agendaLabel:${lang}`, prose),
  ]),
  meetingCase(
    "agendaLabel:en:invariant",
    "a topic field with a full-width colon",
    ["Site handover", "Topic：Site handover", zoom],
    "M M M"
  ),
];

const monthAbbreviations: readonly (readonly [string, string, string])[] = [
  ["de", "Urlaub vom 2. bis 9. Okt", "Der Termin am 9. Okt. bleibt."],
  ["en", "Out of office 3–7 Mar", "The handover on 7 Mar stays as planned."],
  ["fr", "Congé du 2 au 9 déc", "La réception du 9 déc. est maintenue."],
];

const absenceCase = (id: string, scenario: string, row: string) => {
  const lang = id.split(":")[1] ?? "en";
  const kit = kitOf(lang);

  const card = [
    closingOf(lang),
    kit.name,
    kit.card[0] ?? "",
    row,
    kit.card[1] ?? "",
    siteOf(kit),
  ];

  return lexiconCase(
    id,
    scenario,
    [kit.greeting, "", kit.typed, "", ...card],
    "M T H H H F H H",
    {
      author: kit.name,
      from: senderOf(kit),
      thread: [
        {
          author: kit.name,
          body: [kit.greeting, "", kit.typed, "", ...card].join("\n"),
          from: senderOf(kit),
        },
        {
          author: kit.other,
          body: `${kit.typed}\n\n${kit.other}`,
          from: "colleague@lathe.example",
        },
      ],
    }
  );
};

const monthCases = [
  ...monthAbbreviations.flatMap(([lang, row, prose]) => [
    absenceCase(
      `monthAbbreviation:${lang}:original`,
      "a dated absence inside the card stays in view",
      row
    ),
    typedProse(`monthAbbreviation:${lang}`, prose),
  ]),
  withCrlf(
    absenceCase(
      "monthAbbreviation:en:invariant",
      "a dated absence with CRLF line endings",
      "Annual leave 3 Mar to 7 Mar"
    )
  ),
];

export const cases: SectionCase[] = [
  ...firstPersonCases,
  ...noteCases,
  ...noteInvariants,
  ...leadInCases,
  ...belowCases,
  ...noticeCases,
  noticeInvariant,
  ...referralCases,
  ...helpCases,
  ...tailCases,
  ...meetingCases,
  ...monthCases,
];
