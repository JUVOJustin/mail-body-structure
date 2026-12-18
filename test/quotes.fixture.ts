import type { ParseOptions } from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";
import {
  deliveredLayouts,
  gateway,
  handOver,
  kilnForward,
} from "./nested.fixture.ts";
import { br, codedLines, textOf } from "./sections.test-utils.ts";
import type { Code, SectionCase } from "./sections.test-utils.ts";
import { forwarded } from "./tree.test-utils.ts";

const marcoQuestions = {
  author: "Marco Ferri",
  body: [
    "Hi Elif,",
    "",
    "Can you ship the remaining 30 units on Tuesday?",
    "Do you still need our new invoice address?",
    "",
    "Thanks",
    "Marco",
  ].join("\n"),
  from: "marco.ferri@ferri-arredo.example",
};

const palletQuestion = {
  author: "Owen Hart",
  body: [
    "Hi Priya,",
    "",
    "Could you confirm the delivery address for the pallets?",
    "",
    "Owen",
  ].join("\n"),
  from: "owen.hart@hart-freight.example",
};

const history: SectionCase[] = [
  {
    id: "top-post-attribution",
    lang: "en",
    rows: [
      ["M", "Hi Helena,"],
      "",
      [
        "T",
        "Yes, Wednesday at 2 pm works for us. I'll bring the updated samples.",
      ],
      "",
      ["S", "Best regards,"],
      ["S", "Arjun Mehta"],
      ["S", "Product Manager"],
      ["S", "Kestrel Textiles Ltd"],
      ["S", "+44 161 496 0822"],
      ["S", "arjun.mehta@kestreltextiles.example"],
      "",
      [
        "Q",
        "On Mon, 3 Mar 2025 at 10:12, Helena Brooks <helena.brooks@marlowinteriors.example> wrote:",
      ],
      ["Q", "> Hi Arjun,"],
      ["Q", ">"],
      [
        "Q",
        "> Could we meet on Wednesday afternoon to look at the new fabric range?",
      ],
      ["Q", ">"],
      ["Q", "> Thanks,"],
      ["Q", "> Helena"],
    ],
    scenario: "reply and card above an attribution and quoted lines",
  },
  {
    id: "top-post-outlook-de",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Kowalski,"],
      "",
      [
        "T",
        "die Lieferung ist für Donnerstag eingeplant. Die Spedition meldet sich am Vortag telefonisch.",
      ],
      "",
      ["S", "Mit freundlichen Grüßen"],
      ["S", "Birgit Lehmann"],
      ["S", "Disposition"],
      ["S", "Spedition Lehmann & Söhne GmbH"],
      ["S", "Hafenweg 3, 12345 Northport"],
      ["S", "Tel. +49 30 12 34 56-15"],
      ["S", "b.lehmann@lehmann-spedition.example"],
      "",
      ["*", "________________________________"],
      ["Q", "Von: Piotr Kowalski <p.kowalski@baltic-steel.example>"],
      ["Q", "Gesendet: Montag, 3. März 2025 09:41"],
      ["Q", "An: Birgit Lehmann <b.lehmann@lehmann-spedition.example>"],
      ["Q", "Betreff: Liefertermin Auftrag 88214"],
      "",
      ["Q", "Guten Morgen Frau Lehmann,"],
      "",
      ["Q", "wann können wir mit der Lieferung für Auftrag 88214 rechnen?"],
      "",
      ["Q", "Viele Grüße"],
      ["Q", "Piotr Kowalski"],
    ],
    scenario: "reply and card above a German Outlook header block",
  },
  {
    id: "top-post-outlook-en",
    lang: "en",
    rows: [
      ["M", "Hi Deepa,"],
      "",
      ["T", "Invoice 3318 was paid yesterday, the remittance is attached."],
      "",
      ["S", "Kind regards,"],
      ["S", "Gareth Llewellyn"],
      ["S", "Finance Assistant"],
      ["S", "Cardigan Bay Produce Ltd"],
      ["S", "+44 20 7946 0017"],
      "",
      ["Q", "From: Deepa Raman <deepa@ramanpackaging.example>"],
      ["Q", "Sent: Tuesday, March 4, 2025 11:02 AM"],
      ["Q", "To: Gareth Llewellyn <gareth@cardiganbayproduce.example>"],
      ["Q", "Subject: Outstanding invoice 3318"],
      "",
      ["Q", "Hi Gareth,"],
      "",
      ["Q", "Could you check the status of invoice 3318?"],
      "",
      ["Q", "Thanks,"],
      ["Q", "Deepa"],
    ],
    scenario: "reply and card above an English Outlook header block",
  },

  {
    from: "s.patel@northgate-av.example",
    id: "forward-gmail-en",
    lang: "en",
    rows: [
      ["M", "Hi Martin,"],
      "",
      [
        "T",
        "Forwarding the venue's confirmation below. Can you add the load-in time to the run sheet?",
      ],
      "",
      ["S", "Best,"],
      ["S", "Sunita Patel"],
      ["S", "Northgate AV Services"],
      ["S", "+44 20 7946 0410"],
      ["S", "s.patel@northgate-av.example"],
      "",
      ["M", "---------- Forwarded message ---------"],
      ["M", "From: Events Team <events@riversidehall.example>"],
      ["M", "Date: Tue, 4 Mar 2025 at 16:05"],
      ["M", "Subject: Booking confirmation 22 March"],
      ["M", "To: <s.patel@northgate-av.example>"],
      "",
      ["M", "Dear Sunita,"],
      "",
      [
        "M",
        "We are pleased to confirm your booking of the Main Hall on 22 March 2025. Load-in is from 7:00.",
      ],
      "",
      ["M", "Kind regards,"],
      ["M", "Riverside Hall Events Team"],
    ],
    scenario: "card above a Gmail forwarded-message banner",
  },
  {
    from: "h.janssen@janssen-moebel.example",
    id: "forward-thunderbird-de",
    lang: "de",
    rows: [
      ["M", "Hallo Clara,"],
      "",
      [
        "T",
        "zur Info die Reklamation von Frau Berger. Kannst du einen Termin mit dem Monteur abstimmen?",
      ],
      "",
      ["S", "Viele Grüße"],
      ["S", "Hauke Janssen"],
      ["S", "Janssen Möbelwerkstatt"],
      ["S", "Tel. 030 1234567"],
      ["S", "h.janssen@janssen-moebel.example"],
      "",
      ["M", "-------- Weitergeleitete Nachricht --------"],
      ["M", "Betreff: Schranktür hängt schief"],
      ["M", "Datum: Wed, 5 Mar 2025 18:22:10 +0100"],
      ["M", "Von: Renate Berger <renate.berger@kabelpost.example>"],
      ["M", "An: info@janssen-moebel.example"],
      "",
      ["M", "Guten Abend,"],
      "",
      [
        "M",
        "die linke Tür des neuen Kleiderschranks schließt nicht richtig. Können Sie sich das ansehen?",
      ],
      "",
      ["M", "Mit freundlichen Grüßen"],
      ["M", "Renate Berger"],
    ],
    scenario: "card above a Thunderbird forwarded-message banner",
  },

  {
    author: "Elif Aydın",
    id: "inline-reply",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      ["T", "answers inline below."],
      "",
      ["Q", "> Can you ship the remaining 30 units on Tuesday?"],
      "",
      [
        "T",
        "Yes, Tuesday works. They'll go out with the afternoon collection.",
      ],
      "",
      ["Q", "> Do you still need our new invoice address?"],
      "",
      ["T", "No, accounting already updated it last week."],
      "",
      ["S", "Best regards,"],
      ["S", "Elif Aydın"],
      ["S", "Sales Support"],
      ["S", "Bosporus Ceramics Ltd."],
      ["S", "+90 212 000 00 48"],
      ["S", "elif.aydin@bosporusceramics.example"],
    ],
    scenario: "inline answers between quoted questions, then a card",
    thread: [marcoQuestions],
  },
  {
    id: "quoted-passage-lead-in",
    lang: "de",
    rows: [
      ["M", "Hallo Frau Brandt,"],
      "",
      ["T", "bitte ändern Sie im Vertrag diesen Satz:"],
      "",
      ["M", "> Die Lieferung erfolgt innerhalb von 14 Tagen."],
      "",
      ["T", "Wir brauchen dort 21 Tage, weil das Material aus Italien kommt."],
      "",
      ["S", "Viele Grüße"],
      ["S", "Jonas Petersen"],
      ["S", "Petersen Fliesen GmbH"],
      ["S", "Tel. 040 555 01 23"],
    ],
    scenario: "a quoted passage below a lead-in with a colon stays authored",
  },
  {
    author: "Priya Raman",
    id: "quote-answered-once",
    lang: "en",
    rows: [
      ["Q", "> Could you confirm the delivery address for the pallets?"],
      "",
      ["T", "Yes, please deliver to our warehouse at Dock 4, not the office."],
      "",
      ["S", "Best regards,"],
      ["S", "Priya Raman"],
      ["S", "Logistics Coordinator"],
      ["S", "+44 161 496 0192"],
    ],
    scenario: "one quoted question answered below it, without an attribution",
    thread: [palletQuestion],
  },
  {
    from: "billing@larchwood-hosting.example",
    id: "translated-copy-separator",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Ostrowski,"],
      "",
      ["T", "anbei Ihre Rechnung als PDF."],
      "",
      ["S", "Mit freundlichen Grüßen"],
      ["S", "Ihr Larchwood Hosting Team"],
      ["S", "Larchwood Hosting GmbH"],
      ["S", "Tel.: +49 40 555 02 10"],
      ["S", "E-Mail: billing@larchwood-hosting.example"],
      "",
      ["M", "####################"],
      "",
      ["M", "Dear Mr. Ostrowski,"],
      "",
      ["T", "please find your invoice attached as a PDF."],
      "",
      ["S", "Kind regards"],
      ["S", "Your Larchwood Hosting team"],
      ["S", "Larchwood Hosting GmbH"],
      ["S", "Phone: +49 40 555 02 10"],
      ["S", "Email: billing@larchwood-hosting.example"],
    ],
    scenario: "a card above a separator row and a translated copy",
  },
  {
    from: "billing@birkenhost.example",
    id: "translated-copy-team-card-partner-rows",
    lang: "de",
    rows: [
      ["M", "Hallo Herr Kranz,"],
      "",
      ["T", "Ihre Rechnung für Dezember liegt dieser E-Mail als PDF bei."],
      "",
      ["S", "Mit freundlichen Grüßen,"],
      "",
      ["S", "Ihr Birkenhost Support-Team"],
      "",
      ["S", `Birkenhost GmbH & Co. KG${br}`],
      ["S", `Kaiweg 12${br}`],
      ["S", "12345 Northport"],
      "",
      ["S", `Tel.: +49 (0) 30 12 34 5-0${br}`],
      ["S", "E-Mail: support@birkenhost.example"],
      "",
      ["S", `Amtsgericht Northport HRA 12345${br}`],
      ["S", "USt-IdNr.: DE999888777"],
      "",
      ["S", `Persönlich haftende Gesellschafterin:${br}`],
      ["S", `Birkenhost Verwaltungs GmbH${br}`],
      ["S", `Amtsgericht Northport HRB 54321${br}`],
      ["S", "Geschäftsführer: Jens Ahlers"],
      "",
      ["*", "#############################"],
      "",
      ["M", "Dear Mr. Kranz,"],
      "",
      ["T", "your invoice for December is attached as a PDF."],
      "",
      ["S", "Best Regards,"],
      "",
      ["S", "your Birkenhost support team"],
      "",
      ["S", `Birkenhost GmbH & Co. KG${br}`],
      ["S", `Kaiweg 12${br}`],
      ["S", "12345 Northport"],
      "",
      ["S", `Phone: +49 (0) 30 12 34 5-0${br}`],
      ["S", "Email: support@birkenhost.example"],
      "",
      ["S", `Register Court Northport HRA 12345${br}`],
      ["S", "VAT ID No.: DE999888777"],
      "",
      ["S", `Personally liable partner:${br}`],
      ["S", `Birkenhost Verwaltungs GmbH${br}`],
      ["S", `Register Court Northport HRB 54321${br}`],
      ["S", "CEO: Jens Ahlers"],
      "",
      ["S", `Further projects:${br}`],
      ["S", `Serverwiki: <https://serverwiki.example>${br}`],
      ["S", "Mailfibel: <https://mailfibel.example>"],
      "",
      ["S", "\\---------------------------------------"],
      "",
      [
        "S",
        `This message may contain confidential or privileged information. If${br}`,
      ],
      [
        "S",
        `you are not the intended recipient, or received it in error, please${br}`,
      ],
      [
        "S",
        `notify the sender at once and delete this message. Copying or passing${br}`,
      ],
      ["S", "it on is not permitted."],
    ],
    scenario:
      "translated copy below a hash rule: team closing, partner register rows, project links and disclaimer of the second copy",
  },
];

