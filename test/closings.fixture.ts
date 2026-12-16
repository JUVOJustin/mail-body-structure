import { coded } from "./sections.test-utils.ts";
import type { Code, Row, SectionCase } from "./sections.test-utils.ts";

const single: SectionCase[] = [
  {
    from: "m.engel@kaltwerk-anlagen.example",
    id: "de-full-card-from",
    lang: "de",
    rows: [
      ["M", "Sehr geehrter Herr Oberle,"],
      "",
      ["T", "vielen Dank für Ihre Anfrage vom 4. Dezember."],
      [
        "T",
        "Anbei erhalten Sie unser Angebot für die Wartung der beiden Kühlzellen in Ihrem Lager in Bremen.",
      ],
      [
        "T",
        "Bitte prüfen Sie insbesondere Position 3, da sich der Ersatzteilpreis geändert hat.",
      ],
      "",
      ["S", "Mit freundlichen Grüßen"],
      "",
      ["S", "Miriam Engel"],
      ["S", "Projektleitung Service"],
      "",
      ["S", "Kaltwerk Anlagenbau GmbH"],
      ["S", "Anna-Muster-Straße 18"],
      ["S", "12307 Northport"],
      "",
      ["S", "Tel.: +49 30 12345-210"],
      ["S", "Fax: +49 30 12345-299"],
      ["S", "E-Mail: m.engel@kaltwerk-anlagen.example"],
      ["S", "Web: www.kaltwerk-anlagen.example"],
      "",
      ["S", "Geschäftsführer: Dr. Henrik Paulsen, Sabine Wrede"],
      ["S", "Amtsgericht Northport HRB 31544"],
      ["S", "USt-IdNr.: DE298765431"],
    ],
    scenario: "full business card, From matches the card",
  },
  {
    id: "de-full-card-no-from",
    lang: "de",
    rows: [
      ["M", "Guten Tag Frau Albers,"],
      "",
      [
        "T",
        "wir benötigen für die Baustelle in Marktoberdorf noch 40 Leimbinder in 12 m Länge.",
      ],
      ["T", "Können Sie bis Ende KW 3 liefern?"],
      [
        "T",
        "Bitte senden Sie uns eine kurze Bestätigung mit dem voraussichtlichen Liefertermin.",
      ],
      "",
      ["S", "Freundliche Grüße"],
      "",
      ["S", "Felix Kranz"],
      ["S", "Einkauf"],
      "",
      ["S", "Brettschneider Holzbau GmbH"],
      ["S", "Am Sägewerk 7"],
      ["S", "12600 Northport"],
      ["S", "Telefon 030 1234 56-14"],
      ["S", "Telefax 030 1234 56-50"],
      ["S", "f.kranz@brettschneider-holzbau.example"],
      ["S", "https://www.brettschneider-holzbau.example"],
      "",
      ["S", "Geschäftsführer: Tobias Brettschneider"],
      ["S", "Registergericht Northport (Nord), HRB 8812"],
      ["S", "USt-IdNr. DE812345670"],
    ],
    scenario: "full business card, no From",
  },

  {
    from: "o.mensah@harbourline-logistics.example",
    id: "en-card-company-number-from",
    lang: "en",
    rows: [
      ["M", "Hi Priya,"],
      "",
      ["T", "Thanks for sending the revised packing list."],
      [
        "T",
        "We can collect the pallets from your Leeds warehouse on Thursday morning between 8 and 10.",
      ],
      ["T", "Could you confirm the dock number before Wednesday?"],
      "",
      ["S", "Best regards,"],
      ["S", "Osei Mensah"],
      ["S", "Senior Account Manager | Harbourline Logistics"],
      ["S", "T: +44 113 496 0712 | M: +44 7700 900418"],
      ["S", "www.harbourline-logistics.example"],
      "",
      [
        "S",
        "Harbourline Logistics Ltd is registered in England and Wales, company number 09876543.",
      ],
    ],
    scenario:
      "card with pipe rows and a registered-company sentence, From matches",
  },
  {
    id: "en-card-legal-labels",
    lang: "en",
    rows: [
      ["M", "Dear Mr Gallagher,"],
      "",
      [
        "T",
        "Please find attached the signed variation order for the roof works at Kingsmead School.",
      ],
      ["T", "The revised completion date is 27 February."],
      "",
      ["S", "Kind regards,"],
      "",
      ["S", "Harriet Doyle"],
      ["S", "Contracts Manager"],
      ["S", "Ashcombe Building Services Ltd"],
      ["S", "T: 0117 496 0384"],
      ["S", "E: harriet.doyle@ashcombe-bs.example"],
      "",
      ["S", "Registered office: 3 Harbour Quay, Northport ZZ1 6DZ"],
      ["S", "Registered in England and Wales: Company No. 07123498"],
      ["S", "VAT No.: GB 284 7731 06"],
    ],
    scenario: "card with legal rows in label form, no From",
  },

  {
    id: "fr-card",
    lang: "fr",
    rows: [
      ["M", "Bonjour Monsieur Laurent,"],
      "",
      [
        "T",
        "Suite à notre échange téléphonique, je vous confirme la réservation de la salle Opéra pour le séminaire du 12 février.",
      ],
      ["T", "Le devis signé est à nous retourner avant vendredi."],
      "",
      ["S", "Cordialement,"],
      "",
      ["S", "Claire Dufresne"],
      ["S", "Responsable événementiel"],
      ["S", "Hôtel Le Comptoir Bourse"],
      ["S", "12 rue du Port, 00002 Northport"],
      ["S", "Tél. : +33 1 00 00 08 37"],
      ["S", "claire.dufresne@comptoir-bourse.example"],
      ["S", "www.comptoir-bourse.example"],
    ],
    scenario: "card under Cordialement",
  },
  {
    id: "it-card",
    lang: "it",
    rows: [
      ["M", "Gentile dott.ssa Ferraro,"],
      "",
      [
        "T",
        "le invio in allegato il preventivo aggiornato per la fornitura delle sedute per la sala conferenze.",
      ],
      ["T", "I tempi di consegna sono di circa sei settimane dall'ordine."],
      "",
      ["S", "Cordiali saluti"],
      "",
      ["S", "Marco Bellandi"],
      ["S", "Ufficio commerciale"],
      ["S", "Arredi Bellandi S.r.l."],
      ["S", "Via del Porto 12, 00123 Northport"],
      ["S", "Tel. +39 000 000 7730"],
      ["S", "Cell. +39 300 000 9054"],
      ["S", "m.bellandi@arredibellandi.example"],
    ],
    scenario: "card under Cordiali saluti",
  },
  {
    id: "es-card",
    lang: "es",
    rows: [
      ["M", "Hola Javier:"],
      "",
      [
        "T",
        "Te adjunto la factura de noviembre corregida con el nuevo número de pedido.",
      ],
      ["T", "¿Puedes confirmarme que ya está dada de alta en vuestro sistema?"],
      "",
      ["S", "Un saludo,"],
      "",
      ["S", "Lucía Ortega Ruiz"],
      ["S", "Administración"],
      ["S", "Talleres Ortega Hermanos, S.L."],
      ["S", "Calle del Puerto 22, 2.º B"],
      ["S", "00013 Northport"],
      ["S", "Tel.: +34 900 00 22 71"],
      ["S", "lucia.ortega@talleresortega.example"],
    ],
    scenario: "card under Un saludo",
  },
  {
    id: "pl-card",
    lang: "pl",
    rows: [
      ["M", "Dzień dobry Pani Anno,"],
      "",
      ["T", "przesyłam w załączniku harmonogram dostaw na styczeń."],
      [
        "T",
        "Proszę o informację, czy termin 14 stycznia jest dla Państwa odpowiedni.",
      ],
      "",
      ["S", "Pozdrawiam"],
      ["S", "Tomasz Wiśniewski"],
      ["S", "Kierownik ds. logistyki"],
      ["S", "Drewpol Sp. z o.o."],
      ["S", "ul. Portowa 5"],
      ["S", "00-827 Northport"],
      ["S", "tel. +48 00 000 44 92"],
      ["S", "kom. +48 600 000 567"],
      ["S", "t.wisniewski@drewpol.example"],
    ],
    scenario: "card under Pozdrawiam",
  },

  {
    id: "nl-card-met-vriendelijke-groet",
    lang: "nl",
    rows: [
      ["M", "Beste Sanne,"],
      "",
      [
        "T",
        "Hierbij stuur ik je de offerte voor het onderhoud van de liften in jullie pand aan de Keizersgracht.",
      ],
      ["T", "Kun je laten weten of de planning in week 6 akkoord is?"],
      "",
      ["S", "Met vriendelijke groet,"],
      "",
      ["S", "Ruud van der Meulen"],
      ["S", "Accountmanager"],
      ["S", "Liftservice Amstel B.V."],
      ["S", "Havenweg 41"],
      ["S", "9014 ZZ Northport"],
      ["S", "T +31 00 000 4417"],
      ["S", "E ruud.vandermeulen@liftservice-amstel.example"],
    ],
    scenario: "card under Met vriendelijke groet",
  },
  {
    id: "nl-card-groeten",
    lang: "nl",
    rows: [
      ["M", "Hoi Bram,"],
      "",
      [
        "T",
        "De nieuwe sleutels voor de opslagruimte liggen vanaf morgen bij de receptie.",
      ],
      ["T", "Wil je ze voor vrijdag ophalen?"],
      "",
      ["S", "Groeten,"],
      ["S", "Femke de Jong"],
      ["S", "Facilitair medewerker"],
      ["S", "Bureau Lindeboom"],
      ["S", "+31 00 000 8890"],
    ],
    scenario: "short card under Groeten",
  },
  {
    id: "uk-card",
    lang: "en-GB",
    rows: [
      ["M", "Hello Tom,"],
      "",
      ["T", "I've attached the floor plans for the second-floor refit."],
      ["T", "Our electrician will be on site from 9am on Monday."],
      "",
      ["S", "Best wishes,"],
      "",
      ["S", "Eleanor Fitch"],
      ["S", "Office Manager"],
      ["S", "Pennant & Rowe Architects"],
      ["S", "14 High Street, Northport ZZ1 2AA"],
      ["S", "Tel: 0117 496 0215"],
      ["S", "eleanor@pennantrowe.example"],
    ],
    scenario: "card with a UK postcode",
  },
  {
    id: "us-card",
    lang: "en-US",
    rows: [
      ["M", "Hi Danielle,"],
      "",
      [
        "T",
        "Following up on our call, I've attached the signed W-9 and the updated certificate of insurance.",
      ],
      [
        "T",
        "Let me know if accounting needs anything else to set us up as a vendor.",
      ],
      "",
      ["S", "Best,"],
      ["S", "Marcus Lee"],
      ["S", "Operations Director"],
      ["S", "Prairie Sign & Graphics, Inc."],
      ["S", "1450 Harbor Avenue, Suite 200"],
      ["S", "Springfield, IL 62701"],
      ["S", "Office: (217) 555-0143 | Cell: (217) 555-0198"],
      ["S", "mlee@prairiesign.example"],
    ],
    scenario: "card with a US suite address",
  },
  {
    id: "ch-card",
    lang: "de-CH",
    rows: [
      ["M", "Grüezi Frau Baumann"],
      "",
      [
        "T",
        "Gerne bestätige ich Ihnen den Termin für die Heizungsrevision am Dienstag, 20. Januar, ab 8 Uhr.",
      ],
      ["T", "Bitte sorgen Sie dafür, dass der Heizraum zugänglich ist."],
      "",
      ["S", "Freundliche Grüsse"],
      "",
      ["S", "Reto Ammann"],
      ["S", "Servicetechniker"],
      "",
      ["S", "Ammann Haustechnik AG"],
      ["S", "Hafenstrasse 99"],
      ["S", "CH-8001 Zürich"],
      ["S", "Tel. +41 00 000 27 60"],
      ["S", "reto.ammann@ammann-haustechnik.example"],
      ["S", "www.ammann-haustechnik.example"],
    ],
    scenario: "card with a CH- postcode",
  },

  {
    from: "k.hoffmann@druckerei-seeblick.example",
    id: "de-card-no-signoff-from",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Wendt,"],
      "",
      [
        "T",
        "die Probedrucke für den Katalog sind fertig und gehen heute mit DHL an Sie raus.",
      ],
      ["T", "Die Sendungsnummer schicke ich Ihnen separat."],
      "",
      ["S", "Katrin Hoffmann"],
      ["S", "Druckvorstufe"],
      ["S", "Druckerei Seeblick GmbH & Co. KG"],
      ["S", "Rathausplatz 1 · 12131 Northport"],
      ["S", "Telefon +49 30 1234 51-30"],
      ["S", "k.hoffmann@druckerei-seeblick.example"],
    ],
    scenario: "card without a sign-off, From matches",
  },
  {
    id: "en-card-no-signoff-no-from",
    lang: "en",
    rows: [
      ["M", "Hi Grace,"],
      "",
      [
        "T",
        "The meeting room on level 4 is booked for your workshop on the 9th from 1 pm to 5 pm.",
      ],
      ["T", "Catering is ordered for twelve people."],
      "",
      ["S", "Jonah Whitfield"],
      ["S", "Facilities Coordinator"],
      ["S", "Lakeview Business Centre"],
      ["S", "200 King's Wharf West, Northport, ON M0M 0M0"],
      ["S", "+1 416 555 0176"],
      ["S", "jonah.whitfield@lakeviewbc.example"],
    ],
    scenario: "card without a sign-off, no From",
  },

  {
    id: "de-closing-name",
    lang: "de",
    rows: [
      ["M", "Hallo Sabine,"],
      "",
      ["T", "ich habe die Rechnung an die Buchhaltung weitergeleitet."],
      ["T", "Die Zahlung sollte bis Ende der Woche bei euch eingehen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Ulrike Brandes"],
    ],
    scenario: "closing and name only",
  },
  {
    id: "en-closing-name",
    lang: "en",
    rows: [
      ["M", "Hi Ben,"],
      "",
      [
        "T",
        "I've updated the shared calendar with the new delivery slots for January.",
      ],
      "",
      ["S", "Kind regards,"],
      ["S", "Nadia Karimi"],
    ],
    scenario: "closing and name only",
  },

  {
    id: "en-thanks-first-name",
    lang: "en",
    rows: [
      ["M", "Hi Oliver,"],
      "",
      [
        "T",
        "Could you send me the login for the supplier portal again? The old link has expired.",
      ],
      "",
      ["*", "Thanks!"],
      "",
      ["*", "Rosa"],
    ],
    scenario: "Thanks! and a first name (ambiguous, see header)",
  },
  {
    id: "en-thanks-full-name",
    lang: "en",
    rows: [
      ["M", "Hi Mark,"],
      "",
      [
        "T",
        "The revised drawings for the loading bay are attached. Let me know if the dimensions still work for your crew.",
      ],
      "",
      ["S", "Thanks,"],
      ["S", "Dana Whitfield"],
    ],
    scenario: "Thanks, and a full name end the mail (folded, see header)",
  },
  {
    from: "priya.raman@northwind-supplies.example",
    id: "en-many-thanks-name-title-contact",
    lang: "en",
    rows: [
      ["M", "Hello Jakob,"],
      "",
      [
        "T",
        "We received the signed order form and will ship the first pallet on Monday.",
      ],
      "",
      ["S", "Many thanks,"],
      "",
      ["S", "Priya Raman"],
      ["S", "Account Manager"],
      ["S", "Northwind Supplies Ltd"],
      ["S", "+44 20 7946 0123"],
      ["S", "priya.raman@northwind-supplies.example"],
    ],
    scenario: "Many thanks, a full name, title, company and contact rows",
  },
  {
    id: "en-thanks-and-regards-name-title",
    lang: "en",
    rows: [
      ["M", "Dear Ms. Okafor,"],
      "",
      [
        "T",
        "please find the updated price list for 2027 attached to this email.",
      ],
      "",
      ["S", "Thanks and regards,"],
      ["S", "Tomasz Nowak"],
      ["S", "Procurement Lead"],
    ],
    scenario: "Thanks and regards, a full name and a title",
  },
  {
    id: "en-thanks-sentence-name",
    lang: "en",
    rows: [
      ["M", "Hi Oliver,"],
      "",
      ["T", "Thanks, that helps a lot."],
      "",
      ["*", "Dana Whitfield"],
    ],
    scenario: "guard: a thanking sentence above a full name stays message",
  },
  {
    from: "martin@hale-studio.example",
    id: "en-card-tagline-separator",
    lang: "en",
    rows: [
      ["M", "Hi Lena,"],
      "",
      ["T", "I will send the proofs on Friday. I Hope The Colours Work."],
      "",
      ["S", "Best regards,"],
      ["S", "Martin Hale"],
      "",
      ["S", "**Design I Print I Web**"],
      ["S", "Hale Studio"],
      ["S", "<https://www.hale-studio.example>"],
    ],
    scenario:
      "a tagline with capital I separators in the card; a typed line with the pronoun stays",
  },

  {
    id: "de-closing-name-title",
    lang: "de",
    rows: [
      ["M", "Sehr geehrte Damen und Herren,"],
      "",
      [
        "T",
        "die Prüfberichte zur Charge 2024-117 liegen nun vollständig vor und sind im Anhang beigefügt.",
      ],
      ["T", "Rückfragen beantworte ich gern telefonisch."],
      "",
      ["S", "Beste Grüße"],
      ["S", "Dr. Stefanie Krüger"],
      ["S", "Leiterin Qualitätssicherung"],
    ],
    scenario: "closing, name and title, no contact rows",
  },
  {
    id: "en-closing-name-title",
    lang: "en",
    rows: [
      ["M", "Hello Ms Laine,"],
      "",
      ["T", "It was a pleasure meeting you at the trade fair in Helsinki."],
      [
        "T",
        "I'd be glad to arrange a short call next week to discuss a pilot.",
      ],
      "",
      ["S", "Warm regards,"],
      ["S", "Daniel Osei"],
      ["S", "Head of Partnerships"],
    ],
    scenario: "closing, name and title, no contact rows",
  },

  {
    id: "de-short-reply-closing-name",
    lang: "de",
    rows: [["T", "Danke, passt!"], "", ["S", "Viele Grüße"], ["S", "Anna"]],
    scenario: "a one-line answer above a closing and name",
  },

  {
    id: "de-closing-typed-below",
    lang: "de",
    rows: [
      ["M", "Hallo Jan,"],
      "",
      ["T", "anbei die Liste für morgen."],
      "",
      ["*", "Viele Grüße"],
      ["T", "und bis morgen beim Termin!"],
    ],
    scenario: "a closing that a typed row continues",
  },

  {
    id: "en-name-list-above-card",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "These colleagues will join the site visit on Thursday:"],
      "",
      ["T", "- Simon Roth"],
      "",
      ["T", "- Martina Weber"],
      "",
      ["S", "Kind regards"],
      ["S", "Anna Berg"],
      ["S", "Berg Consulting"],
      ["S", "+49 30 555 0101"],
      ["S", "anna.berg@berg-consulting.example"],
    ],
    scenario: "a typed list of names above a card",
  },
  {
    from: "vertrag@calvera-insurance.example",
    id: "card-no-signoff-letter-labels-legal",
    lang: "de",
    rows: [
      [
        "M",
        "![Calvera Logo](https://assets.calvera-insurance.example/mail/logo.png)",
      ],
      "",
      ["M", "Sehr geehrte Damen und Herren,"],
      "",
      [
        "T",
        "anbei senden wir Ihnen die Unterlagen zur Anpassung Ihres Beitrags für 2027.",
      ],
      "",
      ["T", "Für Rückfragen erreichen Sie uns werktags von 8 bis 18 Uhr."],
      "",
      ["S", "**Jonas Reiter**"],
      "",
      ["S", "Vertragsservice Gewerbekunden"],
      "",
      ["S", "Calvera Deutschland"],
      "",
      ["S", "**E**"],
      "",
      ["S", "vertrag@calvera-insurance.example"],
      "",
      ["S", "**T**"],
      "",
      ["S", "49 0301234500"],
      "",
      ["S", "[Calvera.example](https://www.calvera-insurance.example)"],
      "",
      [
        "S",
        "[![Banner](https://assets.calvera-insurance.example/mail/banner_de.jpg)](https://www.calvera-insurance.example/aktion)",
      ],
      "",
      [
        "S",
        "Vertraulich: Der Inhalt ist nur für die adressierte Person gedacht und darf nicht weitergegeben werden.",
      ],
      "",
      ["S", "Unternehmens-Information"],
      "",
      [
        "S",
        "Calvera SE ist ein Versicherungsunternehmen mit Sitz und Zulassung in Luxemburg.",
      ],
      "",
      ["S", "Handelsregister Luxemburg: B123456."],
      "",
      [
        "S",
        "Hauptsitz: 12 Rue des Tilleuls, L-1234 Luxemburg. Verwaltungsrat: Anne Meyer, Paul Ries.",
      ],
      "",
      ["S", "Niederlassung Deutschland: Amtsgericht Northport HRB 998877."],
      "",
      ["S", "Hauptbevollmächtigte der Niederlassung Deutschland: Sabine Ott"],
      "",
      ["S", "Nutzung Ihrer personenbezogenen Daten"],
      "",
      [
        "S",
        "Ihre Daten nutzen wir für die Prüfung von Anträgen, die Vertragsverwaltung und die Regulierung von Schäden.",
      ],
      "",
      [
        "S",
        "Mehr dazu in unserer Datenschutzerklärung: [calvera-insurance.example/datenschutz](https://www.calvera-insurance.example/datenschutz).",
      ],
    ],
    scenario:
      "no sign-off: bold name, title, one-letter label rows, banner, disclaimer and a long legal block",
  },
];

