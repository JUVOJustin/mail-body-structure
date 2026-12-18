import { br, coded, codedLines } from "./sections.test-utils.ts";
import type {
  Code,
  EarlierMail,
  Row,
  SectionCase,
  StructureRange,
} from "./sections.test-utils.ts";

const typedBelow: SectionCase[] = [
  {
    id: "typed-confidential-sentence",
    lang: "en",
    rows: [
      ["M", "Hi Marek,"],
      "",
      ["T", "Please send the confidential report to Anna by Friday."],
      ["T", "She needs it for the board meeting on Monday."],
      "",
      ["S", "Best regards,"],
      ["S", "Sophie Larsen"],
    ],
    scenario: "a typed sentence about confidentiality",
  },
  {
    id: "card-then-ps",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Albrecht,"],
      "",
      ["T", "anbei die unterschriebene Auftragsbestätigung zurück."],
      "",
      ["S", "Mit freundlichen Grüßen"],
      ["S", "Nora Feldmann"],
      ["S", "Einkauf"],
      ["S", "Feldmann Gartenbau GmbH"],
      ["S", "Lindenweg 3, 12345 Northport"],
      ["S", "Tel. +49 30 123 45-11"],
      "",
      [
        "T",
        "P.S. Bitte liefern Sie die Pflanzkübel nicht vor 9 Uhr, vorher ist niemand vor Ort.",
      ],
    ],
    scenario: "card, then a P.S.",
  },
  {
    id: "card-then-sentence",
    lang: "en",
    rows: [
      ["M", "Hi Ahmed,"],
      "",
      [
        "T",
        "The contract draft looks good to me; I've added two comments in section 4.",
      ],
      "",
      ["S", "Kind regards,"],
      ["S", "Victoria Hale"],
      ["S", "Legal Counsel"],
      ["S", "Bramley Foods plc"],
      ["S", "+44 20 7946 0331"],
      ["S", "victoria.hale@bramleyfoods.example"],
      "",
      [
        "T",
        "I'll be out of the office tomorrow afternoon, so Ruth will sign on our side.",
      ],
    ],
    scenario: "card, then a typed sentence",
  },
  {
    id: "card-then-question",
    lang: "de",
    rows: [
      ["M", "Guten Morgen Herr Schäfer,"],
      "",
      ["T", "die Fensterelemente für das Obergeschoss sind bestellt."],
      "",
      ["S", "Freundliche Grüße"],
      ["S", "Monika Graf"],
      ["S", "Bauleitung"],
      ["S", "Graf Fensterbau GmbH"],
      ["S", "Industriestraße 21, 12345 Northport"],
      ["S", "Tel. +49 30 123 45-12"],
      ["S", "m.graf@graf-fensterbau.example"],
      "",
      [
        "T",
        "Haben Sie die geänderten Maße für das Fenster im Erdgeschoss schon an die Werkstatt weitergegeben?",
      ],
    ],
    scenario: "card, then a typed question",
  },
  {
    id: "card-then-order-row",
    lang: "en",
    rows: [
      ["M", "Hi Ruth,"],
      "",
      ["T", "Here are the details for the return you asked about."],
      "",
      ["S", "Best regards,"],
      ["S", "Kevin Brandt"],
      ["S", "Customer Service"],
      ["S", "Nordhaven Supplies ApS"],
      ["S", "+45 00 00 00 40"],
      ["S", "kevin.brandt@nordhaven.example"],
      "",
      ["T", "Order: 4711-22"],
    ],
    scenario: "card, then a typed order row",
  },
  {
    from: "chris.novak@brightpath-consulting.example",
    id: "referral-card",
    lang: "en",
    rows: [
      ["M", "Hi Laura,"],
      "",
      [
        "T",
        "As discussed, I'm introducing you to the tax advisor who handled the VAT registration for our Austrian branch.",
      ],
      ["T", "Their contact details are below:"],
      "",
      ["M", "Dr. Matthias Gruber"],
      ["M", "Gruber & Partner Steuerberatung"],
      ["M", "Hafengasse 47, 1234 Northport"],
      ["M", "+43 0 000 00 40"],
      ["M", "m.gruber@gruber-partner.example"],
      "",
      ["T", "Feel free to mention my name when you call."],
      "",
      ["S", "Best,"],
      ["S", "Chris Novak"],
    ],
    scenario: "a third person's card introduced by typed text",
  },
  {
    id: "web-form",
    lang: "de",
    rows: [
      [
        "M",
        "Neue Anfrage über das Kontaktformular auf www.ferienhof-moorblick.example",
      ],
      "",
      ["M", "Name: Jonas Becker"],
      ["M", "E-Mail: jonas.becker@postfach-nord.example"],
      ["M", "Telefon: +49 30 1234567"],
      ["M", "Anreise: 14.07.2025"],
      ["M", "Abreise: 21.07.2025"],
      ["M", "Personen: 2 Erwachsene, 1 Kind"],
      [
        "M",
        "Nachricht: Ist die Ferienwohnung Heide in dieser Zeit noch frei? Wir würden gern unseren Hund mitbringen.",
      ],
      "",
      [
        "*",
        "Diese E-Mail wurde über das Kontaktformular auf ferienhof-moorblick.example gesendet.",
      ],
    ],
    scenario: "a filled-in web form",
  },
  {
    id: "fenced-card-example",
    lang: "en",
    rows: [
      ["M", "Hi Ella,"],
      "",
      [
        "T",
        "Here's the plain-text signature for the new support mailbox, as requested:",
      ],
      "",
      ["M", "```"],
      ["M", "Best regards,"],
      ["M", "Jordan Pike"],
      ["M", "Customer Support | Larkspur Software"],
      ["M", "+1 503 555 0110"],
      ["M", "support@larkspur.example"],
      ["M", "```"],
      "",
      ["T", "Let me know if you want the phone number removed."],
      "",
      ["S", "Cheers,"],
      ["S", "Mateo Alvarez"],
    ],
    scenario: "a card example inside a fenced code block",
  },
  {
    from: "marek@kranz-feinkost.example",
    id: "typed-generated-sentence-last",
    lang: "de",
    rows: [
      ["M", "Hallo Svea,"],
      "",
      ["T", "anbei der Umsatzbericht für November."],
      "",
      [
        "T",
        "Ab Januar wird diese E-Mail automatisch generiert, gib mir bis dahin bitte Feedback zum Aufbau.",
      ],
    ],
    scenario:
      "guard: a typed last sentence about a generated mail, without a closing",
  },
  {
    from: "marek@kranz-feinkost.example",
    id: "typed-links-above-card",
    lang: "de",
    rows: [
      ["M", "Hallo Svea,"],
      "",
      ["T", "beide Shops sind umgezogen, hier die neuen Adressen:"],
      "",
      ["T", `Staging: <https://staging.kranz-feinkost.example>${br}`],
      ["T", "Live: <https://www.kranz-feinkost.example>"],
      "",
      ["S", "Viele Grüße"],
      ["S", "Marek Kranz"],
      ["S", "Kranz Feinkost GmbH"],
      ["S", "Marktplatz 2, 12345 Northport"],
      ["S", "Tel. +49 30 123 30 20"],
    ],
    scenario: "guard: typed link rows with labels above a closing and card",
  },
  {
    from: "ingrid.haller@haller-moebel.example",
    id: "typed-why-receiving-question",
    lang: "en",
    rows: [
      ["M", "Hello,"],
      "",
      [
        "T",
        "your invoice notification arrives twice every month since November.",
      ],
      "",
      ["T", "Why am I receiving this email twice? Please check the contacts."],
      "",
      ["S", "Kind regards,"],
      ["S", "Ingrid Haller"],
    ],
    scenario: "guard: a typed why-am-I-receiving question above a closing",
  },
  {
    from: "info@fernhill-gaertnerei.example",
    id: "team-closing-typed-ps",
    lang: "en",
    rows: [
      ["M", "Hi Oskar,"],
      "",
      ["T", "the quote for the hedge planting is attached."],
      "",
      ["S", `Best,${br}`],
      ["S", "The Fernhill team"],
      "",
      [
        "T",
        "If you have any questions about the quote, please call Mia on Monday morning.",
      ],
    ],
    scenario:
      "guard: a person's team closing, then a typed sentence that reads like a help row",
  },
  {
    from: "info@fernhill-gaertnerei.example",
    id: "team-closing-typed-help-request",
    lang: "en",
    rows: [
      ["M", "Hi Oskar,"],
      "",
      ["T", "the planting schedule for March is attached."],
      "",
      ["S", `Best,${br}`],
      ["S", "The Fernhill team"],
      "",
      [
        "T",
        "Questions? Please book a call with Mia through our [help center](https://help.fernhill.example).",
      ],
    ],
    scenario:
      "guard: a team closing, then a help row that asks the reader to do something",
  },
  {
    from: "jana.roth@posteo.example",
    id: "typed-address-message-reference",
    lang: "de",
    rows: [
      ["M", "Guten Tag,"],
      "",
      ["T", "bitte senden Sie die Unterlagen ab sofort an diese Adresse:"],
      "",
      ["T", "Jana Roth, Lindenweg 4, 12345 Northport"],
      "",
      ["T", "Ich beziehe mich auf Ihre Nachricht mit der Kennung: RX20260114"],
    ],
    scenario:
      "guard: a typed address and a typed sentence that quotes the reference of a message",
  },
  {
    from: "jule@atelier-rabe.example",
    id: "typed-social-link-above-closing",
    lang: "de",
    rows: [
      ["M", "Hallo Frau Peters,"],
      "",
      ["T", "der Beitrag zur Eröffnung ist online, hier der Link:"],
      "",
      [
        "T",
        "[LinkedIn-Beitrag zur Eröffnung](https://www.linkedin.com/posts/atelier-rabe-example_eroeffnung)",
      ],
      "",
      ["T", "Teilen Sie ihn gern in Ihrem Netzwerk."],
      "",
      ["S", "Liebe Grüße"],
      ["S", "Jule Rabe"],
    ],
    scenario: "guard: a typed social link row above a closing",
  },
];

const absence: SectionCase[] = [
  {
    id: "out-of-office-de",
    lang: "de",
    rows: [
      ["M", "Sehr geehrte Damen und Herren,"],
      "",
      ["T", "vielen Dank für Ihre Nachricht."],
      [
        "T",
        "Vom 2. bis 13. März 2026 bin ich nicht im Büro und lese meine E-Mails nur selten.",
      ],
      [
        "T",
        "Dringende Anfragen beantwortet meine Kollegin Petra Hahn: petra.hahn@weber-elektronik.example, Tel. +49 30 123 45-22.",
      ],
      ["T", "Ihre Nachricht leite ich nicht weiter."],
      "",
      ["S", "Mit freundlichen Grüßen"],
      ["S", "Thomas Weber"],
      ["S", "Vertriebsleitung"],
      "",
      ["S", "Weber Elektronik GmbH"],
      ["S", "Hafenweg 37"],
      ["S", "12345 Northport"],
      ["S", "Tel. +49 30 123 45-0"],
      ["S", "t.weber@weber-elektronik.example"],
    ],
    scenario: "out-of-office notice with a replacement contact, then a card",
  },
  {
    id: "out-of-office-en",
    lang: "en",
    rows: [
      ["M", "Hello,"],
      "",
      [
        "T",
        "Thanks for your message. I am away until Monday 9 March and read email only now and then.",
      ],
      [
        "T",
        "If it is urgent, my colleague Ryan O'Connell can help: ryan.oconnell@clearwater-ins.example, +353 0 000 0192.",
      ],
      ["T", "Otherwise I will respond to your message on my return."],
      "",
      ["S", "Kind regards,"],
      ["S", "Siobhan Byrne"],
      ["S", "Claims Handler"],
      ["S", "Clearwater Insurance DAC"],
      ["S", "Clearwater House, 22 Quay Street, Northport, D00 X000"],
      ["S", "+353 0 000 0180"],
    ],
    scenario: "out-of-office notice with a replacement contact, then a card",
  },
  {
    from: "k.weidner@wohnbau-mitte.example",
    id: "out-of-office-group-legal-footer",
    lang: "de",
    rows: [
      ["M", "Sehr geehrte Damen und Herren,"],
      "",
      [
        "T",
        "vielen Dank für Ihre Nachricht. Bis einschließlich 8. Januar 2027 bin ich nicht im Haus und lese meine E-Mails nicht.",
      ],
      "",
      [
        "T",
        "Bei dringenden Anliegen hilft Ihnen mein Kollege Pavel Novak weiter: pavel.novak@wohnbau-mitte.example, Telefon +49 30 1234534.",
      ],
      "",
      ["S", "Freundliche Grüße"],
      "",
      ["S", "Karla Weidner"],
      "",
      ["S", `M.Sc., Energieberaterin, Dipl.-Ing.${br}`],
      ["S", "Referentin"],
      "",
      ["S", "Kompetenzteam Klimaschutz"],
      "",
      ["S", `Quartier Nord Wohnen und${br}`],
      ["S", " Bauen e.V."],
      "",
      ["S", `Telefon +49 30 123 120-14 22${br}`],
      ["S", " Mobil +49 30 1234598"],
      "",
      [
        "S",
        "E-Mail: [k.weidner@wohnbau-mitte.example](mailto:k.weidner@wohnbau-mitte.example)",
      ],
      "",
      ["S", "[www.wohnbau-mitte.example](http://www.wohnbau-mitte.example)"],
      "",
      ["S", "Besucheradresse:"],
      "",
      ["S", "Mainufer 4 | 12345 Northport"],
      "",
      ["S", "Briefpostanschrift:"],
      "",
      ["S", "Postfach 55 66 77 | 12346 Northport"],
      "",
      ["*", `**Hinweis:**${br}`],
      [
        "*",
        `**Der Empfang am Mainufer ist bis Ende Februar geschlossen.**${br}`,
      ],
      ["*", "**Pakete bitte an: Werftstraße 5 | 12345 Northport.**"],
      "",
      ["S", "![](https://www.wohnbau-mitte.example/mail/logo-nord.png)"],
      "",
      ["S", `Wohnbau Mitte in den sozialen Medien:${br}`],
      [
        "S",
        "[![Facebook](https://www.wohnbau-mitte.example/mail/fb.png)](https://www.facebook.com/quartiernord.example/) [![Instagram](https://www.wohnbau-mitte.example/mail/ig.png)](https://www.instagram.com/quartiernord.example/)",
      ],
      "",
      [
        "S",
        `Unternehmensgruppe Quartier Nord: Vorstand: Dr. Felix Amann, Rita Kolb | Vorsitz Aufsichtsrat: Max Ebel | Sitz: Northport | Amtsgericht Northport, HRB 12345${br}`,
      ],
      [
        "S",
        ` Nord Energie GmbH | Werftstraße 5 | 12345 Northport | Geschäftsführung: Rita Kolb | Amtsgericht Northport, HRB 12346${br}`,
      ],
      [
        "S",
        ` Vertraulich: Ist diese Nachricht irrtümlich bei Ihnen gelandet, sagen Sie uns bitte Bescheid und löschen Sie sie.${br}`,
      ],
      [
        "S",
        " Datenschutzhinweise: [wohnbau-mitte.example/datenschutz](https://www.wohnbau-mitte.example/datenschutz).",
      ],
    ],
    scenario:
      "out-of-office notice, then closing, name, degree row, card, notice, social row and group legal rows",
  },
];

const scripts: SectionCase[] = [
  {
    id: "ja-card",
    lang: "ja",
    rows: [
      ["M", "株式会社みなと物流"],
      ["M", "総務部 佐藤様"],
      "",
      ["M", "いつもお世話になっております。"],
      ["M", "さくら倉庫の高橋です。"],
      "",
      ["T", "先日ご依頼いただいた倉庫保管の見積書を添付いたします。"],
      ["T", "ご不明な点がございましたら、お気軽にお問い合わせください。"],
      "",
      ["S", "よろしくお願いいたします。"],
      "",
      ["S", "高橋 健一"],
      ["S", "株式会社さくら倉庫 営業部"],
      ["S", "〒000-0000 北港市港町1-2-3"],
      ["S", "TEL: 00-0000-0134 / FAX: 00-0000-0135"],
      ["S", "k.takahashi@sakura-souko.example"],
    ],
    scenario: "Japanese business letter with a card",
  },
  {
    id: "zh-card",
    lang: "zh",
    rows: [
      ["M", "王经理，您好！"],
      "",
      ["T", "附件是我们根据上周会议整理的报价单，请您查收。"],
      ["T", "如有任何问题，请随时与我联系。"],
      "",
      ["S", "此致"],
      ["S", "敬礼"],
      "",
      ["S", "李晓明"],
      ["S", "销售部经理"],
      ["S", "上海华澄贸易有限公司"],
      ["S", "地址：北港市港口路12号3楼"],
      ["S", "电话：+86 00 0000 0168"],
      ["S", "邮箱：lixiaoming@huacheng-trade.example"],
    ],
    scenario: "Chinese business letter with a card",
  },
  {
    id: "ar-card",
    lang: "ar",
    rows: [
      ["M", "السيد خالد العتيبي المحترم،"],
      "",
      ["M", "تحية طيبة وبعد،"],
      ["T", "نرفق لكم عرض السعر المحدث لتوريد أجهزة التكييف لمبنى الإدارة."],
      ["T", "نرجو تأكيد الموافقة قبل نهاية الأسبوع."],
      "",
      ["S", "وتفضلوا بقبول فائق الاحترام،"],
      ["S", "سامي الحربي"],
      ["S", "مدير المبيعات"],
      ["S", "شركة الواحة للتبريد"],
      ["S", "الرياض، طريق الملك فهد"],
      ["S", "هاتف: +966 00 000 0142"],
      ["S", "sami.alharbi@alwaha-cooling.example"],
    ],
    scenario: "Arabic business letter with a card",
  },
];

const vendorCard = [
  "Anna Schmidt",
  "Example Ltd",
  "Tel. +44 20 7946 0678",
  "anna@example.example",
  "www.example.example",
];

const typedRows: SectionCase[] = [
  {
    from: "anna@example.example",
    id: "registration-answer-below-card",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "see below."],
      "",
      ["S", "Kind regards"],
      ...coded("S", vendorCard),
      "",
      [
        "T",
        "Example Ltd is registered in England and Wales, company number 09876543, the old number 01234567 is no longer valid.",
      ],
    ],
    scenario:
      "guard: a registration sentence with an added clause below a card",
  },
  {
    from: "anna@example.example",
    id: "registration-answer-with-lead-in",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "see below."],
      "",
      ["S", "Kind regards"],
      ...coded("S", vendorCard),
      "",
      [
        "T",
        "For your vendor form: Example Ltd is registered in England and Wales, company number 09876543.",
      ],
    ],
    scenario:
      "guard: a registration sentence after a typed lead-in below a card",
  },
  {
    id: "sent-from-colleague",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Maier,"],
      "",
      ["T", "anbei die Unterlagen."],
      "",
      ["T", "Gesendet von meiner Kollegin Anna Schmidt"],
    ],
    scenario: "guard: a sent-from sentence that names no device",
  },
  {
    id: "sent-from-home-office",
    lang: "en",
    rows: [
      ["M", "Hi,"],
      "",
      ["T", "see attached."],
      "",
      ["T", "Sent from my Home Office"],
    ],
    scenario: "guard: a sent-from sentence that names no device",
  },
  ...[
    ["en", "Hi Jana,", "your account is ready.", "Welcome to the team"],
    [
      "de",
      "Hallo Jana,",
      "dein Vertrag ist da.",
      "Herzlich willkommen im Team",
    ],
    ["en", "Hi,", "great work everyone!", "Shoutout to the design team"],
    [
      "de",
      "Hallo zusammen,",
      "das Projekt ist fertig.",
      "Danke an das Marketing Team",
    ],
  ].map(
    ([lang, greeting, text, team]) =>
      ({
        id: `typed-team-row-${team.toLowerCase().replaceAll(/\W+/gu, "-")}`,
        lang,
        rows: [["M", greeting], "", ["T", text], "", ["T", team]],
        scenario: `guard: "${team}" typed at the end of a mail`,
      }) satisfies SectionCase
  ),
  {
    id: "typed-sent-by-mistake",
    lang: "en",
    rows: [
      ["M", "Hallo,"],
      "",
      ["T", "bitte ignorieren."],
      "",
      ["T", "This email was sent to the wrong recipient by mistake."],
    ],
    scenario: "guard: a typed sentence that opens like a system notice",
  },
  {
    id: "typed-forwarded-automatically",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Maier,"],
      "",
      ["T", "anbei die Rechnung."],
      "",
      ["*", "Viele Grüße"],
      ["*", "Anna Schmidt"],
      "",
      [
        "T",
        "Diese Nachricht wurde automatisch weitergeleitet, die Originalmail ging an den Vertrieb.",
      ],
    ],
    scenario:
      "guard: a system-notice opening with a typed clause below a closing",
  },
  {
    id: "typed-invoice-address",
    lang: "en",
    rows: [
      ["M", "Hi,"],
      "",
      ["T", "the invoice must go to the new entity now."],
      "",
      ["T", "Example Holding GmbH"],
      ["T", "Hauptstraße 5"],
      ["T", "12345 Northport"],
    ],
    scenario: "guard: a company and its address typed below a sentence",
  },
];

const absenceCard = (notice: string) => [
  "Viele Grüße",
  "Jana Krüger",
  "Krüger Tischlerei",
  notice,
  "Tel. +49 30 1234598",
  "www.krueger-tischlerei.example",
];

const jana = {
  author: "Jana Krüger",
  from: "jana@krueger-tischlerei.example",
};

const paul = {
  author: "Paul Weber",
  body: "Hallo Frau Krüger,\n\ndanke, passt.\n\nGruß\nPaul Weber",
  from: "paul@weber-bau.example",
};

const absenceThread = (
  id: string,
  notice: string,
  [noticeCode, card]: readonly [Code, Code] = ["F", "H"]
) =>
  ({
    ...jana,
    id,
    lang: "de",
    rows: [
      ["M", "Hallo Herr Weber,"],
      "",
      ["T", "der Termin steht."],
      "",
      ...absenceCard(notice).map((row) =>
        row === notice ? ([noticeCode, row] as const) : ([card, row] as const)
      ),
    ],
    scenario:
      noticeCode === "F"
        ? "a dated absence notice in a card that the reader saw before is folded"
        : "guard: a dated absence notice in a card that the reader saw before",
    thread: [
      {
        ...jana,
        body: [
          "Hallo Herr Weber,",
          "",
          "anbei das Angebot.",
          "",
          ...absenceCard(notice),
        ].join("\n"),
      },
      paul,
    ],
  }) satisfies SectionCase;