const markdown: SectionCase[] = [
  {
    id: "html-markdown-card",
    lang: "de",
    rows: [
      ["M", "Hallo Frau Neumann,"],
      "",
      ["T", "anbei finden Sie die Unterlagen für die Schulung am 18. Februar."],
      ["T", "Die Zugangsdaten zum Portal erhalten Sie separat."],
      "",
      ["S", "Herzliche Grüße"],
      "",
      ["S", "![Logo](https://cdn.lernwerk-akademie.example/mail/logo.png)"],
      "",
      ["S", `**Annika Brenner**${br}`],
      ["S", `Seminarorganisation${br}`],
      ["S", `Lernwerk Akademie GmbH${br}`],
      ["S", `Hafenweg 3 · 12345 Northport${br}`],
      ["S", `[+49 30 1234567](tel:+49301234567)${br}`],
      [
        "S",
        "[a.brenner@lernwerk-akademie.example](mailto:a.brenner@lernwerk-akademie.example)",
      ],
      "",
      [
        "S",
        "[![LinkedIn](https://cdn.lernwerk-akademie.example/mail/linkedin.png)](https://www.linkedin.com/company/lernwerk-akademie) [![Instagram](https://cdn.lernwerk-akademie.example/mail/instagram.png)](https://www.instagram.com/lernwerk.akademie)",
      ],
    ],
    scenario: "HTML-derived Markdown card with logo, links and social icons",
  },
  {
    id: "screenshot-above-card",
    lang: "en",
    rows: [
      ["M", "Hi Tobias,"],
      "",
      [
        "T",
        "The checkout page still shows the old shipping price for Austria, see the screenshot:",
      ],
      "",
      [
        "M",
        "![Screenshot](https://files.fernweh-shop.example/uploads/checkout-at.png)",
      ],
      "",
      ["T", "Could you update it before the newsletter goes out on Thursday?"],
      "",
      ["S", "Best regards,"],
      ["S", "Carla Meier"],
      ["S", "E-Commerce"],
      ["S", "Fernweh Outdoor GmbH"],
      ["S", "+49 30 1234 7730"],
      ["S", "c.meier@fernweh-shop.example"],
    ],
    scenario: "a screenshot in the typed text above a card",
  },
  {
    from: "lea.brueck@quartier-nord.example",
    id: "card-hashtag-logo-promo-social",
    lang: "de",
    rows: [
      ["M", "Hey Jonas,"],
      "",
      [
        "T",
        "ich habe deine Fragen mit dem Vorstand geklärt, die Antworten stehen unten im Text.",
      ],
      "",
      ["S", "Mit besten Grüßen,"],
      "",
      ["S", "Lea Brück"],
      "",
      [
        "*",
        "**Hinweis:** Zwischen den Jahren bleibt unser Büro geschlossen, ab 5. Januar 2027 sind wir wieder erreichbar.",
      ],
      "",
      ["S", "***#gemeinsamNord***"],
      "",
      [
        "S",
        "[![](https://www.quartier-nord.example/mail/logo.png)](http://www.quartier-nord.example/)",
      ],
      "",
      ["S", "Quartier.Nord e.V."],
      "",
      ["S", "Telefon [+49 30 555 012 34](tel:+493055501234)"],
      "",
      [
        "S",
        "E-Mail [lea.brueck@quartier-nord.example](mailto:lea.brueck@quartier-nord.example)",
      ],
      "",
      ["S", "[www.quartier-nord.example](http://www.quartier-nord.example/)"],
      "",
      ["S", "Besucheradresse:"],
      "",
      ["S", "Werftstraße 5 | 12345 Northport"],
      "",
      ["S", "Postanschrift:"],
      "",
      ["S", "Postfach 12 34 56 | 12345 Northport"],
      "",
      [
        "S",
        `Unseren Newsletter abonnieren Sie [hier](https://www.quartier-nord.example/newsletter/).${br}`,
      ],
      [
        "S",
        " Der Jahresbericht 2026 steht [hier](https://www.quartier-nord.example/jahresbericht/) zum Download bereit.",
      ],
      "",
      [
        "*",
        "Save the Date: Der nächste **Nordtag** des Quartier.Nord e.V. findet vom **12. bis 14. Mai 2027** in Leipzig statt.",
      ],
      "",
      ["S", "Folgen Sie uns:"],
      "",
      [
        "S",
        "[![](https://www.quartier-nord.example/mail/youtube.png)](https://www.youtube.com/@quartiernord.example) [![](https://www.quartier-nord.example/mail/linkedin.png)](https://www.linkedin.com/company/quartiernord-example)",
      ],
      "",
      ["*", "**Achtung:**"],
      [
        "*",
        "**Unser Empfang in der Werftstraße ist bis März wegen Renovierung geschlossen.**",
      ],
      ["*", "**Pakete bitte an: Hafenweg 3 | 12345 Northport**"],
      "",
      ["Q", "**Von:** Studio Kranich &lt;hallo@studio-kranich.example>  "],
      ["Q", "**Gesendet:** Donnerstag, 10. Dezember 2026 09:00  "],
      ["Q", "**An:** Lea Brück &lt;lea.brueck@quartier-nord.example>  "],
      ["Q", "**Betreff:** RE: Terminkacheln"],
      "",
      ["Q", "Hey Lea,"],
      "",
      ["Q", "die Terminübersicht lädt jetzt wieder vollständig."],
      "",
      ["Q", "Viele Grüße"],
      ["Q", "Jonas"],
    ],
    scenario:
      "closing and name, a typed notice, then hashtag, logo, card, newsletter rows, social row and a building notice above an Outlook header",
  },
];

const quoting: SectionCase[] = [
  {
    id: "greater-than-comparison",
    lang: "en",
    rows: [
      ["M", "Hi,"],
      "",
      ["T", "status update"],
      ["M", ">100 tickets open since Monday"],
      ["T", "We need more people on this."],
      "",
      ["*", "Anna"],
    ],
    scenario: "guard: a comparison that starts with > is no quote",
  },
  {
    id: "greater-than-share",
    lang: "en",
    rows: [
      ["M", "Hi,"],
      "",
      ["M", "> 50% of users are affected"],
      ["T", "Please prioritise."],
      "",
      ["*", "Anna"],
    ],
    scenario: "guard: one >-marked line below a greeting, answered once",
  },
  {
    id: "markdown-blockquote-notice",
    lang: "en",
    rows: [
      ["M", "Hi all,"],
      "",
      ["M", "> Important: the office is closed on Friday."],
      "",
      ["T", "Please plan accordingly."],
      "",
      ["*", "Anna"],
    ],
    scenario: "guard: a Markdown blockquote used for emphasis",
  },
  {
    id: "two-cited-passages",
    lang: "de",
    rows: [
      ["M", "Hallo Tom,"],
      "",
      ["T", "im Vertrag steht:"],
      "",
      ["M", "> Die Frist beträgt 30 Tage."],
      "",
      ["T", "Und in den AGB steht:"],
      "",
      ["M", "> Zahlung innerhalb von 14 Tagen."],
      "",
      ["T", "Was gilt denn nun?"],
      "",
      ["S", "Grüße"],
      ["S", "Anna"],
    ],
    scenario: "guard: two passages cited below lead-ins with a colon",
  },
  {
    from: "anna@example.example",
    id: "tilde-ruled-card",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "attached."],
      "",
      ["S", "Kind regards"],
      ["S", "~~~~~~~~~~~~~~~~~~~~"],
      ["S", "Anna Schmidt"],
      ["S", "Example GmbH"],
      ["S", "Tel. +49 30 1234567"],
      ["S", "anna@example.example"],
      ["S", "www.example.example"],
      ["S", "~~~~~~~~~~~~~~~~~~~~"],
    ],
    scenario: "a card between two long tilde rules",
  },
  {
    from: "anna@example.example",
    id: "backtick-ruled-disclaimer",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "attached."],
      "",
      ["S", "Kind regards"],
      ["S", "Anna Schmidt"],
      ["S", "``````````````````````````````"],
      [
        "S",
        "This e-mail is confidential and intended solely for the addressee. If you received it in error, please notify the sender and delete it.",
      ],
      ["*", "``````````````````````````````"],
    ],
    scenario: "a disclaimer between two long backtick rules",
  },
  {
    from: "anna@example.example",
    id: "fenced-example-card",
    lang: "en",
    rows: [
      ["M", "Hi Tom,"],
      "",
      ["T", "use this block for the new signature:"],
      "",
      ["M", "~~~text"],
      ["M", "Anna Schmidt"],
      ["M", "Example GmbH"],
      ["M", "Tel. +49 30 1234567"],
      ["M", "~~~"],
      "",
      ["S", "Kind regards"],
      ["S", "Anna"],
    ],
    scenario:
      "guard: a card inside a short fence with an info string is an example",
  },
];

