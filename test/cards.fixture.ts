import { br, coded, codedLines, rows, textOf } from "./sections.test-utils.ts";
import type {
  Code,
  EarlierMail,
  Row,
  SectionCase,
  StructureRange,
} from "./sections.test-utils.ts";

export const lenzCard: readonly Row[] = [
  ["*", "**Betriebsferien vom 22.12.2026 bis 08.01.2027**"],
  "",
  ["S", "**Moderation I Coaching I Konfliktklärung**"],
  "",
  ["S", "Systemische Beratung & Teamentwicklung"],
  "",
  ["S", `Dipl.-Psych. (Organisationspsychologie)${br}`],
  ["S", "Mediatorin und Supervisorin (DGSv)"],
  "",
  ["S", "<https://www.lenz-beratung.example>"],
  "",
  ["S", "![](https://cdn.lenz-beratung.example/mail/logo.png)"],
  "",
  [
    "S",
    "Vertraulichkeitshinweis: Diese E-Mail richtet sich nur an die genannte Person. Haben Sie sie versehentlich bekommen, geben Sie mir bitte kurz Bescheid und löschen Sie sie. Eine Weitergabe an Dritte ist nicht erlaubt.",
  ],
];

const disclaimers: SectionCase[] = [
  {
    id: "bilingual-disclaimer",
    lang: "de",
    rows: [
      ["M", "Sehr geehrte Frau Yilmaz,"],
      "",
      [
        "T",
        "anbei erhalten Sie den Entwurf der Jahresabschlussunterlagen 2024.",
      ],
      [
        "T",
        "Bitte senden Sie uns die unterschriebene Vollständigkeitserklärung bis zum 31. Januar zurück.",
      ],
      "",
      ["S", "Mit freundlichen Grüßen"],
      "",
      ["S", "Jan-Philipp Roth"],
      ["S", "Steuerberater"],
      "",
      ["S", "Roth & Kessler Steuerberatungsgesellschaft mbH"],
      ["S", "Hafenweg 61"],
      ["S", "12345 Northport"],
      ["S", "Tel. +49 30 12 34 56-0"],
      ["S", "jp.roth@roth-kessler.example"],
      "",
      [
        "S",
        "Diese E-Mail enthält vertrauliche und/oder rechtlich geschützte Informationen. Wenn Sie nicht der richtige Adressat sind oder diese E-Mail irrtümlich erhalten haben, informieren Sie bitte sofort den Absender und vernichten Sie diese E-Mail. Das unerlaubte Kopieren sowie die unbefugte Weitergabe dieser E-Mail sind nicht gestattet.",
      ],
      "",
      [
        "S",
        "This e-mail may contain confidential and/or privileged information. If you are not the intended recipient (or have received this e-mail in error) please notify the sender immediately and destroy this e-mail. Any unauthorised copying, disclosure or distribution of the material in this e-mail is strictly forbidden.",
      ],
    ],
    scenario: "card and a bilingual DE/EN confidentiality disclaimer",
  },
  {
    id: "environment-line",
    lang: "en",
    rows: [
      ["M", "Dear Mr Novak,"],
      "",
      ["T", "Please find our signed purchase order No. PO-55812 attached."],
      ["T", "The delivery address is our Brno plant."],
      "",
      ["S", "Yours sincerely,"],
      "",
      ["S", "Petra Dvořáková"],
      ["S", "Purchasing"],
      ["S", "Moravia Components s.r.o."],
      ["S", "Ulice 1, 000 00 Northport"],
      ["S", "+420 000 000 000"],
      ["S", "petra.dvorakova@moravia-components.example"],
      "",
      ["S", "Please consider the environment before printing this e-mail."],
    ],
    scenario: "card and a print-environment line",
  },
  {
    from: "hl@lenz-beratung.example",
    id: "coach-card-tagline-disclaimer",
    lang: "de",
    rows: [
      ["M", "Hallo Tobias,"],
      "",
      ["T", "die Entwürfe gefallen mir sehr gut."],
      ["T", "Können wir morgen um 15 Uhr telefonieren?"],
      "",
      ["S", `Viele Grüße${br}`],
      ["S", "Hanna"],
      "",
      ...lenzCard,
    ],
    scenario:
      "first mail: closing, first name and a card of bold tagline, titles, web, logo and disclaimer",
  },
  {
    from: "billing@birkenhost.example",
    id: "invoice-card-projects-disclaimer",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Kranz,"],
      "",
      [
        "T",
        "Ihre Rechnung für Dezember liegt dieser E-Mail als PDF bei (Nr. BH-2026-1288).",
      ],
      ["T", "Wir buchen den Betrag in etwa einer Woche per Lastschrift ab."],
      [
        "T",
        "Fragen beantwortet unser Support unter support@birkenhost.example.",
      ],
      "",
      ["S", "Mit freundlichen Grüßen,"],
      "",
      ["S", "Ihr Birkenhost Support-Team"],
      "",
      ["S", `Birkenhost GmbH & Co. KG${br}`],
      ["S", `Kaiweg 12${br}`],
      ["S", `12345 Northport${br}`],
      ["S", "Deutschland"],
      "",
      ["S", `Tel.: +49 (0) 30 12 34 5-0${br}`],
      ["S", `Fax: +49 (0) 30 12 34 5-99${br}`],
      ["S", `E-Mail: support@birkenhost.example${br}`],
      ["S", "URL: <https://birkenhost.example>"],
      "",
      ["S", `Amtsgericht Northport HRA 12345${br}`],
      ["S", "USt-IdNr.: DE999888777"],
      "",
      ["S", `Persönlich haftende Gesellschafterin:${br}`],
      ["S", `Birkenhost Verwaltungs GmbH${br}`],
      ["S", `Amtsgericht Northport HRB 54321${br}`],
      ["S", "Geschäftsführer: Jens Ahlers"],
      "",
      ["S", `Weitere Projekte:${br}`],
      ["S", `Serverwiki: <https://serverwiki.example>${br}`],
      ["S", "Mailfibel: <https://mailfibel.example>"],
      "",
      ["S", "\\---------------------------------------"],
      "",
      ["S", `Diese Nachricht kann vertrauliche oder rechtlich geschützte${br}`],
      [
        "S",
        `Inhalte enthalten. Falls Sie nicht der vorgesehene Empfänger sind${br}`,
      ],
      [
        "S",
        `oder die Nachricht versehentlich erhalten haben, benachrichtigen Sie${br}`,
      ],
      [
        "S",
        `bitte umgehend den Absender und löschen Sie die Nachricht. Kopieren${br}`,
      ],
      ["S", "und Weitergeben der Nachricht sind nicht erlaubt."],
    ],
    scenario:
      "hosting invoice: team card, register rows, project links, an escaped dash rule and a wrapped disclaimer",
  },
];

const registers: SectionCase[] = [
  {
    id: "register-hrb",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Pohl,"],
      "",
      [
        "T",
        "die Mietgeräte für Ihre Veranstaltung sind für Freitag reserviert.",
      ],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lea Sommer"],
      ["S", "Sommer Medientechnik GmbH"],
      ["S", "Sitz der Gesellschaft: Northport"],
      ["S", "Registergericht: Amtsgericht Northport, HRB 12345"],
      ["S", "Geschäftsführerin: Lea Sommer"],
    ],
    scenario: "card with HRB register rows",
  },
  {
    id: "register-kvk",
    lang: "nl",
    rows: [
      ["M", "Beste meneer Visser,"],
      "",
      [
        "T",
        "De monteur komt dinsdag tussen 8 en 12 uur langs voor de cv-ketel.",
      ],
      "",
      ["S", "Met vriendelijke groet,"],
      ["S", "Joost Bakker"],
      ["S", "Bakker Installatietechniek B.V."],
      ["S", "Industrieweg 12, 3542 AD Utrecht"],
      ["S", "KvK-nummer: 30187654"],
      ["S", "BTW-nummer: NL812345678B01"],
    ],
    scenario: "card with KvK and BTW rows",
  },
  {
    id: "register-siret",
    lang: "fr",
    rows: [
      ["M", "Bonjour Madame Roussel,"],
      "",
      [
        "T",
        "Nous passerons tailler les haies de la résidence le lundi 10 février.",
      ],
      "",
      ["S", "Bien cordialement,"],
      ["S", "Hugo Marchand"],
      ["S", "Marchand Paysage SARL"],
      ["S", "4 allée des Tilleuls, 69003 Lyon"],
      ["S", "SIRET : 812 345 678 00021"],
      ["S", "TVA intracommunautaire : FR 41 812345678"],
    ],
    scenario: "card with SIRET and TVA rows",
  },
  {
    id: "register-piva",
    lang: "it",
    rows: [
      ["M", "Buongiorno ing. Galli,"],
      "",
      [
        "T",
        "le confermo il sopralluogo all'impianto di Moncalieri per giovedì alle 9.",
      ],
      "",
      ["S", "Distinti saluti"],
      ["S", "Giulia Conti"],
      ["S", "Conti Impianti S.r.l."],
      ["S", "Via del Porto 18, 00000 Northport"],
      ["S", "P.IVA e C.F. 11234560018"],
      ["S", "REA TO-1198765"],
    ],
    scenario: "card with P.IVA and REA rows",
  },
  {
    id: "registered-parcel-sentence",
    lang: "en",
    rows: [
      ["M", "Hi Moira,"],
      "",
      [
        "T",
        "Your parcel is registered in our system under tracking number 12345678.",
      ],
      ["T", "It leaves the Dublin depot tomorrow."],
    ],
    scenario: "typed sentence with a registration and a number",
  },
  {
    id: "register-company-no",
    lang: "en-GB",
    rows: [
      ["M", "Hi Moira,"],
      "",
      ["T", "The oak worktops are cut and ready for collection from Thursday."],
      "",
      ["S", "Regards,"],
      ["S", "Callum Reid"],
      ["S", "Reid & Muir Joinery Ltd"],
      ["S", "Unit 4, Seafield Industrial Estate, Edinburgh EH6 7LJ"],
      ["S", "Company No. SC512874"],
      ["S", "VAT Reg. No. 248 6619 03"],
    ],
    scenario: "card with Company No. and VAT rows",
  },
];

const automated: SectionCase[] = [
  {
    id: "notification-team-footer",
    lang: "en",
    rows: [
      ["M", "Hi Jordan,"],
      "",
      [
        "T",
        'Your export of the project "Spring Campaign" is ready. You can download it for the next 7 days:',
      ],
      "",
      ["M", "https://app.tallyboard.example/exports/8f2c1d"],
      "",
      ["S", "Thanks,"],
      ["S", "The Tallyboard Team"],
      "",
      [
        "S",
        "You are receiving this email because you have an account on Tallyboard.",
      ],
      ["S", "Help Center | Privacy | Unsubscribe"],
      ["S", "© 2025 Tallyboard Inc., 100 Main St, Springfield, OR 97477"],
    ],
    scenario:
      "automated notification with a team sign-off and a service footer",
  },
  {
    id: "company-footer-no-signoff",
    lang: "de",
    rows: [
      ["M", "Sehr geehrte Kundin, sehr geehrter Kunde,"],
      "",
      ["T", "Ihre Bestellung 100-458812 wurde heute versandt."],
      ["T", "Die Sendungsverfolgung finden Sie in Ihrem Kundenkonto."],
      "",
      ["S", "Grünwald Naturkost GmbH · Hauptstraße 3 · 12345 Northport"],
      ["S", "Geschäftsführer: Malte Grünwald, Dana Okafor"],
      ["S", "Amtsgericht Northport HRB 12345 B"],
    ],
    scenario: "company footer without a sign-off",
  },
  {
    from: "no-reply@payments.paydeck.example",
    id: "payout-powered-by-footer",
    lang: "de",
    rows: [
      ["M", "![Paydeck](https://img.paydeck.example/mail/logo.png)"],
      "",
      ["M", "# Auszahlung über 212,40 EUR ist unterwegs"],
      "",
      ["M", "| Kunde | Beschreibung | Betrag |"],
      ["M", "| --- | --- | --- |"],
      ["M", "| Bäckerei Sommer GmbH | R270014 | 109,90 EUR |"],
      ["M", "| Praxis Dr. Lind | R270015 | 104,90 EUR |"],
      ["M", "|  | Paydeck-Gebühren | -2,40 EUR |"],
      ["M", "|  | Nettobetrag | 212,40 EUR |"],
      "",
      ["M", "Erwarteter Eingang: 18. Dezember"],
      "",
      [
        "M",
        "**[Auszahlung ansehen](https://manage.paydeck.example/payouts/PO77120)**",
      ],
      "",
      ["M", "Verwendungszweck auf Ihrem Kontoauszug: KUNDE-7QX4"],
      "",
      [
        "*",
        "Fragen? [Schreiben Sie unserem Support](https://paydeck.example/support).",
      ],
      "",
      [
        "S",
        "Powered by  ![Paydeck](https://img.paydeck.example/mail/logo.png)",
      ],
      "",
      ["S", "[Hilfe-Center](https://paydeck.example/hub)"],
      "",
      ["S", "[Benachrichtigungen verwalten](https://paydeck.example/contact)"],
      "",
      ["S", "Paydeck SAS, 14 rue des Lilas, 75011 Paris, Frankreich"],
      "",
      [
        "S",
        "Paydeck SAS, eingetragen im R.C.S. Paris unter 912 345 678, Grundkapital 2.000.000 EUR, ist ein zugelassenes Zahlungsinstitut.",
      ],
      "",
      [
        "S",
        "Diese Transaktionsnachricht betrifft Ihre Nutzung von Paydeck. Unsere AGB finden Sie auf paydeck.example.",
      ],
    ],
    scenario:
      "payout notification: powered-by logo, link rows, address, register and transactional notice",
  },
  {
    from: "support@funkwerk.example",
    id: "debit-notice-processor-footer",
    lang: "de",
    rows: [
      ["M", "Lastschrift angekündigt: Funkwerk GmbH"],
      "",
      [
        "T",
        "Funkwerk GmbH zieht am 20. Dezember 2026 einen Betrag von 19,90 € von Ihrem Konto ein.",
      ],
      "",
      ["T", "Hilfe finden Sie unter <https://help.funkwerk.example>."],
      "",
      ["S", "Paylane, 12 Harbour Square, Dublin 2 D02 XY12"],
      "",
      ["S", "Referenz für Rückfragen zu dieser Nachricht: em\\_4kq9zt2mv8hxr1"],
    ],
    scenario: "debit notice: processor address and a message-ID row",
  },
  {
    from: "review@sentrybyte.example",
    id: "auto-reply-system-footer",
    lang: "en",
    rows: [
      ["M", "Dear Lumen Studio GmbH,"],
      "",
      ["T", "We have received your request and added it to our review queue."],
      "",
      ["T", "Reviews usually finish within two working days."],
      "",
      ["S", `Regards,${br}`],
      ["S", "Sentrybyte"],
      "",
      ["S", `\\----${br}`],
      [
        "S",
        "This message was generated by the Sentrybyte mailer (<https://sentrybyte.example/>)",
      ],
    ],
    scenario:
      "auto-reply: closing, sender name, dash rule and a sent-automatically row",
  },
  {
    from: "server@baeckerei-sommer.example",
    id: "update-report-social-address",
    lang: "de",
    rows: [
      [
        "M",
        '[![Panelo](https://assets.panelo.example/mail/logo.png)](https://www.panelo.example/ "Panelo")',
      ],
      "",
      ["M", `Neue Versionen stehen bereit:${br}`],
      [
        "M",
        ` 1\\. Erweiterung "Formwerk" für Bäckerei Sommer (<https://www.baeckerei-sommer.example>): Version 3.2 installiert, 3.3 verfügbar.${br}`,
      ],
      "",
      [
        "M",
        ` 2\\. Erweiterung "Bildlabor" für Bäckerei Sommer (<https://www.baeckerei-sommer.example>): Version 1.0.4 installiert, 1.0.5 verfügbar.${br}`,
      ],
      "",
      [
        "S",
        '[![Facebook](https://assets.panelo.example/mail/facebook.png)](https://www.facebook.com/panelo.example "Facebook")',
      ],
      "",
      [
        "S",
        '[![LinkedIn](https://assets.panelo.example/mail/linkedin.png)](https://www.linkedin.com/company/panelo-example "LinkedIn")',
      ],
      "",
      [
        "S",
        '[![YouTube](https://assets.panelo.example/mail/youtube.png)](https://www.youtube.com/@panelo.example "YouTube")',
      ],
      "",
      [
        "S",
        "[Panelo Systems GmbH](https://www.panelo.example/) \u00A0\u00A0\u00A0 Hafenweg 7 \u00A0\u00A0\u00A0 Bremen, DE 28197 \u00A0\u00A0\u00A0 Germany",
      ],
    ],
    scenario:
      "update report: one social icon per paragraph and a one-line company address",
  },
  {
    from: "berichte@kundenbarometer.example",
    id: "generated-report-line",
    lang: "de",
    rows: [
      [
        "M",
        "Diese Woche: **64** Einladungen verschickt, **12** Antworten erhalten.",
      ],
      "",
      ["M", `Trend:${br}`],
      [
        "M",
        "Die Teilnahmequote liegt **unter** dem Durchschnitt der Vorwochen.",
      ],
      "",
      ["S", "Diese Nachricht wurde automatisch erstellt."],
    ],
    scenario: "report with a lone generated-automatically row at the end",
  },
  {
    from: "no-reply@pixelhaus.example",
    id: "renewal-reason-above-logo",
    lang: "de",
    rows: [
      ["M", "Dein Abo verlängert sich bald"],
      "",
      [
        "T",
        "Am 20. Dezember verlängern wir dein Jahresabo Pixelhaus Pro automatisch. Prüfe bis dahin gern deine Zahlungsdaten.",
      ],
      "",
      ["M", "Verlängerung am: 20. Dezember 2026"],
      ["M", "Summe"],
      ["M", "89,00 €"],
      "",
      [
        "M",
        "[Rechnungsvorschau öffnen](https://www.pixelhaus.example/settings/billing)",
      ],
      "",
      [
        "S",
        "Du erhältst diese E-Mail, weil du ein Pixelhaus Konto hast. Es handelt sich um eine Servicenachricht und nicht um Werbung, deshalb gibt es keinen Abmeldelink. Sie erreicht dich auch, wenn du unseren Newsletter abbestellt hast. Fragen zum Abo beantwortet dir unser Team in der App.",
      ],
      "",
      ["S", "![Pixelhaus](https://email.pixelhaus.example/footer-logo.png)"],
      "",
      ["S", `Pixelhaus Pty Ltd, 40 Harbour Rd, NSW 2000, Australia${br}`],
      [
        "S",
        "ABN 12 345 678 901 | [Datenschutzrichtlinie](https://www.pixelhaus.example/privacy)",
      ],
    ],
    scenario:
      "renewal notice: receiving-reason row above the footer logo and address",
  },
  {
    from: "drive-shares-noreply@cloudoffice.example",
    id: "share-reason-below-address",
    lang: "de",
    rows: [
      ["M", "Lena Hartwig hat ein Dokument mit Ihnen geteilt"],
      "",
      [
        "M",
        "Lena Hartwig ([lena.hartwig@hafenrat.example](mailto:lena.hartwig@hafenrat.example)) lädt Sie zur Bearbeitung ein. Melden Sie sich dazu mit dieser E-Mail-Adresse an, dann können Sie direkt loslegen.",
      ],
      "",
      [
        "M",
        "[Angebot Relaunch 2027.docx](https://docs.cloudoffice.example/d/4f2a)",
      ],
      "",
      ["M", "[Öffnen](https://docs.cloudoffice.example/d/4f2a/edit)"],
      "",
      [
        "*",
        "Es gilt die [Datenschutzerklärung von CloudOffice](https://cloudoffice.example/privacy).",
      ],
      "",
      [
        "*",
        "Verdächtig? [Hier melden](https://cloudoffice.example/abuse?id=4f2a)",
      ],
      "",
      [
        "S",
        `CloudOffice LLC, 500 Harbor Boulevard, Seattle, WA 98101, USA${br}`,
      ],
      [
        "S",
        " Sie erhalten diese E-Mail, weil [lena.hartwig@hafenrat.example](mailto:lena.hartwig@hafenrat.example) ein Dokument in CloudOffice Docs mit Ihnen geteilt hat. [Gastzugang beenden](https://account.cloudoffice.example/visitor)",
      ],
      "",
      ["S", "[CloudOffice Workspace](https://workspace.cloudoffice.example/)"],
    ],
    scenario:
      "share notification: address, then a receiving-reason row and a product link below it",
  },
  {
    from: "noreply@notify.skyport.example",
    id: "invoice-why-receiving-thanks",
    lang: "en",
    rows: [
      [
        "M",
        "[![Skyport logo](https://img.skyport.example/mail/logo.png)](https://www.skyport.example/)",
      ],
      "",
      ["M", "Your invoice is ready"],
      "",
      ["T", `The invoice for December is attached.${br}`],
      "",
      ["M", "**Invoice details:**"],
      "",
      ["M", "- Invoice ID: IN-55501234"],
      ["M", "- Amount: $24.00"],
      "",
      ["S", `**Why did I get this email?**${br}`],
      [
        "S",
        "Your Skyport account lists this address as a billing contact, so invoices are sent here.",
      ],
      "",
      ["S", `Thanks,${br}`],
      ["S", "The Skyport Team"],
      "",
      ["S", `Copyright © 2026 Skyport, Inc.${br}`],
      ["S", ` 77 Pier Avenue, Oakland, CA 94607${br}`],
      [
        "S",
        "[www.skyport.example](https://www.skyport.example/)  |  [Community](https://community.skyport.example/)",
      ],
      "",
      [
        "S",
        '[![Facebook](https://img.skyport.example/mail/fb.png)](https://www.facebook.com/skyport.example/ "Facebook")',
      ],
      [
        "S",
        '[![LinkedIn](https://img.skyport.example/mail/li.png)](https://www.linkedin.com/company/skyport-example "LinkedIn")',
      ],
    ],
    scenario:
      "invoice notice: why-am-I-receiving rows and a short closing above the team footer",
  },
  {
    from: "noreply@brightdesk.example",
    id: "team-closing-help-row",
    lang: "en",
    rows: [
      ["M", "![](https://cdn.brightdesk.example/mail/header.png)"],
      "",
      ["M", "Confirm your work address"],
      "",
      ["T", "Enter this one-time code to confirm the address:"],
      "",
      ["M", "481926"],
      "",
      ["T", "Didn't ask for this? Then you can delete this message."],
      "",
      ["S", `Best,${br}`],
      ["S", "The Brightdesk team"],
      "",
      [
        "S",
        "Questions? Reach us any time via our [help center](https://help.brightdesk.example).",
      ],
    ],
    scenario: "no-reply notification: help-center row below the team closing",
  },
];

const addressFooter = (id: string, lang: string, heading: string) =>
  ({
    from: "kai.berger@acme.example",
    id,
    lang,
    rows: [
      ["M", "Hallo Anna,"],
      "",
      ["T", "anbei das Angebot."],
      "",
      ["H", "Mit freundlichen Grüßen"],
      "",
      ["H", "Kai Berger"],
      ["H", "Vertrieb"],
      ["H", "Tel. +49 30 123456"],
      ["H", "kai.berger@acme.example"],
      ["H", "www.acme.example"],
      "",
      ["H", heading],
      ["H", "ACME GmbH"],
      ["H", "Hauptstr. 1"],
      ["H", "12345 Northport"],
      "",
      ["H", "Geschäftsführer: Dr. Henrik Paulsen"],
      ["H", "Amtsgericht Northport HRB 12345"],
    ],
    scenario: "an address heading and register rows below a card",
  }) satisfies SectionCase;

const addressFooters: SectionCase[] = [
  addressFooter("address-heading-anschrift", "de", "Anschrift:"),
  addressFooter("address-heading-adresse", "de", "Adresse:"),
  addressFooter("address-heading-address", "en", "Address:"),
  addressFooter("address-heading-postal", "en", "Postal address:"),
];

const addresseeNotice =
  "Diese E-Mail richtet sich allein an den darin bezeichneten Adressaten. Jede Form des Lesens, Speicherns, Kopierens oder Weitergebens ist unberechtigten Dritten verboten. Falls Sie nicht der genannte Adressat sind, geben Sie dem Absender bitte kurz Bescheid und löschen Sie danach die Nachricht samt Anhängen.";

const englishAddresseeNotice =
  "This e-mail is intended only for the named recipient and nobody else. Unauthorised third parties must not disclose, publish, copy or pass on any of its content. If you are not the recipient, please notify us and erase every copy you hold.";

const greta = { author: "Greta Sommer", from: "gs@greta-sommer.example" };

const sommerLogo = (id: string) => `![](/api/attachments/${id} "size=120x40")`;

const sommerCard = (logo: string, notice: string) =>
  [
    ["*", "**Winterpause vom 20.12.2026 bis 10.01.2027**"],
    "",
    ["S", "**Training I Moderation I Konfliktklärung**"],
    "",
    ["S", "Rhetorik & Stimmbildung"],
    "",
    ["S", `Dipl.-Päd. (Erwachsenenbildung)${br}`],
    ["S", "Konfliktberaterin und -trainerin (Mediation)"],
    "",
    ["S", "<https://www.greta-sommer.example>"],
    "",
    ["S", logo],
    "",
    ["S", notice],
  ] satisfies readonly Row[];

const gretaMail = (text: string, logo: string) =>
  [
    "Hallo Pip,",
    "",
    text,
    "",
    `Viele Grüße${br}`,
    "Greta",
    "",
    ...sommerCard(logo, addresseeNotice).map((row) =>
      row === "" ? "" : row[1]
    ),
  ].join("\n");

const pip = {
  author: "Pip Lund",
  body: [
    "Hallo Greta,",
    "",
    "die Vorschau der neuen Seite ist online, schau sie dir in Ruhe an.",
    "",
    "Viele Grüße",
    "Pip",
  ].join("\n"),
  from: "pip@wellenwerk.example",
};

const typedBelowSommerCard = (id: string, typed: string) =>
  ({
    ...greta,
    id,
    lang: "de",
    rows: [
      ["M", "Hallo Pip,"],
      "",
      ["T", "danke, die Vorschau gefällt mir sehr."],
      "",
      ["*", `Viele Grüße${br}`],
      ["*", "Greta"],
      "",
      ...sommerCard(sommerLogo("0b7e4d2a-9c1f-4e3a-8b6d-2f5a7c9e1d30"), "")
        .slice(0, -2)
        .map((row) => (row === "" ? row : (["*", row[1]] as const))),
      "",
      ["T", typed],
    ],
    scenario:
      "guard: a typed sentence below a tagline card where a confidentiality paragraph would stand",
  }) satisfies SectionCase;

const addresseeNotices: SectionCase[] = [
  {
    ...greta,
    id: "tagline-card-addressee-notice",
    lang: "de",
    rows: [
      ["M", "Hallo Pip,"],
      "",
      ["T", "danke, die Vorschau gefällt mir sehr."],
      [
        "T",
        "Hast du morgen ab 16 Uhr Zeit, damit wir sie gemeinsam anschauen?",
      ],
      "",
      ["S", `Viele Grüße${br}`],
      ["S", "Greta"],
      "",
      ...sommerCard(
        sommerLogo("0b7e4d2a-9c1f-4e3a-8b6d-2f5a7c9e1d30"),
        addresseeNotice
      ),
    ],
    scenario:
      "first mail: closing, first name, a tagline card and a confidentiality paragraph that never says confidential",
  },
  {
    author: "Greta Sommer",
    from: "greta@sommer-training.example",
    id: "tagline-card-addressee-notice-en",
    lang: "en",
    rows: [
      ["M", "Hi Pip,"],
      "",
      ["T", "thanks, the preview looks great."],
      ["T", "Could we walk through it together tomorrow afternoon?"],
      "",
      ["S", `Best regards${br}`],
      ["S", "Greta"],
      "",
      ["S", "**Facilitation I Coaching I Negotiation**"],
      "",
      ["S", `M.A. Speech Communication${br}`],
      ["S", "Trainer and Consultant (Conflict Resolution)"],
      "",
      ["S", "<https://www.sommer-training.example>"],
      "",
      ["S", "![](https://cdn.sommer-training.example/mail/logo.png)"],
      "",
      ["S", englishAddresseeNotice],
    ],
    scenario:
      "first mail: an English tagline card and an addressee notice that never says confidential",
  },
  {
    ...greta,
    id: "thread-tagline-card-addressee-notice",
    lang: "de",
    rows: [
      ["M", "Hallo Pip,"],
      "",
      ["T", "passt, dann bis Donnerstag um 11 Uhr."],
      "",
      ["S", `Viele Grüße${br}`],
      ["S", "Greta"],
      "",
      ...sommerCard(
        sommerLogo("6c2a9e14-3f7b-4d85-a1c0-8e4b2d6f9a37"),
        addresseeNotice
      ),
      "",
      ["Q", "Pip Lund schrieb am 15.12.2026 17:33 (GMT +01:00):"],
      "",
      ["Q", "> Hallo Greta,"],
      ["Q", ">"],
      [
        "Q",
        "> ich habe dir für Donnerstag um 11 Uhr eine Einladung geschickt.",
      ],
    ],
    scenario:
      "a confidentiality paragraph that every mail of the sender repeats below her tagline card",
    thread: [
      pip,
      {
        ...greta,
        body: gretaMail(
          "danke, die Vorschau gefällt mir sehr.",
          sommerLogo("9a3d5b7e-1c2f-4a6b-8d0e-4f6a8b0c2d14")
        ),
      },
      pip,
      {
        ...greta,
        body: gretaMail(
          "die Texte für die Startseite schicke ich dir morgen.",
          sommerLogo("2e4f6a8c-0b1d-4c3e-9f5a-7b9d1e3f5a26")
        ),
      },
    ],
  },
  typedBelowSommerCard(
    "typed-below-tagline-card",
    "Die Folien für Donnerstag schicke ich dir morgen früh noch einmal zu."
  ),
  typedBelowSommerCard(
    "typed-third-parties-below-tagline-card",
    "Diese E-Mail enthält die Zugangsdaten, gib sie bitte nicht an unbefugte Dritte weiter."
  ),
];

const brightmillFooter = [
  `Brightmill GmbH${br}`,
  `Geschäftsführerin Lena Brandt${br}`,
  `Kanalstraße 8${br}`,
  "20095 Hamburg",
  "",
  `Amtsgericht Northport HRB 000001${br}`,
  "USt-IdNr.: DE000000001",
];

const automatedFooters: SectionCase[] = [
  {
    from: "noreply@brightmill.example",
    id: "automated-footer-folds",
    lang: "de",
    rows: [
      ["T", "Your export is ready."],
      "",
      ...coded("F", brightmillFooter),
      "",
    ],
    scenario:
      "the company footer of an automated notification folds, so its rows stay visible",
  },
  {
    from: "lena@brightmill.example",
    id: "automated-footer-question-above",
    lang: "de",
    rows: [
      ["M", "Hello,"],
      "",
      ["T", "Could you send me the corrected invoice by Friday?"],
      ...coded("F", brightmillFooter),
      "",
    ],
    scenario: "a question typed directly above a company footer stays message",
  },
  {
    from: "lena@brightmill.example",
    id: "automated-footer-sentence-below",
    lang: "de",
    rows: [
      ["T", "Your export is ready."],
      "",
      ...coded("M", brightmillFooter),
      "",
      ["T", "I forwarded this to our accountant, she will get back to you."],
      "",
    ],
    scenario: "a sentence typed below a company footer keeps it in the message",
  },
  {
    from: "noreply@brightmill.example",
    id: "automated-footer-request-below-team",
    lang: "en",
    rows: rows`
      T Your invoice is attached.

      F Best,${br}
      F The Brightmill team

      T Please call me back tomorrow, the amount is wrong.

    `,
    scenario: "a request typed below a team sign-off stays message",
  },
  {
    from: "lena@brightmill.example",
    id: "automated-footer-typed-address",
    lang: "de",
    rows: rows`
      M Hallo,

      T bitte schicken Sie die Ware an die neue Adresse.

      T Firma: Brightmill GmbH${br}
      T Lieferadresse: Kanalstraße 8, 20095 Hamburg

    `,
    scenario: "an address the writer typed as information stays message",
  },
  {
    from: "lena@brightmill.example",
    id: "automated-footer-introduced-address",
    lang: "de",
    rows: rows`
      M Hallo,

      T bitte liefern Sie an:

      T Brightmill GmbH${br}
      T Kanalstraße 8${br}
      T 20095 Hamburg

    `,
    scenario: "an address below a line that introduces it stays message",
  },
];

const generatedNoticeCrlfRows: readonly Row[] = [
  ["M", "Dear Harborwatch customer,"],
  "",
  ["T", "The website you submitted below has been reviewed and updated:"],
  ["T", "Submission Date: Thu, 17 Dec 2026 07:55:22 -0800"],
  ["T", "Updated Category: Information Technology"],
  "",
  ["T", "Thank you for using Harborwatch Web Filtering Service."],
  "",
  ["F.layout", "Regards,"],
  "",
  ["F.layout", "Harborwatch Web Filtering Service"],
  ["F.layout", "Northgate Inc."],
  "",
  [
    "F.layout",
    "  This is an automatically generated notification of rating update.",
  ],
  ["F.layout", "  Please do not reply to this email."],
  "",
  [
    "H",
    "\\*\\*\\* Please note that this message may contain confidential information and is intended only for the intended recipient. If you have received this message in error, please notify the sender and delete it. \\*\\*\\*",
  ],
];