const shortCard = ["Paula Reinholt", "Atelier Nordlicht", "+49 30 1234 5120"];

const closings: readonly (readonly [string, string, string, string])[] = [
  [
    "LG",
    "de",
    "Hi Jana,",
    "Die Fotos vom Messestand habe ich in den gemeinsamen Ordner gelegt.",
  ],
  ["VG", "de", "Hallo Herr Kurz,", "Der Termin am Donnerstag passt mir gut."],
  [
    "Lieben Gruß",
    "de",
    "Liebe Frau Petersen,",
    "Danke für Ihre rasche Antwort zu den Entwürfen.",
  ],
  [
    "Viele Grüße",
    "de",
    "Hallo zusammen,",
    "Das Update ist eingespielt, bitte testet die Suche noch einmal.",
  ],
  [
    "Kind regards",
    "en",
    "Hi Chloe,",
    "The parcel left our studio this morning.",
  ],
  [
    "Cheers",
    "en",
    "Hey Sam,",
    "Just dropped the new menu PDFs into the website folder.",
  ],
  [
    "Groetjes",
    "nl",
    "Hoi Lotte,",
    "Ik heb de foto's van de opening in de gedeelde map gezet.",
  ],
  [
    "Bien à vous",
    "fr",
    "Madame Girard,",
    "Je vous confirme notre présence au salon de Lyon le 5 mars.",
  ],
];