const unconfirmed: SectionCase[] = [
  {
    id: "inline-reply-unconfirmed",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      ["T", "answers inline below."],
      "",
      ["T", "> Can you ship the remaining 30 units on Tuesday?"],
      "",
      [
        "T",
        "Yes, Tuesday works. They'll go out with the afternoon collection.",
      ],
      "",
      ["T", "> Do you still need our new invoice address?"],
      "",
      ["T", "No, accounting already updated it last week."],
      "",
      ["S", "Best regards,"],
      ["S", "Elif Aydın"],
      ["S", "Sales Support"],
      ["S", "Bosporus Ceramics Ltd."],
      ["S", "+90 212 000 00 48"],
      ["S", "elif.aydin@bosporusceramics.example"],
    ],
    scenario:
      "guard: inline answers between > lines that no earlier mail confirms",
  },
  {
    id: "quote-answered-once-unconfirmed",
    lang: "en",
    rows: [
      ["T", "> Could you confirm the delivery address for the pallets?"],
      "",
      ["T", "Yes, please deliver to our warehouse at Dock 4, not the office."],
      "",
      ["S", "Best regards,"],
      ["S", "Priya Raman"],
      ["S", "Logistics Coordinator"],
      ["S", "+44 161 496 0192"],
    ],
    scenario: "guard: one > block that no earlier mail confirms opens the text",
  },
  {
    id: "cited-website-twice",
    lang: "en",
    rows: [
      ["M", "Hello,"],
      "",
      ["T", "Your website says"],
      ["T", "> Free shipping on all orders over $50."],
      "",
      ["T", "My order was $72 and I was charged shipping. It also says"],
      ["T", "> Returns accepted within 30 days."],
      "",
      ["T", "but my return was rejected after 20 days. Please refund both."],
      "",
      ["S", "Regards,"],
      ["S", "Tom"],
    ],
    scenario: "guard: a customer cites a website twice with > lines",
  },
  {
    author: "Tom Baker",
    id: "cited-website-in-thread",
    lang: "en",
    rows: [
      ["M", "Hello,"],
      "",
      ["T", "Your website says"],
      ["T", "> Free shipping on all orders over $50."],
      "",
      ["T", "My order was $72 and I was charged shipping. It also says"],
      ["T", "> Returns accepted within 30 days."],
      "",
      ["T", "but my return was rejected after 20 days. Please refund both."],
      "",
      ["S", "Regards,"],
      ["S", "Tom"],
    ],
    scenario:
      "guard: cited > lines that the earlier mail of the thread does not contain",
    thread: [
      {
        author: "Shop Support",
        body: "Hello Tom,\n\nthank you for your order 4711.\n\nYour Shop Team",
        from: "support@shop.example",
      },
    ],
  },
  {
    id: "cited-terms-de",
    lang: "de",
    rows: [
      ["M", "Hallo Frau Weber,"],
      "",
      ["T", "laut AGB Ziffer 4"],
      ["T", "> Die Lieferung erfolgt innerhalb von 14 Tagen."],
      "",
      [
        "T",
        "Tatsächlich hat es 6 Wochen gedauert. Weiterhin heißt es in Ziffer 7",
      ],
      ["T", "> Rücksendungen sind kostenfrei."],
      "",
      ["T", "Uns wurden aber 12 Euro berechnet. Ich bitte um Erstattung."],
      "",
      ["S", "Mit freundlichen Grüßen"],
      ["S", "Kai Berger"],
    ],
    scenario: "guard: two clauses of the terms cited with > lines",
  },
  {
    id: "cited-offer-fr",
    lang: "fr",
    rows: [
      ["M", "Bonjour,"],
      "",
      ["T", "Dans votre offre, vous écrivez"],
      ["T", "> Installation incluse."],
      "",
      ["T", "Or le technicien nous a facturé l'installation. Plus loin"],
      ["T", "> Garantie de 2 ans."],
      "",
      ["T", "La garantie a été refusée. Merci de régulariser."],
      "",
      ["S", "Cordialement,"],
      ["S", "Julie"],
    ],
    scenario: "guard: a French customer cites an offer twice with > lines",
  },
  {
    id: "relayed-chat-de",
    lang: "de",
    rows: [
      ["M", "Hallo Anna,"],
      "",
      ["T", "der Kunde schrieb im Chat"],
      ["T", "> Bitte Lieferung KW 2."],
      "",
      ["T", "Das schaffen wir nicht, eher KW 3. Außerdem schrieb er"],
      ["T", "> Rechnung bitte an die Zentrale."],
      "",
      ["T", "Das ist schon erledigt."],
      "",
      ["S", "Gruß"],
      ["S", "Kai"],
    ],
    scenario: "guard: a colleague relays a customer's chat with > lines",
  },
  {
    id: "arrow-status-list",
    lang: "de",
    rows: [
      ["M", "Hallo zusammen,"],
      "",
      ["T", "kurzer Stand:"],
      "",
      ["T", "Projekt A"],
      ["T", "> läuft nach Plan"],
      "",
      ["T", "Projekt B"],
      ["T", "> verzögert sich um 2 Wochen, Lieferant hat abgesagt"],
      "",
      ["S", "Viele Grüße"],
      ["S", "Kai"],
    ],
    scenario: "guard: > used as bullets for the status of each project",
  },
  {
    id: "arrow-opening-row",
    lang: "de",
    rows: [
      ["T", "> 500 Stück können wir nicht liefern."],
      "",
      ["T", "Maximal 450 bis Ende Januar."],
      "",
      ["S", "Gruß"],
      ["S", "Kai"],
    ],
    scenario: "guard: a single > row opens the text",
  },
];

const quotedAgain: SectionCase[] = [
  {
    author: "Elif Aydin",
    from: "elif@quarry.example",
    id: "quoted-row-goes-on",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      [
        "T",
        "> Please send the signed contract back to us by Monday, not Friday.",
      ],
      "",
      ["T", "That is what we agreed on the phone."],
      "",
      ["*", "Elif"],
    ],
    scenario: "guard: a quoted row that goes on with new text",
    thread: [
      {
        author: "Marco Ferri",
        body: "Hi Elif,\n\nPlease send the signed contract\nby Friday.\n\nMarco",
        from: "marco@harbor.example",
      },
    ],
  },
  {
    author: "Elif Aydin",
    from: "elif@quarry.example",
    id: "quoted-rewrapped",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      [
        "Q",
        "> Could you please confirm whether the remaining thirty units can still be",
      ],
      [
        "Q",
        "> shipped on Tuesday, given that the carrier changed its pickup window and",
      ],
      [
        "Q",
        "> our warehouse closes early this week because of the inventory count that",
      ],
      [
        "Q",
        "> was scheduled last month, and the forklift is also out for maintenance",
      ],
      ["Q", "> until Thursday morning?"],
      "",
      ["T", "Yes, Tuesday works."],
      "",
      ["*", "Elif"],
    ],
    scenario: "an inline answer below history that the reply wrapped anew",
    thread: [
      {
        author: "Marco Ferri",
        body: "Hi Elif,\n\nCould you please confirm whether the remaining thirty units can still be shipped on Tuesday, given that the carrier changed its pickup window and our warehouse closes early this week because of the inventory count that was scheduled last month, and the forklift is also out for maintenance until Thursday morning?\n\nMarco",
        from: "marco@harbor.example",
      },
    ],
  },
];

const lines = (body: string, codes: string) => {
  const coded = codedLines(body, codes);

  return textOf(coded) === body
    ? { rows: coded }
    : { input: { text: body }, rows: coded };
};

const repeat = (code: Code, count: number) =>
  Array.from({ length: count }, () => code).join(" ");

const exportHistory = "\n\nDer Export ist fertig.\n\nViele Grüße\nTom";

const guards: SectionCase[] = [
  {
    id: "wrapped-attribution-after-mailbox",
    lang: "en",
    scenario:
      "a wrapped attribution that breaks after the mailbox still starts the history",
    ...lines(
      "Passt.\n\nOn Mon, Mar 2, 2026 at 10:00 AM Iris Nord <iris@example.org>\nwrote:\n> Is the gauge ready?",
      "M Q Q Q"
    ),
  },
  ...(
    [
      [
        "en",
        "On another note, we need the fix deployed by Friday.",
        "Here is what the client wrote:",
      ],
      [
        "de",
        "Am besten rufen Sie Herrn Falk heute noch an.",
        "Er schrieb mir gestern:",
      ],
      [
        "fr",
        "Le client attend une réponse avant vendredi.",
        "Voici ce qu'il a écrit :",
      ],
    ] as const
  ).map(
    ([lang, first, second], at) =>
      ({
        id: `sentence-before-lead-in-${at + 1}`,
        lang,
        scenario: "a sentence before a quoted lead-in stays authored",
        ...lines(`${first}\n${second}\n> The export is broken.`, "T M M"),
      }) satisfies SectionCase
  ),
  ...(
    [
      [
        "es",
        "De: Soporte <soporte@agency.example>\nEnviado el: lunes, 2 de marzo de 2026 10:00\nPara: Ida Brandt\nAsunto: RE: Exportación",
      ],
      [
        "pt",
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
        "de",
        "Von: Support\nGesendet: Montag, 2. März 2026 10:00\nAn: Ida Brandt\nBetreff: RE: Export",
      ],
    ] as const
  ).map(
    ([lang, header], at) =>
      ({
        id: `outlook-header-language-${at + 1}`,
        lang,
        scenario: "an Outlook header starts the history",
        ...lines(
          `Danke, passt.\n\n${header}${exportHistory}`,
          `M ${repeat("Q", 7)}`
        ),
      }) satisfies SectionCase
  ),
  ...(
    [
      ["es", "Asunto: RV: Exportación"],
      ["es", "Asunto: Reenv: Exportación"],
      ["it", "Oggetto: I: Esportazione"],
      ["pt", "Assunto: ENC: Exportação"],
      ["nl", "Onderwerp: Doorst: Export"],
    ] as const
  ).map(
    ([lang, subject], at) =>
      ({
        id: `forwarded-outlook-subject-${at + 1}`,
        lang,
        scenario: "a forwarded Outlook mail stays visible",
        ...lines(
          `Bitte übernehmen.\n\nDe: Soporte <soporte@agency.example>\nEnviado el: lunes, 2 de marzo de 2026 10:00\nPara: Ida Brandt\n${subject}${exportHistory}`,
          repeat("M", 8)
        ),
      }) satisfies SectionCase
  ),
  {
    id: "two-hyphens-as-divider",
    lang: "de",
    scenario: "two hyphens used as a divider before a question stay authored",
    ...lines(
      "erste Frage: Wann kommt die Lieferung?\n--\nzweite Frage: Können Sie bitte die Gutschrift anpassen?\nDanke",
      "T T T T"
    ),
  },
];

const measurement = [
  "Guten Morgen Ida,",
  "",
  "die Messwerte für das grüne Prisma liegen jetzt im geteilten Ordner bereit.",
  "",
  "Viele Grüße",
  "Tom",
].join("\n");

const measurementHeader = [
  "Von: Tom <tom@agency.example>",
  "Gesendet: Montag, 2. März 2026 10:00",
  "An: Ida <ida@client.example>",
  "Betreff: Messwerte",
].join("\n");

const measurementThread = (earlier: string) =>
  ({
    author: "Ida",
    current: { id: "ida" },
    from: "ida@client.example",
    thread: [
      { author: "Tom", body: earlier, from: "tom@agency.example", id: "tom" },
    ],
  }) satisfies Partial<SectionCase>;

const olderQuestion = [
  "Von: Ida <ida@client.example>",
  "Gesendet: Sonntag, 1. März 2026 09:00",
  "An: Tom <tom@agency.example>",
  "Betreff: Messwerte",
].join("\n");

