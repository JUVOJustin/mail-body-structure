import { codesOf, textOf } from "./sections.test-utils.ts";
import type { Code, Row, SectionCase } from "./sections.test-utils.ts";

type Language = "de" | "en" | "es" | "fr" | "it" | "nl" | "pl" | "pt";

type PerLanguage<Value> = Readonly<Record<Language, Value>>;

type Partly<Value> = Readonly<Partial<Record<Language, Value>>>;

interface Frame {
  greeting: string;
  typed: string;
  closing: string;
  name: string;
  phone: string;
  quote: (sample: string) => string;
}

const frames: PerLanguage<Frame> = {
  de: {
    closing: "Viele Grüße",
    greeting: "Hallo Jonas,",
    name: "Lena Brandt",
    phone: "Tel. +49 30 5550101",
    quote: (sample) =>
      `Auf der neuen Startseite steht jetzt „${sample}“ ganz unten.`,
    typed: "die Unterlagen liegen im Ordner.",
  },
  en: {
    closing: "Best regards",
    greeting: "Hi Jonas,",
    name: "Lena Brant",
    phone: "Phone: +44 20 7946 0811",
    quote: (sample) =>
      `The new home page now shows "${sample}" at the very bottom.`,
    typed: "the documents are in the folder.",
  },
  es: {
    closing: "Saludos cordiales",
    greeting: "Hola Pablo,",
    name: "Lucía Romero",
    phone: "Tel. +34 91 555 0101",
    quote: (sample) =>
      `La nueva portada muestra ahora «${sample}» abajo del todo.`,
    typed: "los documentos están en la carpeta.",
  },
  fr: {
    closing: "Cordialement",
    greeting: "Bonjour Jules,",
    name: "Claire Martin",
    phone: "Tél. +33 1 55 50 01 01",
    quote: (sample) =>
      `La nouvelle page d'accueil affiche maintenant « ${sample} » tout en bas.`,
    typed: "les documents sont dans le dossier.",
  },
  it: {
    closing: "Cordiali saluti",
    greeting: "Ciao Marco,",
    name: "Sara Neri",
    phone: "Tel. +39 06 5550101",
    quote: (sample) => `La nuova home page ora mostra «${sample}» in fondo.`,
    typed: "i documenti sono nella cartella.",
  },
  nl: {
    closing: "Met vriendelijke groet",
    greeting: "Hallo Daan,",
    name: "Eva de Vries",
    phone: "Tel. +31 20 555 0101",
    quote: (sample) =>
      `Op de nieuwe startpagina staat nu „${sample}” helemaal onderaan.`,
    typed: "de documenten staan in de map.",
  },
  pl: {
    closing: "Z poważaniem",
    greeting: "Dzień dobry,",
    name: "Anna Nowak",
    phone: "Tel. +48 22 555 01 01",
    quote: (sample) =>
      `Na nowej stronie głównej na samym dole jest teraz „${sample}”.`,
    typed: "dokumenty są w folderze.",
  },
  pt: {
    closing: "Com os melhores cumprimentos",
    greeting: "Olá João,",
    name: "Ana Costa",
    phone: "Tel. +351 21 555 0101",
    quote: (sample) =>
      `A nova página inicial mostra agora «${sample}» no fundo.`,
    typed: "os documentos estão na pasta.",
  },
};

const disclaimers: PerLanguage<string> = {
  de: "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, benachrichtigen Sie bitte den Absender und löschen Sie die Nachricht. Die Weitergabe an unbefugte Dritte ist untersagt.",
  en: "This email is confidential and intended only for the addressee. If you have received this email in error, please notify the sender and delete it. Disclosure to unauthorised third parties is prohibited.",
  es: "Este mensaje es confidencial y está dirigido exclusivamente al destinatario. Si lo ha recibido por error, por favor notifique al remitente y elimínelo. Queda prohibida su divulgación a terceros no autorizados.",
  fr: "Ce message est confidentiel et uniquement destiné au destinataire désigné. Si vous avez reçu ce message par erreur, veuillez en informer l'expéditeur et le supprimer. Toute diffusion à des tiers non autorisés est interdite.",
  it: "Questo messaggio è riservato ed è destinato esclusivamente al destinatario indicato. Se lo avete ricevuto per errore, per cortesia avvisate il mittente e cancellatelo. È vietata la divulgazione a terzi non autorizzati.",
  nl: "Dit bericht is vertrouwelijk en uitsluitend bestemd voor de geadresseerde. Indien u dit bericht ten onrechte heeft ontvangen, gelieve de afzender te verwittigen en het bericht te verwijderen. Openbaarmaking aan onbevoegde derden is niet toegestaan.",
  pl: "Niniejsza wiadomość jest poufna i przeznaczona wyłącznie dla adresata. Jeśli otrzymali ją Państwo przez pomyłkę, prosimy o niezwłoczne powiadomienie nadawcy i usunięcie wiadomości. Udostępnianie jej osobom nieuprawnionym jest zabronione.",
  pt: "Esta mensagem é confidencial e destina-se exclusivamente ao destinatário. Se a recebeu por engano, por favor informe o remetente e apague-a. É proibida a sua divulgação a terceiros não autorizados.",
};

const transmissionRiskNotices: PerLanguage<string> = {
  de: `${disclaimers.de} Bitte prüfen Sie diese E-Mail und ihre Anhänge auf Viren. Wir übernehmen keine Haftung für Schäden, die durch die Übertragung von Viren entstehen.`,
  en: `${disclaimers.en} Please check this email and any attachments for viruses. We accept no liability for any damage caused by viruses transmitted by this email.`,
  es: `${disclaimers.es} Por favor, revise este correo y sus archivos adjuntos en busca de virus. No asumimos ninguna responsabilidad por los daños causados por virus transmitidos por este correo.`,
  fr: `${disclaimers.fr} Veuillez vérifier ce message et ses pièces jointes afin de détecter d'éventuels virus. Nous déclinons toute responsabilité pour les dommages causés par la transmission de virus.`,
  it: `${disclaimers.it} Per favore, controllate questo messaggio e gli allegati alla ricerca di virus. Decliniamo ogni responsabilità per eventuali danni causati dalla trasmissione di virus.`,
  nl: `${disclaimers.nl} Gelieve dit bericht en de bijlagen te controleren op virussen. Wij aanvaarden geen enkele aansprakelijkheid voor schade veroorzaakt door virussen die met dit bericht worden verzonden.`,
  pl: `${disclaimers.pl} Proszę sprawdzić tę wiadomość i jej załączniki pod kątem wirusów. Nie ponosimy odpowiedzialności za szkody spowodowane przesyłaniem wirusów.`,
  pt: `${disclaimers.pt} Por favor, verifique esta mensagem e os seus anexos à procura de vírus. Não assumimos qualquer responsabilidade por danos causados pela transmissão de vírus.`,
};

const transmissionRiskSamples: PerLanguage<string> = {
  de: "Virenbefall und kein sicheres Kommunikationsmedium",
  en: "viruses and an insecure communication medium",
  es: "virus y un medio de comunicación no seguro",
  fr: "virus et un moyen de communication non sécurisé",
  it: "virus e un mezzo di comunicazione non sicuro",
  nl: "virussen en een onveilig communicatiemedium",
  pl: "wirusy i niezabezpieczone medium komunikacji",
  pt: "vírus e um meio de comunicação não seguro",
};

const noticeFramingNotices: PerLanguage<string> = {
  de: "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Bitte beachten Sie, dass die Weitergabe an Dritte untersagt ist.",
  en: "This email is confidential and intended only for the addressee. Please note that disclosure to unauthorised third parties is prohibited.",
  es: "Este mensaje es confidencial y está dirigido exclusivamente al destinatario. Por favor, tenga en cuenta que la divulgación a terceros no autorizados está prohibida.",
  fr: "Ce message est confidentiel et uniquement destiné au destinataire désigné. Veuillez noter que la divulgation à des tiers non autorisés est interdite.",
  it: "Questo messaggio è riservato ed è destinato esclusivamente al destinatario indicato. Si prega di notare che la divulgazione a terzi non autorizzati è vietata.",
  nl: "Dit bericht is vertrouwelijk en uitsluitend bestemd voor de geadresseerde. Let op dat openbaarmaking aan onbevoegde derden niet is toegestaan.",
  pl: "Niniejsza wiadomość jest poufna i przeznaczona wyłącznie dla adresata. Proszę zauważyć, że udostępnianie osobom nieuprawnionym jest zabronione.",
  pt: "Esta mensagem é confidencial e destina-se exclusivamente ao destinatário. Por favor, note que a divulgação a terceiros não autorizados é proibida.",
};

const noticeFramingSamples: PerLanguage<string> = {
  de: "Bitte beachten Sie",
  en: "Please note",
  es: "Por favor, tenga en cuenta",
  fr: "Veuillez noter",
  it: "Si prega di notare",
  nl: "Let op",
  pl: "Proszę zauważyć",
  pt: "Por favor, note",
};