const informal = closings.map(
  ([closing, lang, greeting, text]) =>
    ({
      id: `closing-${closing
        .normalize("NFD")
        .replaceAll(/\p{M}/gu, "")
        .replaceAll("ß", "ss")
        .toLowerCase()
        .replaceAll(/\W+/gu, "-")}`,
      lang,
      rows: [
        ["M", greeting],
        "",
        ["T", text],
        "",
        ["S", closing],
        ...coded("S", shortCard),
      ],
      scenario: `short card under ${closing}`,
    }) satisfies SectionCase
);

const delimiters: SectionCase[] = [
  {
    id: "delimiter-name-company",
    lang: "en",
    rows: [
      ["M", "Hi Lars,"],
      "",
      ["T", "the staging server is back up after the disk replacement."],
      ["T", "Please re-run your import job when you get a chance."],
      "",
      ["S", "-- "],
      ["S", "Henrik Solberg"],
      ["S", "Fjordbyte AS"],
    ],
    scenario: "`-- ` delimiter, name and company",
  },

  {
    id: "double-dash-card",
    lang: "de",
    rows: [
      ["M", "Hallo Amira,"],
      "",
      ["T", "anbei der korrigierte Stundenzettel für Dezember."],
      "",
      ["S", "--"],
      ["S", "Yusuf Demir"],
      ["S", "Demir Elektrotechnik e.K."],
      ["S", "Ringstraße 40, 12787 Northport"],
      ["S", "Tel. 030 1234 33 18"],
      ["S", "info@demir-elektro.example"],
    ],
    scenario: "`--` without trailing space above a card",
  },
  {
    id: "double-dash-divider",
    lang: "de",
    rows: [
      ["M", "Hallo Ines,"],
      "",
      [
        "T",
        "kannst du mir sagen, ob die Rechnung 2025-0412 schon bezahlt ist?",
      ],
      "",
      ["M", "--"],
      "",
      [
        "T",
        "Und noch etwas anderes: Hast du die neue Bankverbindung schon im System hinterlegt?",
      ],
      "",
      ["S", "Gruß"],
      ["S", "Karsten"],
    ],
    scenario: "`--` as a divider between two typed questions",
  },

  {
    id: "delimiter-then-question",
    lang: "en",
    rows: [
      ["M", "Hi Mia,"],
      "",
      ["T", "I've uploaded the draft brochure to the shared drive."],
      "",
      ["S", "-- "],
      ["S", "Leon"],
      "",
      [
        "T",
        "Oh, and could you check whether the print shop needs the files in CMYK?",
      ],
    ],
    scenario: "`-- ` and a first name, then a typed question",
  },
];

const mobileLines: readonly (readonly [string, string, string, string])[] = [
  [
    "de",
    "Hallo Jens,",
    "Ich bin in zehn Minuten am Tor, bitte schon mal aufschließen.",
    "Von meinem iPhone gesendet",
  ],
  [
    "en",
    "Hi Paul,",
    "Approved, go ahead with the second print run.",
    "Sent from my iPhone",
  ],
  [
    "fr",
    "Bonjour Inès,",
    "C'est d'accord pour la livraison de jeudi matin.",
    "Envoyé de mon iPhone",
  ],
  [
    "nl",
    "Hoi Kees,",
    "Ik sta in de file, ik ben er rond half tien.",
    "Verzonden vanaf mijn iPhone",
  ],
  [
    "it",
    "Ciao Luca,",
    "Va bene, ci vediamo in cantiere alle otto.",
    "Inviato da iPhone",
  ],
  [
    "es",
    "Hola Marta,",
    "Recibido, mañana te paso los planos firmados.",
    "Enviado desde mi iPhone",
  ],
  [
    "pl",
    "Cześć Kasia,",
    "Dostawa dotarła, wszystko się zgadza.",
    "Wysłane z iPhone'a",
  ],
  [
    "en",
    "Hi Noor,",
    "Keys are with the concierge, see you Monday.",
    "Sent from my Samsung Galaxy smartphone.",
  ],
];

const mobile = mobileLines.map(
  ([lang, greeting, text, line], at) =>
    ({
      id: `mobile-${lang}${at === mobileLines.length - 1 ? "-samsung" : ""}`,
      lang,
      rows: [["M", greeting], "", ["T", text], "", ["S", line]],
      scenario: "mobile client line",
    }) satisfies SectionCase
);

const clients: SectionCase[] = [
  {
    id: "mobile-excuse-typos",
    lang: "en",
    rows: [
      ["M", "Hi Greta,"],
      "",
      ["T", "Signed contract is attached, original goes in the post today."],
      "",
      ["S", "Sent from my iPhone, please excuse typos."],
    ],
    scenario: "mobile client line with an apology",
  },
  {
    id: "mobile-get-outlook-ios-link",
    lang: "en",
    rows: [
      ["M", "Hi Felipe,"],
      "",
      ["T", "Can we push our call to 3 pm? My train is delayed."],
      "",
      ["S", "[Get Outlook for iOS](https://aka.ms/o0ukef)"],
    ],
    scenario: "Outlook mobile line as a Markdown link",
  },
  {
    id: "mobile-name-above-iphone",
    lang: "en",
    rows: [
      ["M", "Hi Fatima,"],
      "",
      ["T", "Running ten minutes late, please start without me."],
      "",
      ["S", "Daniel"],
      "",
      ["S", "Sent from my iPhone"],
    ],
    scenario: "first name above a mobile client line",
  },
  {
    id: "mobile-one-word-reply",
    lang: "en",
    rows: [["T", "Done"], "", ["S", "Sent from my iPhone"]],
    scenario: "one-word reply above a mobile client line",
  },
  {
    id: "mobile-sentence-mentions-phone",
    lang: "en",
    rows: [
      ["M", "Hi Greta,"],
      "",
      ["T", "Sent from my office laptop, the phone battery died."],
    ],
    scenario: "typed sentence that starts like a mobile client line",
  },
];

const signerNotes = [
  "Ab Montag im Urlaub",
  "Zurück am Montag",
  "Back on Monday",
  "Out of Office until Monday",
  "In Elternzeit bis Juni",
  "Heute krank",
  "Bin im Urlaub",
  "Morgen frei",
  "Vertretung Peter Müller",
  "Rechnung Folgt",
  "Freigabe Erteilt",
  "Approved",
  "Done",
  "Erledigt",
  "Okay",
];

const noteBelowName = signerNotes.map(
  (note) =>
    ({
      id: `note-below-name-${note.toLowerCase().replaceAll(/\W+/gu, "-")}`,
      lang: "de",
      rows: [
        ["M", "Hallo Tom,"],
        "",
        ["T", "anbei die Liste."],
        "",
        ["S", "Viele Grüße"],
        ["S", "Anna Schmidt"],
        ["T", note],
      ],
      scenario: `guard: a short typed row "${note}" below a closing and a name`,
    }) satisfies SectionCase
);