const absences: SectionCase[] = [
  absenceThread("thread-absence-notice-de", "Urlaub vom 2. bis 9. August"),
  absenceThread("thread-absence-notice-en", "Out of office 3–7 March"),
  absenceThread(
    "thread-absence-notice-bold",
    "**Betriebsferien vom 23.12. bis 13.1.**",
    ["*", "*"]
  ),
];

const statusRows: SectionCase[] = [
  {
    id: "sent-via-email-status",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "status of the documents:"],
      "",
      ["T", "Contract"],
      ["T", "Sent via email."],
      "",
      ["T", "Invoice"],
      ["T", "Sent via Mail."],
      "",
      ["T", "Delivery note"],
      ["T", "Still missing."],
      "",
      ["S", "Best"],
      ["S", "Kai"],
    ],
    scenario: "guard: status rows that say how a document was sent",
  },
  {
    id: "sent-via-email-answer",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "Did you get the invoice?"],
      "",
      ["T", "Sent via email."],
    ],
    scenario: "guard: a typed answer that the invoice was sent by mail",
  },
  {
    id: "sent-with-email-de",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "die Rechnung?"],
      ["T", "Gesendet mit E-Mail."],
    ],
    scenario: "guard: a German typed row about mail",
  },
  {
    id: "sent-via-mail-nl",
    lang: "nl",
    rows: [
      ["M", "Hoi,"],
      "",
      ["T", "Factuur verstuurd via mail."],
      ["T", "Verstuurd via mail"],
      "",
      ["*", "Groet,"],
      ["*", "Jan"],
    ],
    scenario: "guard: a Dutch typed row about mail",
  },
  {
    id: "mobile-line-mid-text",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "the photo of the label:"],
      ["T", "Sent from my iPhone"],
      ["T", "That is what the courier printed. Can you check it?"],
    ],
    scenario: "guard: a mobile line with typed text below it",
  },
  {
    id: "mobile-line-end",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "can you check the label?"],
      "",
      ["S", "Sent from my iPhone"],
    ],
    scenario: "a mobile line that ends the text",
  },
];

const kaiCard = [
  "Kai Berger",
  "Vertrieb",
  "ACME GmbH",
  "Hauptstr. 1, 12345 Northport",
  "Tel. +49 30 123456",
  "kai@acme.example",
];

const answerAboveCard = (id: string, answer: string, gap: boolean) => {
  const rows: Row[] = [
    ["M", "Hallo Anna,"],
    "",
    ["T", "danke für die Rückfrage."],
    "",
    ["T", answer],
  ];

  if (gap) {
    rows.push("");
  }

  return {
    from: "kai@acme.example",
    id,
    lang: "de",
    rows: [...rows, ...coded("S", kaiCard)],
    scenario: "guard: a one-row typed answer directly above a card",
  } satisfies SectionCase;
};

const cardLeads: SectionCase[] = [
  answerAboveCard("rejected-above-card", "Abgelehnt", true),
  answerAboveCard("rejected-above-card-tight", "Abgelehnt", false),
  answerAboveCard("approved-above-card", "Approved", true),
  answerAboveCard("fits-above-card", "Passt", false),
  answerAboveCard("cancelled-above-card", "Storniert", true),
  answerAboveCard("warehouse-above-card", "Lager Ost", true),
  answerAboveCard("option-above-card", "Option A", false),
  answerAboveCard("person-above-card", "Herr Weber", true),
  {
    from: "kai@acme.example",
    id: "delivery-address-below-card",
    lang: "de",
    rows: [
      ["M", "Hallo Anna,"],
      "",
      ["T", "anbei unser Angebot."],
      "",
      ["S", "Mit freundlichen Grüßen"],
      "",
      ["S", "Kai Berger"],
      ["S", "Vertrieb"],
      "",
      ["S", "ACME GmbH"],
      ["S", "Hauptstr. 1"],
      ["S", "12345 Northport"],
      "",
      ["S", "Tel.: +49 30 123456"],
      ["S", "E-Mail: kai@acme.example"],
      ["S", "Web: www.acme.example"],
      "",
      ["S", "Geschäftsführer: Dr. Henrik Paulsen"],
      ["S", "Amtsgericht Northport HRB 12345"],
      "",
      ["T", "Lieferadresse:"],
      ["T", "ACME Lager Ost"],
      ["T", "Hafenweg 3"],
      ["T", "12345 Northport"],
    ],
    scenario: "guard: a labelled delivery address typed below a full card",
  },
];

const mailboxCard = [
  "Kai Berger",
  "Vertrieb",
  "ACME GmbH",
  "Tel. +49 30 123456",
  "kai@acme.example",
];

const answerAboveMailboxCard = (id: string, answer: string, gap: boolean) => {
  const blank: Row[] = gap ? [""] : [];

  return {
    from: "kai@acme.example",
    id,
    lang: "de",
    rows: [
      ["M", "Hallo Anna,"],
      "",
      ["T", "danke für die Rückfrage."],
      "",
      ["T", answer],
      ...blank,
      ...coded("S", mailboxCard),
    ],
    scenario:
      "guard: a one-row typed answer above a card that the sender's mailbox confirms",
  } satisfies SectionCase;
};

const mailboxCardLeads: SectionCase[] = [
  answerAboveMailboxCard("rejected-above-mailbox-card", "Abgelehnt", true),
  answerAboveMailboxCard(
    "rejected-above-mailbox-card-tight",
    "Abgelehnt",
    false
  ),
  answerAboveMailboxCard("approved-above-mailbox-card", "Approved", true),
  answerAboveMailboxCard("warehouse-above-mailbox-card", "Lager Ost", true),
];

const forwardBelow: readonly Row[] = [
  "",
  ["M", "---------- Forwarded message ---------"],
  ["M", "From: Lager Nord <lager@acme.example>"],
  ["M", "Date: Mon, 2 Mar 2026 at 09:00"],
  ["M", "Subject: Bestand Ventile"],
  "",
  ["M", "Es sind noch 40 Stück auf Lager."],
];

const forwardedAnswer = (id: string, card: readonly Row[], from?: string) =>
  ({
    from,
    id,
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "siehe unten die Antwort vom Lager."],
      "",
      ...card,
      ...forwardBelow,
    ],
    scenario: "a forwarded mail below a delimited signature stays message",
  }) satisfies SectionCase;

const quarryCard: readonly Row[] = [
  ["S", "-- "],
  ["S", "Ada Lind"],
  ["S", "Vertrieb"],
  ["S", "Quarry Tools"],
  ["S", "Hauptstraße 5"],
];

const typedBelowStreet = (id: string, typed: string, lang = "de") =>
  ({
    from: "ada.lind@quarry.example",
    id,
    lang,
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "anbei die Zeichnung."],
      "",
      ...quarryCard,
      "",
      ["T", typed],
    ],
    scenario:
      "a thanks typed below a delimited card that ends with a street row",
  }) satisfies SectionCase;

const typedBelowRegister = (id: string, typed: Row) =>
  ({
    from: "ada.lind@quarry.example",
    id,
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "anbei das Angebot."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Ada Lind"],
      ["S", "Quarry Tools GmbH"],
      ["S", "Tel +49 30 1234567"],
      ["S", "ada.lind@quarry.example"],
      typed,
    ],
    scenario: "a row with a register word directly below the card",
  }) satisfies SectionCase;

const drawingRequest = {
  author: "Tom Reed",
  body: "Hi Ada,\n\ncan you send the valve drawing by Friday?\n\nThanks\nTom",
  from: "tom@lathe.example",
};

const hardRuleGaps: SectionCase[] = [
  forwardedAnswer(
    "delimiter-above-forward-header",
    [
      ["S", "--"],
      ["S", "Kai Berger"],
    ],
    "kai.berger@acme.example"
  ),
  forwardedAnswer("canonical-delimiter-above-forward-header", [
    ["S", "-- "],
    ["S", "Kai Berger"],
  ]),
  forwardedAnswer(
    "delimited-contact-card-above-forward-header",
    [
      ["S", "-- "],
      ["S", "Kai Berger"],
      ["S", "Acme Armaturen"],
      ["S", "Tel +49 30 1234567"],
    ],
    "kai.berger@acme.example"
  ),
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "unconfirmed-quote-below-confirmed-quote",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["Q", "> can you send the valve drawing by Friday?"],
      "",
      ["T", "Yes, it is attached."],
      "",
      ["T", "> Free shipping on all orders above 50 EUR"],
      "",
      ["T", "Does this offer on your website still apply?"],
      "",
      ["M", "Ada"],
    ],
    scenario:
      "a > block that no earlier mail holds, below one that the thread confirms",
    thread: [drawingRequest],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "confirmed-quotes-interleaved",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["Q", "> can you send the valve drawing by Friday?"],
      "",
      ["T", "Yes, it is attached."],
      "",
      ["Q", "> Thanks"],
      ["Q", "> Tom"],
      "",
      ["M", "Ada"],
    ],
    scenario: "guard: a short > block below a confirmed one stays quote",
    thread: [drawingRequest],
  },
  {
    author: "Ada Lind",
    from: "ada.lind@quarry.example",
    id: "two-confirmed-quotes",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["Q", "> can you send the valve drawing by Friday?"],
      "",
      ["T", "Yes, it is attached."],
      "",
      ["Q", "> And the price list for the flanges, please."],
      "",
      ["T", "That one follows on Monday."],
      "",
      ["M", "Ada"],
    ],
    scenario: "guard: two > blocks that the thread confirms each stay quote",
    thread: [
      {
        ...drawingRequest,
        body: "Hi Ada,\n\ncan you send the valve drawing by Friday?\n\nAnd the price list for the flanges, please.\n\nThanks\nTom",
      },
    ],
  },
  typedBelowStreet("danke-below-delimited-street", "Danke"),
  typedBelowStreet("vielen-dank-below-delimited-street", "Vielen Dank!"),
  typedBelowStreet("thanks-below-delimited-street", "Thanks", "en"),
  {
    from: "ada.lind@quarry.example",
    id: "delimited-card-with-street",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "anbei die Zeichnung."],
      "",
      ...quarryCard,
      ["S", "Northport"],
    ],
    scenario: "guard: a delimited card that ends below its street row",
  },
  typedBelowRegister("court-sentence-below-card", [
    "T",
    "Amtsgericht Northport, Termin am 5.",
  ]),
  typedBelowRegister("seat-sentence-below-card", [
    "T",
    "Sitz: Northport, Termin am 5.",
  ]),
  typedBelowRegister("court-register-row-below-card", [
    "S",
    "Amtsgericht Northport, HRB 12345",
  ]),
  typedBelowRegister("court-row-below-card", ["S", "Amtsgericht Northport"]),
];