const headings: PerLanguage<string> = {
  de: "Vertraulichkeitshinweis",
  en: "Confidentiality notice",
  es: "Aviso de confidencialidad",
  fr: "Avis de confidentialité",
  it: "Avviso di riservatezza",
  nl: "Vertrouwelijkheidsverklaring",
  pl: "Klauzula poufności",
  pt: "Aviso de confidencialidade",
};

const opinions: PerLanguage<string> = {
  de: "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Die darin geäußerten Meinungen sind allein die des Verfassers.",
  en: "This email is confidential and intended only for the addressee. Any views or opinions expressed are solely those of the author.",
  es: "Este mensaje es confidencial y está dirigido exclusivamente al destinatario. Las opiniones expresadas son exclusivamente las del autor.",
  fr: "Ce message est confidentiel et uniquement destiné au destinataire désigné. Les opinions exprimées sont celles de leur auteur.",
  it: "Questo messaggio è riservato ed è destinato esclusivamente al destinatario indicato. Le opinioni espresse sono quelle dell'autore.",
  nl: "Dit bericht is vertrouwelijk en uitsluitend bestemd voor de geadresseerde. De meningen in dit bericht zijn die van de auteur.",
  pl: "Niniejsza wiadomość jest poufna i przeznaczona wyłącznie dla adresata. Wyrażone w niej opinie są opiniami autora.",
  pt: "Esta mensagem é confidencial e destina-se exclusivamente ao destinatário. As opiniões expressas são da exclusiva responsabilidade do autor.",
};

const printNotices: PerLanguage<string> = {
  de: "Bitte denken Sie an die Umwelt, bevor Sie diese E-Mail ausdrucken.",
  en: "Please consider the environment before printing this email.",
  es: "Por favor, piense en el medio ambiente antes de imprimir este correo.",
  fr: "Pensez à l'environnement avant d'imprimer ce message.",
  it: "Pensa all'ambiente prima di stampare questa e-mail.",
  nl: "Denk aan het milieu voordat u deze e-mail print.",
  pl: "Pomyśl o środowisku, zanim wydrukujesz tę wiadomość.",
  pt: "Pense no meio ambiente antes de imprimir esta mensagem.",
};

const termsNotices: PerLanguage<string> = {
  de: "Wir arbeiten ausschließlich nach unseren Allgemeinen Geschäftsbedingungen.",
  en: "We work exclusively under our general terms and conditions.",
  es: "Trabajamos exclusivamente según nuestras condiciones generales de venta.",
  fr: "Nous travaillons exclusivement selon nos conditions générales de vente.",
  it: "Operiamo esclusivamente secondo le condizioni generali di vendita.",
  nl: "Wij werken uitsluitend volgens onze algemene leveringsvoorwaarden.",
  pl: "Działamy wyłącznie na podstawie naszych ogólnych warunków.",
  pt: "Trabalhamos exclusivamente de acordo com as nossas condições gerais.",
};

const privacyNotices: PerLanguage<string> = {
  de: "Wir verarbeiten Ihre personenbezogenen Daten zur Bearbeitung Ihrer Anfrage.",
  en: "We process your personal data to answer your request.",
  es: "Tratamos sus datos personales para responder a su solicitud.",
  fr: "Nous traitons vos données personnelles pour répondre à votre demande.",
  it: "Trattiamo i suoi dati personali per rispondere alla sua richiesta.",
  nl: "Wij verwerken uw persoonsgegevens om uw aanvraag te behandelen.",
  pl: "Przetwarzamy Państwa dane osobowe w celu obsługi zapytania.",
  pt: "Tratamos os seus dados pessoais para responder ao seu pedido.",
};

const privacyHeadings: PerLanguage<string> = {
  de: "Datenschutzhinweis",
  en: "Privacy notice",
  es: "Protección de datos",
  fr: "Protection des données personnelles",
  it: "Protezione dei dati personali",
  nl: "Gegevensbescherming",
  pl: "Ochrona danych osobowych",
  pt: "Proteção de dados pessoais",
};

const pageLabels: PerLanguage<string> = {
  de: "Impressum | Datenschutz | Kontakt",
  en: "Imprint | Privacy | Contact us",
  es: "Aviso legal | Privacidad | Contacto",
  fr: "Mentions légales | Préférences | Contact",
  it: "Note legali | Privacy | Contatti",
  nl: "Privacyverklaring | Voorkeuren | Contact",
  pl: "Pomoc | Kontakt | Ustawienia",
  pt: "Ajuda | Contacto | Preferências",
};

const automatedNotices: PerLanguage<string> = {
  de: "Diese E-Mail wurde automatisch erstellt. Bitte antworten Sie nicht auf diese Nachricht.",
  en: "This email was sent automatically. Please do not reply to this message.",
  es: "Este mensaje fue generado automáticamente. Por favor, no responda a este correo.",
  fr: "Ce message a été généré automatiquement. Merci de ne pas répondre à ce courriel.",
  it: "Questo messaggio è stato generato automaticamente. Si prega di non rispondere.",
  nl: "Deze e-mail werd automatisch verzonden. Gelieve niet op deze e-mail te antwoorden.",
  pl: "Ta wiadomość została wygenerowana automatycznie. Prosimy na nią nie odpowiadać.",
  pt: "Esta mensagem foi gerada automaticamente. Por favor, não responda a este e-mail.",
};

const subscriptionNotices: PerLanguage<string> = {
  de: "Sie erhalten diesen Newsletter, weil Sie sich angemeldet haben. Hier abmelden.",
  en: "You are receiving this newsletter because you signed up. Unsubscribe here.",
  es: "Recibe este boletín porque se ha suscrito. Para darse de baja, haga clic aquí.",
  fr: "Vous recevez cette lettre d'information car vous êtes inscrit. Se désinscrire ici.",
  it: "Ricevi questa newsletter perché sei iscritto. Disiscriviti qui.",
  nl: "U ontvangt deze nieuwsbrief omdat u zich heeft aangemeld. Afmelden kan hier.",
  pl: "Otrzymujesz tę wiadomość, ponieważ zapisałeś się do biuletynu. Wypisz się tutaj.",
  pt: "Recebe este boletim porque se inscreveu. Cancelar a subscrição aqui.",
};

const whyNotices: PerLanguage<string> = {
  de: "Warum erhalte ich diese E-Mail?",
  en: "Why am I receiving this email?",
  es: "¿Por qué recibo este correo?",
  fr: "Pourquoi je reçois ce message ?",
  it: "Perché ricevo questa e-mail?",
  nl: "Waarom ontvang ik deze e-mail?",
  pl: "Dlaczego otrzymuję tę wiadomość?",
  pt: "Por que recebo este e-mail?",
};

const copyrights: PerLanguage<string> = {
  de: "© 2026 Nordlicht GmbH. Alle Rechte vorbehalten.",
  en: "© 2026 Nordlicht Ltd. All rights reserved.",
  es: "© 2026 Nordlicht S.L. Todos los derechos reservados.",
  fr: "© 2026 Nordlicht SAS. Tous droits réservés.",
  it: "© 2026 Nordlicht S.r.l. Tutti i diritti riservati.",
  nl: "© 2026 Nordlicht B.V. Alle rechten voorbehouden.",
  pl: "© 2026 Nordlicht Sp. z o.o. Wszelkie prawa zastrzeżone.",
  pt: "© 2026 Nordlicht Lda. Todos os direitos reservados.",
};

const poweredLines: PerLanguage<string> = {
  de: "Versendet mit Postwerk",
  en: "Powered by Postwerk",
  es: "Con la tecnología de Postwerk",
  fr: "Propulsé par Postwerk",
  it: "Realizzato con Postwerk",
  nl: "Mogelijk gemaakt door Postwerk",
  pl: "Wysłano za pomocą Postwerk",
  pt: "Enviado com Postwerk",
};

const newsletterLinks: PerLanguage<string> = {
  de: "[Jetzt hier lesen](https://nordlicht.example/newsletter)",
  en: "[Read it here](https://nordlicht.example/newsletter)",
  es: "[Leer aquí](https://nordlicht.example/newsletter)",
  fr: "[Lire ici](https://nordlicht.example/newsletter)",
  it: "[Leggere qui](https://nordlicht.example/newsletter)",
  nl: "[Hier lezen](https://nordlicht.example/newsletter)",
  pl: "[Przeczytaj tutaj](https://nordlicht.example/newsletter)",
  pt: "[Ler aqui](https://nordlicht.example/newsletter)",
};

const teams: PerLanguage<string> = {
  de: "Ihr Nordlicht Team",
  en: "The Nordlicht team",
  es: "El equipo de Nordlicht",
  fr: "L'équipe Nordlicht",
  it: "Il team Nordlicht",
  nl: "Het Nordlicht team",
  pl: "Zespół Nordlicht",
  pt: "A equipa Nordlicht",
};

type Placement = "card" | "notification" | "register";

interface Notice {
  rows: readonly string[];
  code?: Code;
  placement?: Placement;
}

interface ConceptCases {
  name: string;
  notice: Partly<Notice> & { default?: (language: Language) => Notice };
  samples: Partly<string>;
  gaps?: Partly<string>;
}

interface Company {
  company: string;
  address: string;
  register: string;
  subject: string;
  update: string;
  footer: string;
}