const generatedNoticeFooter: SectionCase[] = [
  {
    author: "Harborwatch Web Filtering Service",
    from: "alerts@harborwatch.example",
    id: "generated-notice-footer-thread",
    lang: "en",
    rows: [
      ["M", "Dear Harborwatch customer,"],
      "",
      ["T", "The website you submitted below has been reviewed and updated:"],
      ["T", "Submission Date: Thu, 17 Dec 2026 07:55:22 -0800"],
      ["T", "Updated Category: Information Technology"],
      "",
      ["T", "Thank you for using Harborwatch Web Filtering Service."],
      "",
      ["F.layout", "Regards,"],
      "",
      ["F.layout", "Harborwatch Web Filtering Service"],
      ["F.layout", "Northgate Inc."],
      "",
      [
        "F.layout",
        "This is an automatically generated notification of rating update.",
      ],
      ["F.layout", "Please do not reply to this email."],
      "",
      [
        "H",
        "\\*\\*\\* Please note that this message may contain confidential information and is intended only for the intended recipient. If you have received this message in error, please notify the sender and delete it. \\*\\*\\*",
      ],
    ],
    scenario:
      "an automated no-reply notice between the sign-off and the confidentiality notice joins the footer with a thread",
    source: "invented reproduction of an automated notification footer",
    thread: [],
  },
  {
    author: "Harborwatch Web Filtering Service",
    from: "alerts@harborwatch.example",
    id: "generated-notice-footer-wrapped-crlf",
    input: {
      text: textOf(generatedNoticeCrlfRows).replaceAll("\n", "\r\n"),
    },
    lang: "en",
    rows: generatedNoticeCrlfRows,
    scenario:
      "invariant: the same automated notice indented with CRLF line ends joins the footer",
    source: "invented reproduction of an automated notification footer",
    thread: [],
  },
  {
    from: "reports@harborwatch.example",
    id: "generated-notice-footer-without-thread",
    lang: "en",
    rows: [
      ["M", "Hello,"],
      "",
      ["T", "The report for December is ready."],
      "",
      [
        "F.layout",
        "This is an automatically generated notification of rating update.",
      ],
      ["F.layout", "Please do not reply to this email."],
      "",
      [
        "H",
        "\\*\\*\\* Please note that this message may contain confidential information and is intended only for the intended recipient. If you have received this message in error, please notify the sender and delete it. \\*\\*\\*",
      ],
    ],
    scenario:
      "without a thread the automated notice still joins the confidentiality footer",
    source: "invented reproduction of an automated notification footer",
  },
  {
    from: "mira@lakewood.example",
    id: "generated-notice-human-noreply-counterexample",
    lang: "en",
    rows: [
      ["M", "Hi Owen,"],
      "",
      ["T", "The revised drawings are attached."],
      ["T", "Please do not reply to this email, call me instead."],
      "",
      [
        "M",
        "\\*\\*\\* Please note that this message may contain confidential information and is intended only for the intended recipient. If you have received this message in error, please notify the sender and delete it. \\*\\*\\*",
      ],
    ],
    scenario:
      "counterexample: a human sentence asking not to reply inside body text stays message",
    source: "invented reproduction of an automated notification footer",
  },
  {
    author: "Harborwatch Web Filtering Service",
    from: "alerts@harborwatch.example",
    id: "generated-notice-typed-question-counterexample",
    lang: "en",
    rows: [
      ["M", "Dear Harborwatch customer,"],
      "",
      ["T", "The website you submitted below has been reviewed and updated:"],
      "",
      ["T", "Thank you for using Harborwatch Web Filtering Service."],
      "",
      ["M", "Regards,"],
      "",
      ["M", "Harborwatch Web Filtering Service"],
      ["M", "Northgate Inc."],
      "",
      [
        "M",
        "This is an automatically generated notification of rating update.",
      ],
      ["M", "Please do not reply to this email."],
      "",
      ["T", "Could you review the category by Friday?"],
      "",
      [
        "M",
        "\\*\\*\\* Please note that this message may contain confidential information and is intended only for the intended recipient. If you have received this message in error, please notify the sender and delete it. \\*\\*\\*",
      ],
    ],
    scenario:
      "counterexample: a typed question between a sign-off and a confidentiality notice stays message",
    source: "invented reproduction of an automated notification footer",
    thread: [],
  },
  {
    author: "Harborwatch Web Filtering Service",
    from: "alerts@harborwatch.example",
    id: "generated-notice-typed-postscript-counterexample",
    lang: "en",
    rows: [
      ["M", "Dear Harborwatch customer,"],
      "",
      ["T", "The website you submitted below has been reviewed and updated:"],
      "",
      ["T", "Thank you for using Harborwatch Web Filtering Service."],
      "",
      ["M", "Regards,"],
      "",
      ["M", "Harborwatch Web Filtering Service"],
      ["M", "Northgate Inc."],
      "",
      ["T", "P.S. Call me tomorrow about the renewal."],
      "",
      [
        "F.layout",
        "This is an automatically generated notification of rating update.",
      ],
      ["F.layout", "Please do not reply to this email."],
      "",
      [
        "H",
        "\\*\\*\\* Please note that this message may contain confidential information and is intended only for the intended recipient. If you have received this message in error, please notify the sender and delete it. \\*\\*\\*",
      ],
    ],
    scenario:
      "counterexample: a typed postscript between a sign-off and a confidentiality notice stays message",
    source: "invented reproduction of an automated notification footer",
    thread: [],
  },
  {
    from: "reports@harborwatch.example",
    id: "generated-notice-followed-by-typed-paragraphs-counterexample",
    lang: "en",
    rows: [
      ["M", "Hello,"],
      "",
      [
        "M",
        "This is an automatically generated notification of rating update.",
      ],
      ["M", "Please do not reply to this email."],
      "",
      ["T", "Could you send the updated report by Friday?"],
      ["T", "We need it for the quarterly review."],
    ],
    scenario:
      "counterexample: a notice followed by more typed paragraphs stays message",
    source: "invented reproduction of an automated notification footer",
  },
];

const generalNotices = {
  auth: [
    ["M", "Dear customer,"],
    "",
    ["T", "The monthly summary is ready."],
    "",
  ] satisfies Row[],
  card: [
    ["F.layout", "Bramblewick Alerts"],
    ["F.layout", "Alderholm Ltd."],
  ] satisfies Row[],
  disclaimer:
    "This message is confidential and is meant only for the recipient. If it reached you by mistake, please tell the sender and remove it.",
  from: "alerts@bramblewick.example",
  germanDisclaimer:
    "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, benachrichtigen Sie bitte den Absender und löschen Sie die Nachricht.",
  germanNotice:
    "Dies ist eine automatisch generierte Benachrichtigung. Bitte antworten Sie nicht auf diese E-Mail.",
  lines: [
    "This is an automatically generated notification.",
    "Please do not reply to this email.",
  ],
  sign: [
    ["F.layout", "Regards,"],
    "",
    ["F.layout", "Bramblewick Alerts"],
    ["F.layout", "Alderholm Ltd."],
    "",
  ] satisfies Row[],
  unmonitored:
    "This mailbox is not monitored. Replies to this address are not read.",
};

const generalNoticeRows = (
  code: Code = "F.layout",
  lines: readonly string[] = generalNotices.lines
) => coded(code, lines);

const generalNoticeCase = (
  id: string,
  scenario: string,
  itemRows: readonly Row[],
  extra: Partial<SectionCase> = {}
) =>
  ({
    from: generalNotices.from,
    id,
    lang: "en",
    rows: itemRows,
    scenario,
    source: "invented reproduction of an automated notice in a trailing footer",
    ...extra,
  }) satisfies SectionCase;

const generalNoticeBetweenRows: readonly Row[] = [
  ...generalNotices.auth,
  ["F.layout", "Regards,"],
  "",
  ...generalNoticeRows(),
  "",
  ["F.layout", "Bramblewick Alerts"],
  ["F.layout", "Alderholm Ltd."],
  ["F.layout", "Tel. +49 30 5550188"],
  ["F.layout", "www.bramblewick.example"],
];

const generalNoticeWrappedRows: readonly Row[] = [
  ...generalNotices.auth,
  ...generalNotices.sign,
  ["F.layout", "This is an automatically generated"],
  ["F.layout", "notification of rating update."],
  ["F.layout", "Please do not reply to this"],
  ["F.layout", "email."],
];

const generalNoticeAfterSignRows: readonly Row[] = [
  ...generalNotices.auth,
  ...generalNotices.sign,
  ...generalNoticeRows(),
];

const generalNoticeFooter: SectionCase[] = [
  generalNoticeCase(
    "generated-notice-general-marker-none",
    "original: a notice directly above an unmarked confidentiality notice forms one footer with the sign-off and card",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ...generalNoticeRows(),
      "",
      ["H", generalNotices.disclaimer],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-marker-stars",
    "invariant: the notice directly above a starred confidentiality notice",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ...generalNoticeRows(),
      "",
      ["H", `*** ${generalNotices.disclaimer}`],
    ]
  ),
  ...(
    [
      ["dashes", "---"],
      ["underscores", "___"],
      ["equals", "===="],
    ] as const
  ).map(([name, marker]) =>
    generalNoticeCase(
      `generated-notice-general-marker-${name}`,
      `invariant: the notice directly above a confidentiality notice behind ${marker}`,
      [
        ...generalNotices.auth,
        ...generalNotices.sign,
        ...generalNoticeRows(),
        "",
        ["H", marker],
        ["H", generalNotices.disclaimer],
      ]
    )
  ),
  ...(
    [
      ["confidentiality", "Confidentiality notice:"],
      ["disclaimer", "Disclaimer:"],
    ] as const
  ).map(([name, heading]) =>
    generalNoticeCase(
      `generated-notice-general-heading-${name}`,
      `invariant: the notice directly above a ${heading} heading and its confidentiality notice`,
      [
        ...generalNotices.auth,
        ...generalNotices.sign,
        ...generalNoticeRows(),
        "",
        ["H", heading],
        ["H", generalNotices.disclaimer],
      ]
    )
  ),
  generalNoticeCase(
    "generated-notice-general-heading-vertraulich",
    "invariant: a German notice directly above a Vertraulichkeitshinweis heading and its notice",
    [
      ["M", "Guten Tag,"],
      "",
      ["T", "Die Monatsübersicht ist fertig."],
      "",
      ["F.layout", "Viele Grüße,"],
      "",
      ...generalNotices.card,
      "",
      ["F.layout", generalNotices.germanNotice],
      "",
      ["H", "Vertraulichkeitshinweis:"],
      ["H", generalNotices.germanDisclaimer],
    ],
    { lang: "de" }
  ),
  generalNoticeCase(
    "generated-notice-general-disclaimer-first",
    "the confidentiality notice comes first and the automated notice follows it at the end",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["H", generalNotices.disclaimer],
      "",
      ...generalNoticeRows(),
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-disclaimer-first-stars",
    "invariant: a starred confidentiality notice first and the automated notice at the end",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["H", `*** ${generalNotices.disclaimer}`],
      "",
      ...generalNoticeRows(),
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-after-signoff",
    "original: a sign-off and card followed only by an automated notice fold together",
    generalNoticeAfterSignRows
  ),
  generalNoticeCase(
    "generated-notice-general-after-signoff-wrapped",
    "invariant: the automated notice wrapped after the sign-off and card",
    generalNoticeWrappedRows
  ),
  generalNoticeCase(
    "generated-notice-general-after-signoff-crlf",
    "invariant: the same sign-off, card and automated notice with CRLF line ends",
    generalNoticeAfterSignRows,
    {
      input: {
        text: textOf(generalNoticeAfterSignRows).replaceAll("\n", "\r\n"),
      },
    }
  ),
  generalNoticeCase(
    "generated-notice-general-alone-after-text",
    "without a detected sign-off the final notice folds on its own after authored text",
    [...generalNotices.auth, ...generalNoticeRows()]
  ),
  generalNoticeCase(
    "generated-notice-general-only-notice-counterexample",
    "counterexample: a mail whose only content is the notice keeps the notice message",
    generalNoticeRows("M")
  ),
  generalNoticeCase(
    "generated-notice-general-between-signoff-and-card",
    "original: a notice between the closing and the contact card joins the footer with both",
    generalNoticeBetweenRows
  ),
  generalNoticeCase(
    "generated-notice-general-between-signoff-and-card-crlf",
    "invariant: the same notice between closing and card with CRLF line ends",
    generalNoticeBetweenRows,
    {
      input: {
        text: textOf(generalNoticeBetweenRows).replaceAll("\n", "\r\n"),
      },
    }
  ),
  generalNoticeCase(
    "generated-notice-general-between-signoff-and-card-tight",
    "invariant: the notice between closing and card without a blank line before the card",
    [
      ...generalNotices.auth,
      ["F.layout", "Regards,"],
      "",
      ...generalNoticeRows(),
      ["F.layout", "Bramblewick Alerts"],
      ["F.layout", "Alderholm Ltd."],
      ["F.layout", "Tel. +49 30 5550188"],
      ["F.layout", "www.bramblewick.example"],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-wrapped-lines",
    "original: an automated notice wrapped over several lines folds with the sign-off",
    generalNoticeWrappedRows
  ),
  generalNoticeCase(
    "generated-notice-general-wrapped-crlf",
    "invariant: the wrapped automated notice with CRLF line ends",
    generalNoticeWrappedRows,
    {
      input: {
        text: textOf(generalNoticeWrappedRows).replaceAll("\n", "\r\n"),
      },
    }
  ),
  generalNoticeCase(
    "generated-notice-general-indented-markdown-breaks",
    "invariant: the automated notice indented with trailing double-space Markdown breaks",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["F.layout", "   This is an automatically generated notification.  "],
      ["F.layout", "   Please do not reply to this email.  "],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-separate-paragraphs",
    "invariant: the two sentences of the automated notice in separate paragraphs",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["F.layout", "This is an automatically generated notification."],
      "",
      ["F.layout", "Please do not reply to this email."],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-separate-paragraphs-dashes",
    "invariant: the two notice paragraphs before a confidentiality notice behind dashes",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["F.layout", "This is an automatically generated notification."],
      "",
      ["F.layout", "Please do not reply to this email."],
      "",
      ["H", "---"],
      ["H", generalNotices.disclaimer],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-unmonitored-en",
    "original: an unmonitored-mailbox notice folds with the sign-off and card",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["F.layout", generalNotices.unmonitored],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-unmonitored-single",
    "invariant: a single unmonitored-mailbox sentence folds with the sign-off and card",
    [
      ...generalNotices.auth,
      ...generalNotices.sign,
      ["F.layout", "This mailbox is not monitored."],
    ]
  ),
  {
    from: "mira@lakewood.example",
    id: "generated-notice-general-human-noreply-followed-counterexample",
    lang: "en",
    rows: [
      ["M", "Hi Owen,"],
      "",
      ["T", "The revised drawings are attached."],
      ["T", "Please do not reply to this email, call me instead."],
      "",
      ["T", "Could you call me tomorrow?"],
    ],
    scenario:
      "counterexample: a human sentence asking not to reply, followed by more text, stays message",
    source: "invented reproduction of an automated notice in a trailing footer",
  },
  {
    from: "mira@lakewood.example",
    id: "generated-notice-general-german-body-counterexample",
    lang: "de",
    rows: [
      ["M", "Hallo,"],
      "",
      [
        "T",
        "Bitte antworten Sie nicht an diese Adresse, sondern an support@shop.example.",
      ],
      "",
      ["S", "Viele Grüße"],
      ["S", "Mira Holt"],
    ],
    scenario:
      "counterexample: a German sentence asking not to reply before the sign-off stays message",
    source: "invented reproduction of an automated notice in a trailing footer",
  },
  generalNoticeCase(
    "generated-notice-general-example-quoted-counterexample",
    "counterexample: a notice sentence quoted as an example stays message",
    [
      ...generalNotices.auth,
      ["M", "Regards,"],
      "",
      ["M", "Bramblewick Alerts"],
      ["M", "Alderholm Ltd."],
      "",
      [
        "T",
        "Our system writes: 'This is an automatically generated notification.'",
      ],
    ]
  ),
  generalNoticeCase(
    "generated-notice-general-correction-between-counterexample",
    "counterexample: a typed correction between the sign-off and the notice stays message",
    [
      ...generalNotices.auth,
      ["M", "Regards,"],
      "",
      ["M", "Bramblewick Alerts"],
      ["M", "Alderholm Ltd."],
      "",
      ["T", "Bitte korrigieren Sie den Betreff."],
      "",
      ...generalNoticeRows(),
      "",
      ["H", `*** ${generalNotices.disclaimer}`],
    ],
    { lang: "de" }
  ),
  generalNoticeCase(
    "generated-notice-general-correction-after-counterexample",
    "counterexample: a typed correction after the notice keeps the notice and footer message",
    [
      ...generalNotices.auth,
      ["M", "Regards,"],
      "",
      ["M", "Bramblewick Alerts"],
      ["M", "Alderholm Ltd."],
      "",
      ...generalNoticeRows("M"),
      "",
      ["T", "Bitte korrigieren Sie den Betreff."],
      "",
      ["M", `*** ${generalNotices.disclaimer}`],
    ],
    { lang: "de" }
  ),
  {
    from: "mira@lakewood.example",
    id: "generated-notice-general-quoted-notice-counterexample",
    lang: "en",
    rows: [
      ["M", "Hi Owen,"],
      "",
      ["T", "The old automated reply is quoted below."],
      "",
      ["Q", "On Tuesday, Mira wrote:"],
      ["Q", "> This is an automatically generated notification."],
      ["Q", "> Please do not reply to this email."],
    ],
    scenario:
      "counterexample: notices inside a quote keep their quote classification",
    source: "invented reproduction of an automated notice in a trailing footer",
  },
];

const hafenwerk = "l.vogel@hafenwerk.example";

const hafenwerkCard = [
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
  "D-12345 Northport/Westhafen",
  "",
  "Germany",
  "",
  " [www.hafenwerk.example](<https://www.hafenwerk.example/>)",
  "",
  "Fon: +49 40 5550 1010",
  "",
  ` [${hafenwerk}](<mailto:${hafenwerk}>)`,
];

const hafenwerkRequest: readonly Row[] = [
  ["T", "Bitte prüfen Sie den Export."],
  "",
];

const hafenwerkLegal: readonly Row[] = [
  ["F", "------------------------------------------------------------"],
  ["F", " **Hafenwerk GmbH &amp; Co. KG**"],
  [
    "F",
    " Kommanditgesellschaft Sitz Northport, Amtsgericht Northport, HRA 12345",
  ],
  ["F", " Geschäftsführer: Max Beispiel, Erika Muster"],
  "",
  ["F", "-- "],
  "",
  ["F", " ------------------------------------------------------------"],
  "",
  [
    "F",
    "*Bitte beachten Sie unsere* [*Allgemeinen Verkaufsbedingungen*](<https://www.hafenwerk.example/agb>)",
  ],
  [
    "F",
    " *Please refer to our* [*Terms and Conditions of Sale*](<https://www.hafenwerk.example/terms>)",
  ],
];

const supportHistory = rows`
  Q Von: Support <support@agency.example>
  Q Gesendet: Montag, 2. März 2026 10:00
  Q An: Lena Vogel
  Q Betreff: Export

  Q Der Export ist fertig.
`;

const hafenwerkCases: SectionCase[] = [
  ...([[], ["", ...supportHistory]] satisfies Row[][]).map(
    (after, at) =>
      ({
        from: hafenwerk,
        id: `company-postal-card-legal-terms${at ? "-history" : ""}`,
        lang: "de",
        rows: [
          ...hafenwerkRequest,
          ...coded("F", hafenwerkCard),
          "",
          ...hafenwerkLegal,
          ...after,
        ],
        scenario: `a postal card, a ruled legal block and delimited terms form one signature${at ? " above Outlook history" : ""}`,
      }) satisfies SectionCase
  ),
  {
    from: hafenwerk,
    id: "company-request-after-ruled-card",
    lang: "de",
    rows: [
      ...hafenwerkRequest,
      ...coded("F", hafenwerkCard),
      "",
      ["M", "------------------------------"],
      ["T", "Bitte rufen Sie mich morgen an."],
    ],
    scenario: "a request after a ruled card stays authored",
  },
  ...[
    "PS: Ich schicke die vertrauliche Datei separat an den Empfänger.",
    "Können Sie die vertrauliche Preisliste an den Empfänger senden?",
    "Bitte leiten Sie die Unterlagen an die Geschäftsführung weiter?",
    "Please send the confidential report to the recipient today.",
    "Bitte den vertraulichen Bericht an den Empfänger senden.",
    "Veuillez transmettre le dossier confidentiel au destinataire.",
  ].map(
    (note, at) =>
      ({
        from: hafenwerk,
        id: `company-notice-mention-below-card-${at + 1}`,
        lang: "de",
        rows: [
          ...hafenwerkRequest,
          ...coded("F", hafenwerkCard),
          "",
          ["T", note],
        ],
        scenario: `authored text after a card that mentions a notice stays visible: ${note}`,
      }) satisfies SectionCase
  ),
  {
    from: hafenwerk,
    id: "company-postal-line-keeps-card-open",
    lang: "de",
    rows: [...hafenwerkRequest, ...coded("F", hafenwerkCard), ""],
    scenario: "a postal line keeps the sender card open until its contacts",
  },
  {
    from: hafenwerk,
    id: "company-lone-rule-then-typed",
    lang: "de",
    rows: [
      ...hafenwerkRequest,
      ...coded("F", hafenwerkCard),
      "",
      ["M", "------------------------------"],
      "",
      ["T", "Rufen Sie mich morgen an?"],
      "",
      ["Q", "On Monday, Tom wrote:"],
      ["Q", "> Der Export ist fertig."],
    ],
    scenario: "authored text after a lone rule keeps the rule in the message",
  },
  {
    from: hafenwerk,
    id: "company-lone-rule-before-history",
    lang: "de",
    rows: [
      ...hafenwerkRequest,
      ...coded("F", hafenwerkCard),
      "",
      ["F", "------------------------------"],
      "",
      ["Q", "On Monday, Tom wrote:"],
      ["Q", "> Der Export ist fertig."],
    ],
    scenario: "a lone rule before the history joins the card",
  },
  {
    from: hafenwerk,
    id: "company-forward-heading-below-card",
    lang: "de",
    rows: [
      ...hafenwerkRequest,
      ...coded("M", hafenwerkCard),
      "",
      ["M", "---------- Forwarded message ---------"],
      ...coded("M", hafenwerkCard),
      "",
    ],
    scenario:
      "a forwarded heading below a card ends the search for a signature",
  },
  {
    id: "company-closing-card-without-sender",
    lang: "de",
    rows: rows`
      T Bitte prüfen Sie den Export.

      F Viele Grüße
      F Mira Linden
      F Field Engineer
      F mira@prism.example
      F Phone: +1 (202) 555-0147

      T Rufen Sie mich bitte morgen an.
    `,
    scenario: "a closing card without the sender folds before authored text",
  },
];

const longLegalFooter: SectionCase[] = [
  {
    from: "o.hansen@nordlicht.example",
    id: "company-long-legal-footer-after-branch-card",
    lang: "de",
    rows: rows`
      T Vielen Dank für die Info.

      H Viele Grüße

      H Ole Hansen

      H Nordlicht Daten GmbH

      H Ole Hansen // Backoffice

      H Standort Küste

      H Deichweg 2 // 12347 Northport

      H +49 4841 000 0000 // o.hansen@nordlicht.example // https://nordlicht.example
      F *Zentrale*

      F Werftstraße 27 // 12345 Northport

      F Vertretungsberechtigte Geschäftsführer:

      F Anna Beispiel // Bert Muster

      F Amtsgericht Northport // HRB 54321 // USt-ID DE 123 456 789

      F  [![social](cid:fb)](<https://social.example/nordlicht>) [![social](cid:in)](<https://network.example/nordlicht>)

      F ![nordlicht_signatur.png](cid:sig)

      F Bitte beachten Sie unsere Hinweise im [Datenschutzhinweis](<https://nordlicht.example/datenschutz>) zum Umgang mit Ihren Daten.

      F #teamDu ist unsere Einladung an Kollegen und Partner, sich zu duzen. Mehr dazu unter [Team Du](<https://teamdu.example/>)

      Q Am 3. März 2026 um 09:12 schrieb Support <support@agency.example>:

      Q > Die Rechnung ist da.
    `,
    scenario: "a long legal footer after a branch card joins the signature",
  },
];

const labelledCard: SectionCase[] = [
  {
    from: "jonas@bergsoft.example",
    id: "company-labelled-card-keeps-company-line",
    lang: "de",
    rows: rows`
      T Thanks, that works.

      H Best,

      H Jonas Berg

      H COO

      H Mobil: +49 170 0000 0000

      H E-Mail: jonas@bergsoft.example

      H Website: www.bergsoft.example

      F LinkedIn: Profil öffnen

      F Bergsoft GmbH | Ringstraße 5 | 12345 Northport

      F ______________________________

      F Diese E-Mail kann vertrauliche und/oder rechtlich geschützte Informationen enthalten. Wenn Sie nicht der richtige Adressat sind, informieren Sie bitte sofort den Absender und vernichten Sie diese E-Mail.

      F This e-mail may contain confidential and/or privileged information. If you are not the intended recipient, please notify the sender immediately and destroy this e-mail.
    `,
    scenario:
      "a labelled card keeps its company line and confidentiality notice",
  },
];

const letterIn = (format: "html" | "markdown", item: SectionCase) => {
  const lines = item.rows.flatMap((row) => (row === "" ? [] : [row[1]]));

  const value =
    format === "html"
      ? lines.map((line) => `<p>${line}</p>`).join("")
      : lines.join("\n\n");

  return {
    ...item,
    formats: ["text", format],
    input: { [format]: value },
  } satisfies SectionCase;
};

const letters: SectionCase[] = [
  {
    id: "letter-fr-delivery-signed",
    lang: "fr",
    rows: rows`
      T Bonjour Léa,

      T Les panneaux sont bien arrivés ce matin. Il manque deux attaches dans le petit colis. Pourriez-vous les joindre à la prochaine livraison ?

      H Bien cordialement,
      H Camille Vernier
      H Coordination des ateliers
      H camille@argile.example
      H +33 1 00 00 00 00
    `,
    scenario:
      "acknowledgement of a delivery, signed by the workshop coordinator",
  },
  letterIn("html", {
    from: "malo@verriere.example",
    id: "letter-fr-certificate-sender-footer",
    lang: "fr",
    rows: rows`
      T Bonjour Madame,

      T Vous trouverez en pièce jointe l’attestation demandée pour l’exposition. Elle couvre également la journée de montage.

      F Malo Darnel
      F Régie des collections
      F malo@verriere.example
      F +33 1 00 00 00 01
    `,
    scenario: "a sender's automatic footer on an insurance certificate",
  }),
  letterIn("html", {
    from: "archives@verriere.example",
    id: "letter-fr-catalogue-restorer",
    lang: "fr",
    rows: rows`
      T Bonjour Romain,

      T J’ai retrouvé la fiche qui accompagnait la toile avant son départ. Je te recopie ce qui figure au dos.

      T Élise Brume
      T Atelier des Pigments
      T accueil@pigments.example
      T +33 1 00 00 00 02
      T https://pigments.example
      T Mentions légales
    `,
    scenario: "the restorer named in a handwritten catalogue",
  }),
  {
    id: "letter-fr-delivery-windows",
    lang: "fr",
    rows: rows`
      T Bonjour Anne,

      T Le transporteur propose lundi entre neuf et onze heures ou jeudi après le déjeuner. Il faut choisir un seul créneau pour les deux caisses. Voici la page qu’il m’a transmise.

      T https://navette.example/reservation

      T Si aucun horaire ne convient, je peux garder les caisses jusqu’à vendredi.
    `,
    scenario: "two competing delivery windows and the carrier's booking page",
  },
  {
    id: "letter-fr-broker-notice",
    lang: "fr",
    rows: rows`
      T Bonjour,

      T Le formulaire du courtier affiche encore l’ancien bureau. J’ai relevé les informations telles qu’elles apparaissent à l’écran.

      T [cid:abri]
      T Solène Rivière
      T Service des prêts
      T prets@abri.example
      T +33 1 00 00 00 03
      T https://abri.example/pret
      T Avis de confidentialité

      T Merci de remplacer uniquement le numéro de téléphone et de me renvoyer une épreuve avant publication.
    `,
    scenario: "instructions following a broker's notice",
  },
  letterIn("markdown", {
    id: "letter-ar-collection-time-signed",
    lang: "ar",
    rows: rows`
      T الأستاذة هدى المحترمة،

      T السلام عليكم. وصلتنا الصناديق الثلاثة صباح اليوم. يمكن للسائق استلام العبوات الفارغة من البوابة الشرقية بعد الساعة الثانية. هل يناسبكم هذا الموعد؟

      H مع أطيب التحيات،
      H ريم نوار
      H مسؤولة المختبر
      H reem@nada.example
      H +966 11 000 0000
    `,
    scenario: "a lab manager confirms the collection time",
  }),
  {
    from: "nabil@waraq.example",
    id: "letter-ar-printing-order-sender",
    lang: "ar",
    rows: rows`
      T مرحباً يا سارة،

      T راجعت النسخة الجديدة من الكتيب. أصبح ترتيب الصفحات صحيحاً، ويمكنكم الآن طباعة عشرين نسخة للورشة.

      F نبيل غيث
      F قسم المطبوعات
      F nabil@waraq.example
      F +966 11 000 0001
    `,
    scenario: "the sender signs a revision to the printing order",
  },
  {
    from: "stores@waraq.example",
    id: "letter-ar-returned-box-label",
    lang: "ar",
    rows: rows`
      T السلام عليكم يا مريم،

      T وجدت على الصندوق المرتجع ملصقاً يحمل اسم الورشة التي أصلحت المضخة العام الماضي. أنقل لك ما عليه حتى تتمكني من متابعة الضمان.

      T ليلى بدر
      T ورشة الندى
      T repairs@nada.example
      T +966 11 000 0002
      T https://nada.example
      T إشعار الخصوصية
    `,
    scenario: "a supplier's card from the label on a returned box",
  },
  letterIn("markdown", {
    id: "letter-ar-room-links",
    lang: "ar",
    rows: rows`
      T فريق التدريب المحترم،

      T أقترح حجز القاعة الصغيرة صباح الثلاثاء للتجربة الأولى. أما العرض العام فيحتاج إلى القاعة الكبيرة عصر الخميس. أرسلت الإدارة رابطين منفصلين للحجز.

      T https://majlis.example/small
      T https://majlis.example/large

      T أخبروني أي يوم تفضلون كي أرتب وصول المعدات.
    `,
    scenario: "a proposal with a reservation link for each room",
  }),
  {
    id: "letter-ar-registration-screen-card",
    lang: "ar",
    rows: rows`
      T مرحباً خالد،

      T عند فتح صفحة التسجيل ظهرت بيانات فرع آخر بدلاً من بيانات فرعنا. نسختها من الشاشة.

      T مكتب الحجوزات
      T booking@madar.example
      T +966 11 000 0003
      T https://madar.example
      T إشعار السرية

      T يرجى إبقاء الحساب مفتوحاً إلى أن ننتهي من مراجعة سجل التعديلات.
    `,
    scenario: "instructions after an account card from a registration screen",
  },
  {
    id: "letter-ja-equipment-loan-signed",
    lang: "ja",
    rows: rows`
      T 森先生

      T お世話になっております。計測室の水野です。来月の機材貸出について、木曜の午前に十五分ほどご相談できますでしょうか。午後でしたら三時以降に伺えます。

      H よろしくお願いいたします。
      H 水野 澪
      H 計測室
      H mizuno@aoba.example
      H +81 3 0000 0000
    `,
    scenario: "arranging a meeting about an equipment loan",
  },
  letterIn("markdown", {
    from: "sorano@hibari.example",
    id: "letter-ja-drawing-sender-footer",
    lang: "ja",
    rows: rows`
      T 設営ご担当者様

      T 昨日お送りした図面では、受付の位置が旧館側になっていました。修正版を添付しますので、当日はこちらをお使いください。

      F 空野 律
      F 展示企画室
      F sorano@hibari.example
      F +81 3 0000 0001
    `,
    scenario: "an automatic footer on the sender's correction to a drawing",
  }),
  letterIn("markdown", {
    id: "letter-ja-inspection-contractor",
    lang: "ja",
    rows: rows`
      T 川原さん

      T 倉庫で前回の点検票が見つかりました。予備の鍵を預けた会社は、裏面の押印欄によるとこちらです。

      T 朝倉 凪
      T 設備管理室
      T asakura@akari.example
      T +81 3 0000 0002
      T https://akari.example
      T プライバシーポリシー
    `,
    scenario: "the contractor on an old inspection certificate",
  }),
  {
    id: "letter-ja-booking-link",
    lang: "ja",
    rows: rows`
      T 調達課の皆様

      T 先方から、会場費に照明も含める案が届きました。下見には予約が必要です。仮予約の期限は水曜日までとのことです。

      T https://yoyaku.example/preview

      T 費用について合意できるまでは、本予約に進まないようお願いします。
    `,
    scenario: "a bid with a booking link pending agreement on price",
  },
  {
    id: "letter-ja-brochure-contact-block",
    lang: "ja",
    rows: rows`
      T 編集部の皆様

      T 案内冊子の最終ページに載せる窓口をお送りします。

      T 森下 泉
      T 総合案内室
      T annai@kohaku.example
      T +81 3 0000 0003
      T https://kohaku.example
      T プライバシーポリシー

      T 電話番号は一行で収めてください。校正紙は明日の午前中にいただけると助かります。
    `,
    scenario:
      "instructions after the contact block to be printed in a brochure",
  },
];

const orchid = "updates@news.orchid.example";

const orchidProfile = (network: string, account = "orchid", label = network) =>
  `<td><a href="https://${network}.example/${account}" title="${label}"><img alt="${label}" src="https://assets.orchid.example/${network}.png"></a></td>`;

const orchidFooter = `<p>Thanks,<br>The Orchid Team</p>
<table role="presentation">
<tr><td>Copyright ©&nbsp;2031&nbsp;Orchid, Ltd.<br>42 Rose Lane, Fern Hollow, NY 00000</td></tr>
<tr><td><a href="https://www.orchid.example/">www.orchid.example</a> &nbsp;|&nbsp; <a href="https://help.orchid.example/">Help</a></td></tr>
<tr>${orchidProfile("twitter", "orchid", "X")}${orchidProfile("github")}${orchidProfile("linkedin", "company/orchid-ltd-")}</tr>
</table>`;

const orchidIntro =
  '<p>Review the <a href="https://help.orchid.example/report">report</a> before Friday.</p>';

const orchidIcon = (network: string, label: string, target: string) =>
  `[![${label}](https://assets.orchid.example/${network}.png)](https://${target} "${label}")`;

const orchidText = [
  "Review the [report](https://help.orchid.example/report) before Friday.",
  "",
  "Thanks,",
  "The Orchid Team",
  "",
  "Copyright © 2031 Orchid, Ltd.",
  "42 Rose Lane, Fern Hollow, NY 00000",
  "",
  "[www.orchid.example](https://www.orchid.example/) | [Help](https://help.orchid.example/)",
  "",
  orchidIcon("twitter", "X", "twitter.example/orchid"),
  "",
  orchidIcon("github", "github", "github.example/orchid"),
  "",
  orchidIcon("linkedin", "linkedin", "linkedin.example/company/orchid-ltd-"),
].join("\n");

const orchidCase = (
  id: string,
  scenario: string,
  codes: string,
  extra: Partial<SectionCase> = {},
  text = orchidText
) =>
  ({
    formats: ["stored"],
    from: orchid,
    id: `team-footer-${id}`,
    input: { stored: orchidIntro + orchidFooter },
    lang: "en",
    rows: codedLines(text, codes),
    scenario,
    ...extra,
  }) satisfies SectionCase;

const copiedFooters = (
  [
    [
      "other-team",
      "another team's name",
      ["The Orchid Team", "The Ivy Team"],
      "T F F F F F F F F",
    ],
    [
      "other-company",
      "another company in the copyright",
      ["Orchid, Ltd.", "Ivy, Ltd."],
      "T F F F F F F F F",
    ],
    [
      "delivery-request",
      "a delivery request in the address",
      ["42 Rose Lane", "Please deliver to 42 Rose Lane"],
      "T T T T T F F F F",
    ],
    [
      "other-help-site",
      "a help link to another site",
      ["help.orchid.example", "other.example"],
      "T F F F F F F F F",
      ["(https://help.orchid.example/)", "(https://other.example/)"],
    ],
    [
      "approve-now-link",
      "an approval request as the help link",
      ["Help", "Approve now"],
      "T F F F F F F F F",
    ],
    [
      "approve-link",
      "an approval as the help link",
      ["Help", "Approve"],
      "T F F F F F F F F",
    ],
    [
      "other-icon-host",
      "an icon linked to another host",
      ["github.example", "other.github.example"],
      "T F F F F F F F F",
    ],
    [
      "proofread-request",
      "a request to proofread the footer above it",
      ["<p>Thanks,", "<p>Please proofread this signature:</p><p>Thanks,"],
      "T T T T T T T T T T",
      ["Thanks,", "Please proofread this signature:\n\nThanks,"],
    ],
    [
      "other-account",
      "an icon linked to another account",
      ["github.example/orchid", "github.example/other"],
      "T F F F F F F F F",
    ],
    [
      "other-company-page",
      "a company page of another company",
      ["orchid-ltd-", "orchid-inc-"],
      "T F F F F F F F F",
    ],
    [
      "artwork-link",
      "an icon linked to a gallery",
      ["twitter.example", "gallery.example"],
      "T F F F F F F F F",
    ],
    [
      "report-link",
      "an icon linked to a report",
      ["github.example/orchid", "github.example/orchid/report"],
      "T F F F F F F F F",
    ],
    [
      "approve-help-page",
      "a help link to an approval page",
      ["help.orchid.example/", "help.orchid.example/approve"],
      "T F F F F F F F F",
      [
        "(https://help.orchid.example/)",
        "(https://help.orchid.example/approve)",
      ],
    ],
    [
      "billing-contact",
      "a billing contact instead of a closing",
      ["Thanks,", "Billing contact:"],
      "T T T T T T T T T",
    ],
    [
      "repeated-icon",
      "the same icon twice",
      [orchidProfile("github"), orchidProfile("twitter", "orchid", "X")],
      "T F F F F F F F F",
      [
        orchidIcon("github", "github", "github.example/orchid"),
        orchidIcon("twitter", "X", "twitter.example/orchid"),
      ],
    ],
    [
      "other-website-label",
      "another website as the link text",
      ["www.orchid.example</a>", "www.ivy.example</a>"],
      "T F F F F F F F F",
      ["[www.orchid.example]", "[www.ivy.example]"],
    ],
    [
      "other-image-host",
      "an icon image from another host",
      ["assets.orchid.example", "cdn.other.example"],
      "T F F F F F F F F",
    ],
    [
      "address-check",
      "a request to check the address",
      ["Copyright ©&nbsp;2031&nbsp;Orchid, Ltd.", "Please check this address."],
      "T T T T F F F F F",
      ["Copyright © 2031 Orchid, Ltd.", "Please check this address."],
    ],
    [
      "forwarded-heading",
      "a forwarded heading above it",
      ["<p>Thanks,", "<p>Forwarded message</p><p>Thanks,"],
      "T T T T T T T T T T",
      ["Thanks,", "Forwarded message\n\nThanks,"],
    ],
    [
      "confirmation-request",
      "a request below it",
      ["</table>", "</table><p>Use the second link to confirm.</p>"],
      "T T F F F F F F F T",
      ['"linkedin")', '"linkedin")\n\nUse the second link to confirm.'],
    ],
  ] as const
).map(([id, scenario, [original, copy], codes, text = [original, copy]]) =>
  orchidCase(
    id,
    `a team footer stays visible with ${scenario}`,
    codes,
    { input: { stored: orchidIntro + orchidFooter.replace(original, copy) } },
    orchidText.replace(...text)
  )
);