const signOffs: SectionCase[] = [
  ...noteBelowName,
  {
    id: "note-below-name-across-blank",
    lang: "en",
    rows: [
      ["M", "Hi,"],
      "",
      ["S", "Best regards"],
      ["S", "Anna"],
      "",
      ["T", "Approved"],
    ],
    scenario:
      "guard: a one-word answer a blank line below a closing and a name",
  },
  {
    id: "farewell-compound-closing",
    lang: "de",
    rows: [
      ["F", "Bis morgen, viele Grüße"],
      ["F", "Anna"],
    ],
    scenario: "a farewell joined to a closing, as the whole mail",
  },
  ...[
    "Bis morgen, viele Grüße",
    "Bis nächste Woche, viele Grüße",
    "See you soon, kind regards",
    "Have a nice weekend and kind regards",
    "Danke nochmals & beste Grüße",
    "Grüße aus dem Krankenhaus",
  ].map(
    (closing) =>
      ({
        id: `compound-closing-${closing.toLowerCase().replaceAll(/\W+/gu, "-")}`,
        lang: /grüße/iu.test(closing) ? "de" : "en",
        rows: [
          ["M", "Hallo Tom,"],
          "",
          ["T", "ok, passt."],
          "",
          ["F", closing],
          ["F", "Anna"],
        ],
        scenario: `a compound closing "${closing}" above a name`,
      }) satisfies SectionCase
  ),
  {
    id: "closing-with-holiday-wish",
    lang: "de",
    rows: [
      ["M", "Hallo Anna,"],
      "",
      ["T", "die Rechnung ist bezahlt."],
      "",
      ["M", "Liebe Grüße, Frohe Weihnachten"],
    ],
    scenario: "guard: a holiday wish after the closing's comma is no name",
  },
  {
    id: "closing-with-holiday-wish-en",
    lang: "en",
    rows: [
      ["M", "Hi,"],
      "",
      ["T", "attached."],
      "",
      ["M", "Best regards, Happy Holidays"],
    ],
    scenario: "guard: a holiday wish after the closing's comma is no name",
  },
];

const bareRules: SectionCase[] = [
  {
    id: "bare-rule-question-then-sentence",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Weber,"],
      "",
      ["T", "anbei der Entwurf."],
      "",
      ["M", "--"],
      ["T", "Passt das? Dann gebe ich ihn heute in den Druck."],
      "",
      ["S", "Gruß"],
      ["S", "Kai"],
    ],
    scenario: "guard: a bare -- above a typed question and a sentence",
  },
  {
    id: "bare-rule-second-point",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Weber,"],
      "",
      ["T", "anbei die Unterlagen zum Projekt."],
      "",
      ["M", "--"],
      ["T", "Zum zweiten Punkt: die Lieferung verschiebt sich auf KW 3."],
      ["T", "Ist das für Sie in Ordnung?"],
      "",
      ["S", "Gruß"],
      ["S", "Kai"],
    ],
    scenario: "guard: a bare -- above a typed point and a question",
  },
  {
    id: "bare-rule-label-then-question",
    lang: "de",
    rows: [
      ["M", "Hallo,"],
      "",
      ["T", "die Bestellung ist raus."],
      "",
      ["M", "--"],
      ["T", "Lieferung: Donnerstag"],
      ["T", "Alles klar? Sonst ruf mich an."],
    ],
    scenario: "guard: a bare -- above a typed label and a question",
  },
  {
    id: "bare-rule-questions-reply",
    lang: "en",
    rows: [
      ["M", "Hi all,"],
      "",
      ["T", "agenda for tomorrow below."],
      "",
      ["M", "--"],
      [
        "T",
        "Questions? Just reply to this mail and I'll add them to the agenda.",
      ],
      ["T", "Room: B12"],
    ],
    scenario: "guard: a bare -- above a typed invitation to ask",
  },
  {
    id: "bare-rule-card-then-question",
    lang: "de",
    rows: [
      ["M", "Hallo,"],
      "",
      ["T", "ok."],
      "",
      ["*", "Kai"],
      ["*", "--"],
      ["S", "Kai Berger"],
      ["S", "ACME GmbH"],
      ["T", "Noch offen? Bitte Rückmeldung bis Freitag."],
    ],
    scenario: "guard: a typed question below the card under a bare --",
  },
  {
    id: "rfc-delimiter-card-then-question",
    lang: "de",
    rows: [
      ["M", "Hallo,"],
      "",
      ["T", "ok."],
      "",
      ["S", "-- "],
      ["S", "Kai Berger"],
      ["S", "ACME GmbH"],
      ["T", "Noch offen? Bitte Rückmeldung bis Freitag."],
    ],
    scenario: "guard: a typed question below the card under the delimiter",
  },
  {
    id: "bare-rule-postscript-note",
    lang: "de",
    rows: [
      ["M", "Hallo,"],
      "",
      ["T", "anbei die Rechnung."],
      "",
      ["M", "--"],
      ["T", "Nachtrag: Die Lieferung verschiebt sich auf KW 3."],
      ["T", "Bitte informieren Sie Ihr Lager."],
    ],
    scenario: "guard: a bare -- above a typed addendum and a request",
  },
  {
    id: "bare-rule-card",
    lang: "de",
    rows: [
      ["M", "Hallo,"],
      "",
      ["T", "anbei die Rechnung."],
      "",
      ["S", "--"],
      ["S", "Kai Berger"],
      ["S", "Vertrieb"],
      ["S", "ACME GmbH"],
      ["S", "Tel. +49 30 123456"],
    ],
    scenario: "a bare -- above a card still delimits it",
  },
];

const signerRows: SectionCase[] = [
  {
    id: "wish-below-closing",
    lang: "de",
    rows: [
      ["M", "Hallo Kai,"],
      "",
      ["T", "das passt so."],
      "",
      ["F", "Viele Grüße"],
      ["F", "Gute Besserung"],
    ],
    scenario: "guard: a wish below a closing where a name would stand",
  },
  {
    from: "anna.schulz@example.example",
    id: "named-closing-from-sender",
    lang: "de",
    rows: [
      ["M", "Hallo Kai,"],
      "",
      ["T", "das passt so."],
      "",
      ["F.layout", "Viele Grüße"],
      ["F.layout", "Anna"],
    ],
    scenario: "a closing and the sender's first name stay visible as layout",
  },
];