const edges: SectionCase[] = [
  {
    id: "outlook-forward-subject",
    lang: "de",
    scenario:
      "an Outlook header with a forward subject introduces a forward, not history",
    ...lines(
      "Zur Info.\n\nVon: Iris <iris@example.org>\nGesendet: Montag, 2. März 2026 10:00\nBetreff: WG: Messung\n\nDie Messung ist fertig.",
      repeat("M", 5)
    ),
  },
  {
    id: "outlook-pasted-message",
    lang: "de",
    scenario:
      "an Outlook header without authored text before it is a pasted message",
    ...lines(
      "Von: Iris <iris@example.org>\nGesendet: Montag, 2. März 2026 10:00\nBetreff: Messung\n\nDie Messung ist fertig.",
      repeat("M", 4)
    ),
  },
  {
    id: "attribution-wrapped-in-mailbox",
    lang: "en",
    scenario:
      "an attribution wrapped onto two lines introduces the quote below it",
    ...lines(
      "Passt.\n\nOn Mon, Mar 2, 2026 at 10:00 AM Iris Nord <\niris@example.org> wrote:\n\n> Is the gauge ready?",
      "M Q Q Q"
    ),
  },
  {
    ...measurementThread(measurement),
    id: "outlook-copy-wrapped-differently",
    lang: "de",
    scenario:
      "an Outlook line wrapped differently still matches the earlier mail",
    ...lines(
      `Danke!\n\n${measurementHeader}\n\n${measurement.replace(
        "die Messwerte für das grüne Prisma liegen",
        "die Messwerte für das grüne Prisma\nliegen"
      )}`,
      `M ${repeat("Q", 9)}`
    ),
  },
  {
    ...measurementThread(`${measurement}\n\n> Wo liegen die Messwerte?`),
    id: "nested-outlook-header-in-history",
    lang: "de",
    scenario:
      "a nested Outlook header inside the history is not an inline answer",
    ...lines(
      `Danke!\n\n${measurementHeader}\n\n${measurement}\n\n${olderQuestion}\n\nWo liegen die Messwerte?`,
      `M ${repeat("Q", 13)}`
    ),
  },
];

const firedHistory =
  "On Mon, 3 Mar 2025 at 09:00, Kiln Desk <desk@kiln.example> wrote:\n> Who fires on Friday?\n---\n";

const ruleHistory = `${handOver}${firedHistory}\n${kilnForward}`;

const planRule = `${handOver}\nSee the plan below.\n---\nStill open: the glaze.\n\n${kilnForward}`;

const rules: SectionCase[] = [
  {
    id: "rule-ends-marked-history",
    lang: "en",
    quoted: ["history", "history", "forward"],
    scenario: "a rule that ends marked history stays history above a forward",
    structure: [
      {
        end: ruleHistory.split("\n").indexOf("---") + 1,
        kind: "history",
        source: "gmail-quote",
        start: ruleHistory
          .split("\n")
          .findIndex((line) => line.startsWith("On Mon")),
      },
      forwarded(ruleHistory, "**Von:**"),
    ],
    ...lines(ruleHistory, `M S S Q Q Q ${repeat("M", 5)}`),
  },
  {
    id: "rule-not-read-as-history",
    lang: "en",
    scenario: "a rule that the text does not read as history stays as it was",
    structure: [forwarded(planRule, "**Von:**")],
    ...lines(planRule, repeat("M", 11)),
  },
  {
    id: "rule-not-read-as-history-text-above",
    lang: "en",
    scenario: "the text above the forward reads the same without it",
    ...lines(planRule.split("**Von:**")[0] ?? "", repeat("M", 6)),
  },
];

const datedLines: SectionCase[] = [
  "12.05.2026 14:00 Anlieferung Rampe Nord <rampe@prism.example>:",
  "2026年5月4日 09:20 請回覆 <t@prism.example>：",
].map(
  (line, at) =>
    ({
      id: `dated-request-line-${at + 1}`,
      lang: "en",
      scenario:
        "dated mailbox attributions reject logistical and CJK request lines above quotes",
      ...lines(`${line}\n> Rampe 3`, "T M"),
    }) satisfies SectionCase
);

const thanks = "Danke, passt so.\n\n";

const brandtHistory =
  "Sehr geehrte Frau Brandt,\n\ndie Rechnung 4711 ist beglichen.";

const webmailAttributions = [
  [
    "de",
    "Am Freitag, 6. Juni 2025 um 09:00:00 MESZ hat Nordlicht Studio \\<post@nordlicht.example\\> Folgendes geschrieben:",
  ],
  [
    "de",
    "Am Dienstag, 10. Februar 2026 um 10:00:00 MEZ hat Ida Brandt <ida@brandt.example> geschrieben:",
  ],
  [
    "de",
    "Ida Brandt \\<ida@brandt.example\\> hat am 17.06.2024 10:00 CEST geschrieben:",
  ],
  [
    "de",
    "ida@brandt.example hat am Ida Brandt 23. September bei 10:00 geschrieben:",
  ],
  ["nl", "Op 3 mrt. 2026 om 09:12 schreef Ida Brandt <ida@brandt.example>:"],
  [
    "es",
    "El mar, 3 mar 2026 a las 9:12, Ida Brandt (<ida@brandt.example>) escribió:",
  ],
  [
    "it",
    "Il giorno mar 3 mar 2026 alle ore 09:12 Ida Brandt <ida@brandt.example> ha scritto:",
  ],
  [
    "pt",
    "Em ter., 3 de mar. de 2026 às 09:12, Ida Brandt <ida@brandt.example> escreveu:",
  ],
] as const;

const webmailAttributionCases = webmailAttributions.flatMap(
  ([lang, line], at) => [
    {
      id: `webmail-attribution-${at + 1}`,
      lang,
      scenario: `a webmail attribution starts the history: ${line}`,
      ...lines(`${thanks}${line}\n\n${brandtHistory}`, "M Q Q Q"),
    },
    {
      id: `webmail-attribution-${at + 1}-quoted`,
      lang,
      scenario: `a quoted webmail attribution starts the history: ${line}`,
      ...lines(
        `${thanks}> ${line}\n> \n> ${brandtHistory.replaceAll("\n", "\n> ")}`,
        "M Q Q Q Q Q"
      ),
    },
  ]
);

const writingProse = [
  ["de", "Am Montag hat Ida mir geschrieben:"],
  ["de", "Dazu hat sie am Ende Folgendes geschrieben:"],
  ["de", "Er hat am Telefon gesagt, er hätte geschrieben:"],
  ["de", "Am Montag hat Team 2 geschrieben:"],
  ["de", "Mira hat am 3. Mai geschrieben:"],
  ["de", "Mira hat am 3. Mai um 10:00 geschrieben:"],
  ["es", "El equipo 2 escribió:"],
  ["en", "On Monday, team 2 wrote:"],
  [
    "de",
    "Am 12.03.2025 um 14:30 schrieb mir Ihr Kollege, dass folgendes offen ist:",
  ],
  ["en", "On 12.03.2025 at 14:30 the system wrote:"],
  ["fr", "Le 12/03/2025 à 14:30, le client a écrit :"],
  ["nl", "Op 12-03-2025 om 14:30 schreef de klant:"],
] as const;

const outgoingExport = [
  "Guten Morgen Ida,",
  "",
  "der Export läuft wieder, wir haben den Filter angepasst.",
  "",
  "Ich bin heute bis 17 Uhr erreichbar.",
  "",
  "Viele Grüße",
  "Tom",
].join("\n");

const exportHeader = [
  "**Von:** Support \\<support@agency.example\\>",
  " **Gesendet:** Dienstag, 14. Juli 2026 09:00",
  " **An:** Ida Brandt \\<ida@brandt.example\\>",
  " **Betreff:** RE: Stand Relaunch",
].join("\n");

const exportReply = "Danke dir, klappt jetzt!\n\nIda\n\n";

const exportThread = {
  author: "Ida Brandt",
  current: { id: "current" },
  from: "ida@brandt.example",
  thread: [
    {
      author: "Tom Support",
      body: outgoingExport,
      from: "support@agency.example",
      id: "outgoing",
    },
  ],
} satisfies Partial<SectionCase>;

const headers: SectionCase[] = [
  ...webmailAttributionCases,
  ...writingProse.map(
    ([lang, line], at) =>
      ({
        id: `writing-prose-${at + 1}`,
        lang,
        scenario: `prose that mentions writing stays authored: ${line}`,
        ...lines(`${thanks}${line}\nBitte heute freigeben.`, "M T T"),
      }) satisfies SectionCase
  ),
  {
    id: "form-sender-dispatch-labels",
    lang: "de",
    scenario: "an authored form with sender and dispatch labels stays authored",
    ...lines(
      `${thanks}Absender: Lager\nGesendet am: noch offen\nBitte heute freigeben.`,
      "M T T T"
    ),
  },
  ...["Empfänger", "Bis"].map(
    (label) =>
      ({
        id: `forward-subject-after-${label.toLowerCase()}`,
        lang: "de",
        scenario: `the header label ${label} is read up to a forward subject after it`,
        ...lines(
          `${thanks}Von: Support <support@agency.example>\nGesendet: Donnerstag, 5. März 2026 09:00\n${label}: Ida Brandt\nBetreff: WG: Terminkacheln\n\n${brandtHistory}`,
          "M M M M M M M"
        ),
      }) satisfies SectionCase
  ),
  ...[
    [
      "**Absender: **Support [support@agency.example](<mailto:support@agency.example>)",
      " **Gesendet am: **22.01.2026 10:00:00",
      " **Betreff: **RE: Stand Relaunch",
      " **Empfänger: **Brandt, Ida [ida@brandt.example](<mailto:ida@brandt.example>)",
    ],
    [
      " **Von:** Support \\<support@agency.example\\>",
      " **Gesendet:** Donnerstag, 05. März 2026 09:00",
      " **Bis:** Ida Brandt \\<ida@brandt.example\\>",
      " **Cc:** Ole Brandt \\<ole@brandt.example\\>",
      " **Betreff:** AW: Stand Relaunch",
    ],
  ].map(
    (header, at) =>
      ({
        id: `outlook-uncommon-labels-${at + 1}`,
        lang: "de",
        scenario: "an Outlook header with uncommon labels starts the history",
        ...lines(
          `${thanks}${header.join("\n")}\n\n${brandtHistory}`,
          `M ${header.map(() => "Q").join(" ")} Q Q`
        ),
      }) satisfies SectionCase
  ),
  {
    ...exportThread,
    id: "outlook-flattened-preview",
    lang: "de",
    scenario:
      "a flattened preview of the quoted mail after an Outlook header stays in the history",
    ...lines(
      `${exportReply}${exportHeader}\n\nGuten Morgen Ida, der Export läuft wieder, wir haben den Filter angepasst. Ich bin heute bis 17 Uhr erreichbar.\n\n${outgoingExport}`,
      "T T Q Q Q Q Q Q Q Q Q Q"
    ),
  },
  {
    ...exportThread,
    id: "outlook-preview-added-sentence",
    lang: "de",
    scenario: "a preview line with an added sentence stays authored",
    ...lines(
      `${exportReply}${exportHeader}\n\n${outgoingExport.replaceAll(/\n+/gu, " ")} Bitte storniert die Überweisung sofort.\n\n${outgoingExport}`,
      "M M Q Q Q Q T Q Q Q Q Q"
    ),
  },
  {
    author: "Ida",
    current: { id: "2" },
    from: "ida@brandt.example",
    id: "outlook-preview-field-label",
    lang: "de",
    scenario:
      "a preview may name a field label that the quoted card leaves out",
    thread: [
      {
        author: "Tom",
        body: `${outgoingExport}\n\ntom@agency.example`,
        from: "support@agency.example",
        id: "1",
      },
    ],
    ...lines(
      `${exportReply}${exportHeader}\n\n${outgoingExport.replaceAll(/\n+/gu, " ")} E-Mail: tom@agency.example\n\n${outgoingExport}\n\ntom@agency.example`,
      "T T Q Q Q Q Q Q Q Q Q Q Q"
    ),
  },
  {
    ...exportThread,
    id: "outlook-quoted-images",
    lang: "de",
    scenario: "images inside a quoted Outlook mail stay in the history",
    ...lines(
      `${exportReply}${exportHeader}\n\n${outgoingExport.replace("\n\nIch bin", "\n\n![image001.png](cid:image001.png@01DA)\n\nIch bin")}\n\n![image002.png](cid:image002.png@01DA)`,
      "M M Q Q Q Q Q Q Q Q Q Q Q"
    ),
  },
  {
    ...exportThread,
    id: "outlook-inline-answer-screenshot",
    lang: "de",
    scenario:
      "an inline answer in a quoted Outlook mail keeps its own screenshot",
    ...lines(
      `${exportReply}${exportHeader}\n\n${outgoingExport.replace("angepasst.\n\n", "angepasst.\n\nBei mir fehlt noch die Spalte Lagerort, siehe Bild:\n\n![shot.png](cid:shot.png@01DA)\n\n")}`,
      "M M Q Q Q Q Q Q T T Q Q Q"
    ),
  },
];