const teamFooters: SectionCase[] = [
  orchidCase(
    "icons",
    "a team footer includes the linked icons on first contact",
    "T T H H H H H H H"
  ),
  orchidCase(
    "icons-thread",
    "a team footer includes the linked icons in a thread",
    "T T H H H H H H H",
    {
      author: "Orchid",
      thread: [
        {
          author: "Orchid",
          from: orchid,
          html: orchidIntro.replace("Friday", "Tuesday") + orchidFooter,
        },
      ],
    }
  ),
  orchidCase(
    "protected-lines",
    "protected lines keep a team footer's closing and copyright visible",
    "T T T T F F F F F",
    {
      protectedLines: [[3, 6]],
    }
  ),
  ...[undefined, "info@other.example", "a@gmail.com"].map((from, at) =>
    orchidCase(
      `other-sender-${at + 1}`,
      `a team footer from another sender stays visible: ${from ?? "no sender"}`,
      "T F F F F F F F F",
      { from }
    )
  ),
  ...copiedFooters,
  {
    from: "Team <HELLO@ORCHID.EXAMPLE>",
    id: "team-footer-without-address-before-history",
    lang: "en",
    rows: codedLines(
      [
        "Review the [report](https://help.orchid.example/report) before Friday.",
        "",
        `Danke,${br}`,
        "Orchid-Team",
        "",
        "Copyright © 2031 Orchid, Ltd.",
        "",
        "[www.orchid.example](https://www.orchid.example/)  |  [Help](https://help.orchid.example/)",
        "",
        orchidIcon("twitter", "X", "twitter.example/orchid"),
        "",
        orchidIcon("github", "github", "github.example/orchid"),
        "",
        "On Monday, Iris wrote:",
        "> Is the report ready?",
      ].join("\n"),
      "T T H H H H H Q Q"
    ),
    scenario: "a team can sign before quoted history without a postal address",
  },
];

const solaraSite = "[www.solara.example](https://www.solara.example/)";

const solaraRule = "-".repeat(98);

const solaraPrivacy =
  "Diese Nachricht ist vertraulich und ausschließlich für die bezeichneten Empfänger bestimmt. Wie wir personenbezogene Daten verarbeiten, steht unter [Datenschutz](https://solara.example/privacy), [Impressum](https://solara.example/legal) und [Kontakt](https://solara.example/contact).";

const solaraNotice =
  "The content of this message is confidential and intended only for the named recipient. Please refer to our [privacy policy](https://solara.example/privacy), [legal notice](https://solara.example/legal) or [contact page](https://solara.example/contact).";

const solaraRegister = [
  solaraRule,
  "**Solara Werk GmbH**",
  "Mondweg 23",
  "12345 Nordstadt",
  "Geschäftsführung: Lea Mond",
  "Amtsgericht Nordstadt HRB 123456",
  "USt-IdNr.: DE 123456789",
  solaraRule,
  solaraPrivacy,
  "",
  solaraNotice,
];

const solaraIcons = (id: number, nested: boolean, path = "") =>
  Array.from({ length: 5 }, (_, at) => {
    const uuid = `00000000-0000-4000-8000-${String(100 * id + at).padStart(12, "0")}`;
    const image = `![Symbol ${at}](/files/downloads/${uuid} "size=${at ? "24x24" : "160x45"}")`;

    const url = at
      ? `https://channel${at}.example/company/solara-werk${path}`
      : "https://solara.example/";

    return nested ? `[${image}](${url})` : `${image} [${url}](${url})`;
  }).join(" ");

const downloadedImage =
  /!\[[^\]]*\]\(\/files\/downloads\/[a-f\d-]+(?<hash>\d) "size=\d+x\d+"\)/gu;

const solaraLine = (line: string) =>
  line.replaceAll(downloadedImage, "\u0000image:$<hash>\u0000");

const solaraFooter = (id: number, nested: boolean) => [
  solaraSite,
  solaraIcons(
    id,
    nested,
    nested ? "" : "/company/communication/social-media/profiles"
  ),
  ...solaraRegister,
];

const marshStaff = [
  "-- ",
  "Ari Teich",
  "ari@marsh.example",
  "Tel: +49 30 555 0123",
];

interface SolaraMail {
  at: number;
  text: readonly Row[];
  footer: readonly string[];
  marked?: boolean;
  outgoing?: boolean;
}

const solaraRanges = ({ at, footer, marked, text }: SolaraMail) => {
  const end = text.length + footer.length;
  const ranges: StructureRange[] = [];

  if (marked) {
    ranges.push({
      end,
      kind: "signature",
      source: "signature-container",
      start: text.length,
    });
  }

  if (at >= 3) {
    ranges.push({
      end: end + 3,
      kind: "history",
      source: "gmail-quote",
      start: end + 1,
    });
  }

  return ranges;
};

const solaraFooterRows = (
  footer: readonly string[],
  codes: readonly Code[]
) => {
  const footerRows: Row[] = [];
  let line = 0;

  for (const text of footer) {
    if (text === "") {
      footerRows.push("");
    } else {
      footerRows.push([codes[line] ?? codes.at(-1) ?? "*", text]);
      line += 1;
    }
  }

  return footerRows;
};

const solaraRows = (mail: SolaraMail, codes: readonly Code[]) => [
  ...mail.text,
  ...solaraFooterRows(mail.footer, codes),
  ...(mail.at >= 3
    ? ([
        "",
        ["Q", "On Monday, Tara wrote:"],
        ["Q", `> Is order ${mail.at} ready?`],
      ] satisfies Row[])
    : []),
];

const solaraSender = ({ outgoing }: SolaraMail) =>
  outgoing
    ? { author: "Ari Teich", from: "ari@marsh.example" }
    : { author: "Mira Stern", from: "mira@solara.example" };

const solaraEarlier = (mail: SolaraMail) =>
  ({
    ...solaraSender(mail),
    body: textOf(solaraRows(mail, ["*"])),
    id: String(mail.at),
    normalizeLine: solaraLine,
    structure: solaraRanges(mail),
  }) satisfies EarlierMail;

const solaraCase = (
  series: readonly SolaraMail[],
  at: number,
  codes: readonly Code[],
  rest: Pick<SectionCase, "id" | "lang" | "scenario">
) => {
  const mail = series[at];

  if (!mail) {
    throw new Error(`The series has no mail ${at}`);
  }

  const structure = solaraRanges(mail);

  return {
    ...solaraSender(mail),
    ...rest,
    current: { normalizeLine: solaraLine, structure },
    later: series.slice(at + 1).map(solaraEarlier),
    rows: solaraRows(mail, codes),
    structure,
    thread: series.slice(0, at).map(solaraEarlier),
  } satisfies SectionCase;
};

interface ShipmentCodes {
  alone: readonly Code[];
  series: readonly (readonly Code[])[];
}

const shipmentSeries = (marker: string) =>
  Array.from({ length: 7 }, (_, at) => {
    if (at === 1 || at === 3) {
      return {
        at,
        footer: marshStaff,
        marked: true,
        outgoing: true,
        text:
          at === 3
            ? rows`
          T Hallo Mira!
          T Passt jetzt.
        `
            : [["T", "We are checking."], ""],
      } satisfies SolaraMail;
    }

    const footer = solaraFooter(at, at % 2 === 0);

    return {
      at,
      footer: marker === "delimiter" ? ["-- ", ...footer] : footer,
      marked: marker === "container",
      text: [["T", `Shipment ${at} arrived.`], ""],
    } satisfies SolaraMail;
  });

const markedShipments = {
  alone: ["H"],
  series: Array.from({ length: 7 }, () => ["H"]),
} satisfies ShipmentCodes;

const shipmentCodes = {
  container: markedShipments,
  delimiter: markedShipments,
  unmarked: {
    alone: ["F.layout"],
    series: [
      ["F.recurring"],
      ["H"],
      ["F", "H"],
      ["H"],
      ["F", "H"],
      ["F", "F", "H"],
      ["F", "H"],
    ],
  },
} satisfies Record<string, ShipmentCodes>;

const illustratedSeries: SectionCase[] = (
  ["unmarked", "container", "delimiter"] as const
).flatMap((marker) => {
  const series = shipmentSeries(marker);
  const codes = shipmentCodes[marker];

  return [
    solaraCase(series.slice(0, 1), 0, codes.alone, {
      id: `illustrated-footer-${marker}-alone`,
      lang: "en",
      scenario: `an illustrated company footer, ${marker}, on first contact`,
    }),
    ...series.map((_, at) =>
      solaraCase(series, at, codes.series[at] ?? ["*"], {
        id: `illustrated-footer-${marker}-${at + 1}`,
        lang: "en",
        scenario: `an illustrated company footer, ${marker}, in a conversation of seven mails: mail ${at + 1}`,
      })
    ),
  ];
});

const repeatedContents = [
  ["gallery", "gallery", [solaraSite, solaraIcons(0, true)]],
  [
    "link-list",
    "link list",
    [
      solaraSite,
      "[shop](https://solara.example/shop)",
      "[faq](https://solara.example/faq)",
    ],
  ],
  [
    "review",
    "review",
    ["Können Sie diesen Text bitte prüfen?", "", ...solaraFooter(0, true)],
  ],
  ["legal-copy", "legal copy", [solaraPrivacy, solaraNotice]],
  [
    "third-party-card",
    "third party card",
    solaraFooter(0, true).map((line) =>
      line.replaceAll("solara.example", "supplier.example")
    ),
  ],
] as const;

const repeatedFooters: SectionCase[] = repeatedContents.flatMap(
  ([id, name, footer]) => {
    const series = [0, 1, 2].map(
      (at) =>
        ({
          at,
          footer,
          text: [["T", `Revision ${at} is attached.`], ""],
        }) satisfies SolaraMail
    );

    return series.map((_, at) =>
      solaraCase(series, at, ["T"], {
        id: `illustrated-repeated-${id}-${at + 1}`,
        lang: "en",
        scenario: `a repeated ${name} stays in the message: mail ${at + 1}`,
      })
    );
  }
);

const policyEndings = [
  "PS: Please call after lunch.",
  "Please refer to our privacy policy and approve the changes.",
];

const inlineAnswers: SectionCase[] = policyEndings.flatMap((ending, kind) => {
  const series = [0, 1].map(
    (at) =>
      ({
        at,
        footer: [...solaraFooter(at, true), "", ending],
        text: [
          ...rows`
      Q On Monday, Tara wrote:
      Q > Which size?
      T Small ${at}.
      Q > Which shape?
      T Round.
    `,
          "",
        ],
      }) satisfies SolaraMail
  );

  return series.map((_, at) =>
    solaraCase(series, at, ["T"], {
      id: `illustrated-inline-answers-${kind + 1}-${at + 1}`,
      lang: "en",
      scenario: `inline answers and a ${kind ? "request" : "postscript"} after a policy link stay authored: mail ${at + 1}`,
    })
  );
});

const nimbus = "iva.west@nimbus-valley.example";

const nimbusLink = (path: string, label: string) =>
  `<a href="https://studio.example/${path}" title="Open page"><i>${label}</i></a>`;

const nimbusRule = "-".repeat(72);

const nimbusOpening = `<p>New Workshop Dates at : ${nimbusLink("events", "Calendar")}</p>`;

const nimbusIcons = `<p>${Array.from({ length: 4 }, (_, at) => `<a href="https://social${at}.example/channels/studio"><img width="24" height="24" src="cid:icon${at}"></a>`).join("&nbsp; ")}</p>`;

const nimbusDirectors = "Dr. Ada Winter · Prof. Leo Stein, Ph.D.";

const nimbusRegister = `<p>${nimbusRule}<br><b>Nimbus Valley Print GmbH &amp; Co. KG</b><br>Amtsgericht Westhafen HRB 567890<br>Geschäftsführung: Eva See · Paul West<br>${nimbusDirectors}<br>${nimbusRule}</p>`;

const nimbusNotice = (lang: string) =>
  `<i>This email and its attachments are confidential and intended solely for the addressee. See our ${nimbusLink(`${lang}/policy`, "privacy policy")}, ${nimbusLink(`${lang}/terms`, "terms")} and ${nimbusLink(`${lang}/contact`, "contacts")}.</i>`;

const nimbusNotices = `<p>${nimbusNotice("en")}<br><b>${nimbusNotice("en-gb")}</b></p>`;

const nimbusFooter =
  nimbusOpening + nimbusIcons + nimbusRegister + nimbusNotices;

const nimbusHistory =
  '<div class="gmail_quote">On Monday, Lee wrote:<blockquote>Where is the proof?</blockquote></div>';

interface NimbusBlock {
  html: string;
  text: readonly string[];
}

const nimbusRegisterText = [
  `\\${nimbusRule}`,
  "**Nimbus Valley Print GmbH & Co. KG**",
  "Amtsgericht Westhafen HRB 567890",
  "Geschäftsführung: Eva See · Paul West",
  nimbusDirectors,
  `\\${nimbusRule}`,
];

const nimbusNoticesText = [
  "*This email and its attachments are confidential",
  "***This email and its attachments are confidential",
];

const nimbusFooterBlock = {
  html: nimbusFooter,
  text: [
    "New Workshop Dates at : [*Calendar*]",
    "[![](/files/",
    ...nimbusRegisterText,
    ...nimbusNoticesText,
  ],
} satisfies NimbusBlock;

const nimbusChange = (
  block: NimbusBlock,
  original: string,
  copy: string,
  text = [original, copy] as const
) =>
  ({
    html: block.html.replaceAll(original, copy),
    text: block.text.flatMap((line) => line.replaceAll(...text).split("\n")),
  }) satisfies NimbusBlock;

const nimbusBefore = (line: string, block: NimbusBlock = nimbusFooterBlock) =>
  ({
    html: `<p>${line}</p>${block.html}`,
    text: [line, ...block.text],
  }) satisfies NimbusBlock;

const nimbusRows = (text: readonly string[], codes: readonly Code[]) =>
  text.map(
    (line, at) => [codes[at] ?? codes.at(-1) ?? "*", line] satisfies Row
  );