const dividedNote = (id: string, heading: readonly Row[]) =>
  ({
    id,
    lang: "de",
    rows: [
      ["M", "Hallo Pip,"],
      "",
      ["T", "der Termin am Freitag passt."],
      ["M", "--"],
      ...heading,
      ["T", "Die Lieferung verschiebt sich auf KW 3."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Anna"],
    ],
    scenario: "guard: a bare -- that divides a typed note from the text above",
  }) satisfies SectionCase;

const bareDividers: SectionCase[] = [
  dividedNote("bare-divider-addendum", [["T", "Nachtrag"]]),
  dividedNote("bare-divider-update", [["T", "Update"]]),
  dividedNote("bare-divider-point", [["T", "Punkt 2"]]),
  dividedNote("bare-divider-secondly", [["T", "Zweitens"]]),
  dividedNote("bare-divider-option", [["T", "Option B"]]),
  dividedNote("bare-divider-edit", [["T", "Edit"]]),
  dividedNote("bare-divider-labelled", ["", ["T", "Nachtrag:"]]),
];

const languageContacts = ["lab@quartz.example", "+1 (202) 555-0163"];

const languageClosings = [
  ["bn", "শুভেচ্ছান্তে,", "নীলা সেন", "গোপনীয়তা নীতি"],
  ["cs", "S pozdravem,", "Klára Modrá", "Zásady ochrany osobních údajů"],
  ["da", "Med venlig hilsen", "Liv Dal", "Privatlivspolitik"],
  ["nl", "Hoogachtend,", "Roos Meer", "Privacyverklaring"],
  ["en", "Yours sincerely,", "Fern Reed", "Disclaimer"],
  ["fi", "Ystävällisin terveisin", "Helmi Salo", "Tietosuojaseloste"],
  ["fr", "Sincères salutations", "Élise Brume", "Politique de confidentialité"],
  ["fr-short", "Cordialement,", "Élise Brume", "Mentions légales"],
  ["de", "Mit besten Grüßen", "Mira Linden", "Impressum"],
  ["hu", "Üdvözlettel,", "Fodor Mira", "Adatvédelmi tájékoztató"],
  ["it", "Distinti saluti,", "Livia Riva", "Informativa sulla privacy"],
  ["nb", "Med vennlig hilsen", "Eli Vik", "Personvernerklæring"],
  ["fa", "با احترام،", "مینا مهر", "سیاست حفظ حریم خصوصی"],
  ["pl", "Z poważaniem,", "Łucja Wrona", "Nota prawna"],
  ["pl-short", "Pozdrawiam,", "Łucja Wrona", "Polityka prywatności"],
  [
    "pt",
    "Com os melhores cumprimentos,",
    "Inês Luz",
    "Aviso de confidencialidade",
  ],
  ["ro", "Cu stimă,", "Mara Nor", "Notificare privind confidențialitatea"],
  ["es", "Atentamente,", "Inés Arroyo", "Aviso legal"],
  [
    "es-courteous",
    "Saludos cordiales,",
    "Inés Arroyo",
    "Aviso de confidencialidad",
  ],
  ["th", "ขอแสดงความนับถือ", "มาลี", "นโยบายความเป็นส่วนตัว"],
  ["tr", "Saygılarımla,", "Ece Bulut", "Gizlilik bildirimi"],
  ["uk", "З повагою,", "Марта Ясна", "Політика конфіденційності"],
  ["vi", "Trân trọng,", "Lê Minh", "Chính sách bảo mật"],
  ["ar", "مع خالص التحية،", "ريم نوار", "إشعار السرية:"],
  ["zh", "順祝商祺！", "雲星", "保密聲明："],
  [
    "el",
    "Με εκτίμηση,".normalize("NFD"),
    "Ίριδα Νέφους",
    "Δήλωση εμπιστευτικότητας:",
  ],
  ["he", "בברכה,", "טל שקד", "הודעת סודיות:"],
  ["hi", "सादर।", "किरण वन", "गोपनीयता सूचना:"],
  ["id", "Hormat kami,", "Sari Awan", "Pemberitahuan kerahasiaan:"],
  ["ja", "よろしくお願いいたします。", "森 葵", "プライバシーポリシー"],
  ["ru", "С уважением,", "Ирина Лунная", "Уведомление о конфиденциальности:"],
  ["sv", "Med vänliga hälsningar,", "Liv Löv", "Integritetspolicy:"],
] as const;

const languageSignatures: SectionCase[] = [
  ...languageClosings.map(
    ([lang, closing, name, heading]) =>
      ({
        id: `language-closing-and-legal-heading-${lang}`,
        lang: lang.split("-")[0],
        rows: [
          ["M", "The samples arrived."],
          "",
          ...coded("H", [closing, name, ...languageContacts, heading]),
        ],
        scenario:
          "the complete closing, name, contacts and legal heading form one signature",
      }) satisfies SectionCase
  ),
  {
    from: "lab@quartz.example",
    id: "language-terms-in-an-instruction-stay-authored",
    lang: "mixed",
    rows: [
      ["T", "Bitte übersetze die folgende Formulierung."],
      "",
      ["T", "Переведите выражение «с уважением»."],
      ["M", "Ирина Лунная"],
      ["M", "lab@quartz.example"],
      ["M", "+1 (202) 555-0163"],
      ...coded("H", ["敬具", "森 葵", ...languageContacts]),
      ["T", "プライバシーポリシーをいつ公開しますか？"],
    ],
    scenario:
      "a closing quoted in an instruction stays authored; the card below it is a signature and the question below that is typed",
  },
  ...[
    ["ko", "김하늘 드림", "개인정보 처리방침"],
    ["de", "Grüße, Mira", "Impressum"],
  ].map(
    ([lang, closing, notice]) =>
      ({
        id: `language-name-on-the-closing-line-${lang}`,
        lang,
        rows: [
          ["M", "✓"],
          "",
          ...coded("H", [closing, ...languageContacts, notice]),
        ],
        scenario: "a name on the closing line with direct contact fields",
      }) satisfies SectionCase
  ),
];

const tierCases: SectionCase[] = [
  {
    from: "max@example.example",
    id: "tier-closing-and-sender-name-hidden",
    lang: "de",
    rows: [["M", "Ok"], "", ["H", "Viele Grüße"], ["H", "Max"]],
    scenario: "a closing and the sender's name end a first mail: hidden",
  },
  {
    from: "max@example.example",
    id: "tier-closing-and-sender-name-hidden-layout-off",
    lang: "de",
    layout: false,
    rows: [["M", "Ok"], "", ["M", "Viele Grüße"], ["M", "Max"]],
    scenario: "without the layout pass the same closing and name stay message",
  },
  {
    from: "max@example.example",
    id: "tier-short-closing-and-sender-name",
    lang: "de",
    rows: [["M", "Ok"], "", ["F.layout", "LG"], ["F.layout", "Max"]],
    scenario: "a short closing and the sender's name fold",
  },
  {
    from: "max@example.example",
    id: "tier-short-closing-and-sender-name-layout-off",
    lang: "de",
    layout: false,
    rows: [["M", "Ok"], "", ["M", "LG"], ["M", "Max"]],
    scenario: "without the layout pass the short closing stays message",
  },
  {
    id: "tier-closing-and-unknown-name-folded",
    lang: "de",
    rows: [["M", "Ok"], "", ["F", "Viele Grüße"], ["F", "Max"]],
    scenario: "a closing and a name that names nobody known fold",
  },
  {
    id: "tier-closing-and-unknown-name-layout-off",
    lang: "de",
    layout: false,
    rows: [["M", "Ok"], "", ["M", "Viele Grüße"], ["M", "Max"]],
    scenario: "without the layout pass nothing is hidden either",
  },
  {
    from: "anna@example.example",
    id: "tier-closing-and-other-name-folded",
    lang: "de",
    rows: [["M", "Ok"], "", ["F", "Viele Grüße"], ["F", "Max"]],
    scenario: "a closing and a name that is not the sender's fold",
  },
  {
    from: "anna.schmidt@example.example",
    id: "tier-title-and-company-below-sender-name",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["M", "anbei die Liste."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Anna Schmidt"],
      ["F", "Projektleitung"],
      ["F", "Example GmbH"],
    ],
    scenario: "a title and a company below the sender's name fold",
  },
  {
    id: "tier-title-and-company-below-unknown-name",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["M", "anbei die Liste."],
      "",
      ...coded("F", [
        "Viele Grüße",
        "Anna Schmidt",
        "Projektleitung",
        "Example GmbH",
      ]),
    ],
    scenario: "without a sender the whole sign-off folds",
  },
  {
    id: "closing-with-confirmed-appointment",
    lang: "de",
    rows: [["M", "Hi,"], "", ["M", "Viele Grüße Termin Bestätigt"]],
    scenario: "guard: words after a closing on its line are no name",
  },
  {
    from: "anna.schmidt@example.example",
    id: "tier-closing-named-for-the-sender",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["M", "attached."],
      "",
      ["H", "Best regards, Anna"],
    ],
    scenario: "a closing that names the sender is hidden",
  },
  {
    from: "peter@example.example",
    id: "tier-closing-named-for-somebody-else",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["M", "attached."],
      "",
      ["F", "Best regards, Anna"],
    ],
    scenario: "a closing that names somebody else folds",
  },
];

const quarrySender = "ada.lind@quarry.example";

const quarryCard = [
  "Ada Lind",
  "Quarry Tools",
  "Mill Lane 12",
  "40210 Northport",
  "+49 211 555 0147",
  quarrySender,
];

const quarryNotice =
  "This message is confidential and intended only for the named recipient; anyone who received it in error should tell the sender and delete it, keeping no copy.";

const quarryMail = (text: string, card: Code = "F.sender") =>
  [
    ["M", text],
    "",
    [card, "Kind regards"],
    "",
    ...coded(card, quarryCard),
    "",
    [card, quarryNotice],
  ] satisfies Row[];

const supplierCard = [
  "Nora Holt",
  "Holt Seals",
  "+49 30 555 0111",
  "nora@holt.example",
];

const quarryConversation = {
  again: `As said, these are the supplier's details.\n\n${supplierCard.join("\n")}`,
  answer: "We will send a fitter tomorrow morning.\n\nTom",
  colleague: `I will be on site as well.\n\nBen Ward\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0199\nben.ward@quarry.example\n\n${quarryNotice}`,
  first: `The valve in hall three leaks again.\n\nKind regards\n\n${quarryCard.join("\n")}\n\n${quarryNotice}`,
  supplier: `These are the supplier's details.\n\n${supplierCard.join("\n")}`,
};

const quarryBefore = [
  {
    author: "Ada Lind",
    body: quarryConversation.first,
    from: quarrySender,
    id: "first",
  },
  {
    author: "Tom Reed",
    body: quarryConversation.answer,
    from: "tom@lathe.example",
    id: "answer",
  },
];

const quarryForward = [
  "---------- Forwarded message ---------",
  "From: Tom Reed <tom@lathe.example>",
  "Date: 14.07.2026 08:13",
  "Subject: Valve",
  `To: Ada Lind <${quarrySender}>`,
  "",
  "The valve leaks again.",
];

const belowQuarryCard: readonly (readonly [string, readonly Row[]])[] = [
  ["question", [["T", "Can you call me back today?"]]],
  [
    "another-message",
    [
      ["F.sender", "Dear Tom,"],
      "",
      ["T", "I am out of the office until Monday."],
    ],
  ],
  [
    "more-of-the-message",
    [
      [
        "T",
        "One more thing, the gasket is still on order and will arrive on Friday.",
      ],
    ],
  ],
];

const layoutVariants = [undefined, false] as const;