const companies: PerLanguage<Company> = {
  de: {
    address: "Hafenstraße 1, 20457 Hamburg",
    company: "Nordlicht GmbH",
    footer: "Nordlicht GmbH · Hafenstraße 1 · 20457 Hamburg",
    register: "Amtsgericht Hamburg HRB 4321",
    subject: "# Ihre Bestellung 4711 ist unterwegs",
    update: "Die Sendung kommt am Freitag.",
  },
  en: {
    address: "1 Harbour Street, London E1 6AN",
    company: "Nordlicht Ltd",
    footer: "Nordlicht Ltd · 1 Harbour Street · London E1 6AN",
    register: "Registered in England No. 01234567",
    subject: "# Your order 4711 is on its way",
    update: "The parcel arrives on Friday.",
  },
  es: {
    address: "Calle Mayor 1, 28013 Madrid",
    company: "Nordlicht S.L.",
    footer: "Nordlicht S.L. · Calle Mayor 1 · 28013 Madrid",
    register: "CIF B12345678",
    subject: "# Su pedido 4711 está en camino",
    update: "El paquete llega el viernes.",
  },
  fr: {
    address: "1 rue des Lilas, 75011 Paris",
    company: "Nordlicht SAS",
    footer: "Nordlicht SAS · 1 rue des Lilas · 75011 Paris",
    register: "RCS Paris 912 345 678",
    subject: "# Votre commande 4711 est en route",
    update: "Le colis arrive vendredi.",
  },
  it: {
    address: "Via Roma 1, 00184 Roma",
    company: "Nordlicht S.r.l.",
    footer: "Nordlicht S.r.l. · Via Roma 1 · 00184 Roma",
    register: "P.IVA 01234567890",
    subject: "# Il suo ordine 4711 è in viaggio",
    update: "Il pacco arriva venerdì.",
  },
  nl: {
    address: "Havenstraat 1, 1011 AB Amsterdam",
    company: "Nordlicht B.V.",
    footer: "Nordlicht B.V. · Havenstraat 1 · 1011 AB Amsterdam",
    register: "KvK 12345678",
    subject: "# Uw bestelling 4711 is onderweg",
    update: "Het pakket komt vrijdag aan.",
  },
  pl: {
    address: "ul. Portowa 1, 00-001 Warszawa",
    company: "Nordlicht Sp. z o.o.",
    footer: "Nordlicht Ltd · 1 Harbour Street · London E1 6AN",
    register: "www.nordlicht.example",
    subject: "# Zamówienie 4711 jest w drodze",
    update: "Paczka dotrze w piątek.",
  },
  pt: {
    address: "Rua do Porto 1, 1100-001 Lisboa",
    company: "Nordlicht Lda.",
    footer: "Nordlicht Ltd · 1 Harbour Street · London E1 6AN",
    register: "NIF 501234567",
    subject: "# A sua encomenda 4711 está a caminho",
    update: "A encomenda chega na sexta-feira.",
  },
};

const languagesOf = (samples: Partly<string>) =>
  Object.keys(samples).filter((language): language is Language =>
    Object.hasOwn(frames, language)
  );

const sender = "lena.brandt@nordlicht.example";
const service = "no-reply@nordlicht.example";

const card = (language: Language) => {
  const { closing, name, phone } = frames[language];

  return [
    ["*", closing],
    ["*", name],
    ["*", phone],
    ["*", sender],
    "",
  ] satisfies Row[];
};

const registerCard = (language: Language) => {
  const { closing, name, phone } = frames[language];
  const { address, company, register } = companies[language];

  return [
    ["*", closing],
    ["*", name],
    ["*", phone],
    ["*", company],
    ["*", address],
    ["*", register],
  ] satisfies Row[];
};

const opening = (language: Language, typed?: Row) => {
  const frame = frames[language];

  return [
    ["M", frame.greeting],
    "",
    typed ?? ["T", frame.typed],
    "",
  ] satisfies Row[];
};

const noticeRows = ({ code = "H", rows }: Notice) =>
  rows.map((row) => (row === "" ? row : ([code, row] as const)));

const kase = (
  id: string,
  language: Language,
  scenario: string,
  rows: readonly Row[],
  extra: Partial<SectionCase> = {}
) =>
  ({
    from: sender,
    id,
    lang: language,
    rows,
    scenario,
    source: "language catalogs, legal and automated notices",
    ...extra,
  }) satisfies SectionCase;

const crlf = (rows: readonly Row[]) => ({
  input: { text: textOf(rows).replaceAll("\n", "\r\n") },
});

const noticeOf = (item: ConceptCases, language: Language) => {
  const notice = item.notice[language] ?? item.notice.default?.(language);

  if (notice === undefined) {
    throw new Error(`${item.name} has no notice in ${language}`);
  }

  return notice;
};

const placed = (language: Language, notice: Notice, blank = false) => {
  const gap = blank ? ([""] satisfies Row[]) : [];

  if (notice.placement === "notification") {
    const { subject, update } = companies[language];

    return {
      from: service,
      rows: [
        ["M", subject],
        "",
        ["M", update],
        "",
        ...gap,
        ...noticeRows({ code: "S", ...notice }),
      ] satisfies Row[],
    };
  }

  if (notice.placement === "register") {
    return {
      from: sender,
      rows: [
        ...opening(language),
        ...registerCard(language),
        ...gap,
        ...noticeRows({ code: "S", ...notice }),
      ] satisfies Row[],
    };
  }

  return {
    from: sender,
    rows: [
      ...opening(language),
      ...card(language),
      ...gap,
      ...noticeRows(notice),
    ] satisfies Row[],
  };
};

const scenarios: Readonly<Record<Placement, string>> = {
  card: "a notice below a signed card is a signature",
  notification: "a notice in the footer of a notification is a signature",
  register: "a notice below a card with the company register is a signature",
};

const conceptCases = (item: ConceptCases) => {
  const used = languagesOf(item.samples);

  const originals = used.map((language) => {
    const notice = noticeOf(item, language);
    const { from, rows } = placed(language, notice);
    const note = item.gaps?.[language];

    if (note === undefined) {
      return kase(
        `${item.name}:${language}:original`,
        language,
        `${item.name}: ${scenarios[notice.placement ?? "card"]}`,
        rows,
        { from }
      );
    }

    return kase(
      `${item.name}:${language}:original`,
      language,
      `${item.name}: ${scenarios[notice.placement ?? "card"]}, not yet in this language`,
      placed(language, { ...notice, code: "M" }).rows,
      {
        from,
        gap: {
          note,
          wanted: codesOf({ id: "", lang: language, rows, scenario: "" }),
        },
      }
    );
  });

  const counterexamples = used.map((language) =>
    kase(
      `${item.name}:${language}:counterexample`,
      language,
      `${item.name}: the words of the notice in a typed sentence stay typed`,
      [
        ...opening(language, [
          "T",
          frames[language].quote(item.samples[language] ?? ""),
        ]),
        ["*", frames[language].closing],
        ["*", frames[language].name],
      ]
    )
  );

  const [first = "en"] = used;
  const original = placed(first, noticeOf(item, first));
  const wrapped = placed(first, noticeOf(item, first), true);

  const invariants = [
    kase(
      `${item.name}:${first}:invariant:crlf`,
      first,
      `${item.name}: invariant: CRLF line ends`,
      original.rows,
      { ...crlf(original.rows), from: original.from }
    ),
    kase(
      `${item.name}:${first}:invariant:blank`,
      first,
      `${item.name}: invariant: an extra blank line above the notice`,
      wrapped.rows,
      { from: wrapped.from }
    ),
  ];

  return [...originals, ...counterexamples, ...invariants];
};

const single = (texts: PerLanguage<string>) => (language: Language) => ({
  rows: [texts[language]],
});

const disclaimer = single(disclaimers);

const privacyStatutes: PerLanguage<string> = {
  de: "Wir verarbeiten Ihre personenbezogenen Daten zur Bearbeitung Ihrer Anfrage nach Art. 6 DSGVO.",
  en: "We process your personal data to answer your request under Art. 6 GDPR.",
  es: "Tratamos sus datos personales para responder a su solicitud conforme al art. 6 del RGPD.",
  fr: "Nous traitons vos données personnelles pour répondre à votre demande conformément à l'art. 6 du RGPD.",
  it: "Trattiamo i suoi dati personali per rispondere alla sua richiesta ai sensi dell'art. 6 del GDPR.",
  nl: "Wij verwerken uw persoonsgegevens om uw aanvraag te behandelen op grond van art. 6 AVG.",
  pl: "Przetwarzamy Państwa dane osobowe w celu obsługi zapytania zgodnie z art. 6 RODO.",
  pt: "Tratamos os seus dados pessoais para responder ao seu pedido nos termos do art. 6 do RGPD.",
};