const typedCodes = new Map(
  Object.entries({
    "short-line-will-do-directly-above-bare-card-mail-0": "M T T F F F F F",
    "short-line-will-do-directly-above-bare-card-mail-2": "M T F F F F F F",
    "short-line-will-do-directly-above-bare-card-mail-4": "M T F F F F F F",
    "short-line-will-do-paragraph-above-bare-card-mail-0": "M T T F F F F F",
    "short-line-will-do-paragraph-above-bare-card-mail-2": "M T F F F F F F",
    "short-line-will-do-paragraph-above-bare-card-mail-4": "M T F F F F F F",
    "short-line-will-do-paragraph-below-bare-card-mail-0": "M T F F F F F F",
    "short-line-will-do-paragraph-below-bare-card-mail-2": "M T H H H H H F",
    "short-line-will-do-paragraph-below-bare-card-mail-4": "M T H H H H H F",
    "short-line-will-do-directly-below-bare-card-mail-0": "M T F F F F F F",
    "short-line-will-do-directly-below-bare-card-mail-2": "M T H H H H H F",
    "short-line-will-do-directly-below-bare-card-mail-4": "M T H H H H H F",
    "short-line-nein-directly-above-bare-card-mail-0": "M T T F F F F F",
    "short-line-nein-directly-above-bare-card-mail-2": "M T F F F F F F",
    "short-line-nein-directly-above-bare-card-mail-4": "M T F F F F F F",
    "short-line-nein-paragraph-above-bare-card-mail-0": "M T T F F F F F",
    "short-line-nein-paragraph-above-bare-card-mail-2": "M T F F F F F F",
    "short-line-nein-paragraph-above-bare-card-mail-4": "M T F F F F F F",
    "short-line-nein-paragraph-below-bare-card-mail-0": "M T F F F F F F",
    "short-line-nein-paragraph-below-bare-card-mail-2": "M T H H H H H F",
    "short-line-nein-paragraph-below-bare-card-mail-4": "M T H H H H H F",
    "short-line-nein-directly-below-bare-card-mail-0": "M T F F F F F F",
    "short-line-nein-directly-below-bare-card-mail-2": "M T H H H H H F",
    "short-line-nein-directly-below-bare-card-mail-4": "M T H H H H H F",
    "short-line-call-me-directly-above-bare-card-mail-0": "M T T F F F F F",
    "short-line-call-me-directly-above-bare-card-mail-2": "M T F F F F F F",
    "short-line-call-me-directly-above-bare-card-mail-4": "M T F F F F F F",
    "short-line-call-me-paragraph-above-bare-card-mail-0": "M T T F F F F F",
    "short-line-call-me-paragraph-above-bare-card-mail-2": "M T F F F F F F",
    "short-line-call-me-paragraph-above-bare-card-mail-4": "M T F F F F F F",
    "short-line-call-me-paragraph-below-bare-card-mail-0": "M T F F F F F F",
    "short-line-call-me-paragraph-below-bare-card-mail-2": "M T H H H H H F",
    "short-line-call-me-paragraph-below-bare-card-mail-4": "M T H H H H H F",
    "short-line-call-me-directly-below-bare-card-mail-0": "M T F F F F F F",
    "short-line-call-me-directly-below-bare-card-mail-2": "M T H H H H H F",
    "short-line-call-me-directly-below-bare-card-mail-4": "M T H H H H H F",
    "short-line-will-do-below-bare-card-later-only-mail-2": "M T H H H H H F",
    "short-line-will-do-below-bare-card-later-only-mail-4": "M T H H H H H F",
    "short-line-will-do-below-bare-card-later-only-mail-6": "M T H H H H H F",
    "short-line-will-do-above-bare-card-later-only-mail-2": "M T T F F F F F",
    "short-line-will-do-above-bare-card-later-only-mail-4": "M T F F F F F F",
    "short-line-will-do-above-bare-card-later-only-mail-6": "M T F F F F F F",
    "short-line-nein-below-bare-card-later-only-mail-2": "M T H H H H H F",
    "short-line-nein-below-bare-card-later-only-mail-4": "M T H H H H H F",
    "short-line-nein-below-bare-card-later-only-mail-6": "M T H H H H H F",
    "short-line-nein-above-bare-card-later-only-mail-2": "M T T F F F F F",
    "short-line-nein-above-bare-card-later-only-mail-4": "M T F F F F F F",
    "short-line-nein-above-bare-card-later-only-mail-6": "M T F F F F F F",
    "short-line-call-me-below-bare-card-later-only-mail-2": "M T H H H H H F",
    "short-line-call-me-below-bare-card-later-only-mail-4": "M T H H H H H F",
    "short-line-call-me-below-bare-card-later-only-mail-6": "M T H H H H H F",
    "short-line-call-me-above-bare-card-later-only-mail-2": "M T T F F F F F",
    "short-line-call-me-above-bare-card-later-only-mail-4": "M T F F F F F F",
    "short-line-call-me-above-bare-card-later-only-mail-6": "M T F F F F F F",
    "short-line-danke-paragraph-below-signed-card-mail-0": "M T F F F F F F T",
    "short-line-danke-paragraph-below-signed-card-mail-2": "M T F F F F F F T",
    "short-line-danke-paragraph-below-signed-card-mail-4": "M T F F F F F F T",
    "short-line-danke-directly-below-signed-card-mail-0": "M T F F F F F F T",
    "short-line-danke-directly-below-signed-card-mail-2": "M T F F F F F F T",
    "short-line-danke-directly-below-signed-card-mail-4": "M T F F F F F F T",
    "short-line-danke-below-name-signed-card-mail-0": "M T M M T",
    "short-line-danke-below-name-signed-card-mail-2": "M T M M T",
    "short-line-danke-below-name-signed-card-mail-4": "M T M M T",
    "short-line-thanks-paragraph-below-signed-card-mail-0": "M T F F F F F F T",
    "short-line-thanks-paragraph-below-signed-card-mail-2": "M T F F F F F F T",
    "short-line-thanks-paragraph-below-signed-card-mail-4": "M T F F F F F F T",
    "short-line-thanks-directly-below-signed-card-mail-0": "M T F F F F F F T",
    "short-line-thanks-directly-below-signed-card-mail-2": "M T F F F F F F T",
    "short-line-thanks-directly-below-signed-card-mail-4": "M T F F F F F F T",
    "short-line-thanks-below-name-signed-card-mail-0": "M T M M T",
    "short-line-thanks-below-name-signed-card-mail-2": "M T M M T",
    "short-line-thanks-below-name-signed-card-mail-4": "M T M M T",
    "short-line-call-me-paragraph-below-signed-card-mail-0":
      "M T F F F F F F F",
    "short-line-call-me-paragraph-below-signed-card-mail-2":
      "M T H H H H H H F",
    "short-line-call-me-paragraph-below-signed-card-mail-4":
      "M T H H H H H H F",
    "short-line-call-me-directly-below-signed-card-mail-0": "M T F F F F F F F",
    "short-line-call-me-directly-below-signed-card-mail-2": "M T H H H H H H F",
    "short-line-call-me-directly-below-signed-card-mail-4": "M T H H H H H H F",
    "short-line-call-me-below-name-signed-card-mail-0": "M T F F F",
    "short-line-call-me-below-name-signed-card-mail-2": "M T H H F",
    "short-line-call-me-below-name-signed-card-mail-4": "M T H H F",
    "short-line-tom-paragraph-below-signed-card-mail-0": "M T F F F F F F T",
    "short-line-tom-paragraph-below-signed-card-mail-2": "M T F F F F F F T",
    "short-line-tom-paragraph-below-signed-card-mail-4": "M T F F F F F F T",
    "short-line-tom-directly-below-signed-card-mail-0": "M T F F F F F F T",
    "short-line-tom-directly-below-signed-card-mail-2": "M T F F F F F F T",
    "short-line-tom-directly-below-signed-card-mail-4": "M T F F F F F F T",
    "short-line-tom-below-name-signed-card-mail-0": "M T M M T",
    "short-line-tom-below-name-signed-card-mail-2": "M T F F T",
    "short-line-tom-below-name-signed-card-mail-4": "M T F F T",
    "short-line-danke-directly-below-register-row-mail-0":
      "M T H H H H H H H F",
    "short-line-danke-directly-below-register-row-mail-2":
      "M T H H H H H H H F",
    "short-line-danke-directly-below-register-row-mail-4":
      "M T H H H H H H H F",
    "short-line-danke-paragraph-below-register-row-mail-0":
      "M T H H H H H H H F",
    "short-line-danke-paragraph-below-register-row-mail-2":
      "M T H H H H H H H F",
    "short-line-danke-paragraph-below-register-row-mail-4":
      "M T H H H H H H H F",
    "short-line-thanks-directly-below-register-row-mail-0":
      "M T H H H H H H H F",
    "short-line-thanks-directly-below-register-row-mail-2":
      "M T H H H H H H H F",
    "short-line-thanks-directly-below-register-row-mail-4":
      "M T H H H H H H H F",
    "short-line-thanks-paragraph-below-register-row-mail-0":
      "M T H H H H H H H F",
    "short-line-thanks-paragraph-below-register-row-mail-2":
      "M T H H H H H H H F",
    "short-line-thanks-paragraph-below-register-row-mail-4":
      "M T H H H H H H H F",
    "short-line-na-gut-directly-below-register-row-mail-0":
      "M T H H H H H H H F",
    "short-line-na-gut-directly-below-register-row-mail-2":
      "M T H H H H H H H F",
    "short-line-na-gut-directly-below-register-row-mail-4":
      "M T H H H H H H H F",
    "short-line-na-gut-paragraph-below-register-row-mail-0":
      "M T H H H H H H H F",
    "short-line-na-gut-paragraph-below-register-row-mail-2":
      "M T H H H H H H H F",
    "short-line-na-gut-paragraph-below-register-row-mail-4":
      "M T H H H H H H H F",
    "short-line-call-me-directly-below-register-row-mail-0":
      "M T F F F F F F F T",
    "short-line-call-me-directly-below-register-row-mail-2":
      "M T F F F F F F F T",
    "short-line-call-me-directly-below-register-row-mail-4":
      "M T F F F F F F F T",
    "short-line-call-me-paragraph-below-register-row-mail-0":
      "M T F F F F F F F T",
    "short-line-call-me-paragraph-below-register-row-mail-2":
      "M T F F F F F F F T",
    "short-line-call-me-paragraph-below-register-row-mail-4":
      "M T F F F F F F F T",
    "own-link-www-quarry-example-paragraph-above-kind-regards-mail-0":
      "M T M F F F F F F",
    "own-link-www-quarry-example-paragraph-above-kind-regards-mail-2":
      "M T M H H H H H H",
    "own-link-www-quarry-example-paragraph-above-kind-regards-mail-4":
      "M T M H H H H H H",
    "own-link-www-quarry-example-paragraph-above-kind-regards-mail-6":
      "M T M H H H H H H",
    "own-link-www-quarry-example-directly-above-kind-regards-mail-0":
      "M T M F F F F F F",
    "own-link-www-quarry-example-directly-above-kind-regards-mail-2":
      "M T M H H H H H H",
    "own-link-www-quarry-example-directly-above-kind-regards-mail-4":
      "M T M H H H H H H",
    "own-link-www-quarry-example-directly-above-kind-regards-mail-6":
      "M T M H H H H H H",
    "own-link-www-quarry-example-paragraph-above-lg-mail-0":
      "M T M F F F F F F",
    "own-link-www-quarry-example-paragraph-above-lg-mail-2":
      "M T M H H H H H H",
    "own-link-www-quarry-example-paragraph-above-lg-mail-4":
      "M T M H H H H H H",
    "own-link-www-quarry-example-paragraph-above-lg-mail-6":
      "M T M H H H H H H",
    "own-link-www-quarry-example-directly-above-lg-mail-0": "M T M F F F F F F",
    "own-link-www-quarry-example-directly-above-lg-mail-2": "M T M H H H H H H",
    "own-link-www-quarry-example-directly-above-lg-mail-4": "M T M H H H H H H",
    "own-link-www-quarry-example-directly-above-lg-mail-6": "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-paragraph-above-kind-regards-mail-0":
      "M T M F F F F F F",
    "own-link-ada-lind-quarry-example-paragraph-above-kind-regards-mail-2":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-paragraph-above-kind-regards-mail-4":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-paragraph-above-kind-regards-mail-6":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-directly-above-kind-regards-mail-0":
      "M T M F F F F F F",
    "own-link-ada-lind-quarry-example-directly-above-kind-regards-mail-2":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-directly-above-kind-regards-mail-4":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-directly-above-kind-regards-mail-6":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-paragraph-above-lg-mail-0":
      "M T M F F F F F F",
    "own-link-ada-lind-quarry-example-paragraph-above-lg-mail-2":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-paragraph-above-lg-mail-4":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-paragraph-above-lg-mail-6":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-directly-above-lg-mail-0":
      "M T M F F F F F F",
    "own-link-ada-lind-quarry-example-directly-above-lg-mail-2":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-directly-above-lg-mail-4":
      "M T M H H H H H H",
    "own-link-ada-lind-quarry-example-directly-above-lg-mail-6":
      "M T M H H H H H H",
    "own-link-https-quarry-example-upload-paragraph-above-kind-regards-mail-0":
      "M T T F F F F F F",
    "own-link-https-quarry-example-upload-paragraph-above-kind-regards-mail-2":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-paragraph-above-kind-regards-mail-4":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-paragraph-above-kind-regards-mail-6":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-directly-above-kind-regards-mail-0":
      "M T T F F F F F F",
    "own-link-https-quarry-example-upload-directly-above-kind-regards-mail-2":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-directly-above-kind-regards-mail-4":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-directly-above-kind-regards-mail-6":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-paragraph-above-lg-mail-0":
      "M T T F F F F F F",
    "own-link-https-quarry-example-upload-paragraph-above-lg-mail-2":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-paragraph-above-lg-mail-4":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-paragraph-above-lg-mail-6":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-directly-above-lg-mail-0":
      "M T T F F F F F F",
    "own-link-https-quarry-example-upload-directly-above-lg-mail-2":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-directly-above-lg-mail-4":
      "M T T H H H H H H",
    "own-link-https-quarry-example-upload-directly-above-lg-mail-6":
      "M T T H H H H H H",
    "card-below-heading-billing-address-after-signed-mails-mail-2":
      "M T H H H H H",
    "card-below-heading-billing-address-after-signed-mails-mail-4":
      "M T F F F F F",
    "card-below-heading-billing-address-after-signed-mails-mail-6":
      "T T F F F F F",
    "card-below-heading-invoice-to-after-signed-mails-mail-2": "M T H H H H H",
    "card-below-heading-invoice-to-after-signed-mails-mail-4": "M T F F F F F",
    "card-below-heading-invoice-to-after-signed-mails-mail-6": "T T F F F F F",
    "card-below-heading-rechnung-an-after-signed-mails-mail-2": "M T H H H H H",
    "card-below-heading-rechnung-an-after-signed-mails-mail-4": "M T F F F F F",
    "card-below-heading-rechnung-an-after-signed-mails-mail-6": "T T F F F F F",
    "card-below-heading-rechnungsadresse-after-signed-mails-mail-2":
      "M T H H H H H",
    "card-below-heading-rechnungsadresse-after-signed-mails-mail-4":
      "M T F F F F F",
    "card-below-heading-rechnungsadresse-after-signed-mails-mail-6":
      "T T F F F F F",
    "card-below-heading-kontakt-after-signed-mails-mail-2": "M T H H H H H",
    "card-below-heading-kontakt-after-signed-mails-mail-4": "M T F F F F F",
    "card-below-heading-kontakt-after-signed-mails-mail-6": "T T F F F F F",
    "card-below-heading-meine-daten-after-signed-mails-mail-2": "M T H H H H H",
    "card-below-heading-meine-daten-after-signed-mails-mail-4": "M T F F F F F",
    "card-below-heading-meine-daten-after-signed-mails-mail-6": "T T F F F F F",
    "card-below-heading-japanese-ship-to-after-signed-mails-mail-2":
      "M T H H H H H",
    "card-below-heading-japanese-ship-to-after-signed-mails-mail-4":
      "M T F F F F F",
    "card-below-heading-japanese-ship-to-after-signed-mails-mail-6":
      "T T F F F F F",
    "card-below-heading-ship-it-to-after-signed-mails-mail-2": "M T H H H H H",
    "card-below-heading-ship-it-to-after-signed-mails-mail-4": "M T F F F F F",
    "card-below-heading-ship-it-to-after-signed-mails-mail-6": "T T F F F F F",
    "card-below-heading-billing-address-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-billing-address-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-billing-address-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-billing-address-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-billing-address-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-billing-address-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-invoice-to-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-invoice-to-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-invoice-to-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-invoice-to-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-invoice-to-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-invoice-to-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-rechnung-an-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-rechnung-an-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-rechnung-an-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-rechnung-an-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-rechnung-an-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-rechnung-an-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-rechnungsadresse-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-rechnungsadresse-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-rechnungsadresse-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-rechnungsadresse-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-rechnungsadresse-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-rechnungsadresse-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-kontakt-directly-every-mail-mail-0": "M T T F F F F F",
    "card-below-heading-kontakt-directly-every-mail-mail-2": "M T T F F F F F",
    "card-below-heading-kontakt-directly-every-mail-mail-4": "M T T F F F F F",
    "card-below-heading-kontakt-paragraph-every-mail-mail-0": "M T T F F F F F",
    "card-below-heading-kontakt-paragraph-every-mail-mail-2": "M T T F F F F F",
    "card-below-heading-kontakt-paragraph-every-mail-mail-4": "M T T F F F F F",
    "card-below-heading-meine-daten-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-meine-daten-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-meine-daten-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-meine-daten-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-meine-daten-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-meine-daten-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-japanese-ship-to-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-japanese-ship-to-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-japanese-ship-to-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-japanese-ship-to-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-japanese-ship-to-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-japanese-ship-to-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-ship-it-to-directly-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-ship-it-to-directly-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-ship-it-to-directly-every-mail-mail-4":
      "M T T F F F F F",
    "card-below-heading-ship-it-to-paragraph-every-mail-mail-0":
      "M T T F F F F F",
    "card-below-heading-ship-it-to-paragraph-every-mail-mail-2":
      "M T T F F F F F",
    "card-below-heading-ship-it-to-paragraph-every-mail-mail-4":
      "M T T F F F F F",
    "typed-phone-below-bare-card-mail-2": "T H H H F H F",
    "typed-phone-below-bare-card-mail-4": "T M",
    "typed-phone-below-bare-card-mail-6": "T M F F F F F",
    "typed-phone-paragraph-below-signed-card-mail-2": "T H H H H F H F",
    "typed-phone-paragraph-below-signed-card-mail-4": "T H H H H H H F",
    "folded-row-1000-eur-directly-above-card-mail-0": "M T T F F F F F",
    "folded-row-1000-eur-directly-above-card-mail-2": "M T F F F F F F",
    "folded-row-1000-eur-directly-above-card-mail-4": "M T F F F F F F",
    "folded-row-1000-eur-directly-above-card-mail-6": "M T F F F F F F",
    "folded-row-1000-eur-directly-below-card-mail-0": "M T F F F F F F",
    "folded-row-1000-eur-directly-below-card-mail-2": "M T H H H H H F",
    "folded-row-1000-eur-directly-below-card-mail-4": "M T H H H H H F",
    "folded-row-1000-eur-directly-below-card-mail-6": "M T H H H H H F",
    "folded-row-zimmer-204-directly-above-card-mail-0": "M T T F F F F F",
    "folded-row-zimmer-204-directly-above-card-mail-2": "M T F F F F F F",
    "folded-row-zimmer-204-directly-above-card-mail-4": "M T F F F F F F",
    "folded-row-zimmer-204-directly-above-card-mail-6": "M T F F F F F F",
    "folded-row-zimmer-204-directly-below-card-mail-0": "M T F F F F F F",
    "folded-row-zimmer-204-directly-below-card-mail-2": "M T H H H H H F",
    "folded-row-zimmer-204-directly-below-card-mail-4": "M T H H H H H F",
    "folded-row-zimmer-204-directly-below-card-mail-6": "M T H H H H H F",
    "short-line-will-do-directly-below-delimited-card-mail-0":
      "M T H H H H H H F",
    "short-line-will-do-directly-below-delimited-card-mail-2":
      "M T H H H H H H F",
    "short-line-will-do-directly-below-delimited-card-mail-4":
      "M T H H H H H H F",
    "short-line-will-do-paragraph-below-delimited-card-mail-0":
      "M T H H H H H H F",
    "short-line-will-do-paragraph-below-delimited-card-mail-2":
      "M T H H H H H H F",
    "short-line-will-do-paragraph-below-delimited-card-mail-4":
      "M T H H H H H H F",
    "short-line-am-freitag-directly-below-delimited-card-mail-0":
      "M T H H H H H H F",
    "short-line-am-freitag-directly-below-delimited-card-mail-2":
      "M T H H H H H H F",
    "short-line-am-freitag-directly-below-delimited-card-mail-4":
      "M T H H H H H H F",
    "short-line-am-freitag-paragraph-below-delimited-card-mail-0":
      "M T H H H H H H F",
    "short-line-am-freitag-paragraph-below-delimited-card-mail-2":
      "M T H H H H H H F",
    "short-line-am-freitag-paragraph-below-delimited-card-mail-4":
      "M T H H H H H H F",
    "short-line-call-me-directly-below-delimited-card-mail-0":
      "M T H H H H H H F",
    "short-line-call-me-directly-below-delimited-card-mail-2":
      "M T H H H H H H F",
    "short-line-call-me-directly-below-delimited-card-mail-4":
      "M T H H H H H H F",
    "short-line-call-me-paragraph-below-delimited-card-mail-0":
      "M T H H H H H H F",
    "short-line-call-me-paragraph-below-delimited-card-mail-2":
      "M T H H H H H H F",
    "short-line-call-me-paragraph-below-delimited-card-mail-4":
      "M T H H H H H H F",
    "sent-before-note-below-card-mail-0": "M T F F F F F F T",
    "sent-before-note-below-card-mail-2": "M T H H H H H H T",
    "sent-before-note-below-card-mail-4": "M T H H H H H H T",
    "bare-card-once-seen-mail-0": "M T F F F F F",
    "bare-card-once-seen-mail-2": "M T H H H H H",
    "bare-card-once-seen-mail-4": "M T H H H H H",
    "bare-card-once-seen-mail-6": "M T H H H H H",
    "signed-card-once-seen-mail-2": "M T H H H H H H",
    "signed-card-once-seen-mail-4": "M T H H H H H H",
    "signed-card-once-seen-mail-6": "M T H H H H H H",
    "titled-card-and-slogan-once-seen-mail-2": "M T H H H H H H F",
    "titled-card-and-slogan-once-seen-mail-4": "M T H H H H H H F",
    "titled-card-and-slogan-once-seen-mail-6": "M T H H H H H H F",
    "first-name-title-register-card-once-seen-mail-2": "M T H H H H H H H H H",
    "first-name-title-register-card-once-seen-mail-4": "M T H H H H H H H H H",
    "first-name-title-register-card-once-seen-mail-6": "M T H H H H H H H H H",
    "sign-off-and-first-name-sent-before-mail-4": "M T H H",
    "delimited-card-rule-and-notice": "M T H H H H H H H H",
    "short-line-will-do-below-legal-rows-mail-0": "M T F F F F F F F F F",
    "short-line-will-do-below-legal-rows-mail-2": "M T H H H H H H H H F",
    "short-line-will-do-below-legal-rows-mail-4": "M T H H H H H H H H F",
    "short-line-will-do-below-legal-rows-bare-card-mail-0":
      "M T F F F F F F F F",
    "short-line-will-do-below-legal-rows-bare-card-mail-2":
      "M T H H H H H H H F",
    "short-line-will-do-below-legal-rows-bare-card-mail-4":
      "M T H H H H H H H F",
    "short-line-will-do-below-notice-mail-0": "M T F F F F F F F F",
    "short-line-will-do-below-notice-mail-2": "M T H H H H H H H F",
    "short-line-will-do-below-notice-mail-4": "M T H H H H H H H F",
    "short-line-nein-below-legal-rows-mail-0": "M T F F F F F F F F F",
    "short-line-nein-below-legal-rows-mail-2": "M T H H H H H H H H F",
    "short-line-nein-below-legal-rows-mail-4": "M T H H H H H H H H F",
    "short-line-nein-below-legal-rows-bare-card-mail-0": "M T F F F F F F F F",
    "short-line-nein-below-legal-rows-bare-card-mail-2": "M T H H H H H H H F",
    "short-line-nein-below-legal-rows-bare-card-mail-4": "M T H H H H H H H F",
    "short-line-nein-below-notice-mail-0": "M T F F F F F F F F",
    "short-line-nein-below-notice-mail-2": "M T H H H H H H H F",
    "short-line-nein-below-notice-mail-4": "M T H H H H H H H F",
    "short-line-ok-below-legal-rows-mail-0": "M T F F F F F F F F F",
    "short-line-ok-below-legal-rows-mail-2": "M T H H H H H H H H F",
    "short-line-ok-below-legal-rows-mail-4": "M T H H H H H H H H F",
    "short-line-ok-below-legal-rows-bare-card-mail-0": "M T F F F F F F F F",
    "short-line-ok-below-legal-rows-bare-card-mail-2": "M T H H H H H H H F",
    "short-line-ok-below-legal-rows-bare-card-mail-4": "M T H H H H H H H F",
    "short-line-ok-below-notice-mail-0": "M T F F F F F F F F",
    "short-line-ok-below-notice-mail-2": "M T H H H H H H H F",
    "short-line-ok-below-notice-mail-4": "M T H H H H H H H F",
    "short-line-1000-eur-below-legal-rows-mail-0": "M T F F F F F F F F F",
    "short-line-1000-eur-below-legal-rows-mail-2": "M T H H H H H H H H F",
    "short-line-1000-eur-below-legal-rows-mail-4": "M T H H H H H H H H F",
    "short-line-1000-eur-below-legal-rows-bare-card-mail-0":
      "M T F F F F F F F F",
    "short-line-1000-eur-below-legal-rows-bare-card-mail-2":
      "M T H H H H H H H F",
    "short-line-1000-eur-below-legal-rows-bare-card-mail-4":
      "M T H H H H H H H F",
    "short-line-1000-eur-below-notice-mail-0": "M T F F F F F F F F",
    "short-line-1000-eur-below-notice-mail-2": "M T H H H H H H H F",
    "short-line-1000-eur-below-notice-mail-4": "M T H H H H H H H F",
    "short-line-zimmer-204-below-legal-rows-mail-0": "M T F F F F F F F F F",
    "short-line-zimmer-204-below-legal-rows-mail-2": "M T H H H H H H H H F",
    "short-line-zimmer-204-below-legal-rows-mail-4": "M T H H H H H H H H F",
    "short-line-zimmer-204-below-legal-rows-bare-card-mail-0":
      "M T F F F F F F F F",
    "short-line-zimmer-204-below-legal-rows-bare-card-mail-2":
      "M T H H H H H H H F",
    "short-line-zimmer-204-below-legal-rows-bare-card-mail-4":
      "M T H H H H H H H F",
    "short-line-zimmer-204-below-notice-mail-0": "M T F F F F F F F F",
    "short-line-zimmer-204-below-notice-mail-2": "M T H H H H H H H F",
    "short-line-zimmer-204-below-notice-mail-4": "M T H H H H H H H F",
    "register-word-sentence-vat-is-included-mail-0": "M T F F F F F F F",
    "register-word-sentence-vat-is-included-mail-2": "M T H H H H H H F",
    "register-word-sentence-vat-is-included-mail-4": "M T H H H H H H F",
    "register-word-sentence-vat-is-included-mail-6": "M T H H H H H H F",
    "register-word-sentence-zzgl-ust-mail-0": "M T F F F F F F F",
    "register-word-sentence-zzgl-ust-mail-2": "M T H H H H H H F",
    "register-word-sentence-zzgl-ust-mail-4": "M T H H H H H H F",
    "register-word-sentence-zzgl-ust-mail-6": "M T H H H H H H F",
    "register-word-sentence-geschaftsfuhrung-ist-informiert-mail-0":
      "M T F F F F F F F",
    "register-word-sentence-geschaftsfuhrung-ist-informiert-mail-2":
      "M T H H H H H H F",
    "register-word-sentence-geschaftsfuhrung-ist-informiert-mail-4":
      "M T H H H H H H F",
    "register-word-sentence-geschaftsfuhrung-ist-informiert-mail-6":
      "M T H H H H H H F",
    "register-word-sentence-hrb-auszug-anbei-mail-0": "M T F F F F F F F",
    "register-word-sentence-hrb-auszug-anbei-mail-2": "M T H H H H H H F",
    "register-word-sentence-hrb-auszug-anbei-mail-4": "M T H H H H H H F",
    "register-word-sentence-hrb-auszug-anbei-mail-6": "M T H H H H H H F",
    "register-word-sentence-zzgl-mwst-190-eur-mail-0": "M T F F F F F F F",
    "register-word-sentence-zzgl-mwst-190-eur-mail-2": "M T H H H H H H F",
    "register-word-sentence-zzgl-mwst-190-eur-mail-4": "M T H H H H H H F",
    "register-word-sentence-zzgl-mwst-190-eur-mail-6": "M T H H H H H H F",
    "register-word-sentence-plus-vat-of-250-eur-mail-0": "M T F F F F F F F",
    "register-word-sentence-plus-vat-of-250-eur-mail-2": "M T H H H H H H F",
    "register-word-sentence-plus-vat-of-250-eur-mail-4": "M T H H H H H H F",
    "register-word-sentence-plus-vat-of-250-eur-mail-6": "M T H H H H H H F",
    "register-word-sentence-vat-1200-usd-mail-0": "M T F F F F F F F",
    "register-word-sentence-vat-1200-usd-mail-2": "M T H H H H H H F",
    "register-word-sentence-vat-1200-usd-mail-4": "M T H H H H H H F",
    "register-word-sentence-vat-1200-usd-mail-6": "M T H H H H H H F",
    "register-word-sentence-ust-in-2024-gezahlt-mail-0": "M T F F F F F F F",
    "register-word-sentence-ust-in-2024-gezahlt-mail-2": "M T H H H H H H F",
    "register-word-sentence-ust-in-2024-gezahlt-mail-4": "M T H H H H H H F",
    "register-word-sentence-ust-in-2024-gezahlt-mail-6": "M T H H H H H H F",
    "register-word-sentence-uid-12345-mail-0": "M T F F F F F F F",
    "register-word-sentence-uid-12345-mail-2": "M T H H H H H H F",
    "register-word-sentence-uid-12345-mail-4": "M T H H H H H H F",
    "register-word-sentence-uid-12345-mail-6": "M T H H H H H H F",
    "register-word-sentence-hr-b2b-2024-mail-0": "M T F F F F F F F",
    "register-word-sentence-hr-b2b-2024-mail-2": "M T H H H H H H F",
    "register-word-sentence-hr-b2b-2024-mail-4": "M T H H H H H H F",
    "register-word-sentence-hr-b2b-2024-mail-6": "M T H H H H H H F",
    "register-word-sentence-amtsgericht-northport-hat-angerufen-mail-0":
      "M T F F F F F F F",
    "register-word-sentence-amtsgericht-northport-hat-angerufen-mail-2":
      "M T H H H H H H F",
    "register-word-sentence-amtsgericht-northport-hat-angerufen-mail-4":
      "M T H H H H H H F",
    "register-word-sentence-amtsgericht-northport-hat-angerufen-mail-6":
      "M T H H H H H H F",
    "register-word-sentence-handelsregister-auszug-anbei-mail-0":
      "M T F F F F F F F",
    "register-word-sentence-handelsregister-auszug-anbei-mail-2":
      "M T H H H H H H F",
    "register-word-sentence-handelsregister-auszug-anbei-mail-4":
      "M T H H H H H H F",
    "register-word-sentence-handelsregister-auszug-anbei-mail-6":
      "M T H H H H H H F",
    "register-word-sentence-geschaftsfuhrung-freigabe-erteilt-mail-0":
      "M T F F F F F F T",
    "register-word-sentence-geschaftsfuhrung-freigabe-erteilt-mail-2":
      "M T H H H H H H T",
    "register-word-sentence-geschaftsfuhrung-freigabe-erteilt-mail-4":
      "M T H H H H H H T",
    "register-word-sentence-geschaftsfuhrung-freigabe-erteilt-mail-6":
      "M T H H H H H H T",
    "register-word-sentence-registered-in-germany-since-2020-mail-0":
      "M T F F F F F F F",
    "register-word-sentence-registered-in-germany-since-2020-mail-2":
      "M T H H H H H H F",
    "register-word-sentence-registered-in-germany-since-2020-mail-4":
      "M T H H H H H H F",
    "register-word-sentence-registered-in-germany-since-2020-mail-6":
      "M T H H H H H H F",
    "register-word-sentence-registered-office-see-attachment-mail-0":
      "M T F F F F F F T",
    "register-word-sentence-registered-office-see-attachment-mail-2":
      "M T H H H H H H T",
    "register-word-sentence-registered-office-see-attachment-mail-4":
      "M T H H H H H H T",
    "register-word-sentence-registered-office-see-attachment-mail-6":
      "M T H H H H H H T",
    "register-word-sentence-company-no-is-0815-mail-0": "M T F F F F F F F",
    "register-word-sentence-company-no-is-0815-mail-2": "M T H H H H H H F",
    "register-word-sentence-company-no-is-0815-mail-4": "M T H H H H H H F",
    "register-word-sentence-company-no-is-0815-mail-6": "M T H H H H H H F",
    "register-row-paragraph-below-card-register-court-mail-4":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-register-court-mail-6":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-vat-id-mail-4": "M T H H H H H H H",
    "register-row-paragraph-below-card-vat-id-mail-6": "M T H H H H H H H",
    "register-row-paragraph-below-card-managing-director-mail-4":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-managing-director-mail-6":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-registered-in-mail-4":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-registered-in-mail-6":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-company-number-mail-4":
      "M T H H H H H H H",
    "register-row-paragraph-below-card-company-number-mail-6":
      "M T H H H H H H H",
    "signed-above-card-first-name-alone-mail-4": "M T H H H H H H",
    "signed-above-card-first-name-alone-mail-6": "M T H H H H H H",
    "signed-above-card-first-name-below-short-closing-mail-4":
      "M T T H H H H H H",
    "signed-above-card-first-name-below-short-closing-mail-6":
      "M T T H H H H H H",
    "signed-above-card-unknown-closing-and-first-name-mail-4":
      "M T F H H H H H H",
    "signed-above-card-unknown-closing-and-first-name-mail-6":
      "M T F H H H H H H",
    "signed-above-card-short-closing-and-first-name-mail-4":
      "M T H H H H H H H",
    "signed-above-card-short-closing-and-first-name-mail-6":
      "M T H H H H H H H",
    "signed-above-card-sign-off-with-name-mail-4": "M T H H H H H H",
    "signed-above-card-sign-off-with-name-mail-6": "M T H H H H H H",
    "signed-above-card-short-sign-off-with-name-mail-4": "M T H H H H H H",
    "signed-above-card-short-sign-off-with-name-mail-6": "M T H H H H H H",
    "signed-above-card-sign-off-that-goes-on-mail-4": "M T T H H H H H",
    "signed-above-card-sign-off-that-goes-on-mail-6": "M T T H H H H H",
    "signed-above-card-rule-on-top-mail-4": "M T H H H H H H",
    "signed-above-card-rule-on-top-mail-6": "M T H H H H H H",
    "signed-above-card-first-name-above-logo-mail-4": "M T H H H H H H H",
    "signed-above-card-first-name-above-logo-mail-6": "M T H H H H H H H",
    "signed-above-card-profile-links-escaped-pipes-mail-4": "M T H H H H H H",
    "signed-above-card-profile-links-escaped-pipes-mail-6": "M T H H H H H H",
    "company-of-many-words-card-once-seen-mail-2": "M T H H H H H",
    "company-of-many-words-card-once-seen-mail-4": "M T H H H H H",
    "company-of-many-words-card-once-seen-mail-6": "M T H H H H H",
    "single-will-do-below-notice": "M T H H H H H H F",
    "single-will-do-below-notice-no-from": "M T H H H H H H F",
    "single-will-do-below-legal-rows": "M T H H H H H H H F",
    "single-will-do-below-legal-rows-no-from": "M T H H H H H H H F",
    "single-nein-below-notice": "M T H H H H H H F",
    "single-nein-below-notice-no-from": "M T H H H H H H F",
    "single-nein-below-legal-rows": "M T H H H H H H H F",
    "single-nein-below-legal-rows-no-from": "M T H H H H H H H F",
    "single-ok-below-notice": "M T H H H H H H F",
    "single-ok-below-notice-no-from": "M T H H H H H H F",
    "single-ok-below-legal-rows": "M T H H H H H H H F",
    "single-ok-below-legal-rows-no-from": "M T H H H H H H H F",
    "single-1000-eur-below-notice": "M T H H H H H H F",
    "single-1000-eur-below-notice-no-from": "M T H H H H H H F",
    "single-1000-eur-below-legal-rows": "M T H H H H H H H F",
    "single-1000-eur-below-legal-rows-no-from": "M T H H H H H H H F",
    "single-zimmer-204-below-notice": "M T H H H H H H F",
    "single-zimmer-204-below-notice-no-from": "M T H H H H H H F",
    "single-zimmer-204-below-legal-rows": "M T H H H H H H H F",
    "single-zimmer-204-below-legal-rows-no-from": "M T H H H H H H H F",
    "single-will-do-danke-below-notice": "M T H H H H H H F F",
    "single-will-do-danke-below-notice-no-from": "M T H H H H H H F F",
    "single-will-do-danke-below-legal-rows": "M T H H H H H H H F F",
    "single-will-do-danke-below-legal-rows-no-from": "M T H H H H H H H F F",
    "single-nein-ok-passt-below-notice": "M T H H H H H H F F F",
    "single-nein-ok-passt-below-notice-no-from": "M T H H H H H H F F F",
    "single-nein-ok-passt-below-legal-rows": "M T H H H H H H H F F F",
    "single-nein-ok-passt-below-legal-rows-no-from": "M T H H H H H H H F F F",
    "single-1000-eur-zimmer-204-below-notice": "M T H H H H H H F F",
    "single-1000-eur-zimmer-204-below-notice-no-from": "M T H H H H H H F F",
    "single-1000-eur-zimmer-204-below-legal-rows": "M T H H H H H H H F F",
    "single-1000-eur-zimmer-204-below-legal-rows-no-from":
      "M T H H H H H H H F F",
    "marks-smile-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-smile-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-smile-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-smile-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-smile-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-smile-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-smile-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-smile-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-smile-above-card-mail-0": "M T T F F F F F",
    "marks-smile-above-card-mail-2": "M T T F F F F F",
    "marks-smile-above-card-mail-4": "M T T F F F F F",
    "marks-smile-above-card-mail-6": "M T T F F F F F",
    "marks-nose-smile-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-nose-smile-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-nose-smile-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-nose-smile-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-nose-smile-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-nose-smile-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-nose-smile-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-nose-smile-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-nose-smile-above-card-mail-0": "M T T F F F F F",
    "marks-nose-smile-above-card-mail-2": "M T F F F F F F",
    "marks-nose-smile-above-card-mail-4": "M T F F F F F F",
    "marks-nose-smile-above-card-mail-6": "M T F F F F F F",
    "marks-wink-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-wink-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-wink-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-wink-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-wink-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-wink-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-wink-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-wink-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-wink-above-card-mail-0": "M T T F F F F F",
    "marks-wink-above-card-mail-2": "M T F F F F F F",
    "marks-wink-above-card-mail-4": "M T F F F F F F",
    "marks-wink-above-card-mail-6": "M T F F F F F F",
    "marks-carets-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-carets-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-carets-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-carets-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-carets-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-carets-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-carets-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-carets-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-carets-above-card-mail-0": "M T T F F F F F",
    "marks-carets-above-card-mail-2": "M T F F F F F F",
    "marks-carets-above-card-mail-4": "M T F F F F F F",
    "marks-carets-above-card-mail-6": "M T F F F F F F",
    "marks-slash-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-slash-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-slash-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-slash-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-slash-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-slash-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-slash-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-slash-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-slash-above-card-mail-0": "M T T F F F F F",
    "marks-slash-above-card-mail-2": "M T F F F F F F",
    "marks-slash-above-card-mail-4": "M T F F F F F F",
    "marks-slash-above-card-mail-6": "M T F F F F F F",
    "marks-arrow-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-arrow-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-arrow-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-arrow-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-arrow-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-arrow-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-arrow-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-arrow-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-arrow-above-card-mail-0": "M T T F F F F F",
    "marks-arrow-above-card-mail-2": "M T F F F F F F",
    "marks-arrow-above-card-mail-4": "M T F F F F F F",
    "marks-arrow-above-card-mail-6": "M T F F F F F F",
    "marks-double-arrow-paragraph-below-card-mail-0": "M T F F F F F F F",
    "marks-double-arrow-paragraph-below-card-mail-2": "M T H H H H H H F",
    "marks-double-arrow-paragraph-below-card-mail-4": "M T H H H H H H F",
    "marks-double-arrow-paragraph-below-card-mail-6": "M T H H H H H H F",
    "marks-double-arrow-directly-below-card-mail-0": "M T F F F F F F F",
    "marks-double-arrow-directly-below-card-mail-2": "M T H H H H H H F",
    "marks-double-arrow-directly-below-card-mail-4": "M T H H H H H H F",
    "marks-double-arrow-directly-below-card-mail-6": "M T H H H H H H F",
    "marks-double-arrow-above-card-mail-0": "M T T F F F F F",
    "marks-double-arrow-above-card-mail-2": "M T F F F F F F",
    "marks-double-arrow-above-card-mail-4": "M T F F F F F F",
    "marks-double-arrow-above-card-mail-6": "M T F F F F F F",
    "typed-vat-rows-above-rule-sent-again": "M T H H H H H F F F",
    "typed-vat-rows-above-rule-sent-again-after-reply": "M T H H H H H F F F",
    "typed-will-do-above-rule-sent-again": "M T H H H H H F F",
    "typed-will-do-above-rule-sent-again-after-reply": "M T H H H H H F F",
    "typed-smile-above-rule-sent-again": "M T H H H H H F F",
    "typed-smile-above-rule-sent-again-after-reply": "M T H H H H H F F",
    "typed-sentence-above-rule-sent-again": "M T H H H H H T M",
    "typed-sentence-above-rule-sent-again-after-reply": "M T H H H H H T M",
    "legal-footer-row-siege-social-directly-mail-4": "M T H H H H H H H",
    "legal-footer-row-siege-social-directly-mail-6": "M T H H H H H H H",
    "legal-footer-row-siege-social-paragraph-mail-4": "M T H H H H H H H",
    "legal-footer-row-siege-social-paragraph-mail-6": "M T H H H H H H H",
    "legal-footer-row-domicilio-social-directly-mail-4": "M T H H H H H H H",
    "legal-footer-row-domicilio-social-directly-mail-6": "M T H H H H H H H",
    "legal-footer-row-domicilio-social-paragraph-mail-4": "M T H H H H H H H",
    "legal-footer-row-domicilio-social-paragraph-mail-6": "M T H H H H H H H",
    "legal-footer-row-siedziba-directly-mail-4": "M T H H H H H H H",
    "legal-footer-row-siedziba-directly-mail-6": "M T H H H H H H H",
    "legal-footer-row-siedziba-paragraph-mail-4": "M T H H H H H H H",
    "legal-footer-row-siedziba-paragraph-mail-6": "M T H H H H H H H",
    "legal-footer-row-managing-director-with-titles-directly-mail-4":
      "M T H H H H H H H",
    "legal-footer-row-managing-director-with-titles-directly-mail-6":
      "M T H H H H H H H",
    "legal-footer-row-managing-director-with-titles-paragraph-mail-4":
      "M T H H H H H H H",
    "legal-footer-row-managing-director-with-titles-paragraph-mail-6":
      "M T H H H H H H H",
    "legal-footer-row-managing-directors-each-alone-directly-mail-4":
      "M T H H H H H H H",
    "legal-footer-row-managing-directors-each-alone-directly-mail-6":
      "M T H H H H H H H",
    "legal-footer-row-managing-directors-each-alone-paragraph-mail-4":
      "M T H H H H H H H",
    "legal-footer-row-managing-directors-each-alone-paragraph-mail-6":
      "M T H H H H H H H",
    "legal-footer-row-company-registration-directly-mail-4":
      "M T H H H H H H H",
    "legal-footer-row-company-registration-directly-mail-6":
      "M T H H H H H H H",
    "legal-footer-row-company-registration-paragraph-mail-4":
      "M T H H H H H H H",
    "legal-footer-row-company-registration-paragraph-mail-6":
      "M T H H H H H H H",
    "wrapped-disclaimer-last-sentence": "M T H H H H H H H H H H",
    "lower-case-line-below-ended-notice": "M T H H H H H H H F",
    "escaped-rule-dashes-3-below-card": "M T H H H H H M",
    "escaped-rule-dashes-4-below-card": "M T H H H H H M",
    "escaped-rule-equals-3-below-card": "M T H H H H H M",
    "sentence-short-directly-above-escaped-rule-dashes-3": "M T H H H H H F M",
    "sentence-short-directly-above-escaped-rule-dashes-3-no-from":
      "M T H H H H H F M",
    "sentence-short-directly-above-escaped-rule-dashes-3-thread":
      "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-dashes-3": "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-dashes-3-no-from":
      "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-dashes-3-thread":
      "M T H H H H H F M",
    "sentence-long-directly-above-escaped-rule-dashes-3": "M T F F F F F T M",
    "sentence-long-directly-above-escaped-rule-dashes-3-no-from":
      "M T F F F F F T M",
    "sentence-long-directly-above-escaped-rule-dashes-3-thread":
      "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-dashes-3": "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-dashes-3-no-from":
      "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-dashes-3-thread":
      "M T F F F F F T M",
    "sentence-short-directly-above-escaped-rule-dashes-4": "M T H H H H H F M",
    "sentence-short-directly-above-escaped-rule-dashes-4-no-from":
      "M T H H H H H F M",
    "sentence-short-directly-above-escaped-rule-dashes-4-thread":
      "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-dashes-4": "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-dashes-4-no-from":
      "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-dashes-4-thread":
      "M T H H H H H F M",
    "sentence-long-directly-above-escaped-rule-dashes-4": "M T F F F F F T M",
    "sentence-long-directly-above-escaped-rule-dashes-4-no-from":
      "M T F F F F F T M",
    "sentence-long-directly-above-escaped-rule-dashes-4-thread":
      "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-dashes-4": "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-dashes-4-no-from":
      "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-dashes-4-thread":
      "M T F F F F F T M",
    "sentence-short-directly-above-escaped-rule-equals-3": "M T H H H H H F M",
    "sentence-short-directly-above-escaped-rule-equals-3-no-from":
      "M T H H H H H F M",
    "sentence-short-directly-above-escaped-rule-equals-3-thread":
      "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-equals-3": "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-equals-3-no-from":
      "M T H H H H H F M",
    "sentence-short-paragraph-above-escaped-rule-equals-3-thread":
      "M T H H H H H F M",
    "sentence-long-directly-above-escaped-rule-equals-3": "M T F F F F F T M",
    "sentence-long-directly-above-escaped-rule-equals-3-no-from":
      "M T F F F F F T M",
    "sentence-long-directly-above-escaped-rule-equals-3-thread":
      "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-equals-3": "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-equals-3-no-from":
      "M T F F F F F T M",
    "sentence-long-paragraph-above-escaped-rule-equals-3-thread":
      "M T F F F F F T M",
    "rule-escaped-double-dash-below-card-mail-6": "M T H H H H H H H",
    "rule-escaped-triple-dash-below-card-mail-6": "M T H H H H H H H",
    "rule-escaped-spaced-dashes-below-card-mail-6": "M T H H H H H H H",
    "rule-equals-below-card-mail-6": "M T H H H H H H H",
    "contact-introduced-after-signature-de": "T H H H H H H T T",
    "contact-introduced-after-signature-ja": "T H H H H H H T T",
    "contact-introduced-after-signature-fr": "T H H H H H H F F",
    "html-paragraph-below-notice-paragraph-mail-0": "M T F F F F F F F F",
    "html-paragraph-below-notice-paragraph-mail-2": "M T H H H H H H H F",
    "html-paragraph-below-notice-paragraph-mail-4": "M T H H H H H H H F",
    "html-card-rows-below-text-mail-2": "M T H H H H H",
    "html-card-rows-below-text-mail-4": "M T H H H H H",
    "html-card-rows-below-text-mail-6": "M T H H H H H",
    "html-row-in-notice-paragraph": "M T H H H H H H F",
    "signed-card-typed-request-below": "M T F F F F F T",
    "signed-card-typed-question-below": "M T F F F F F T",
    "signed-card-typed-sentence-below": "M T F F F F F T",
    "signed-card-typed-login-below": "M T F F F F F T",
    "signed-card-typed-postscript-below": "M T F F F F F T",
    "signed-card-typed-short-paragraph-below": "M T F F F F F T",
    "signed-card-typed-paragraphs-below": "M T F F F F F T T T",
    "signed-card-typed-row-above-contact-rows": "M T F F F F F T T",
    "signed-card-image-below": "M T F F F F F T T",
    "signed-card-layout-until-shown":
      "M T F.layout F.layout F.layout F.layout F.layout T",
    "sign-off-first-name-above-card-and-typed-row": "M T F F F F F F F F T",
    "sign-off-thanks-above-card-and-typed-row": "M T F F F F F F F T",
    "sign-off-logo-above-card-and-typed-row": "M T F F F F F F F F F T",
    "contact-details-written-on-without-sign-off": "M T F F F F F T",
    "contact-details-after-sentence-below-thanks": "M T F F F F F F F T",
    "contact-details-of-someone-else": "M T T T M M T T T",
    "print-request-below-signed-card-1": "M T F F F F F T",
    "print-request-below-signed-card-2": "M T F F F F F T",
    "print-request-below-signed-card-3": "M T F F F F F T",
    "print-request-below-signed-card-4": "M T F F F F F T",
    "print-request-below-signed-card-5": "M T F F F F F T",
    "terms-sentence-below-signed-card-1": "M T F F F F F T",
    "terms-sentence-below-signed-card-2": "M T F F F F F T",
    "terms-sentence-below-signed-card-3": "M T F F F F F T",
    "card-row-saying-something-else-phone-link-to-other-number":
      "M T M M M T M",
    "card-row-saying-something-else-delivery-address": "M T M M M T M",
    "card-row-saying-something-else-mailbox-link-to-someone-else":
      "M T M M M T M",
    "notice-like-sentence-below-layout-card-1": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-2": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-3": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-4": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-5": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-6": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-7": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-8": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-9": "M T F F F F F T",
    "notice-like-sentence-below-layout-card-10": "M T F F F F F T",
    "notice-like-sentence-below-rules-card-1": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-2": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-3": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-4": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-5": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-6": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-7": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-8": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-9": "M T H H H H H T",
    "notice-like-sentence-below-rules-card-10": "M T H H H H H T",
    "referred-rows-below-signed-card-1": "M T F F F F F T T T",
    "referred-rows-below-signed-card-2": "M T F F F F F T T T",
    "referred-rows-below-signed-card-3": "M T F F F F F T T",
    "referred-rows-below-signed-card-4": "M T F F F F F T T T",
    "referred-rows-below-signed-card-5": "M T F F F F F T T T T",
    "referred-rows-below-signed-card-6": "M T F F F F F T T T",
    "referred-rows-below-signed-card-7": "M T M M M M M T T",
    "referred-rows-below-signed-card-8": "M T F F F F F T T T T",
    "referred-rows-below-signed-card-9": "M T F F F F F T T T T",
    "referred-rows-below-signed-card-10": "M T F F F F F T T T",
    "referred-rows-below-signed-card-11": "M T F F F F F T T T T",
    "referred-rows-below-signed-card-12": "M T F F F F F T T T",
    "referred-rows-below-signed-card-13": "M T F F F F F T T T",
    "referred-rows-below-signed-card-14": "M T F F F F F T T",
    "referred-rows-below-signed-card-15": "M T F F F F F T T T T",
    "referred-rows-below-signed-card-16": "M T F F F F F T M T",
    "referred-rows-below-signed-card-17": "M T F F F F F T T T",
    "first-mail-below-lieben-gruss": "M T F F F F",
    "first-mail-below-lieben-gruss-and-typed-code": "M T F F F F F",
    "first-mail-below-freundlichen-grussen": "M T F F F F",
    "first-mail-below-freundlichen-grussen-and-typed-code": "M T F F F F F",
    "first-mail-below-mit-lieben-grussen": "M T F F F F",
    "first-mail-below-mit-lieben-grussen-and-typed-code": "M T F F F F F",
    "short-row-below-print-notice": "M T H H H H H H F",
    "gruessen-as-a-verb": "M T T T T T",
    "portal-link-directly-below-card": "M T F F F F F T T",
    "thanks-mid-message-above-details-ending-sign-off-above-first-name":
      "M T M M M M M T H H",
    "thanks-mid-message-above-details-ending-sign-off-with-first-name":
      "M T M M M M M T H",
    "thanks-mid-message-above-details-ending-short-sign-off-with-first-name":
      "M T M M M M M T H",
    "thanks-mid-message-above-details-ending-sign-off-with-full-name":
      "M T M M M M M T M",
    "thanks-mid-message-above-details-ending-first-name": "M T M M M M M T M",
    "detached-answer-agreed-below-card": "T F F F F F F T",
    "detached-answer-phone-below-card": "T F F F F F F T",
    "detached-answer-cjk-below-card": "T F F F F F F T",
    "detached-answer-can-do-below-card": "T F F F F F T",
    "extra-card-field-tel-stays-with-card": "T F F F F F F F",
    "extra-card-field-mobile-stays-with-card": "T F F F F F F F",
    "extra-card-field-fax-stays-with-card": "T F F F F F F F",
    "meeting-block-at-end-1": "H T T",
    "meeting-block-at-end-1-from": "H T T",
    "meeting-block-at-end-1-no-layout": "H T T",
    "meeting-block-at-end-1-from-no-layout": "H T T",
    "meeting-block-at-end-2": "M H H T T T",
    "meeting-block-at-end-2-from": "M H H T T T",
    "meeting-block-at-end-2-no-layout": "M H H T T T",
    "meeting-block-at-end-2-from-no-layout": "M H H T T T",
    "meeting-block-at-end-3": "M H H T T T",
    "meeting-block-at-end-3-from": "M H H T T T",
    "meeting-block-at-end-3-no-layout": "M H H T T T",
    "meeting-block-at-end-3-from-no-layout": "M H H T T T",
    "given-address-delivery-address-below-full-card": "T M M M M M M M T",
    "given-address-delivery-address-below-mailbox-card":
      "T F.layout F.layout F.layout T",
    "given-address-pickup-below-full-card": "T M M M M M M M T",
    "given-address-pickup-below-mailbox-card": "T F.layout F.layout F.layout T",
    "given-address-meeting-point-below-full-card": "T M M M M M M M T",
    "given-address-meeting-point-below-mailbox-card":
      "T F.layout F.layout F.layout T",
    "given-address-lieferadresse-below-full-card": "T M M M M M M M T",
    "given-address-lieferadresse-below-mailbox-card":
      "T F.layout F.layout F.layout T",
    "reference-number-phone-bill-in-card": "T M M T M",
    "reference-number-mobile-contract-in-card": "T M M T M",
    "reference-number-order-after-pipe-in-card": "T M M T M",
    "reference-number-customer-number-after-dash-in-card": "T M M T M",
    "reference-number-customer-number-after-colon-in-card": "T M M T M",
    "reference-number-order-for-a-place-in-card": "T M M T M",
    "access-row-benutzername-below-card-sent-again": "T M M M M M M M T",
    "access-row-zugangsdaten-below-card-sent-again": "T M M M M M M M T",
    "access-row-your-access-below-card-sent-again": "T M M M M M M M T",
    "access-row-rechnung-below-card-sent-again": "T M M M M M M M T",
    "meeting-headings-stop-at-blank-below-delimiter": "M H.none H.none T T T",
    "meeting-headings-stop-at-blank-below-delimiter-no-layout":
      "M H.none H.none T T T",
    "meeting-below-register-rows-no-layout":
      "T H.none H.none H.none H.none H.position H.position H.position T T",
    "meeting-between-register-rows-no-layout":
      "T H.none H.none H.none H.none H.position T T T H.position",
    "meeting-block-topic-and-time-above-link":
      "T H.none H.none H.none H.none H.none T T T T",
    "meeting-block-topic-and-time-above-link-no-layout":
      "T H.none H.none H.none H.none H.none T T T T",
    "meeting-block-labelled-topic-and-time":
      "T H.none H.none H.none H.none H.none T T T T T T T",
    "meeting-block-labelled-topic-and-time-no-layout":
      "T H.none H.none H.none H.none H.none T T T T T T T",
    "meeting-block-dial-in-below-link":
      "T H.none H.none H.none H.none H.none T T T T T T T",
    "meeting-block-dial-in-below-link-no-layout":
      "T H.none H.none H.none H.none H.none T T T T T T T",
    "meeting-block-agenda-below-link":
      "T H.none H.none H.none H.none H.none T T T",
    "meeting-block-agenda-below-link-no-layout":
      "T H.none H.none H.none H.none H.none T T T",
    "meeting-block-dial-in-after-rule-in-ruled-block":
      "T H.none H.none H.none H.none H.none T T T T T T T T T",
    "meeting-block-dial-in-after-rule-in-ruled-block-no-layout":
      "T H.none H.none H.none H.none H.none T T T T T T T T T",
    "first-mail-card-folded":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "first-mail-card-folded-no-from":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "earlier-mail-confirms-layout-card":
      "T H.none H.none H.none H.none H.none H.none H.none",
    "first-mail-card-no-layout": "T M M M M M M M",
    "first-mail-card-no-layout-no-from": "T M M M M M M M",
    "card-naming-someone-else": "T M M M M M M M",
    "layout-card-above-history":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout Q Q Q Q Q",
    "mobile-line-above-history": "M H.none Q Q Q Q Q",
    "mobile-line-above-history-no-layout": "M H.none Q Q Q Q Q",
    "meeting-invitation-teams-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout T T T T T T T",
    "meeting-invitation-teams-short-link-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout T T T T T T T",
    "meeting-invitation-zoom-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout T T T T T T T",
    "meeting-invitation-webex-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout T T T T T T T",
    "meeting-invitation-webex-room-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout T T T T T T T",
    "meeting-invitation-meet-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout T T T T T T T",
    "meeting-invitation-above-card":
      "T T T T F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "layout-objection-operational-block-under-sign-off": "T M M T T T",
    "layout-objection-operational-block-under-sign-off-no-from": "T M M T T T",
    "layout-objection-order-row-ending-card": "T M M M M M M T",
    "layout-objection-order-row-ending-card-no-from": "T M M M M M M T",
    "layout-objection-link-text-and-target-differ": "T M M T M",
    "layout-objection-link-text-and-target-differ-no-from": "T M M T M",
    "layout-objection-referral-sentence-above-card": "T T T M T M",
    "layout-objection-referral-sentence-above-card-no-from": "T T T M T M",
    "layout-objection-request-below-sign-off": "T T M T",
    "layout-objection-request-below-sign-off-no-from": "T T M T",
    "layout-objection-postscript-inside-card": "T M M T M",
    "layout-objection-postscript-inside-card-no-from": "T M M T M",
    "card-above-forward-banner": "T M M M M M M M M M M M M T",
    "card-above-forward-banner-no-layout": "T M M M M M M M M M M M M T",
    "card-differs-from-confirmed-footer": "T F.layout F.layout F.layout",
    "reference-number-customer-number-no-phone": "T M M T M",
    "reference-number-order-with-dashes-no-phone": "T M M T M",
    "reference-number-guest-wifi-no-phone": "T M M T M",
    "other-organization-card-sender-country-domain": "T M T T T",
    "other-organization-card-sender-example-domain": "T M T T T",
    "meeting-bare-join-link-below-card":
      "T H.none H.none H.none H.none H.none T",
    "meeting-bare-join-link-below-card-no-layout":
      "T H.none H.none H.none H.none H.none T",
    "meeting-jitsi-line-below-card": "T H.none H.none H.none H.none H.none T",
    "meeting-jitsi-line-below-card-no-layout":
      "T H.none H.none H.none H.none H.none T",
    "meeting-ruled-teams-block-below-card":
      "T H.none H.none H.none H.none H.none T T T T T T",
    "meeting-ruled-teams-block-below-card-no-layout":
      "T H.none H.none H.none H.none H.none T T T T T T",
    "notice-below-meeting-block-keeps-position":
      "T H.none H.none H.none H.none H.none T T T T H.position",
    "notice-below-card-position":
      "T H.none H.none H.none H.none H.none H.position",
    "other-site-link-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout T",
    "own-site-link-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "profile-link-below-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "contact-details-answer-quoted-question": "T M T M M M M M M",
    "contact-details-answer-question": "T M T T M M M M M",
    "pasted-image-without-size-above-card":
      "T T M T M F.layout F.layout F.layout F.layout F.layout F.layout",
    "pasted-image-larger-than-logo-above-card":
      "T T M T M F.layout F.layout F.layout F.layout F.layout F.layout",
    "card-with-one-row-per-office":
      "T F.layout F.layout F.layout F.layout F.layout F.layout",
    "card-with-mailbox-signs-forward":
      "F.layout F.layout F.layout F.layout F.layout F.layout M M M M M T",
    "card-with-mailbox-signs-forward-with-closing":
      "F.layout F.layout F.layout F.layout F.layout F.layout F.layout M M M M M T",
    "card-above-forward-without-mailbox": "M M M M M M M M M M M T",
    "card-above-forward-without-mailbox-no-layout": "M M M M M M M M M M M T",
    "card-above-forward-below-author-note": "T M M M M M M M M M M M T",
    "card-above-forward-below-author-note-no-layout":
      "T M M M M M M M M M M M T",
    "question-ending-paragraph-above-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout",
    "sentence-below-footer-mail-1":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout F.layout T",
    "sentence-below-footer-mail-2":
      "T H.none H.none H.none H.none H.none H.none H.none H.none T",
    "sentence-below-footer-mail-3":
      "T H.none H.none H.none H.none H.none H.none H.none H.none T",
    "image-no-alt-no-size-above-card":
      "T M M F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "image-no-alt-no-size-above-card-repeated-bytes":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-no-alt-no-size-above-card-repeated-url":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-no-alt-logo-size-above-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "image-no-alt-logo-size-above-card-repeated-bytes":
      "T F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring",
    "image-no-alt-logo-size-above-card-repeated-url":
      "T F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring",
    "image-no-alt-large-above-card":
      "T M M F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "image-no-alt-large-above-card-repeated-bytes":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-no-alt-large-above-card-repeated-url":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-file-name-no-size-above-card":
      "T M M F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "image-file-name-no-size-above-card-repeated-bytes":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-file-name-no-size-above-card-repeated-url":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-file-name-logo-size-above-card":
      "T F.layout F.layout F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "image-file-name-logo-size-above-card-repeated-bytes":
      "T F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring",
    "image-file-name-logo-size-above-card-repeated-url":
      "T F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring F.recurring",
    "image-file-name-large-above-card":
      "T M M F.layout F.layout F.layout F.layout F.layout F.layout F.layout",
    "image-file-name-large-above-card-repeated-bytes":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "image-file-name-large-above-card-repeated-url":
      "T F.recurring F.recurring H.none H.none H.none H.none H.none H.none H.none",
    "own-card-as-answer-below-send-it-here": "M T F F F F F",
    "own-card-as-answer-below-here-is-my-address": "M T F F F F F",
    "own-card-as-answer-below-bitte-hierhin": "M T M M M M M",
    "own-card-as-answer-below-die-adresse-hier": "M T F F F F F",
    "own-card-as-answer-below-see-you-on-monday": "M T H H H H H",
    "answers-in-quoted-outlook-mail-same-image":
      "M T F F Q Q Q Q Q Q Q Q T Q T Q Q",
    "answers-in-quoted-outlook-mail-image-of-another-identity":
      "M T F F Q Q Q Q Q Q Q Q T Q T Q Q",
    "answers-in-quoted-outlook-mail-no-image":
      "M T F F Q Q Q Q Q Q Q T Q T Q Q",
    "answers-in-quoted-outlook-mail-image-the-earlier-mail-lacks":
      "M T F F Q Q Q Q Q Q Q Q T Q T Q Q",
    "own-card-as-content-below-send-it-here": "M T F F F F F",
    "full-name-sentence-above-card": "M T F F F F",
  })
);