const layoutSignatures: SectionCase[] = [
  {
    from: quarrySender,
    id: "layout-card-under-a-message",
    lang: "en",
    rows: [
      ["M", "The valve is fixed."],
      "",
      ["F.sender", "Kind regards"],
      "",
      ...coded("F.sender", quarryCard),
    ],
    scenario:
      "a card under a message is a signature, and the known closing folds into it",
  },
  {
    from: quarrySender,
    id: "layout-card-alone-stays-visible",
    lang: "en",
    rows: coded("M", quarryCard),
    scenario: "a mail that is nothing but a card stays visible",
  },
  {
    from: quarrySender,
    id: "layout-closing-and-first-name-never-hidden",
    lang: "en",
    rows: [
      ["M", "The valve is fixed."],
      "",
      ["F", "Kind regards"],
      ["F", "Ada"],
    ],
    scenario: "a sign-off and a first name never rise above possible",
  },
  {
    from: quarrySender,
    id: "layout-contacts-above-a-thank-you-are-content",
    lang: "en",
    rows: [
      ["T", "Reach our planner here."],
      "",
      ["T", "planning@quarry.example"],
      ["T", "+49 211 555 0100"],
      "",
      ["T", "Many thanks in advance"],
      "",
      ...coded("F.sender", quarryCard),
    ],
    scenario:
      "contact details typed above a thank-you are content; the card starts at the sender's name",
  },
  {
    from: quarrySender,
    id: "layout-short-remark-above-the-card",
    lang: "en",
    rows: [
      ["T", "Here is my number, call me anytime."],
      "",
      ["T", "+49 211 555 0147"],
      "",
      ["T", "Thanks!"],
      "",
      ...coded("F.sender", quarryCard),
    ],
    scenario: "a short remark above the card stays authored",
  },
  {
    from: quarrySender,
    id: "layout-list-under-a-lead-in-ends-at-the-sign-off",
    lang: "en",
    rows: [
      ["T", "The dates are:"],
      "",
      ["T", "- 4 May"],
      ["T", "- 11 May"],
      "",
      ["F.sender", "Kind regards"],
      "",
      ...coded("F.sender", quarryCard),
    ],
    scenario: "a list under a lead-in ends at the sign-off",
  },
  {
    from: quarrySender,
    id: "layout-card-below-a-list-without-sign-off",
    lang: "en",
    rows: [
      ["T", "The dates are:"],
      "",
      ["T", "- 4 May"],
      ["T", "- 11 May"],
      "",
      ...coded("M", quarryCard),
    ],
    scenario:
      "without a sign-off, a card below a list under a lead-in stays visible",
  },
  {
    from: quarrySender,
    id: "layout-colleague-card-under-a-lead-in",
    lang: "en",
    rows: [
      ["T", "Please write to our new colleague:"],
      "",
      ...coded("M", [
        "Ben Ward",
        "Quarry Tools",
        "+49 211 555 0199",
        "ben.ward@quarry.example",
      ]),
    ],
    scenario: "a colleague's card under a lead-in is content",
  },
  {
    from: quarrySender,
    id: "layout-sample-signature-under-a-lead-in",
    lang: "en",
    rows: [
      ["T", "Use this wording:"],
      "",
      ["M", "Kind regards"],
      "",
      ...coded("M", quarryCard),
    ],
    scenario: "a sample signature under a lead-in is content",
  },
  {
    from: quarrySender,
    id: "layout-sentence-that-mentions-a-phone",
    lang: "en",
    rows: [
      ["T", "Fine by me."],
      "",
      ["T", "Sent from my iPhone while travelling, sorry for typos."],
    ],
    scenario: "a sentence that mentions a phone is content",
  },
  ...belowQuarryCard.flatMap(([id, below]) =>
    layoutVariants.map(
      (layout) =>
        ({
          from: quarrySender,
          id: `layout-${id}-below-the-card${layout === false ? "-layout-off" : ""}`,
          lang: "en",
          layout,
          rows: [
            ["M", "The valve is fixed."],
            "",
            ...coded("F.sender", quarryCard),
            "",
            ...below,
          ],
          scenario:
            "typed text below the card stays authored, with or without the layout pass",
        }) satisfies SectionCase
    )
  ),
  ...layoutVariants.map(
    (layout) =>
      ({
        from: quarrySender,
        id: `layout-forward-below-the-card${layout === false ? "-layout-off" : ""}`,
        lang: "en",
        layout,
        rows: [
          ["T", "Can you take this?"],
          "",
          ...coded("M", quarryCard),
          "",
          ...coded("M", quarryForward),
        ],
        scenario:
          "a forwarded message below the card leaves the run to the author",
      }) satisfies SectionCase
  ),
  {
    id: "layout-mobile-client-line",
    lang: "en",
    rows: [["M", "Fine by me."], "", ["H.none", "Sent from my iPhone"]],
    scenario: "a mobile client line is a signature",
  },
  {
    from: quarrySender,
    id: "layout-delimiter-ends-above-a-typed-question",
    lang: "en",
    rows: [
      ["M", "The valve is fixed."],
      ["H.none", "-- "],
      ["H.none", "Ada"],
      ["T", "Can you call me?"],
    ],
    scenario:
      "the standard delimiter is explicit and ends above a typed question",
  },
  {
    from: quarrySender,
    id: "layout-disclaimer-under-the-card",
    lang: "en",
    rows: quarryMail("The valve leaks."),
    scenario: "a disclaimer under a card folds into the signature",
  },
  {
    author: "Ada Lind",
    current: { id: "3" },
    from: quarrySender,
    id: "layout-disclaimer-under-the-card-again",
    lang: "en",
    rows: quarryMail("Tomorrow works."),
    scenario: "the same card and disclaimer in a later mail of the sender",
    thread: [
      {
        author: "Ada Lind",
        body: [
          "The valve leaks.",
          "",
          "Kind regards",
          "",
          ...quarryCard,
          "",
          quarryNotice,
        ].join("\n"),
        from: quarrySender,
        id: "1",
      },
      {
        author: "Tom Reed",
        body: "We will send a fitter tomorrow.\n\nTom",
        from: "tom@lathe.example",
        id: "2",
      },
    ],
  },
  {
    from: quarrySender,
    id: "layout-referral-sentence-introduces-a-card",
    lang: "en",
    rows: [
      ["T", "Their contact details are below."],
      "",
      ...coded("M", quarryCard),
    ],
    scenario: "a referral sentence introduces a card like a colon does",
  },
  {
    author: "Ben Ward",
    from: "ben.ward@quarry.example",
    id: "layout-colleague-shares-the-organization-footer",
    lang: "en",
    later: [
      {
        author: "Ada Lind",
        body: quarryConversation.supplier,
        from: quarrySender,
        id: "supplier",
      },
      {
        author: "Ada Lind",
        body: quarryConversation.again,
        from: quarrySender,
        id: "again",
      },
    ],
    rows: [
      ["M", "I will be on site as well."],
      "",
      ...coded("F.sender", [
        "Ben Ward",
        "Quarry Tools",
        "Mill Lane 12",
        "40210 Northport",
        "+49 211 555 0199",
        "ben.ward@quarry.example",
      ]),
      "",
      ["F.sender", quarryNotice],
    ],
    scenario: "a colleague's first mail shares the organization's footer",
    thread: quarryBefore,
  },
  ...[
    [
      "layout-third-party-card-repeated",
      "As said, these are the supplier's details.",
    ],
    [
      "layout-third-party-card-repeated-colon",
      "As said, these are the supplier's details:",
    ],
  ].map(
    ([id, lead]) =>
      ({
        author: "Ada Lind",
        current: { body: quarryConversation.again },
        from: quarrySender,
        id,
        lang: "en",
        rows: [["T", lead], "", ...coded("M", supplierCard)],
        scenario:
          "a third party's card stays readable however often the sender repeats it",
        thread: [
          ...quarryBefore,
          {
            author: "Ben Ward",
            body: quarryConversation.colleague,
            from: "ben.ward@quarry.example",
            id: "colleague",
          },
          {
            author: "Ada Lind",
            body: quarryConversation.supplier,
            from: quarrySender,
            id: "supplier",
          },
        ],
      }) satisfies SectionCase
  ),
  {
    from: quarrySender,
    id: "layout-protected-block-is-content",
    lang: "en",
    protectedLines: [[2, 10]],
    rows: [
      ["T", "Paste this into the footer field."],
      "",
      ...coded("M", ["```text", ...quarryCard, "```"]),
    ],
    scenario: "lines inside a protected block are content",
  },
];

const languageSignOffs = [
  [
    "de",
    "Die Lieferung ist heute angekommen und vollständig.",
    "Herzlich aus dem Norden",
    "Straße",
  ],
  [
    "en",
    "The delivery arrived today and nothing is missing.",
    "Cheers from the harbour",
    "Street",
  ],
  [
    "fr",
    "La livraison est arrivée aujourd'hui et elle est complète.",
    "Toutes mes amitiés de Lyon",
    "Rue",
  ],
  [
    "nl",
    "De levering is vandaag aangekomen en alles is compleet.",
    "Groetjes uit het noorden",
    "Straat",
  ],
  [
    "es",
    "La entrega ha llegado hoy y no falta nada.",
    "Un abrazo desde Sevilla",
    "Calle",
  ],
  [
    "it",
    "La consegna è arrivata oggi ed è completa.",
    "Un caro saluto da Torino",
    "Via",
  ],
  [
    "pt",
    "A entrega chegou hoje e não falta nada.",
    "Um abraço do Porto",
    "Rua",
  ],
  [
    "pl",
    "Dostawa dotarła dzisiaj i niczego nie brakuje.",
    "Serdeczności z Gdańska",
    "Ulica",
  ],
  [
    "cs",
    "Zásilka dnes dorazila a nic v ní nechybí.",
    "Zdravím z Brna",
    "Ulice",
  ],
  [
    "sv",
    "Leveransen kom fram i dag och inget saknas.",
    "Hälsningar från hamnen",
    "Gatan",
  ],
  [
    "da",
    "Leverancen kom frem i dag, og intet mangler.",
    "Hilsner fra havnen",
    "Gade",
  ],
] as const;

const streetCard = (street: string) => [
  "Ada Lind",
  "Quarry Tools",
  `${street} 12`,
  "40210 Northport",
  "+49 211 555 0147",
  quarrySender,
  "www.quarry.example",
];

const unknownSignOff = (
  sentence: string,
  signOff: string,
  card: readonly Row[]
) => [["T", sentence], "", ["M", signOff], "", ...card] satisfies Row[];

const languageCards: SectionCase[] = languageSignOffs.flatMap(
  ([lang, sentence, signOff, street]) => [
    {
      from: quarrySender,
      id: `language-card-below-unknown-sign-off-${lang}`,
      lang,
      rows: unknownSignOff(
        sentence,
        signOff,
        coded("F.sender", streetCard(street))
      ),
      scenario: "the card is found and the unknown sign-off above it stays",
    },
    {
      id: `language-card-below-unknown-sign-off-no-sender-${lang}`,
      lang,
      rows: unknownSignOff(
        sentence,
        signOff,
        coded("F.layout", streetCard(street))
      ),
      scenario:
        "without any sender identity the layout pass still finds the card",
    },
    {
      id: `language-card-below-unknown-sign-off-layout-off-${lang}`,
      lang,
      layout: false,
      rows: unknownSignOff(sentence, signOff, coded("M", streetCard(street))),
      scenario: "without the layout pass and a sender nothing is a signature",
    },
    {
      from: quarrySender,
      id: `language-unknown-sign-off-without-card-${lang}`,
      lang,
      rows: [["T", sentence], "", ["M", signOff], "", ["M", "Ada"]],
      scenario: "the same sentences without a card stay authored",
    },
  ]
);

const sentVia = [
  "Sent via email.",
  "Sent via Mail.",
  "Sent with the app.",
  "Gesendet mit E-Mail.",
  "Gesendet per App.",
  "Verstuurd via mail",
  "Envoyé par courriel.",
  "Inviato tramite posta.",
];

const wishClosings = [
  "Viele Grüße",
  "Gruß",
  "LG",
  "Best",
  "Cheers",
  "Cordialement",
  "Groetjes",
  "Saludos",
  "Saluti",
  "Pozdrawiam",
  "Mit freundlichen Grüßen",
];

const wishRows = [
  "Gute Besserung",
  "Guten Rutsch",
  "Joyeux Noël",
  "Prettige Feestdagen",
  "Feliz Navidad",
  "Buon Natale",
  "Wesołych Świąt",
  "Tisch 4",
];