const nimbusImage = /!\[\]\(\/files\/\d+\/(?<icon>icon\d+)#size=24x24\)/gu;

const nimbusMail = {
  author: "Iva West",
  from: nimbus,
  normalizeLine: (line: string) =>
    line.replaceAll(nimbusImage, "\u0000image:$<icon>\u0000"),
} satisfies EarlierMail;

const nimbusStored = {
  contentImage: (cid: string, id: string) => `/files/${id}/${cid}#size=24x24`,
  formats: ["stored"],
  storedStructure: true,
} satisfies Partial<SectionCase>;

const proofHtml = (block: NimbusBlock, at: number) =>
  `<p>Proof ${at} is ready.</p>${block.html}${at ? nimbusHistory : ""}`;

const nimbusPair = (
  id: string,
  scenario: string,
  codes: readonly [readonly Code[], readonly Code[]],
  content: NimbusBlock,
  other = content
) =>
  [other, content].map(
    (block, at) =>
      ({
        ...nimbusStored,
        author: nimbusMail.author,
        current: { normalizeLine: nimbusMail.normalizeLine },
        from: nimbus,
        id: `register-html-${id}-${at + 1}`,
        input: { stored: proofHtml(block, at) },
        lang: "en",
        rows: [
          ["T", `Proof ${at} is ready.`],
          ...nimbusRows(block.text, codes[at] ?? ["*"]),
          ...(at
            ? rows`
        Q On Monday, Lee wrote:
        Q Where is the proof?
      `
            : []),
        ],
        scenario: `${scenario}: mail ${at + 1}`,
        ...(at
          ? { thread: [{ ...nimbusMail, html: proofHtml(other, 0) }] }
          : {
              later: [{ ...nimbusMail, html: proofHtml(content, 1) }],
              thread: [],
            }),
      }) satisfies SectionCase
  );

const nimbusClosing = (name: string) =>
  ({
    html: `<p>Kind regards</p><p>${name}</p><p>-- <br>Studio Press<br>Iva West<br>Tel: +49 30 555 0111</p>`,
    text: [
      "Kind regards",
      name,
      "\\--",
      "Studio Press",
      "Iva West",
      "Tel: +49 30 555 0111",
    ],
  }) satisfies NimbusBlock;

const hidden = [["H"], ["H"]] as const;

const shown = [["T"], ["T"]] as const;

const kept = [["F"], ["F"]] as const;

const nimbusPairs: SectionCase[] = [
  ...nimbusPair(
    "repeated-footer",
    "linked headings, small icons, a wrapped list of directors and both notices form one repeated company footer",
    hidden,
    nimbusFooterBlock
  ),
  ...nimbusPair(
    "request-above",
    "a request above the template stays visible to the reader",
    [["H"], ["T", "H"]],
    nimbusBefore("Please respond by Friday"),
    nimbusFooterBlock
  ),
  ...nimbusPair(
    "inline-reply",
    "a quoted template and an inline reply do not confirm a sender template",
    [["Q", "T", "Q"], ["T"]],
    nimbusFooterBlock,
    {
      html: `<blockquote type="cite">First question?</blockquote><p>Blue.</p><blockquote type="cite">${nimbusFooter}</blockquote>`,
      text: ["First question?", "Blue.", ...nimbusFooterBlock.text],
    }
  ),
  ...nimbusPair(
    "own-site-notice",
    "unidentified notices on the sender's own site may fold but stay in authored text",
    [["F.recurring"], ["F.recurring"]],
    nimbusChange(
      nimbusChange(
        nimbusChange(
          nimbusFooterBlock,
          "studio.example",
          "nimbus-valley.example"
        ),
        "Nimbus Valley",
        "West Village"
      ),
      "This email and its attachments are confidential and intended solely for the addressee.",
      "We assemble our materials in small batches in a bright and airy workshop at the northern end of the waterfront.",
      [
        "This email and its attachments are confidential",
        "We assemble our materials in small batches",
      ]
    )
  ),
  ...(
    [
      ["review", "review", nimbusBefore("Please review this signature:")],
      [
        "unpunctuated-review",
        "unpunctuated review",
        nimbusBefore("Please review this signature"),
      ],
      [
        "register-answer",
        "short answer in a register",
        nimbusChange(nimbusFooterBlock, nimbusDirectors, "Approved"),
      ],
      [
        "gallery",
        "gallery",
        {
          html: nimbusOpening + nimbusIcons,
          text: nimbusFooterBlock.text.slice(0, 2),
        },
      ],
      [
        "register-request",
        "request",
        nimbusChange(
          nimbusFooterBlock,
          nimbusDirectors,
          "Please send me the artwork by Friday."
        ),
      ],
      [
        "foreign",
        "foreign",
        nimbusChange(nimbusFooterBlock, "Nimbus Valley", "Other Studio"),
      ],
      [
        "legal-copy",
        "legal copy",
        { html: nimbusNotices, text: nimbusNoticesText },
      ],
      [
        "link-list",
        "link list",
        {
          html: nimbusOpening.repeat(3),
          text: Array.from(
            { length: 3 },
            () => "New Workshop Dates at : [*Calendar*]"
          ),
        },
      ],
      [
        "postscript",
        "postscript after a footer",
        {
          html: `${nimbusFooter}<p>PS: Please call before delivery.</p>`,
          text: [...nimbusFooterBlock.text, "PS: Please call before delivery."],
        },
      ],
    ] as const
  ).flatMap(([id, name, block]) =>
    nimbusPair(
      `repeated-${id}`,
      `keeps a repeated ${name} in the answer`,
      shown,
      block
    )
  ),
  ...(
    [
      [
        "link",
        kept,
        {
          html: nimbusFooter.replace("/events", "/private"),
          text: nimbusFooterBlock.text,
        },
      ],
      [
        "image",
        kept,
        {
          html: nimbusFooter.replace("cid:icon1", "cid:icon9"),
          text: nimbusFooterBlock.text,
        },
      ],
      [
        "company-record",
        shown,
        nimbusChange(nimbusFooterBlock, "567890", "876543"),
      ],
    ] as const
  ).flatMap(([id, codes, block]) =>
    nimbusPair(
      `changed-${id}`,
      `a changed ${id.replace("-", " ")} prevents confirmation`,
      codes,
      block,
      nimbusFooterBlock
    )
  ),
  ...nimbusPair(
    "changed-name",
    "a repeated closing alone does not split a changed name from the sign-off",
    [
      ["F", "F", "H"],
      ["F", "F", "H"],
    ],
    nimbusClosing("Iva West"),
    nimbusClosing("Iva West MSc")
  ),
];

const singleTemplates: SectionCase[] = [false, true].map(
  (marked) =>
    ({
      ...nimbusStored,
      current: { id: "1" },
      from: nimbus,
      id: `register-html-single-template${marked ? "-container" : ""}`,
      input: {
        stored: `<p>New proof.</p>${marked ? `<div class="gmail_signature">${nimbusFooter}</div>` : nimbusFooter}`,
      },
      lang: "en",
      rows: [
        ["T", "New proof."],
        ...nimbusRows(nimbusFooterBlock.text, [marked ? "H" : "T"]),
      ],
      scenario: marked
        ? "an explicit container confirms a single template"
        : "a single unmarked template stays authored",
    }) satisfies SectionCase
);

const nimbusSigned = [
  "<p>Viele Grüße</p><p>Iva West</p><p>Project Manager</p>",
  "<p>Nimbus Valley Print GmbH &amp; Co. KG</p><p>Hafenstraße 4</p><p>12345 Westhafen</p>",
  "<p>Telefon: +49 30 555 0111</p><p>Mobil: +49 170 555 0111</p>",
  '<p><a href="mailto:i.west@studio.example">i.west@studio.example</a></p>',
].join("");

const nimbusSignedText = [
  "Viele Grüße",
  "Iva West",
  "Project Manager",
  "Nimbus Valley Print GmbH & Co. KG",
  "Hafenstraße 4",
  "12345 Westhafen",
  "Telefon: +49 30 555 0111",
  "Mobil: +49 170 555 0111",
  "[i.west@studio.example]",
];

const nimbusAfter = {
  forward: {
    html: '<div id="divRplyFwdMsg"><b>Von:</b> Sam &lt;sam@paper.example&gt;<br><b>Gesendet:</b> Montag<br><b>Betreff:</b> Proof</div><p>When can we start?</p>',
    text: [
      "**Von:** Sam",
      "**Gesendet:** Montag",
      "**Betreff:** Proof",
      "When can we start?",
    ],
  },
  history: {
    html: nimbusHistory,
    text: ["On Monday, Lee wrote:", "Where is the proof?"],
  },
  none: { html: "", text: [] },
} satisfies Record<string, NimbusBlock>;

const afterCodes = {
  forward: ["T"],
  history: ["Q"],
  none: [],
} satisfies Record<keyof typeof nimbusAfter, readonly Code[]>;

const signedCase = (
  id: string,
  scenario: string,
  tail: NimbusBlock,
  [signedCodes, tailCodes]: readonly [readonly Code[], readonly Code[]],
  after: keyof typeof nimbusAfter = "none"
) => {
  const item = {
    ...nimbusStored,
    author: nimbusMail.author,
    current: { id: "7", normalizeLine: nimbusMail.normalizeLine },
    from: nimbus,
    id: `register-html-${id}`,
    input: {
      stored: `<p>Bitte die Farben prüfen.</p><p>Vielen Dank für die Hilfe.</p>${nimbusSigned}${tail.html}${nimbusAfter[after].html}`,
    },
    lang: "de",
    rows: [
      ["T", "Bitte die Farben prüfen."],
      ["T", "Vielen Dank für die Hilfe."],
      ...nimbusRows(nimbusSignedText, signedCodes),
      ...nimbusRows(tail.text, tailCodes),
      ...nimbusRows(nimbusAfter[after].text, afterCodes[after]),
    ],
    scenario,
    thread: [],
  } satisfies SectionCase;

  if (after === "forward") {
    return {
      ...item,
      quoted: ["forward"],
      subject: "FW: Proof",
    } satisfies SectionCase;
  }

  return after === "history"
    ? ({ ...item, quoted: ["history"] } satisfies SectionCase)
    : item;
};

const registerBlock = {
  html: nimbusRegister,
  text: nimbusRegisterText,
} satisfies NimbusBlock;

const wrappedRegisters: SectionCase[] = (
  [
    ["register", registerBlock, ["F", "F", "F", "F", "F", "T"]],
    [
      "double-rule",
      {
        html: nimbusRegister.replaceAll(nimbusRule, "══════"),
        text: nimbusRegisterText.map((line) =>
          line.replace(`\\${nimbusRule}`, "══════")
        ),
      },
      ["F"],
    ],
    ["footer", nimbusFooterBlock, ["F"]],
  ] as const
).flatMap(([name, tail, forwardCodes]) =>
  (["none", "history", "forward"] as const).map((after) =>
    signedCase(
      `wrapped-${name}-${after}`,
      `a wrapped ${name.replace("-", " ")} stays in one visible card, ${after === "none" ? "alone" : `before a ${after}`}`,
      tail,
      [["F"], after === "forward" ? forwardCodes : ["F"]],
      after
    )
  )
);

const nimbusAttendees = "Dr. Tom Pine • Dr. Eva Clay";

const folded: Code = "F";

const interruptedRegisters: SectionCase[] = [
  signedCase(
    "attendees-before-management",
    "a list of titles and names must continue a management field",
    nimbusChange(
      registerBlock,
      "Geschäftsführung:",
      `${nimbusAttendees}<br>Geschäftsführung:`,
      ["Geschäftsführung: Eva", `${nimbusAttendees}\nGeschäftsführung: Eva`]
    ),
    [["F"], ["T"]]
  ),
  ...[
    "Oui",
    "Am Freitag",
    "明日",
    "We Can Ship",
    "Send Invoice · Confirm Shipment",
    "First Draft • Final Draft",
    "Dr. Ada Winter | Click Here",
    "Dr. Ada Winter · Please Call Tomorrow.",
    "موافق",
  ].flatMap((row, at) =>
    (
      [
        [
          "above",
          {
            html: `<p>${row}</p>${nimbusRegister}`,
            text: [row, ...nimbusRegisterText],
          },
          [row.includes("Please Call") ? ["T"] : ["F"], ["T"]],
        ],
        [
          "directors",
          nimbusChange(registerBlock, nimbusDirectors, row),
          [["F"], ["T"]],
        ],
        [
          "management",
          nimbusChange(
            registerBlock,
            "Geschäftsführung:",
            `${row}<br>Geschäftsführung:`,
            ["Geschäftsführung: Eva", `${row}\nGeschäftsführung: Eva`]
          ),
          [["F"], ["T"]],
        ],
        [
          "after-directors",
          nimbusChange(
            nimbusFooterBlock,
            nimbusDirectors,
            `${nimbusDirectors}<br>${row}`,
            [nimbusDirectors, `${nimbusDirectors}\n${row}`]
          ),
          [["F"], ["F", "F", "T"]],
        ],
        [
          "below-footer",
          {
            html: `${nimbusFooter}<p>${row}</p>`,
            text: [...nimbusFooterBlock.text, row],
          },
          [["F"], [...nimbusFooterBlock.text.map(() => folded), "T"]],
        ],
      ] satisfies [
        string,
        NimbusBlock,
        readonly [readonly Code[], readonly Code[]],
      ][]
    ).map(([place, tail, codes]) =>
      signedCase(
        `interrupted-${place}-${at + 1}`,
        `inserting prose or a short answer interrupts a register (${place}): ${row}`,
        tail,
        codes
      )
    )
  ),
];

const realMailADoesNotSplitThe: SectionCase[] = [
  {
    from: "mara.quint@quint-soft.example",
    id: "real-mail-a-does-not-split-the-name-and-title",
    lang: "de",
    rows: rows`
      M Hi Jonas,

      T danke für die Rückmeldung, ich habe alle Felder bis auf die E-Mail entfernt.

      F BG

      F Mara

      F **Mara Quint**${br}
      F Revenue Operations Manager

      F ![](https://img.quint-soft.example/u/logo.png)

      F mara.quint@quint-soft.example

      F **Quint Soft AG**${br}
      F Hafenweg 3${br}
      F 12345 Northport

      F Vorstand: Ida Berg  |  Tom Kerr

      F Register: Amtsgericht Northport  |  HRB 12345  |  USt-ID: DE100200302

    `,
    scenario:
      "a logo image between the name block and the contact rows: does not split the name and title off the signature",
    source: "anonymised",
  },
];

const realMailAGuardWithoutTheLogo: SectionCase[] = [
  {
    from: "mara.quint@quint-soft.example",
    id: "real-mail-a-guard-without-the-logo-the-name-block",
    lang: "de",
    rows: rows`
      M Hi Jonas,

      T danke für die Rückmeldung, ich habe alle Felder bis auf die E-Mail entfernt.

      F BG

      F Mara

      F **Mara Quint**${br}
      F Revenue Operations Manager

      F mara.quint@quint-soft.example

      F **Quint Soft AG**${br}
      F Hafenweg 3${br}
      F 12345 Northport

      F Vorstand: Ida Berg  |  Tom Kerr

      F Register: Amtsgericht Northport  |  HRB 12345  |  USt-ID: DE100200302

    `,
    scenario:
      "a logo image between the name block and the contact rows: guard: without the logo the name block is already a signature",
    source: "anonymised",
  },
];

const realMailAThanksJoinedWithAn: SectionCase[] = [
  {
    from: "j.reed@reed-onlinemarketing.example",
    id: "real-mail-a-thanks-joined-with-an-ampersand-belongs-to",
    lang: "de",
    rows: [
      ["M", "Hi Mara,  "],
      "",
      ["T", "hier der Stand nach den ersten Tagen:  "],
      "",
      ["T", "Bis Ende Januar brauchen wir nur die Startseite.  "],
      "",
      ["F", "Danke & Viele Grüße"],
      "",
      ["F", "**Jonas Reed**  "],
      "",
      ["F", "Beratung für Ventiltechnik | Prüfstände | Wartung  "],
      "",
      ["F", "Search Partner | Ads Partner  "],
      "",
      [
        "F",
        "[j.reed@reed-onlinemar](mailto:j.reed@reed-onlinemarketing.example) [keting.example](mailto:j.reed@reed-onlinemarketing.example)   ",
      ],
      "",
      [
        "F",
        "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)  ",
      ],
      "",
      [
        "F",
        "**\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_**  ",
      ],
      "",
      ["F", "Reed Online-Marketing  "],
      "",
      ["F", "Jonas Reed, Marketing & Vertrieb  "],
      "",
      ["F", "Inhaber: Jonas Reed  "],
      "",
      ["F", "Lindenallee 4, 12345 Northport  "],
      "",
      ["F", "Deutschland   "],
      "",
      ["F", "USt-IdNr.: DE100200301  "],
      "",
      [
        "F",
        "*Hinweis: Diese Nachricht samt Anhängen ist vertraulich. Wer sie irrtümlich bekommt, gibt bitte dem Absender Bescheid und löscht sie.*",
      ],
      "",
    ],
    scenario:
      "a compound sign-off above a detected card: thanks joined with an ampersand belongs to the signature",
    source: "anonymised",
  },
];

const realMailAPaddedWithTrailingSpaces: SectionCase[] = [
  {
    from: "j.reed@reed-onlinemarketing.example",
    id: "real-mail-a-padded-with-trailing-spaces-belongs-to-the",
    lang: "de",
    rows: [
      ["M", "Hi Mara,  "],
      "",
      ["T", "hier der Stand nach den ersten Tagen:  "],
      "",
      ["T", "Bis Ende Januar brauchen wir nur die Startseite.  "],
      "",
      [
        "F",
        "Danke & Viele Grüße                                                            ",
      ],
      "",
      ["F", "**Jonas Reed**  "],
      "",
      ["F", "Beratung für Ventiltechnik | Prüfstände | Wartung  "],
      "",
      ["F", "Search Partner | Ads Partner  "],
      "",
      [
        "F",
        "[j.reed@reed-onlinemar](mailto:j.reed@reed-onlinemarketing.example) [keting.example](mailto:j.reed@reed-onlinemarketing.example)   ",
      ],
      "",
      [
        "F",
        "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)  ",
      ],
      "",
      [
        "F",
        "**\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_**  ",
      ],
      "",
      ["F", "Reed Online-Marketing  "],
      "",
      ["F", "Jonas Reed, Marketing & Vertrieb  "],
      "",
      ["F", "Inhaber: Jonas Reed  "],
      "",
      ["F", "Lindenallee 4, 12345 Northport  "],
      "",
      ["F", "Deutschland   "],
      "",
      ["F", "USt-IdNr.: DE100200301  "],
      "",
      [
        "F",
        "*Hinweis: Diese Nachricht samt Anhängen ist vertraulich. Wer sie irrtümlich bekommt, gibt bitte dem Absender Bescheid und löscht sie.*",
      ],
      "",
    ],
    scenario:
      "a compound sign-off above a detected card: padded with trailing spaces belongs to the signature",
    source: "anonymised",
  },
];

const realMailAAShortAmpersandForm: SectionCase[] = [
  {
    from: "j.reed@reed-onlinemarketing.example",
    id: "real-mail-a-a-short-ampersand-form-belongs-to-the",
    lang: "de",
    rows: [
      ["M", "Hi Mara,  "],
      "",
      ["T", "hier der Stand nach den ersten Tagen:  "],
      "",
      ["T", "Bis Ende Januar brauchen wir nur die Startseite.  "],
      "",
      ["F", "Danke & Grüße"],
      "",
      ["F", "**Jonas Reed**  "],
      "",
      ["F", "Beratung für Ventiltechnik | Prüfstände | Wartung  "],
      "",
      ["F", "Search Partner | Ads Partner  "],
      "",
      [
        "F",
        "[j.reed@reed-onlinemar](mailto:j.reed@reed-onlinemarketing.example) [keting.example](mailto:j.reed@reed-onlinemarketing.example)   ",
      ],
      "",
      [
        "F",
        "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)  ",
      ],
      "",
      [
        "F",
        "**\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_**  ",
      ],
      "",
      ["F", "Reed Online-Marketing  "],
      "",
      ["F", "Jonas Reed, Marketing & Vertrieb  "],
      "",
      ["F", "Inhaber: Jonas Reed  "],
      "",
      ["F", "Lindenallee 4, 12345 Northport  "],
      "",
      ["F", "Deutschland   "],
      "",
      ["F", "USt-IdNr.: DE100200301  "],
      "",
      [
        "F",
        "*Hinweis: Diese Nachricht samt Anhängen ist vertraulich. Wer sie irrtümlich bekommt, gibt bitte dem Absender Bescheid und löscht sie.*",
      ],
      "",
    ],
    scenario:
      "a compound sign-off above a detected card: a short ampersand form belongs to the signature",
    source: "anonymised",
  },
];

const realMailAAFarewellBeforeThe: SectionCase[] = [
  {
    from: "j.reed@reed-onlinemarketing.example",
    id: "real-mail-a-a-farewell-before-the-greeting-belongs-to",
    lang: "de",
    rows: [
      ["M", "Hi Mara,  "],
      "",
      ["T", "hier der Stand nach den ersten Tagen:  "],
      "",
      ["T", "Bis Ende Januar brauchen wir nur die Startseite.  "],
      "",
      ["F", "Bis dann, viele Grüße"],
      "",
      ["F", "**Jonas Reed**  "],
      "",
      ["F", "Beratung für Ventiltechnik | Prüfstände | Wartung  "],
      "",
      ["F", "Search Partner | Ads Partner  "],
      "",
      [
        "F",
        "[j.reed@reed-onlinemar](mailto:j.reed@reed-onlinemarketing.example) [keting.example](mailto:j.reed@reed-onlinemarketing.example)   ",
      ],
      "",
      [
        "F",
        "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)  ",
      ],
      "",
      [
        "F",
        "**\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_**  ",
      ],
      "",
      ["F", "Reed Online-Marketing  "],
      "",
      ["F", "Jonas Reed, Marketing & Vertrieb  "],
      "",
      ["F", "Inhaber: Jonas Reed  "],
      "",
      ["F", "Lindenallee 4, 12345 Northport  "],
      "",
      ["F", "Deutschland   "],
      "",
      ["F", "USt-IdNr.: DE100200301  "],
      "",
      [
        "F",
        "*Hinweis: Diese Nachricht samt Anhängen ist vertraulich. Wer sie irrtümlich bekommt, gibt bitte dem Absender Bescheid und löscht sie.*",
      ],
      "",
    ],
    scenario:
      "a compound sign-off above a detected card: a farewell before the greeting belongs to the signature",
    source: "anonymised",
  },
];

const realMailAGuardAPlainSign: SectionCase[] = [
  {
    from: "j.reed@reed-onlinemarketing.example",
    id: "real-mail-a-guard-a-plain-sign-off-already-belongs-to",
    lang: "de",
    rows: [
      ["M", "Hi Mara,  "],
      "",
      ["T", "hier der Stand nach den ersten Tagen:  "],
      "",
      ["T", "Bis Ende Januar brauchen wir nur die Startseite.  "],
      "",
      ["F", "Viele Grüße"],
      "",
      ["F", "**Jonas Reed**  "],
      "",
      ["F", "Beratung für Ventiltechnik | Prüfstände | Wartung  "],
      "",
      ["F", "Search Partner | Ads Partner  "],
      "",
      [
        "F",
        "[j.reed@reed-onlinemar](mailto:j.reed@reed-onlinemarketing.example) [keting.example](mailto:j.reed@reed-onlinemarketing.example)   ",
      ],
      "",
      [
        "F",
        "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)  ",
      ],
      "",
      [
        "F",
        "**\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_\\_**  ",
      ],
      "",
      ["F", "Reed Online-Marketing  "],
      "",
      ["F", "Jonas Reed, Marketing & Vertrieb  "],
      "",
      ["F", "Inhaber: Jonas Reed  "],
      "",
      ["F", "Lindenallee 4, 12345 Northport  "],
      "",
      ["F", "Deutschland   "],
      "",
      ["F", "USt-IdNr.: DE100200301  "],
      "",
      [
        "F",
        "*Hinweis: Diese Nachricht samt Anhängen ist vertraulich. Wer sie irrtümlich bekommt, gibt bitte dem Absender Bescheid und löscht sie.*",
      ],
      "",
    ],
    scenario:
      "a compound sign-off above a detected card: guard: a plain sign-off already belongs to the signature",
    source: "anonymised",
  },
];

const realMailAKeepsTheLabelledAddress: SectionCase[] = [
  {
    from: "ilka.moor@baugruppe-ost.example",
    id: "real-mail-a-keeps-the-labelled-address-below-it-in",
    lang: "de",
    rows: rows`
      M Hallo Tom,

      T die Pläne passen so, bitte schick sie an die Druckerei.

      H Freundliche Grüße

      H Ilka Moor

      H Baugruppe Ost GmbH

      H Telefon +49 30 555 01 23

      H E-Mail: [ilka.moor@baugruppe-ost.example](mailto:ilka.moor@baugruppe-ost.example)

      H [www.baugruppe-ost.example](http://www.baugruppe-ost.example)

      F Besucheradresse:

      F Uferweg 9 | 12345 Northport

    `,
    scenario:
      "a label row ending in a colon inside a card: keeps the labelled address below it in the signature",
    source: "anonymised",
  },
];

const realMailAKeepsLogoSocialIcons: SectionCase[] = [
  {
    from: "ilka.moor@baugruppe-ost.example",
    id: "real-mail-a-keeps-logo-social-icons-and-register-row",
    lang: "de",
    rows: rows`
      M Hallo Tom,

      T die Pläne passen so, bitte schick sie an die Druckerei.

      H Freundliche Grüße

      H Ilka Moor

      H Baugruppe Ost GmbH

      H Telefon +49 30 555 01 23

      H E-Mail: [ilka.moor@baugruppe-ost.example](mailto:ilka.moor@baugruppe-ost.example)

      H [www.baugruppe-ost.example](http://www.baugruppe-ost.example)

      H ![](https://www.baugruppe-ost.example/mail/logo-nord.png)

      H Baugruppe Ost in den sozialen Medien:${br}
      H [![Facebook](https://www.baugruppe-ost.example/mail/fb.png)](https://www.facebook.example/baugruppeost/) [![Instagram](https://www.baugruppe-ost.example/mail/ig.png)](https://instagram.example/baugruppeost/)

      H Geschäftsführung: Mara Holm | Baugruppe Ost GmbH | Uferweg 9 | 12345 Northport | Amtsgericht Northport | HRB 12345

    `,
    scenario:
      "a label row ending in a colon inside a card: keeps logo, social icons and register row below it in the signature",
    source: "anonymised",
  },
];

const realMailAGuardTheSameAddress: SectionCase[] = [
  {
    from: "ilka.moor@baugruppe-ost.example",
    id: "real-mail-a-guard-the-same-address-without-a-label",
    lang: "de",
    rows: rows`
      M Hallo Tom,

      T die Pläne passen so, bitte schick sie an die Druckerei.

      H Freundliche Grüße

      H Ilka Moor

      H Baugruppe Ost GmbH

      H Telefon +49 30 555 01 23

      H E-Mail: [ilka.moor@baugruppe-ost.example](mailto:ilka.moor@baugruppe-ost.example)

      H [www.baugruppe-ost.example](http://www.baugruppe-ost.example)

      H Uferweg 9 | 12345 Northport

    `,
    scenario:
      "a label row ending in a colon inside a card: guard: the same address without a label row already stays in the signature",
    source: "anonymised",
  },
];

const realMailAFoldsAddressesLogoSocial: SectionCase[] = [
  {
    from: "ilka.moor@baugruppe-ost.example",
    id: "real-mail-a-folds-addresses-logo-social-icons-register-and",
    lang: "de",
    rows: rows`
      M Sehr geehrte Damen und Herren,

      T ich bin bis zum 14.01. abwesend, Ihre Nachricht bleibt bis dahin liegen.

      T Für Eiliges erreichen Sie Ole Varn unter ole.varn@baugruppe-ost.example, Telefon +49 30 555 01 40.

      F Freundliche Grüße

      F Ilka Moor

      F M.Sc., Dipl.-Ing.${br}

      F Energieberaterin

      F Fachbereich Quartiersentwicklung

      F Quartier Nord Wohn- und${br}
      F  Planungsgesellschaft mbH

      F Telefon +49  30 555 01-23${br}
      F  Mobil +49 151 555 01 24

      F E-Mail: [ilka.moor@baugruppe-ost.example](mailto:ilka.moor@baugruppe-ost.example)

      F [www.baugruppe-ost.example](http://www.baugruppe-ost.example)

      F Besucheradresse:

      F Uferweg 9 | 12345 Northport

      F Zentrale Briefpostanschrift:

      F Postfach 20 30 40 | 12340 Northport

      M **Hinweis:**${br}
      M **Wegen Sanierung ist unser Haus am Uferweg 9 vorübergehend geschlossen.**${br}
      M **Pakete bitte an: Werftstraße 5 | 12346 Northport**

      F ![](https://www.baugruppe-ost.example/mail/logo-nord.png)

      F Baugruppe Ost in den sozialen Medien:${br}
      F [![Facebook](https://www.baugruppe-ost.example/mail/fb.png)](https://www.facebook.example/baugruppeost/) [![Instagram](https://www.baugruppe-ost.example/mail/ig.png)](https://instagram.example/baugruppeost/)

      F Unternehmensgruppe Baugruppe Ost: Geschäftsführung: Dr. Jan Ries (Sprecher), Mara Holm: Baugruppe Ost GmbH | Uferweg 9 | 12345 Northport | Amtsgericht Northport | HRB 12345${br}
      F  Ost Service GmbH | Werftstraße 5 | 12346 Northport | Geschäftsführung: Pit Lunde | Amtsgericht Northport | HRB 12346${br}
      F  Der Inhalt ist vertraulich. Haben Sie die Nachricht irrtümlich erhalten, geben Sie sie bitte nicht weiter, sagen Sie uns Bescheid und löschen Sie sie.${br}
      F  Unsere Hinweise nach Art. 13 DSGVO, wie wir personenbezogene Daten verarbeiten, stehen unter [baugruppe-ost.example/datenschutz](https://www.baugruppe-ost.example/datenschutz).

    `,
    scenario:
      "an out-of-office reply with a long company footer: folds addresses, logo, social icons, register and privacy rows with the signature",
    source: "anonymised",
  },
];

const realMailAStillFindsTheCard: SectionCase[] = [
  {
    from: "lena.brook@wohnforum.example",
    id: "real-mail-a-still-finds-the-card",
    lang: "de",
    rows: rows`
      M Hey Tom,

      T nach Rücksprache im Team kommen hier unsere Antworten.

      F Mit besten Grüßen,

      F Lena Brook

      T **Hinweis:** Vom 22. bis 30.12. ist unsere Geschäftsstelle geschlossen. Danach erreichen Sie uns wie gewohnt.

      F ***#gemeinsamNord***

      F [![](/files/logo.png "size=149x84")](http://www.wohnforum.example/)

      F Wohnforum Nord e.V.

      F Telefon [+49 30 555 01 81](tel:+49%2030%20555%2001%2081)

      F E-Mail [lena.brook@wohnforum.example](mailto:lena.brook@wohnforum.example)

      F [www.wohnforum.example](http://www.wohnforum.example/)

      F Besucheradresse:

      F Kaiufer 3 | 12345 Northport

      F Postanschrift:

      F Postfach 10 20 30 | 12340 Northport

      F Abonnieren Sie [hier](https://www.wohnforum.example/newsletter/) unseren Newsletter.${br}
      F  Unseren Jahresbericht lesen Sie [hier](https://www.wohnforum.example/bericht/).

    `,
    scenario:
      "a card between a typed notice and trailing newsletter lines: still finds the card",
    source: "anonymised",
  },
];

const realMailAGuardWithoutTheNewsletter: SectionCase[] = [
  {
    from: "lena.brook@wohnforum.example",
    id: "real-mail-a-guard-without-the-newsletter-lines-the-card",
    lang: "de",
    rows: rows`
      M Hey Tom,

      T nach Rücksprache im Team kommen hier unsere Antworten.

      F Mit besten Grüßen,

      F Lena Brook

      T **Hinweis:** Vom 22. bis 30.12. ist unsere Geschäftsstelle geschlossen. Danach erreichen Sie uns wie gewohnt.

      F ***#gemeinsamNord***

      F [![](/files/logo.png "size=149x84")](http://www.wohnforum.example/)

      F Wohnforum Nord e.V.

      F Telefon [+49 30 555 01 81](tel:+49%2030%20555%2001%2081)

      F E-Mail [lena.brook@wohnforum.example](mailto:lena.brook@wohnforum.example)

      F [www.wohnforum.example](http://www.wohnforum.example/)

      F Besucheradresse:

      F Kaiufer 3 | 12345 Northport

      F Postanschrift:

      F Postfach 10 20 30 | 12340 Northport


    `,
    scenario:
      "a card between a typed notice and trailing newsletter lines: guard: without the newsletter lines the card is found",
    source: "anonymised",
  },
];

const realMailAIsARecurringSignature: SectionCase[] = [
  {
    author: "incoming\u0000wera",
    from: "wera@lindqvist-stimme.example",
    id: "real-mail-a-is-a-recurring-signature",
    lang: "de",
    rows: rows`
      M Hallo Tom,

      T danke für das Gespräch gestern.

      F Bis dann, viele Grüße${br}
      H Wera

      M **Betriebsferien vom 21.12. bis 8.1.**

      F **Wartung I Prüfung I Schulung**

      F Stimme & Auftritt

      F Werkstattleitung${br}
      F Ausbilderin für Ventil- und Pumpentechnik

      F <https://www.lindqvist-stimme.example>

      F ![](/files/b2.png "size=120x40")

      F Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.

    `,
    scenario:
      "a card without contact rows that the sender repeats in the thread: is a recurring signature",
    source: "anonymised",
    thread: [
      {
        author: "outgoing\u0000desk",
        body: [
          "Hallo Wera,",
          "",
          "anbei die Farbvarianten.",
          "",
          "Viele Grüße",
          "Tom",
          "",
        ].join("\n"),
        from: "tom@desk.example",
      },
      {
        author: "incoming\u0000wera",
        body: [
          "Hallo Tom,",
          "",
          "die Farben gefallen mir gut, ich nehme die zweite Variante.",
          "",
          "Viele Grüße  ",
          "Wera",
          "",
          "**Betriebsferien vom 21.12. bis 8.1.**",
          "",
          "**Wartung I Prüfung I Schulung**",
          "",
          "Stimme & Auftritt",
          "",
          "Werkstattleitung  ",
          "Ausbilderin für Ventil- und Pumpentechnik",
          "",
          "<https://www.lindqvist-stimme.example>",
          "",
          '![](/files/a1.png "size=120x40")',
          "",
          "Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.",
          "",
        ].join("\n"),
        from: "wera@lindqvist-stimme.example",
      },
      {
        author: "outgoing\u0000desk",
        body: [
          "Hallo Wera,",
          "",
          "ich lade dich für Mittwoch ein.",
          "",
          "Viele Grüße",
          "Tom",
          "",
        ].join("\n"),
        from: "tom@desk.example",
      },
      {
        author: "incoming\u0000wera",
        body: [
          "Hallo Tom,",
          "",
          "der Entwurf gefällt uns gut.",
          "",
          "Viele Grüße  ",
          "Wera",
          "",
          "**Betriebsferien vom 21.12. bis 8.1.**",
          "",
          "**Wartung I Prüfung I Schulung**",
          "",
          "Stimme & Auftritt",
          "",
          "Werkstattleitung  ",
          "Ausbilderin für Ventil- und Pumpentechnik",
          "",
          "<https://www.lindqvist-stimme.example>",
          "",
          '![](/files/c3.png "size=120x40")',
          "",
          "Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.",
          "",
        ].join("\n"),
        from: "wera@lindqvist-stimme.example",
      },
    ],
  },
];

const realMailAGuardOneEarlierMailHead = rows`
  M Hallo Tom,

`;

const realMailAGuardOneEarlierMailTail = rows`

  T Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.

`;

const realMailAGuardOneEarlierMail: SectionCase[] = (
  [
    [
      "real-mail-a-guard-one-earlier-mail-alone-does-not",
      "a card without contact rows that the sender repeats in the thread: guard: one earlier mail alone does not confirm a card without a name",
      {
        thread: [
          {
            author: "incoming\u0000wera",
            body: [
              "Hallo Tom,",
              "",
              "die zweite Variante passt.",
              "",
              "Viele Grüße  ",
              "Wera",
              "",
              "**Betriebsferien vom 21.12. bis 8.1.**",
              "",
              "**Wartung I Prüfung I Schulung**",
              "",
              "Stimme & Auftritt",
              "",
              "Werkstattleitung  ",
              "Ausbilderin für Ventil- und Pumpentechnik",
              "",
              "<https://www.lindqvist-stimme.example>",
              "",
              '![](/files/a1.png "size=120x40")',
              "",
              "Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.",
              "",
            ].join("\n"),
            from: "wera@lindqvist-stimme.example",
          },
        ],
      },
      rows`
        T danke für das Gespräch gestern.

        F Bis dann, viele Grüße${br}
        F Wera

        M **Betriebsferien vom 21.12. bis 8.1.**

        M **Wartung I Prüfung I Schulung**

        M Stimme & Auftritt

        M Werkstattleitung${br}
        T Ausbilderin für Ventil- und Pumpentechnik

        M <https://www.lindqvist-stimme.example>

        M ![](/files/b2.png "size=120x40")
      `,
    ],
    [
      "real-mail-a-guard-a-block-below-a-question-about",
      "a card without contact rows that the sender repeats in the thread: guard: a block below a question about it stays message",
      {
        thread: [
          {
            author: "incoming\u0000wera",
            body: [
              "Hallo Tom,",
              "",
              "der erste Entwurf.",
              "",
              "Kannst du die Zeilen unten bitte prüfen?",
              "",
              "**Betriebsferien vom 21.12. bis 8.1.**",
              "",
              "**Wartung I Prüfung I Schulung**",
              "",
              "Stimme & Auftritt",
              "",
              "Werkstattleitung  ",
              "Ausbilderin für Ventil- und Pumpentechnik",
              "",
              "<https://www.lindqvist-stimme.example>",
              "",
              '![](/files/x.png "size=120x40")',
              "",
              "Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.",
              "",
            ].join("\n"),
            from: "wera@lindqvist-stimme.example",
          },
          {
            author: "incoming\u0000wera",
            body: [
              "Hallo Tom,",
              "",
              "der zweite Entwurf.",
              "",
              "Kannst du die Zeilen unten bitte prüfen?",
              "",
              "**Betriebsferien vom 21.12. bis 8.1.**",
              "",
              "**Wartung I Prüfung I Schulung**",
              "",
              "Stimme & Auftritt",
              "",
              "Werkstattleitung  ",
              "Ausbilderin für Ventil- und Pumpentechnik",
              "",
              "<https://www.lindqvist-stimme.example>",
              "",
              '![](/files/x.png "size=120x40")',
              "",
              "Diese Nachricht ist nur für die genannte Empfängerin oder den genannten Empfänger gedacht. Wer sie irrtümlich erhalten hat, informiert bitte die Absenderin und löscht sie samt Anhängen. Eine Weitergabe oder Vervielfältigung ist nicht erlaubt.",
              "",
            ].join("\n"),
            from: "wera@lindqvist-stimme.example",
          },
        ],
      },
      rows`
        T hier der neue Text.

        T Kannst du die Zeilen unten bitte prüfen?

        M **Betriebsferien vom 21.12. bis 8.1.**

        M **Wartung I Prüfung I Schulung**

        M Stimme & Auftritt

        M Werkstattleitung${br}
        T Ausbilderin für Ventil- und Pumpentechnik

        M <https://www.lindqvist-stimme.example>

        M ![](/files/x.png "size=120x40")
      `,
    ],
  ] as const
).map(([id, scenario, extra, middle]) => ({
  ...extra,
  author: "incoming\u0000wera",
  from: "wera@lindqvist-stimme.example",
  id,
  lang: "de",
  rows: [
    ...realMailAGuardOneEarlierMailHead,
    ...middle,
    ...realMailAGuardOneEarlierMailTail,
  ],
  scenario,
  source: "anonymised",
}));

const realMailAAUrlRowWith: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-a-url-row-with-an-autolink-does",
    lang: "en",
    rows: [
      ["M", "Dear Ms. Quill,"],
      "",
      ["T", "your invoice RE-0001 is attached as a PDF."],
      "",
      ["T", "Questions about it go to billing@ferngrid.example."],
      "",
      ["F", "Best Regards,"],
      "",
      ["F", "Oren Pell"],
      "",
      ["F", "Ferngrid Hosting GmbH & Co. KG  "],
      ["F", "Larch Road 14  "],
      ["F", "21300 Northwick  "],
      ["F", "Germany"],
      "",
      ["F", "Tel.: +49 (0) 30 555 01 10  "],
      ["F", "Fax: +49 (0) 30 555 01 19  "],
      ["F", "Email: billing@ferngrid.example  "],
      ["F", "URL: <https://ferngrid.example>"],
      "",
      ["F", "Register Court Northwick HRA 100123  "],
      ["F", "VAT ID No.: DE100200300"],
      "",
      ["F", "Personally liable partner:  "],
      ["F", "Ferngrid Verwaltungs GmbH  "],
      ["F", "Register Court Northwick HRB 100456  "],
      ["F", "CEO: Oren Pell"],
      "",
      ["F", "Further projects:  "],
      ["F", "Larchbox: <http://www.larchbox.example>  "],
      ["F", "Fernwiki: <http://www.fernwiki.example>"],
      "",
      ["F", "\\---------------------------------------"],
      "",
      [
        "F",
        "This e-mail may contain confidential and/or privileged information. If  ",
      ],
      [
        "F",
        "you are not the intended recipient (or have received this e-mail in  ",
      ],
      [
        "F",
        "error) please notify the sender immediately and destroy this e-mail. Any  ",
      ],
      [
        "F",
        "unauthorised copying, disclosure or distribution of the material of this  ",
      ],
      ["F", "e-mail is strictly forbidden."],
      "",
    ],
    scenario:
      "an invoice notice with a company and register footer: a URL row with an autolink does not end the contact block",
    source: "anonymised",
  },
];

const realMailAEnglishRegisterRowsBelow: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-english-register-rows-below-the-contact-block",
    lang: "en",
    rows: [
      ["M", "Dear Ms. Quill,"],
      "",
      ["T", "your invoice RE-0001 is attached as a PDF."],
      "",
      ["T", "Questions about it go to billing@ferngrid.example."],
      "",
      ["F", "Best Regards,"],
      "",
      ["F", "Oren Pell"],
      "",
      ["F", "Ferngrid Hosting GmbH & Co. KG  "],
      ["F", "Larch Road 14  "],
      ["F", "21300 Northwick  "],
      ["F", "Germany"],
      "",
      ["F", "Tel.: +49 (0) 30 555 01 10  "],
      ["F", "Fax: +49 (0) 30 555 01 19  "],
      ["F", "Email: billing@ferngrid.example  "],
      ["F", "Web: www.ferngrid.example"],
      "",
      ["F", "Register Court Northwick HRA 100123  "],
      ["F", "VAT ID No.: DE100200300"],
      "",
      ["F", "Personally liable partner:  "],
      ["F", "Ferngrid Verwaltungs GmbH  "],
      ["F", "Register Court Northwick HRB 100456  "],
      ["F", "CEO: Oren Pell"],
      "",
      ["F", "Further projects:  "],
      ["F", "Larchbox: <http://www.larchbox.example>  "],
      ["F", "Fernwiki: <http://www.fernwiki.example>"],
      "",
      ["F", "\\---------------------------------------"],
      "",
      [
        "F",
        "This e-mail may contain confidential and/or privileged information. If  ",
      ],
      [
        "F",
        "you are not the intended recipient (or have received this e-mail in  ",
      ],
      [
        "F",
        "error) please notify the sender immediately and destroy this e-mail. Any  ",
      ],
      [
        "F",
        "unauthorised copying, disclosure or distribution of the material of this  ",
      ],
      ["F", "e-mail is strictly forbidden."],
      "",
    ],
    scenario:
      "an invoice notice with a company and register footer: English register rows below the contact block stay in the signature",
    source: "anonymised",
  },
];

const realMailAALiablePartnerBlock: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-a-liable-partner-block-below-the-register-rows",
    lang: "en",
    rows: rows`
      M Dear Ms. Quill,

      T your invoice RE-0001 is attached as a PDF.

      T Questions about it go to billing@ferngrid.example.

      F Best Regards,

      F Oren Pell

      F Ferngrid Hosting GmbH & Co. KG${br}
      F Larch Road 14${br}
      F 21300 Northwick${br}
      F Germany

      F Tel.: +49 (0) 30 555 01 10${br}
      F Fax: +49 (0) 30 555 01 19${br}
      F Email: billing@ferngrid.example${br}
      F URL: <https://ferngrid.example>

      F Register Court Northwick HRA 100123${br}
      F VAT ID No.: DE100200300

      F Personally liable partner:${br}
      F Ferngrid Verwaltungs GmbH${br}
      F Register Court Northwick HRB 100456${br}
      F CEO: Oren Pell

    `,
    scenario:
      "an invoice notice with a company and register footer: a liable-partner block below the register rows stays in the signature",
    source: "anonymised",
  },
];

const realMailAALowercaseTeamSign: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-a-lowercase-team-sign-off-does-not-cancel",
    lang: "en",
    rows: rows`
      M Dear Ms. Quill,

      T your invoice RE-0001 is attached as a PDF.

      T Questions about it go to billing@ferngrid.example.

      F Best Regards,

      F your Ferngrid Hosting support team

      F Ferngrid Hosting GmbH & Co. KG${br}
      F Larch Road 14${br}
      F 21300 Northwick${br}
      F Germany

      F Tel.: +49 (0) 30 555 01 10${br}
      F Fax: +49 (0) 30 555 01 19${br}
      F Email: billing@ferngrid.example${br}
      F URL: <https://ferngrid.example>

      F Register Court Northwick HRA 100123${br}
      F VAT ID No.: DE100200300

      F Personally liable partner:${br}
      F Ferngrid Verwaltungs GmbH${br}
      F Register Court Northwick HRB 100456${br}
      F CEO: Oren Pell

    `,
    scenario:
      "an invoice notice with a company and register footer: a lowercase team sign-off does not cancel the card below it",
    source: "anonymised",
  },
];

const realMailAADisclaimerBelowAn: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-a-disclaimer-below-an-escaped-dash-rule",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Quill,"],
      "",
      ["T", "Ihre Rechnung RE-0001 liegt als PDF bei."],
      "",
      ["T", "Fragen dazu beantworten wir unter billing@ferngrid.example."],
      "",
      ["F", "Mit freundlichen Grüßen,"],
      "",
      ["F", "Ihr Ferngrid Hosting Support-Team"],
      "",
      ["F", "Ferngrid Hosting GmbH & Co. KG  "],
      ["F", "Larchweg 14  "],
      ["F", "21300 Nordwick  "],
      ["F", "Deutschland"],
      "",
      ["F", "Tel.: +49 (0) 30 555 01 10  "],
      ["F", "Fax: +49 (0) 30 555 01 19  "],
      ["F", "E-Mail: billing@ferngrid.example  "],
      ["F", "URL: <https://ferngrid.example>"],
      "",
      ["F", "Amtsgericht Nordwick HRA 100123  "],
      ["F", "Ust-ID-Nr.: DE100200300"],
      "",
      ["F", "Persönlich haftende Gesellschafterin:  "],
      ["F", "Ferngrid Verwaltungs GmbH  "],
      ["F", "Amtsgericht Nordwick HRB 100456  "],
      ["F", "Geschäftsführer: Oren Pell"],
      "",
      ["F", "\\---------------------------------------"],
      "",
      [
        "F",
        "Diese E-Mail enthält vertrauliche und/oder rechtlich geschützte  ",
      ],
      [
        "F",
        "Informationen. Wenn Sie nicht der richtige Adressat sind oder diese  ",
      ],
      [
        "F",
        "E-Mail irrtümlich erhalten haben, informieren Sie bitte sofort den  ",
      ],
      ["F", "Absender und vernichten Sie diese Mail."],
      "",
    ],
    scenario:
      "an invoice notice with a company and register footer: a disclaimer below an escaped dash rule stays in the signature",
    source: "anonymised",
  },
];

const realMailAGuardTheSameDisclaimer: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-guard-the-same-disclaimer-below-an-unescaped",
    lang: "de",
    rows: rows`
      M Hallo Herr Quill,

      T Ihre Rechnung RE-0001 liegt als PDF bei.

      T Fragen dazu beantworten wir unter billing@ferngrid.example.

      F Mit freundlichen Grüßen,

      F Ihr Ferngrid Hosting Support-Team

      F Ferngrid Hosting GmbH & Co. KG${br}
      F Larchweg 14${br}
      F 21300 Nordwick${br}
      F Deutschland

      F Tel.: +49 (0) 30 555 01 10${br}
      F Fax: +49 (0) 30 555 01 19${br}
      F E-Mail: billing@ferngrid.example${br}
      F URL: <https://ferngrid.example>

      F Amtsgericht Nordwick HRA 100123${br}
      F Ust-ID-Nr.: DE100200300

      F Persönlich haftende Gesellschafterin:${br}
      F Ferngrid Verwaltungs GmbH${br}
      F Amtsgericht Nordwick HRB 100456${br}
      F Geschäftsführer: Oren Pell

      F ---------------------------------------

      F Diese E-Mail enthält vertrauliche und/oder rechtlich geschützte${br}
      F Informationen. Wenn Sie nicht der richtige Adressat sind oder diese${br}
      F E-Mail irrtümlich erhalten haben, informieren Sie bitte sofort den${br}
      F Absender und vernichten Sie diese Mail.

    `,
    scenario:
      "an invoice notice with a company and register footer: guard: the same disclaimer below an unescaped rule is already a signature",
    source: "anonymised",
  },
];

const realMailAAFooterBeforeA: SectionCase[] = [
  {
    from: "billing@ferngrid.example",
    id: "real-mail-a-a-footer-before-a-separator-and-a",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Quill,"],
      "",
      ["T", "Ihre Rechnung RE-0001 liegt als PDF bei."],
      "",
      ["T", "Fragen dazu beantworten wir unter billing@ferngrid.example."],
      "",
      ["F", "Mit freundlichen Grüßen,"],
      "",
      ["F", "Ihr Ferngrid Hosting Support-Team"],
      "",
      ["F", "Ferngrid Hosting GmbH & Co. KG  "],
      ["F", "Larchweg 14  "],
      ["F", "21300 Nordwick  "],
      ["F", "Deutschland"],
      "",
      ["F", "Tel.: +49 (0) 30 555 01 10  "],
      ["F", "Fax: +49 (0) 30 555 01 19  "],
      ["F", "E-Mail: billing@ferngrid.example  "],
      ["F", "URL: <https://ferngrid.example>"],
      "",
      ["F", "Amtsgericht Nordwick HRA 100123  "],
      ["F", "Ust-ID-Nr.: DE100200300"],
      "",
      ["F", "Persönlich haftende Gesellschafterin:  "],
      ["F", "Ferngrid Verwaltungs GmbH  "],
      ["F", "Amtsgericht Nordwick HRB 100456  "],
      ["F", "Geschäftsführer: Oren Pell"],
      "",
      ["F", "\\---------------------------------------"],
      "",
      [
        "F",
        "Diese E-Mail enthält vertrauliche und/oder rechtlich geschützte  ",
      ],
      [
        "F",
        "Informationen. Wenn Sie nicht der richtige Adressat sind oder diese  ",
      ],
      [
        "F",
        "E-Mail irrtümlich erhalten haben, informieren Sie bitte sofort den  ",
      ],
      ["F", "Absender und vernichten Sie diese Mail."],
      "",
      ["M", "#############################"],
      "",
      ["M", "Dear Ms. Quill,"],
      "",
      ["T", "your invoice RE-0001 is attached as a PDF."],
      "",
      ["T", "Questions about it go to billing@ferngrid.example."],
      "",
      ["F", "Best Regards,"],
      "",
      ["F", "your Ferngrid Hosting support team"],
      "",
      ["F", "Ferngrid Hosting GmbH & Co. KG  "],
      ["F", "Larch Road 14  "],
      ["F", "21300 Northwick  "],
      ["F", "Germany"],
      "",
      ["F", "Tel.: +49 (0) 30 555 01 10  "],
      ["F", "Fax: +49 (0) 30 555 01 19  "],
      ["F", "Email: billing@ferngrid.example  "],
      ["F", "URL: <https://ferngrid.example>"],
      "",
      ["F", "Register Court Northwick HRA 100123  "],
      ["F", "VAT ID No.: DE100200300"],
      "",
      ["F", "Personally liable partner:  "],
      ["F", "Ferngrid Verwaltungs GmbH  "],
      ["F", "Register Court Northwick HRB 100456  "],
      ["F", "CEO: Oren Pell"],
      "",
      ["F", "Further projects:  "],
      ["F", "Larchbox: <http://www.larchbox.example>  "],
      ["F", "Fernwiki: <http://www.fernwiki.example>"],
      "",
      ["F", "\\---------------------------------------"],
      "",
      [
        "F",
        "This e-mail may contain confidential and/or privileged information. If  ",
      ],
      [
        "F",
        "you are not the intended recipient (or have received this e-mail in  ",
      ],
      [
        "F",
        "error) please notify the sender immediately and destroy this e-mail. Any  ",
      ],
      [
        "F",
        "unauthorised copying, disclosure or distribution of the material of this  ",
      ],
      ["F", "e-mail is strictly forbidden."],
      "",
    ],
    scenario:
      "an invoice notice with a company and register footer: a footer before a separator and a translated copy is still found",
    source: "anonymised",
  },
];

const realMailAARuleFollowedBy: SectionCase[] = [
  {
    from: "noreply@signly.example",
    id: "real-mail-a-a-rule-followed-by-the-company-and",
    lang: "en",
    rows: rows`
      M ![Signly Logo](https://app.signly.example/static/logo.png)

      M ![Signly](https://app.signly.example/static/document.png)

      M Signing period for "Ada Lind" in "Service agreement" has expired

      T The signing period for Ada Lind in the document "Service agreement" has expired. You can resend the document to extend the deadline, or cancel it.

      M [View document](https://app.signly.example/t/documents/envelope_abc)

      F ---

      F Signly, Inc.${br}
      F 100 Harbor Street, #4410, Portsmouth, ME 03801, USA

    `,
    scenario:
      "the footer of an automated notification (lower priority): a rule followed by the company and its postal address is a signature",
    source: "anonymised",
  },
];

const realMailAATeamSignOff: SectionCase[] = [
  {
    from: "noreply@linkwatch.example",
    id: "real-mail-a-a-team-sign-off-with-copyright-and-do-not-reply",
    lang: "en",
    rows: rows`
      M # Linkwatch

      M Ticket 4711 updated

      M Hi Quarry Tools,

      T Your request **#4711** was reviewed.

      M Status: Resolved

      T We have changed the entry as requested.

      F Best regards,${br}
      F Linkwatch Security Team

      F © 2026 Linkwatch. All rights reserved.

      F Sent by Northport Desk, replies are not read.

    `,
    scenario:
      "the footer of an automated notification (lower priority): a team sign-off with copyright and do-not-reply rows is a signature",
    source: "anonymised",
  },
];

const realMailAWithNameAndWebsite: SectionCase[] = [
  {
    from: "website@agentur.example",
    id: "real-mail-a-with-name-and-website-of-the-writer",
    lang: "de",
    rows: rows`
      M Name: Rafi Okoro${br}
      M E-Mail: rafi@okoro-web.example

      M Guten Tag,

      T Wir übernehmen Ihre Wartungsfenster am Wochenende.

      T Bei Bedarf schreiben Sie an rafi@okoro-web.example.${br}
      T Kein Interesse? Eine kurze Antwort genügt.

      F Mit freundlichen Grüßen${br}
      F Rafi Okoro${br}
      F okoro-web.example

    `,
    scenario:
      "a sign-off in a contact form relayed from another mailbox (lower priority): with name and website of the writer named in the form is a signature",
    source: "anonymised",
  },
];

const realMailAGuardItIsA: SectionCase[] = [
  {
    from: "rafi@okoro-web.example",
    id: "real-mail-a-guard-it-is-a-signature-when-the",
    lang: "de",
    rows: rows`
      M Name: Rafi Okoro${br}
      M E-Mail: rafi@okoro-web.example

      M Guten Tag,

      T Wir übernehmen Ihre Wartungsfenster am Wochenende.

      T Bei Bedarf schreiben Sie an rafi@okoro-web.example.${br}
      T Kein Interesse? Eine kurze Antwort genügt.

      F Mit freundlichen Grüßen${br}
      F Rafi Okoro${br}
      F okoro-web.example

    `,
    scenario:
      "a sign-off in a contact form relayed from another mailbox (lower priority): guard: it is a signature when the writer sent it directly",
    source: "anonymised",
  },
];