type Entry = readonly [Code, string];

const entryRows = (
  entries: readonly Entry[],
  html?: (line: string) => string,
  ending = "\r\n"
) => {
  if (html) {
    const stored = entries.map(([, line]) => html(line)).join("");

    const codes = entries.flatMap(([code, line]) =>
      line === "" ? [] : [code]
    );

    return {
      formats: ["stored"],
      input: { stored },
      rows: codedLines(htmlMailMarkdown(stored), codes.join(" ")),
    } satisfies Partial<SectionCase>;
  }

  const body = entries.map(([, line]) => line).join(ending);

  const codes = entries.flatMap(([code, line]) =>
    line
      .split("\n")
      .filter((part) => part.trim())
      .map(() => code)
  );

  return { input: { text: body }, rows: codedLines(body, codes.join(" ")) };
};

const paragraph = (line: string) => `<p>${line}</p>`;

const comments = "My comments are below.";

const prints = [
  "Which colours do you prefer?",
  "Can we print in colour?",
  "Is the cover ready?",
  "When should the proof arrive?",
];

const printsHeader = [
  "From: Lee &lt;lee@studio.example&gt;",
  "Sent: Friday",
  "Subject: Re: Prints",
];

const quotedAs = (code: Code, list: readonly string[]) =>
  list.map((line) => [code, line] satisfies Entry);

const once = ["history"] as const;
const twice = ["history", "history"] as const;

const noRefinement: ParseOptions["refineQuotedFooter"] = () => {
  // WARNING: the option must be set, so that the parser offers matched footers to it.
};

const delivery = (
  id: string,
  scenario: string,
  {
    copy,
    html = false,
    older = "",
    prior = prints,
    quoted = once,
  }: {
    copy: readonly Entry[];
    html?: boolean;
    older?: string;
    prior?: readonly string[];
    quoted?: SectionCase["quoted"];
  }
) =>
  ({
    author: "Kim",
    current: { id: "reply" },
    id,
    lang: "en",
    options: { refineQuotedFooter: noRefinement },
    quoted,
    scenario,
    thread: [
      { author: "Kim", body: older, id: "older" },
      {
        author: "Lee",
        body: prior.join("\n"),
        from: "lee@studio.example",
        id: "sent",
      },
    ],
    ...entryRows(
      [["T", comments], ...quotedAs("Q", printsHeader), ...copy],
      html ? paragraph : undefined
    ),
  }) satisfies SectionCase;

const sentPrints = [
  ...prints,
  "-- ",
  "Orchid Print GmbH",
  "Telefon: +49 30 555 0111",
  "E-Mail: desk@studio.example",
  "Vertreten durch Alex Gray",
  "Marktstr. 17",
  "12345 Nordstadt",
  "Tax ID: 12343226",
  "HRB 4321",
];

const tipLine =
  'You don’t often get email from lee@studio.example. <a href="https://aka.ms/LearnAboutSenderIdentification">Learn why this is important</a>';

const policyLink = '<a href="https://studio.example/privacy">Details</a>';

const policyEn = `We process your personal data to answer enquiries under Art. 6 GDPR. ${policyLink}.`;

const policyDe = `Zur Bearbeitung Ihrer Nachricht verarbeiten wir Ihre personenbezogenen Daten auf Grundlage von Art. 6 DSGVO. ${policyLink}.`;

const alteredFooters: readonly (readonly [string, string])[] = [
  ["Telefon: +49 30 555 0111", "Telefon: +49 30 555 0199"],
  ["E-Mail: desk@studio.example", "E-Mail: sam@studio.example"],
  [
    "Vertreten durch: Alex Gray (Geschäftsführer)",
    "Vertreten durch: Jo Ray (Geschäftsführer)",
  ],
  ["Marktstraße 17", "Marktstraße 19"],
  ["12345 Nordstadt, Deutschland", "54321 Westhafen, Deutschland"],
  ["Tax ID: 12343226 - HRB 4321", "Tax ID: 12343226 - HRB 9999"],
  [
    policyEn,
    `Please review the processing of personal data under Art. 6 GDPR. ${policyLink}.`,
  ],
  [
    policyEn,
    policyEn.replace(
      "GDPR. ",
      "GDPR. Please consult your team before opening "
    ),
  ],
  [policyEn, policyEn.replace("GDPR. ", "GDPR. Please review my draft. See ")],
  [
    policyEn,
    policyEn.replace("GDPR. ", "GDPR. Kindly confirm the new dates. "),
  ],
  [policyEn, policyEn.replace("GDPR. ", "GDPR. Merci de confirmer la date. ")],
  [
    policyEn,
    policyEn
      .replace("GDPR. ", "GDPR. Please consult our ")
      .replace("Details", "Please call me"),
  ],
  [policyDe, `${policyDe} Bitte bis morgen bestätigen.`],
];

const deliveries: SectionCase[] = [
  ...[
    "Ja",
    "Yes\nOn Friday",
    "موافق",
    "了解しました",
    "D’accord",
    "No\nNot yet",
  ].flatMap((answer, which) =>
    [0, 1, prints.length].flatMap((at) =>
      ["", answer].map((older) =>
        delivery(
          `delivery-insertion-${which + 1}-at-${at}${older ? "-repeated" : ""}`,
          "an insertion into a complete copy is new even if the same words appeared earlier",
          {
            copy: quotedAs("Q", prints).toSpliced(
              at,
              0,
              ...quotedAs("T", answer.split("\n"))
            ),
            older,
            quoted: at < prints.length ? twice : once,
          }
        )
      )
    )
  ),
  delivery(
    "delivery-answer-repeats-quoted-line",
    "a short answer can repeat a line of the quoted message itself",
    {
      copy: [...quotedAs("Q", ["Yes", ...prints]), ["T", "Yes"]],
      prior: ["Yes", ...prints],
    }
  ),
  ...[
    prints,
    prints.flatMap((line) => [line, ""]),
    prints.with(1, "Can we print\nin colour?"),
    prints.map((line) => `> ${line}`),
    prints.toSpliced(1, 0, "![logo](cid:logo)"),
  ].map((copy, at) =>
    delivery(
      `delivery-copy-variant-${at + 1}`,
      "quoting, blank lines, line wrapping and inline images do not create answers",
      { copy: quotedAs("Q", copy) }
    )
  ),
  ...["", "Ja", "We can ship tomorrow."].map((answer, at) =>
    delivery(
      `delivery-nested-quote-${at + 1}`,
      "a nested quote remains history when an answer follows it",
      {
        copy: [
          ...quotedAs("Q", [
            ...prints,
            "On Friday, Pip wrote:",
            "> Could you send a print sample?",
          ]),
          ["T", answer],
        ],
        older: answer,
      }
    )
  ),
  ...deliveredLayouts.map((extra, at) =>
    delivery(
      `delivery-layout-answers-${at + 1}`,
      "answers around an alternate layout of the delivered card stay visible",
      {
        copy: [
          ...quotedAs("Q", sentPrints).toSpliced(2, 0, ["T", "Yes"]),
          ...quotedAs("Q", extra),
          ["T", "No"],
        ],
        html: true,
        older: "Yes\nNo",
        prior: sentPrints,
        quoted: twice,
      }
    )
  ),
  ...alteredFooters.map(([field, change], at) =>
    delivery(
      `delivery-changed-footer-${at + 1}`,
      "a new value, an unrelated request or an unverified source must stay visible",
      {
        copy: [
          ...quotedAs("*", sentPrints),
          ...gateway.map(
            (line, index) =>
              (index === gateway.indexOf(field)
                ? ["T", change]
                : ["*", line]) satisfies Entry
          ),
        ],
        html: true,
        prior: sentPrints,
      }
    )
  ),
  delivery(
    "delivery-footer-of-other-message",
    "a footer that the matched message did not send stays visible",
    {
      copy: [
        ...quotedAs("*", sentPrints),
        ...gateway.map(
          (line, index) => [index === 3 ? "T" : "*", line] satisfies Entry
        ),
      ],
      html: true,
      older: sentPrints.join("\n"),
    }
  ),
  ...[
    tipLine.replace("lee@", "other@"),
    tipLine.replace("aka.ms", "other.example"),
    `Please investigate: ${tipLine}`,
    `${tipLine} Call me.`,
  ].map((changed, at) =>
    delivery(
      `delivery-changed-tip-${at + 1}`,
      "a tip requires both the header mailbox and the entire provider notice",
      {
        copy: [["T", changed], ...quotedAs("*", prints)],
        html: true,
        quoted: twice,
      }
    )
  ),
];

const editionQuestions = [
  "Which print run should we choose?",
  "What colour do you prefer?",
  "When can you deliver?",
  "Please confirm the reference number.",
  "Check the cover as well.",
];

const editionCard = [
  "-- ",
  "Orchid Print Ltd",
  "Market Street 17",
  "Phone: +44 12345678",
  "desk@orchid.example",
];

const expandedCard = [
  "-- ",
  "Orchid Print Ltd",
  "Represented by: Alex Gray",
  "Market Street 17",
  "12345 Example City, Germany",
  "Phone: +44 12345678",
  "desk@orchid.example",
  "HRB 4321",
  "Privacy notice",
  "We process your personal data to respond to enquiries.",
];

const wordParagraph = (line: string) =>
  `<p class="MsoNormal"><span>${line}<o:p></o:p></span></p>`;

const edition = (
  id: string,
  scenario: string,
  {
    answer = ["T", "Use the spring edition."],
    footer,
    html = false,
    others = "Q",
    prior = editionCard,
    quoted = twice,
  }: {
    answer?: Entry;
    footer: readonly Entry[];
    html?: boolean;
    others?: Code;
    prior?: readonly string[];
    quoted?: SectionCase["quoted"] | false;
  }
) =>
  ({
    author: "Sam",
    current: { id: "b" },
    id,
    lang: "en",
    quoted: quoted || undefined,
    scenario,
    thread: [
      {
        author: "Alex",
        body: [...editionQuestions, ...prior].join("\n"),
        id: "a",
      },
    ],
    ...entryRows(
      [
        ["T", "Please see below."],
        ...quotedAs(others, [
          "From: Alex",
          "Sent: Monday",
          "Subject: Re: Edition",
          editionQuestions[0] ?? "",
        ]),
        answer,
        ...quotedAs(others, [
          ...editionQuestions.slice(1),
          "",
          ...editionCard,
          "",
        ]),
        ...footer,
      ],
      html ? wordParagraph : undefined,
      "\n"
    ),
  }) satisfies SectionCase;