const ada = { author: "Ada Lind", from: "ada.lind@quarry.example" };

const tom = (body = "Thanks, noted.") => ({
  author: "Tom Reed",
  body,
  from: "tom@lathe.example",
});

const pages = [
  "I checked page one.",
  "Page two is fine too.",
  "Page three has a typo.",
  "Page four is empty.",
];

const adaThread = (body: (page: string, at: number) => string, count = 3) =>
  pages
    .slice(0, count)
    .flatMap((page, at) => [
      ...(at ? [tom()] : []),
      { ...ada, body: body(page, at) },
    ]);

const bareCard =
  "Ada Lind\nQuarry Tools\n40210 Northport\nTel 0211 5550147\nwww.quarry.example";

const signedCard = `Kind regards\n${bareCard}`;

const confidential =
  "This e-mail may contain confidential and/or privileged information. If you are not the intended recipient, please notify the sender immediately and destroy this e-mail.";

const legalRows =
  "Quarry Tools GmbH · Sitz Northport · HRB 4711\nGeschäftsführer: Jonas Roth";

const registerRow = "Quarry Tools GmbH · HRB 4711 · Amtsgericht Northport";
const nonWord = /[^a-z0-9]+/gu;
const edgeDash = /^-|-$/gu;
const marks = /\p{M}/gu;