const slug = (text: string) => text.toLowerCase().replaceAll(/\W+/gu, "-");

const reviewClosings: SectionCase[] = [
  {
    formats: ["html"],
    id: "bare-rule-above-typed-rows-html",
    input: {
      html: "<p>Hallo Herr Weber,</p><p>anbei die Unterlagen zum Projekt.</p><p>--<br>Zum zweiten Punkt: die Lieferung verschiebt sich auf KW 3.<br>Ist das für Sie in Ordnung?</p><p>Gruß<br>Kai</p>",
    },
    lang: "de",
    rows: [
      ["M", "Hallo Herr Weber,"],
      ["T", "anbei die Unterlagen zum Projekt."],
      ["M", "--"],
      ["T", "Zum zweiten Punkt: die Lieferung verschiebt sich auf KW 3."],
      ["T", "Ist das für Sie in Ordnung?"],
      ["S", "Gruß"],
      ["S", "Kai"],
    ],
    scenario: "a bare -- rule above typed rows keeps them in HTML",
    source: "review-2",
  },
  ...["--", "-- "].map(
    (rule) =>
      ({
        id: `rule-${rule === "--" ? "bare" : "delimiter"}-keeps-a-typed-question-below-the-card`,
        lang: "de",
        rows: [
          ["M", "Hallo,"],
          "",
          ["M", "ok."],
          "",
          ["*", "Kai"],
          ["S", rule],
          ["S", "Kai Berger"],
          ["S", "ACME GmbH"],
          ["T", "Noch offen? Bitte Rückmeldung bis Freitag."],
        ],
        scenario: "a typed question below a card under a rule stays typed",
        source: "review-2",
      }) satisfies SectionCase
  ),
  {
    id: "delimiter-label-with-contact-value-below-the-card",
    lang: "en",
    rows: [
      ["M", "Hallo,"],
      "",
      ["M", "ok."],
      "",
      ...coded("H", [
        "-- ",
        "Kai Berger",
        "ACME GmbH",
        "Questions? +1 555 0100",
      ]),
    ],
    scenario: "a label with a contact value below a card stays in the card",
    source: "review-2",
  },
  ...sentVia.flatMap((row) => [
    {
      id: `sent-via-ends-the-text-${slug(row)}`,
      lang: "mixed",
      rows: [
        ["M", "Hi Tom,"],
        "",
        ["T", "Did you get the invoice?"],
        "",
        ["T", row],
      ],
      scenario: "a row that says how something was sent is typed",
      source: "review-2",
    } satisfies SectionCase,
    {
      id: `sent-via-between-paragraphs-${slug(row)}`,
      lang: "mixed",
      rows: [
        ["M", "Hi Tom,"],
        "",
        ["M", "Contract"],
        ["T", row],
        "",
        ["M", "Invoice"],
        ["M", "Still missing."],
        "",
        ["S", "Best"],
        ["S", "Kai"],
      ],
      scenario:
        "a row that says how something was sent is typed between paragraphs",
      source: "review-2",
    } satisfies SectionCase,
  ]),
  ...[
    "Sent from my iPhone",
    "Von meinem Samsung Galaxy Smartphone gesendet",
    "Sent from Yahoo Mail on Android",
    "Sent from Mail for Windows",
  ].map(
    (row) =>
      ({
        id: `mobile-line-ends-the-text-${slug(row)}`,
        lang: "mixed",
        rows: [
          ["M", "Hi Tom,"],
          "",
          ["T", "can you check the label?"],
          "",
          ["H", row],
        ],
        scenario: "a mobile line ends the text",
        source: "review-2",
      }) satisfies SectionCase
  ),
  {
    id: "mobile-line-with-typed-text-below",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the label:"],
      ["T", "Sent from my iPhone"],
      ["T", "That is what the courier printed."],
    ],
    scenario: "a mobile line with typed text below it stays typed",
    source: "review-2",
  },
  ...wishClosings.flatMap((closing) =>
    wishRows.flatMap((row) =>
      closing === "Viele Grüße" && row === "Gute Besserung"
        ? []
        : [
            {
              id: `row-below-closing-${slug(closing)}-${slug(row)}`,
              lang: "mixed",
              rows: [
                ["M", "Hallo Kai,"],
                "",
                ["T", "das passt so."],
                "",
                ["F", closing],
                ["F", row],
              ],
              scenario:
                "a row below a closing that names nobody is never hidden",
              source: "review-2",
            } satisfies SectionCase,
          ]
    )
  ),
  {
    id: "closing-and-name-without-sender-fold",
    lang: "de",
    rows: [
      ["M", "Hallo Kai,"],
      "",
      ["T", "das passt so."],
      "",
      ["F", "Viele Grüße"],
      ["F", "Anna"],
    ],
    scenario: "a name below a closing is hidden only for its sender",
    source: "review-2",
  },
  {
    author: "Team",
    id: "closing-and-name-repeated-in-the-thread",
    lang: "de",
    rows: [
      ["M", "Hallo Kai,"],
      "",
      ["T", "das passt so."],
      "",
      ["H", "Viele Grüße"],
      ["H", "Anna"],
    ],
    scenario:
      "a closing and name the sender used in an earlier mail are hidden",
    source: "review-2",
    thread: [
      { author: "Kai", body: "Hallo Anna,\n\npasst das?\n\nKai" },
      { author: "Team", body: "Hallo Kai,\n\nja.\n\nViele Grüße\nAnna" },
      { author: "Kai", body: "Danke!" },
    ],
  },
];

const prismMailbox = "mira@prism.example";
const prismPhone = "Phone: +1 (202) 555-0147";
const prismLogo = "![Prism](cid:prism-mark)";

const prismCard = [
  "Mira Linden",
  "Field Engineer",
  "Prism Supply Ltd",
  prismMailbox,
  prismPhone,
  "https://prism.example",
];

const prismProse = "Die Messung am grünen Prisma ist abgeschlossen 🟢.";

const prismOneChannel = [
  ["M", prismProse],
  "",
  ["H", "Best regards,"],
  ["H", "Mira Linden"],
  ["H", "🌐 https://prism.example"],
] satisfies Row[];

const shownVariants = (
  base: Omit<SectionCase, "layout" | "rows">,
  rows: readonly Row[]
) => [
  { ...base, rows },
  {
    ...base,
    id: `${base.id}-layout-off`,
    layout: false,
    rows: rows.map((row) => (row === "" ? row : (["M", row[1]] satisfies Row))),
  } satisfies SectionCase,
];

const spacedSignature = [
  "Gruß",
  ...prismCard,
  "Registered office: Willow Quay",
  "Confidential correspondence.",
];