const linkedPolicies: PerLanguage<string> = {
  de: "Bitte beachten Sie unsere [Datenschutzerklärung](https://nordlicht.example/datenschutz).",
  en: "Please read our [privacy policy](https://nordlicht.example/privacy).",
  es: "Por favor consulte nuestra [política de privacidad](https://nordlicht.example/privacidad).",
  fr: "Veuillez consulter notre [politique de confidentialité](https://nordlicht.example/confidentialite).",
  it: "Per cortesia leggere la nostra [informativa sulla privacy](https://nordlicht.example/privacy).",
  nl: "Lees onze [privacyverklaring](https://nordlicht.example/privacy).",
  pl: "Prosimy zapoznać się z naszą [polityką prywatności](https://nordlicht.example/prywatnosc).",
  pt: "Por favor consulte a nossa [política de privacidade](https://nordlicht.example/privacidade).",
};

const registered = (texts: PerLanguage<string>) => (language: Language) => ({
  rows: [texts[language]],
  placement: "register" as const,
});

const notified =
  (...parts: readonly ((language: Language) => string)[]) =>
  (language: Language) => ({
    rows: parts.flatMap((part, at) =>
      at ? ["", part(language)] : [part(language)]
    ),
    placement: "notification" as const,
  });

const textIn = (texts: PerLanguage<string>) => (language: Language) =>
  texts[language];

const footerOf = (language: Language) => companies[language].footer;

const signedByTeam = (language: Language) => ({
  rows: [frames[language].closing, teams[language]],
  placement: "notification" as const,
});

const withHeading = (language: Language) => ({
  rows: [`${headings[language]}: ${disclaimers[language]}`],
});

const opinion = single(opinions);
const statute = registered(privacyStatutes);
const policy = registered(linkedPolicies);
const automated = notified(textIn(automatedNotices));
const subscription = notified(textIn(subscriptionNotices), footerOf);