const slug = (text: string) =>
  text
    .normalize("NFD")
    .replaceAll(marks, "")
    .replaceAll("ß", "ss")
    .toLowerCase()
    .replaceAll(nonWord, "-")
    .replaceAll(edgeDash, "");

const typedRowsOf = (id: string, body: string) =>
  codedLines(body, typedCodes.get(id) ?? "");

const limited = (item: SectionCase, line: string) => ({
  ...item,
  rows: item.rows.map((row) =>
    row !== "" && row[1] === line
      ? ([row[0], line, { limit: "known-limits" }] satisfies Row)
      : row
  ),
});

const ownThread = (mails: readonly EarlierMail[], at: number) =>
  mails.map((mail, index) => ({ ...mail, id: `${at}.${index}` }));

const mailCase = (
  id: string,
  scenario: string,
  mails: readonly EarlierMail[],
  at: number
) => {
  const body = mails[at]?.body ?? "";
  const numbered = ownThread(mails, at);

  return {
    author: mails[at]?.author,
    current: { id: `${at}.${at}` },
    from: mails[at]?.from,
    id,
    input: { text: body },
    lang: "en",
    later: numbered.slice(at + 1),
    rows: typedRowsOf(id, body),
    scenario,
    thread: numbered.slice(0, at),
  } satisfies SectionCase;
};

const positions = (
  id: string,
  scenario: string,
  mails: readonly EarlierMail[],
  ats: readonly number[]
) =>
  ats.map((at) =>
    mailCase(`${id}-mail-${at}`, `${scenario}, mail ${at}`, mails, at)
  );

const singleCase = (
  id: string,
  scenario: string,
  body: string,
  from?: string
) =>
  ({
    from,
    id,
    input: { text: body },
    lang: "en",
    rows: typedRowsOf(id, body),
    scenario,
  }) satisfies SectionCase;

const besideBareCard = (line: string) =>
  [
    ["directly-above", `${line}\n${bareCard}`],
    ["paragraph-above", `${line}\n\n${bareCard}`],
    ["paragraph-below", `${bareCard}\n\n${line}`],
    ["directly-below", `${bareCard}\n${line}`],
  ] as const;

const shortLinesBesideCard = ["Will do", "Nein", "Call me"].flatMap((line) =>
  besideBareCard(line).flatMap(([where, block]) =>
    positions(
      `short-line-${slug(line)}-${where}-bare-card`,
      `${line} ${where.replace("-", " ")} a card without a sign-off stays in view`,
      adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}`),
      [0, 2, 4]
    )
  )
);

const laterShortLines = ["Will do", "Nein", "Call me"].flatMap((line) =>
  [
    ["below", `${bareCard}\n\n${line}`],
    ["above", `${line}\n${bareCard}`],
  ].flatMap(([where, block]) =>
    positions(
      `short-line-${slug(line)}-${where}-bare-card-later-only`,
      `${line} typed ${where} the card only in the later mails stays in view`,
      adaThread(
        (page, at) => `Hello Tom,\n\n${page}\n\n${at ? block : bareCard}`,
        4
      ),
      [2, 4, 6]
    )
  )
);

const linesBelowSignedCard = ["Danke", "Thanks", "Call me", "Tom?"].flatMap(
  (line) =>
    [
      ["paragraph-below", `${signedCard}\n\n${line}`],
      ["directly-below", `${signedCard}\n${line}`],
      ["below-name", `Kind regards\nAda\n\n${line}`],
    ].flatMap(([where, block]) =>
      positions(
        `short-line-${slug(line)}-${where}-signed-card`,
        `${line} ${where.replace("-", " ")} a card with a sign-off stays in view`,
        adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}`),
        [0, 2, 4]
      )
    )
);

const registerCard = `Kind regards\nAda Lind\nHead of Tooling\nMill Lane 12\nTel 0211 5550147\nwww.quarry.example\n${registerRow}`;

const linesBelowRegisterRow = ["Danke", "Thanks", "Na gut", "Call me"].flatMap(
  (line) =>
    [
      ["directly", "\n"],
      ["paragraph", "\n\n"],
    ].flatMap(([where, gap]) =>
      positions(
        `short-line-${slug(line)}-${where}-below-register-row`,
        `${line} ${where} below the register row of a card stays in view`,
        adaThread(
          (page) => `Hello Tom,\n\n${page}\n\n${registerCard}${gap}${line}`
        ),
        [0, 2, 4]
      )
    )
);

const ownLinksAboveSignOff = [
  "www.quarry.example",
  "ada.lind@quarry.example",
  "https://quarry.example/upload",
].flatMap((line) =>
  ["Kind regards", "LG"].flatMap((signOff) =>
    [
      ["paragraph-above", `${line}\n\n${signOff}\n${bareCard}`],
      ["directly-above", `${line}\n${signOff}\n${bareCard}`],
    ].flatMap(([where, block]) =>
      positions(
        `own-link-${slug(line)}-${where}-${slug(signOff)}`,
        `${line} alone ${where.replace("-", " ")} ${signOff} stays in view`,
        adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}`, 4),
        [0, 2, 4, 6]
      )
    )
  )
);

const cardHeadings = [
  ["billing-address", "Billing address"],
  ["invoice-to", "Invoice to"],
  ["rechnung-an", "Rechnung an"],
  ["rechnungsadresse", "Rechnungsadresse"],
  ["kontakt", "Kontakt"],
  ["meine-daten", "Meine Daten"],
  ["japanese-ship-to", "送付先"],
  ["ship-it-to", "Ship it to:"],
] as const;

const headedCardsAfterSignedMails = cardHeadings.flatMap(([name, heading]) =>
  positions(
    `card-below-heading-${name}-after-signed-mails`,
    `the card below ${heading} is content after two mails that it signed`,
    [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${bareCard}` },
      tom(),
      { ...ada, body: `Hello Tom,\n\nonce more.\n\n${bareCard}` },
      tom("Where do we send the invoice?"),
      { ...ada, body: `Hello Tom,\n\n${heading}\n${bareCard}` },
      tom("And the delivery?"),
      { ...ada, body: `The same.\n\n${heading}\n\n${bareCard}` },
    ],
    [2, 4, 6]
  )
);

const headedCards = cardHeadings.flatMap(([name, heading]) =>
  [
    ["directly", "\n"],
    ["paragraph", "\n\n"],
  ].flatMap(([where, gap]) =>
    positions(
      `card-below-heading-${name}-${where}-every-mail`,
      `the card ${where} below ${heading} is content in every mail`,
      adaThread(
        (page) => `Hello Tom,\n\n${page}\n\n${heading}${gap}${bareCard}`
      ),
      [0, 2, 4]
    )
  )
);

const phone = "Tel 0211 5550147";

const typedPhones = [
  ...positions(
    "typed-phone-below-bare-card",
    "a number that the sender types below the card without a sign-off stays in view",
    [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${bareCard}` },
      tom(),
      { ...ada, body: `Please call.\n\n${bareCard}\n\n${phone}` },
      tom(),
      { ...ada, body: `Again, call\n\n${phone}` },
      tom(),
      { ...ada, body: `Call:\n${phone}\n\n${bareCard}` },
    ],
    [2, 4, 6]
  ),
  ...positions(
    "typed-phone-paragraph-below-signed-card",
    "a number in a paragraph below a card with a sign-off stays in view",
    [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${signedCard}` },
      tom(),
      { ...ada, body: `Please call.\n\n${signedCard}\n\n${phone}` },
      tom(),
      { ...ada, body: `Again, please call.\n\n${signedCard}\n\n${phone}` },
    ],
    [2, 4]
  ),
];

const foldedRows = ["1000 EUR", "Zimmer 204"].flatMap((line) =>
  [
    ["directly-above", `${line}\n${bareCard}`],
    ["directly-below", `${bareCard}\n${line}`],
  ].flatMap(([where, block]) =>
    positions(
      `folded-row-${slug(line)}-${where}-card`,
      `${line} ${where.replace("-", " ")} the card that the layout pass folded is not hidden later`,
      adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}`, 4),
      [0, 2, 4, 6]
    )
  )
);

const delimitedCardLines = ["Will do", "Am Freitag", "Call me"].flatMap(
  (line) =>
    [
      ["directly", "\n"],
      ["paragraph", "\n\n"],
    ].flatMap(([where, gap]) =>
      positions(
        `short-line-${slug(line)}-${where}-below-delimited-card`,
        `${line} ${where} below the last contact of a delimited signature stays in view`,
        adaThread(
          (page) => `Hello Tom,\n\n${page}\n\n-- \n${bareCard}${gap}${line}`
        ),
        [0, 2, 4]
      )
    )
);

const titledCard = bareCard.replace(
  "Ada Lind\n",
  "Ada Lind\nHead of Tooling\n"
);

const firstNameRegisterCard = `Kind regards\nAda\nHead of Tooling\n\nQuarry Tools GmbH\nMill Lane 12\n40210 Northport\nTel 0211 5550147\nwww.quarry.example\n${registerRow}`;

const seenCards = [
  ...positions(
    "sent-before-note-below-card",
    "a paragraph that the sender sent before below a card stays in view",
    adaThread(
      (page) =>
        `Hello Tom,\n\n${page}\n\n${signedCard}\n\nOur new office opens in May.`
    ),
    [0, 2, 4]
  ),
  ...positions(
    "bare-card-once-seen",
    "a card without a sign-off is hidden once the reader saw it",
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${bareCard}`, 4),
    [0, 2, 4, 6]
  ),
  ...positions(
    "signed-card-once-seen",
    "a card with a sign-off is hidden once the reader saw it",
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${signedCard}`, 4),
    [2, 4, 6]
  ),
  ...positions(
    "titled-card-and-slogan-once-seen",
    "a card with a title is hidden once seen, the slogan below its last contact stays in view",
    adaThread(
      (page) => `Hello Tom,\n\n${page}\n\n${titledCard}\nWe build pumps`,
      4
    ),
    [2, 4, 6]
  ),
  ...positions(
    "first-name-title-register-card-once-seen",
    "a card with a sign-off, a first name, a title and a register row is hidden once seen",
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${firstNameRegisterCard}`, 4),
    [2, 4, 6]
  ),
  ...positions(
    "sign-off-and-first-name-sent-before",
    "a sign-off and a first name are hidden once the sender sent both before",
    adaThread((page) => `Hello Tom,\n\n${page}\n\nKind regards\nAda`),
    [4]
  ),
  singleCase(
    "delimited-card-rule-and-notice",
    "a delimited signature with its legal notice and a rule is hidden",
    `Hello Tom,\n\nthe offer is attached.\n\n-- \n${bareCard}\n\n----------\n\n${confidential}`,
    ada.from
  ),
];

const noticeRows = ["Will do", "Nein", "Ok", "1000 EUR", "Zimmer 204"].flatMap(
  (line) =>
    [
      ["legal-rows", "the legal rows", `${signedCard}\n\n${legalRows}`],
      [
        "legal-rows-bare-card",
        "the legal rows below a card without a sign-off",
        `${bareCard}\n\n${legalRows}`,
      ],
      ["notice", "the notice", `${signedCard}\n\n${confidential}`],
    ].flatMap(([name, what, block]) =>
      positions(
        `short-line-${slug(line)}-below-${name}`,
        `${line} directly below ${what} under a card stays in view`,
        adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}\n${line}`),
        [0, 2, 4]
      )
    )
);

const registerWordSentences = [
  "VAT is included",
  "zzgl. USt",
  "Geschäftsführung ist informiert",
  "HRB Auszug anbei",
  "zzgl. MwSt. 190 EUR",
  "Plus VAT of 250 EUR",
  "VAT 1200 USD",
  "USt in 2024 gezahlt",
  "UID 12345",
  "HR B2B 2024",
  "Amtsgericht Northport hat angerufen",
  "Handelsregister Auszug anbei",
  "Geschäftsführung: Freigabe erteilt",
  "Registered in Germany since 2020",
  "Registered office: see attachment",
  "Company no. is 0815",
].flatMap((line) =>
  positions(
    `register-word-sentence-${slug(line)}`,
    `${line} in a paragraph below the card is no register row`,
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${signedCard}\n\n${line}`, 4),
    [0, 2, 4, 6]
  )
);

const registerParagraphs = [
  ["register-court", registerRow],
  ["vat-id", "USt-IdNr. DE123456789"],
  ["managing-director", "Geschäftsführerin: Ada Lind"],
  ["registered-in", "Registered in England and Wales"],
  ["company-number", "Company No. 1234567"],
];