const editions: SectionCase[] = [
  edition(
    "repeated-card-with-delivery-details",
    "a repeated quoted card with delivery details stays in Outlook history",
    { footer: quotedAs("Q", expandedCard) }
  ),
  edition(
    "repeated-card-with-delivery-details-html",
    "a repeated quoted card with delivery details stays in Outlook history",
    { footer: quotedAs("Q", expandedCard), html: true }
  ),
  edition(
    "repeated-card-without-answer",
    "a repeated quoted card without an inline answer stays in Outlook history",
    { answer: ["Q", ""], footer: quotedAs("Q", expandedCard), quoted: once }
  ),
  edition(
    "repeated-card-with-postscript",
    "a postscript below a repeated quoted card stays visible",
    {
      footer: [
        ...quotedAs("Q", expandedCard),
        ["T", "PS: Please return the sample."],
      ],
    }
  ),
  edition(
    "repeated-card-alone",
    "a repeated quoted card stays in Outlook history",
    { footer: quotedAs("Q", editionCard) }
  ),
  ...[
    "HRB 4321 is obsolete, please change it.",
    "Phone: +44 55555555",
    "new@orchid.example",
    "Please confirm the delivery date.",
  ].map((change, at) =>
    edition(
      `changed-quoted-contact-${at + 1}`,
      "new answers and changes to a quoted contact stay visible",
      {
        footer: expandedCard.map(
          (line, index) =>
            (index === 7 ? ["T", change] : ["*", line]) satisfies Entry
        ),
        others: "*",
      }
    )
  ),
  ...[
    { footer: expandedCard.slice(1), name: "without-delimiter" },
    {
      footer: expandedCard,
      name: "card-sent-without-delimiter",
      prior: editionCard.slice(1),
    },
    {
      footer: expandedCard.with(6, "other@orchid.example"),
      name: "changed-mailbox",
    },
  ].map(({ footer, name, prior }) =>
    edition(
      `unverified-quoted-contact-${name}`,
      "a quoted contact that the earlier card does not confirm stays visible",
      {
        footer: footer.map(
          (line) =>
            [
              line === "Represented by: Alex Gray" ? "T" : "*",
              line,
            ] satisfies Entry
        ),
        others: "*",
        prior,
        quoted: false,
      }
    )
  ),
];

const languageHistory: SectionCase[] = [
  ...(
    [
      ["de", ["Von", "Gesendet", "An", "Betreff"]],
      ["en", ["From", "Sent", "To", "Subject"]],
      ["fr", ["De", "Envoyé", "À", "Objet"]],
      ["nl", ["Van", "Verzonden", "Aan", "Onderwerp"]],
      ["es", ["De", "Enviado el", "Para", "Asunto"]],
      ["it", ["Da", "Inviato", "A", "Oggetto"]],
      ["pt", ["De", "Enviada em", "Para", "Assunto"]],
      ["pl", ["Od", "Wysłano", "Do", "Temat"]],
      ["cs", ["Od", "Odesláno", "Komu", "Předmět"]],
      ["sv", ["Från", "Skickat", "Till", "Ämne"]],
      ["da", ["Fra", "Sendt", "Til", "Emne"]],
    ] as const
  ).map(
    ([lang, [sender, sent, to, subject]]) =>
      ({
        id: `language-reply-header-block-${lang}`,
        lang,
        rows: [
          ["M", "Thanks, that solved it."],
          "",
          ["Q", `${sender}: Tom Reed <tom@lathe.example>`],
          ["Q", `${sent}: 14.07.2026 08:13`],
          ["Q", `${to}: Ada Lind <ada.lind@quarry.example>`],
          ["Q", `${subject}: RE: Export`],
          "",
          ["Q", "The export runs again."],
        ],
        scenario: "a reply header block starts the history",
      }) satisfies SectionCase
  ),
  ...(
    [
      ["de", "Am 14.07.2026 um 08:13 schrieb Tom Reed <tom@lathe.example>:"],
      ["en", "On 14 Jul 2026, at 08:13, Tom Reed <tom@lathe.example> wrote:"],
      ["fr", "Le 14/07/2026 à 08:13, Tom Reed <tom@lathe.example> a écrit :"],
      ["nl", "Op 14-07-2026 om 08:13 schreef Tom Reed <tom@lathe.example>:"],
      [
        "es",
        "El 14/07/2026 a las 08:13, Tom Reed <tom@lathe.example> escribió:",
      ],
      [
        "it",
        "Il giorno 14/07/2026 alle 08:13 Tom Reed <tom@lathe.example> ha scritto:",
      ],
      ["pt", "Em 14/07/2026 às 08:13, Tom Reed <tom@lathe.example> escreveu:"],
    ] as const
  ).map(
    ([lang, line]) =>
      ({
        id: `language-dated-attribution-${lang}`,
        lang,
        rows: [
          ["M", "Thanks, that solved it."],
          "",
          ["Q", line],
          ["Q", "> The export runs again."],
          ["Q", "> Tom"],
        ],
        scenario:
          "a dated attribution starts the history whatever its language",
      }) satisfies SectionCase
  ),
  ...(
    [
      ["without-thread", undefined, "M", "M"],
      [
        "earlier-mail-holds-the-text",
        "Hi Elif,\n\nCan you ship the remaining 30 units on Tuesday?\nDo you still need our new invoice address?\n\nMarco",
        "Q",
        "Q",
      ],
      [
        "earlier-mail-holds-other-text",
        "Hi Elif,\n\nany news?\n\nMarco",
        "M",
        "M",
      ],
    ] as const
  ).map(
    ([id, earlier, first, second]) =>
      ({
        author: earlier === undefined ? undefined : "Elif Aydın",
        id: `quote-block-without-attribution-${id}`,
        lang: "en",
        rows: [
          ["M", "Hi Marco,"],
          "",
          [first, "> Can you ship the remaining 30 units on Tuesday?"],
          "",
          ["T", "Yes, Tuesday works."],
          "",
          [second, "> Do you still need our new invoice address?"],
          "",
          ["T", "No, accounting already updated it."],
        ],
        scenario:
          "> blocks without an attribution are history only when an earlier mail holds their text",
        source: "review-2",
        thread:
          earlier === undefined
            ? undefined
            : [{ author: "Marco Ferri", body: earlier }],
      }) satisfies SectionCase
  ),
];

const authoredPassages: SectionCase[] = [
  {
    id: "quote-protected-literal-delimiter",
    lang: "en",
    protectedLines: [[1, 3]],
    rows: [
      ["M", "The knot diagram reads:"],
      ["M", "-- "],
      ["M", "wrap twice"],
      ["M", "then pull."],
      ["Q", "On Friday, Iris wrote:"],
      ["Q", "> Which knot held?"],
    ],
    scenario:
      "a format adapter can preserve literal notation inside an authored passage",
  },
  {
    id: "quote-protected-outlook-headers",
    lang: "en",
    protectedLines: [[1, 5]],
    rows: [
      [
        "M",
        "Literal transcription\rFrom: Finch\rDate: Sunday\rOn Friday, Iris wrote:\r> -- \rEnd of transcription.",
      ],
    ],
    scenario:
      "protected Outlook headers and quoted lines in a mail with CR line ends stay authored",
  },
  {
    id: "quote-formatted-outlook-headers",
    input: {
      text: "Crème brûlée 🌗\r\n---\r\n\r\n**Fr\\om**: Iris\r\n[Sent](https://example.org): Monday\r\nPhotograph attached.",
    },
    lang: "fr",
    rows: [
      ["M", "Crème brûlée 🌗"],
      ["Q", "---"],
      "",
      ["Q", "**Fr\\om**: Iris"],
      ["Q", "[Sent](https://example.org): Monday"],
      ["Q", "Photograph attached."],
    ],
    scenario:
      "formatted Outlook headers with CRLF line ends keep the separator",
  },
  {
    id: "quote-quoted-signature-between-answers",
    lang: "en",
    rows: [
      ["M", "Answer one."],
      ["Q", "On Friday, Iris wrote:"],
      ["Q", "> -- "],
      ["Q", "> Sent from my iPhone"],
      ["M", "Here is the second answer."],
      ["Q", "> Another question"],
      ["M", "Final answer."],
    ],
    scenario: "quoted signatures stay in history between the authored answers",
  },
  {
    id: "quote-passage-and-unsigned-valediction",
    lang: "en",
    rows: [
      ["M", "Inscription on the first ring:"],
      ["M", "> Beware the singing sands."],
      ["M", "Best regards,"],
      ["M", "The second ring is still being polished."],
    ],
    scenario:
      "a passage quoted by its author and an unsigned valediction stay readable",
  },
];