const conceptTable: readonly ConceptCases[] = [
  {
    name: "addressee",
    notice: { default: disclaimer },
    samples: {
      de: "nur für den Empfänger",
      en: "for the recipient only",
      es: "solo para el destinatario",
      fr: "pour le destinataire",
      it: "per il destinatario",
      nl: "voor de geadresseerde",
      pl: "dla adresata",
      pt: "para o destinatário",
    },
  },
  {
    name: "confidentiality",
    notice: { default: disclaimer },
    samples: {
      de: "Vertraulich",
      en: "Confidential",
      es: "Confidencial",
      fr: "Confidentiel",
      it: "Riservato",
      nl: "Vertrouwelijk",
      pl: "Poufne",
      pt: "Confidencial",
    },
  },
  {
    name: "disclaimerHeading",
    notice: { default: withHeading },
    samples: headings,
  },
  {
    name: "disclaimerSentenceStart",
    notice: {
      default: disclaimer,
      pt: {
        rows: [
          "A informação contida nesta mensagem é confidencial e destina-se exclusivamente ao destinatário. Se a recebeu por engano, por favor informe o remetente e apague-a.",
        ],
      },
    },
    samples: {
      de: "Diese Nachricht ist neu",
      en: "This email is new",
      es: "Este correo es nuevo",
      fr: "Ce message est nouveau",
      it: "Questo messaggio è nuovo",
      nl: "Dit bericht is nieuw",
      pl: "Niniejsza wiadomość jest nowa",
      pt: "A informação é nova",
    },
  },
  {
    name: "intendedRecipient",
    notice: { default: disclaimer },
    samples: {
      de: "nur für den Empfänger bestimmt",
      en: "intended only for the addressee",
      es: "exclusivamente al destinatario",
      fr: "destinataire désigné",
      it: "esclusivamente al destinatario",
      nl: "uitsluitend bestemd voor de geadresseerde",
      pl: "przeznaczona wyłącznie dla adresata",
      pt: "exclusivamente ao destinatário",
    },
  },
  {
    name: "meantFor",
    notice: { default: disclaimer },
    samples: { de: "nur für Kunden", en: "intended for customers" },
  },
  {
    name: "mailNoun",
    notice: { default: disclaimer },
    samples: {
      de: "Nachricht",
      en: "email",
      es: "mensaje",
      fr: "message",
      it: "messaggio",
      nl: "bericht",
      pl: "wiadomość",
      pt: "mensagem",
    },
  },
  {
    name: "thisMessage",
    notice: { default: disclaimer },
    samples: {
      de: "diese Nachricht",
      en: "this email",
      es: "este mensaje",
      fr: "ce message",
      it: "questo messaggio",
      nl: "dit bericht",
      pl: "niniejsza wiadomość",
      pt: "esta mensagem",
    },
  },
  {
    name: "misdelivery",
    notice: { default: disclaimer },
    samples: {
      de: "irrtümlich zugestellt",
      en: "if you have received this email",
      es: "enviado por error",
      fr: "envoyé par erreur",
      it: "inviato per errore",
      nl: "ten onrechte ontvangen",
      pl: "wysłane przez pomyłkę",
      pt: "enviado por engano",
    },
  },
  {
    name: "mistake",
    notice: {
      default: disclaimer,
      nl: {
        rows: [
          "Dit bericht is vertrouwelijk en uitsluitend bestemd voor de geadresseerde. Indien u dit bericht per vergissing heeft ontvangen, gelieve de afzender te verwittigen en het bericht te verwijderen.",
        ],
      },
    },
    samples: {
      de: "irrtümlich",
      en: "in error",
      es: "por error",
      fr: "par erreur",
      it: "per errore",
      nl: "per vergissing",
      pl: "przez pomyłkę",
      pt: "por engano",
    },
  },
  {
    name: "misdeliveryAction",
    notice: { default: disclaimer },
    samples: {
      de: "Absender benachrichtigen",
      en: "notify the sender",
      es: "notifique al remitente",
      fr: "informer l'expéditeur",
      it: "avvisate il mittente",
      nl: "de afzender verwittigen",
      pl: "powiadomienie nadawcy",
      pt: "informe o remetente",
    },
  },
  {
    name: "misdeliveryRemedy",
    notice: { default: disclaimer },
    samples: { en: "notify the sender" },
  },
  {
    name: "channelPolicy",
    notice: {
      en: {
        rows: [
          "This email is confidential. If you have received it by mistake, please notify the sender. Please send time-sensitive notices by fax or post.",
        ],
      },
    },
    samples: { en: "send time-sensitive notices by fax" },
  },
  {
    name: "disclaimerAction",
    notice: { default: disclaimer },
    samples: {
      de: "löschen",
      en: "delete",
      es: "elimínelo",
      fr: "supprimer",
      it: "cancellatelo",
      nl: "verwijderen",
      pl: "usunięcie",
      pt: "apague",
    },
  },
  {
    name: "prohibition",
    notice: { default: disclaimer },
    samples: {
      de: "Rauchen untersagt",
      en: "Smoking prohibited",
      es: "Prohibido fumar",
      fr: "Interdit de fumer",
      it: "Vietato fumare",
      nl: "Roken niet toegestaan",
      pl: "Palenie zabronione",
      pt: "Proibido fumar",
    },
  },
  {
    name: "unauthorised",
    notice: { default: disclaimer },
    samples: {
      de: "Zutritt für Unbefugte",
      en: "unauthorised access",
      es: "acceso no autorizado",
      fr: "accès non autorisé",
      it: "accesso non autorizzato",
      nl: "onbevoegde toegang",
      pl: "dostęp nieuprawniony",
      pt: "acesso não autorizado",
    },
  },
  {
    name: "unauthorisedThirdParty",
    notice: { default: disclaimer },
    samples: {
      de: "kein Zugriff für unbefugte Dritte",
      en: "no access for unauthorised third parties",
      es: "sin acceso para terceros no autorizados",
      fr: "aucun accès pour des tiers non autorisés",
      it: "nessun accesso per terzi non autorizzati",
      nl: "geen toegang voor onbevoegde derden",
      pl: "brak dostępu dla osób nieuprawnionych",
      pt: "sem acesso para terceiros não autorizados",
    },
  },
  {
    name: "personalOpinion",
    notice: { default: opinion },
    samples: {
      de: "Meinungen",
      en: "Opinions",
      es: "Opiniones",
      fr: "Opinions",
      it: "Opinioni",
      nl: "Meningen",
      pl: "Opinie",
      pt: "Opiniões",
    },
  },
  {
    name: "printNotice",
    notice: { default: single(printNotices) },
    samples: printNotices,
  },
  {
    name: "termsReference",
    notice: { default: single(termsNotices) },
    samples: termsNotices,
  },
  {
    name: "privacyNotice",
    notice: { default: statute },
    samples: privacyNotices,
  },
  {
    name: "processingPersonalData",
    notice: { default: statute },
    samples: {
      de: "Verarbeitung personenbezogener Daten",
      en: "processing of personal data",
      es: "tratamiento de datos personales",
      fr: "traitement des données personnelles",
      it: "trattamento dei dati personali",
      nl: "verwerking van persoonsgegevens",
      pl: "przetwarzanie danych osobowych",
      pt: "tratamento de dados pessoais",
    },
  },
  {
    name: "privacyHeading",
    notice: {
      default: (language) => ({
        rows: [privacyHeadings[language], privacyStatutes[language]],
        placement: "register",
      }),
    },
    samples: privacyHeadings,
    gaps: Object.fromEntries(
      (["en", "es", "fr", "it", "nl", "pl", "pt"] as const).map((language) => [
        language,
        "a privacy heading above the notice keeps both visible; only the German heading opens a register footer so far",
      ])
    ),
  },
  {
    name: "dataProtectionLaw",
    notice: { default: statute },
    samples: {
      de: "DSGVO",
      en: "GDPR",
      es: "RGPD",
      fr: "RGPD",
      it: "GDPR",
      nl: "AVG",
      pl: "RODO",
      pt: "RGPD",
    },
  },
  {
    name: "statuteArticle",
    notice: { default: statute },
    samples: {
      de: "Art. 6",
      en: "Art. 6",
      es: "art. 6",
      fr: "art. 6",
      it: "art. 6",
      nl: "art. 6",
      pl: "art. 6",
      pt: "art. 6",
    },
  },
  {
    name: "policyPage",
    notice: { default: policy },
    samples: {
      de: "Datenschutzerklärung",
      en: "Privacy policy",
      es: "Política de privacidad",
      fr: "Politique de confidentialité",
      it: "Informativa sulla privacy",
      nl: "Privacyverklaring",
      pl: "Polityka prywatności",
      pt: "Política de privacidade",
    },
  },
  {
    name: "policyLinkLead",
    notice: { default: policy },
    samples: {
      de: "Beachten Sie",
      en: "Read",
      es: "Consulte",
      fr: "Consulter",
      it: "Leggere",
      nl: "Lees",
      pl: "Zapoznać się z",
      pt: "Consulte",
    },
  },
  {
    name: "noticeFraming",
    notice: { default: single(noticeFramingNotices) },
    samples: noticeFramingSamples,
  },
  {
    name: "transmissionRisk",
    notice: { default: single(transmissionRiskNotices) },
    samples: transmissionRiskSamples,
  },
  {
    name: "companyPossessive",
    notice: { default: policy },
    samples: {
      de: "unsere Preise",
      en: "our prices",
      es: "nuestros precios",
      fr: "nos prix",
      it: "i nostri prezzi",
      nl: "onze prijzen",
      pl: "nasze ceny",
      pt: "os nossos preços",
    },
  },
  {
    name: "privacyWord",
    notice: { default: policy },
    samples: {
      de: "Datenschutz",
      en: "Privacy",
      es: "Privacidad",
      fr: "Confidentialité",
      it: "Privacy",
      nl: "Privacy",
      pl: "Prywatność",
      pt: "Privacidade",
    },
  },
  {
    name: "footerPageLabel",
    notice: { default: registered(pageLabels) },
    samples: {
      de: "Kontakt",
      en: "Contact us",
      es: "Contacto",
      fr: "Contact",
      it: "Contatti",
      nl: "Voorkeuren",
      pl: "Pomoc",
      pt: "Ajuda",
    },
  },
  {
    name: "automatedNotice",
    notice: { default: automated },
    samples: {
      de: "Diese E-Mail wurde automatisch erstellt",
      en: "This email was sent automatically",
      es: "Este mensaje fue generado",
      fr: "Ce message a été généré",
      it: "Questo messaggio è stato generato",
      nl: "Deze e-mail werd automatisch verzonden",
      pl: "Ta wiadomość została wygenerowana",
      pt: "Esta mensagem foi gerada",
    },
  },
  {
    name: "automatedNoticePhrase",
    notice: { default: automated },
    samples: {
      de: "Diese E-Mail wurde",
      en: "This email was sent",
      es: "Este mensaje fue generado",
      fr: "Ce message a été généré",
      it: "Questo messaggio è stato generato",
      nl: "Deze e-mail werd automatisch verzonden",
      pl: "Ta wiadomość została wysłana",
      pt: "Esta mensagem foi enviada",
    },
  },
  {
    name: "sentMessageLead",
    notice: { default: automated },
    samples: {
      de: "Diese E-Mail wurde",
      en: "This email was",
      es: "Este mensaje fue",
      fr: "Ce message a été",
      it: "Questo messaggio è stato",
      nl: "Dit bericht is",
      pl: "Ta wiadomość została",
      pt: "Esta mensagem foi",
    },
  },
  {
    name: "machineGenerated",
    notice: { default: automated },
    samples: {
      de: "automatisch",
      en: "automatically",
      es: "automáticamente",
      fr: "automatiquement",
      it: "automaticamente",
      nl: "automatisch",
      pl: "automatycznie",
      pt: "automaticamente",
    },
  },
  {
    name: "noReplyRequest",
    notice: { default: automated },
    samples: {
      de: "Antworten Sie nicht",
      en: "Do not reply",
      es: "No responda",
      fr: "Ne pas répondre",
      it: "Non rispondere",
      nl: "Niet op deze knop drukken",
      pl: "Nie odpowiadać",
      pt: "Não responda",
    },
  },
  {
    name: "subscriptionReason",
    notice: { default: subscription },
    samples: {
      de: "weil Sie sich angemeldet haben",
      en: "because you signed up",
      es: "porque se ha suscrito",
      fr: "car vous êtes inscrit",
      it: "perché sei iscritto",
      nl: "omdat u zich heeft aangemeld",
      pl: "ponieważ zapisałeś się",
      pt: "porque se inscreveu",
    },
  },
  {
    name: "reasonClause",
    notice: { default: subscription },
    samples: {
      de: "weil es regnet",
      en: "because it rains",
      es: "porque llueve",
      fr: "parce qu'il pleut",
      it: "perché piove",
      nl: "omdat het regent",
      pl: "ponieważ pada",
      pt: "porque chove",
    },
  },
  {
    name: "unsubscribe",
    notice: { default: subscription },
    samples: {
      de: "Abmelden",
      en: "Unsubscribe",
      es: "Darse de baja",
      fr: "Se désinscrire",
      it: "Disiscriviti",
      nl: "Afmelden",
      pl: "Wypisz się",
      pt: "Cancelar a subscrição",
    },
  },
  {
    name: "newsletter",
    notice: { default: subscription },
    samples: {
      de: "Newsletter",
      en: "Newsletter",
      es: "Boletín",
      fr: "Lettre d'information",
      it: "Iscriviti",
      nl: "Nieuwsbrief",
      pl: "Biuletyn",
      pt: "Boletim",
    },
  },
  {
    name: "whyReceived",
    notice: {
      default: notified(
        textIn(whyNotices),
        textIn(subscriptionNotices),
        footerOf
      ),
    },
    samples: whyNotices,
  },
  {
    name: "noticeDetail",
    notice: { default: registered(pageLabels) },
    samples: {
      de: "Impressum",
      en: "Privacy",
      es: "Condiciones",
      fr: "Conditions",
      it: "Condizioni",
      nl: "Voorwaarden",
      pl: "Warunki",
      pt: "Condições",
    },
  },
  {
    name: "copyright",
    notice: { default: notified(textIn(copyrights), footerOf) },
    samples: {
      de: "Alle Rechte vorbehalten",
      en: "All rights reserved",
      es: "Todos los derechos reservados",
      fr: "Tous droits réservés",
      it: "Tutti i diritti riservati",
      nl: "Alle rechten voorbehouden",
      pl: "Wszelkie prawa zastrzeżone",
      pt: "Todos os direitos reservados",
    },
  },
  {
    name: "poweredBy",
    notice: { default: notified(textIn(poweredLines), footerOf) },
    samples: poweredLines,
  },
  {
    name: "linkPrompt",
    notice: { default: registered(newsletterLinks) },
    gaps: {
      pt: "a Portuguese company card with its NIF row is not read as a register card yet, so the link below it stays visible",
    },
    samples: {
      de: "hier",
      en: "here",
      es: "aquí",
      fr: "ici",
      it: "qui",
      nl: "hier",
      pl: "tutaj",
      pt: "aqui",
    },
  },
  {
    name: "teamSignOff",
    notice: { default: (language) => signedByTeam(language) },
    samples: {
      de: "Team",
      en: "team",
      es: "equipo",
      fr: "équipe",
      it: "team",
      nl: "team",
      pl: "zespół",
      pt: "equipa",
    },
  },
  {
    name: "teamOwner",
    notice: { default: (language) => signedByTeam(language) },
    samples: {
      de: "Ihr Paket",
      en: "The parcel",
      es: "El paquete",
      fr: "Votre colis",
      it: "Il pacco",
      nl: "Uw pakket",
      pt: "O pacote",
    },
  },
];

const requests: PerLanguage<string> = {
  de: "Bitte schicken Sie den Vertrag bis Freitag an Anne.",
  en: "Please send the contract to Anne by Friday.",
  es: "Por favor, envíe el contrato a Ana antes del viernes.",
  fr: "Veuillez envoyer le contrat à Anne avant vendredi.",
  it: "Per favore, inviate il contratto ad Anna entro venerdì.",
  nl: "Graag het contract vóór vrijdag naar Anne sturen.",
  pl: "Proszę wysłać umowę do Anny do piątku.",
  pt: "Por favor, envie o contrato à Ana até sexta-feira.",
};