const registerRowParagraphs = registerParagraphs.flatMap(([name, row]) =>
  positions(
    `register-row-paragraph-below-card-${name}`,
    `${row} in a paragraph below the card is hidden with it`,
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${signedCard}\n\n${row}`, 4),
    [4, 6]
  ).map((item) => limited(item, row))
);

const logo = "![logo](https://quarry.example/logo.png)";

const profileLinks =
  "[LinkedIn](<https://www.linkedin.com/company/quarry>) \\| [Instagram](<https://www.instagram.com/quarry>)";

const signedAboveCard = [
  ["first-name-alone", "the first name alone", `Ada\n\n${bareCard}`],
  [
    "first-name-below-short-closing",
    "the first name below a short closing",
    `Bis Montag,\n\nAda\n\n${bareCard}`,
  ],
  [
    "unknown-closing-and-first-name",
    "an unknown closing and the first name",
    `Danke dir und viele Grüße\n\nAda\n\n${bareCard}`,
  ],
  [
    "short-closing-and-first-name",
    "a short closing and the first name",
    `BG\n\nAda\n\n${bareCard}`,
  ],
  [
    "sign-off-with-name",
    "a sign-off with the name on its line",
    `Viele Grüße, Ada\n\n${bareCard}`,
  ],
  [
    "short-sign-off-with-name",
    "a short sign-off with the name on its line",
    `LG Ada\n\n${bareCard}`,
  ],
  [
    "sign-off-that-goes-on",
    "a closing that goes on, whose line stays in view",
    `Viele Grüße und einen guten Wochenstart\n${bareCard}`,
  ],
  ["rule-on-top", "a rule on top", `----------\n${bareCard}`],
  [
    "first-name-above-logo",
    "the first name above a logo",
    `Ada\n\n${logo}\n\n${bareCard}`,
  ],
  [
    "profile-links-escaped-pipes",
    "a row of profile links with escaped pipes",
    `${bareCard}\n${profileLinks}`,
  ],
].flatMap(([name, what, block]) =>
  positions(
    `signed-above-card-${name}`,
    `${what}: the card is hidden once the reader saw it`,
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}`, 4),
    [4, 6]
  )
);

const manyWordCompany = positions(
  "company-of-many-words-card-once-seen",
  "a card that starts with a company of many words is hidden once seen",
  adaThread(
    (page) =>
      `Hello Tom,\n\n${page}\n\nQuarry Tools GmbH & Co. KG\nMill Lane 12\n40210 Northport\nTel 0211 5550147\nwww.quarry.example`,
    4
  ),
  [2, 4, 6]
);

const mailedCard =
  "Kind regards\nAda Lind\nQuarry Tools\nTel 0211 5550147\nada.lind@quarry.example";

const singleMessageNotices = [
  "Will do",
  "Nein",
  "Ok",
  "1000 EUR",
  "Zimmer 204",
  "Will do\nDanke",
  "Nein\nOk\nPasst",
  "1000 EUR\nZimmer 204",
].flatMap((typed) =>
  [
    ["notice", "a notice", confidential],
    ["legal-rows", "legal rows", legalRows],
  ].flatMap(([name, what, notice]) =>
    [
      ["", ada.from],
      ["-no-from", undefined],
    ].map(([suffix, from]) =>
      singleCase(
        `single-${slug(typed)}-below-${name}${suffix}`,
        `${typed.replaceAll("\n", " / ")} directly below ${what} under a card in a single message stays in view`,
        `Hello Tom,\n\nthe offer is attached.\n\n${mailedCard}\n\n${notice}\n${typed}\n`,
        from
      )
    )
  )
);

const markNames = [
  ["smile", ":)"],
  ["nose-smile", ":-)"],
  ["wink", ";)"],
  ["carets", "^^"],
  ["slash", ":/"],
  ["arrow", "->"],
  ["double-arrow", "=>"],
];

const marksBesideCard = markNames.flatMap(([name, mark]) =>
  [
    ["paragraph-below", `${signedCard}\n\n${mark}`],
    ["directly-below", `${signedCard}\n${mark}`],
    ["above", `${mark}\n\n${bareCard}`],
  ].flatMap(([where, block]) =>
    positions(
      `marks-${name}-${where}-card`,
      `the marks ${mark} ${where.replace("-", " ")} a card are no rule`,
      adaThread((page) => `Hello Tom,\n\n${page}\n\n${block}`, 4),
      [0, 2, 4, 6]
    )
  )
);

const typedAboveRule = [
  ["vat-rows", "MwSt. 19 %\nzzgl. MwSt. 190 EUR"],
  ["will-do", "Will do"],
  ["smile", ":)"],
  ["sentence", "Das passt so."],
].flatMap(([name, typed]) => {
  const first = `Hello Tom,\n\nWe will get back to you tomorrow.\n\n${bareCard}\n${typed}\n\n----------`;
  const second = `Looks fine to me.\n\n${bareCard}\n\n${typed}\n\n----------`;

  return [
    {
      earlier: [
        { ...ada, body: first },
        { ...ada, body: second },
      ],
      suffix: "",
    },
    {
      earlier: [{ ...ada, body: first }, { ...ada, body: second }, tom()],
      suffix: "-after-reply",
    },
  ].map(({ earlier, suffix }) =>
    mailCase(
      `typed-${name}-above-rule-sent-again${suffix}`,
      `${typed.replaceAll("\n", " / ")} between a card and a rule stays in view when the first mail is sent again`,
      [...earlier, { ...ada, body: first }],
      earlier.length
    )
  );
});

const legalFooterRows = [
  ["siege-social", "Siège social : 12 rue du Port, 12345 Northport"],
  ["domicilio-social", "Domicilio social: calle del Puerto 1, 12345 Northport"],
  ["siedziba", "Siedziba: ulica Portowa 5, 12-345 Northport"],
  ["managing-director-with-titles", "Geschäftsführer: Dr. med. Jonas Roth"],
  [
    "managing-directors-each-alone",
    "Geschäftsführer: Jonas Roth und Eva Lind, beide einzelvertretungsberechtigt",
  ],
  [
    "company-registration",
    "Company registration: England and Wales, number 01234567",
  ],
].flatMap(([name, row]) =>
  [
    ["directly", "\n"],
    ["paragraph", "\n\n"],
  ].flatMap(([where, gap]) =>
    positions(
      `legal-footer-row-${name}-${where}`,
      `${row} ${where} below the card is hidden with it`,
      adaThread(
        (page) => `Hello Tom,\n\n${page}\n\n${signedCard}${gap}${row}`,
        4
      ),
      [4, 6]
    ).map((item) => limited(item, row))
  )
);

const wrappedDisclaimer = [
  "This e-mail may contain confidential and/or privileged information. If",
  "you are not the intended recipient, please notify the sender at once.",
  "Any unauthorised copying, disclosure or distribution of the material",
  "in this e-mail is strictly forbidden.",
].join("\n");

const ownCard = `Kind regards\nAda Lind\nQuarry Tools\n${ada.from}\nTel 0211 5550147`;

const escapedRules = [
  ["dashes-3", "\\---"],
  ["dashes-4", "\\----"],
  ["equals-3", "\\==="],
];

const noticeEnds = [
  limited(
    singleCase(
      "wrapped-disclaimer-last-sentence",
      "the last sentence of a wrapped disclaimer is hidden with it",
      `Hello Tom,\n\nthe offer is attached.\n\n-- \n${bareCard}\n\n${wrappedDisclaimer}\n`,
      ada.from
    ),
    "in this e-mail is strictly forbidden."
  ),
  singleCase(
    "lower-case-line-below-ended-notice",
    "a short line in lower case below a notice that ends its sentence stays in view",
    `Hello Tom,\n\nthe offer is attached.\n\n-- \n${bareCard}\n\n${confidential}\nok passt so\n`,
    ada.from
  ),
  ...escapedRules.map(([name, rule]) =>
    singleCase(
      `escaped-rule-${name}-below-card`,
      `the escaped rule ${rule} below a card in a single message hides nothing more`,
      `Hello Tom,\n\nthe offer is attached.\n\n${ownCard}\n${rule}\n`,
      ada.from
    )
  ),
];

const freelanceCard =
  "Kind regards,\nAda Lind\nFreelance Tooling\nMobil 0171 5550147\nwww.quarry.example";

const sentencesAboveEscapedRule = escapedRules.flatMap(([name, rule]) =>
  [
    ["short", "Wir kommen am Montag."],
    [
      "long",
      "Wir kommen am Montag um zehn Uhr zu Ihnen ins Büro und bringen die Unterlagen mit.",
    ],
  ].flatMap(([length, sentence]) =>
    [
      ["directly", "\n"],
      ["paragraph", "\n\n"],
    ].flatMap(([where, gap]) => {
      const body = `Hello Tom,\n\nI checked the page.\n\n${freelanceCard}${gap}${sentence}\n\n${rule}`;
      const id = `sentence-${length}-${where}-above-escaped-rule-${name}`;
      const scenario = `a ${length} sentence ${where} between a card and the escaped rule ${rule} stays in view`;

      return [
        singleCase(id, scenario, body, ada.from),
        singleCase(`${id}-no-from`, scenario, body),
        mailCase(`${id}-thread`, scenario, [{ ...ada, body }], 0),
      ];
    })
  )
);

const rulesBelowCard = [
  ["escaped-double-dash", "\\--"],
  ["escaped-triple-dash", "\\---"],
  ["escaped-spaced-dashes", "\\-\\-\\-"],
  ["equals", "====="],
].flatMap(([name, rule]) =>
  positions(
    `rule-${name}-below-card`,
    `the rule ${rule} below the card is hidden with it`,
    adaThread((page) => `Hello Tom,\n\n${page}\n\n${signedCard}\n${rule}`, 4),
    [6]
  )
);

const introducedContacts = [
  ["de", "Die Abholung organisiert unsere Werkstatt.", "Tel: +49 30 5550 0183"],
  ["ja", "受け取りの連絡先です。", "電話：+81 3 5550 0183"],
  [
    "fr",
    "Voici le contact pour la livraison.",
    "[quai@port.example](mailto:quai@port.example)",
  ],
].map(([name, intro, contact]) =>
  singleCase(
    `contact-introduced-after-signature-${name}`,
    "a contact introduced after a complete signature stays visible",
    `The batch is ready.\n\nKind regards\nAda Lind\nQuarry Works\nTel: +44 20 7946 0222\n${ada.from}\nhttps://quarry.example\n\n${intro}\n${contact}`,
    ada.from
  )
);

const htmlCase = (
  id: string,
  scenario: string,
  mails: readonly EarlierMail[],
  at: number,
  html: string
) => {
  const text = mails[at]?.body ?? "";

  return {
    author: mails[at]?.author,
    current: { id: `${at}.${at}`, structure: [] },
    formats: ["html"],
    from: mails[at]?.from,
    id,
    input: { html },
    lang: "en",
    later: ownThread(mails, at).slice(at + 1),
    rows: typedRowsOf(id, text),
    scenario,
    thread: ownThread(mails, at).slice(0, at),
  } satisfies SectionCase;
};

const htmlThread = (text: (page: string) => string, count: number) =>
  pages
    .slice(0, count)
    .flatMap((page, at) => [
      ...(at ? [{ ...tom(), structure: [] }] : []),
      { ...ada, body: text(page), structure: [] },
    ]);

const htmlNoticeText = (page: string) =>
  ["Hello Tom,", page, signedCard, confidential, "Will do"].join("\n");

const htmlNoticeMail = (page: string) =>
  `<p>Hello Tom,</p><p>${page}</p><p>${signedCard.replaceAll("\n", "<br>")}</p><p>${confidential}</p><p>Will do</p>`;

const htmlCardText = (page: string) =>
  ["Hello Tom,", page, bareCard].join("\n");

const htmlCardMail = (page: string) =>
  `<p>Hello Tom,</p><p>${page}</p>${bareCard
    .split("\n")
    .map((row) => `<div>${row}</div>`)
    .join("")}`;

const htmlMails = [
  ...[0, 2, 4].map((at) =>
    htmlCase(
      `html-paragraph-below-notice-paragraph-mail-${at}`,
      `a paragraph after the notice paragraph of an HTML mail stays in view, mail ${at}`,
      htmlThread(htmlNoticeText, 3),
      at,
      htmlNoticeMail(pages[at / 2] ?? "")
    )
  ),
  ...[2, 4, 6].map((at) =>
    htmlCase(
      `html-card-rows-below-text-mail-${at}`,
      `an HTML card directly below the text, without an empty paragraph, is hidden alone, mail ${at}`,
      htmlThread(htmlCardText, 4),
      at,
      htmlCardMail(pages[at / 2] ?? "")
    )
  ),
  {
    formats: ["html"],
    from: ada.from,
    id: "html-row-in-notice-paragraph",
    input: {
      html: `<p>Hello Tom,</p><p>the offer is attached.</p><p>${mailedCard.replaceAll("\n", "<br>")}</p><p>${confidential}<br>Will do</p>`,
    },
    lang: "en",
    rows: typedRowsOf(
      "html-row-in-notice-paragraph",
      [
        "Hello Tom,",
        "the offer is attached.",
        mailedCard,
        confidential,
        "Will do",
      ].join("\n")
    ),
    scenario:
      "a row in the notice paragraph of an HTML mail keeps the rich signature in view",
  } satisfies SectionCase,
];

const signedLayoutCard = `Kind regards

Ada Lind
Quarry Tools GmbH | Mill Lane 12 | 40210 Northport

E-Mail: ${ada.from} | Web: www.quarry.example
Tel. +49 211 555 0147`;

const valveMissing = "Hi Tom,\n\nthe valve has not arrived yet.";

const belowSignedCard = (typed: string) =>
  `${valveMissing}\n\n${signedLayoutCard}\n\n${typed}\n`;

const signedCardTyped = [
  ...[
    ["request", "Please send the key to this address."],
    ["question", "Can you call me on that number today?"],
    ["sentence", "Our shop is closed until Monday."],
    ["login", "Login: valve-portal"],
    ["postscript", "P.S. I need two of them."],
    ["short-paragraph", "The second valve is for the workshop in Southport."],
  ].map(([name, typed]) =>
    singleCase(
      `signed-card-typed-${name}-below`,
      `a ${name.replace("-", " ")} below a signed card stays message and the card above it is found`,
      belowSignedCard(typed),
      ada.from
    )
  ),
  singleCase(
    "signed-card-typed-paragraphs-below",
    "text below a signed card stays message together with everything that follows it",
    belowSignedCard("Please note:\n\nThe gate code is new.\n\nGate 4"),
    ada.from
  ),
  singleCase(
    "signed-card-typed-row-above-contact-rows",
    "a row typed into the card ends it, also with contact rows below",
    belowSignedCard(
      "NEW: read our [valve news](https://quarry.example/news)\n\n[quarry.example](https://quarry.example/)"
    ),
    ada.from
  ),
  singleCase(
    "signed-card-image-below",
    "an image below a signed card stays message",
    belowSignedCard("Please look at this one.\n\n![valve](/files/valve.png)"),
    ada.from
  ),
  singleCase(
    "signed-card-layout-until-shown",
    "every row of the card stays visible as layout until it was shown",
    belowSignedCard("Our shop is closed until Monday."),
    ada.from
  ),
  ...[
    ["first-name", "LG\nAda"],
    ["thanks", "Thanks,"],
    ["logo", 'Viele Grüße\nAda\n\n![logo](/files/logo.png "size=240x18")'],
  ].map(([name, signOff]) =>
    singleCase(
      `sign-off-${name}-above-card-and-typed-row`,
      "a name or a logo can stand between the sign-off and the card; the row below stays message",
      `${valveMissing}\n\n${signOff}\n\n**Ada Lind**\nManager\nMill Lane 12\n40210 Northport\nTel: +49 211 555 0147\n${ada.from}\n\nOur shop is closed until Monday.\n`,
      ada.from
    )
  ),
];

const contactDetails = `Ada Lind\nMill Lane 12\n40210 Northport\n${ada.from}\n+49 211 555 0147`;

const writtenContacts = [
  singleCase(
    "contact-details-written-on-without-sign-off",
    "contact details that the author writes on stay visible without a sign-off",
    `${valveMissing}\n\n${contactDetails}\n\nPlease use this address on the invoice.\n`,
    ada.from
  ),
  singleCase(
    "contact-details-after-sentence-below-thanks",
    "contact details stay visible when a sentence stands between the sign-off and them",
    `${valveMissing}\n\nThanks\n\nThe new address is as follows\n\n${contactDetails}\n\nPlease use it on the invoice.\n`,
    ada.from
  ),
  singleCase(
    "contact-details-of-someone-else",
    "contact details stay message when they are someone else's",
    `${valveMissing}\n\nThanks\n\nBen Holt\nMill Lane 12\n40210 Northport\nben@harbor.example\n+49 211 555 0199\n\nPlease send it to him.\n`,
    ada.from
  ),
];

const printRequests = [
  "Please print the environment report before the meeting.",
  "Please check the environment chapter before printing it.",
  "Please consider the environment before printing. The gate code is new.",
  "Bitte den Umweltbericht ausdrucken, bevor Sie kommen.",
  "Think about the environment before printing the 40 flyers.",
].map((typed, at) =>
  singleCase(
    `print-request-below-signed-card-${at + 1}`,
    "a request to print something below a signed card stays message",
    belowSignedCard(typed),
    ada.from
  )
);

const termsSentences = [
  "Wir arbeiten auf Grundlage der AGB, die ich Ihnen gestern geschickt habe.",
  "Wir arbeiten auf Grundlage der AGB. Die Lieferung kommt am Montag.",
  "Wir arbeiten nach den neuen Geschäftsbedingungen, bitte unterschreiben Sie sie.",
].map((typed, at) => ({
  ...singleCase(
    `terms-sentence-below-signed-card-${at + 1}`,
    "a sentence about terms below a signed card stays message",
    belowSignedCard(typed),
    ada.from
  ),
  lang: "de",
}));

const cardRowsSayingMore = [
  [
    "phone-link-to-other-number",
    "Telefon [+49 211 555 01 47](tel:+49%20211%20555%2009%2099)",
  ],
  ["delivery-address", "Lieferadresse: Mill Lane 12, 40210 Northport"],
  ["mailbox-link-to-someone-else", `[${ada.from}](mailto:ben@harbor.example)`],
].map(([name, row]) =>
  singleCase(
    `card-row-saying-something-else-${name}`,
    "a row in a card that says something else stays visible",
    `${valveMissing}\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH\n${row}\n${ada.from}\n`,
    ada.from
  )
);

const plainSignedCard = `Kind regards\nAda Lind\nQuarry Tools GmbH\n${ada.from}\n+49 211 555 0147`;

const noticeLikeSentences = [
  "Please restart the staging environment before the team prints the labels.",
  "Please shut down the test environment before the print run starts.",
  "Do not touch the production environment before the printer is replaced.",
  "Vérifiez l'environnement avant d'imprimer les étiquettes.",
  "Denken Sie an die Umwelt, bevor Sie das Formular ausdrucken und unterschrieben zurücksenden.",
  "Consider the environment before printing this e-mail, but print the attached form and sign it.",
  "We work under the old terms and conditions until Friday, then the price goes up by 8%.",
  "Alle Lieferungen erfolgen nach unseren AGB nur gegen Vorkasse, die Ware geht erst nach Zahlungseingang raus.",
  "All services are subject to the general terms, so the refund is not possible.",
  "Wir arbeiten nach den AGB. Für den Schaden an Ventil 4 haften wir nicht.",
];

const noticeLikeBelowCards = [
  ["layout", "the layout pass", signedLayoutCard],
  ["rules", "the card rules", plainSignedCard],
].flatMap(([name, rules, signature]) =>
  noticeLikeSentences.map((typed, at) =>
    singleCase(
      `notice-like-sentence-below-${name}-card-${at + 1}`,
      `typed text that reads like a notice below a card found by ${rules} stays message`,
      `${valveMissing}\n\n${signature}\n\n${typed}\n`,
      ada.from
    )
  )
);

const referredRows = [
  "Gate 4, Harbor Road 9\n40999 Southport\n\nPlease deliver the pump there.",
  "Ben Holt\n+49 170 555 0199\n\nPlease call him when you arrive.",
  "+49 170 555 0199\n\nPlease call this number.",
  "Delivery Monday 8:00\nGate 4\nPlease be on time.",
  "Please use gate 5 today, the code is 4711.\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.",
  "This e-mail may contain confidential information.\nIf you are not the intended recipient please destroy this e-mail.\nPlease bring the pump on Friday.",
  "Please send the key by Friday.\nGeschäftsführer: Ada Lind",
  "Please use gate five today\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.",
  "This e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail\nPlease use gate five today",
  "The drawings are confidential.\nSend them only to the intended recipient at the harbor and\nask the recipient for a signed receipt.",
  "Ben Holt\nben.holt@quarry.example\n+49 170 555 0199\n\nPlease call him when you arrive.",
  "Invoices\ninvoice@quarry.example\n\nPlease use only this address from now on.",
  "New drawings\nhttps://quarry.example/files/4711\n\nPlease check them today.",
  "https://quarry.example/files/4711\n\nPlease check them today.",
  "Gate 4, Harbor Road 9\n40999 Southport\nwww.quarry.example/map\n\nPlease deliver the pump there.",
  "![screenshot](/files/valve.png)\n\nwww.quarry.example\n\nPlease check the page today.",
  "Our offer is confidential.\nDelivery is on Friday at the gate.\nIf you have received the old version, delete it.",
].map((typed, at) =>
  singleCase(
    `referred-rows-below-signed-card-${at + 1}`,
    "rows that a typed row refers to stay message below a signed card",
    belowSignedCard(typed),
    ada.from
  )
);

const firstMailClosings = [
  "Lieben Gruß",
  "Freundlichen Grüßen",
  "Mit lieben Grüßen",
].flatMap((closing) =>
  [
    ["", ""],
    ["-and-typed-code", "\n\nNeuer Code 4711"],
  ].map(([suffix, typed]) => ({
    ...singleCase(
      `first-mail-below-${slug(closing)}${suffix}`,
      `nothing is hidden in a first mail below ${closing}`,
      `${valveMissing}\n\n${closing}\nAda Lind\n${ada.from}\n+49 211 555 0147${typed}\n`,
      ada.from
    ),
    lang: "de",
  }))
);