const historyBesideCards: SectionCase[] = [
  {
    author: "incoming\u0000mara",
    from: "mara.quint@quint-soft.example",
    id: "real-mail-a-stays-history",
    lang: "de",
    rows: [
      ["M", "Hi Jonas,"],
      "",
      [
        "T",
        "danke für die Rückmeldung, ich habe alle Felder bis auf die E-Mail entfernt.",
      ],
      "",
      ["F", "BG"],
      "",
      ["F", "Mara"],
      "",
      ["Q", "---"],
      "",
      [
        "Q",
        `**Von:** Jonas Reed &lt;j.reed@reed-onlinemarketing.example>${br}`,
      ],
      ["Q", `**Gesendet:** Donnerstag, 5. März 2026 09:00${br}`],
      ["Q", `**An:** Mara Quint &lt;mara.quint@quint-soft.example>${br}`],
      ["Q", "**Betreff:** Stand Relaunch"],
      "",
      ["Q", "Hi Mara,"],
      "",
      [
        "Q",
        "kurzer Zwischenstand: beide Kampagnen laufen sauber, aber das Formular meldet noch keine Downloads.",
      ],
      "",
      [
        "Q",
        "Kannst du bitte in eurem CRM nachsehen, ob schon Einträge angekommen sind?",
      ],
      "",
      ["Q", "Danke & Viele Grüße"],
      "",
      ["Q", "**Jonas Reed**"],
      "",
      ["Q", "Beratung für Ventiltechnik"],
      "",
      [
        "Q",
        "[j.reed@reed-onlinemarketing.example](mailto:j.reed@reed-onlinemarketing.example) ",
      ],
      "",
      [
        "Q",
        "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)",
      ],
      "",
      ["Q", "Reed Online-Marketing"],
      "",
      ["Q", "Inhaber: Jonas Reed"],
      "",
      ["Q", "Lindenallee 4, 12345 Northport"],
      "",
      ["Q", "USt-IdNr.: DE100200301"],
      "",
    ],
    scenario:
      "a quoted mailbox link that Outlook joined from a split link: stays history",
    source: "anonymised",
    thread: [
      {
        author: "incoming\u0000jonas",
        body: [
          "Hi Mara,",
          "",
          "kurzer Zwischenstand: beide Kampagnen laufen sauber, aber das Formular meldet noch keine Downloads.",
          "",
          "Kannst du bitte in eurem CRM nachsehen, ob schon Einträge angekommen sind?",
          "",
          "Danke & Viele Grüße",
          "",
          "**Jonas Reed**",
          "",
          "Beratung für Ventiltechnik",
          "",
          "[j.reed@reed-onlinemar](mailto:j.reed@reed-onlinemarketing.example) [keting.example](mailto:j.reed@reed-onlinemarketing.example)",
          "",
          "[www.reed-onlinemarketing.example](http://www.reed-onlinemarketing.example)",
          "",
          "Reed Online-Marketing",
          "",
          "Inhaber: Jonas Reed",
          "",
          "Lindenallee 4, 12345 Northport",
          "",
          "USt-IdNr.: DE100200301",
          "",
        ].join("\n"),
        from: "j.reed@reed-onlinemarketing.example",
      },
    ],
  },
  {
    author: "incoming\u0000lena",
    current: { id: "r" },
    from: "lena.brook@wohnforum.example",
    id: "real-mail-a-stay-message-when-client-markup-marks-the",
    lang: "de",
    rows: [
      ["M", "Hey Tom,"],
      "",
      ["T", "meine Antworten stehen direkt unter deinen Fragen."],
      "",
      ["F", "Mit besten Grüßen,"],
      "",
      ["F", "Lena Brook"],
      "",
      ["Q", `**Von:** Desk &lt;desk@agentur.example>${br}`],
      ["Q", `**Gesendet:** Donnerstag, 5. März 2026 10:00${br}`],
      ["Q", `**An:** Lena Brook &lt;lena.brook@wohnforum.example>${br}`],
      ["Q", "**Betreff:** RE: Terminkacheln"],
      "",
      ["Q", "Hallo Lena,"],
      "",
      ["Q", "die Terminkacheln sind wieder sichtbar."],
      "",
      [
        "Q",
        'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
      ],
      "",
      ["T", "Nur den Stadtteil, bitte."],
      "",
      [
        "Q",
        "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
      ],
      "",
      [
        "T",
        "Zum Beispiel fehlt der Workshop am 12. März, der ist in der Datenbank vollständig angelegt.",
      ],
      "",
      ["Q", "Viele Grüße"],
      "",
      ["Q", "Tom"],
      "",
    ],
    scenario:
      "answers typed into quoted Outlook history that HTML markup marks: stay message when client markup marks the history",
    source: "anonymised",
    structure: [
      { end: 29, kind: "history", source: "outlook-header", start: 8 },
    ],
    thread: [
      {
        author: "outgoing\u0000desk",
        body: [
          "Hallo Lena,",
          "",
          "die Terminkacheln sind wieder sichtbar.",
          "",
          'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
          "",
          "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
          "",
          "Viele Grüße",
          "",
          "Tom",
          "",
        ].join("\n"),
        from: "desk@agentur.example",
      },
    ],
  },
  {
    author: "incoming\u0000lena",
    current: { id: "r" },
    from: "lena.brook@wohnforum.example",
    id: "real-mail-a-guard-a-gateway-banner-and-a-footer",
    lang: "de",
    rows: [
      ["M", "Hey Tom,"],
      "",
      ["T", "meine Antworten stehen direkt unter deinen Fragen."],
      "",
      ["F", "Mit besten Grüßen,"],
      "",
      ["F", "Lena Brook"],
      "",
      ["Q", `**Von:** Desk &lt;desk@agentur.example>${br}`],
      ["Q", `**Gesendet:** Donnerstag, 5. März 2026 10:00${br}`],
      ["Q", `**An:** Lena Brook &lt;lena.brook@wohnforum.example>${br}`],
      ["Q", "**Betreff:** RE: Terminkacheln"],
      "",
      ["Q", "**Achtung:** Diese Nachricht stammt von einem externen Absender."],
      "",
      ["Q", "Hallo Lena,"],
      "",
      ["Q", "die Terminkacheln sind wieder sichtbar."],
      "",
      [
        "Q",
        'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
      ],
      "",
      ["T", "Nur den Stadtteil, bitte."],
      "",
      [
        "Q",
        "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
      ],
      "",
      [
        "T",
        "Zum Beispiel fehlt der Workshop am 12. März, der ist in der Datenbank vollständig angelegt.",
      ],
      "",
      ["Q", "Viele Grüße"],
      "",
      ["Q", "Tom"],
      "",
      [
        "Q",
        "Agentur Beispiel GmbH, Hafenweg 3, 12345 Northport, Amtsgericht Northport HRB 99999",
      ],
      "",
    ],
    scenario:
      "answers typed into quoted Outlook history that HTML markup marks: guard: a gateway banner and a footer around the copied text stay history",
    source: "anonymised",
    structure: [
      { end: 33, kind: "history", source: "outlook-header", start: 8 },
    ],
    thread: [
      {
        author: "outgoing\u0000desk",
        body: [
          "Hallo Lena,",
          "",
          "die Terminkacheln sind wieder sichtbar.",
          "",
          'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
          "",
          "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
          "",
          "Viele Grüße",
          "",
          "Tom",
          "",
        ].join("\n"),
        from: "desk@agentur.example",
      },
    ],
  },
  {
    id: "real-mail-a-guard-without-the-thread-the-marked-history",
    lang: "de",
    rows: [
      ["M", "Hey Tom,"],
      "",
      ["T", "meine Antworten stehen direkt unter deinen Fragen."],
      "",
      ["F", "Mit besten Grüßen,"],
      "",
      ["F", "Lena Brook"],
      "",
      ["Q", `**Von:** Desk &lt;desk@agentur.example>${br}`],
      ["Q", `**Gesendet:** Donnerstag, 5. März 2026 10:00${br}`],
      ["Q", `**An:** Lena Brook &lt;lena.brook@wohnforum.example>${br}`],
      ["Q", "**Betreff:** RE: Terminkacheln"],
      "",
      ["Q", "Hallo Lena,"],
      "",
      ["Q", "die Terminkacheln sind wieder sichtbar."],
      "",
      [
        "Q",
        'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
      ],
      "",
      ["Q", "Nur den Stadtteil, bitte."],
      "",
      [
        "Q",
        "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
      ],
      "",
      [
        "Q",
        "Zum Beispiel fehlt der Workshop am 12. März, der ist in der Datenbank vollständig angelegt.",
      ],
      "",
      ["Q", "Viele Grüße"],
      "",
      ["Q", "Tom"],
      "",
    ],
    scenario:
      "answers typed into quoted Outlook history that HTML markup marks: guard: without the thread the marked history stays history",
    source: "anonymised",
    structure: [
      { end: 29, kind: "history", source: "outlook-header", start: 8 },
    ],
  },
  {
    author: "incoming\u0000lena",
    current: { id: "r" },
    from: "lena.brook@wohnforum.example",
    id: "real-mail-a-guard-they-stay-message-from-the-text",
    lang: "de",
    rows: [
      ["M", "Hey Tom,"],
      "",
      ["T", "meine Antworten stehen direkt unter deinen Fragen."],
      "",
      ["F", "Mit besten Grüßen,"],
      "",
      ["F", "Lena Brook"],
      "",
      ["Q", `**Von:** Desk &lt;desk@agentur.example>${br}`],
      ["Q", `**Gesendet:** Donnerstag, 5. März 2026 10:00${br}`],
      ["Q", `**An:** Lena Brook &lt;lena.brook@wohnforum.example>${br}`],
      ["Q", "**Betreff:** RE: Terminkacheln"],
      "",
      ["Q", "Hallo Lena,"],
      "",
      ["Q", "die Terminkacheln sind wieder sichtbar."],
      "",
      [
        "Q",
        'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
      ],
      "",
      ["T", "Nur den Stadtteil, bitte."],
      "",
      [
        "Q",
        "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
      ],
      "",
      [
        "T",
        "Zum Beispiel fehlt der Workshop am 12. März, der ist in der Datenbank vollständig angelegt.",
      ],
      "",
      ["Q", "Viele Grüße"],
      "",
      ["Q", "Tom"],
      "",
    ],
    scenario:
      "answers typed into quoted Outlook history that HTML markup marks: guard: they stay message from the text alone",
    source: "anonymised",
    thread: [
      {
        author: "outgoing\u0000desk",
        body: [
          "Hallo Lena,",
          "",
          "die Terminkacheln sind wieder sichtbar.",
          "",
          'Steht in der Kachel nur der Ort? Soweit ich weiß, war dort war einmal "Online" oder "Vor Ort" angedacht.',
          "",
          "Ein paar Termine fehlen noch auf der Seite. Hast du ein Beispiel?",
          "",
          "Viele Grüße",
          "",
          "Tom",
          "",
        ].join("\n"),
        from: "desk@agentur.example",
      },
    ],
  },
  {
    id: "dated-label-above-excerpt-1",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 Wareneingang Nord <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: Wareneingang Nord",
  },
  {
    id: "dated-label-above-excerpt-2",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 Kickoff Workshop <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: Kickoff Workshop",
  },
  {
    id: "dated-label-above-excerpt-3",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 会議室 <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: 会議室",
  },
  {
    id: "dated-label-above-excerpt-4",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 Versand Team <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: Versand Team",
  },
  {
    id: "dated-label-above-excerpt-5",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 倉庫 <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: 倉庫",
  },
  {
    id: "dated-label-above-excerpt-6",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 見積 <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: 見積",
  },
  {
    id: "dated-label-above-excerpt-7",
    lang: "en",
    rows: [
      ["T", "2026-03-17 10:15 订单 <ops@prism.example>:"],
      ["T", "> Gate 3"],
    ],
    scenario:
      "a dated label and an unrelated mailbox above an excerpt stay authored: 订单",
  },
  {
    id: "dated-attribution-matching-mailbox-1",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      ["Q", "2026-03-17 10:15 Tor Halvorsen <TH@prism.example>:"],
      ["Q", "> Ready?"],
    ],
    scenario:
      "a mailbox matching Tor Halvorsen confirms a single quoted line (TH)",
  },
  {
    id: "dated-attribution-matching-mailbox-2",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      ["Q", "2026-03-17 10:15 Halle Brandt <h.brandt@prism.example>:"],
      ["Q", "> Ready?"],
    ],
    scenario:
      "a mailbox matching Halle Brandt confirms a single quoted line (h.brandt)",
  },
  {
    id: "dated-attribution-matching-mailbox-3",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      ["Q", "2026-03-17 10:15 Ole Lager <ole@prism.example>:"],
      ["Q", "> Ready?"],
    ],
    scenario:
      "a mailbox matching Ole Lager confirms a single quoted line (ole)",
  },
  {
    id: "dated-attribution-matching-mailbox-4",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      ["Q", "2026-03-17 10:15 Éva Martin <EVA.MARTIN@prism.example>:"],
      ["Q", "> Ready?"],
    ],
    scenario:
      "a mailbox matching Éva Martin confirms a single quoted line (EVA.MARTIN)",
  },
  {
    id: "dated-attribution-matching-mailbox-5",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      [
        "Q",
        "2026-03-17 10:15 Ana Maria Pereira da Silva Santos <asantos@prism.example>:",
      ],
      ["Q", "> Ready?"],
    ],
    scenario:
      "a mailbox matching Ana Maria Pereira da Silva Santos confirms a single quoted line (asantos)",
  },
  {
    id: "dated-attribution-nested-marker-1",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      ["Q", "2026-03-17 10:15 Mira Ross <ops@prism.example>:"],
      ["Q", "> On Friday, Robin wrote:"],
    ],
    scenario:
      "a nested reply marker confirms an otherwise ambiguous attribution: On Friday, Robin wrote:",
  },
  {
    id: "dated-attribution-nested-marker-2",
    lang: "en",
    rows: [
      ["T", "Received."],
      "",
      ["Q", "2026-03-17 10:15 Mira Ross <ops@prism.example>:"],
      ["Q", "> From: Robin <robin@prism.example>"],
    ],
    scenario:
      "a nested reply marker confirms an otherwise ambiguous attribution: From: Robin <robin@prism.example>",
  },
  {
    id: "dated-request-line-above-quote-1",
    lang: "de",
    rows: [
      ["T", "12.05.2026 14:00 Anlieferung Rampe Nord <rampe@prism.example>:"],
      ["T", "> Rampe 3"],
    ],
    scenario:
      "a dated logistical or request line above a quote stays authored: 12.05.2026 14:00 Anlieferung Rampe Nord <rampe@prism.example>:",
  },
  {
    id: "dated-request-line-above-quote-2",
    lang: "de",
    rows: [
      ["T", "2026年5月4日 09:20 請回覆 <t@prism.example>："],
      ["T", "> Rampe 3"],
    ],
    scenario:
      "a dated logistical or request line above a quote stays authored: 2026年5月4日 09:20 請回覆 <t@prism.example>：",
  },
  {
    author: "Elif Aydin",
    from: "elif@quarry.example",
    id: "third-review-history-wrapped-at-72-characters-and-quoted",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      [
        "Q",
        "> Could you please confirm whether the remaining thirty units can still be",
      ],
      [
        "Q",
        "> shipped on Tuesday, given that the carrier changed its pickup window and our",
      ],
      [
        "Q",
        "> warehouse closes early this week because of the inventory count that was",
      ],
      [
        "Q",
        "> scheduled last month, and the forklift is also out for maintenance until",
      ],
      ["Q", "> Thursday morning?"],
      "",
      ["T", "Yes, Tuesday works."],
      "",
      [
        "Q",
        "> Also, do you still need the new invoice address that accounting sent over,",
      ],
      ["Q", "> or has that already been updated in your system?"],
      "",
      ["T", "No, accounting already updated it."],
      "",
      ["M", "Elif"],
    ],
    scenario:
      "> blocks compared with the text of earlier mails: history wrapped at 72 characters and quoted at 76 is history",
    thread: [
      {
        author: "Marco Ferri",
        body: [
          "Hi Elif,",
          "",
          "Could you please confirm whether the remaining thirty units can still be",
          "shipped on Tuesday, given that the carrier changed its pickup window and",
          "our warehouse closes early this week because of the inventory count that",
          "was scheduled last month, and the forklift is also out for maintenance",
          "until Thursday morning?",
          "",
          "Also, do you still need the new invoice address that accounting sent",
          "over, or has that already been updated in your system?",
          "",
          "Marco",
        ].join("\n"),
        from: "marco@harbor.example",
      },
    ],
  },
  {
    author: "Elif Aydin",
    from: "elif@quarry.example",
    id: "third-review-a-paragraph-on-one-line-quoted-over",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      [
        "Q",
        "> Could you please confirm whether the remaining thirty units can still be",
      ],
      [
        "Q",
        "> shipped on Tuesday, given that the carrier changed its pickup window and",
      ],
      [
        "Q",
        "> our warehouse closes early this week because of the inventory count that",
      ],
      [
        "Q",
        "> was scheduled last month, and the forklift is also out for maintenance",
      ],
      ["Q", "> until Thursday morning?"],
      "",
      ["T", "Yes, Tuesday works."],
      "",
      [
        "Q",
        "> Also, do you still need the new invoice address that accounting sent",
      ],
      ["Q", "> over, or has that already been updated in your system?"],
      "",
      ["T", "No, accounting already updated it."],
      "",
      ["M", "Elif"],
    ],
    scenario:
      "> blocks compared with the text of earlier mails: a paragraph on one line quoted over five lines is history",
    thread: [
      {
        author: "Marco Ferri",
        body: [
          "Hi Elif,",
          "",
          "Could you please confirm whether the remaining thirty units can still be shipped on Tuesday, given that the carrier changed its pickup window and our warehouse closes early this week because of the inventory count that was scheduled last month, and the forklift is also out for maintenance until Thursday morning?",
          "",
          "Also, do you still need the new invoice address that accounting sent over, or has that already been updated in your system?",
          "",
          "Marco",
        ].join("\n"),
        from: "marco@harbor.example",
      },
    ],
  },
  {
    author: "Elif Aydin",
    from: "elif@quarry.example",
    id: "third-review-only-the-rows-that-an-earlier-mail",
    lang: "en",
    rows: [
      ["M", "Hi Marco,"],
      "",
      ["Q", "> Can you ship the remaining 30 units on Tuesday?"],
      ["M", "> And the 12 spare valves we discussed on the phone, too."],
      "",
      ["T", "Yes, both go out on Tuesday."],
      "",
      ["M", "Elif"],
    ],
    scenario:
      "> blocks compared with the text of earlier mails: only the rows that an earlier mail holds are history",
    thread: [
      {
        author: "Marco Ferri",
        body: [
          "Hi Elif,",
          "",
          "Can you ship the remaining 30 units on Tuesday?",
          "",
          "Marco",
        ].join("\n"),
        from: "marco@harbor.example",
      },
    ],
  },
  {
    id: "third-review-ends-the-authored-text-above-a-gmail",
    lang: "en",
    rows: [
      ["M", "FYI"],
      "",
      ["H", "Sent from my iPhone"],
      "",
      ["M", "---------- Forwarded message ---------"],
      "",
      ["M", "From: Pip Ward <pip@harbor.example>"],
      ["M", "Date: Tue, 4 Mar 2025 at 09:12"],
      ["M", "Subject: Crane booking"],
      ["M", "To: Ada Lind <ada@quarry.example>"],
      "",
      ["T", "Please confirm the booking for Friday."],
    ],
    scenario:
      "a mobile client line above a forwarded mail: ends the authored text above a Gmail forward",
  },
  {
    id: "third-review-ends-the-authored-text-above-a-apple",
    lang: "en",
    rows: [
      ["M", "FYI"],
      "",
      ["H", "Sent from my iPhone"],
      "",
      ["T", "Begin forwarded message:"],
      "",
      ["M", "From: Pip Ward <pip@harbor.example>"],
      ["M", "Date: Tue, 4 Mar 2025 at 09:12"],
      ["M", "Subject: Crane booking"],
      ["M", "To: Ada Lind <ada@quarry.example>"],
      "",
      ["T", "Please confirm the booking for Friday."],
    ],
    scenario:
      "a mobile client line above a forwarded mail: ends the authored text above a Apple Mail forward",
  },
  {
    id: "third-review-ends-the-authored-text-above-a-pasted",
    lang: "en",
    rows: [
      ["M", "FYI"],
      "",
      ["H", "Sent from my iPhone"],
      "",
      ["Q", "From: Pip Ward <pip@harbor.example>"],
      ["Q", "Date: Tue, 4 Mar 2025 at 09:12"],
      ["Q", "Subject: Crane booking"],
      ["Q", "To: Ada Lind <ada@quarry.example>"],
      "",
      ["Q", "Please confirm the booking for Friday."],
    ],
    scenario:
      "a mobile client line above a forwarded mail: ends the authored text above a pasted header",
  },
  {
    id: "third-review-a-sentence-that-mentions-a-forwarded-message",
    lang: "en",
    rows: [
      ["M", "Ok."],
      ["M", "Sent from my iPhone"],
      ["T", "The forwarded message is below, please read it."],
    ],
    scenario:
      "a sentence that mentions a forwarded message below a mobile line stays typed",
  },
];