const duties: PerLanguage<string> = {
  de: "Der Vertrag muss bis Freitag unterschrieben zurück sein.",
  en: "The contract must be back signed by Friday.",
  es: "El contrato debe volver firmado antes del viernes.",
  fr: "Il faut renvoyer le contrat signé avant vendredi.",
  it: "Il contratto deve tornare firmato entro venerdì.",
  nl: "Het contract moet vóór vrijdag getekend terug zijn.",
  pl: "Umowa musi wrócić podpisana do piątku.",
  pt: "O contrato deve voltar assinado até sexta-feira.",
};

const dutyNotices: PerLanguage<string> = {
  de: "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Wer sie irrtümlich erhalten hat, muss den Absender benachrichtigen und die Nachricht löschen.",
  en: "This email is confidential and intended only for the addressee. If you have received this email in error, you must notify the sender and delete it.",
  es: "Este mensaje es confidencial y está dirigido exclusivamente al destinatario. Si lo ha recibido por error, debe notificarlo al remitente y eliminarlo.",
  fr: "Ce message est confidentiel et uniquement destiné au destinataire désigné. Si vous avez reçu ce message par erreur, il faut en informer l'expéditeur et le supprimer.",
  it: "Questo messaggio è riservato ed è destinato esclusivamente al destinatario indicato. Se lo avete ricevuto per errore, si deve avvisare il mittente e cancellarlo.",
  nl: "Dit bericht is vertrouwelijk en uitsluitend bestemd voor de geadresseerde. Indien u dit bericht ten onrechte heeft ontvangen, moet u de afzender verwittigen en het bericht verwijderen.",
  pl: "Niniejsza wiadomość jest poufna i przeznaczona wyłącznie dla adresata. W razie otrzymania jej przez pomyłkę należy powiadomić nadawcę i usunąć wiadomość.",
  pt: "Esta mensagem é confidencial e destina-se exclusivamente ao destinatário. Se a recebeu por engano, deve informar o remetente e apagá-la.",
};

const pleaseNoteSentences: PerLanguage<string> = {
  de: "Bitte beachten Sie, dass der Termin am Freitag ausfällt.",
  en: "Please note that the meeting on Friday is cancelled.",
  es: "Por favor, tenga en cuenta que la reunión del viernes se cancela.",
  fr: "Veuillez noter que la réunion de vendredi est annulée.",
  it: "Si prega di notare che la riunione di venerdì è annullata.",
  nl: "Let op dat de vergadering van vrijdag niet doorgaat.",
  pl: "Proszę zauważyć, że spotkanie w piątek jest odwołane.",
  pt: "Por favor, note que a reunião de sexta-feira foi cancelada.",
};

const corrections: PerLanguage<string> = {
  de: "Die Adresse oben ist falsch, wir sind letzte Woche umgezogen.",
  en: "The address above is wrong, we moved last week.",
  es: "La dirección de arriba es incorrecta, nos mudamos la semana pasada.",
  fr: "L'adresse ci-dessus est erronée, nous avons déménagé la semaine dernière.",
  it: "L'indirizzo sopra è sbagliato, ci siamo trasferiti la settimana scorsa.",
  nl: "Het adres hierboven is onjuist, we zijn vorige week verhuisd.",
  pl: "Adres powyżej jest błędny, przeprowadziliśmy się w zeszłym tygodniu.",
  pt: "A morada acima está errada, mudámo-nos na semana passada.",
};

const editBans: PerLanguage<string> = {
  de: "Änderungen an dieser Nachricht sind untersagt.",
  en: "Changes to this email are prohibited.",
  es: "Queda prohibido modificar este mensaje.",
  fr: "Toute modification de ce message est interdite.",
  it: "È vietato modificare questo messaggio.",
  nl: "Wijzigingen in dit bericht zijn niet toegestaan.",
  pl: "Zmienianie tej wiadomości jest zabronione.",
  pt: "É proibido alterar esta mensagem.",
};

interface Reply {
  reply: string;
  attribution: string;
  quoted: string;
  notice: string;
  example: string;
  exampleReply: string;
  change: string;
}

const englishAttribution = "On Monday, Alex wrote:";

const replies: PerLanguage<Reply> = {
  de: {
    attribution: "Am Montag schrieb Alex:",
    change: "Bitte ändern Sie den Termin auf Freitag.",
    example: "Hier ist der Mustertext für den Footer.",
    exampleReply: "Freigabe erteilt, der Entwurf ist fertig.",
    notice:
      "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, benachrichtigen Sie bitte den Absender und löschen Sie die Nachricht.",
    quoted: "> Können Sie die Fassung prüfen?",
    reply: "Freigabe erteilt.",
  },
  en: {
    attribution: englishAttribution,
    change: "Please change the meeting to Friday.",
    example: "Here is the example text for the footer.",
    exampleReply: "Approved, the template is ready.",
    notice:
      "This email is confidential and intended only for the addressee. If you have received this email in error, please notify the sender and delete it.",
    quoted: "> Could you check the draft?",
    reply: "Approved.",
  },
  es: {
    attribution: englishAttribution,
    change: "Por favor, cambie la reunión al viernes.",
    example: "Aquí está el texto de ejemplo para el pie.",
    exampleReply: "Aprobado, la plantilla está lista.",
    notice:
      "Este mensaje es confidencial y está dirigido exclusivamente al destinatario. Si lo ha recibido por error, por favor notifique al remitente y elimínelo.",
    quoted: "> ¿Puede revisar el borrador?",
    reply: "Aprobado.",
  },
  fr: {
    attribution: "Le lundi, Alex a écrit :",
    change: "Veuillez modifier la réunion à vendredi.",
    example: "Voici le modèle pour le pied de page.",
    exampleReply: "Validé, le modèle est prêt.",
    notice:
      "Ce message est confidentiel et uniquement destiné au destinataire désigné. Si vous avez reçu ce message par erreur, veuillez en informer l'expéditeur et le supprimer.",
    quoted: "> Pouvez-vous vérifier la version ?",
    reply: "Validé.",
  },
  it: {
    attribution: englishAttribution,
    change: "Per favore, modificate la riunione a venerdì.",
    example: "Ecco il testo di esempio per il piè di pagina.",
    exampleReply: "Approvato, la bozza è pronta.",
    notice:
      "Questo messaggio è riservato ed è destinato esclusivamente al destinatario indicato. Se lo avete ricevuto per errore, per cortesia avvisate il mittente e cancellatelo.",
    quoted: "> Puoi controllare la bozza?",
    reply: "Approvato.",
  },
  nl: {
    attribution: englishAttribution,
    change: "Graag wijzigen naar vrijdag.",
    example: "Hier is de voorbeeldtekst voor de footer.",
    exampleReply: "Goedgekeurd, het sjabloon is klaar.",
    notice:
      "Dit bericht is vertrouwelijk en uitsluitend bestemd voor de geadresseerde. Indien u dit bericht ten onrechte heeft ontvangen, gelieve de afzender te verwittigen en het bericht te verwijderen.",
    quoted: "> Kun je de versie controleren?",
    reply: "Goedgekeurd.",
  },
  pl: {
    attribution: englishAttribution,
    change: "Proszę zmienić spotkanie na piątek.",
    example: "Oto przykładowy tekst do stopki.",
    exampleReply: "Zatwierdzone, szablon jest gotowy.",
    notice:
      "Niniejsza wiadomość jest poufna i przeznaczona wyłącznie dla adresata. Jeśli otrzymali ją Państwo przez pomyłkę, prosimy o niezwłoczne powiadomienie nadawcy i usunięcie wiadomości.",
    quoted: "> Czy możesz sprawdzić wersję?",
    reply: "Zatwierdzone.",
  },
  pt: {
    attribution: englishAttribution,
    change: "Por favor, altere a reunião para sexta-feira.",
    example: "Aqui está o texto de exemplo para o rodapé.",
    exampleReply: "Aprovado, o rascunho está pronto.",
    notice:
      "Esta mensagem é confidencial e destina-se exclusivamente ao destinatário. Se a recebeu por engano, por favor informe o remetente e apague-a.",
    quoted: "> Pode verificar a versão?",
    reply: "Aprovado.",
  },
};

const afterQuote = (
  language: Language,
  {
    above = [],
    below = [],
    code = "H",
    notice = replies[language].notice,
    quoted = replies[language].quoted,
    reply = replies[language].reply,
  }: {
    above?: readonly Row[];
    below?: readonly Row[];
    code?: Code;
    notice?: string;
    quoted?: string;
    reply?: string;
  } = {}
) =>
  [
    ["T", reply],
    "",
    ["Q", replies[language].attribution],
    ["Q", quoted],
    "",
    ...above,
    [code, "---"],
    [code, notice],
    ...below,
  ] satisfies Row[];

interface Review {
  request: string;
  statement: string;
}