const signedCardRows = [
  singleCase(
    "short-row-below-print-notice",
    "a short row below a print notice is not hidden with it",
    `${valveMissing}\n\n${plainSignedCard}\n\nPlease consider the environment before printing this e-mail.\n\nNew gate code 4711\n`,
    ada.from
  ),
  {
    ...singleCase(
      "gruessen-as-a-verb",
      "grüßen as a verb is no sign-off",
      "Hallo Tom,\n\nich soll dich von Ben\ngrüßen.\n\nBen Holt\n+49 211 555 0199\nwww.harbor.example\n",
      ada.from
    ),
    lang: "de",
  },
  singleCase(
    "portal-link-directly-below-card",
    "a portal link directly below the card stays message",
    `${valveMissing}\n\n${signedLayoutCard}\nhttps://portal.harbor.example/upload/4711\nPlease upload it there.\n`,
    ada.from
  ),
  ...[
    ["sign-off-above-first-name", "Viele Grüße\nAda"],
    ["sign-off-with-first-name", "Viele Grüße, Ada"],
    ["short-sign-off-with-first-name", "Best, Ada"],
    ["sign-off-with-full-name", "Best regards Ada Lind"],
    ["first-name", "Ada"],
  ].map(([name, end]) => ({
    ...singleCase(
      `thanks-mid-message-above-details-ending-${name}`,
      "a thank-you in the middle of a message is no sign-off above the details",
      `Hallo Tom,\n\nVielen Dank!\n\nAda Lind\nQuarry Tools GmbH\nMill Lane 12\n40210 Northport\n${ada.from}\n\nBitte diese Adresse auf die Rechnung setzen.\n\n${end}\n`,
      ada.from
    ),
    lang: "de",
  })),
];

const ines = "ines.pike@wren.example";

const inesCard = [
  "Ines Pike",
  "Field sales | Wren Ltd",
  "Tel: +44 20 7946 0141",
  ines,
  "https://wren.example",
].join("\n");

const samplesReceived = "I received your samples.";
const compactCard = `${samplesReceived}\nBR\n${inesCard}`;

const detachedReplies = [
  ...[
    ["agreed", compactCard, "Agreed"],
    ["phone", compactCard, "Tel: +44 20 7946 0990"],
    ["cjk", `${samplesReceived}\n\nBest regards,\n${inesCard}`, "了解"],
    ["can-do", `${samplesReceived}\n\n${inesCard}`, "Can do"],
  ].map(([name, above, reply]) =>
    singleCase(
      `detached-answer-${name}-below-card`,
      "a detached answer below a card stays in the message",
      `${above}\n\n${reply}`,
      ines
    )
  ),
  ...[
    ["tel", "\nTel: +44 20 7946 0990"],
    ["mobile", "\n\nMobile: +44 20 7946 0990"],
    ["fax", "\n\nFax: +44 20 7946 0990"],
  ].map(([name, field]) =>
    singleCase(
      `extra-card-field-${name}-stays-with-card`,
      "an additional card field stays with its card",
      `${compactCard}${field}`,
      ines
    )
  ),
];

const meetingBlocksAtEnd = [
  "--\nhttps://teams.microsoft.com/l/meetup-join/19%3a0\n____________________\n",
  "Thanks.\n\n-- \nAda Lind\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n____\n",
  "Thanks.\n\n-- \nAda Lind\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n____\n\n\n",
].flatMap((body, at) =>
  [
    { from: undefined, layout: undefined, suffix: "" },
    { from: ada.from, layout: undefined, suffix: "-from" },
    { from: undefined, layout: false as const, suffix: "-no-layout" },
    { from: ada.from, layout: false as const, suffix: "-from-no-layout" },
  ].map(({ from, layout, suffix }) => ({
    ...singleCase(
      `meeting-block-at-end-${at + 1}${suffix}`,
      "a meeting block at the end leaves no blank signature",
      body,
      from
    ),
    layout,
  }))
);

const officeSignedCard =
  "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

const givenAddresses = [
  [
    "delivery-address",
    "Delivery address: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  ],
  ["pickup", "Pickup: Dock 3, 40210 Northport, +49 211 555 0199"],
  [
    "meeting-point",
    "Meeting point: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  ],
  [
    "lieferadresse",
    "Lieferadresse: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  ],
].flatMap(([name, row]) => [
  singleCase(
    `given-address-${name}-below-full-card`,
    "an address the author gives below a full card is no office row",
    `Please deliver the valve tomorrow.\n\n${officeSignedCard}${row}\n`,
    ada.from
  ),
  singleCase(
    `given-address-${name}-below-mailbox-card`,
    "an address the author gives below a short card is no office row",
    `Please deliver the valve tomorrow.\n\nKind regards\nAda Lind\n${ada.from}\n${row}\n`,
    ada.from
  ),
]);

const referenceNumbers = [
  ["phone-bill", "Telefonrechnung 4711 2233 99"],
  ["mobile-contract", "Mobilfunkvertrag 4711 2233 99"],
  ["order-after-pipe", "Order | 4711 2233 99"],
  ["customer-number-after-dash", "Customer no. – 4711 2233 99"],
  ["customer-number-after-colon", "Customer no.: 4711 2233 99"],
  ["order-for-a-place", "New order for Northport 4711 2233 99"],
].map(([name, row]) =>
  singleCase(
    `reference-number-${name}-in-card`,
    "a number under a reference label is a reference, not a phone",
    `Please check the order.\n\nKind regards\nAda Lind\n${row}\n${ada.from}\n`,
    ada.from
  )
);

const accessRows = [
  ["benutzername", "Benutzername: [ada.lind](https://quarry.example/login)"],
  ["zugangsdaten", "Zugangsdaten: [hier](https://quarry.example/zugang)"],
  ["your-access", "Your access: [portal](https://quarry.example/portal?u=ada)"],
  ["rechnung", "Rechnung: [Download](https://quarry.example/rechnung/ab-cd)"],
].map(([name, row]) =>
  mailCase(
    `access-row-${name}-below-card-sent-again`,
    "an access row stays message with its card, however often it was sent",
    [
      { ...ada, body: `Here are your details.\n\n${officeSignedCard}${row}\n` },
      { ...ada, body: `As requested, again.\n\n${officeSignedCard}${row}\n` },
    ],
    1
  )
);

const zoomInvitation = "Join Zoom Meeting\nhttps://us02web.zoom.us/j/8551234\n";
const delimitedZoom = `Thanks.\n\n-- \nAda Lind\n\n${zoomInvitation}____\n`;

const valveFixedCard =
  "The valve is fixed.\n\nKind regards\n\nAda Lind\n+49 211 555 0147\nada.lind@quarry.example\n";

const teamsInvitation =
  "Microsoft Teams meeting\nJoin now <https://teams.microsoft.com/meet/38412345678?p=Ab1cD2>\n";

const longRule = "_".repeat(40);

const fridayCard =
  "See you on Friday.\n\nKind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada.lind@quarry.example\n\n";

const meetingRereviews = [
  singleCase(
    "meeting-headings-stop-at-blank-below-delimiter",
    "a released meeting invitation's headings stop at a blank line below a delimited signature",
    delimitedZoom
  ),
  {
    ...singleCase(
      "meeting-headings-stop-at-blank-below-delimiter-no-layout",
      "a released meeting invitation's headings stop at a blank line below a delimited signature",
      delimitedZoom
    ),
    layout: false as const,
  },
  {
    ...singleCase(
      "meeting-below-register-rows-no-layout",
      "the register rows above a meeting invitation stay in the signature",
      `${valveFixedCard}Quarry Tools GmbH\nManaging director: Ada Lind\nRegister court: Northport HRB 1234\n\n${zoomInvitation}`,
      ada.from
    ),
    layout: false as const,
  },
  {
    ...singleCase(
      "meeting-between-register-rows-no-layout",
      "rows directly above and below a meeting invitation that are no meeting rows stay in the signature",
      `${valveFixedCard}Managing director: Ada Lind\n${zoomInvitation}Meeting ID: 855 1234\nRegister court: Northport HRB 1234\n`,
      ada.from
    ),
    layout: false as const,
  },
  ...[
    [
      "topic-and-time-above-link",
      `Valve review\nDec 12, 10:00 Berlin\n\n${teamsInvitation}`,
    ],
    [
      "labelled-topic-and-time",
      "Ada Lind is inviting you to a scheduled Zoom meeting.\n\nTopic: Valve review\nTime: Dec 12, 2026 10:00 AM Berlin\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/85512345678?pwd=abc\n\nMeeting ID: 855 1234 5678\nPasscode: 123456\n",
    ],
    [
      "dial-in-below-link",
      `${teamsInvitation}Meeting ID: 384 123 456 78\nPasscode: Ab1cD2\n\nDial in by phone\n+49 69 1234 5678,,123456789# Germany, Frankfurt\nPhone conference ID: 123 456 789#\n`,
    ],
    [
      "agenda-below-link",
      `${teamsInvitation}Agenda: valve tests, delivery plan\n`,
    ],
    [
      "dial-in-after-rule-in-ruled-block",
      `${longRule}\n${teamsInvitation}Meeting ID: 384 123 456 78\n${"_".repeat(20)}\nDial in by phone\n+49 69 1234 5678,,123456789# Germany, Frankfurt\nKonferenz-ID: 123 456 789#\n${longRule}\n`,
    ],
  ].flatMap(([name, invitation]) => [
    singleCase(
      `meeting-block-${name}`,
      "a meeting block reaches the invitation's topic, time and details",
      `${fridayCard}${invitation}`,
      ada.from
    ),
    {
      ...singleCase(
        `meeting-block-${name}-no-layout`,
        "a meeting block reaches the invitation's topic, time and details",
        `${fridayCard}${invitation}`,
        ada.from
      ),
      layout: false as const,
    },
  ]),
];

const passCard = [
  "Ada Lind",
  "Quarry Tools",
  "Mill Lane 12",
  "40210 Northport",
  "+49 211 555 0147",
  "www.quarry.example",
].join("\n");

const passSigned = `Kind regards\n\n${passCard}`;
const valveFixed = `The valve is fixed.\n\n${passSigned}`;

const tomHistory =
  "On Monday, Tom wrote:\n> Is the valve fixed?\n>\n> Tom Reed\n> +49 30 555 0111";

const forwardedValve = [
  "---------- Forwarded message ---------",
  "From: Tom Reed <tom@lathe.example>",
  "Date: 14.07.2026 08:13",
  "Subject: Valve",
  `To: Ada Lind <${ada.from}>`,
  "",
  "The valve leaks again.",
].join("\n");

const meetingRule = "_".repeat(60);

const meetingInvitation = (link: string) =>
  [
    meetingRule,
    "Online meeting",
    "Join on your computer or mobile app",
    `Click here to join the meeting <${link}>`,
    "Meeting ID: 123 456 789 0",
    "Passcode: Ab1cD2",
    meetingRule,
  ].join("\n");

const contactFooter =
  "Quarry Tools\n+49 211 555 0100\n[Site](https://quarry.example/contact)";

const layoutPasses = [
  singleCase(
    "first-mail-card-folded",
    "a card in a first mail is a possible signature, which stays authored",
    valveFixed,
    ada.from
  ),
  singleCase(
    "first-mail-card-folded-no-from",
    "a card in a first mail without a sender is a possible signature, which stays authored",
    valveFixed
  ),
  mailCase(
    "earlier-mail-confirms-layout-card",
    "the sender's earlier mail confirms a card that the layout found",
    [
      { ...ada, body: `The pump is ready.\n\n${passSigned}` },
      { ...ada, body: valveFixed },
    ],
    1
  ),
  {
    ...singleCase(
      "first-mail-card-no-layout",
      "layout: false leaves the existing rules alone",
      valveFixed,
      ada.from
    ),
    layout: false as const,
  },
  {
    ...singleCase(
      "first-mail-card-no-layout-no-from",
      "layout: false leaves the existing rules alone",
      valveFixed
    ),
    layout: false as const,
  },
  singleCase(
    "card-naming-someone-else",
    "a card that names someone else stays authored",
    valveFixed,
    "tom.reed@lathe.example"
  ),
  singleCase(
    "layout-card-above-history",
    "the layout pass never takes lines from history",
    `${valveFixed}\n\n${tomHistory}`,
    ada.from
  ),
  singleCase(
    "mobile-line-above-history",
    "the layout pass never takes lines from existing signatures",
    `Fine.\n\nSent from my iPhone\n\n${tomHistory}`
  ),
  {
    ...singleCase(
      "mobile-line-above-history-no-layout",
      "the layout pass never takes lines from existing signatures",
      `Fine.\n\nSent from my iPhone\n\n${tomHistory}`
    ),
    layout: false as const,
  },
  ...[
    [
      "teams",
      "https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0",
    ],
    ["teams-short-link", "https://aka.ms/JoinTeamsMeeting?omkt=en-US"],
    ["zoom", "https://us02web.zoom.us/j/85512345678?pwd=abc"],
    ["webex", "https://quarry.webex.com/quarry/j.php?MTID=m123"],
    ["webex-room", "https://quarry.webex.com/meet/ada.lind"],
    ["meet", "https://meet.google.com/abc-defg-hij"],
  ].map(([name, link]) =>
    singleCase(
      `meeting-invitation-${name}-below-card`,
      "a meeting invitation below the card is never signature",
      `${valveFixed}\n\n${meetingInvitation(link)}`,
      ada.from
    )
  ),
  singleCase(
    "meeting-invitation-above-card",
    "a meeting invitation that the card follows keeps its rows authored",
    `Agenda for Friday.\n\nJoin Zoom Meeting\nhttps://quarry.zoom.us/j/85512345678\nMeeting ID: 855 1234 5678\n\n${passSigned}`,
    ada.from
  ),
  ...[
    [
      "operational-block-under-sign-off",
      "Viele Grüße\nAda\n\nZugang Staging\nhttps://staging.quarry.example\nLogin: ada.lind@quarry.example",
    ],
    ["order-row-ending-card", `${passCard}\nOrder: 123456789012`],
    [
      "link-text-and-target-differ",
      `Ada Lind\nQuarry Tools\n[${ada.from}](mailto:orders@quarry.example)\n+49 211 555 0147`,
    ],
    [
      "referral-sentence-above-card",
      "Their contact details are below.\n\nBen Ward\nQuarry Tools\n+49 211 555 0199\nwww.quarry.example",
    ],
    [
      "request-below-sign-off",
      "Cordialement,\nAda Lind\n\nVeuillez confirmer le lieu de livraison.",
    ],
    [
      "postscript-inside-card",
      "Ada Lind\nQuarry Tools\nP.S. Please bring the drawings\n+49 211 555 0147",
    ],
  ].flatMap(([name, tail]) => [
    singleCase(
      `layout-objection-${name}`,
      "the layout pass leaves a block with an objection as message",
      `The valve is fixed.\n\n${tail}`,
      ada.from
    ),
    singleCase(
      `layout-objection-${name}-no-from`,
      "the layout pass leaves a block with an objection as message",
      `The valve is fixed.\n\n${tail}`
    ),
  ]),
  singleCase(
    "card-above-forward-banner",
    "the sender's card above a forward banner stays authored with the forward",
    `Can you take this?\n\n${passSigned}\n\n${forwardedValve}`,
    ada.from
  ),
  {
    ...singleCase(
      "card-above-forward-banner-no-layout",
      "the sender's card above a forward banner stays authored with the forward",
      `Can you take this?\n\n${passSigned}\n\n${forwardedValve}`,
      ada.from
    ),
    layout: false as const,
  },
  mailCase(
    "card-differs-from-confirmed-footer",
    "a card that differs from the sender's confirmed footer is not confirmed",
    [
      {
        ...ada,
        author: "Ada",
        body: `The pump is ready.\n-- \n${contactFooter}`,
      },
      {
        ...ada,
        author: "Ada",
        body: `The valve is fixed.\n\n${contactFooter.replace("0100", "0199")}`,
      },
    ],
    1
  ),
];

const mailboxSignedCard =
  "Kind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada.lind@quarry.example";

const shipValve = "Please ship the replacement valve.\n\n";

const ruledTeams = `\n${meetingRule}\nMicrosoft Teams meeting\nClick here to join the meeting <https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0>\nMeeting ID: 123 456 789 0\nPasscode: Ab1cD2\n${meetingRule}\n`;

const teamsBlock = `${meetingRule}\nMicrosoft Teams meeting\nClick here to join the meeting <https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0>\n${meetingRule}`;

const addresseeNotice =
  "This email is confidential and intended only for the addressee.";

const officeCard = `Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147`;

const officeRows =
  "Ada Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example";

const forwardCard =
  "Ada Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147";

const layoutReviews = [
  ...[
    ["customer-number", "Customer no. 4711 2233"],
    ["order-with-dashes", "Order 4711-2233-99"],
    ["guest-wifi", "Guest-WLAN 4711 2233 9"],
  ].map(([name, row]) =>
    singleCase(
      `reference-number-${name}-no-phone`,
      "a reference number is no phone channel",
      `${shipValve}Kind regards\nAda Lind\n${row}\n${ada.from}\n`,
      ada.from
    )
  ),
  ...[
    ["country-domain", "ada.lind@quarry.co.uk"],
    ["example-domain", "ada.lind@corp.example"],
  ].map(([name, sender]) =>
    singleCase(
      `other-organization-card-sender-${name}`,
      "a card of another organization stays message for a sender on a second-level country domain",
      "The parts come from our supplier.\n\nTom Reed\nLathe Works\n+1 555 0100 2000\nwww.othercorp.example\n",
      sender
    )
  ),
  ...[
    [
      "bare-join-link",
      "https://teams.microsoft.com/meet/38412345678?p=Ab1cD2\n",
    ],
    ["jitsi-line", "\nJoin the call: https://meet.jit.si/QuarryValveReview\n"],
    ["ruled-teams-block", ruledTeams],
  ].flatMap(([name, meeting]) => [
    singleCase(
      `meeting-${name}-below-card`,
      "a meeting below a card that the existing rules find stays message",
      `${shipValve}${mailboxSignedCard}\n${meeting}`,
      ada.from
    ),
    {
      ...singleCase(
        `meeting-${name}-below-card-no-layout`,
        "a meeting below a card that the existing rules find stays message",
        `${shipValve}${mailboxSignedCard}\n${meeting}`,
        ada.from
      ),
      layout: false as const,
    },
  ]),
  {
    ...singleCase(
      "notice-below-meeting-block-keeps-position",
      "a signature below a meeting block keeps the evidence it had",
      `${shipValve}${mailboxSignedCard}\n\n${teamsBlock}\n${addresseeNotice}\n`,
      ada.from
    ),
    layout: false as const,
  },
  {
    ...singleCase(
      "notice-below-card-position",
      "a notice below a card is a signature by position",
      `${shipValve}${mailboxSignedCard}\n\n${addresseeNotice}\n`,
      ada.from
    ),
    layout: false as const,
  },
  singleCase(
    "other-site-link-below-card",
    "a link into another organization's site below a card stays message",
    `${shipValve}${officeCard}\nhttps://portal.supplier.example/orders/4711\n`,
    ada.from
  ),
  ...[
    ["own-site", "https://www.quarry.example/contact"],
    ["profile", "https://www.linkedin.example/in/ada-lind"],
  ].map(([name, link]) =>
    singleCase(
      `${name}-link-below-card`,
      "the sender's own link below a card belongs to it",
      `${shipValve}${officeCard}\n${link}\n`,
      ada.from
    )
  ),
  ...[
    ["quoted-question", "> Where should we ship it, and how do we reach you?"],
    ["question", "Where should we ship it, and how do we reach you?"],
  ].map(([name, lead]) =>
    singleCase(
      `contact-details-answer-${name}`,
      "contact details directly below a question answer it",
      `Answers below.\n\n> Which valve do you need?\nThe 40 mm one.\n${lead}\nAda Lind\nMill Lane 12\n40210 Northport\n+49 211 555 0147\n${ada.from}\n`,
      ada.from
    )
  ),
  ...[
    ["without-size", "![image.png](https://files.example/att/1/image.png)"],
    [
      "larger-than-logo",
      '![image.png](https://files.example/att/1/image.png "size=1280x720")',
    ],
  ].map(([name, screenshot]) =>
    singleCase(
      `pasted-image-${name}-above-card`,
      "a pasted image above the card stays message",
      `Please look at the error below.\n\nThanks\nAda\n\n${screenshot}\n\n![logo.png](https://files.example/att/2/logo.png "size=180x60")\n\n${officeRows}\n`,
      ada.from
    )
  ),
  singleCase(
    "card-with-one-row-per-office",
    "a card with one row per office is a signature",
    "The valve ships on Friday.\n\nKind regards\nAda Lind\nQuarry Tools\nNORTH: Mill Lane 12 l 40210 Northport l Germany l T: +49 211 555 0147\nSOUTH: Quarry Road 3 l 80331 Southport l Germany l T: +49 89 555 0100\nwww.quarry.example\n",
    ada.from
  ),
  ...[
    ["", ""],
    ["-with-closing", "Kind regards\n"],
  ].map(([suffix, closing]) =>
    singleCase(
      `card-with-mailbox-signs-forward${suffix}`,
      "the sender's card directly above a forward signs it when it holds the sender's mailbox",
      `${closing}${forwardCard}\n${ada.from}\n\n${forwardedValve}`,
      ada.from
    )
  ),
  ...[
    [
      "without-mailbox",
      `${forwardCard}\nwww.quarry.example\n\n${forwardedValve}`,
    ],
    [
      "below-author-note",
      `Please take care of this.\n\n${forwardCard}\n${ada.from}\n\n${forwardedValve}`,
    ],
  ].flatMap(([name, body]) => [
    singleCase(
      `card-above-forward-${name}`,
      "the sender's card directly above a forward stays message",
      body,
      ada.from
    ),
    {
      ...singleCase(
        `card-above-forward-${name}-no-layout`,
        "the sender's card directly above a forward stays message",
        body,
        ada.from
      ),
      layout: false as const,
    },
  ]),
  singleCase(
    "question-ending-paragraph-above-card",
    "a question that ends a paragraph above the card does not introduce it",
    `The valve is fixed. Can you confirm the date?\n\n${officeRows}\n`,
    ada.from
  ),
];

const footerTail =
  "\nVAT ID: DE123456789\n\nRead about the ten best valves of the year on our website.\n";

const fullOfficeCard = `${officeCard}\nwww.quarry.example`;

const sentenceBelowFooter = [0, 1, 2].map((at) =>
  mailCase(
    `sentence-below-footer-mail-${at + 1}`,
    "a sentence below the footer ends it without doubting the card",
    [
      {
        ...ada,
        body: `The offer is attached.\n\n${fullOfficeCard}\n${footerTail}`,
      },
      {
        ...ada,
        body: `Thanks, that works.\n\n${fullOfficeCard}\n${footerTail}`,
      },
      {
        ...ada,
        body: `Thanks, that works.\n\n${fullOfficeCard}\n${footerTail}`,
      },
    ],
    at
  )
);

const attachmentImage = /!\[[^\]]*\]\([^)]*\)/gu;

const imageBytes = (line: string) =>
  line.replaceAll(attachmentImage, "\u0000image:1\u0000");

const imageAboveCard = (text: string, image: string) =>
  `${text}\n\nKind regards\n\n${image}\n\n${officeRows}\n\nVAT ID: DE123456789\n`;

const imageUrl = "/api/attachments/12345678-9012-4345-8678-901234567890";

const imagesAboveCard = [
  ["no-alt", ""],
  ["file-name", "logo.png"],
].flatMap(([altName, alt]) =>
  [
    ["no-size", ""],
    ["logo-size", ' "size=180x60"'],
    ["large", ' "size=1280x720"'],
  ].flatMap(([sizeName, size]) => {
    const image = `![${alt}](${imageUrl}${size})`;
    const body = imageAboveCard("The valve is fixed.", image);
    const id = `image-${altName}-${sizeName}-above-card`;

    const repeated = (identity: string, normalizeLine?: typeof imageBytes) => ({
      ...mailCase(
        `${id}-repeated-${identity}`,
        `an image above a card sent again (identity by ${identity}) is hidden with the card`,
        [
          { ...ada, body: imageAboveCard("Done.", image), normalizeLine },
          { ...ada, body },
        ],
        1
      ),
      current: { id: "1.1", normalizeLine },
    });

    return [
      singleCase(
        id,
        "an image without an alternative text is read like the same image with a file name",
        body,
        ada.from
      ),
      repeated("bytes", imageBytes),
      repeated("url"),
    ];
  })
);

const signatureBlockQuestions = [
  [
    "numbered-rows",
    "<div>1. Delivery date?</div><div>2. Price with shipping?</div>",
    "1. Delivery date?\n2. Price with shipping?",
  ],
  [
    "list",
    "<ol><li>Delivery date?</li><li>Price with shipping?</li></ol>",
    "Delivery date?\nPrice with shipping?",
  ],
].flatMap(([name, questions, rows]) =>
  [
    { layout: undefined, suffix: "" },
    { layout: false as const, suffix: "-no-layout" },
  ].map(
    ({ layout, suffix }) =>
      ({
        formats: ["html"],
        from: ada.from,
        id: `questions-as-${name}-in-client-signature-block${suffix}`,
        input: {
          html: `<div>Hello Tom,</div><div>thanks for the offer, some questions:</div><div id="Signature"><div><br></div>${questions}<div>I will be out of the office next week</div><div>Please call me back on Monday</div><div><br></div><div>Kind regards</div><div>Ada Lind</div><div>Quarry Tools</div><div>+49 211 555 0147</div><div>${ada.from}</div></div>`,
        },
        lang: "en",
        layout,
        rows: codedLines(
          `Hello Tom,\nthanks for the offer, some questions:\n\n-- \n${rows}\nI will be out of the office next week\nPlease call me back on Monday\n\nKind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\n${ada.from}`,
          "M T M T T T T H H H H H"
        ),
        scenario:
          "questions typed into the client's signature block stay visible",
      }) satisfies SectionCase
  )
);

const pastedHtmlImages = [
  ["without-size", ""],
  ["larger-than-logo", ' width="1280" height="720"'],
].map(
  ([name, size]) =>
    ({
      formats: ["html"],
      from: ada.from,
      id: `pasted-html-image-${name}-above-card`,
      input: {
        html: `<p>Please look at the error below.</p><p>Thanks<br>Ada</p><p><img src="https://files.example/1.png"${size}></p><p>${officeRows.replaceAll("\n", "<br>")}</p>`,
      },
      lang: "en",
      rows: codedLines(
        `Please look at the error below.\nThanks\nAda\n\n${officeRows}`,
        "T M F.layout F.layout F.layout F.layout F.layout F.layout F.layout"
      ),
      scenario: "a pasted HTML image stays out of the signature below it",
    }) satisfies SectionCase
);

const ownCardRows =
  "Ada Lind\nQuarry Tools\n40210 Northport\nTel +49 30 1234567\nwww.quarry.example";

const ownCardAnswers = [
  ["send-it-here", "Send it here."],
  ["here-is-my-address", "Here is my address:"],
  ["bitte-hierhin", "Bitte hierhin:"],
  ["die-adresse-hier", "Die Adresse hier."],
  ["see-you-on-monday", "See you on Monday."],
].map(([name, lead]) =>
  mailCase(
    `own-card-as-answer-below-${name}`,
    name === "see-you-on-monday"
      ? "the sender's own card is hidden again below a sentence that does not announce it"
      : "the sender's own card sent as the answer stays shown",
    [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${ownCardRows}` },
      tom("Where should I send the samples?\n\nTom"),
      { ...ada, body: `Hello Tom,\n\n${lead}\n\n${ownCardRows}` },
    ],
    2
  )
);

const studioImage = /!\[[^\]]*\]\(\/files\/(?<id>\w+)[^)]*\)/gu;

const byImageId = (line: string) =>
  line.replaceAll(studioImage, (_, id: string) => `\u0000image:${id}\u0000`);

const studioQuestions = (image: string) =>
  [
    "Hey Lea,",
    "",
    "danke für den Hinweis, die Terminliste lädt jetzt wieder.",
    "",
    image,
    "",
    "Welche Angabe gehört in die Spalte Treffpunkt?",
    "",
    "Sollen die Kacheln auch ein Vorschaubild zeigen?",
    "",
    "Viele Grüße",
    "Tom Reed",
  ].join("\n");

const answeredInline = (image: string) =>
  [
    "Hey Tom,",
    "",
    "ich habe direkt unter Ihre Fragen geschrieben.",
    "",
    "Mit besten Grüßen,",
    "",
    "Lea Sommer",
    "",
    "**Von:** Studio Kranich <hallo@studio-kranich.example>  ",
    "**Gesendet:** Dienstag, 1. Dezember 2026 07:45  ",
    "**An:** Lea Sommer <lea.sommer@quartier.example>  ",
    "**Betreff:** RE: Terminliste",
    "",
    "Hey Lea,",
    "",
    "danke für den Hinweis, die Terminliste lädt jetzt wieder.",
    "",
    ...(image ? [image, ""] : []),
    "Welche Angabe gehört in die Spalte Treffpunkt?",
    "",
    "Bitte nur den Stadtteil, bei Webinaren das Wort Webinar.",
    "",
    "Sollen die Kacheln auch ein Vorschaubild zeigen?",
    "",
    "Nein, Text reicht uns.",
    "",
    "Viele Grüße",
    "Tom Reed",
  ].join("\n");

const lea = { author: "Lea Sommer", from: "lea.sommer@quartier.example" };
const firstImage = '![](/files/aaa111 "size=96x31")';
const otherImage = '![](/files/bbb222 "size=96x31")';

const outlookAnswers = [
  ["same-image", firstImage, firstImage],
  ["image-of-another-identity", firstImage, otherImage],
  ["no-image", firstImage, ""],
  ["image-the-earlier-mail-lacks", "", otherImage],
].map(([name, earlierImage, image]) => {
  const body = answeredInline(image);
  const lines = body.split("\n");

  const history = [
    {
      end: lines.length,
      kind: "history",
      source: "outlook-header",
      start: lines.findIndex((line) => line.startsWith("**Von:**")),
    },
  ] satisfies StructureRange[];

  return {
    ...lea,
    current: { normalizeLine: byImageId, structure: history },
    id: `answers-in-quoted-outlook-mail-${name}`,
    input: { text: body },
    lang: "de",
    rows: typedRowsOf(`answers-in-quoted-outlook-mail-${name}`, body),
    scenario:
      "answers typed into a quoted Outlook mail stay message, whatever the image above them",
    structure: history,
    thread: [
      {
        ...lea,
        body: "Hey Tom,\n\ndie Terminliste lädt nicht.\n\nLea",
        normalizeLine: byImageId,
      },
      {
        author: "Tom Reed",
        body: studioQuestions(earlierImage),
        from: "hallo@studio-kranich.example",
        normalizeLine: byImageId,
      },
    ],
  } satisfies SectionCase;
});

const ownCardContent = [
  mailCase(
    "own-card-as-content-below-send-it-here",
    "the sender's own card sent as content below 'Send it here.' stays in view, folded as recurring",
    [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${bareCard}` },
      tom("Where should I send the samples?\n\nTom"),
      { ...ada, body: `Hello Tom,\n\nSend it here.\n\n${bareCard}` },
    ],
    2
  ),
  {
    ...singleCase(
      "full-name-sentence-above-card",
      "a typed sentence with the sender's full name directly above the card stays in view with it",
      "Hallo Tom,\n\nAda Lind kommt morgen vorbei.\nAda Lind\nQuarry Tools\nTel 0211 5550147\nada.lind@quarry.example",
      ada.from
    ),
    lang: "de",
  },
];