const outlookReply = [
  "Meine Antwort.",
  "",
  "From: Alex <alex@example.test>",
  "Sent: Tue, 17 Dec 2026 09:30",
  "To: Sam <sam@example.test>",
  "Subject: Re: Freigabe",
  "",
  "Alte Frage?",
  "",
  "Alte Antwort.",
].join("\n");

const endingsReply = [
  "Hallo,",
  "",
  "Meine Antwort.",
  "",
  "-- ",
  "Team",
  "",
  "On Tuesday, Alex wrote:",
  "> Alte Frage?",
].join("\n");

/** Bodies of truncated or malformed history whose sections the prepared-path tests also read. */
export const malformedHistory: readonly SectionCase[] = [
  {
    id: "truncated-outlook-complete",
    lang: "en",
    rows: codedLines(outlookReply, "T Q Q Q Q Q Q"),
    scenario: "a complete Outlook header block starts the history",
  },
  ...[
    "Meine Antwort.\n\nFrom: Alex <alex@example.test>\nSent: Tue",
    "Meine Antwort.\n\nFrom: Alex <alex@example.test>\nSent: Tue, 17 Dec 2026 09:30\nSubject:",
    "Meine Antwort.\n\nOn Tuesday, Alex <alex@example.test\nwrote:\n> Alte Frage?",
    "Meine Antwort.\n\nOn Tuesday, Alex wrote:\n> Alte Frage?\n> Zweite Zeile",
  ].map(
    (body, at) =>
      ({
        id: `truncated-history-${at}`,
        lang: "en",
        rows: codedLines(
          body,
          [
            "T",
            ...body
              .split("\n")
              .filter((line) => line.trim())
              .slice(1)
              .map(() => "Q"),
          ].join(" ")
        ),
        scenario:
          "invariant: a truncated header or a wrapped attribution still starts the history",
      }) satisfies SectionCase
  ),
  ...[
    "Meine Antwort.\n\nFrom: Alex <alex@example.test>\nSubject: Release\n\nNoch ein Satz.",
    "Meine Antwort.\n\nOn Tuesday, Alex <alex@example.test\n> Alte Frage?",
  ].map(
    (body, at) =>
      ({
        id: `truncated-dateless-${at}`,
        lang: "en",
        rows: codedLines(
          body,
          body
            .split("\n")
            .filter((line) => line.trim())
            .map(() => "T")
            .join(" ")
        ),
        scenario:
          "counterexample: a header without a date or an attribution without its verb stays typed",
      }) satisfies SectionCase
  ),
  {
    id: "endings-delimiter-history",
    lang: "en",
    rows: codedLines(endingsReply, "M T H H Q Q"),
    scenario: "a delimited team signature above history ends the reply",
  },
  {
    id: "endings-delimiter-history-crlf",
    input: { text: endingsReply.replaceAll("\n", "\r\n") },
    lang: "en",
    rows: codedLines(endingsReply, "M T H H Q Q"),
    scenario: "invariant: the same with CRLF line endings",
  },
  {
    id: "endings-crlf-signature",
    input: { text: "Hallo\r\n\r\nGruss\r\n-- \nMax\r\n" },
    lang: "de",
    rows: codedLines("Hallo\n\nGruss\n-- \nMax", "T T H H"),
    scenario:
      "counterexample: a CRLF row above a bare-LF delimiter stays in the message",
  },
];

/** Top-level history: attributions, header blocks, `>` blocks with and without a thread, look-alikes. */
export const cases: readonly SectionCase[] = [
  ...history,
  ...quoting,
  ...quotedAgain,
  ...unconfirmed,
  ...markdown,
  ...headers,
  ...guards,
  ...edges,
  ...rules,
  ...datedLines,
  ...deliveries,
  ...editions,
  ...languageHistory,
  ...authoredPassages,
  ...historyBesideCards,
  ...malformedHistory,
];