const reviews: PerLanguage<Review> = {
  de: {
    request: "Bitte prüfen Sie den folgenden Firmenblock:",
    statement: "Meine Signatur ist neu.",
  },
  en: {
    request: "Please review the company block below:",
    statement: "My footer is new.",
  },
  es: {
    request: "Por favor, revise el bloque de empresa siguiente:",
    statement: "Mi firma es nueva.",
  },
  fr: {
    request: "Veuillez vérifier le bloc société ci-dessous :",
    statement: "Ma mention légale est nouvelle.",
  },
  it: {
    request: "Per favore, controlla il blocco aziendale seguente:",
    statement: "La mia firma è nuova.",
  },
  nl: {
    request: "Graag het bedrijfsblok hieronder controleren:",
    statement: "Mijn handtekening is nieuw.",
  },
  pl: {
    request: "Proszę sprawdzić poniższą stopkę firmy:",
    statement: "Mój podpis jest nowy.",
  },
  pt: {
    request: "Por favor, reveja o bloco da empresa abaixo:",
    statement: "A minha assinatura é nova.",
  },
};

const readToday: Partly<readonly Code[]> = {
  fr: ["M", "M", "M", "F", "F", "F"],
  pt: ["M", "M", "M", "M", "M", "M"],
};

const greetedTeams: PerLanguage<readonly [string, string]> = {
  de: ["Hallo Team", "Ihr Hallowell Team"],
  en: ["Hi team", "The Hillside team"],
  es: ["Hola equipo", "El equipo de Holamundo"],
  fr: ["Bonjour l'équipe", "L'équipe Chercheurs"],
  it: ["Ciao team", "Il team Ciaoveg"],
  nl: ["Hallo team", "Het Bestellingen team"],
  pl: ["Cześć zespole", "Zespół Witamina"],
  pt: ["Olá equipa", "A equipa Prezadinho"],
};

const allLanguages = Object.keys(frames).filter(
  (language): language is Language => Object.hasOwn(frames, language)
);

const inCard = (language: Language, rows: readonly Row[]) => [
  ...opening(language),
  ...card(language),
  ...rows,
];

const protective = (
  name: string,
  make: (language: Language) => {
    original: readonly Row[];
    counterexample: readonly Row[];
    scenario: readonly [string, string];
    from?: string;
    gap?: SectionCase["gap"];
  }
) =>
  allLanguages.flatMap((language) => {
    const {
      counterexample,
      from = sender,
      gap,
      original,
      scenario,
    } = make(language);

    return [
      kase(
        `${name}:${language}:original`,
        language,
        `${name}: ${scenario[0]}`,
        original,
        { from }
      ),
      kase(
        `${name}:${language}:counterexample`,
        language,
        `${name}: counterexample: ${scenario[1]}`,
        counterexample,
        gap ? { from, gap } : { from }
      ),
      ...(language === "de" || language === "fr"
        ? [
            kase(
              `${name}:${language}:invariant:crlf`,
              language,
              `${name}: invariant: CRLF line ends`,
              original,
              { ...crlf(original), from }
            ),
          ]
        : []),
    ];
  });

const protectiveCases = [
  ...protective("requestWord", (language) => ({
    counterexample: inCard(language, [["H", disclaimers[language]]]),
    original: inCard(language, [
      ["T", `${disclaimers[language]} ${requests[language]}`],
    ]),
    scenario: [
      "an unrelated request in the row of a notice keeps the row typed",
      "the request to notify the sender belongs to the notice, which stays hidden",
    ],
  })),
  ...allLanguages.map((language) =>
    kase(
      `requestWord:${language}:invariant:reordered`,
      language,
      "requestWord: invariant: the unrelated request before the notice",
      inCard(language, [
        ["T", `${requests[language]} ${disclaimers[language]}`],
      ])
    )
  ),
  ...allLanguages.map((language) =>
    kase(
      `noticeFraming:${language}:counterexample:below-card`,
      language,
      "noticeFraming: a typed please-note sentence below a card stays message",
      inCard(language, [["T", pleaseNoteSentences[language]]])
    )
  ),
  (() => {
    const notice = inCard("de", [
      [
        "S",
        "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Beachten Sie bitte, dass die Weitergabe an Dritte untersagt ist.",
      ],
    ]);

    return kase(
      "noticeFraming:de:invariant:reworded",
      "de",
      "noticeFraming: invariant: please after the note word and CRLF line ends",
      notice,
      { from: sender, ...crlf(notice) }
    );
  })(),
  ...protective("obligationWord", (language) => ({
    counterexample: inCard(language, [["H", dutyNotices[language]]]),
    original: inCard(language, ["", ["T", duties[language]]]),
    scenario: [
      "a duty below the card stays typed",
      "a duty to tell the sender inside a notice does not keep it visible",
    ],
  })),
  ...protective("correctionWord", (language) => ({
    counterexample: inCard(language, [
      ["H", `${disclaimers[language]} ${editBans[language]}`],
    ]),
    original: inCard(language, ["", ["T", corrections[language]]]),
    scenario: [
      "a correction below the card stays typed",
      "a ban on changes inside a notice does not keep it visible",
    ],
  })),
  ...protective("exampleFraming", (language) => ({
    counterexample: afterQuote(language, {
      reply: replies[language].exampleReply,
    }),
    original: afterQuote(language, {
      above: [["T", replies[language].example], ""],
      code: "M",
    }),
    scenario: [
      "a typed line that introduces an example keeps the notice after the quote visible",
      "a draft named in the reply above the quote does not keep the notice visible",
    ],
  })),
  ...protective("changeRequest", (language) => ({
    counterexample: afterQuote(language, {
      quoted: `> ${replies[language].change}`,
    }),
    original: afterQuote(language, {
      below: ["", ["T", replies[language].change]],
      code: "M",
    }),
    scenario: [
      "a change request below the notice after the quote keeps it visible",
      "a change request in the quoted mail does not keep the notice visible",
    ],
  })),
  ...allLanguages.map((language) =>
    kase(
      `changeRequest:${language}:invariant:same-row`,
      language,
      "changeRequest: invariant: the change request on the row of the notice",
      afterQuote(language, {
        code: "M",
        notice: `${replies[language].notice} ${replies[language].change}`,
      }).map((row) =>
        row !== "" && row[1].endsWith(replies[language].change)
          ? (["T", row[1]] as const)
          : row
      )
    )
  ),
  ...protective("reviewRequest", (language) => {
    const { address, company, register } = companies[language];
    const { closing, name } = frames[language];

    const cardRows = [
      closing,
      name,
      frames[language].phone,
      company,
      address,
      register,
    ];

    const statement = [
      ["M", frames[language].greeting],
      "",
      ["T", reviews[language].statement],
      "",
    ] satisfies Row[];

    const unread = language === "fr" || language === "pt";

    return {
      counterexample: [
        ...statement,
        ...cardRows.map(
          (row, at) =>
            [unread ? (readToday[language]?.[at] ?? "M") : "S", row] as const
        ),
      ],
      gap: unread
        ? {
            note: "this company card with its register row is not read as a card in this language yet",
            wanted: ["M", "T", ...cardRows.map(() => "S" as const)],
          }
        : undefined,
      original: [
        ["M", frames[language].greeting],
        "",
        ["T", reviews[language].request],
        "",
        ["M", company],
        ["M", address],
        ["M", register],
        "",
        ["*", closing],
        ["*", name],
      ],
      scenario: [
        "a request to review the company block above it keeps the block visible",
        "the word in a statement above a signed card does not keep the card visible",
      ],
    };
  }),
  ...protective("salutation", (language) => {
    const [greeting, team] = greetedTeams[language];

    return {
      counterexample: [
        ["M", companies[language].subject],
        "",
        ["M", companies[language].update],
        "",
        ["S", frames[language].closing],
        ["S", team],
      ],
      from: service,
      original: [
        ["M", greeting],
        "",
        ["T", frames[language].typed],
        "",
        ["*", frames[language].closing],
        ["*", frames[language].name],
      ],
      scenario: [
        "a greeting to a team opens the mail and is not a team sign-off",
        "a team whose name only starts like a greeting signs a notification",
      ],
    };
  }),
];