const realMailBStartsASignatureThat: SectionCase[] = [
  {
    from: "noreply@lumenwatch.example",
    id: "real-mail-b-starts-a-signature-that-holds-the-delivery",
    lang: "en",
    rows: rows`
      M ![Lumen Watch](https://app.lumenwatch.example/logo.png)

      M ✓  Reachable again

      M # shop.example answers again

      M Hi Mara,

      T **Shop** did not answer for **3 min**, starting Mar 2, 2031, 09:10 CET (Timeout ).

      T [Open the incident →](https://mail.lumenwatch.example/e/c/aGVsbG8)

      F Best,${br}
      F **The Lumen Watch team**

      F You get this alert because availability checks are switched on for your sites.${br}
      F [lumenwatch.example](https://mail.lumenwatch.example/e/c/c2l0ZQ) · [Alert preferences](https://mail.lumenwatch.example/e/c/c2V0dGluZ3M)

    `,
    scenario:
      "a team sign-off of an automated notification: starts a signature that holds the delivery notice and the link row below it",
    source: "anonymised",
  },
];

const realMailBStartsASignatureThatB: SectionCase[] = [
  {
    from: "noreply@quillhub.example",
    id: "real-mail-b-starts-a-signature-that-holds-a-linked",
    lang: "en",
    rows: rows`
      M # Your receipt

      T Attached is the invoice for your latest Quillhub order.

      M **Invoice:** INV0000123${br}

      T Reach us through our  [help desk](https://support.quillhub.example/contact) whenever something is unclear.

      F Thanks,${br}
      F  The Quillhub Team

      F [![Quillhub, Inc.](https://cdn.quillhub.example/footer-logo.png)](https://quillhub.example/)

      F Quillhub, Inc. 12 Harbor Lane, Bayview, CA 94000

    `,
    scenario:
      "a team sign-off of an automated notification: starts a signature that holds a linked logo and a one-line postal address",
    source: "anonymised",
  },
];

const realMailBIsASignatureEven: SectionCase[] = [
  {
    from: "noreply@mail.parrot.example",
    id: "real-mail-b-is-a-signature-even-when-only-a",
    lang: "en",
    rows: rows`
      M ![](https://cdn.parrot.example/logo.png)

      M Confirm your work address

      T Enter this one-time code to show that this work address receives mail:

      M 123456

      T Nothing to do if you did not start this check.

      F Best,${br}
      F The Parrot team

      T Questions? Write to us through the [support portal](http://click.parrot.example/ls/click?upn=abc)

    `,
    scenario:
      "a team sign-off of an automated notification: is a signature even when only a help line follows it",
    source: "anonymised",
  },
];

const realMailBStaysFoldedWhenThe: SectionCase[] = [
  {
    author: "incoming\u0000Notifier",
    from: "noreply@lumenwatch.example",
    id: "real-mail-b-stays-folded-when-the-same-sender-sent",
    lang: "en",
    rows: rows`
      M ![Lumen Watch](https://app.lumenwatch.example/logo.png)

      M ✓  Reachable again

      M # shop.example answers again

      M Hi Mara,

      T **Shop** did not answer for **3 min**, starting Mar 2, 2031, 09:10 CET (Timeout ).

      T [Open the incident →](https://mail.lumenwatch.example/e/c/aGVsbG8)

      H Best,${br}
      F **The Lumen Watch team**

      F You get this alert because availability checks are switched on for your sites.${br}
      F [lumenwatch.example](https://mail.lumenwatch.example/e/c/c2l0ZQ) · [Alert preferences](https://mail.lumenwatch.example/e/c/c2V0dGluZ3M)

    `,
    scenario:
      "a notification footer in a thread: stays folded when the same sender sent it in an earlier notification",
    source: "anonymised",
    thread: [
      {
        author: "incoming\u0000Notifier",
        body: [
          "![Lumen Watch](https://app.lumenwatch.example/logo.png)",
          "",
          "⚠  Not reachable",
          "",
          "# 1 site does not answer",
          "",
          "Hi Mara,",
          "",
          "No valid answer since Mar 2, 2031, 09:10 CET.",
          "",
          "[See the live state →](https://mail.lumenwatch.example/e/c/ZG93bg)",
          "",
          "Best,  ",
          "**The Lumen Watch team**",
          "",
          "You get this alert because availability checks are switched on for your sites.  ",
          "[lumenwatch.example](https://mail.lumenwatch.example/e/c/c2l0ZTI) · [Alert preferences](https://mail.lumenwatch.example/e/c/c2V0MjI)",
          "",
        ].join("\n"),
        from: "noreply@lumenwatch.example",
      },
    ],
  },
];

const realMailBStaysFoldedWhenTheBHead = rows`
  M [![Skyroute logo](https://info.skyroute.example/logo.png?version=0)](https://www.skyroute.example/)

  M Payment received

  T [Open your invoice](https://dash.skyroute.example/?to=/0a1b2c/billing)

  T Account: [Mara Lind](https://dash.skyroute.example/0a1b2c)

  T Your card was charged $9.40 for this order.${br}

  T  The combined invoice follows within a day.

  M **Links**${br}

  T - [Invoices by mail](https://docs.skyroute.example/billing/invoices/#enable)
  T - [Reading an invoice](https://docs.skyroute.example/billing/understand/#_top)

  T  Stuck? Ask our [support desk](https://dash.skyroute.example/?to=/0a1b2c/support).

  F **Why did this email reach me?**${br}
  F  An order was placed on your account (Mara Lind).

  F Copyright © 2031 Skyroute, Inc.${br}
  F  12 Harbor Lane, Bayview, CA 94000${br}

  F [www.skyroute.example](https://www.skyroute.example/)  |  [Forum](https://community.skyroute.example/)  |  [Privacy](https://www.skyroute.example/privacy/)

  F [![Facebook](https://info.skyroute.example/fb.png)](https://www.facebook.com/Skyroute/ "Facebook")

  F [![X](https://info.skyroute.example/x.png)](https://x.com/Skyroute "X")

  F [![LinkedIn](https://info.skyroute.example/in.png)](https://www.linkedin.com/company/skyroute "LinkedIn")
`;

const realMailBStaysFoldedWhenTheB: SectionCase[] = (
  [
    [
      "real-mail-b-stays-folded-when-the-sender-sent-the",
      "a notification footer in a thread: stays folded when the sender sent the same notification before",
      {},
      [],
    ],
    [
      "real-mail-b-stays-folded-when-the-sender-sent-the-2",
      "a notification footer in a thread: stays folded when the sender sent the same notification before",
      {
        author: "incoming\u0000Notifier",
        thread: [
          {
            author: "incoming\u0000Notifier",
            body: [
              "[![Skyroute logo](https://info.skyroute.example/logo.png?version=0)](https://www.skyroute.example/)",
              "",
              "Payment received",
              "",
              "[Open your invoice](https://dash.skyroute.example/?to=/0a1b2c/billing)",
              "",
              "Account: [Mara Lind](https://dash.skyroute.example/0a1b2c)",
              "",
              "Your card was charged $9.40 for this order.  ",
              "",
              " The combined invoice follows within a day.",
              "",
              "**Links**  ",
              "",
              "- [Invoices by mail](https://docs.skyroute.example/billing/invoices/#enable)",
              "- [Reading an invoice](https://docs.skyroute.example/billing/understand/#_top)",
              "",
              " Stuck? Ask our [support desk](https://dash.skyroute.example/?to=/0a1b2c/support).",
              "",
              "**Why did this email reach me?**  ",
              " An order was placed on your account (Mara Lind).",
              "",
              "Copyright © 2031 Skyroute, Inc.  ",
              " 12 Harbor Lane, Bayview, CA 94000  ",
              "",
              "[www.skyroute.example](https://www.skyroute.example/)  |  [Forum](https://community.skyroute.example/)  |  [Privacy](https://www.skyroute.example/privacy/)",
              "",
              '[![Facebook](https://info.skyroute.example/fb.png)](https://www.facebook.com/Skyroute/ "Facebook")',
              "",
              '[![X](https://info.skyroute.example/x.png)](https://x.com/Skyroute "X")',
              "",
              '[![LinkedIn](https://info.skyroute.example/in.png)](https://www.linkedin.com/company/skyroute "LinkedIn")',
            ].join("\n"),
            from: "noreply@notify.skyroute.example",
          },
        ],
      },
      [],
    ],
  ] as const
).map(([id, scenario, extra, middle]) => ({
  ...extra,
  from: "noreply@notify.skyroute.example",
  id,
  lang: "en",
  rows: [...realMailBStaysFoldedWhenTheBHead, ...middle],
  scenario,
  source: "anonymised",
}));

const realMailBGuardARowTyped: SectionCase[] = [
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "real-mail-b-guard-a-row-typed-below-a-card",
    lang: "en",
    rows: rows`
      M Hello Tom,

      T Page two is done.

      H Ada Lind
      H Quarry Tools
      H 40210 Northport
      H Tel 0211 5550147

      F No
    `,
    scenario:
      "a notification footer in a thread: guard: a row typed below a card that the sender sent before stays in view",
    source: "anonymised",
    thread: [
      {
        author: "Ada Lind",
        body: [
          "Hello Tom,",
          "",
          "Page one is done.",
          "",
          "Ada Lind",
          "Quarry Tools",
          "40210 Northport",
          "Tel 0211 5550147",
          "",
          "No",
        ].join("\n"),
        from: "ada.lind@quarry.example",
      },
    ],
  },
];

const realMailBOfSocialIconRows: SectionCase[] = [
  {
    from: "alerts@panelhost.example",
    id: "real-mail-b-of-social-icon-rows-and-a-one-line",
    lang: "de",
    rows: [
      [
        "M",
        '[![Panelhost](https://assets.panelhost.example/logo.png)](https://www.panelhost.example/ "Panelhost")',
      ],
      "",
      ["T", "Für diese Elemente gibt es neue Versionen:  "],
      "",
      [
        "T",
        ' 1\\. Plugin "Form Kit" in Atelier Lind (<https://lind-atelier.example>). Aktuell: 2.0. Neu: 2.1.  ',
      ],
      "",
      [
        "T",
        ' 2\\. Plugin "Form Kit" in Atelier Lind (<https://staging.lind-atelier.example>). Aktuell: 2.0. Neu: 2.1.  ',
      ],
      "",
      [
        "F",
        '[![Facebook](https://assets.panelhost.example/facebook.png)](https://www.facebook.com/Panelhost "Facebook")',
      ],
      "",
      [
        "F",
        '[![LinkedIn](https://assets.panelhost.example/linkedin.png)](https://www.linkedin.com/company/panelhost "LinkedIn")',
      ],
      "",
      [
        "F",
        '[![YouTube](https://assets.panelhost.example/youtube.png)](https://www.youtube.com/channel/UC000 "YouTube")',
      ],
      "",
      [
        "F",
        "[Panelhost Systems GmbH](https://www.panelhost.example/)     Seegasse 4     Northport, CH 0000     Switzerland",
      ],
      "",
    ],
    scenario:
      "a company footer without sign-off: of social icon rows and a one-line company address is a signature",
    source: "anonymised",
  },
];

const realMailBOfANoticeWhy: SectionCase[] = [
  {
    from: "no-reply@pixelboard.example",
    id: "real-mail-b-of-a-notice-why-the-mail-was",
    lang: "de",
    rows: rows`
      M Verlängerung steht an

      T Dein Pixelboard-Pro-Abo verlängert sich bald. Zahlungsdaten änderst du bis zum 3. März 2031 in den Einstellungen.

      M Nächster Abrechnungstag: 3. März 2031

      T [Kommende Rechnung öffnen](https://trail.pixelboard.example/CL0/abc)

      F Diese Nachricht geht an dich, weil zu dieser Adresse ein Pixelboard Konto gehört. Sie gehört zum Vertrag und ist keine Werbung, darum fehlt ein Abmeldelink.

      F ![Pixelboard](https://email.pixelboard.example/footer-logo.png)

      F Pixelboard Pty Ltd, 7 Wattle St, NSW 2000, Australia${br}
      F ABN 00 000 000 000 | [Datenschutzrichtlinie](https://trail.pixelboard.example/CL0/privacy)

    `,
    scenario:
      "a company footer without sign-off: of a notice why the mail was sent, a logo and a postal line is a signature",
    source: "anonymised",
  },
];

const realMailBOfAPoweredBy: SectionCase[] = [
  {
    from: "no-reply@payments.ledgerly.example",
    id: "real-mail-b-of-a-powered-by-logo-link-rows-an",
    lang: "de",
    rows: rows`
      M ![Ledgerly](https://images.ledgerly.example/logo.png)

      M # Ledgerly hat 120,00 EUR an Sie überwiesen

      M Erwarteter Eingang: 3. März

      M Verwendungszweck der Überweisung: LINDATELIER-ABC123

      T Bei Rückfragen [schreiben Sie unserem Support](http://link.ledgerly.example/ls/click?upn=one)

      F Powered by  ![Ledgerly](https://images.ledgerly.example/logo.png)

      F [Kundenbereich](http://link.ledgerly.example/ls/click?upn=two)

      F [Rechnungskontakt bearbeiten](http://link.ledgerly.example/ls/click?upn=three)

      F Ledgerly SAS, 9 rue des Lilas, 75009. Paris, Frankreich

      F Ledgerly SAS (Unternehmensregisternummer 000 000 000, R.C.S. PARIS), Stammkapital 1.000.000 EUR, ist als Zahlungsinstitut von der französischen Aufsicht zugelassen.

      F Diese Nachricht betrifft Ihr Ledgerly-Konto und ist keine Werbung. Mehr zu Ledgerly und den Bedingungen unter [Ledgerly.example](http://link.ledgerly.example/ls/click?upn=four).

    `,
    scenario:
      "a company footer without sign-off: of a powered-by logo, link rows, an address and register prose is a signature",
    source: "anonymised",
  },
];

const realMailBOfACompanyManaging: SectionCase[] = [
  {
    from: "office@lindqvist.example",
    id: "real-mail-b-of-a-company-managing-director-tax-and",
    lang: "de",
    rows: rows`
      M # Monthly summary

      M Hi Mara,

      M for last month

      M Year: 2031${br}
      M  Month: 2${br}
      M  Logged hours: 0${br}

      M ## About these numbers

      T All figures are unrounded.

      M ­

      F Lindqvist Studio Gmbh${br}
      F Geschäftsführer Ole Lindqvist${br}
      F Hafenweg 3${br}
      F 12345 Northport

      F Steuernummer: 000/0000/0000${br}
      F Umsatzsteuer ID: DE000000000${br}
      F Amtsgericht Northport - HRB 000000${br}
      F AGB: lindqvist. example/AGB

      F Diese E-Mail ging an billing@lindqvist.example

      F [![](https://t.mailer.example/im/abc.png)](https://t.mailer.example/tr/cl/xyz)

    `,
    scenario:
      "a company footer without sign-off: of a company, managing director, tax and register rows (Amtsgericht) is a signature",
    source: "anonymised",
  },
];

const realMailBOfACompanyManagingB: SectionCase[] = [
  {
    from: "office@lindqvist.example",
    id: "real-mail-b-of-a-company-managing-director-tax-and-2",
    lang: "de",
    rows: rows`
      M # Monthly summary

      M Hi Mara,

      M for last month

      M Year: 2031${br}
      M  Month: 2${br}
      M  Logged hours: 0${br}

      M ## About these numbers

      T All figures are unrounded.

      M ­

      F Lindqvist Studio Gmbh${br}
      F Geschäftsführer Ole Lindqvist${br}
      F Hafenweg 3${br}
      F 12345 Northport

      F Steuernummer: 000/0000/0000${br}
      F Umsatzsteuer ID: DE000000000${br}
      F Amstgericht Northport - HRB 000000${br}
      F AGB: lindqvist. example/AGB

      F Diese E-Mail ging an billing@lindqvist.example

      F [![](https://t.mailer.example/im/abc.png)](https://t.mailer.example/tr/cl/xyz)

    `,
    scenario:
      "a company footer without sign-off: of a company, managing director, tax and register rows (Amstgericht) is a signature",
    source: "anonymised",
  },
];

const realMailBIsASignature: SectionCase[] = [
  {
    from: "help@payhub.example",
    id: "real-mail-b-is-a-signature",
    lang: "de",
    rows: rows`
      M ![](https://payhub.example/icon.png)

      M ### Rechnung für Ihren Starter-Plan

      M Rechnung Nr. 000-111

      M Betrag

      M 9,00 €

      M [Rechnung öffnen](https://my.payhub.example/receipt/000-111)

      T Der Plan läuft automatisch weiter, wenn Sie ihn nicht bis **3. April 2031** beenden.

      M ---

      T Fragen? Schreiben Sie uns über [payhub.example](https://payhub.example?h=abc) oder per Antwort auf diese [E-Mail](mailto:help@payhub.example?subject=Re:%20Rechnung).

      M ---

      T Ab 1. April 2031 gelten neue Bedingungen, Einzelheiten [hier](https://www.payhub.example/legal/terms).

      F Mit freundlichen Grüßen,

      F Northwind Analytics

      F ![logo](https://cdn.payhub.example/logo-light.png)

      F Payhub Market Ltd, 1 Mill Road, London, EC1A 1AA

      F © 2031 Payhub. All rights reserved.

      F 000-111

    `,
    scenario:
      "a sign-off followed by a brand, a logo and a company address: is a signature",
    source: "anonymised",
  },
];

const realMailBIsASignatureFrom: SectionCase[] = [
  {
    from: "donotreply@hostwerk.example",
    id: "real-mail-b-is-a-signature-from-the-sign-off-to",
    lang: "de",
    rows: [
      ["M", "Guten Tag Mara Lind,  "],
      [
        "T",
        "die Domain lind-atelier.example liegt jetzt bei einem anderen Anbieter; unser Vertrag dafür ist beendet.  ",
      ],
      [
        "T",
        "Noch offene Punkte? Unter <https://www.hostwerk.example/hilfe> oder +49 30 555 0100 hilft unser Support.  ",
      ],
      ["F", "Mit freundlichen Grüßen  "],
      ["F", "Ihr Hostwerk Team  "],
      ["F", "\\---------------------------------------------------------  "],
      ["F", "Hostwerk GmbH  "],
      ["F", "Geschäftsführer:  "],
      ["F", "\\- Tilo Brandt  "],
      ["F", "\\- Ines Kober  "],
      ["F", "Am Kanal 4  "],
      ["F", "D-12345 Northport  "],
      ["F", "Telefon: +49 30 555 0101  "],
      ["F", "Telefax: +49 30 555 0102  "],
      ["F", "Internet: <https://www.hostwerk.example>  "],
      ["F", "Kontaktformular: <https://hilfe.hostwerk.example/kontakt>  "],
      [
        "F",
        "Datenschutzerklärung: <https://www.hostwerk.example/datenschutz>  ",
      ],
      ["F", "USt.-IdNr.: DE000000000  "],
      ["F", "\\---------------------------------------------------------"],
    ],
    scenario:
      "a register footer in one hard-break paragraph: is a signature from the sign-off to the closing rule",
    source: "anonymised",
  },
];

const realMailBDoesNotEndAt: SectionCase[] = [
  {
    from: "donotreply@hostwerk.example",
    id: "real-mail-b-does-not-end-at-a-contact-form-or",
    lang: "de",
    rows: [
      ["M", "Guten Tag Mara Lind,  "],
      [
        "T",
        "die Domain lind-atelier.example liegt jetzt bei einem anderen Anbieter; unser Vertrag dafür ist beendet.  ",
      ],
      [
        "T",
        "Noch offene Punkte? Unter <https://www.hostwerk.example/hilfe> oder +49 30 555 0100 hilft unser Support.  ",
      ],
      ["F", "Mit freundlichen Grüßen  "],
      ["F", "Ihr Hostwerk Team  "],
      ["F", "\\---------------------------------------------------------  "],
      ["F", "Hostwerk GmbH  "],
      ["F", "Geschäftsführer: Tilo Brandt, Ines Kober  "],
      ["F", "Am Kanal 4  "],
      ["F", "D-12345 Northport  "],
      ["F", "Telefon: +49 30 555 0101  "],
      ["F", "Telefax: +49 30 555 0102  "],
      ["F", "Internet: <https://www.hostwerk.example>  "],
      ["F", "Kontaktformular: <https://hilfe.hostwerk.example/kontakt>  "],
      [
        "F",
        "Datenschutzerklärung: <https://www.hostwerk.example/datenschutz>  ",
      ],
      ["F", "USt.-IdNr.: DE000000000  "],
      ["F", "\\---------------------------------------------------------"],
    ],
    scenario:
      "a register footer in one hard-break paragraph: does not end at a contact-form or privacy-policy label row",
    source: "anonymised",
  },
];

const realMailBIncludesTheBoldName: SectionCase[] = [
  {
    from: "underwriting@kestrel-versicherung.example",
    id: "real-mail-b-includes-the-bold-name-and-title-above",
    lang: "de",
    rows: rows`
      M ![Kestrel Logo](https://cdn.kestrel.example/logo.png)

      M Sehr geehrte Damen und Herren,

      T beigefügt sind die Unterlagen für die jährliche Prüfung.

      T Für Rückfragen stehen wir Ihnen gern zur Verfügung.

      F **Lena Falk**

      F Vertragsverwaltung Gewerbe

      F Kestrel Deutschland

      F **E**

      F underwriting@kestrel-versicherung.example

      F **T**

      F 49 030555010199

      F [kestrel.example](https://click.kestrel.example/f/a/one) – [makler.kestrel.example](https://click.kestrel.example/f/a/two) - [social.example/kestrel](https://click.kestrel.example/f/a/three)

    `,
    scenario:
      "a card without sign-off: includes the bold name and title above split label and value rows",
    source: "anonymised",
  },
];

const realMailBHoldsTheBannerAnd: SectionCase[] = [
  {
    from: "underwriting@kestrel-versicherung.example",
    id: "real-mail-b-holds-the-banner-and-the-confidentiality-notice",
    lang: "de",
    rows: rows`
      M ![Kestrel Logo](https://cdn.kestrel.example/logo.png)

      M Sehr geehrte Damen und Herren,

      T beigefügt sind die Unterlagen für die jährliche Prüfung.

      T Für Rückfragen stehen wir Ihnen gern zur Verfügung.

      F **Lena Falk**

      F Vertragsverwaltung Gewerbe

      F Kestrel Deutschland

      F **E**

      F underwriting@kestrel-versicherung.example

      F **T**

      F 49 030555010199

      F [kestrel.example](https://click.kestrel.example/f/a/one) – [makler.kestrel.example](https://click.kestrel.example/f/a/two) - [social.example/kestrel](https://click.kestrel.example/f/a/three)

      F [![Banner](https://cdn.kestrel.example/banner.jpg)](https://click.kestrel.example/f/a/four)

      F Der Inhalt ist vertraulich und allein für die angeschriebene Person gedacht. Ging die Nachricht versehentlich an Sie, geben Sie bitte dem Absender Bescheid.

    `,
    scenario:
      "a card without sign-off: holds the banner and the confidentiality notice below it",
    source: "anonymised",
  },
];

const realMailBIsStillFoundWhen: SectionCase[] = [
  {
    from: "underwriting@kestrel-versicherung.example",
    id: "real-mail-b-is-still-found-when-company-information-follows",
    lang: "de",
    rows: rows`
      M ![Kestrel Logo](https://cdn.kestrel.example/logo.png)

      M Sehr geehrte Damen und Herren,

      T beigefügt sind die Unterlagen für die jährliche Prüfung.

      T Für Rückfragen stehen wir Ihnen gern zur Verfügung.

      F **Lena Falk**

      F Vertragsverwaltung Gewerbe

      F Kestrel Deutschland

      F **E**

      F underwriting@kestrel-versicherung.example

      F **T**

      F 49 030555010199

      F [kestrel.example](https://click.kestrel.example/f/a/one) – [makler.kestrel.example](https://click.kestrel.example/f/a/two) - [social.example/kestrel](https://click.kestrel.example/f/a/three)

      F [![Banner](https://cdn.kestrel.example/banner.jpg)](https://click.kestrel.example/f/a/four)

      F Der Inhalt ist vertraulich und allein für die angeschriebene Person gedacht. Ging die Nachricht versehentlich an Sie, geben Sie bitte dem Absender Bescheid.

      F Angaben zum Unternehmen

      F Die Kestrel SE ist ein zugelassener Versicherer mit Sitz in Northport.

      F Die Kestrel SE ist beim Amtsgericht Northport unter HRB 000000 eingetragen.

    `,
    scenario:
      "a card without sign-off: is still found when company information follows the notice",
    source: "anonymised",
  },
];

const realMailBJoinsTheCardBelow: SectionCase[] = [
  {
    from: "jonas.berg@quellwerk.example",
    id: "real-mail-b-joins-the-card-below-it-when-only",
    lang: "de",
    rows: [
      ["M", "Hi Mara, "],
      "",
      [
        "T",
        'könntet ihr die Rechnung für März bitte in zwei Teile trennen? Eine Position sollte "Kampagne" im Titel tragen.',
      ],
      "",
      ["F", "BG"],
      "",
      ["F", "Jonas "],
      "",
      ["F", "**  "],
      ["F", "Jonas Berg  "],
      ["F", "**Operations Manager"],
      "",
      ["F", "![](https://img.quellwerk.example/u/logo.png)"],
      "",
      ["F", "| jonas.berg@quellwerk.example  "],
      ["F", "|  |"],
      "",
      ["F", "**Quellwerk AG**  "],
      ["F", "Brunnenweg 5  "],
      ["F", "72000 Talstadt"],
      "",
      ["F", "Vorstand: Anna Feld  |  Tom Rau  "],
      "",
      [
        "F",
        "Register: Registergericht Talstadt  |  HRB 000000  |  USt-ID: DE000000000",
      ],
      "",
      ["Q", "---"],
      "",
      ["Q", "**Von:** Mara Lind &lt;mara@lind-atelier.example>  "],
      ["Q", "**Gesendet:** Freitag, 7. März 2031 18:25  "],
      ["Q", "**An:** Jonas Berg &lt;jonas.berg@quellwerk.example>  "],
      ["Q", "**Betreff:** Re: Abrechnung"],
      "",
      ["Q", "Hallo Jonas,"],
      "",
      ["Q", "welche Referenz meinst du genau?"],
      "",
      ["Q", "Viele Grüße  "],
      ["Q", " Mara Lind"],
      "",
    ],
    scenario:
      "without thread context, a sign-off above a bold-wrapped name and a logo: joins the card below it when only the sender is known",
    source: "anonymised",
  },
];

const quillfield = "nora.vale@quillfield.example";

const quillfieldCard = [
  "Best regards,",
  "Nora Vale",
  "Quillfield Ltd",
  "Phone: +44 20 7946 0811",
  quillfield,
];

const quillfieldNotice =
  "Our studio treats everything in this message as confidential. Quillfield may retain legal privilege over all attached drawings. If you have received it wrongly, please let us know at the studio and delete every copy. The drawings must stay private.";

const misdeliveryNotices = [
  "This email and any attachments are confidential and may be privileged. If you have received this email in error, please notify the sender and delete it.",
  "The information in this e-mail is confidential. If you are not the addressee, please delete it and inform the sender.",
  quillfieldNotice,
  "This email is confidential. If you received it by mistake, notify the sender and delete it. Please send time-sensitive correspondence by post as our email is not monitored for deadlines. Internet transmission is not guaranteed.",
  "This email is confidential. If you have received it by mistake, please notify the sender. Please transmit urgent notices by facsimile.",
  "This e-mail may contain confidential information. Should you have received this e-mail by mistake, please inform the sender.",
  "Niniejsza wiadomość jest poufna. Jeśli otrzymali ją Państwo przez pomyłkę, proszę powiadomić nadawcę i usunąć wiadomość.",
  "Diese Nachricht ist vertraulich. Falls Sie nicht der richtige Adressat sind oder diese Nachricht irrtümlich erhalten haben, löschen Sie sie bitte.",
];

const misdeliveries: SectionCase[] = misdeliveryNotices.map((notice, at) => ({
  from: quillfield,
  id: `misdelivery-notice-${at + 1}`,
  lang: "en",
  rows: [
    ["T", "The shipment arrived."],
    "",
    ...coded("H", quillfieldCard),
    "",
    ["H.position", notice],
  ],
  scenario: `a misdelivery notice follows a signed card as a position signature: ${notice}`,
}));

const quillfieldFooter = [
  "Viele Grüße",
  "Nora Vale",
  "T +49 30 5550 1411",
  "Technische Leiterin",
  "![Quillfield](cid:logo)",
  "Quillfield Werkzeuge GmbH & Co. KG",
  quillfieldNotice,
  "[Newsletter](https://quillfield.example/newsletter)",
  "-----------------------",
  "Amtsgericht Sonnental",
  "HRA 12345",
  "HRB 67890",
  "Geschäftsführer: Kai Lind",
];

const quillfieldMail = (text: string) =>
  ({
    author: "Nora Vale",
    body: [text, "", ...quillfieldFooter].join("\n"),
    from: quillfield,
  }) satisfies EarlierMail;

const quillfieldTexts = [
  "Die Lieferung ist da.",
  "Der Entwurf ist fertig.",
  "Wir treffen uns am Montag.",
];

const keptFooterRows = [13, 8, 8];

const recurringNotices: SectionCase[] = quillfieldTexts.map((text, at) => ({
  author: "Nora Vale",
  from: quillfield,
  id: `recurring-card-with-notice-${at + 1}`,
  lang: "de",
  later: quillfieldTexts.slice(at + 1).map(quillfieldMail),
  options: { from: quillfield },
  rows: [
    ["T", text],
    "",
    ...quillfieldFooter.map(
      (line, row) =>
        [row < (keptFooterRows[at] ?? 0) ? "F" : "H", line] satisfies Row
    ),
  ],
  scenario: `a notice between the company and newsletter keeps the whole recurring card together: mail ${at + 1}`,
  thread: quillfieldTexts.slice(0, at).map(quillfieldMail),
}));

const unrelatedRequests = [
  "This email is confidential. If you have received the old version, delete it.",
  "This email is confidential. If you are not available, please let us know by Friday.",
  "This email is confidential and intended only for the recipient. Please delete it after the audit.",
  "Confidentiality notice: This message is confidential and intended only for the recipient. Please send the draft to Alice instead.",
  "This email is confidential. If you received it by mistake, notify the sender and delete it. Please send the draft to Alice by post instead.",
  "This email is confidential. If you received it by mistake, please notify the sender. Please send the urgent invoice to Anna by fax.",
  "Please delete the outdated figures because this email is confidential and intended only for the person doing the audit.",
  "This email is confidential and intended only for the addressee. Please send the draft to Alice instead.",
  "This email is confidential: Tom is not the intended recipient, please resend the invoice to Anna.",
  "Ta informacja jest poufna, przeznaczona wyłącznie dla adresata. Proszę przesłać fakturę do Anny.",
];

const requestsBesideClauses: SectionCase[] = unrelatedRequests.flatMap(
  (line, at) =>
    [quillfield, undefined].map((from) => ({
      from,
      id: `request-beside-confidentiality-clause-${at + 1}${from ? "" : "-unknown-sender"}`,
      lang: "en",
      rows: [
        ["T", "The shipment arrived."],
        "",
        ...coded(from ? "H" : "F", quillfieldCard),
        "",
        ["T", line],
      ],
      scenario: `an unrelated request beside a confidentiality clause stays authored${from ? "" : " without a sender"}: ${line}`,
    }))
);

const harbor = "claire.bennett@harbor-works.example";

const harborCard = [
  "Best regards,",
  "Claire Bennett",
  "Harbor Works Ltd",
  "Phone: +1 202 555 0140",
  harbor,
];

const harborNotice =
  "This email is confidential and intended solely for the addressee. If you have received it in error, please delete it.";

const typedBeforeNotices: SectionCase[] = [
  "We can deliver the remaining parts in May.",
  "The updated drawings will be ready by Jan.",
  "Please send the signed invoice to Acme Inc.",
  "The inspector confirmed gate four is open.",
].map((sentence, at) => ({
  from: harbor,
  id: `typed-sentence-before-notice-${at + 1}`,
  lang: "en",
  rows: [
    ["M", "Hi team,"],
    "",
    ...coded("H", harborCard),
    "",
    ["T", sentence],
    "",
    ["M", harborNotice],
  ],
  scenario: `a typed sentence before a notice is never hidden: ${sentence}`,
}));

const warta = "marta.kowalczyk@zaklady-warta.example";

const wartaCard = [
  "Pozdrawiam,",
  "Marta Kowalczyk",
  "Zakłady Warta Sp. z o.o.",
  "Tel.: +48 58 555 0140",
  warta,
];

const huaming = "ming.lin@huaming-mfg.example";

const shortTypedLines: SectionCase[] = [
  ...[
    "Please send the confidential report to the intended recipient by noon.",
    "This file is confidential for the intended recipient.",
    "The privileged doc was sent in error.",
    "This email is confidential for the recipient, please confirm tomorrow morning.",
    "Confidential: for the recipient.",
  ].map(
    (line, at) =>
      ({
        from: harbor,
        id: `short-typed-line-en-${at + 1}`,
        lang: "en",
        rows: [
          ["M", "Hi team,"],
          "",
          ...coded("H", harborCard),
          "",
          [line.startsWith("Confidential:") ? "F" : "T", line],
        ],
        scenario: `a short typed line with disclaimer words stays visible: ${line}`,
      }) satisfies SectionCase
  ),
  ...[
    "Ta wiadomość jest poufna dla adresata.",
    "Plik poufny wysłany przez pomyłkę.",
    "Proszę wysłać poufny dokument do wskazanego adresata.",
  ].map(
    (line, at) =>
      ({
        from: warta,
        id: `short-typed-line-pl-${at + 1}`,
        lang: "pl",
        rows: [
          ["M", "Dzień dobry,"],
          "",
          ...coded("F", wartaCard),
          "",
          ["T", line],
        ],
        scenario: `a short typed line with disclaimer words stays visible: ${line}`,
      }) satisfies SectionCase
  ),
  ...[
    "机密信息请收件人确认。",
    "保密声明：收件人已确认。",
    "本邮件包含机密信息，请收件人确认后回复我们下一步安排。",
    "機密情報なので削除してください。",
    "このメールには機密情報が含まれていますので、削除してください。",
  ].map(
    (line, at) =>
      ({
        from: huaming,
        id: `short-typed-line-cjk-${at + 1}`,
        lang: "zh",
        rows: [
          ["M", "您好，图纸已上传。"],
          "",
          ...coded("H", [
            "顺祝商祺",
            "林明",
            "华明精密制造有限公司",
            "电话：+86 21 5550 1400",
            `邮箱：${huaming}`,
          ]),
          "",
          [line.startsWith("保密声明") ? "F" : "T", line],
        ],
        scenario: `a short typed line with disclaimer words stays visible: ${line}`,
      }) satisfies SectionCase
  ),
];

const fullDisclaimers: SectionCase[] = [
  {
    from: harbor,
    id: "full-disclaimer-en",
    lang: "en",
    rows: [
      ["T", "The shipment left this morning."],
      "",
      ...coded("H", [
        "Best regards,",
        "Claire Bennett",
        "Phone: +1 202 555 0140",
        harbor,
      ]),
      "",
      [
        "H",
        "This message is confidential and intended solely for the intended recipient. If you received this in error, please delete it.",
      ],
    ],
    scenario:
      "a full confidentiality disclaimer after a card still classifies as a signature",
  },
  {
    from: warta,
    id: "full-disclaimer-pl",
    lang: "pl",
    rows: [
      ["T", "Możemy przyjąć dostawę w czwartek rano."],
      "",
      ...coded("H", [
        "Pozdrawiam,",
        "Marta Kowalczyk",
        "Tel: +48 58 555 0140",
        warta,
      ]),
      "",
      [
        "H",
        "Nota prawna: Niniejsza wiadomość jest poufna, przeznaczona wyłącznie dla wskazanego adresata.",
      ],
    ],
    scenario:
      "a full Polish confidentiality disclaimer after a card still classifies as a signature",
  },
];