const rejectedAboveKai = [
  "Abgelehnt",
  "Kai Berger",
  "Vertrieb",
  "ACME GmbH",
  "Hafenweg 3, 12345 Northport",
  "Tel. +49 30 1234567",
  "kai.berger@acme.example",
];

const typedRowGaps: SectionCase[] = [
  {
    from: "info@acme.example",
    gap: {
      note: "A typed row directly above the card's name, below a thanks paragraph, is folded with the card. Same with a personal or no From, and with a sign-off instead of the thanks.",
      wanted: ["M", "T", "*", "T", "S", "S", "S", "S", "S", "S"],
    },
    id: "role-mailbox-thanks-typed-row-folded",
    lang: "de",
    rows: [
      ["M", "Guten Tag Frau Lind,"],
      "",
      ["M", "wir haben Ihren Antrag auf Fristverlängerung geprüft."],
      "",
      ["M", "Danke!"],
      "",
      ...coded("F", rejectedAboveKai),
    ],
    scenario:
      "role mailbox: below a thanks paragraph, a typed row directly above the card's name is folded with the card",
  },
  {
    gap: {
      note: "Without a From, the typed row stays message, but the name and role below it stay message too. Same with the role mailbox info@acme.example as From and in the card.",
      wanted: ["M", "T", "T", "S", "S", "S", "S", "S", "S"],
    },
    id: "typed-row-above-name-no-from",
    lang: "de",
    rows: [
      ["M", "Guten Tag Frau Lind,"],
      "",
      ["M", "wir haben Ihren Antrag auf Fristverlängerung geprüft."],
      "",
      ...coded("M", rejectedAboveKai.slice(0, 3)),
      ...coded("F", rejectedAboveKai.slice(3)),
    ],
    scenario:
      "no From: Abgelehnt directly above Kai Berger leaves the name and role as message",
  },
  {
    from: ada.from,
    gap: {
      note: "A phone number typed directly below a signed card is folded with it in a first mail, also with a blank row above it; the known limit on closing rows directly below a card hides it once the card was shown.",
      wanted: ["M", "T", "S", "S", "S", "S", "S", "S", "T"],
    },
    id: "typed-phone-below-card-folded",
    lang: "en",
    rows: [
      ["M", "Hello Tom,"],
      "",
      ["M", "please call me back today on my mobile."],
      "",
      ...coded("F", [...signedCard.split("\n"), "+49 30 1234599"]),
    ],
    scenario:
      "a phone number typed directly below a signed card is folded with it",
  },
  {
    from: ada.from,
    gap: {
      note: "The company typed above a card that starts with the company row joins the card: folded in a first mail, a known limit once the card was shown.",
      wanted: ["M", "T", "T", "S", "S", "S", "S"],
    },
    id: "company-typed-above-company-card",
    lang: "en",
    rows: [
      ["M", "Hello Tom,"],
      "",
      ["M", "the offer is attached."],
      "",
      ["F", "Quarry Tools"],
      "",
      ...coded("F", [
        "Quarry Tools",
        "40210 Northport",
        "Tel 0211 5550147",
        "ada.lind@quarry.example",
      ]),
    ],
    scenario:
      "the company name typed above a card that starts with the company row joins the card",
  },
];

const reviewCardLeads: SectionCase[] = [
  ...(
    [
      ["Abgelehnt", false, false],
      ["Abgelehnt", true, false],
      ["Approved", false, false],
      ["Approved", true, false],
      ["Approved", false, true],
      ["Passt", false, false],
      ["Passt", true, false],
      ["Passt", true, true],
      ["Storniert", false, false],
      ["Storniert", true, false],
      ["Storniert", false, true],
      ["Lager Ost", false, false],
      ["Lager Ost", true, false],
      ["Lager Ost", false, true],
      ["Option A", false, false],
      ["Option A", true, false],
      ["Option A", true, true],
      ["Herr Weber", false, false],
      ["Herr Weber", true, false],
      ["Herr Weber", false, true],
    ] as const
  ).map(([answer, gap, sender]) => {
    const lead = gap || sender ? "F" : "M";

    const card = [
      ...coded(lead, ["Kai Berger", "Vertrieb"]),
      ...coded("F", [
        "ACME GmbH",
        "Hauptstr. 1, 12345 Northport",
        "Tel. +49 30 123456",
        "kai@acme.example",
      ]),
    ];

    return {
      from: sender ? "kai@acme.example" : undefined,
      id: `review-answer-above-card-${answer.toLowerCase().replaceAll(" ", "-")}${gap ? "" : "-tight"}${sender ? "" : "-no-sender"}`,
      lang: "de",
      rows: [
        ["M", "Hallo Anna,"],
        "",
        ["T", "danke für die Rückfrage."],
        "",
        ["T", answer],
        ...(gap ? (["", ...card] satisfies Row[]) : card),
      ],
      scenario: "a one-row typed answer directly above a card stays typed",
      source: "review-2",
    } satisfies SectionCase;
  }),
  ...[undefined, "kai@acme.example"].map(
    (from) =>
      ({
        from,
        id: `review-first-name-above-card${from ? "" : "-no-sender"}`,
        lang: "de",
        rows: [
          ["M", "Hallo Anna,"],
          "",
          ["T", "danke für die Rückfrage."],
          "",
          ["F", "Kai"],
          "",
          ...coded("F", [
            "Kai Berger",
            "Vertrieb",
            "ACME GmbH",
            "Hauptstr. 1, 12345 Northport",
            "Tel. +49 30 123456",
            "kai@acme.example",
          ]),
        ],
        scenario: "the sender's first name above the card joins it",
        source: "review-2",
      }) satisfies SectionCase
  ),
  {
    author: "Jana Krüger",
    from: "jana@krueger-tischlerei.example",
    id: "thread-absence-notice-holiday-closure",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Weber,"],
      "",
      ["T", "der Termin steht."],
      "",
      ["H", "Viele Grüße"],
      ["H", "Jana Krüger"],
      ["H", "Krüger Tischlerei"],
      ["F", "Holiday closure 23–27 December"],
      ["H", "Tel. 030 1234 0198"],
      ["H", "www.krueger-tischlerei.example"],
    ],
    scenario:
      "a dated absence notice in a card that the reader saw before is folded",
    thread: [
      {
        author: "Jana Krüger",
        body: "Hallo Herr Weber,\n\nanbei das Angebot.\n\nViele Grüße\nJana Krüger\nKrüger Tischlerei\nHoliday closure 23–27 December\nTel. 030 1234 0198\nwww.krueger-tischlerei.example",
        from: "jana@krueger-tischlerei.example",
      },
      {
        author: "Paul Weber",
        body: "Hallo Frau Krüger,\n\ndanke, passt.\n\nGruß\nPaul Weber",
        from: "paul@weber-bau.example",
      },
    ],
  },
];

const guardedRows: SectionCase[] = [
  ...[
    [
      "de",
      "bitte folgende Umbuchung vornehmen:\nVon: Lager Hamburg\nAn: Lager Berlin\nDatum: 12.05.2026\nMenge: 40 Paletten\nBitte bestätigen Sie mir das bis morgen.",
    ],
    [
      "en",
      "Please book this transfer:\nFrom: London\nTo: Paris\nDate: 12 May 2026\nPlease confirm by tomorrow.",
    ],
    [
      "en",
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
  ].map(
    ([lang = "", form = ""], at) =>
      ({
        id: `guard-filled-in-form-${at + 1}`,
        lang,
        rows: codedLines(
          `Hallo,\n\n${form}`,
          `M ${form
            .split("\n")
            .map(() => "T")
            .join(" ")}`
        ),
        scenario: "a filled-in form stays authored",
      }) satisfies SectionCase
  ),
  ...[
    "Geschäftsführer Meier möchte den Vertrag zum Monatsende kündigen.",
    "This message is intended as a reminder that the payment is due on Friday.",
    "Registered office hours change to 9 to 5 from next week.",
  ].map(
    (line, at) =>
      ({
        id: `guard-sentence-like-legal-field-${at + 1}`,
        lang: "en",
        rows: codedLines(
          `Danke.\n\nViele Grüße\nMax Beispiel\n+49 30 1234567\nmax@beispiel.example\n${line}`,
          "M F.layout F.layout F.layout F.layout T"
        ),
        scenario: "a sentence that starts like a legal field stays authored",
      }) satisfies SectionCase
  ),
  {
    id: "guard-legal-field-with-label",
    lang: "de",
    rows: codedLines(
      "Danke.\n\nViele Grüße\nMax Beispiel\n+49 30 1234567\nmax@beispiel.example\nGeschäftsführer: Max Beispiel, Erika Muster\nAmtsgericht Northport HRB 12345",
      "T H.none H.none H.none H.none H.none H.none"
    ),
    scenario: "a legal field with a label still joins the card",
  },
  ...[
    ["de", "Bitte Rückruf heute noch"],
    ["en", "Please call back today"],
    ["fr", "Merci de rappeler"],
    ["nl", "Graag terugbellen"],
    ["es", "Por favor llamar hoy"],
    ["it", "Per favore richiamare"],
    ["de", "Dringend"],
  ].map(
    ([lang = "", row = ""], at) =>
      ({
        id: `guard-request-row-in-card-${at + 1}`,
        lang,
        rows: codedLines(
          `Danke.\n\nViele Grüße\nMax Beispiel\n${row}\n+49 30 1234567\nmax@beispiel.example`,
          "M M M T M M"
        ),
        scenario: "a request row inside a card keeps the card visible",
      }) satisfies SectionCase
  ),
  ...[
    [
      "nl",
      "Dit bericht is vertrouwelijk. Bent u niet de beoogde geadresseerde, verwijder het dan.",
      "H.position",
    ],
    [
      "es",
      "Este mensaje es confidencial. Si lo ha recibido por error, elimínelo.",
      "H.position",
    ],
    [
      "it",
      "Questo messaggio è riservato. Se lo avete ricevuto per errore, cancellatelo.",
      "H.position",
    ],
    [
      "pt",
      "Esta mensagem é confidencial. Se a recebeu por engano, apague-a.",
      "H.position",
    ],
    [
      "nl",
      "Graag het vertrouwelijke rapport vandaag naar de ontvanger sturen.",
      "T",
    ],
    ["es", "Por favor envíe el informe confidencial al destinatario hoy.", "T"],
    [
      "it",
      "Per favore inviate il rapporto riservato al destinatario oggi.",
      "T",
    ],
    [
      "pt",
      "Por favor envie o relatório confidencial ao destinatário hoje.",
      "T",
    ],
  ].map(
    ([lang = "", line = "", code = ""], at) =>
      ({
        from: "max@beispiel.example",
        id: `guard-confidential-line-after-card-${at + 1}`,
        lang,
        rows: codedLines(
          `Danke.\n\nViele Grüße\nMax Beispiel\nBeispiel GmbH\n+49 30 1234567\nmax@beispiel.example\n\n${line}\n\nOn Monday, Tom wrote:\n> Ready?`,
          `${code === "T" ? "M" : "T"} H.none H.none H.none H.none H.none ${code} Q Q`
        ),
        scenario:
          code === "T"
            ? "a request that mentions confidentiality stays authored"
            : "a confidentiality notice after a card joins it",
      }) satisfies SectionCase
  ),
];

const transmissionRiskTypedSentence = (
  id: string,
  lang: string,
  sentence: string
) =>
  ({
    from: "lena.brandt@nordlicht.example",
    id,
    lang,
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
      ["T", sentence],
    ],
    scenario:
      "counterexample: a typed sentence with virus or risk wording and no notice evidence below a register card stays message",
  }) satisfies SectionCase;

const transmissionRiskTypedSentences: readonly SectionCase[] = [
  transmissionRiskTypedSentence(
    "typed-virus-scanner-sentence-below-register-card",
    "de",
    "Wir haben den Virenscanner gestern aktualisiert, bitte prüft, ob die Anhänge jetzt durchgehen."
  ),
  transmissionRiskTypedSentence(
    "typed-risk-exclusion-sentence-below-register-card",
    "en",
    "We could not exclude the risk that the import overwrote your entries, please check them today."
  ),
];

/** The hard rule: text the author typed above, inside and below a card stays message, in many scripts, including absence notices and card leads. */
export const cases: readonly SectionCase[] = [
  ...typedBelow,
  ...transmissionRiskTypedSentences,
  ...typedRows,
  ...cardLeads,
  ...mailboxCardLeads,
  ...statusRows,
  ...absence,
  ...absences,
  ...scripts,
  ...hardRuleGaps,
  ...reviewCardLeads,
  ...shortLinesBesideCard,
  ...laterShortLines,
  ...linesBelowSignedCard,
  ...linesBelowRegisterRow,
  ...ownLinksAboveSignOff,
  ...headedCardsAfterSignedMails,
  ...headedCards,
  ...typedPhones,
  ...foldedRows,
  ...delimitedCardLines,
  ...seenCards,
  ...noticeRows,
  ...registerWordSentences,
  ...registerRowParagraphs,
  ...signedAboveCard,
  ...manyWordCompany,
  ...singleMessageNotices,
  ...marksBesideCard,
  ...typedAboveRule,
  ...legalFooterRows,
  ...noticeEnds,
  ...sentencesAboveEscapedRule,
  ...rulesBelowCard,
  ...introducedContacts,
  ...htmlMails,
  ...signedCardTyped,
  ...writtenContacts,
  ...printRequests,
  ...termsSentences,
  ...cardRowsSayingMore,
  ...noticeLikeBelowCards,
  ...referredRows,
  ...firstMailClosings,
  ...signedCardRows,
  ...detachedReplies,
  ...meetingBlocksAtEnd,
  ...givenAddresses,
  ...referenceNumbers,
  ...accessRows,
  ...meetingRereviews,
  ...layoutPasses,
  ...layoutReviews,
  ...sentenceBelowFooter,
  ...imagesAboveCard,
  ...signatureBlockQuestions,
  ...pastedHtmlImages,
  ...ownCardAnswers,
  ...outlookAnswers,
  ...ownCardContent,
  ...typedRowGaps,
  ...guardedRows,
];