const findingCases = [
  kase(
    "confidentiality:pl:original:declined-form",
    "pl",
    "confidentiality: a Polish notice that says confidential only in a declined form, „poufną”, is a signature",
    inCard("pl", [
      [
        "H",
        "Niniejszą wiadomość należy traktować jako poufną. Jeśli otrzymali ją Państwo przez pomyłkę, prosimy o powiadomienie nadawcy i usunięcie wiadomości.",
      ],
    ])
  ),
  kase(
    "confidentiality:pl:counterexample:longer-word",
    "pl",
    "confidentiality: „niepoufną” only holds the word and keeps a typed row below the card visible",
    inCard("pl", [
      [
        "T",
        "Niniejszą wiadomość można traktować jako niepoufną. Jeśli trafiła przez pomyłkę do innej osoby, nic się nie stało.",
      ],
    ])
  ),
  kase(
    "misdelivery:nl:original:after-quote",
    "nl",
    "misdelivery: a Dutch notice received „ten onrechte” after a quote is hidden",
    afterQuote("nl")
  ),
  kase(
    "prohibition:de:original:unlawful",
    "de",
    "prohibition: a notice that calls forwarding widerrechtlich joins the card",
    inCard("de", [
      [
        "H",
        "Diese Mitteilung und alle Anlagen sind vertraulich und nur für den Adressaten bestimmt. Wenn Sie nicht der richtige Adressat sind, beachten Sie bitte, dass Weitergabe, Veröffentlichung oder Kopieren dieser Nachricht widerrechtlich ist. Vielen Dank.",
      ],
    ])
  ),
  kase(
    "prohibition:de:invariant:unlawful-crlf",
    "de",
    "prohibition: invariant: the same unlawful notice with CRLF line ends",
    inCard("de", [
      [
        "H",
        "Diese Mitteilung und alle Anlagen sind vertraulich und nur für den Adressaten bestimmt. Wenn Sie nicht der richtige Adressat sind, beachten Sie bitte, dass Weitergabe, Veröffentlichung oder Kopieren dieser Nachricht widerrechtlich ist. Vielen Dank.",
      ],
    ]),
    {
      ...crlf(
        inCard("de", [
          [
            "H",
            "Diese Mitteilung und alle Anlagen sind vertraulich und nur für den Adressaten bestimmt. Wenn Sie nicht der richtige Adressat sind, beachten Sie bitte, dass Weitergabe, Veröffentlichung oder Kopieren dieser Nachricht widerrechtlich ist. Vielen Dank.",
          ],
        ])
      ),
    }
  ),
  kase(
    "prohibition:en:counterexample:privileged-request",
    "en",
    "prohibition: a request about a privileged document keeps the notice row typed",
    inCard("en", [
      [
        "T",
        "This email is confidential and intended only for the addressee. If you have received it in error, please notify the sender. Please send the privileged document to Alice.",
      ],
    ])
  ),
  kase(
    "prohibition:de:counterexample:typed-notice",
    "de",
    "prohibition: a typed prohibition sentence without notice evidence stays message",
    inCard("de", [
      [
        "T",
        "Bitte leiten Sie die Unterlagen nicht weiter, bevor wir telefoniert haben.",
      ],
    ])
  ),
  kase(
    "misdeliveryAction:de:original:notify-us",
    "de",
    "misdeliveryAction: a German notice that asks us to inform the writer joins the card",
    inCard("de", [
      [
        "H",
        "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, informieren Sie uns bitte.",
      ],
    ])
  ),
  kase(
    "misdeliveryAction:de:invariant:verstaendigen",
    "de",
    "misdeliveryAction: invariant: another verb asking us to be told joins the card",
    inCard("de", [
      [
        "H",
        "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, verständigen Sie uns bitte.",
      ],
    ])
  ),
  kase(
    "misdeliveryAction:de:counterexample:notify-us-typed",
    "de",
    "misdeliveryAction: a typed request to inform us without notice evidence stays message",
    inCard("de", [
      ["T", "Bitte verständigen Sie uns, sobald der Termin steht."],
    ])
  ),
  kase(
    "misdelivery:nl:counterexample:typed",
    "nl",
    "misdelivery: „ten onrechte” in a typed sentence above the card stays typed",
    inCard("nl", []).map((row) =>
      row !== "" && row[0] === "T"
        ? ([
            "T",
            "Het pakket is ten onrechte bij de buren afgeleverd.",
          ] as const)
        : row
    )
  ),
  kase(
    "noticeFraming:en:counterexample:please-notice-below-card",
    "en",
    "noticeFraming: the new please-notice framing in a typed sentence below a card stays message",
    inCard("en", [
      ["T", "Please notice that the meeting on Friday is cancelled."],
    ])
  ),
];

const generatedNotices: PerLanguage<string> = {
  de: "Dies ist eine automatisch generierte Benachrichtigung. Bitte antworten Sie nicht auf diese E-Mail.",
  en: "This is an automatically generated notification of rating update. Please do not reply to this email.",
  es: "Esta es una notificación generada automáticamente. Por favor, no responda a este correo.",
  fr: "Ceci est une notification générée automatiquement. Merci de ne pas répondre à ce courriel.",
  it: "Questa è una notifica generata automaticamente. Si prega di non rispondere a questa e-mail.",
  nl: "Dit is een automatisch gegenereerde melding. Gelieve niet op deze e-mail te antwoorden.",
  pl: "To jest automatycznie wygenerowane powiadomienie. Prosimy nie odpowiadać na tę wiadomość.",
  pt: "Esta é uma notificação gerada automaticamente. Por favor, não responda a este e-mail.",
};

const generatedSentences = (text: string) =>
  text.split(/(?<=\.)\s+(?=\p{Lu})/u);

const generatedNoticeCases: readonly SectionCase[] = [
  ...allLanguages.flatMap((language) => {
    const sentences = generatedSentences(generatedNotices[language]);

    const { from, rows } = placed(language, {
      placement: "notification",
      rows: sentences,
    });

    return [
      kase(
        `automatedNotice:${language}:original:generated`,
        language,
        "automatedNotice: an automatically generated notification with a no-reply request joins the footer",
        rows,
        { from }
      ),
      kase(
        `automatedNotice:${language}:counterexample:generated-typed`,
        language,
        "automatedNotice: the automatically generated notice wording in a typed sentence stays typed",
        [
          ...opening(language, [
            "T",
            frames[language].quote(generatedNotices[language]),
          ]),
          ["*", frames[language].closing],
          ["*", frames[language].name],
        ],
        { from: sender }
      ),
    ];
  }),
  ...(() => {
    const language = "en";

    const { from, rows } = placed(
      language,
      {
        placement: "notification",
        rows: generatedSentences(generatedNotices[language]),
      },
      true
    );

    return [
      kase(
        `automatedNotice:${language}:invariant:generated-blank`,
        language,
        "automatedNotice: invariant: an extra blank line above the generated notice",
        rows,
        { from }
      ),
      kase(
        `automatedNotice:${language}:invariant:generated-crlf`,
        language,
        "automatedNotice: invariant: the generated notice with CRLF line ends",
        rows,
        { ...crlf(rows), from }
      ),
    ];
  })(),
];

const unmonitoredNotices: PerLanguage<string> = {
  de: "Diese E-Mail-Adresse kann keine Antworten empfangen. Antworten auf diese E-Mail werden nicht gelesen.",
  en: "This mailbox is not monitored. Replies to this address are not read.",
  es: "Esta dirección de correo electrónico no puede recibir respuestas. Las respuestas a este correo electrónico no se leen.",
  fr: "Cette adresse e-mail ne peut pas recevoir de réponses. Les réponses à cet e-mail ne sont pas lues.",
  it: "Questo indirizzo e-mail non può ricevere risposte. Le risposte a questa e-mail non vengono lette.",
  nl: "Dit e-mailadres kan geen antwoorden ontvangen. Antwoorden op deze e-mail worden niet gelezen.",
  pl: "Ten adres e-mail nie może odbierać odpowiedzi. Odpowiedzi na ten e-mail nie są czytane.",
  pt: "Este endereço de e-mail não pode receber respostas. As respostas a este e-mail não são lidas.",
};

const unmonitoredNoticeCases: readonly SectionCase[] = [
  ...allLanguages.flatMap((language) => {
    const sentences = generatedSentences(unmonitoredNotices[language]);

    const { from, rows } = placed(language, {
      placement: "notification",
      rows: sentences,
    });

    return [
      kase(
        `automatedNotice:${language}:original:unmonitored`,
        language,
        "automatedNotice: an unmonitored-mailbox notice at the end of a notification joins the footer",
        rows,
        { from }
      ),
      kase(
        `automatedNotice:${language}:counterexample:unmonitored-typed`,
        language,
        "automatedNotice: unmonitored-mailbox wording in a typed sentence stays typed",
        [
          ...opening(language, [
            "T",
            frames[language].quote(unmonitoredNotices[language]),
          ]),
          ["*", frames[language].closing],
          ["*", frames[language].name],
        ],
        { from: sender }
      ),
    ];
  }),
  ...(() => {
    const language = "en";

    const { from, rows } = placed(
      language,
      {
        placement: "notification",
        rows: generatedSentences(unmonitoredNotices[language]),
      },
      true
    );

    return [
      kase(
        `automatedNotice:${language}:invariant:unmonitored-blank`,
        language,
        "automatedNotice: invariant: an extra blank line above the unmonitored notice",
        rows,
        { from }
      ),
      kase(
        `automatedNotice:${language}:invariant:unmonitored-crlf`,
        language,
        "automatedNotice: invariant: the unmonitored notice with CRLF line ends",
        rows,
        { ...crlf(rows), from }
      ),
    ];
  })(),
  kase(
    "noReplyRequest:en:original:unmonitored",
    "en",
    "noReplyRequest: an unmonitored-mailbox notice joins the footer",
    placed("en", {
      placement: "notification",
      rows: generatedSentences(unmonitoredNotices.en),
    }).rows,
    { from: service }
  ),
  kase(
    "noReplyRequest:en:counterexample:unmonitored-typed",
    "en",
    "noReplyRequest: unmonitored-mailbox wording in a typed sentence stays typed",
    [
      ...opening("en", ["T", frames.en.quote(unmonitoredNotices.en)]),
      ["*", frames.en.closing],
      ["*", frames.en.name],
    ],
    { from: sender }
  ),
];

export const cases: readonly SectionCase[] = [
  ...conceptTable.flatMap(conceptCases),
  ...protectiveCases,
  ...findingCases,
  ...generatedNoticeCases,
  ...unmonitoredNoticeCases,
];