const legalSuffixCards: SectionCase[] = [
  {
    from: warta,
    id: "legal-suffix-polish-company",
    lang: "pl",
    rows: [
      ["T", "Rysunki są gotowe w katalogu wspólnym."],
      "",
      ...coded("F", [
        "Pozdrawiam,",
        "Marta Kowalczyk",
        "Kierownik Projektu",
        "Zakłady Warta Sp. z o.o.",
        "Tel.: +48 58 555 0140",
        warta,
        "https://www.zaklady-warta.example",
      ]),
    ],
    scenario:
      "an explicit dotted legal suffix (Sp. z o.o.) does not veto a company card",
  },
  {
    from: "giulia.conti@officine-varo.example",
    id: "legal-suffix-italian-company",
    lang: "it",
    rows: [
      ["T", "I disegni aggiornati sono nella cartella condivisa."],
      "",
      ...coded("H", [
        "Cordiali saluti,",
        "Giulia Conti",
        "Officine Varo S.r.l.",
        "Tel: +39 02 5550 1400",
        "giulia.conti@officine-varo.example",
      ]),
    ],
    scenario:
      "an explicit dotted legal suffix (S.r.l.) does not veto a company card",
  },
  {
    from: "sofia.navarro@talleres-brisa.example",
    id: "register-row-and-shared-mailbox",
    lang: "es",
    rows: [
      ["T", "Adjunto el albarán revisado."],
      "",
      ...coded("H", [
        "Saludos cordiales,",
        "Sofía Navarro",
        "Talleres Brisa S.L.",
        "Tel: +34 91 555 0140",
        "info@talleres-brisa.example",
        "CIF: B12345678 · Domicilio social: Calle del Puerto 22, 28014 Villaclara",
      ]),
    ],
    scenario:
      "register rows, CIF tax labels and own-domain shared mailboxes join cards",
  },
];

const cjkCards: SectionCase[] = [
  {
    author: "林明",
    from: huaming,
    id: "cjk-card-chinese",
    lang: "zh",
    rows: [
      ["T", "图纸已经上传到共享目录，请查收。"],
      "",
      ...coded("H", [
        "顺祝商祺",
        "林明",
        "工程经理 | 华明精密制造有限公司",
        "电话：+86 21 5550 1400",
        `邮箱：${huaming}`,
        "https://www.huaming-mfg.example",
      ]),
      "",
      ["H", "保密声明：本邮件仅限指定收件人阅读，如误收请立即删除。"],
    ],
    scenario:
      "a two-character Chinese sender name and contact labels join the card",
    thread: [],
  },
  {
    author: "佐藤 健二",
    from: "kenji.sato@shiomi-seiki.example",
    id: "cjk-card-japanese",
    lang: "ja",
    rows: [
      ["T", "Please review the drawings for Hall B by Friday."],
      "",
      ...coded("F", [
        "佐藤 健二",
        "汐見精機株式会社 技術営業部",
        "〒100-0001 東京都港区汐見 1-2-3",
        "電話：+81 3 5550 1400",
        "メール：kenji.sato@shiomi-seiki.example",
        "https://www.shiomi-seiki.example",
      ]),
      "",
      [
        "F",
        "機密保持に関する注意事項：本メールは名宛人のみを対象とした機密情報を含んでいます。",
      ],
    ],
    scenario: "a Japanese postal mark joins the card that keeps its text",
    thread: [],
  },
  {
    from: "hannah.weber@nordlicht-werk.example",
    id: "address-heading-keeps-typed-address",
    lang: "de",
    rows: [
      ["T", "Bitte verwenden Sie für die nächste Rechnung folgende Anschrift."],
      "",
      ...coded("T", [
        "Rechnungsadresse",
        "Nordlicht Werk GmbH",
        "Hafenweg 14",
        "20457 Meerstadt",
        "Tel: +49 40 5550 1400",
        "buchhaltung@nordlicht-werk.example",
      ]),
    ],
    scenario:
      "a standalone address heading keeps the typed address in the message",
  },
  {
    author: "Claire Bennett",
    from: harbor,
    id: "small-logo-above-sender",
    lang: "en",
    rows: [
      ["T", "The calibration check passed."],
      "",
      ...coded("F", [
        "BR",
        "![logo](cid:logo-small)",
        "Claire Bennett",
        "Harbor Works Ltd",
        "Phone: +1 202 555 0140",
        harbor,
      ]),
    ],
    scenario:
      "a small logo above the sender name and an abbreviated sign-off fold without hiding text",
    thread: [],
  },
  {
    id: "mobile-sign-off",
    lang: "pl",
    rows: [
      ["T", "Potwierdzam odbiór w czwartek."],
      "",
      ["H", "Wysłane z mojego iPhone'a"],
    ],
    scenario: "a mobile sign-off below a typed line is a signature",
  },
];

const confidentialityInstructions: SectionCase[] = [
  "This information is confidential, delete it after the audit.",
  "Please keep this message confidential and delete it once you have saved the figures.",
  "The contents of this email are confidential, so please delete it after reading.",
  "This transmission is privileged, notify the sender team before sharing it with anyone.",
  "Niniejsza korespondencja jest poufna, kopiowanie rysunków jest zabronione do końca przetargu.",
  "本郵件機密內容僅限收件人，請立即刪除舊檔案並重新上傳到伺服器。",
  "このメールは機密保持のため、確認後直ちに削除してください。明日の会議で説明します。",
].flatMap((line, at) =>
  [quillfield, undefined].map((from) => ({
    from,
    id: `confidentiality-instruction-${at + 1}${from ? "" : "-unknown-sender"}`,
    lang: "en",
    rows: [
      ["M", "Hi team,"],
      "",
      ...coded(from ? "H" : "F", ["Best regards", ...quillfieldCard.slice(1)]),
      "",
      ["T", line],
    ],
    scenario: `a confidentiality instruction after a card without a misdelivery clause is never hidden${from ? "" : " without a sender"}: ${line}`,
  }))
);

const wartaCardShort = [
  "Pozdrawiam,",
  "Marta Kowalczyk",
  "Zakłady Warta Sp. z o.o.",
  "Tel.: +48 58 555 0140",
  warta,
];

const recurringPolishCard: SectionCase[] = [
  {
    author: "Marta Kowalczyk",
    from: warta,
    id: "recurring-card-keeps-reply",
    lang: "pl",
    options: { from: warta },
    rows: [
      ["T", "Zaktualizowałam wymiary w drugim arkuszu."],
      "",
      ...coded("H", wartaCardShort),
    ],
    scenario: "a recurring thread signature keeps the authored text visible",
    thread: [
      {
        author: "Marta Kowalczyk",
        body: [
          "Pierwsza wersja rysunku jest gotowa.",
          "",
          ...wartaCardShort,
        ].join("\n"),
        from: warta,
        id: "m1",
      },
    ],
    current: { id: "m2" },
  },
];

const dividerHeadings: SectionCase[] = [
  ["nachtrag", "Nachtrag"],
  ["update", "Update"],
  ["punkt", "Punkt 2"],
  ["zweitens", "Zweitens"],
  ["option", "Option B"],
  ["edit", "Edit"],
].map(([key, heading]) => ({
  from: "anna@quarry.example",
  id: `bare-divider-${key}-from-sender`,
  lang: "de",
  rows: rows`
    M Hallo Pip,

    T der Termin am Freitag passt.
    M --
    M ${heading}
    T Die Lieferung verschiebt sich auf KW 3.

    F Viele Grüße
    F Anna
  `,
  scenario: `a bare -- above "${heading}" and a typed sentence stays message, also from the sender`,
}));

const dividerCards: SectionCase[] = [
  {
    id: "bare-divider-blank-row-and-heading-colon",
    lang: "de",
    rows: rows`
      M Hallo Pip,

      T der Termin am Freitag passt.

      M --

      M Nachtrag:
      T Die Lieferung verschiebt sich auf KW 3.
    `,
    scenario:
      "a bare -- with a blank row and a heading with a colon below stays message",
  },
  {
    id: "bare-divider-card-element-keeps-delimiter",
    lang: "de",
    rows: rows`
      M Hallo Pip,

      T der Termin passt.
      H --
      H Anna Kern
      H Tel. +49 30 555 0100
      T Die Lieferung verschiebt sich auf KW 3.
    `,
    scenario:
      "a card element between a bare -- and a typed row keeps the delimiter",
  },
  {
    from: "anna.kern@quarry.example",
    id: "bare-divider-sender-name-keeps-delimiter",
    lang: "de",
    rows: rows`
      M Hallo Pip,

      T der Termin passt.
      H --
      H Anna Kern
      T Die Lieferung verschiebt sich auf KW 3.
    `,
    scenario:
      "the sender's name between a bare -- and a typed row keeps the delimiter",
  },
  {
    id: "bare-divider-unknown-name-stays-message",
    lang: "de",
    rows: rows`
      M Hallo Pip,

      T der Termin passt.
      M --
      M Anna Kern
      T Die Lieferung verschiebt sich auf KW 3.
    `,
    scenario:
      "a name between a bare -- and a typed row stays message without the sender's mailbox",
  },
];

const annaEarlier = (body: string) =>
  [
    { author: "Anna Kern", body, from: "anna.kern@quarry.example" },
    {
      author: "Pip Ward",
      body: "Danke, kommt.\n\nPip",
      from: "pip.ward@harbor.example",
    },
  ] satisfies EarlierMail[];

const wishEarlier =
  "Hallo Pip,\n\nIch schicke die Unterlagen morgen.\n\nViele Grüße\nGute Besserung";

const repeatedWishes: SectionCase[] = [
  [
    "folded-in-text",
    "Hallo Pip,\n\nGute Besserung\n\nIch schicke die Unterlagen morgen.\n\nViele Grüße\nAnna",
    "the earlier mail holds the row only in its text",
  ],
  [
    "folded-above-ps",
    "Hallo Pip,\n\nViele Grüße\nGute Besserung\n\nPS: Die Unterlagen kommen morgen.",
    "the earlier mail goes on below the same rows",
  ],
].map(([key, body, why]) => ({
  author: "Anna Kern",
  from: "anna.kern@quarry.example",
  id: `repeated-wish-${key}`,
  lang: "de",
  rows: rows`
    M Unterlagen anbei.

    F Viele Grüße
    F Gute Besserung
  `,
  scenario: `a wish below the sign-off that an earlier mail showed is folded when ${why}`,
  thread: annaEarlier(body),
}));

const hiddenWishes: SectionCase[] = [
  ["at-end", ""],
  ["above-card", "\n\n-- \nAnna Kern\nTel. +49 30 555 0100"],
  [
    "above-history",
    "\n\nAm 3. März 2025 schrieb Pip Ward <pip.ward@harbor.example>:\n> Wie geht es?",
  ],
].map(([key, tail]) => ({
  author: "Anna Kern",
  from: "anna.kern@quarry.example",
  id: `repeated-wish-hidden-${key}`,
  lang: "de",
  rows: [
    ["M", "Unterlagen anbei."],
    "",
    ["H", "Viele Grüße"],
    ["H", "Gute Besserung", { limit: "known-limits" }],
  ],
  scenario:
    "a wish below the sign-off is hidden when the sender's earlier mail ended its text with the same rows",
  thread: annaEarlier(`${wishEarlier}${tail}`),
}));

const offerHead = rows`
  M Hallo Anna,

  T anbei das Angebot.

`;

const offerCard = (code: Code) => rows`
  ${code} Mit freundlichen Grüßen

  ${code} Kai Berger
  ${code} Vertrieb
  ${code} Tel. +49 30 123456
  ${code} kai.berger@acme.example
  ${code} www.acme.example

`;

const offerFooter = (code: Code) => rows`
  ${code} ACME GmbH
  ${code} Hauptstr. 1
  ${code} 12345 Northport

  ${code} Geschäftsführer: Dr. Henrik Paulsen
  ${code} Amtsgericht Northport HRB 12345
`;

const addressHeadingsWithoutMailbox: SectionCase[] = [
  ["anschrift", "Anschrift:"],
  ["adresse", "Adresse:"],
  ["address", "Address:"],
  ["postal", "Postal address:"],
].map(([key, heading]) => ({
  id: `address-heading-${key}-without-mailbox`,
  lang: "de",
  rows: [...offerHead, ...offerCard("H"), ["H", heading], ...offerFooter("H")],
  scenario: `"${heading}" below a card keeps the footer in the signature without the sender's mailbox`,
}));

const typedAddressHeadings: SectionCase[] = [
  "Lieferadresse:",
  "Versandadresse:",
  "Abholadresse:",
  "Rechnungsadresse:",
  "Treffpunkt:",
  "Delivery address:",
  "Shipping address:",
  "Billing address:",
  "Meeting point:",
  "Venue:",
].flatMap((heading) => {
  const key = heading.slice(0, -1).toLowerCase().replaceAll(" ", "-");

  const item = (code: Code) =>
    ({
      id: `typed-heading-${key}${code === "H" ? "-from-sender" : ""}`,
      lang: "de",
      rows: [
        ...offerHead,
        ...offerCard(code),
        ["M", heading],
        ...offerFooter("M"),
      ],
      scenario: `"${heading}" typed below a card stays message with the address below it`,
    }) satisfies SectionCase;

  return [item("F"), { ...item("H"), from: "kai.berger@acme.example" }];
});

const replyHead = rows`
  M Hallo Anna,

  T danke für die Rückfrage.

`;

const kaiCard = rows`
  F Kai Berger
  F Vertrieb
  F ACME GmbH
  F Tel. +49 30 123456
  F kai@acme.example
`;

const kaiOffer = (closing: string) => ({
  author: "Kai Berger",
  body: `Hallo Anna,\n\nanbei das Angebot.\n\n${closing}Kai Berger\nVertrieb\nACME GmbH\nTel. +49 30 123456\nkai@acme.example`,
  from: "kai@acme.example",
});

const offerThreads = [
  ["", undefined],
  ["-earlier-delimited", "-- \n"],
  ["-earlier-sign-off", "Viele Grüße\n\n"],
  ["-earlier-card", ""],
] as const;

const blankIf = (gap: boolean) => (gap ? [""] : []) satisfies Row[];

const heldByTypedText = new Set([
  "typed-above-mailbox-card-abgelehnt",
  "typed-above-mailbox-card-abgelehnt-tight",
  "typed-above-mailbox-card-approved",
  "typed-above-mailbox-card-lager-ost",
]);

const typedAboveMailboxCard: SectionCase[] = [
  ["abgelehnt", "Abgelehnt"],
  ["approved", "Approved"],
  ["lager-ost", "Lager Ost"],
  ["option-a", "Option A"],
]
  .flatMap(([key, typed]) =>
    [true, false].flatMap((gap) =>
      offerThreads.map(
        ([suffix, closing]) =>
          ({
            from: "kai@acme.example",
            id: `typed-above-mailbox-card-${key}${gap ? "" : "-tight"}${suffix}`,
            lang: "de",
            rows: [...replyHead, ["M", typed], ...blankIf(gap), ...kaiCard],
            scenario: `"${typed}" typed above a card that the sender's mailbox confirms stays typed`,
            ...(closing !== undefined && {
              author: "Kai Berger",
              thread: [
                kaiOffer(closing),
                {
                  author: "Anna Kern",
                  body: "Ist der Preis fix?\n\nAnna",
                  from: "anna@quarry.example",
                },
              ],
            }),
          }) satisfies SectionCase
      )
    )
  )
  .filter(({ id }) => !heldByTypedText.has(id));

const kitCard = [
  ["M", "Danke, passt."],
  "",
  ["H", "-- "],
  ["H", "Kit Moss"],
  ["H", "Harbor Valves Ltd"],
  ["H", "Tel. +49 40 555 0199"],
  ["H", "kit.moss@harbor.example"],
] satisfies Row[];

const shortNotices: SectionCase[] = [
  "Diese E-Mail kann vertrauliche Informationen enthalten.",
  "Diese Nachricht ist vertraulich.",
  "This e-mail may contain confidential information.",
  "This message is intended only for the addressee.",
].flatMap((notice, at) =>
  [true, false].map((gap) => ({
    id: `short-notice-below-delimited-card-${at + 1}${gap ? "" : "-tight"}`,
    lang: "de",
    rows: [...kitCard, ...blankIf(gap), ["F", notice]],
    scenario: `"${notice}" below a delimited card is folded with it`,
  }))
);

const typedConfidentialLines: SectionCase[] = [
  "Diese E-Mail ist vertraulich, bitte nicht an Herrn Weber weiterleiten.",
  "Ich habe die vertraulichen Unterlagen angehängt.",
  "This message is confidential, can you confirm you received it?",
].map((line, at) => ({
  id: `typed-confidential-line-below-delimited-card-${at + 1}`,
  lang: "de",
  rows: [...kitCard, "", ["T", line]] satisfies Row[],
  scenario: `"${line}" below a delimited card stays typed`,
}));

const roleFields: SectionCase[] = [
  ["department-de", "Abteilung: Vertrieb"],
  ["position", "Position: Head of Sales"],
  ["office", "Büro: Hauptstr. 1, 12345 Northport"],
  ["department", "Department: Sales"],
].flatMap(([key, field]) => {
  const item = {
    id: `role-field-below-bare-divider-${key}`,
    lang: "de",
    rows: rows`
      M Danke, passt.

      H --
      H ${field}
      H Kai Berger
      H ACME GmbH
      H Tel. +49 30 123456
      H kai@acme.example
    `,
    scenario: `"${field}" below a bare -- starts the card`,
  };

  return [
    item,
    { ...item, from: "kai@acme.example", id: `${item.id}-from-sender` },
  ];
});

const typedFields: SectionCase[] = [
  ["delivery", "M", "Lieferung: Donnerstag"],
  ["status", "M", "Status: erledigt"],
  ["position-sentence", "T", "Position: noch offen, ich melde mich."],
].map(([key, code, field]) => ({
  id: `typed-field-below-bare-divider-${key}`,
  lang: "de",
  rows: rows`
    M Danke, passt.

    M --
    ${code} ${field}

    F Viele Grüße
    F Kai
  `,
  scenario: `"${field}" below a bare -- stays typed`,
}));

const leneLines = [
  `Viele Grüße${br}`,
  "Lene",
  "",
  "**Coaching I Mediation I Supervision**",
  "",
  "Systemische Beratung",
  "",
  `Dipl.-Psych. (Organisationspsychologie)${br}`,
  "Mediatorin und -supervisorin (BM)",
  "",
  "<https://www.lene-voss.example>",
  "",
  "![](https://cdn.lene-voss.example/logo.png)",
];

const leneHead = rows`
  M Hallo Pip,

  M danke, passt.

`;

const addresseeNoticeDe =
  "Diese E-Mail richtet sich allein an den darin bezeichneten Adressaten. Jede Form des Lesens, Speicherns, Kopierens oder Weitergebens ist unberechtigten Dritten verboten. Falls Sie nicht der genannte Adressat sind, geben Sie dem Absender bitte kurz Bescheid und löschen Sie danach die Nachricht samt Anhängen.";

const leneNotices = [
  ["german", "the German notice", [addresseeNoticeDe]],
  [
    "paraphrased",
    "the paraphrased German notice",
    [
      "Diese Nachricht richtet sich nur an den genannten Empfänger. Die Weitergabe an unbefugte Dritte ist nicht gestattet. Falls Sie nicht der Empfänger dieser Nachricht sind, löschen Sie sie bitte.",
    ],
  ],
  [
    "english",
    "the English notice",
    [
      "This e-mail is intended only for the named recipient and nobody else. Unauthorised third parties must not disclose, publish, copy or pass on any of its content. If you are not the recipient, please notify us and erase every copy you hold.",
    ],
  ],
  [
    "german-wrapped",
    "the German notice wrapped by the client",
    [
      "Diese E-Mail richtet sich allein an den darin bezeichneten",
      "Adressaten. Jede Form des Lesens, Speicherns, Kopierens oder",
      "Weitergebens ist unberechtigten Dritten verboten. Falls Sie nicht",
      "der genannte Adressat sind, geben Sie dem Absender bitte kurz",
      "Bescheid und löschen Sie danach die Nachricht samt Anhängen.",
    ],
  ],
  [
    "paraphrased-wrapped",
    "the paraphrased German notice wrapped by the client",
    [
      "Diese Nachricht richtet sich nur an den genannten Empfänger. Die",
      "Weitergabe an unbefugte Dritte ist nicht gestattet. Falls Sie nicht der",
      "Empfänger dieser Nachricht sind, löschen Sie sie bitte.",
    ],
  ],
  [
    "english-wrapped",
    "the English notice wrapped by the client",
    [
      "This e-mail is intended only for the named recipient and nobody",
      "else. Unauthorised third parties must not disclose, publish, copy",
      "or pass on any of its content. If you are not the recipient,",
      "please notify us and erase every copy you hold.",
    ],
  ],
] as const;

const leneNoticeCards: SectionCase[] = leneNotices.map(
  ([key, what, notice]) => ({
    from: "lv@lene-voss.example",
    id: `addressee-notice-below-tagline-card-${key}`,
    lang: "de",
    rows: [...leneHead, ...coded("F", [...leneLines, "", ...notice])],
    scenario: `an addressee notice that never says confidential below a tagline card: ${what} joins the card`,
  })
);

const leneThread = [
  {
    author: "Lene Voss",
    body: [
      "Hallo Pip,",
      "",
      "anbei die Folien.",
      "",
      ...leneLines,
      "",
      addresseeNoticeDe,
    ].join("\n"),
    from: "lv@lene-voss.example",
  },
  {
    author: "Pip Ward",
    body: "Hallo Lene,\n\ndanke!\n\nPip",
    from: "pip.ward@harbor.example",
  },
];

const leneRepeats: SectionCase[] = [
  {
    author: "Lene Voss",
    from: "lv@lene-voss.example",
    id: "addressee-notice-repeated-by-every-mail",
    lang: "de",
    rows: [
      ["M", "Hallo Pip,"],
      "",
      ["M", "bis Donnerstag."],
      "",
      ...coded("H", [...leneLines, "", addresseeNoticeDe]),
    ],
    scenario:
      "an addressee notice repeated by every mail of the sender joins the card",
    thread: leneThread,
  },
  {
    author: "Lene Voss",
    from: "lv@lene-voss.example",
    id: "addressee-notice-repeated-sentence-typed-below",
    lang: "de",
    rows: [
      ["M", "Hallo Pip,"],
      "",
      ["M", "bis Donnerstag."],
      "",
      ...coded("F", [...leneLines, "", addresseeNoticeDe]),
      "",
      ["T", "Die Folien für Donnerstag schicke ich dir morgen noch."],
    ],
    scenario:
      "a sentence typed below the repeated addressee notice stays message",
    thread: leneThread,
  },
];

const leneShownCard = codedLines(leneLines.join("\n"), "M M M M M T M M");

const typedBelowLeneCard: SectionCase[] = [
  "Die Folien für Donnerstag schicke ich dir morgen früh noch einmal zu.",
  "Diese E-Mail enthält die Zugangsdaten, gib sie bitte nicht an unbefugte Dritte weiter.",
  "Die Präsentation ist nur für den internen Empfängerkreis bestimmt, unberechtigte Dritte sollen sie nicht sehen.",
  "Sind Sie nicht der Adressat, geben Sie die Mail bitte an Frau Brandt weiter.",
  "Please keep this e-mail away from unauthorised third parties, it is intended solely for the named addressee.",
].flatMap((typed, at) => {
  const id = `typed-below-tagline-card-${at + 1}`;
  const scenario = `"${typed}" typed below a tagline card stays message`;
  const typedRow = ["T", typed] satisfies Row;

  return [
    {
      id,
      lang: "de",
      rows: [...leneHead, ...leneShownCard, "", typedRow],
      scenario,
    },
    {
      from: "lv@lene-voss.example",
      id: `${id}-from-sender`,
      lang: "de",
      rows: [...leneHead, ...leneShownCard, "", typedRow],
      scenario,
    },
    {
      id: `${id}-below-notice`,
      lang: "de",
      rows: [
        ...leneHead,
        ...leneShownCard,
        "",
        ["T", addresseeNoticeDe],
        "",
        typedRow,
      ],
      scenario,
    },
    {
      from: "lv@lene-voss.example",
      id: `${id}-below-notice-from-sender`,
      lang: "de",
      rows: [
        ...leneHead,
        ...coded("F", [...leneLines, "", addresseeNoticeDe]),
        "",
        typedRow,
      ],
      scenario,
    },
  ] satisfies SectionCase[];
});

const suspensionTitles: SectionCase[] = [
  "Konfliktberaterin und -trainerin",
  "Projektberaterin und -leiterin (Planung)",
  "Mediatorin und -supervisorin (BM)",
].map((title, at) => ({
  from: "lv@lene-voss.example",
  id: `suspension-hyphen-title-in-tagline-card-${at + 1}`,
  lang: "de",
  rows: rows`
    M Hallo Pip,

    M danke, passt.

    F Viele Grüße${br}
    F Lene

    F **Coaching I Mediation I Supervision**

    F ${title}

    F <https://www.lene-voss.example>

  `,
  scenario: `"${title}" with a suspension hyphen is a row of the tagline card`,
}));

const suspensionRequest: SectionCase[] = [
  {
    from: "lv@lene-voss.example",
    id: "suspension-hyphen-request-below-card",
    lang: "de",
    rows: rows`
      M Hallo Pip,

      M danke, passt.

      M Viele Grüße${br}
      M Lene

      M **Coaching I Mediation I Supervision**

      M Konfliktberaterin und -trainerin

      M <https://www.lene-voss.example>

      T Bitte plane die Vor- und -nachbereitung mit ein.
    `,
    scenario:
      "a request with a suspension hyphen typed below a tagline card stays message",
  },
];

const mailboxCardNames: SectionCase[] = [
  {
    from: "kai@acme.example",
    id: "mailbox-card-first-name-above-joins",
    lang: "de",
    rows: [...replyHead, ["F", "Kai"], "", ...kaiCard],
    scenario:
      "the sender's first name above a card that the sender's mailbox confirms joins it",
  },
  {
    from: "kai@acme.example",
    id: "mailbox-card-own-name-row-stays",
    lang: "de",
    rows: [...replyHead, ...kaiCard],
    scenario:
      "the name row of a card that the sender's mailbox confirms stays in it",
  },
];

const knownCardGaps: SectionCase[] = [
  {
    from: "kai.berger@acme.example",
    gap: {
      note: "Between the contact rows of a delimited card the sentence is hidden with the card; below them it stays visible as layout. Same without From.",
      wanted: ["M", "T", "S", "S", "S", "S", "F", "S"],
    },
    id: "gap-a-short-disclaimer-between-delimited-rows",
    lang: "de",
    rows: [
      ["M", "Hallo Frau Lind,"],
      "",
      ["M", "anbei das Angebot für die Wartung."],
      "",
      ["H", "-- "],
      ["H", "Kai Berger"],
      ["H", "ACME GmbH"],
      ["H", "Tel. +49 30 1234567"],
      ["H", "Diese E-Mail kann vertrauliche Informationen enthalten."],
      ["H", "kai.berger@acme.example"],
    ],
    scenario:
      "a short confidentiality sentence between the contact rows of a delimited card is hidden",
  },
  {
    from: "kai.berger@acme.example",
    gap: {
      note: "A short confidentiality sentence between the contact rows of a signed card keeps the whole card as message; below the rows the card folds.",
      wanted: ["M", "T", "S", "S", "S", "S", "F", "S", "S"],
    },
    id: "gap-a-short-disclaimer-between-signed-rows",
    lang: "de",
    rows: [
      ["M", "Hallo Frau Lind,"],
      "",
      ["M", "anbei das Angebot für die Wartung."],
      "",
      ["M", "Viele Grüße"],
      ["M", "Kai Berger"],
      ["M", "ACME GmbH"],
      ["M", "Tel. +49 30 1234567"],
      ["M", "Diese E-Mail kann vertrauliche Informationen enthalten."],
      ["M", "kai.berger@acme.example"],
      ["M", "www.acme.example"],
    ],
    scenario:
      "the same sentence between the rows of a signed card keeps the whole card as message",
  },
  {
    from: "kai.berger@acme.example",
    gap: {
      note: "Register rows in the same place are folded; a disclaimer alone (DE or EN) is not. Same for a request, a first-person row or a sentence as the cut, and without From.",
      wanted: ["M", "T", "S", "S", "S", "S", "T", "S"],
    },
    id: "gap-a-delimited-disclaimer-below-cut",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["M", "anbei die Unterlagen."],
      "",
      ["H", "-- "],
      ["H", "Kai Berger"],
      ["H", "ACME GmbH"],
      ["H", "Tel. +49 30 1234567"],
      "",
      ["M", "Können Sie mir bis Freitag Bescheid geben?"],
      "",
      [
        "M",
        "Der Inhalt dieser E-Mail ist vertraulich. Wer sie irrtümlich bekommen hat, informiert bitte den Absender und löscht sie.",
      ],
    ],
    scenario:
      "a delimited card cut by a typed question: the disclaimer below stays message",
  },
  {
    from: "kai.berger@acme.example",
    gap: {
      note: "With a forwarded mail instead of the chat rows, its banner and header are folded and the disclaimer stays message.",
      wanted: ["M", "T", "S", "S", "S", "S", "M", "M", "S"],
    },
    id: "gap-a-delimited-pasted-text-disclaimer",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["M", "anbei der Verlauf aus dem Chat."],
      "",
      ["H", "-- "],
      ["H", "Kai Berger"],
      ["H", "ACME GmbH"],
      ["H", "Tel. +49 30 1234567"],
      "",
      ["M", "Tom Reed, 09:14: Die Ventile sind da."],
      ["M", "Ada Lind, 09:15: Super, danke."],
      "",
      [
        "M",
        "Der Inhalt dieser E-Mail ist vertraulich. Wer sie irrtümlich bekommen hat, informiert bitte den Absender und löscht sie.",
      ],
    ],
    scenario:
      "pasted text under a delimiter cut leaves the sender's disclaimer below it as message",
  },
  {
    from: "billing@birkenhost.example",
    gap: {
      note: "Mail #2 (suboptimal). Folds with `Your …`, with a one-word company (`Birkenhost`) or with the German `Ihr … Support-Team`. Same without From.",
      wanted: ["M", "T", "T", "S", "S", "S", "S", "S", "S", "S", "S"],
    },
    id: "gap-c-lowercase-team-line-two-word-company",
    lang: "en",
    rows: [
      ["M", "Dear Mr Reed,"],
      "",
      ["M", "please find attached your invoice RE-0001 as a PDF document."],
      "",
      [
        "M",
        "For further inquiries please contact us at support@birkenhost.example.",
      ],
      "",
      ["M", "Best Regards,"],
      "",
      ["M", "your Birken Host support team"],
      "",
      ["F", "Birken Host GmbH"],
      ["F", "Sandweg 12"],
      ["F", "12345 Northport"],
      ["F", "Tel.: +49 30 1234567"],
      ["F", "Email: support@birkenhost.example"],
      ["F", "URL: <https://birkenhost.example>"],
    ],
    scenario:
      "Best Regards and 'your <Company> support team' stay message when the company's two words form the domain",
  },
  {
    gap: {
      note: "Variant of a vendor invoice mail. Without From the card and register rows fold as layout, but the links to other sites and the wrapped disclaimer below them stay message. With the From of the footer's domain the whole footer folds.",
      wanted: [
        "M",
        "T",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
        "S",
      ],
    },
    id: "gap-c-register-footer-other-sites-no-from",
    lang: "en",
    rows: [
      ["M", "Dear Mr Reed,"],
      "",
      ["M", "please find attached your invoice RE-0001 as a PDF document."],
      "",
      ["F", "Best Regards,"],
      "",
      ["F", "Your Birkenhost support team"],
      "",
      ["F", "Birkenhost GmbH & Co. KG  "],
      ["F", "Sandweg 12  "],
      ["F", "12345 Northport"],
      "",
      ["F", "Tel.: +49 30 1234567  "],
      ["F", "Email: support@birkenhost.example  "],
      ["F", "URL: <https://birkenhost.example>"],
      "",
      ["F", "Register Court Northport HRA 12345  "],
      ["F", "VAT ID No.: DE000000000"],
      "",
      ["F", "More of our sites:  "],
      ["M", "Serverwiki: <http://www.serverwiki.example>  "],
      ["M", "Mailfibel: <http://www.mailfibel.example>"],
      "",
      ["M", "\\---------------------------------------"],
      "",
      [
        "M",
        "This e-mail may contain confidential and/or privileged information. If  ",
      ],
      [
        "M",
        "you are not the intended recipient (or have received this e-mail in  ",
      ],
      [
        "M",
        "error) please notify the sender immediately and delete this e-mail.",
      ],
    ],
    scenario:
      "no From: a register footer with links to other sites and a wrapped disclaimer stays message",
  },
  {
    from: "wera@wera-lind.example",
    gap: {
      note: "Mails #4 and #6 (suboptimal). The same paragraph with `vertrauliche Informationen` and `irrtümlich erhalten` is hidden with the card; without them it stays message, with or without the `Wir bitten Sie` request.",
      wanted: ["M", "T", "S", "S", "S", "S", "S", "S"],
    },
    id: "gap-c-addressee-disclaimer-without-confidential-word",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["M", "danke, passt."],
      "",
      ["H", "Viele Grüße"],
      ["H", "Wera Lind"],
      ["H", "Lind Training"],
      ["H", "Tel. +49 30 1234567"],
      ["H", "wera@wera-lind.example"],
      "",
      [
        "M",
        "Diese Nachricht richtet sich allein an die genannten Empfänger. Eine Weitergabe an andere Personen ist nicht erlaubt. Wenn Sie nicht zu den Empfängern gehören, melden Sie sich bitte beim Absender und entfernen Sie die Nachricht.",
      ],
    ],
    scenario:
      "a disclaimer that restricts the mail to its addressee but never says vertraulich stays message",
  },
];