const semanticClosings: SectionCase[] = [
  {
    id: "spaced-signature-before-history-crlf",
    input: {
      text: `${prismProse}\r\n\r\n${spacedSignature.join("\r\n\r\n")}\r\n\r\nOn Friday, Iris wrote:\r\n> Is the gauge ready?`,
    },
    lang: "de",
    rows: [
      ["M", prismProse],
      "",
      ...coded(
        "H",
        spacedSignature.flatMap((line, at) => (at === 0 ? [line] : ["", line]))
      ),
      "",
      ["Q", "On Friday, Iris wrote:"],
      ["Q", "> Is the gauge ready?"],
    ],
    scenario: "a spaced contact signature with CRLF line ends before history",
  },
  {
    from: prismMailbox,
    id: "logo-led-card-below-a-thank-you",
    lang: "en",
    rows: [
      ["T", "The parcel has arrived."],
      ["T", "Thank you!"],
      "",
      ...coded("F", [prismLogo, ...prismCard]),
    ],
    scenario: "a logo-led block starts below an authored thank-you",
  },
  {
    from: prismMailbox,
    id: "compact-closing-belongs-to-its-card",
    lang: "en",
    rows: [
      ["T", "The parcel has arrived."],
      ...coded("H", [
        "Cheers,",
        "Mira Linden",
        "Prism Supply Ltd",
        `${prismMailbox} | ${prismPhone}`,
      ]),
    ],
    scenario: "a compact closing belongs to its card",
  },
  {
    from: prismMailbox,
    id: "chinese-card-without-closing-or-labels",
    lang: "zh",
    rows: [
      ["T", "样品已经寄出。"],
      "",
      ...coded("F", [prismLogo, "林玥", prismMailbox, "+1 (202) 555-0147"]),
    ],
    scenario: "a Chinese contact card without any closing or labels",
  },
  {
    id: "signed-card-keeps-a-postscript",
    lang: "de",
    rows: [
      ["M", prismProse],
      "",
      ...coded("H", ["Gruß", ...prismCard]),
      "",
      ["T", "P.S. Please send the calibration file."],
    ],
    scenario: "a signed reply preserves a postscript below the card",
  },
  {
    id: "explicit-delimiter-below-a-signed-card",
    lang: "de",
    rows: [
      ["M", prismProse],
      "",
      ...coded("F", ["Gruß", ...prismCard]),
      "",
      ["H", "-- "],
      ["H", "Printed correspondence only."],
    ],
    scenario: "an explicit delimiter below a signed card hides nothing",
  },
  {
    id: "explicit-delimiter-below-a-signed-card-layout-off",
    layout: false,
    lang: "de",
    rows: [
      ["M", prismProse],
      "",
      ...coded("M", ["Gruß", ...prismCard]),
      "",
      ["H", "-- "],
      ["H", "Printed correspondence only."],
    ],
    scenario: "an explicit delimiter takes precedence over the card above it",
  },
  {
    id: "closing-and-name-without-card",
    lang: "de",
    rows: [
      ["M", prismProse],
      "",
      ["F", "Danke und Grüße"],
      ["F", "Mira Linden"],
    ],
    scenario: "a closing and name with no contact card are a signature",
  },
  ...(
    [
      ["ar", "هالة سالم"],
      ["hi", "मीरा कपूर"],
    ] as const
  ).map(
    ([lang, person]) =>
      ({
        from: prismMailbox,
        id: `bare-uncased-name-on-a-logo-led-card-${lang}`,
        lang,
        rows: [
          ["M", "✓"],
          "",
          ...coded("F", [prismLogo, person, prismMailbox, "+1 (202) 555-0147"]),
        ],
        scenario: "a bare name in a script without case on a logo-led card",
      }) satisfies SectionCase
  ),
  ...(
    [
      [
        "ar",
        [
          "━━━━━━",
          "**هالة سالم** │ تصميم",
          "✉️ البريد: mira@prism.example",
          "☎️ هاتف: ‎+٩٧١ ٢ ٥٥٥ ٠١٤٧",
        ],
      ],
      [
        "hi",
        [
          "✦ ✦ ✦",
          "मीरा कपूर | डिज़ाइन",
          "📩 ईमेल: mira@prism.example",
          "📞 +९१ २२ ५५५५ ०१४७",
        ],
      ],
      [
        "zh",
        [
          "────────",
          "林玥 ｜ 設計",
          "✉　電郵：ｍｉｒａ＠ｐｒｉｓｍ．ｅｘａｍｐｌｅ",
          "☎　＋８１ ３ ５５５５ ０１４７",
        ],
      ],
      [
        "en",
        [
          "━━━━━━",
          "**Mira Linden** · Studio",
          "✉ mira@prism.example   │   🌐 https://prism.example",
        ],
      ],
    ] as const
  ).map(
    ([lang, lines]) =>
      ({
        from: prismMailbox,
        id: `divider-and-pictogram-card-${lang}`,
        input: { text: `✓\r\n\r\n${lines.join("\r\n")}` },
        lang,
        rows: [["M", "✓"], "", ...coded("F", lines)],
        scenario:
          "a divider, a compact identity and pictogram contact fields across scripts, with CRLF",
      }) satisfies SectionCase
  ),
  ...[prismMailbox, prismPhone].map(
    (tail) =>
      ({
        id: `second-contact-channel-${tail.includes("@") ? "mailbox" : "phone"}`,
        lang: "de",
        rows: [...prismOneChannel, ["H", tail]],
        scenario: "a second contact channel confirms the card",
      }) satisfies SectionCase
  ),
  ...[
    "☎ 12-04",
    "VAT ID: AB123456789",
    "☎ +12345678901234567",
    "🌐 https://prism.example/gallery",
    "🌐 https://prism.example/mira@prism.example",
    "https://prism.example/?tel:+12025550129",
  ].flatMap((tail, at) =>
    shownVariants(
      {
        id: `not-a-second-contact-channel-${at}`,
        lang: "de",
        scenario: `${tail} is no second contact channel`,
      },
      [
        ...prismOneChannel.map((row) =>
          row === "" || row[0] === "M" ? row : (["F", row[1]] satisfies Row)
        ),
        ["F", tail],
      ]
    )
  ),
  ...[
    "Order: 123456789012",
    "☛ Please send the draft to Mira",
    "Please reply to mira@prism.example",
    "Use tel:+12025550129 tomorrow",
  ].map(
    (tail, at) =>
      ({
        id: `authored-row-below-a-one-channel-card-${at}`,
        lang: "de",
        rows: [
          ...prismOneChannel.map((row) =>
            row === "" ? row : (["M", row[1]] satisfies Row)
          ),
          ["T", tail],
        ],
        scenario: `the authored row ${tail} keeps the card above it as message`,
      }) satisfies SectionCase
  ),
  {
    id: "local-script-mailbox-and-formatted-phone-label",
    lang: "hi",
    rows: [
      ["M", "The parcel is ready."],
      "",
      ...coded("H", [
        "सादर",
        "मीरा कपूर",
        "✉️ संपर्क: तारा@उदाहरण.भारत",
        "**Telefon:** +49 1234 56789",
      ]),
    ],
    scenario:
      "local-script mailboxes and formatted phone labels keep their spelling",
  },
  {
    id: "introduced-closing-and-legal-card-is-an-example",
    lang: "fr",
    rows: [
      ["T", "Use this wording:"],
      "",
      ["M", "Cordialement,"],
      "",
      ...coded("M", [
        "Mira Linden",
        "Prism Supply Ltd",
        prismMailbox,
        prismPhone,
        "https://prism.example",
        "Mentions légales",
      ]),
    ],
    scenario:
      "an explicitly introduced closing and legal card remain an example in prose",
  },
  ...[
    [
      "Zugang Staging",
      "https://staging.prism.example",
      "Login: mira@prism.example",
    ],
    [
      "Rechnung an: office@prism.example",
      "Portal: https://prism.example/upload",
    ],
    ["Merci de me rappeler au", "+33 1 00 00 00 01", prismMailbox],
    ["بيانات الحساب للتحويل", "IBAN DE02 1234 5678", prismMailbox, prismPhone],
    ["ご連絡は下記までお願いします", "+81 3 0000 0000", prismMailbox],
    ["Vorgang: +49 123 456789", prismMailbox],
  ].map(
    (lines, at) =>
      ({
        id: `operational-paragraph-below-a-compact-closing-${at}`,
        lang: "mixed",
        rows: [
          ["M", prismProse],
          "",
          ["M", "Viele Grüße"],
          ["M", "Mira"],
          "",
          ...coded("T", lines),
        ],
        scenario:
          "operational paragraphs below a compact closing stay authored",
      }) satisfies SectionCase
  ),
  ...[
    "Bitte rufen Sie die Hotline an",
    "Ihr Ansprechpartner vor Ort ist Robin",
    "Please call the service desk",
    "*Bitte rufen Sie die Hotline an*",
    "You can reach the regional desk here",
  ].map(
    (instruction, at) =>
      ({
        from: prismMailbox,
        id: `referral-after-a-personal-sign-off-${at}`,
        lang: "mixed",
        rows: [
          ["M", prismProse],
          "",
          ["M", "Viele Grüße"],
          ["M", "Mira Linden"],
          ["T", instruction],
          ["M", prismPhone],
          ["M", "www.partner.example"],
        ],
        scenario:
          "a referral after a personal sign-off keeps the instruction and contact details authored",
      }) satisfies SectionCase
  ),
  ...shownVariants(
    {
      id: "contact-card-as-an-inline-answer",
      lang: "en",
      scenario: "a contact card supplied as an inline answer remains authored",
    },
    [
      ["M", "> Who will meet us?"],
      ["T", "Confirmed."],
      "",
      ...coded("F", [
        "Best regards,",
        "Robin Lane",
        "robin@example.test",
        "+1 202 555 0148",
      ]),
      ["M", "> What time?"],
      ["T", "Tomorrow."],
    ]
  ),
  {
    id: "contact-card-as-an-inline-answer-attributed",
    lang: "en",
    rows: [
      ["Q", "On Monday, Iris wrote:"],
      ["Q", "> Who will meet us?"],
      ["T", "Confirmed."],
      "",
      ...coded("M", [
        "Best regards,",
        "Robin Lane",
        "robin@example.test",
        "+1 202 555 0148",
      ]),
      ["Q", "> What time?"],
      ["T", "Tomorrow."],
    ],
    scenario:
      "an inline answer with a contact card below an attribution stays message",
  },
];

const closingGaps: SectionCase[] = [
  {
    from: "kai.berger@acme.example",
    gap: {
      note: "With a matching From, a closing and the sender's name below a sentence ending in a full stop are folded; with `Ok` instead of the sentence both rows are hidden, as docs/reference.md describes for a name the From mailbox names.",
      wanted: ["M", "T", "H", "H"],
    },
    id: "gap-a-closing-name-folded-after-sentence",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "passt, wir machen es so."],
      "",
      ["F", "Viele Grüße"],
      ["F", "Kai"],
    ],
    scenario:
      "matching From: an exact closing and the sender's name below a sentence ending in a full stop are folded",
  },
];

const guardedClosings: SectionCase[] = [
  ...[
    ["en", "Sent from my iPhone"],
    ["en", "Get Outlook for Android"],
    ["de", "Von meinem iPhone gesendet"],
    ["de", "Gesendet von Outlook für iOS"],
    ["fr", "Envoyé de mon iPhone"],
    ["nl", "Verstuurd vanaf mijn iPhone"],
    ["es", "Enviado desde mi iPhone"],
    ["it", "Inviato da iPhone"],
    ["pt", "Enviado do meu iPhone"],
  ].map(
    ([lang = "", line = ""], at) =>
      ({
        id: `guard-mobile-client-line-${at + 1}`,
        lang,
        rows: [["M", "Passt so."], "", ["H.none", line]],
        scenario: "a mobile client line is a signature",
      }) satisfies SectionCase
  ),
  {
    id: "guard-sentence-mentions-phone",
    lang: "en",
    rows: [
      ["T", "Passt so."],
      "",
      ["T", "Sent from my iPhone while travelling, sorry for typos."],
    ],
    scenario: "a sentence that only mentions a phone stays authored",
  },
  {
    id: "guard-two-hyphens-before-card",
    lang: "de",
    rows: [
      ["M", "Danke für die Lieferung."],
      ["H.none", "--"],
      ["H.none", "Max Beispiel"],
      ["H.none", "Beispiel GmbH"],
      ["H.none", "+49 30 1234567"],
    ],
    scenario: "two hyphens before a card still delimit the signature",
  },
  {
    id: "guard-standard-delimiter-before-question",
    lang: "de",
    rows: [
      ["M", "Danke für die Lieferung."],
      ["H.none", "-- "],
      ["H.none", "Max Beispiel"],
      ["H.none", "Rückfragen? +49 30 1234567"],
    ],
    scenario:
      "the standard delimiter with its space stays explicit, even before a question",
  },
];

/** Sign-offs and closings: one-line closings and names, `-- ` delimiters and bare rules, mobile and client lines, signer rows, in many languages. */
export const cases: readonly SectionCase[] = [
  ...single,
  ...informal,
  ...delimiters,
  ...mobile,
  ...clients,
  ...signOffs,
  ...bareRules,
  ...bareDividers,
  ...signerRows,
  ...languageSignatures,
  ...tierCases,
  ...layoutSignatures,
  ...languageCards,
  ...reviewClosings,
  ...semanticClosings,
  ...closingGaps,
  ...guardedClosings,
];