const semanticCards: SectionCase[] = (() => {
  const mailbox = "mira@prism.example";

  const phone = "Phone: +1 (202) 555-0147";

  const site = "https://prism.example";

  const logo = "![Prism](cid:prism-mark)";

  const prose = "Die Messung am grünen Prisma ist abgeschlossen 🟢.";

  const card = [
    "Mira Linden",
    "Field Engineer",
    "Prism Supply Ltd",
    mailbox,
    phone,
    site,
  ];

  const history = "On Monday, Robin wrote:\n> Is the box ready?";

  const historyRows = coded("Q", history.split("\n"));

  const postalFooter = [
    logo,
    "**Nora Marsh**",
    "Coordinator",
    "**Cedar Workshop**",
    "Heather Lane 7",
    "48721 Fernwick",
    "Phone: +1 (202) 555-0134",
    "Website: [www.cedar.example](<https://www.cedar.example>)",
    "E-Mail: [Nora.Marsh@cedar.example](<mailto:Nora.Marsh@cedar.example>)",
    "Follow us:",
    "[Federated](<https://federated.example/cedar>) \\| [YouTube](<https://links.example/redirect/42>)",
  ].flatMap((line, at) => (at === 0 ? [line] : ["", line]));

  const postal = (footer: Code, lead: Code = footer) =>
    [
      ["T", "Is the sample ready?"],
      "",
      ["T", "Thank you\\!"],
      "",
      ...coded(lead, postalFooter.slice(0, 1)),
      ...coded(footer, postalFooter.slice(1)),
      "",
      ...historyRows,
    ] satisfies Row[];

  const address = "Harbour Lane 7 // 47321 Hazel Bay (West Dock)";

  const joinedFooter = [
    "Best regards,",
    "",
    "Mira",
    "",
    "**Orchid Glass**",
    "*Built for daylight.*",
    "**Mira Linden** // Workshop",
    address,
    `+1 (202) 555-0147 // ${mailbox} // ${site}`,
    "Registered office: Willow Quay",
    logo,
    "Please see our [Privacy Policy](https://prism.example/privacy).",
  ];

  const joinedOpening = ["Could you send the dimensions?", ""];

  const templateCard = [
    "Best regards,",
    "",
    "Mira",
    "",
    "**Orchid Glass**",
    "**Mira Linden** // Workshop",
    "Harbour Lane 7 // 47321 Hazel Bay (West Dock)",
    `+1 (202) 555-0147 // ${mailbox} // ${site}`,
    "Please see our [Privacy Policy](https://prism.example/privacy).",
  ];

  const personalCard = templateCard.slice(0, -1);

  const template = (
    id: string,
    tail: readonly Row[],
    footer: readonly string[],
    sentBefore = true
  ) => {
    const tailText = tail.map((row) => (row === "" ? "" : row[1])).join("\n");

    return {
      author: "Mira Linden",
      from: mailbox,
      id,
      lang: "mixed",
      rows: [
        ["M", "Could you send the dimensions?"],
        "",
        ...coded("H.none", footer),
        "",
        ...tail,
        "",
        ...historyRows,
      ],
      scenario: sentBefore
        ? "template paragraphs between a card and the history, sent before by the sender"
        : "a paragraph between a card and the history that the sender did not send before",
      thread: [
        {
          author: "Mira Linden",
          body: `Here are the samples.\n\n${sentBefore ? `${footer.join("\n")}\n\n${tailText}` : footer.join("\n")}`,
          from: mailbox,
          id: "earlier",
        },
      ],
    } satisfies SectionCase;
  };

  const footers = [
    ["company", templateCard],
    ["personal", personalCard],
  ] as const;

  const templateTails = [
    "\\#OffeneWerkstatt (OffeneWerkstatt) ist eine Aktion unseres Teams: Jeden ersten Freitag im Monat zeigen wir Gästen die Fertigung. Details unter [Offene Werkstatt](https://week.example/?utm_source=signature)",
    "\\#OffeneWerkstatt (OffeneWerkstatt) ist eine Aktion unseres Teams: Jeden ersten Freitag\nim Monat zeigen wir Gästen die Fertigung. Details unter [Offene Werkstatt](https://week.example/)",
    "**#CedarWeek** is our employee initiative for shorter meetings. Details at [Cedar Week](https://prism.example/week).",
    "Wir sind umgezogen! Ab dem 1. Januar finden Sie uns in der Lindenallee 5.\n\nAusgezeichnet als Familienfreundliches Unternehmen 2026",
    "Notre atelier est certifié ISO 9001. Plus d’informations sur [notre site](https://prism.example/iso).",
  ];

  const newTails = [
    "**#CedarWeek** is our employee initiative for shorter meetings. Details at [Cedar Week](https://prism.example/week).",
    "Die Lieferung an Lager 3 ist storniert, der Termin am Freitag entfällt.",
    "Wir benötigen die Unterlagen bis Freitag.",
    "We need the signed quote before Friday.",
    "Graag de offerte vóór vrijdag sturen naar ons kantoor.",
    "Vi chiedo di inviare il preventivo entro venerdì.",
    "Necesitamos la factura corregida antes del viernes.",
  ];

  const authoredTails = [
    "\\#CedarWeek Bitte melden Sie sich bis Freitag an.",
    "\\#CedarWeek Melden Sie sich bis Freitag an.",
    "\\#CedarWeek Kommen Sie am Freitag vorbei?",
    "\\#CedarWeek Kindly confirm the meeting.",
    "\\#Wichtig Die Lieferung muss spätestens am Freitag bei uns sein.",
    "Wir bitten um Rückmeldung bis Montag.",
    "\\#Reminder The invoice must reach accounting by Friday.",
    "\\#OffeneWerkstatt Schick mir einfach die Datei bis morgen.",
    "Die Zeichnungen schicke ich separat, die Datei ist zu groß.",
    "I will send the drawings separately.",
    "PS: The invoice is attached.",
    "Is the delivery address still correct?",
    "Ihr Ansprechpartner vor Ort: Theo Brandt",
    "[Upload invoice](<https://billing.example/upload>)",
  ];

  const tooMany = [
    "Wir sind umgezogen.",
    "Wir sind umgezogen.",
    "Wir sind umgezogen.",
    "Wir sind umgezogen.",
  ].join("\n\n");

  const tooLong = `Wir sind umgezogen. ${"Lindenallee 5. ".repeat(90)}`.trim();

  const legalFooter = [
    "Gruß",
    "Mira",
    "**Prism Supply Ltd**",
    "*Tools for tomorrow.*",
    "**Mira Linden** // Workshop",
    `${mailbox} // ${site}`,
    "Registered office: Willow Quay",
    "VAT ID: AB123456",
    logo,
    "Please refer to our [Privacy Policy](https://prism.example/privacy).",
  ];

  const illustrated = [
    "━━━━━━",
    "**Mira Linden** | Studio",
    `✉ ${mailbox}`,
    "☎ +1 (202) 555-0147",
  ];

  const legalCard = (contact: string) => [
    logo,
    "Mira Linden",
    contact,
    phone,
    "Mentions légales",
  ];

  return [
    {
      from: "nora.marsh@cedar.example",
      id: "spaced-postal-card-with-profile-links",
      lang: "en",
      rows: postal("F.sender"),
      scenario:
        "a spaced postal card with profile links is a signature from the first message",
    },
    ...[undefined, "robin@cedar.example"].flatMap((from) => [
      {
        from,
        id: `spaced-postal-card-other-sender-${from ? "robin" : "none"}`,
        lang: "en",
        rows: postal("F", "M"),
        scenario:
          "without the sender's mailbox the layout pass hides nothing of the postal card",
      } satisfies SectionCase,
      {
        from,
        id: `spaced-postal-card-other-sender-${from ? "robin" : "none"}-layout-off`,
        lang: "en",
        layout: false,
        rows: postal("M"),
        scenario:
          "without the sender's mailbox and the layout pass the postal card is message",
      } satisfies SectionCase,
    ]),
    {
      from: "nora.marsh@cedar.example",
      id: "spaced-postal-card-above-a-request",
      lang: "en",
      rows: [
        ["T", "Is the sample ready?"],
        "",
        ["T", "Thank you\\!"],
        "",
        ...coded("F", postalFooter),
        "",
        ["T", "[Upload invoice](<https://billing.example/upload>)"],
      ],
      scenario: "a request below the postal card stays message",
    },
    {
      from: mailbox.toUpperCase(),
      id: "signed-card-with-joined-street-before-history",
      lang: "en",
      rows: [
        ["M", "Could you send the dimensions?"],
        "",
        ...coded("H.none", joinedFooter),
        "",
        [
          "T",
          "\\#CedarWeek Please review the updated price list before [Cedar Week](https://prism.example/week).",
        ],
        "",
        ...historyRows,
      ],
      scenario:
        "a sender's signed card accepts a joined street and postal locality before history",
    },
    ...[undefined, "different@prism.example"].flatMap((from) => [
      {
        from,
        id: `signed-card-with-joined-street-${from ? "other-sender" : "no-sender"}`,
        lang: "en",
        rows: [
          ...coded("M", joinedOpening),
          ...coded(from ? "F" : "M", joinedFooter),
        ],
        scenario:
          "the layout pass hides nothing of the card without the sender's mailbox",
      } satisfies SectionCase,
      {
        from,
        id: `signed-card-with-joined-street-${from ? "other-sender" : "no-sender"}-layout-off`,
        lang: "en",
        layout: false,
        rows: coded("M", [...joinedOpening, ...joinedFooter]),
        scenario: "without the layout pass the card is message",
      } satisfies SectionCase,
    ]),
    {
      from: mailbox,
      id: "signed-card-with-a-request-in-place-of-the-street",
      lang: "en",
      rows: coded("M", [
        ...joinedOpening,
        ...joinedFooter.map((line) =>
          line === address ? "Please enter 47321 in your spreadsheet" : line
        ),
      ]),
      scenario: "a request in place of the postal row keeps the card authored",
    },
    ...footers.flatMap(([kind, footer]) =>
      templateTails.map((tail, at) =>
        template(
          `template-paragraph-${kind}-${at}`,
          coded("F.layout", tail.split("\n")),
          footer
        )
      )
    ),
    ...newTails.flatMap((tail, at) => [
      template(
        `template-sentence-not-sent-before-${at}`,
        [["T", tail]],
        templateCard,
        false
      ),
      {
        from: mailbox,
        id: `template-sentence-not-sent-before-${at}-no-thread`,
        lang: "mixed",
        rows: [
          ["M", "Could you send the dimensions?"],
          "",
          ...coded("H", templateCard),
          "",
          ["T", tail],
          "",
          ...historyRows,
        ],
        scenario: "a paragraph below the card stays authored without a thread",
      } satisfies SectionCase,
    ]),
    template(
      "template-paragraph-up-to-the-first-authored-one",
      [
        ["F.layout", "Our new office opens in May."],
        "",
        ["T", "Can you visit us there?"],
      ],
      templateCard
    ),
    ...authoredTails.flatMap((tail, at) =>
      footers.map(([kind, footer]) =>
        template(
          `authored-text-after-a-template-card-${kind}-${at}`,
          [["T", tail]],
          footer
        )
      )
    ),
    template(
      "authored-text-after-a-template-card-too-many",
      coded("M", tooMany.split("\n")),
      templateCard
    ),
    template(
      "authored-text-after-a-template-card-too-long",
      [["M", tooLong]],
      templateCard
    ),
    {
      id: "fenced-contact-card-example",
      lang: "en",
      protectedLines: [[1, 10]],
      rows: coded("M", [
        "Template preview:",
        "```text",
        "Gruß",
        ...card,
        "```",
      ]),
      scenario: "a fenced contact-card example is authored content",
    },
    ...(
      [
        [
          "recommended-contact",
          ["For the inspection, contact this engineer:", "", ...card],
        ],
        [
          "evidence-screenshot",
          [
            "The checkout displayed this error:",
            "",
            "![Error message](cid:error-shot)",
            `Account: ${mailbox}`,
            `Failing URL: ${site}`,
            phone,
          ],
        ],
        [
          "mailing-list",
          [
            "Send the invoice to these addresses:",
            "",
            mailbox,
            "accounts@prism.example",
            "billing@prism.example",
          ],
        ],
        [
          "repeated-link",
          [prose, "", "Best regards,", site, `[Portal](${site})`, site],
        ],
        [
          "phone-directory",
          [
            "The following extensions answer after hours:",
            "",
            phone,
            "Phone: +1 (202) 555-0182",
            "Phone: +1 (202) 555-0191",
          ],
        ],
        [
          "legal-question",
          [
            "Which registered office should we put on the replacement form?",
            "",
            "The recipient marked the previous correspondence as confidential.",
            `See the draft at ${site}/forms.`,
          ],
        ],
        [
          "card-then-new-work",
          [
            "Here are the approval steps.",
            "",
            ...card,
            "",
            "This engineer will sign off only after we have sent the certificate.",
          ],
        ],
      ] as const
    ).map(
      ([id, body]) =>
        ({
          id: `authored-content-${id}`,
          lang: "en",
          rows: coded("M", body),
          scenario: "contact details collected as content stay authored",
        }) satisfies SectionCase
    ),
    ...[
      "AGB bitte morgen prüfen.",
      "Please send the updated invoice",
      "Can you call me?",
    ].map(
      (request, at) =>
        ({
          from: mailbox,
          id: `legal-block-above-a-request-${at}`,
          lang: "mixed",
          rows: [
            ["M", "Sind die Unterlagen vollständig?"],
            "",
            ...coded("H", legalFooter),
            "",
            ["T", request],
          ],
          scenario:
            "the legal block and its images stay together; the request below stays visible",
        }) satisfies SectionCase
    ),
    ...["Impressum", "AGB", "Haftungsausschluss"].map(
      (heading) =>
        ({
          from: mailbox,
          id: `legal-heading-in-an-unmarked-card-${heading.toLowerCase()}`,
          lang: "de",
          rows: [["M", prose], "", ...coded("F", [...card, heading])],
          scenario: "a legal heading stays in an unmarked sender-matched card",
        }) satisfies SectionCase
    ),
    {
      id: "contact-block-across-a-gallery",
      lang: "de",
      rows: coded("M", [
        prose,
        "",
        "Best regards,",
        "Mira Linden",
        mailbox,
        ...Array.from({ length: 14 }, () => logo),
        phone,
      ]),
      scenario:
        "distant channels cannot corroborate a contact block across a gallery",
    },
    {
      from: mailbox,
      id: "illustrated-card-without-referral",
      lang: "de",
      rows: [["M", prose], "", ...coded("F", illustrated)],
      scenario: "the illustrated card is a signature without a referral",
    },
    ...[
      "Directory:",
      "The selected contact is shown below.",
      "Hier sind ihre Kontaktdaten.",
      "Vous trouverez ses coordonnées ci-dessous.",
      "以下是对方的联系方式。",
      "担当者の連絡先は以下のとおりです。",
    ].map(
      (intro, at) =>
        ({
          from: mailbox,
          id: `illustrated-card-under-a-referral-${at}`,
          lang: "mixed",
          rows: [["T", intro], "", ...coded("M", illustrated)],
          scenario: "the illustrated card under a referral stays authored",
        }) satisfies SectionCase
    ),
    {
      from: mailbox,
      id: "unmarked-legal-card-confirmed-by-the-sender",
      lang: "fr",
      rows: [["M", prose], "", ...coded("F.sender", legalCard(mailbox))],
      scenario:
        "an unmarked legal card records that only the sender supports it",
    },
    ...[undefined, "desk@prism.example"].flatMap((from) => [
      {
        from,
        id: `unmarked-legal-card-${from ? "different-sender" : "missing-sender"}`,
        lang: "fr",
        rows: [
          ["M", prose],
          "",
          ...coded("M", legalCard(mailbox).slice(0, 2)),
          ...coded("F", legalCard(mailbox).slice(2)),
        ],
        scenario:
          "the layout pass hides nothing of an unmarked legal card without the sender",
      } satisfies SectionCase,
      {
        from,
        id: `unmarked-legal-card-${from ? "different-sender" : "missing-sender"}-layout-off`,
        lang: "fr",
        layout: false,
        rows: coded("M", [prose, "", ...legalCard(mailbox)]),
        scenario: "without the layout pass an unmarked legal card is message",
      } satisfies SectionCase,
    ]),
    ...[
      ["mailto", "[mira@prism.example](mailto:other@prism.example)"],
      ["web-link", "[mira@prism.example](https://prism.example/account)"],
    ].map(
      ([id, contact]) =>
        ({
          from: mailbox,
          id: `unmarked-legal-card-with-a-${id}-elsewhere`,
          lang: "fr",
          rows: coded("M", [prose, "", ...legalCard(contact)]),
          scenario:
            "a mailbox label that leads elsewhere keeps the legal card authored",
        }) satisfies SectionCase
    ),
  ];
})();

const signedCardFooters: SectionCase[] = [
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-en",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      [
        "F",
        "Please think of the environment before printing this message. Thanks.",
      ],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-de-umwelt",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      [
        "F",
        "Schonen Sie die Umwelt, bevor Sie diese Nachricht drucken! | Think before printing!",
      ],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-de-gedruckt",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Bitte überlegen Sie, ob diese Nachricht gedruckt werden soll!"],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-fr",
    lang: "fr",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Pensez à l'environnement avant d'imprimer ce message."],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-es",
    lang: "es",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Piense en el medio ambiente antes de imprimir este correo."],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-it",
    lang: "it",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Pensa all'ambiente prima di stampare questa e-mail."],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-nl",
    lang: "nl",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Denk aan het milieu voordat u deze e-mail afdrukt."],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-sv",
    lang: "sv",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Tänk på miljön innan du skriver ut detta mejl."],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "print-notice-below-signed-card-pl",
    lang: "pl",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ["F", "Pomyśl o środowisku zanim wydrukujesz tę wiadomość."],
      "",
    ],
    scenario: "a print notice below a signed card belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "signed-card-wrapped-disclaimer",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      ...coded("F", [
        "This e-mail may contain confidential information.",
        "If you are not the intended recipient (or have received this e-mail in",
        "error) please notify the sender immediately and destroy this e-mail.",
      ]),
      "",
    ],
    scenario: "a disclaimer that the client wrapped belongs to the footer",
  },
  {
    from: "ada.lind@quarry.example",
    id: "signed-card-general-terms",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
      [
        "F",
        "Wir arbeiten nur auf Basis der ADSp, jeweils aktuelle Fassung. Ziffer 5 ADSp begrenzt die Haftung je Auftrag bzw. Sendung auf 3 Mio. Euro.",
      ],
      "",
    ],
    scenario: "general terms belong to the footer, even with a German je",
  },
  {
    from: "ada.lind@quarry.example",
    id: "signed-card-row-phone-link",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH",
        "Telefon [+49 211 555 01 47](tel:+49%20211%20555%2001%2047)",
        "ada.lind@quarry.example",
      ]),
      "",
    ],
    scenario: "a row of a card belongs to the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "signed-card-row-phone-and-fax",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH",
        "Tel.: +49 211 555-147, Fax: +49 211 555-148",
        "ada.lind@quarry.example",
      ]),
      "",
    ],
    scenario: "a row of a card belongs to the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "signed-card-row-postal-address",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH",
        "Postanschrift: Mill Lane 12, 40210 Northport",
        "ada.lind@quarry.example",
      ]),
      "",
    ],
    scenario: "a row of a card belongs to the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "signed-card-row-mailbox-link",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Kind regards"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH",
        "[ada.lind@quarry.example](mailto:%7BE-mail%7D) | www.quarry.example",
        "ada.lind@quarry.example",
      ]),
      "",
    ],
    scenario: "a row of a card belongs to the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "mixed-up-sign-off-freundlichen-gruessen-above-card",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Freundlichen Grüßen"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
    ],
    scenario: "a sign-off with a mixed-up ending opens the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "mixed-up-sign-off-mit-freundliche-gruesse-above-card",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Mit freundliche Grüße"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
    ],
    scenario: "a sign-off with a mixed-up ending opens the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "mixed-up-sign-off-lieben-gruss-above-card",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Lieben Gruß"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
    ],
    scenario: "a sign-off with a mixed-up ending opens the signature",
  },
  {
    from: "ada.lind@quarry.example",
    id: "mixed-up-sign-off-danke-und-liebe-gruesse-above-card",
    lang: "de",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the valve has not arrived yet."],
      "",
      ["F", "Danke und liebe Grüße"],
      "",
      ...coded("F", [
        "Ada Lind",
        "Quarry Tools GmbH | Mill Lane 12 | 40210 Northport",
      ]),
      "",
      ...coded("F", [
        "E-Mail: ada.lind@quarry.example | Web: www.quarry.example",
        "Tel. +49 211 555 0147",
      ]),
      "",
    ],
    scenario: "a sign-off with a mixed-up ending opens the signature",
  },
];

const contactSender = { author: "Mira Beispiel", from: "mira@example.test" };
const contactIntro = "Die Freigabe steht noch aus.";
const contactCompany = "Beispiel Systeme GmbH";
const contactAddress = [contactCompany, "Mühlweg 7", "12345 Teststadt"];
const contactPhone = "Tel. +49 30 5550101";
const contactRegister = "Amtsgericht Teststadt, HRB 1234";
const contactSeat = "Sitz Teststadt";
const contactRule = "\\----------------------------------------";
const contactDirectors = "Geschäftsführer: Dr. Mira Beispiel, Jonas Muster";

const contactRows = [
  contactAddress.join("\n"),
  contactPhone,
  "mira@example.test",
  "www.example.test",
];

const contactTerms = [
  "*Bitte beachten Sie unsere [Geschäftsbedingungen](https://example.test/agb) und [Datenschutzerklärung](https://example.test/privacy).*",
  "**Please refer to our [terms and conditions](https://example.test/terms) and [Privacy Policy](https://example.test/privacy).**",
];

const contactMarketing = [
  "Neuigkeiten finden Sie in unserem [Newsletter](https://example.test/news).",
  "[Hier entlang](https://example.test/news) zum Newsletter.",
  "Unser Kongress findet vom 3. bis 5. Juni 2027 statt.",
  "Besuchen Sie uns:",
  "[![Foto](https://example.test/a.png)](https://example.test/social) [![Profil](https://example.test/b.png)](https://example.test/social)",
];

const contactLegal = (
  fields: readonly string[] = [contactRegister, contactSeat],
  directors: readonly string[] = [contactDirectors]
) => [
  contactRule,
  `**${contactCompany}**`,
  ...fields,
  ...directors,
  contactRule,
];

const contactBlocks = (
  blocks: readonly (string | readonly string[])[],
  join = "\n\n"
) =>
  blocks
    .map((block) => [block].flat().join("\n"))
    .join(join)
    .split("\n");

const contactCard = (
  cardRows: readonly string[] = contactRows,
  join = "\n\n"
) => contactBlocks(["Viele Grüße", "Mira Beispiel", ...cardRows], join);

const contactCodes = (
  lines: readonly string[],
  code: Code,
  own: Readonly<Record<string, Code>> = {}
) =>
  lines.map((line) =>
    line === "" ? ("" satisfies Row) : ([own[line] ?? code, line] satisfies Row)
  );

interface ContactMail {
  above?: readonly string[];
  card?: readonly string[];
  footer?: readonly (string | readonly string[])[];
  below?: readonly string[];
  codes?: readonly [Code, Code];
  own?: Readonly<Record<string, Code>>;
}

const blankRow: Row = "";

const gap = (lines: readonly string[]) => (lines.length ? [blankRow] : []);

const contactCase = (
  id: string,
  scenario: string,
  {
    above = [contactIntro],
    below = [],
    card = contactCard(),
    codes: [cardCode, footerCode] = ["F", "F"],
    footer = [],
    own = {},
  }: ContactMail
) => {
  const footerLines = footer.length ? contactBlocks(footer) : [];

  return {
    ...contactSender,
    id: `contact-footer-${id}`,
    lang: "de",
    rows: [
      ...contactCodes(above, "T"),
      ...gap(above),
      ...contactCodes(card, cardCode, own),
      ...gap(footerLines),
      ...contactCodes(footerLines, footerCode, own),
      ...gap(below),
      ...contactCodes(below, "T"),
    ],
    scenario,
    source: "contact footer matrix of the mail-boundary review",
    thread: [],
  } satisfies SectionCase;
};

const contactFull = [...contactMarketing, contactLegal(), contactTerms];

const contactFooters: SectionCase[] = [
  contactCase(
    "original",
    "a closing, name, address, phone, mailbox and website fold below the reply",
    {}
  ),
  contactCase(
    "reordered-rows",
    "invariant: the contact rows in another order",
    {
      card: contactCard([
        contactPhone,
        "mira@example.test",
        "www.example.test",
        contactAddress.join("\n"),
      ]),
      codes: ["S", "S"],
    }
  ),
  contactCase(
    "optional-closing",
    "invariant: the card without a closing above the name",
    { card: contactCard().slice(2) }
  ),
  contactCase(
    "billing-heading",
    "counterexample: a typed billing address heading above the card keeps all of it typed",
    { above: [contactIntro, "", "Billing address:"], codes: ["T", "T"] }
  ),
  contactCase(
    "trailing-postscript",
    "counterexample: a postscript below the card stays typed while the card folds",
    { below: ["P.S. Die Rechnung folgt."] }
  ),
  contactCase(
    "register",
    "a register block between rules below the card folds with it",
    { footer: [contactLegal()] }
  ),
  contactCase(
    "register-reordered",
    "invariant: seat above the register number",
    {
      footer: [contactLegal([contactSeat, contactRegister])],
    }
  ),
  contactCase(
    "register-without-seat",
    "invariant: the register block without the optional seat",
    { footer: [contactLegal([contactRegister])] }
  ),
  contactCase(
    "register-prose",
    "counterexample: a typed sentence that names the register number stays typed",
    {
      above: [
        contactIntro,
        "",
        "Die Handelsregisternummer HRB 1234 beim Amtsgericht Teststadt steht im Impressum.",
      ],
      card: [],
    }
  ),
  contactCase(
    "register-inline-correction",
    "counterexample: a request to correct the register number keeps the register block typed",
    {
      codes: ["F", "*"],
      footer: [
        contactLegal([
          `${contactRegister}. Bitte korrigieren Sie HRB 1234 auf HRB 5678.`,
          contactSeat,
        ]),
      ],
      own: {
        [`${contactRegister}. Bitte korrigieren Sie HRB 1234 auf HRB 5678.`]:
          "T",
      },
    }
  ),
  contactCase(
    "register-request-after-number",
    "counterexample: a request after another register format keeps the block typed",
    {
      codes: ["F", "*"],
      footer: [
        contactLegal(["Company number: 7842. Please send me the documents."]),
      ],
      own: { "Company number: 7842. Please send me the documents.": "T" },
    }
  ),
  contactCase(
    "marketing",
    "newsletter, event, social heading and icons below the card fold with it",
    { footer: contactMarketing }
  ),
  contactCase(
    "marketing-reversed",
    "invariant: the campaign blocks in reverse order",
    { footer: contactMarketing.toReversed() }
  ),
  contactCase(
    "marketing-single-newlines",
    "invariant: the campaign blocks without blank lines between them",
    { footer: [contactMarketing] }
  ),
  contactCase(
    "marketing-without-social",
    "invariant: the campaign without its social block",
    { footer: [contactMarketing[0], contactMarketing[2]] }
  ),
  contactCase(
    "event-alone",
    "counterexample: a typed sentence about an event stays typed",
    { above: [contactIntro, "", contactMarketing[2]], card: [] }
  ),
  ...(
    [
      [
        "event-negated",
        "Der Kongress findet nicht am 3. bis 5. Juni 2027 statt.",
      ],
      [
        "newsletter-request",
        "Bitte senden Sie mir unseren [Newsletter](https://example.test/news).",
      ],
      ["event-postponed", "The conference on 5 June 2027 was postponed."],
      ["event-cancelled", "Die Tagung am 5. Juni 2027 entfällt."],
    ] as const
  ).map(([id, typed]) =>
    contactCase(
      id,
      `counterexample: a typed change below the campaign keeps the campaign typed (${id})`,
      {
        codes: ["F", "M"],
        footer: [...contactMarketing, typed],
        own: { [typed]: "T" },
      }
    )
  ),
  ...(
    [
      [
        "full-reordered-fields",
        {
          footer: [
            ...contactMarketing,
            contactLegal([contactSeat, contactRegister]),
            contactTerms,
          ],
        },
      ],
      [
        "full-contact-first",
        {
          card: contactCard(
            [
              "mira@example.test",
              contactPhone,
              "www.example.test",
              contactAddress.join("\n"),
            ],
            "\n"
          ),
          codes: ["S", "S"],
          footer: contactFull,
        },
      ],
      [
        "full-interleaved-rows",
        {
          card: contactCard([
            contactCompany,
            contactPhone,
            "Mühlweg 7",
            "12345 Teststadt",
            "www.example.test",
            "mira@example.test",
          ]),
          footer: contactFull,
        },
      ],
      [
        "full-reordered-blocks",
        { footer: [contactLegal(), contactTerms, ...contactMarketing] },
      ],
      [
        "extra-numbers",
        {
          card: contactCard([
            contactAddress.join("\n"),
            "Tel. +49 30 5550201",
            "Mobil +49 30 5550202",
            "Fax +49 30 5550203",
            "mira@example.test",
            "www.example.test",
          ]),
          footer: contactFull,
        },
      ],
      [
        "extra-numbers-single-newlines",
        {
          card: contactCard(
            [
              "mira@example.test",
              "Tel. +49 30 5550201",
              "Mobil +49 30 5550202",
              "Fax +49 30 5550203",
              contactCompany,
              "Mühlweg 7",
              "12345 Teststadt",
              "www.example.test",
            ],
            "\n"
          ),
          codes: ["S", "S"],
          footer: contactFull,
        },
      ],
      [
        "directors-one-row",
        {
          footer: [
            ...contactMarketing,
            contactLegal(undefined, [
              "Geschäftsführer: Dr. Mira Beispiel, Jonas Muster, Kim Probe",
            ]),
            contactTerms,
          ],
        },
      ],
      [
        "directors-wrapped",
        {
          footer: [
            ...contactMarketing,
            contactLegal(undefined, [
              "Geschäftsführer: Dr. Mira Beispiel,",
              "Jonas Muster,",
              "Kim Probe",
            ]),
            contactTerms,
          ],
        },
      ],
      [
        "directors-labelled",
        {
          footer: [
            ...contactMarketing,
            contactLegal(undefined, [
              "Geschäftsführer: Dr. Mira Beispiel",
              "Geschäftsführer: Jonas Muster",
              "Geschäftsführerin: Kim Probe",
            ]),
            contactTerms,
          ],
        },
      ],
      ["legal-and-terms", { footer: [contactLegal(), contactTerms] }],
      ["legal-only", { footer: [contactLegal()] }],
      [
        "partial-campaign",
        { footer: [contactMarketing[0], contactLegal(), contactTerms] },
      ],
      [
        "three-campaign-blocks",
        {
          footer: [
            ...contactMarketing.slice(0, 3),
            contactLegal(),
            contactTerms,
          ],
        },
      ],
    ] satisfies [string, ContactMail][]
  ).map(([id, mail]) =>
    contactCase(
      id,
      `invariant: the card, campaign, register and terms fold as one footer (${id})`,
      mail
    )
  ),
  contactCase(
    "legal-request",
    "counterexample: a request to update the legal details with the rows typed below it",
    {
      above: [
        "Bitte aktualisieren Sie unsere Angaben im Impressum:",
        contactCompany,
        contactRegister,
        contactSeat,
        "Geschäftsführer: Dr. Mira Beispiel",
        "Ist das so vollständig?",
      ],
      card: [],
    }
  ),
  contactCase(
    "register-prose-and-request",
    "counterexample: register prose and a request about the officers stay typed",
    {
      above: [
        "Die Handelsregisternummer HRB 1234 beim Amtsgericht Teststadt steht im Impressum.",
        "",
        "Bitte prüfen Sie, ob die Geschäftsführer-Angabe noch stimmt.",
      ],
      card: [],
    }
  ),
  contactCase(
    "incomplete-legal",
    "counterexample: officers and seat without a register number stay typed below the card",
    {
      codes: ["F", "M"],
      footer: [
        [
          contactRule,
          "Geschäftsführer: Dr. Mira Beispiel",
          contactSeat,
          contactRule,
        ],
      ],
      own: { "Geschäftsführer: Dr. Mira Beispiel": "T", [contactSeat]: "T" },
    }
  ),
  contactCase(
    "trailing-request",
    "counterexample: a request below the card stays typed",
    { below: ["Bitte schicken Sie mir vorher die Unterlagen."] }
  ),
  contactCase(
    "correction-in-full-footer",
    "counterexample: a correction inside the register block keeps the footer typed",
    {
      codes: ["F", "M"],
      footer: [
        ...contactMarketing,
        contactLegal([
          `${contactRegister}. Bitte korrigieren Sie das auf HRB 5678.`,
          contactSeat,
        ]),
        contactTerms,
      ],
      own: {
        [`${contactRegister}. Bitte korrigieren Sie das auf HRB 5678.`]: "T",
      },
    }
  ),
  contactCase(
    "trailing-correction",
    "counterexample: a correction below the full footer stays typed",
    {
      below: ["Bitte korrigieren Sie HRB 1234 auf HRB 5678."],
      codes: ["F", "*"],
      footer: contactFull,
    }
  ),
  contactCase(
    "question-in-card",
    "counterexample: a question between the contact rows stays typed",
    {
      card: contactCard([
        contactAddress.join("\n"),
        contactPhone,
        "Ist die Durchwahl noch aktuell?",
        "mira@example.test",
        "www.example.test",
      ]),
      codes: ["*", "*"],
      footer: contactFull,
      own: { "Ist die Durchwahl noch aktuell?": "T" },
    }
  ),
  contactCase(
    "question-in-register",
    "counterexample: a question inside the register block keeps the footer typed",
    {
      codes: ["F", "M"],
      footer: [
        ...contactMarketing,
        contactLegal([
          contactRegister,
          contactSeat,
          "Ist die HRB-Nummer noch aktuell?",
        ]),
        contactTerms,
      ],
      own: { "Ist die HRB-Nummer noch aktuell?": "T" },
    }
  ),
  contactCase(
    "trailing-question",
    "counterexample: a question below the full footer stays typed",
    {
      below: ["Können Sie die neue Nummer bestätigen?"],
      codes: ["F", "M"],
      footer: contactFull,
    }
  ),
];

const noticeReply = "Die Unterlagen sind angehängt.";
const noticeAttribution = "Am Montag schrieb Alex:";

const confidentialityNotice = [
  "Diese E-Mail ist vertraulich und nur für die Empfängerin bestimmt.",
  "Wurde sie irrtümlich an Sie gesendet, löschen Sie diese Nachricht bitte.",
];

const automationNotice = [
  "Diese Nachricht wurde automatisch erstellt.",
  "Bitte nicht direkt antworten.",
];

const noticeCase = (
  id: string,
  scenario: string,
  noticeRows: readonly Row[],
  crlf = false
) => {
  const item: SectionCase = {
    ...contactSender,
    id: `notice-${id}`,
    lang: "de",
    rows: noticeRows,
    scenario,
    source: "disclaimer matrix of the mail-boundary review",
    thread: [],
  };

  if (crlf) {
    item.input = { text: textOf(noticeRows).replaceAll("\n", "\r\n") };
  }

  return item;
};

const afterQuote = (
  separator: string,
  notice: readonly Row[],
  quoted = "> Bitte prüfen Sie die Fassung.",
  between: readonly Row[] = []
) =>
  [
    ["T", noticeReply],
    "",
    ["Q", noticeAttribution],
    ["Q", quoted],
    "",
    ...between,
    ["H", separator],
    ...notice,
  ] satisfies Row[];

const wrappedConfidentiality: readonly Row[] = [
  ["H", confidentialityNotice[0]],
  ["H", `   ${confidentialityNotice[1]}`],
];

const typedNotice = (code: Code) =>
  [["M", confidentialityNotice.join(" ")]].map(
    ([, text]) => [code, text] as const
  );

const automatedMail = (
  marker: string,
  {
    above = [],
    blank = false,
    below = [],
    notice = automationNotice.join(" "),
    noticeCode = "F.layout",
    typed,
  }: {
    above?: readonly Row[];
    blank?: boolean;
    below?: readonly Row[];
    notice?: string;
    noticeCode?: Code;
    typed?: Row;
  } = {}
) =>
  [
    ["M", "Hallo Mira,"],
    "",
    ["T", "anbei die Unterlagen."],
    "",
    ...above,
    ...notice.split("\n").map((line) => [noticeCode, line] as const),
    "",
    ...(typed ? [typed, blankRow] : []),
    ["H", marker],
    ...(blank ? [blankRow] : []),
    ["H", confidentialityNotice.join(" ")],
    ...below,
  ] satisfies Row[];

const visibleNotice = (row: Row) =>
  row !== "" && row[0] === "H" ? (["M", row[1]] satisfies Row) : row;

const legalReply = "Freigabe 😀";

const legalNotice =
  "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, löschen Sie sie.";

const legalPrefix = [
  ["T", legalReply],
  "",
  ["Q", noticeAttribution],
  ["Q", "> Alte Frage"],
  "",
  ["H", "---"],
  "",
] satisfies Row[];

const framedRows = (noticeCode: Code) =>
  [
    ["M", "Status updated."],
    "",
    [noticeCode, "Automatically generated notification. Do not reply."],
    "",
  ] satisfies Row[];

const framed =
  "*** This message is confidential and intended only for the recipient. If received in error, notify the sender.";

const noticeMatrix: SectionCase[] = [
  noticeCase(
    "after-quote",
    "a confidentiality notice below a separator after quoted history is hidden",
    afterQuote("---", [["H", confidentialityNotice.join(" ")]])
  ),
  ...[false, true].map((crlf) =>
    noticeCase(
      `after-quote-wrapped${crlf ? "-crlf" : ""}`,
      "invariant: the notice wrapped and indented below a padded separator",
      afterQuote("  ---  ", wrappedConfidentiality),
      crlf
    )
  ),
  noticeCase(
    "after-quote-colon",
    "invariant: a quoted line ending in a colon does not introduce the notice",
    afterQuote(
      "---",
      [["H", confidentialityNotice.join(" ")]],
      "> Bitte prüfen Sie die Fassung:"
    )
  ),
  ...["\n\n", "\n"].map((spacing, at) =>
    noticeCase(
      `after-quote-addition-${at}`,
      "counterexample: a typed addition below the notice keeps it all visible",
      [
        ...afterQuote("---", typedNotice("M")).map(visibleNotice),
        ...(spacing === "\n\n" ? [blankRow] : []),
        ["T", "Bitte ändern Sie den Termin auf Freitag."],
      ] satisfies Row[]
    )
  ),
  ...[":", "."].map((end) =>
    noticeCase(
      `after-quote-example${end === ":" ? "-colon" : ""}`,
      "counterexample: a typed line that introduces an example keeps the notice visible",
      afterQuote("---", typedNotice("M"), undefined, [
        ["T", `Hier ist ein Beispieltext für den Footer${end}`],
        "",
      ]).map(visibleNotice)
    )
  ),
  noticeCase(
    "automated",
    "a confidentiality notice behind stars below an automation notice is hidden",
    automatedMail("*** ")
  ),
  ...[false, true].map((crlf) =>
    noticeCase(
      `automated-wrapped${crlf ? "-crlf" : ""}`,
      "invariant: the automation notice wrapped and indented, stars padded",
      automatedMail("  ***  ", {
        notice: `${automationNotice[0]}\n   ${automationNotice[1]}`,
      }),
      crlf
    )
  ),
  noticeCase(
    "automated-bare-stars",
    "invariant: the stars without a trailing space",
    automatedMail("***")
  ),
  noticeCase(
    "automated-blank-after-stars",
    "invariant: a blank line between the stars and the notice",
    automatedMail("*** ", { blank: true })
  ),
  noticeCase(
    "automated-addition-above",
    "counterexample: a typed request between the automation notice and the stars keeps all visible",
    automatedMail("*** ", {
      below: [],
      noticeCode: "M",
      typed: ["T", "Bitte ändern Sie den Termin auf Freitag."],
    }).map(visibleNotice)
  ),
  noticeCase(
    "automated-addition-below",
    "counterexample: a typed request below the framed notice keeps all visible",
    automatedMail("*** ", {
      below: ["", ["T", "Bitte ändern Sie den Termin auf Freitag."]],
      noticeCode: "M",
    }).map(visibleNotice)
  ),
  noticeCase(
    "automated-example-heading",
    "counterexample: an automation notice below an example heading keeps the notice visible",
    automatedMail("*** ", {
      above: [["T", "Beispieltext:"], ""],
      noticeCode: "M",
    }).map(visibleNotice)
  ),
  noticeCase(
    "automated-example-inline",
    "counterexample: an automation notice introduced as an example keeps the notice visible",
    automatedMail("*** ", {
      notice: `Beispieltext: ${automationNotice.join(" ")}`,
      noticeCode: "M",
    }).map(visibleNotice)
  ),
  ...(
    [
      ["legal-original", legalNotice, undefined],
      ["legal-wrapped", legalNotice.replace(" Falls", "\nFalls"), undefined],
      [
        "legal-unfinished-request",
        legalNotice.slice(0, -1),
        "Bitte senden Sie mir den Vertrag.",
      ],
      [
        "legal-unfinished-personal",
        legalNotice.slice(0, -1),
        "Ich habe das Angebot angenommen.",
      ],
      ["legal-first-person", legalNotice, "Ich habe das Angebot angenommen."],
      ["legal-request", legalNotice, "Bitte senden Sie mir den Vertrag."],
      ["legal-unrelated-action", legalNotice, "Please delete my account."],
      ["legal-statement", legalNotice, "Die Lieferung erfolgt am Freitag."],
    ] as const
  ).map(([id, text, answer]) =>
    noticeCase(
      id,
      answer
        ? "counterexample: a typed row in the notice's paragraph keeps it visible"
        : "a notice below quoted history and a separator is hidden",
      answer
        ? [
            ...legalPrefix.map((row) => visibleNotice(row)),
            ...text.split("\n").map((line) => ["M", line] as const),
            ["T", answer],
          ]
        : [
            ...legalPrefix,
            ...text.split("\n").map((line) => ["H", line] as const),
          ]
    )
  ),
  noticeCase(
    "legal-short-answer",
    "counterexample: a short answer on the notice's own row keeps it visible",
    [
      ...legalPrefix.map((row) => visibleNotice(row)),
      ["T", `${legalNotice} I approve the draft.`],
    ]
  ),
  ...(
    [
      ["framed", [`${framed} ***`]],
      [
        "framed-attribution",
        [
          `${framed} Views expressed in this message belong to the sender. Thank you. ***`,
        ],
      ],
      [
        "framed-wrapped",
        [framed, "Please notify the sender and delete this email. ***"],
      ],
      [
        "framed-warning",
        [`${framed} Distribution of this email is prohibited. ***`],
      ],
    ] as const
  ).map(([id, lines]) =>
    noticeCase(
      id,
      "a notice framed by stars below an automation notice is hidden",
      [...framedRows("F.layout"), ...lines.map((line) => ["H", line] as const)]
    )
  ),
  noticeCase(
    "framed-text-beyond",
    "counterexample: text after the closing stars keeps the framed notice visible",
    [...framedRows("M"), ["T", `${framed} *** Please delete my account.`]]
  ),
];

const pleaseNoteNotice =
  "Diese E-Mail ist allein für den bezeichneten Adressaten bestimmt. Sie kann rechtlich vertrauliche Informationen enthalten. Wenn Sie diese E-Mail irrtümlich erhalten haben, informieren Sie bitte unverzüglich den Absender per E-Mail und löschen Sie diese E-Mail von Ihrem Computer, ohne Kopien anzufertigen. Vielen Dank. Bitte beachten Sie, dass das Internet kein sicheres Kommunikationsmedium ist.";

const unlawfulNotice =
  "Diese Mitteilung und alle Anlagen sind vertraulich und nur für den Adressaten bestimmt. Wenn Sie nicht der richtige Adressat sind, beachten Sie bitte, dass Weitergabe, Veröffentlichung, Kopieren oder jede sonstige Verwendung dieser Nachricht widerrechtlich ist. Sollten Sie diese Nachricht irrtümlich erhalten haben, informieren Sie bitte umgehend den Absender und löschen diese Nachricht von allen Speichermedien. Vielen Dank.";

const wrappedUnlawfulNoticeLines = [
  "*Diese E-Mail und alle beigefügten Dateien sind vertraulich und nur für den",
  "Adressaten bestimmt. Wenn Sie nicht der richtige Adressat sind, leiten Sie",
  "diese E-Mail bitte nicht weiter, öffnen Sie etwaige Anhänge nicht, machen",
  "Sie keine Kopien und speichern Sie diese E-Mail nicht. Informieren Sie uns",
  "bitte, indem Sie uns eine Antwort-Mail senden oder uns telefonisch",
  "verständigen. Löschen Sie bitte anschließend die erhaltene E-Mail aus Ihrem",
  "System. Vielen Dank!*",
];

const rfcDelimiter = "-- ";

const catalogWideningCases: SectionCase[] = [
  "Vertraulichkeitshinweis: Rückruf bis Freitag",
  "M: 4711 2233 99",
  "Temat: Walec",
].map((line, at) => ({
  from: "lena.brandt@nordlicht.example",
  id: `catalog-widening-typed-row-${at + 1}`,
  lang: at === 2 ? "pl" : "de",
  rows: [
    ["M", "Hallo Jonas,"],
    "",
    ["T", "bitte die Unterlagen prüfen."],
    "",
    ["S", "Viele Grüße"],
    ["S", "Lena Brandt"],
    ["S", "Tel. +49 30 5550101"],
    ["S", "lena.brandt@nordlicht.example"],
    "",
    ["T", line],
  ],
  scenario: `counterexample: a typed row with a catalog label stays message: ${line}`,
}));

const bilingualRiskGerman =
  "Diese E-Mail ist allein für den bezeichneten Adressaten bestimmt. Sie kann rechtlich vertrauliche Informationen enthalten. Wenn Sie diese E-Mail irrtümlich erhalten haben, informieren Sie bitte unverzüglich den Absender per E-Mail und löschen Sie diese E-Mail von Ihrem Computer, ohne Kopien anzufertigen. Vielen Dank. Bitte beachten Sie, dass das Internet kein sicheres Kommunikationsmedium ist. Obwohl wir im Rahmen unseres Qualitätsmanagements und der gebotenen Sorgfalt Schritte eingeleitet haben, um einen Computervirenbefall weitestgehend zu verhindern, können wir das Risiko eines Virenbefalls durch diese E-Mail nicht ausschließen.";

const bilingualRiskEnglish =
  "This email is for the exclusive use of the addressee. It may contain legally privileged information. If you have received this message in error, please notify the sender by email immediately and delete the message from your computer without making any copies. Thank you. Please notice that the internet is not a secure communication medium. Although we set up required steps within our quality management to avoid infections of computers by viruses as far as possible, it is not possible to exclude the risks of infection by this email.";

const bilingualRiskNotice = `${bilingualRiskGerman} ${bilingualRiskEnglish}`;

const bilingualRiskWrapped = [
  "Diese E-Mail ist allein für den bezeichneten Adressaten bestimmt. Sie kann",
  "rechtlich vertrauliche Informationen enthalten. Wenn Sie diese E-Mail",
  "irrtümlich erhalten haben, informieren Sie bitte unverzüglich den Absender",
  "per E-Mail und löschen Sie diese E-Mail von Ihrem Computer, ohne Kopien",
  "anzufertigen. Vielen Dank. Bitte beachten Sie, dass das Internet kein",
  "sicheres Kommunikationsmedium ist. Obwohl wir im Rahmen unseres",
  "Qualitätsmanagements und der gebotenen Sorgfalt Schritte eingeleitet haben,",
  "um einen Computervirenbefall weitestgehend zu verhindern, können wir das",
  "Risiko eines Virenbefalls durch diese E-Mail nicht ausschließen. This email",
  "is for the exclusive use of the addressee. It may contain legally privileged",
  "information. If you have received this message in error, please notify the",
  "sender by email immediately and delete the message from your computer",
  "without making any copies. Thank you. Please notice that the internet is not",
  "a secure communication medium. Although we set up required steps within our",
  "quality management to avoid infections of computers by viruses as far as",
  "possible, it is not possible to exclude the risks of infection by this",
  "email.",
];

const riskNoticeCardRows: readonly Row[] = [
  ["M", "Hallo Jonas,"],
  "",
  ["T", "bitte die Unterlagen prüfen."],
  "",
  ["S", "Viele Grüße"],
  ["S", "Lena Brandt"],
  ["S", "Tel. +49 30 5550101"],
  ["S", "lena.brandt@nordlicht.example"],
  "",
  [
    "S",
    "Geschäftsführer: Dr. Lena Brandt | Sitz der Gesellschaft: Nordheim | Registergericht Nordheim: HRB 12345 | USt-ID: DE123456789",
  ],
  "",
];

const riskNoticeQuoteRows: readonly Row[] = [
  "",
  ["Q", "---"],
  "",
  ["Q", "**Von:** Support <support@team.example>"],
  ["Q", "**Gesendet:** Mittwoch, 18. November 2026 10:44"],
  ["Q", "**An:** Jonas <jonas@kunde.example>"],
  ["Q", "**Betreff:** Unterlagen"],
  "",
  ["Q", "> Hallo Lena,"],
  ["Q", ">"],
  ["Q", "> bitte den Entwurf prüfen."],
];

const riskNoticeRows: readonly Row[] = [
  ...riskNoticeCardRows,
  ["S", bilingualRiskNotice],
  ...riskNoticeQuoteRows,
];

const germanNoticeCases: SectionCase[] = [
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-please-note-notice-below-register-card",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      [
        "S",
        "Geschäftsführer: Dr. Lena Brandt | Sitz der Gesellschaft: Nordheim | Registergericht Nordheim: HRB 12345 | USt-ID: DE123456789",
      ],
      "",
      ["S", pleaseNoteNotice],
    ],
    scenario:
      "a German notice ending in a please-note sentence below a register card is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-please-note-notice-below-register-card-invariant",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      [
        "S",
        "Geschäftsführer: Dr. Lena Brandt | Sitz der Gesellschaft: Nordheim | Registergericht Nordheim: HRB 12345 | USt-ID: DE123456789",
      ],
      "",
      ["S", pleaseNoteNotice],
    ],
    input: {
      text: [
        "Hallo Jonas,",
        "",
        "bitte die Unterlagen prüfen.",
        "",
        "Viele Grüße",
        "Lena Brandt",
        "Tel. +49 30 5550101",
        "lena.brandt@nordlicht.example",
        "",
        "Geschäftsführer: Dr. Lena Brandt | Sitz der Gesellschaft: Nordheim | Registergericht Nordheim: HRB 12345 | USt-ID: DE123456789",
        "",
        pleaseNoteNotice,
      ].join("\r\n"),
    },
    scenario:
      "invariant: the same please-note notice below a register card with CRLF line ends",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-unlawful-notice-heading-below-card",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      ["S", "VERTRAULICHKEITSHINWEIS:"],
      ["S", unlawfulNotice],
    ],
    scenario:
      "a German unlawful notice behind a confidentiality heading below a card is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-wrapped-unlawful-notice-below-card",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      ...wrappedUnlawfulNoticeLines.map((line) => ["S", line] as const),
    ],
    scenario:
      "a German unlawful notice wrapped at about 76 characters below a card is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-unlawful-notice-wrapped-invariant-unwrapped",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      ["S", wrappedUnlawfulNoticeLines.join(" ")],
    ],
    scenario:
      "invariant: the same unlawful notice on one row below a card is a signature",
  },
  {
    from: "pia.lorenz@nordlicht.example",
    id: "german-unlawful-notice-below-full-card",
    lang: "de",
    rows: rows`
      T Bitte das Zugriffsproblem lösen und kurz Bescheid geben.

      S Alles Gute

      S Pia

      S  [Logo.png](/api/attachments/logo-1)

      S  On behalf of

      S Nordlicht Consulting GmbH

      S  Dr. Pia Lorenz
      S  Lindenweg 4, D-12345 Nordheim
      S  Fon: +49-30-5550100
      S  Mobil: +49-170-5550101
      S  [http://www.nordlicht.example](<http://www.nordlicht.example>)

      S  Nordlicht Consulting GmbH
      S  Sitz Nordheim, Handelsregister Nordheim HRB 12345
      S  Geschäftsführender Gesellschafter: Jonas Weber

      S  VERTRAULICHKEITSHINWEIS:
      S  ${unlawfulNotice}

      S ${rfcDelimiter}
    `,
    scenario:
      "a full German card with a confidentiality heading and unlawful notice is a signature below the typed line",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-please-note-typed-sentence-below-card",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      ["T", "Bitte beachten Sie, dass der Termin am Freitag ausfällt."],
    ],
    scenario:
      "counterexample: a typed please-note sentence below a card stays message",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-prohibition-typed-sentence-below-card",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte die Unterlagen prüfen."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Lena Brandt"],
      ["S", "Tel. +49 30 5550101"],
      ["S", "lena.brandt@nordlicht.example"],
      "",
      [
        "T",
        "Bitte leiten Sie die Unterlagen nicht weiter, bevor wir telefoniert haben.",
      ],
    ],
    scenario:
      "counterexample: a typed prohibition request without notice evidence stays message",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "bilingual-transmission-risk-notice-below-register-card",
    lang: "de",
    rows: riskNoticeRows,
    scenario:
      "original: a bilingual confidentiality and transmission-risk notice below a register card is a signature, and the quoted header block after it stays quote",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "german-transmission-risk-notice-alone-invariant",
    lang: "de",
    rows: [...riskNoticeCardRows, ["S", bilingualRiskGerman]],
    scenario:
      "invariant: the German half of the notice alone below the register card is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "english-transmission-risk-notice-alone-invariant",
    lang: "en",
    rows: [...riskNoticeCardRows, ["S", bilingualRiskEnglish]],
    scenario:
      "invariant: the English half of the notice alone below the register card is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "bilingual-transmission-risk-notice-crlf-invariant",
    lang: "de",
    rows: riskNoticeRows,
    input: { text: textOf(riskNoticeRows).replaceAll("\n", "\r\n") },
    scenario:
      "invariant: the bilingual transmission-risk notice with CRLF line ends is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "bilingual-transmission-risk-notice-wrapped-invariant",
    lang: "de",
    rows: [
      ...riskNoticeCardRows,
      ...bilingualRiskWrapped.map((line) => ["S", line] as const),
      ...riskNoticeQuoteRows,
    ],
    scenario:
      "invariant: the bilingual transmission-risk notice wrapped at 76 characters below the register card is a signature",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "transmission-risk-first-person-request-stays-typed",
    lang: "de",
    rows: [
      ...riskNoticeCardRows,
      [
        "T",
        "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Ich habe den Virenscanner gestern aktualisiert, bitte prüft die Anhänge.",
      ],
    ],
    scenario:
      "counterexample: first-person singular with a request next to notice evidence and virus vocabulary stays typed",
  },
  {
    from: "lena.brandt@nordlicht.example",
    id: "transmission-risk-first-person-date-stays-typed",
    lang: "en",
    rows: [
      ...riskNoticeCardRows,
      [
        "T",
        "This message is confidential and intended only for the addressee. I will update the virus scanner on Monday.",
      ],
    ],
    scenario:
      "counterexample: first-person singular with a date next to notice evidence and virus vocabulary stays typed",
  },
];

const bilingualBulletCard = {
  de: [
    ["F.layout", "Moorbrook Secure AG • Kaiweg 18"],
    [
      "F.layout",
      "D-12345 Northport, Northland • <http://www.moorbrook-secure.example/>",
    ],
    "",
    [
      "F.layout",
      "Amtsgericht Northport HRB 12345 • USt-IdNr.: DE 123 456 789 • St.-Nr.: 12/345/67890",
    ],
  ] satisfies Row[],
  en: [
    ["F.layout", "Moorbrook Secure AG • Kaiweg 18"],
    [
      "F.layout",
      "D-12345 Northport, Northland • <https://www.moorbrook-secure.example/>",
    ],
    "",
    [
      "F.layout",
      "Amtsgericht Northport HRB 12345 • VAT-No.: DE 123 456 789 • Tax No.: 12/345/67890",
    ],
  ] satisfies Row[],
  fr: [
    ["F.layout", "Moorbrook Secure AG • Kaiweg 18"],
    [
      "F.layout",
      "D-12345 Northport, Nordland • <https://www.moorbrook-secure.example/>",
    ],
    "",
    ["F.layout", "Amtsgericht Northport HRB 12345 • TVA: DE 123 456 789"],
  ] satisfies Row[],
};

const bilingualDifferingDomainCard = {
  de: [
    ["F.layout", "Moorbrook Secure AG • Kaiweg 18"],
    [
      "F.layout",
      "D-12345 Northport, Nordland • <http://www.moorbrook-software.example/>",
    ],
    "",
    [
      "F.layout",
      "Amtsgericht Northport HRB 12345 • USt-IdNr.: DE 123 456 789 • St.-Nr.: 12/345/67890",
    ],
  ] satisfies Row[],
  en: [
    ["F.layout", "Moorbrook Secure AG • Kaiweg 18"],
    [
      "F.layout",
      "D-12345 Northport, Northland • <https://www.moorbrook-software.example/>",
    ],
    "",
    [
      "F.layout",
      "Amtsgericht Northport HRB 12345 • VAT-No.: DE 123 456 789 • Tax No.: 12/345/67890",
    ],
  ] satisfies Row[],
};

const bilingualPlainCard = {
  de: [
    ["F.layout", "Moorbrook Secure AG"],
    ["F.layout", "Kaiweg 18"],
    ["F.layout", "D-12345 Northport, Northland"],
    ["F.layout", "https://www.moorbrook-secure.example"],
    "",
    ["F.layout", "Amtsgericht Northport HRB 12345"],
    ["F.layout", "USt-IdNr.: DE 123 456 789"],
  ] satisfies Row[],
  en: [
    ["F.layout", "Moorbrook Secure AG"],
    ["F.layout", "Kaiweg 18"],
    ["F.layout", "D-12345 Northport, Northland"],
    ["F.layout", "https://www.moorbrook-secure.example"],
    "",
    ["F.layout", "Amtsgericht Northport HRB 12345"],
    ["F.layout", "VAT-No.: DE 123 456 789"],
  ] satisfies Row[],
};

const bilingualLetter = (
  language: "de" | "en" | "fr",
  cards: Readonly<{ de: Row[]; en: Row[]; fr?: Row[] }> = bilingualBulletCard
) => {
  if (language === "fr") {
    const letterRows: Row[] = [
      ["M", "Bonjour,"],
      "",
      ["T", "Merci pour votre fichier."],
      "",
      ["F.layout", "Cordialement,"],
      ["F.layout", "Votre équipe Threat Desk"],
      "",
      ...(cards.fr ?? bilingualBulletCard.fr),
    ];

    return letterRows;
  }

  if (language === "de") {
    const letterRows: Row[] = [
      ["M", "Sehr geehrter Kunde,"],
      "",
      ["T", "vielen Dank für Ihre Datei."],
      "",
      ["F.layout", "Mit freundlichen Grüßen,"],
      ["F.layout", "Ihr Threat Desk Team"],
      "",
      ...cards.de,
    ];

    return letterRows;
  }

  const letterRows: Row[] = [
    ["M", "Dear customer,"],
    "",
    ["T", "Thank you for your file."],
    "",
    ["F.layout", "Best regards,"],
    ["F.layout", "Threat Desk Team"],
    "",
    ...cards.en,
  ];

  return letterRows;
};

const bilingualLetterCases: SectionCase[] = [
  {
    id: "bilingual-letter-original-english-then-german",
    lang: "en",
    rows: [...bilingualLetter("en"), "", ...bilingualLetter("de")],
    scenario:
      "original: a bilingual letter with two sign-offs and cards marks both signatures and keeps the second greeting as message",
  },
  {
    id: "bilingual-letter-original-thread-english-then-german",
    lang: "en",
    author: "incoming\u0000no-reply",
    from: "no-reply@moorbrook-secure.example",
    thread: [],
    rows: [...bilingualLetter("en"), "", ...bilingualLetter("de")],
    scenario:
      "original: the bilingual letter in a thread whose sender mailbox matches the cards marks both signatures",
  },
  {
    id: "bilingual-letter-invariant-german-then-english",
    lang: "de",
    rows: [...bilingualLetter("de"), "", ...bilingualLetter("en")],
    scenario:
      "invariant: the same bilingual letter with German before English marks both signatures",
  },
  {
    id: "bilingual-letter-invariant-three-languages",
    lang: "en",
    rows: [
      ...bilingualLetter("en"),
      "",
      ...bilingualLetter("de"),
      "",
      ...bilingualLetter("fr"),
    ],
    scenario:
      "invariant: a trilingual letter with three signed cards keeps each greeting and message apart from its signature",
  },
  {
    id: "bilingual-letter-invariant-dash-separator",
    lang: "en",
    rows: [
      ...bilingualLetter("en"),
      "",
      ["M", "---"],
      "",
      ...bilingualLetter("de"),
    ],
    scenario:
      "invariant: a dash separator between the two letter versions stays message",
  },
  {
    id: "bilingual-letter-invariant-underscore-separator",
    lang: "en",
    rows: [
      ...bilingualLetter("en"),
      "",
      ["M", "___"],
      "",
      ...bilingualLetter("de"),
    ],
    scenario:
      "invariant: an underscore separator between the two letter versions stays message",
  },
  {
    id: "bilingual-letter-invariant-plain-cards",
    lang: "en",
    rows: [
      ...bilingualLetter("en", bilingualPlainCard),
      "",
      ...bilingualLetter("de", bilingualPlainCard),
    ],
    scenario:
      "invariant: plain cards without bullets repeat the same values and mark both signatures",
  },
  {
    id: "bilingual-letter-invariant-differing-domains",
    lang: "en",
    rows: [
      ...bilingualLetter("en", bilingualDifferingDomainCard),
      "",
      ...bilingualLetter("de", bilingualDifferingDomainCard),
    ],
    scenario:
      "invariant: the letter versions link different domains while their cards share register number, VAT number, postcode and names, so both signatures fold",
  },
  {
    id: "bilingual-letter-invariant-differing-domains-thread",
    lang: "en",
    author: "incoming\u0000no-reply",
    from: "no-reply@moorbrook-secure.example",
    thread: [],
    rows: [
      ...bilingualLetter("en", bilingualDifferingDomainCard),
      "",
      ...bilingualLetter("de", bilingualDifferingDomainCard),
    ],
    scenario:
      "invariant: in a thread whose sender mailbox matches only the second card, the shared card identity still separates the two letter versions",
  },
  {
    id: "bilingual-letter-invariant-crlf",
    lang: "en",
    rows: [...bilingualLetter("en"), "", ...bilingualLetter("de")],
    input: {
      text: textOf([
        ...bilingualLetter("en"),
        "",
        ...bilingualLetter("de"),
      ]).replaceAll("\n", "\r\n"),
    },
    scenario:
      "invariant: the bilingual letter with CRLF line endings marks both signatures",
  },
  {
    id: "bilingual-letter-counterexample-postscript-after-signoff",
    lang: "en",
    rows: [
      ["M", "Hi Sam,"],
      "",
      ["T", "Please review the file."],
      "",
      ["M", "Best regards,"],
      ["M", "Ada Lind"],
      "",
      ["T", "P.S. I will call tomorrow about the order."],
      ["T", "The second page still needs your signature."],
    ],
    scenario:
      "counterexample: a sign-off with only a name followed by typed paragraphs stays message",
  },
  {
    id: "bilingual-letter-counterexample-example-greeting-after-signature",
    lang: "en",
    rows: [
      ["M", "Hi Sam,"],
      "",
      ["T", "Please review the file."],
      "",
      ["M", "Best regards,"],
      ["M", "Ada Lind"],
      ["M", "Harbour Tools Ltd • Mill Lane 12"],
      ["M", "40210 Northport • <https://www.harbour-tools.example/>"],
      "",
      [
        "T",
        "Please start your letter with 'Sehr geehrte Damen und Herren,' and add the date.",
      ],
    ],
    scenario:
      "counterexample: an example greeting quoted in a typed sentence after the signature stays message",
  },
  {
    id: "bilingual-letter-counterexample-team-greeting-request",
    lang: "de",
    rows: [
      ["M", "Hallo Jonas,"],
      "",
      ["T", "bitte prüft die Liste."],
      "",
      ["M", "Viele Grüße"],
      ["M", "Anna Beispiel"],
      "",
      ["M", "Hallo Team,"],
      "",
      ["T", "könnt ihr die Freigabe bitte bis Freitag erledigen? Danke."],
    ],
    scenario:
      "counterexample: a new greeting that adds a request without a card stays message",
  },
  {
    id: "bilingual-letter-counterexample-sender-card-after-typed-text",
    lang: "en",
    author: "incoming\u0000no-reply",
    from: "no-reply@moorbrook-secure.example",
    thread: [],
    rows: [
      ["M", "Dear customer,"],
      "",
      ["T", "Thank you for your file."],
      "",
      ["M", "Best regards,"],
      ["M", "Harbour Team"],
      "",
      ["M", "Harbour Tools Ltd • Mill Lane 12"],
      ["M", "40210 Eastport • <https://www.harbour-tools.example/>"],
      "",
      ["M", "Hello team,"],
      "",
      ["T", "Please review the attached summary and reply by Friday."],
      "",
      ["F.layout", "Best regards,"],
      ["F.layout", "Threat Desk Team"],
      "",
      ["F.layout", "Moorbrook Secure AG • Kaiweg 18"],
      [
        "F.layout",
        "D-12345 Northport, Northland • <https://www.moorbrook-secure.example/>",
      ],
      "",
      ["F.layout", "Amtsgericht Northport HRB 12345 • VAT-No.: DE 123 456 789"],
    ],
    scenario:
      "counterexample: a sender-matching card after a new greeting and typed text, without a repeated earlier card, keeps the greeting and typed text as message",
  },
  {
    id: "bilingual-letter-counterexample-forwarded-message-after-card",
    lang: "en",
    rows: [
      ["M", "Hi Sam,"],
      "",
      ["T", "Please review the file."],
      "",
      ["M", "Best regards,"],
      ["M", "Ada Lind"],
      ["M", "Harbour Tools Ltd • Mill Lane 12"],
      ["M", "40210 Northport • <https://www.harbour-tools.example/>"],
      "",
      ["M", "---------- Forwarded message ---------"],
      ["M", "From: Events Team <events@riversidehall.example>"],
      ["M", "Date: Tue, 4 Mar 2025 at 16:05"],
      ["M", "Subject: Booking confirmation"],
      "",
      ["M", "Dear customer,"],
      "",
      ["M", "Please handle this file."],
      "",
      ["M", "Best regards,"],
      ["M", "Events Team"],
      ["M", "Riverside Hall Ltd • Mill Lane 14"],
      ["M", "40211 Northport • <https://www.riversidehall.example/>"],
      "",
      ["M", "Sehr geehrter Kunde,"],
      "",
      ["M", "Bitte bearbeiten Sie diese Datei."],
      "",
      ["M", "Mit freundlichen Grüßen,"],
      ["M", "Ihr Events Team"],
      ["M", "Riverside Hall Ltd • Mill Lane 14"],
      ["M", "40211 Northport • <https://www.riversidehall.example/>"],
    ],
    scenario:
      "counterexample: a forwarded bilingual mail after the card keeps its visible forward classification",
  },
  {
    id: "bilingual-letter-counterexample-pasted-header-after-card",
    lang: "en",
    rows: [
      ["M", "Hi Sam,"],
      "",
      ["T", "Please review the file."],
      "",
      ["F.layout", "Best regards,"],
      ["F.layout", "Ada Lind"],
      ["F.layout", "Harbour Tools Ltd • Mill Lane 12"],
      ["F.layout", "40210 Northport • <https://www.harbour-tools.example/>"],
      "",
      ["Q", "From: Events Team <events@riversidehall.example>"],
      ["Q", "Date: Tue, 4 Mar 2025 16:05"],
      ["Q", "Subject: Booking confirmation"],
      ["Q", "To: <ada@harbour-tools.example>"],
      ["Q", "Dear customer,"],
      ["Q", "Please handle this file."],
      ["Q", "Best regards,"],
      ["Q", "Events Team"],
      ["Q", "Riverside Hall Ltd • Mill Lane 14"],
      ["Q", "40211 Northport • <https://www.riversidehall.example/>"],
      ["Q", "Sehr geehrter Kunde,"],
      ["Q", "Bitte bearbeiten Sie diese Datei."],
      ["Q", "Mit freundlichen Grüßen,"],
      ["Q", "Ihr Events Team"],
      ["Q", "Riverside Hall Ltd • Mill Lane 14"],
      ["Q", "40211 Northport • <https://www.riversidehall.example/>"],
    ],
    scenario:
      "counterexample: a pasted reply header after the card keeps the pasted bilingual mail as history",
  },
  {
    id: "bilingual-letter-counterexample-quoted-bilingual-mail",
    lang: "en",
    rows: [
      ["M", "Done."],
      "",
      [
        "Q",
        "On Mon, 3 Mar 2025 at 10:12, Ada Lind <ada@harbour-tools.example> wrote:",
      ],
      ["Q", "> Dear customer,"],
      ["Q", ">"],
      ["Q", "> Thank you for your file."],
      ["Q", ">"],
      ["Q", "> Best regards,"],
      ["Q", "> Threat Desk Team"],
      ["Q", ">"],
      ["Q", "> Moorbrook Secure AG • Kaiweg 18"],
      [
        "Q",
        "> D-12345 Northport, Northland • <https://www.moorbrook-secure.example/>",
      ],
      ["Q", ">"],
      ["Q", "> Amtsgericht Northport HRB 12345 • VAT-No.: DE 123 456 789"],
      ["Q", ">"],
      ["Q", "> Sehr geehrter Kunde,"],
      ["Q", ">"],
      ["Q", "> vielen Dank für Ihre Datei."],
      ["Q", ">"],
      ["Q", "> Mit freundlichen Grüßen,"],
      ["Q", "> Ihr Threat Desk Team"],
      ["Q", ">"],
      ["Q", "> Moorbrook Secure AG • Kaiweg 18"],
      [
        "Q",
        "> D-12345 Northport, Northland • <http://www.moorbrook-secure.example/>",
      ],
      ["Q", ">"],
      ["Q", "> Amtsgericht Northport HRB 12345 • USt-IdNr.: DE 123 456 789"],
    ],
    scenario:
      "counterexample: a quoted bilingual mail inside history keeps its quote classification",
  },
];

/** Business cards and company footers: register and legal rows, disclaimers and notices, automated and address footers. */
export const cases: readonly SectionCase[] = [
  ...disclaimers,
  ...registers,
  ...automated,
  ...addressFooters,
  ...addresseeNotices,
  ...automatedFooters,
  ...generatedNoticeFooter,
  ...generalNoticeFooter,
  ...hafenwerkCases,
  ...longLegalFooter,
  ...labelledCard,
  ...letters,
  ...teamFooters,
  ...illustratedSeries,
  ...repeatedFooters,
  ...inlineAnswers,
  ...nimbusPairs,
  ...singleTemplates,
  ...wrappedRegisters,
  ...interruptedRegisters,
  ...realMailADoesNotSplitThe,
  ...realMailAGuardWithoutTheLogo,
  ...realMailAThanksJoinedWithAn,
  ...realMailAPaddedWithTrailingSpaces,
  ...realMailAAShortAmpersandForm,
  ...realMailAAFarewellBeforeThe,
  ...realMailAGuardAPlainSign,
  ...realMailAKeepsTheLabelledAddress,
  ...realMailAKeepsLogoSocialIcons,
  ...realMailAGuardTheSameAddress,
  ...realMailAFoldsAddressesLogoSocial,
  ...realMailAStillFindsTheCard,
  ...realMailAGuardWithoutTheNewsletter,
  ...realMailAIsARecurringSignature,
  ...realMailAGuardOneEarlierMail,
  ...realMailAAUrlRowWith,
  ...realMailAEnglishRegisterRowsBelow,
  ...realMailAALiablePartnerBlock,
  ...realMailAALowercaseTeamSign,
  ...realMailAADisclaimerBelowAn,
  ...realMailAGuardTheSameDisclaimer,
  ...realMailAAFooterBeforeA,
  ...realMailAARuleFollowedBy,
  ...realMailAATeamSignOff,
  ...realMailAWithNameAndWebsite,
  ...realMailAGuardItIsA,
  ...realMailBStartsASignatureThat,
  ...realMailBStartsASignatureThatB,
  ...realMailBIsASignatureEven,
  ...realMailBStaysFoldedWhenThe,
  ...realMailBStaysFoldedWhenTheB,
  ...realMailBGuardARowTyped,
  ...realMailBOfSocialIconRows,
  ...realMailBOfANoticeWhy,
  ...realMailBOfAPoweredBy,
  ...realMailBOfACompanyManaging,
  ...realMailBOfACompanyManagingB,
  ...realMailBIsASignature,
  ...realMailBIsASignatureFrom,
  ...realMailBDoesNotEndAt,
  ...realMailBIncludesTheBoldName,
  ...realMailBHoldsTheBannerAnd,
  ...realMailBIsStillFoundWhen,
  ...realMailBJoinsTheCardBelow,
  ...misdeliveries,
  ...recurringNotices,
  ...requestsBesideClauses,
  ...typedBeforeNotices,
  ...shortTypedLines,
  ...fullDisclaimers,
  ...legalSuffixCards,
  ...cjkCards,
  ...confidentialityInstructions,
  ...recurringPolishCard,
  ...dividerHeadings,
  ...dividerCards,
  ...repeatedWishes,
  ...hiddenWishes,
  ...addressHeadingsWithoutMailbox,
  ...typedAddressHeadings,
  ...typedAboveMailboxCard,
  ...shortNotices,
  ...typedConfidentialLines,
  ...roleFields,
  ...typedFields,
  ...leneNoticeCards,
  ...leneRepeats,
  ...typedBelowLeneCard,
  ...suspensionTitles,
  ...suspensionRequest,
  ...mailboxCardNames,
  ...knownCardGaps,
  ...semanticCards,
  ...signedCardFooters,
  ...contactFooters,
  ...noticeMatrix,
  ...germanNoticeCases,
  ...catalogWideningCases,
  ...bilingualLetterCases,
];
