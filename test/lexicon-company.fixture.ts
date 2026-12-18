import { codesOf } from "./sections.test-utils.ts";
import type { Code, Row, SectionCase } from "./sections.test-utils.ts";

type Language = "de" | "en" | "es" | "fr" | "it" | "nl" | "pl" | "pt";

interface Sender {
  closing: string;
  company: string;
  domain: string;
  intro: string;
  name: string;
  phone: string;
  place: string;
  street: string;
}

interface Sample {
  row: string;
  prose: string;
}

type Samples = Partial<Record<Language, Sample>>;

const senders: Record<Language, Sender> = {
  de: {
    closing: "Viele Grüße",
    company: "Nordlicht Systeme GmbH",
    domain: "nordlicht.example",
    intro: "Die Unterlagen schicke ich Ihnen morgen zu.",
    name: "Mira Beispiel",
    phone: "Tel. +49 30 5550101",
    place: "12345 Teststadt",
    street: "Mühlweg 7",
  },
  en: {
    closing: "Kind regards",
    company: "Northlight Systems Ltd",
    domain: "northlight.example",
    intro: "I will send you the documents tomorrow.",
    name: "Mira Example",
    phone: "Tel. +44 20 7946 0101",
    place: "Northport NP1 2AB",
    street: "7 Mill Lane",
  },
  es: {
    closing: "Saludos cordiales",
    company: "Luz Norte S.L.",
    domain: "luznorte.example",
    intro: "Le envío los documentos mañana.",
    name: "Mira Ejemplo",
    phone: "Tel. +34 910 555 101",
    place: "28000 Villanueva",
    street: "Calle del Molino 7",
  },
  fr: {
    closing: "Cordialement",
    company: "Nordlumière SARL",
    domain: "nordlumiere.example",
    intro: "Je vous envoie les documents demain.",
    name: "Mira Exemple",
    phone: "Tél. +33 1 55 50 01 01",
    place: "75000 Villenouvelle",
    street: "7 rue du Moulin",
  },
  it: {
    closing: "Cordiali saluti",
    company: "Luce Nord S.r.l.",
    domain: "lucenord.example",
    intro: "Le invio i documenti domani.",
    name: "Mira Esempio",
    phone: "Tel. +39 02 5550 101",
    place: "20100 Villanova",
    street: "Via del Mulino 7",
  },
  nl: {
    closing: "Met vriendelijke groet",
    company: "Noorderlicht Systemen B.V.",
    domain: "noorderlicht.example",
    intro: "Ik stuur u de documenten morgen.",
    name: "Mira Voorbeeld",
    phone: "Tel. +31 20 555 0101",
    place: "1234 AB Nieuwdorp",
    street: "Molenweg 7",
  },
  pl: {
    closing: "Pozdrawiam",
    company: "Zorza Systemy sp. z o.o.",
    domain: "zorza.example",
    intro: "Dokumenty wyślę jutro.",
    name: "Mira Przykład",
    phone: "Tel. +48 22 555 01 01",
    place: "00-001 Nowowieś",
    street: "ul. Młyńska 7",
  },
  pt: {
    closing: "Com os melhores cumprimentos",
    company: "Luz Norte Lda.",
    domain: "luznorte.example",
    intro: "Envio-lhe os documentos amanhã.",
    name: "Mira Exemplo",
    phone: "Tel. +351 21 555 0101",
    place: "1000-001 Vilanova",
    street: "Rua do Moinho 7",
  },
};

const footerSamples = {
  bankLabel: {
    de: {
      prose: "Die Bank hat die Überweisung noch nicht ausgeführt.",
      row: "Bank: Teststädter Bank, IBAN DE12 3456 7890 1234 5678 90",
    },
    en: {
      prose: "The bank has not made the transfer yet.",
      row: "Bank: Northport Bank, Sort code 12-34-56, Account 12345678",
    },
    es: {
      prose: "El banco todavía no ha hecho la transferencia.",
      row: "Banco: Banco de Villanueva, IBAN ES12 3456 7890 1234 5678 9012",
    },
    fr: {
      prose: "La banque n'a pas encore fait le virement.",
      row: "Banque : Banque de Villenouvelle, IBAN FR76 1234 5678 9012 3456 7890 123",
    },
    it: {
      prose: "La banca non ha ancora eseguito il bonifico.",
      row: "Banca: Banca di Villanova, IBAN IT60 X054 2811 1010 0000 0123 456",
    },
    nl: {
      prose: "De rekening van het project is nog niet betaald.",
      row: "Rekening: NL12 BANK 0123 4567 89",
    },
    pl: {
      prose: "Konto projektu jeszcze nie zostało opłacone.",
      row: "Konto: 12 3456 7890 1234 5678 9012 3456",
    },
    pt: {
      prose: "O banco ainda não fez a transferência.",
      row: "Banco: Banco de Vilanova, IBAN PT50 0002 0123 1234 5678 9015 4",
    },
  },
  companyHeading: {
    de: {
      prose: "Die Angaben zum Unternehmen im Formular sind veraltet.",
      row: "Pflichtangaben\nAmtsgericht Teststadt, HRB 12345",
    },
    en: {
      prose: "The company details in the form are out of date.",
      row: "Company information\nRegistered in England and Wales No. 01234567",
    },
    es: {
      prose: "Los datos de la empresa en el formulario están mal.",
      row: "Datos de la empresa\nCIF: B12345678",
    },
    fr: {
      prose: "Les mentions obligatoires du devis sont incomplètes.",
      row: "Mentions obligatoires\nRCS Villenouvelle 123 456 789",
    },
    it: {
      prose: "I dati societari nel modulo sono sbagliati.",
      row: "Dati societari\nPartita IVA: IT01234567890",
    },
    nl: {
      prose: "De bedrijfsgegevens in het formulier kloppen niet.",
      row: "Bedrijfsgegevens\nKvK 12345678",
    },
    pl: {
      prose: "Dane firmy w formularzu są nieaktualne.",
      row: "Dane firmy\nKRS 0000123456",
    },
    pt: {
      prose: "Os dados da empresa no formulário estão errados.",
      row: "Dados da empresa\nNIF: 501234567",
    },
  },
  countryName: {
    de: {
      prose: "Nächste Woche bin ich in Österreich unterwegs.",
      row: "12345 Teststadt, Deutschland",
    },
    en: {
      prose: "Next week I am travelling in Austria.",
      row: "12345 Teststadt, Germany",
    },
    es: {
      prose: "La semana que viene estoy de viaje por Austria.",
      row: "12345 Teststadt, Alemania",
    },
    fr: {
      prose: "La semaine prochaine je suis en Suisse.",
      row: "12345 Teststadt, Allemagne",
    },
    it: {
      prose: "La settimana prossima sono in Svizzera.",
      row: "12345 Teststadt, Germania",
    },
    nl: {
      prose: "Volgende week ben ik in Oostenrijk.",
      row: "12345 Teststadt, Duitsland",
    },
    pl: {
      prose: "W przyszłym tygodniu jestem w Austria Center na targach.",
      row: "12345 Teststadt, Niemcy",
    },
    pt: {
      prose: "Na próxima semana estou na Suíça.",
      row: "12345 Teststadt, Alemanha",
    },
  },
  legalForm: {
    de: {
      prose:
        "Die GmbH wird erst im März gegründet, bis dahin bleibt alles wie besprochen.",
      row: "",
    },
    en: {
      prose:
        "The Ltd is only set up in March, until then everything stays as agreed.",
      row: "",
    },
    es: {
      prose: "La S.L. se constituye en marzo, hasta entonces todo sigue igual.",
      row: "",
    },
    fr: {
      prose: "La SARL ne sera créée qu'en mars, d'ici là rien ne change.",
      row: "",
    },
    it: {
      prose:
        "La S.r.l. viene costituita solo a marzo, fino ad allora resta tutto uguale.",
      row: "",
    },
    nl: {
      prose: "De B.V. wordt pas in maart opgericht, tot dan blijft alles zo.",
      row: "",
    },
    pl: {
      prose:
        "Sp. z o.o. powstanie dopiero w marcu, do tego czasu nic się nie zmienia.",
      row: "",
    },
    pt: {
      prose: "A lda ainda não foi constituída, a LDA nova só abre em março.",
      row: "",
    },
  },
  legalFormName: {
    de: {
      prose:
        "Wir gründen im Herbst eine Kommanditgesellschaft für das Projekt.",
      row: "Kommanditgesellschaft mit Sitz in Teststadt, Amtsgericht Teststadt HRA 1234",
    },
    en: {
      prose: "We plan to set up a limited liability company in the autumn.",
      row: "Limited liability company registered in England No. 01234567",
    },
    es: {
      prose: "Vamos a crear una sociedad limitada en otoño.",
      row: "Sociedad limitada inscrita en el Registro Mercantil de Villanueva",
    },
    fr: {
      prose: "Nous créons une société anonyme cet automne.",
      row: "Société à responsabilité limitée au capital de 10 000 €",
    },
    it: {
      prose: "Fonderemo una società per azioni in autunno.",
      row: "Società a responsabilità limitata, capitale sociale 10.000 €",
    },
    nl: {
      prose: "We richten in de herfst een besloten vennootschap op.",
      row: "Besloten vennootschap, KvK 12345678",
    },
    pl: {
      prose:
        "Jesienią założymy spółkę akcyjną, a nie spółka akcyjna z zagranicy.",
      row: "Spółka z ograniczoną odpowiedzialnością, KRS 0000123456",
    },
    pt: {
      prose: "Vamos criar uma sociedade por quotas no outono.",
      row: "Sociedade por quotas, NIPC 501234567",
    },
  },
  officeLabel: {
    de: {
      prose: "Das Büro ist heute geschlossen, ich arbeite von zu Hause.",
      row: "Niederlassung\nBahnhofstraße 3\n54321 Nebenstadt",
    },
    en: {
      prose: "The office is closed today, I am working from home.",
      row: "Branch\n3 Station Road\nSouthport SP2 3CD",
    },
    es: {
      prose: "La oficina está cerrada hoy, trabajo desde casa.",
      row: "Oficina\nCalle de la Estación 3\n41000 Villaverde",
    },
    fr: {
      prose: "Le bureau est fermé aujourd'hui, je travaille de chez moi.",
      row: "Agence\n3 rue de la Gare\n69000 Villeneuve",
    },
    it: {
      prose: "L'ufficio oggi è chiuso, lavoro da casa.",
      row: "Ufficio\nVia della Stazione 3\n10100 Villafranca",
    },
    nl: {
      prose: "Het kantoor is vandaag dicht, ik werk thuis.",
      row: "Vestiging\nStationsweg 3\n5678 CD Oudedorp",
    },
    pl: {
      prose: "Biuro jest dziś zamknięte, pracuję z domu.",
      row: "Oddział\nul. Dworcowa 3\n30-001 Starowieś",
    },
    pt: {
      prose: "O escritório está fechado hoje, trabalho de casa.",
      row: "Escritório\nRua da Estação 3\n4000-001 Vilaverde",
    },
  },
  officerAuthority: {
    de: {
      prose:
        "Ich bin für das Projekt nicht vertretungsberechtigt, das klärt Jonas.",
      row: "Geschäftsführer: Mira Beispiel, Jonas Muster (jeweils einzelvertretungsberechtigt)",
    },
    en: {
      prose: "We signed the contract jointly last week.",
      row: "Directors: Mira Example, Jonas Sample (authorised jointly)",
    },
    es: {
      prose: "Firmamos el contrato de forma mancomunada la semana pasada.",
      row: "Administradores: Mira Ejemplo, Jonas Muestra (mancomunados)",
    },
    fr: {
      prose: "Nous avons signé le contrat conjointement la semaine dernière.",
      row: "Gérants : Mira Exemple, Jonas Modèle (conjointement)",
    },
    it: {
      prose: "Abbiamo firmato il contratto congiuntamente la settimana scorsa.",
      row: "Amministratori: Mira Esempio, Jonas Modello (congiuntamente)",
    },
    nl: {
      prose: "We hebben het contract vorige week gezamenlijk getekend.",
      row: "Bestuurders: Mira Voorbeeld, Jonas Model (gezamenlijk)",
    },
    pl: {
      prose: "Umowę podpisaliśmy łącznie w zeszłym tygodniu.",
      row: "Zarząd: Mira Przykład, Jonas Wzór (łącznie)",
    },
    pt: {
      prose: "Assinámos o contrato conjuntamente na semana passada.",
      row: "Gerentes: Mira Exemplo, Jonas Modelo (conjuntamente)",
    },
  },
  officerLabel: {
    de: {
      prose: "Der Geschäftsführer ist bis Freitag im Urlaub.",
      row: "Geschäftsführer: Mira Beispiel, Jonas Muster",
    },
    en: {
      prose: "Our managing director is on holiday until Friday.",
      row: "Managing Director: Mira Example",
    },
    es: {
      prose: "El administrador único está de vacaciones hasta el viernes.",
      row: "Administrador único: Mira Ejemplo",
    },
    fr: {
      prose: "Le gérant est en congé jusqu'à vendredi.",
      row: "Gérant : Mira Exemple",
    },
    it: {
      prose: "L'amministratore delegato è in ferie fino a venerdì.",
      row: "Amministratore delegato: Mira Esempio",
    },
    nl: {
      prose: "De bestuurder is tot vrijdag op vakantie.",
      row: "Bestuurder: Mira Voorbeeld",
    },
    pl: {
      prose: "Prezes zarządu jest na urlopie do piątku.",
      row: "Prezes zarządu: Mira Przykład",
    },
    pt: {
      prose: "A gerência está de férias até sexta-feira.",
      row: "Gerência: Mira Exemplo",
    },
  },
  postBox: {
    de: {
      prose: "Das Postfach leere ich erst am Montag.",
      row: "Postfach 12 34, 12345 Teststadt",
    },
    en: {
      prose: "I will check the PO box on Monday.",
      row: "PO Box 123, Northport NP1 2AB",
    },
    es: {
      prose: "Reviso el apartado de correos el lunes.",
      row: "Apartado 123, 28000 Villanueva",
    },
    fr: {
      prose: "Je relève la BP lundi.",
      row: "BP 123, 75000 Villenouvelle",
    },
    it: {
      prose: "Controllo la casella postale lunedì.",
      row: "Casella postale 123, 20100 Villanova",
    },
    nl: {
      prose: "Ik leeg de postbus maandag.",
      row: "Postbus 123, 1234 AB Nieuwdorp",
    },
    pl: {
      prose: "Skrytka pocztowa jest pusta, sprawdzę w poniedziałek.",
      row: "Skrytka pocztowa 123, 00-001 Nowowieś",
    },
    pt: {
      prose: "Vejo o apartado na segunda-feira.",
      row: "Apartado 123, 1000-001 Vilanova",
    },
  },
  registerCode: {
    de: {
      prose: "Bitte tragen Sie die HRB-Nummer im Formular ein.",
      row: "HRB 12345",
    },
    en: {
      prose: "Please enter your ABN in the form before Friday.",
      row: "ABN 12 345 678 901",
    },
    fr: {
      prose: "Merci d'indiquer votre SIRET dans le formulaire.",
      row: "RCS Villenouvelle 123 456 789",
    },
    it: {
      prose: "Per favore indichi il numero REA nel modulo.",
      row: "REA VN-123456",
    },
    nl: {
      prose: "Wilt u uw KvK-nummer in het formulier invullen?",
      row: "KvK-nummer 12345678",
    },
    pl: {
      prose: "Proszę wpisać numer KRS w formularzu.",
      row: "KRS 0000123456",
    },
  },
  registerCourt: {
    de: {
      prose: "Das Amtsgericht hat den Termin auf Freitag verschoben.",
      row: "Amtsgericht Teststadt, HRB 12345",
    },
    en: {
      prose: "The register court asked us for two more documents.",
      row: "Court of registration: Northport, company number 01234567",
    },
    fr: {
      prose: "Le tribunal de commerce nous a demandé deux documents.",
      row: "Tribunal de commerce de Villenouvelle, RCS 123 456 789",
    },
    pl: {
      prose: "Sąd rejonowy poprosił nas o dwa dokumenty.",
      row: "Sąd Rejonowy w Nowowsi, KRS 0000123456",
    },
  },
  registerJurisdiction: {
    en: {
      prose:
        "We are travelling to Scotland and Wales next week for the workshop.",
      row: "Registered in England and Wales No. 01234567",
    },
  },
  registerNumberLabel: {
    de: {
      prose: "Die Registernummer hat sich nicht geändert, das passt so.",
      row: "Registernummer: HRB 12345",
    },
    en: {
      prose: "Could you send me your company number so I can file the form?",
      row: "Company number: 01234567",
    },
    es: {
      prose: "¿Me puede enviar su número de registro?",
      row: "Número de registro: B-12345678",
    },
    fr: {
      prose: "Pouvez-vous m'envoyer votre numéro d'immatriculation ?",
      row: "Numéro d'immatriculation : 123 456 789",
    },
    it: {
      prose: "Mi può inviare il numero di iscrizione?",
      row: "Numero di iscrizione: 01234567890",
    },
    nl: {
      prose: "Kunt u mij uw inschrijvingsnummer sturen?",
      row: "Inschrijvingsnummer: 12345678",
    },
    pl: {
      prose: "Czy może Pan przesłać numer KRS?",
      row: "Numer KRS: 0000123456",
    },
    pt: {
      prose: "Pode enviar-me o número de matrícula?",
      row: "Número de matrícula: 501234567",
    },
  },
  registerTerm: {
    de: {
      prose:
        "Den Auszug aus dem Handelsregister reiche ich nächste Woche nach.",
      row: "Handelsregister: Amtsgericht Teststadt, HRB 12345",
    },
    en: {
      prose:
        "We are still waiting for Companies House to confirm the new name.",
      row: "Companies House number 01234567",
    },
    es: {
      prose: "El registro mercantil todavía no ha contestado.",
      row: "Registro Mercantil de Villanueva, tomo 1234, folio 56",
    },
    fr: {
      prose: "Le registre du commerce n'a pas encore répondu.",
      row: "Registre du commerce et des sociétés de Villenouvelle 123 456 789",
    },
    it: {
      prose: "Il registro delle imprese non ha ancora risposto.",
      row: "Registro delle Imprese di Villanova n. 01234567890",
    },
    nl: {
      prose: "De Kamer van Koophandel heeft nog niet gereageerd.",
      row: "Kamer van Koophandel 12345678",
    },
    pl: {
      prose: "Krajowy rejestr sądowy jeszcze nie odpowiedział.",
      row: "Krajowy Rejestr Sądowy 0000123456",
    },
    pt: {
      prose: "O registo comercial ainda não respondeu.",
      row: "Conservatória do Registo Comercial de Vilanova, n.º 501234567",
    },
  },
  registerWord: {
    de: {
      prose: "Das Register der Teilnehmer schicke ich morgen.",
      row: "Register: Amtsgericht Teststadt HRB 12345",
    },
    en: {
      prose: "Please register for the workshop by Friday.",
      row: "Register: Companies House 01234567",
    },
    es: {
      prose: "El registro de asistentes está actualizado.",
      row: "Registro: Registro Mercantil de Villanueva 12345",
    },
    fr: {
      prose: "Le registre des présences est à jour.",
      row: "Registre : RCS Villenouvelle 123 456 789",
    },
    it: {
      prose: "Il registro delle presenze è aggiornato.",
      row: "Registro: Imprese Villanova 01234567890",
    },
    nl: {
      prose: "Het register van deelnemers is bijgewerkt.",
      row: "Register: KvK 12345678",
    },
    pl: {
      prose: "Rejestr uczestników jest aktualny.",
      row: "Rejestr: KRS 0000123456",
    },
    pt: {
      prose: "O registo de presenças está atualizado.",
      row: "Registo: Conservatória de Vilanova 501234567",
    },
  },
  registeredOffice: {
    de: {
      prose: "Der Sitz der Gesellschaft zieht im Sommer nach Teststadt um.",
      row: "Sitz der Gesellschaft: Teststadt",
    },
    en: {
      prose: "Our registered office moves to Northport in the summer.",
      row: "Registered office: 7 Mill Lane, Northport NP1 2AB",
    },
    es: {
      prose: "Nuestro domicilio social cambia en verano.",
      row: "Domicilio social: Calle del Molino 7, 28000 Villanueva",
    },
    fr: {
      prose: "Notre siège social déménage cet été.",
      row: "Siège social : 7 rue du Moulin, 75000 Villenouvelle",
    },
    it: {
      prose: "La nostra sede legale si trasferisce in estate.",
      row: "Sede legale: Via del Mulino 7, 20100 Villanova",
    },
    nl: {
      prose: "Onze statutaire zetel verhuist deze zomer.",
      row: "Statutaire zetel: Nieuwdorp",
    },
    pl: {
      prose: "Nasza siedziba zmienia się latem.",
      row: "Siedziba: ul. Młyńska 7, 00-001 Nowowieś",
    },
    pt: {
      prose: "A nossa sede social muda no verão.",
      row: "Sede social: Rua do Moinho 7, 1000-001 Vilanova",
    },
  },
  registrationLink: {
    en: {
      prose: "We can meet with the company team under the new plan.",
      row: "Registered with Companies House under company number 01234567",
    },
  },
  registrationSentence: {
    de: {
      prose: "Die Marke ist seit gestern eingetragen, danke für die Hilfe.",
      row: "Eingetragen im Handelsregister des Amtsgerichts Teststadt unter HRB 12345",
    },
    en: {
      prose: "Your new address is registered now, thanks for the help.",
      row: "Incorporated in England and Wales, company number 01234567",
    },
    es: {
      prose: "Su nueva dirección está registrada, gracias.",
      row: "Inscrita en el Registro Mercantil de Villanueva, tomo 1234, hoja 56789",
    },
    fr: {
      prose: "Votre nouvelle adresse est enregistrée, merci.",
      row: "Immatriculée au RCS de Villenouvelle sous le numéro 123 456 789",
    },
    it: {
      prose: "Il suo nuovo indirizzo è registrato, grazie.",
      row: "Iscritta al Registro delle Imprese di Villanova n. 01234567890",
    },
    nl: {
      prose: "Uw nieuwe adres is ingeschreven, dank u.",
      row: "Ingeschreven bij de KvK onder nummer 12345678",
    },
    pl: {
      prose: "Pana nowy adres jest zarejestrowany, dziękuję.",
      row: "Zarejestrowana w KRS pod numerem 0000123456",
    },
    pt: {
      prose: "A sua nova morada está registada, obrigado.",
      row: "Matriculada na Conservatória do Registo Comercial de Vilanova sob o n.º 501234567",
    },
  },
  roleMailbox: {
    de: {
      prose: "Der Vertrieb meldet sich morgen bei Ihnen.",
      row: "vertrieb@nordlicht.example",
    },
    en: {
      prose: "Sales will get back to you tomorrow.",
      row: "sales@northlight.example",
    },
    es: {
      prose: "El equipo de ventas le contestará mañana.",
      row: "ventas@luznorte.example",
    },
    fr: {
      prose: "Le service commercial vous répond demain.",
      row: "commercial@nordlumiere.example",
    },
    it: {
      prose: "L'ufficio vendite le risponderà domani.",
      row: "vendite@lucenord.example",
    },
    nl: {
      prose: "De afdeling verkoop belt u morgen.",
      row: "verkoop@noorderlicht.example",
    },
    pl: {
      prose: "Biuro odpowie jutro.",
      row: "biuro@zorza.example",
    },
    pt: {
      prose: "O departamento de vendas responde amanhã.",
      row: "vendas@luznorte.example",
    },
  },
  shareCapital: {
    de: {
      prose: "Das Stammkapital erhöhen wir erst im nächsten Jahr.",
      row: "Stammkapital: 25.000 EUR",
    },
    en: {
      prose: "We will raise the share capital next year.",
      row: "Share capital: GBP 100,000",
    },
    es: {
      prose: "Aumentaremos el capital social el año que viene.",
      row: "Capital social: 3.000 €",
    },
    fr: {
      prose: "Nous augmenterons le capital social l'année prochaine.",
      row: "SARL au capital de 10 000 €",
    },
    it: {
      prose: "Aumenteremo il capitale sociale l'anno prossimo.",
      row: "Capitale sociale: 10.000 € i.v.",
    },
    nl: {
      prose: "We verhogen het geplaatst kapitaal volgend jaar.",
      row: "Geplaatst kapitaal: € 18.000",
    },
    pl: {
      prose: "Kapitał zakładowy podniesiemy w przyszłym roku.",
      row: "Kapitał zakładowy: 5 000 zł",
    },
    pt: {
      prose: "Vamos aumentar o capital social no próximo ano.",
      row: "Capital social: 5.000 €",
    },
  },
  taxIdLabel: {
    de: {
      prose: "Die USt-IdNr. fehlt noch auf der Rechnung, bitte ergänzen.",
      row: "USt-IdNr.: DE123456789",
    },
    en: {
      prose: "The VAT number is missing on the invoice, please add it.",
      row: "VAT No.: GB123456789",
    },
    es: {
      prose: "Falta el CIF en la factura, por favor añádalo.",
      row: "CIF: B12345678",
    },
    fr: {
      prose: "Le numéro de TVA manque sur la facture.",
      row: "N° TVA intracommunautaire : FR12345678901",
    },
    it: {
      prose: "Manca la partita IVA sulla fattura.",
      row: "Partita IVA: IT01234567890",
    },
    nl: {
      prose: "Het btw-nummer ontbreekt nog op de factuur.",
      row: "BTW-nummer: NL123456789B01",
    },
    pl: {
      prose: "Na fakturze brakuje numeru NIP.",
      row: "NIP: 123-456-78-90",
    },
    pt: {
      prose: "Falta o NIF na fatura, por favor acrescente.",
      row: "NIF: 501234567",
    },
  },
  taxNumberLabel: {
    de: {
      prose: "Die Steuernummer schicke ich Ihnen separat.",
      row: "Steuernummer: 12/345/67890",
    },
    en: {
      prose: "I will send you our UTR separately.",
      row: "UTR: 1234567890",
    },
    es: {
      prose: "Le envío el número de identificación fiscal por separado.",
      row: "Número de identificación fiscal: B12345678",
    },
    fr: {
      prose: "Je vous envoie le numéro fiscal séparément.",
      row: "Numéro fiscal : 1234567890123",
    },
    it: {
      prose: "Le invio il codice fiscale a parte.",
      row: "Codice fiscale: 01234567890",
    },
    nl: {
      prose: "Het fiscaal nummer stuur ik apart.",
      row: "Fiscaal nummer: 123456789",
    },
    pl: {
      prose: "Numer identyfikacji podatkowej wyślę osobno.",
      row: "Numer identyfikacji podatkowej: 1234567890",
    },
    pt: {
      prose: "Envio o número de contribuinte em separado.",
      row: "Número de contribuinte: 501234567",
    },
  },
} satisfies Record<string, Samples>;

const typedSamples = {
  credentialLabel: {
    de: {
      prose: "Das Passwort schicke ich Ihnen per SMS.",
      row: "Benutzer: mira.beispiel\nPasswort: kommt per SMS",
    },
    en: {
      prose: "I will text you the password.",
      row: "Username: mira.example\nPassword: sent by text",
    },
    es: {
      prose: "Le envío la contraseña por SMS.",
      row: "Usuario: mira.ejemplo\nContraseña: por SMS",
    },
    fr: {
      prose: "Je vous envoie le mot de passe par SMS.",
      row: "Identifiant : mira.exemple\nMot de passe : par SMS",
    },
    it: {
      prose: "Le mando la password per SMS, il nome utente è il solito.",
      row: "Nome utente: mira.esempio\nPassword: via SMS",
    },
    nl: {
      prose: "Het wachtwoord stuur ik per sms.",
      row: "Gebruikersnaam: mira.voorbeeld\nWachtwoord: per sms",
    },
    pl: {
      prose: "Hasło wyślę SMS-em.",
      row: "Użytkownik: mira.przyklad\nHasło: SMS-em",
    },
    pt: {
      prose: "Envio-lhe a senha por SMS.",
      row: "Utilizador: mira.exemplo\nSenha: por SMS",
    },
  },
  deliveryLabel: {
    de: {
      prose: "Die Lieferung kommt am Freitag.",
      row: "Lieferadresse:\nNordlicht Systeme GmbH\nLagerweg 2\n12345 Teststadt",
    },
    en: {
      prose: "The delivery arrives on Friday.",
      row: "Delivery address:\nNorthlight Systems Ltd\n2 Depot Road\nNorthport NP1 3XY",
    },
    es: {
      prose: "La entrega llega el viernes.",
      row: "Dirección de entrega:\nLuz Norte S.L.\nCalle del Almacén 2\n28000 Villanueva",
    },
    fr: {
      prose: "La livraison arrive vendredi.",
      row: "Adresse de livraison :\nNordlumière SARL\n2 rue du Dépôt\n75000 Villenouvelle",
    },
    it: {
      prose: "La consegna arriva venerdì.",
      row: "Indirizzo di consegna:\nLuce Nord S.r.l.\nVia del Magazzino 2\n20100 Villanova",
    },
    nl: {
      prose: "De bezorging komt vrijdag.",
      row: "Afleveradres:\nNoorderlicht Systemen B.V.\nMagazijnweg 2\n1234 AB Nieuwdorp",
    },
    pl: {
      prose: "Dostawa przyjedzie w piątek.",
      row: "Adres dostawy:\nZorza Systemy sp. z o.o.\nul. Magazynowa 2\n00-001 Nowowieś",
    },
    pt: {
      prose: "A entrega chega na sexta-feira.",
      row: "Morada de entrega:\nLuz Norte Lda.\nRua do Armazém 2\n1000-001 Vilanova",
    },
  },
  messageNoun: {
    de: {
      prose: "Ihre Nachricht habe ich an Jonas weitergegeben.",
      row: "Referenz zu dieser Nachricht: AB-12345",
    },
    en: {
      prose: "I have passed your message on to Jonas.",
      row: "Reference for this message: AB-12345",
    },
    es: {
      prose: "He pasado su mensaje a Jonas.",
      row: "Referencia de este mensaje: AB-12345",
    },
    fr: {
      prose: "J'ai transmis votre courriel à Jonas.",
      row: "Référence de ce courriel : AB-12345",
    },
    it: {
      prose: "Ho inoltrato il suo messaggio a Jonas.",
      row: "Riferimento di questo messaggio: AB-12345",
    },
    nl: {
      prose: "Ik heb uw bericht aan Jonas doorgegeven.",
      row: "Kenmerk van dit bericht: AB-12345",
    },
    pl: {
      prose: "Przekazałam Pana wiadomość Jonasowi.",
      row: "Identyfikator wiadomości: AB-12345",
    },
    pt: {
      prose: "Passei a sua mensagem ao Jonas.",
      row: "Referência desta mensagem: AB-12345",
    },
  },
  messageReferenceLabel: {
    de: {
      prose: "Die Referenz steht oben im Betreff.",
      row: "Kennung der Nachricht: AB-12345",
    },
    en: {
      prose: "The reference is in the subject line.",
      row: "Message ID: AB-12345",
    },
    es: {
      prose: "La referencia está en el asunto.",
      row: "Número de mensaje: AB-12345",
    },
    fr: {
      prose: "La référence figure dans l'objet.",
      row: "Numéro du courriel : AB-12345",
    },
    it: {
      prose: "Il riferimento è nell'oggetto.",
      row: "Numero del messaggio: AB-12345",
    },
    nl: {
      prose: "De referentie staat in het onderwerp.",
      row: "Referentie van dit bericht: AB-12345",
    },
    pl: {
      prose: "Numer jest w temacie.",
      row: "Numer wiadomości: AB-12345",
    },
    pt: {
      prose: "O número está no assunto.",
      row: "Número da mensagem: AB-12345",
    },
  },
  newOrOld: {
    de: {
      prose: "Die alte Version gefällt mir besser als die neue.",
      row: "Die Gesellschaft ist unter der neuen Nummer HRB 54321 im Handelsregister eingetragen.",
    },
    en: {
      prose: "I like the old version better than the new one.",
      row: "The company is registered in England under its new number 05432100.",
    },
    es: {
      prose: "Me gusta más la versión antigua que la nueva.",
      row: "La sociedad está inscrita en el Registro Mercantil con el nuevo número 54321.",
    },
    fr: {
      prose: "Je préfère l'ancienne version à la nouvelle.",
      row: "La société est immatriculée au RCS sous le nouveau numéro 987 654 321.",
    },
    it: {
      prose: "Preferisco la versione vecchia a quella nuova.",
      row: "La società è iscritta al Registro delle Imprese con il nuovo numero 0543210.",
    },
    nl: {
      prose: "De oude versie vind ik beter dan de nieuwe.",
      row: "De vennootschap is ingeschreven in het handelsregister onder het nieuwe nummer 54321000.",
    },
    pl: {
      prose: "Stary projekt podoba mi się bardziej niż nowy.",
      row: "Spółka jest zarejestrowana w rejestrze przedsiębiorców, nowy numer to 0000543210.",
    },
    pt: {
      prose: "Prefiro a versão antiga à nova.",
      row: "A sociedade está registada no registo comercial com o novo número 505432100.",
    },
  },
  numberWord: {
    de: {
      prose: "Die Nummer schicke ich Ihnen später.",
      row: "Projekt-Nr.: 4711\nTermin: Freitag",
    },
    en: {
      prose: "I will send you the number later.",
      row: "Project no.: 4711\nDue: Friday",
    },
    es: {
      prose: "Le envío el número más tarde.",
      row: "Proyecto núm.: 4711\nFecha: viernes",
    },
    fr: {
      prose: "Je vous envoie le numéro plus tard.",
      row: "Projet n° : 4711\nDate : vendredi",
    },
    it: {
      prose: "Le mando il numero più tardi.",
      row: "Progetto numero: 4711\nData: venerdì",
    },
    nl: {
      prose: "Het nummer stuur ik later.",
      row: "Project nr.: 4711\nDatum: vrijdag",
    },
    pl: {
      prose: "Numer wyślę później.",
      row: "Projekt nr: 4711\nTermin: piątek",
    },
    pt: {
      prose: "Envio o número mais tarde.",
      row: "Projeto n.º: 4711\nData: sexta-feira",
    },
  },
  quantityUnit: {
    de: {
      prose: "Wie viele Stück brauchen Sie noch?",
      row: "Menge: 12 Stk.\nPreis: 120 EUR",
    },
    en: {
      prose: "How many pieces do you still need?",
      row: "Quantity: 12 pcs\nPrice: 120 EUR",
    },
    es: {
      prose: "¿Cuántas piezas necesita todavía?",
      row: "Cantidad: 12 piezas\nPrecio: 120 EUR",
    },
    fr: {
      prose: "Combien de pièces vous faut-il encore ?",
      row: "Quantité : 12 pièces\nPrix : 120 EUR",
    },
    it: {
      prose: "Quanti pezzi le servono ancora?",
      row: "Quantità: 12 pezzi\nPrezzo: 120 EUR",
    },
    nl: {
      prose: "Hoeveel stuks heeft u nog nodig?",
      row: "Aantal: 12 stuks\nPrijs: 120 EUR",
    },
    pl: {
      prose: "Ile sztuk jeszcze potrzeba?",
      row: "Ilość: 12 szt\nCena: 480 zł",
    },
    pt: {
      prose: "Quantas peças ainda precisa?",
      row: "Quantidade: 12 peças\nPreço: 120 EUR",
    },
  },
  registerChange: {
    de: {
      prose:
        "Der Termin hat sich geändert, wir treffen uns stattdessen am Freitag.",
      row: "Die Gesellschaft ist im Handelsregister Teststadt unter HRB 54321 eingetragen, HRB 12345 ist nicht mehr gültig.",
    },
    en: {
      prose: "The date has changed, we meet on Friday instead.",
      row: "The company is registered in England under number 05432100; number 01234567 is no longer valid.",
    },
    es: {
      prose: "La cita ha cambiado, ya no es el jueves.",
      row: "La sociedad está inscrita en el Registro Mercantil con el número 54321, el número 12345 ya no es válido.",
    },
    fr: {
      prose: "Le rendez-vous a été modifié, ce n'est plus jeudi.",
      row: "La société est immatriculée au RCS de Villenouvelle sous le numéro 987 654 321, le numéro 123 456 789 n'est plus valable.",
    },
    it: {
      prose: "L'appuntamento è cambiato, non più giovedì.",
      row: "La società è iscritta al Registro delle Imprese con il numero 0543210, il numero 0123456 non è più valido.",
    },
    nl: {
      prose: "De afspraak is gewijzigd, niet meer donderdag.",
      row: "De vennootschap is ingeschreven in het handelsregister onder nummer 54321000, nummer 12345678 is niet meer geldig.",
    },
    pl: {
      prose: "Termin jest nieaktualny, spotkamy się zamiast tego w piątek.",
      row: "Spółka jest zarejestrowana w rejestrze przedsiębiorców pod numerem 0000543210, numer 0000123456 jest nieaktualny.",
    },
    pt: {
      prose: "A reunião foi alterada, já não é na quinta-feira.",
      row: "A sociedade está registada no registo comercial sob o número 505432100, o número 501234567 já não é válido.",
    },
  },
  shortAbbreviation: {
    de: {
      prose: "Die Art der Lieferung klären wir noch.",
      row: "Laut Art. 5 Abs. 2 des Vertrags liefern wir bis Freitag.",
    },
    en: {
      prose: "There is no rush, take your time.",
      row: "We deliver approx. 20 units by Friday, incl. the spare parts.",
    },
    es: {
      prose: "El arte del diseño está en los detalles.",
      row: "Según el art. 5 del contrato, entregamos aprox. 20 unidades.",
    },
    fr: {
      prose: "Je vous envoie le reste en fin de semaine.",
      row: "Voir art. 5 du contrat, env. 20 pièces le vendredi.",
    },
    it: {
      prose: "La pagina tre del contratto è chiara.",
      row: "Secondo l'art. 5 del contratto, pag. 3, consegniamo venerdì.",
    },
    nl: {
      prose: "De kunst is om het eenvoudig te houden.",
      row: "Zie art. 5 van het contract, bijv. de levering op vrijdag.",
    },
    pl: {
      prose: "Punkt drugi umowy jest jasny.",
      row: "Zgodnie z art. 5 ust. 2 umowy dostawa jest w piątek.",
    },
    pt: {
      prose: "A arte está nos detalhes.",
      row: "Segundo o art. 5 do contrato, entregamos aprox. 20 unidades.",
    },
  },
  typedReferenceLabel: {
    de: {
      prose: "Die Rechnung kam gestern an, danke.",
      row: "Rechnung: 2024-0815\nAuftrag: 4711",
    },
    en: {
      prose: "The invoice arrived yesterday, thanks.",
      row: "Invoice: 2024-0815\nOrder: 4711",
    },
    es: {
      prose: "La factura llegó ayer, gracias.",
      row: "Factura: 2024-0815\nPedido: 4711",
    },
    fr: {
      prose: "La facture est arrivée hier, merci.",
      row: "Facture : 2024-0815\nCommande : 4711",
    },
    it: {
      prose: "La fattura è arrivata ieri, grazie.",
      row: "Fattura: 2024-0815\nOrdine: 4711",
    },
    nl: {
      prose: "De factuur kwam gisteren binnen, dank u.",
      row: "Factuur: 2024-0815\nBestelling: 4711",
    },
    pl: {
      prose: "Faktura przyszła wczoraj, dziękuję.",
      row: "Faktura: 2024-0815\nZamówienie: 4711",
    },
    pt: {
      prose: "A fatura chegou ontem, obrigado.",
      row: "Fatura: 2024-0815\nEncomenda: 4711",
    },
  },
} satisfies Record<string, Samples>;

const shortForms: readonly (readonly [string, string, string, string])[] = [
  [
    "da",
    "as",
    "Nordlys A/S",
    "Vi har talt med A/S-afdelingen, men intet er besluttet.",
  ],
  [
    "da",
    "aps",
    "Nordlys ApS",
    "Our ApS question is still open, I will ask again.",
  ],
  [
    "de",
    "ev",
    "Nordlicht Freunde e.V.",
    "Der e.V. trifft sich am Montag um 18 Uhr.",
  ],
  [
    "de",
    "ohg",
    "Nordlicht Handel oHG",
    "Ob wir eine oHG gründen, entscheiden wir im Mai.",
  ],
  ["es", "sa", "Luz Norte S.A.", "La S.A. de mi primo abre el lunes."],
  [
    "es",
    "slu",
    "Luz Norte S.L.U.",
    "Una S.L.U. tiene un solo socio, eso lo vemos el lunes.",
  ],
  ["fi", "oyj", "Revontuli Oyj", "Our Oyj contact is away until Friday."],
  [
    "fr",
    "sasu",
    "Nordlumière SASU",
    "Une SASU n'a qu'un associé, on en parle lundi.",
  ],
  [
    "it",
    "snc",
    "Luce Nord S.n.c.",
    "Una S.n.c. ha soci illimitatamente responsabili, ne parliamo lunedì.",
  ],
  ["it", "sas", "Luce Nord S.a.s.", "La S.a.s. di mio cugino apre lunedì."],
  ["nb", "asa", "Nordlys ASA", "The ASA meeting moved to Friday."],
  [
    "nl",
    "vof",
    "Noorderlicht V.O.F.",
    "Een VOF heeft geen rechtspersoonlijkheid, dat bespreken we maandag.",
  ],
  ["nl", "nv", "Noorderlicht N.V.", "De N.V. van mijn neef opent maandag."],
  [
    "pl",
    "spk",
    "Zorza Systemy sp. k.",
    "Czy sp. k. to dobry wybór, ustalimy w poniedziałek.",
  ],
  [
    "pl",
    "spj",
    "Zorza Handel sp. j.",
    "Sp. j. mojego kuzyna otwiera się w poniedziałek.",
  ],
  [
    "pt",
    "lda",
    "Luz Norte, Lda",
    "Ainda falta a lda nova, mas a LDA antiga fecha em março.",
  ],
  ["sv", "ab", "Norrsken AB", "Our AB contact is away until Friday."],
];

const shownToday = new Map([
  ["bankLabel:de:original", 7],
  ["bankLabel:en:original", 7],
  ["bankLabel:es:original", 7],
  ["bankLabel:fr:original", 7],
  ["bankLabel:it:original", 7],
  ["bankLabel:nl:original", 7],
  ["bankLabel:pl:original", 7],
  ["bankLabel:pt:original", 7],
  ["legalForm:pl:original:spj", 6],
  ["legalForm:pl:original:spk", 6],
  ["legalFormName:es:original", 1],
  ["legalFormName:fr:original", 1],
  ["legalFormName:it:original", 1],
  ["officeLabel:fr:original", 9],
  ["officerAuthority:es:original", 1],
  ["officerAuthority:fr:original", 1],
  ["officerAuthority:it:original", 1],
  ["officerAuthority:nl:original", 1],
  ["officerAuthority:pt:original", 1],
  ["registerCourt:fr:original", 1],
  ["registerTerm:en:original", 7],
  ["registerTerm:es:original", 1],
  ["registerTerm:fr:original", 1],
  ["registerTerm:it:original", 1],
  ["registerTerm:nl:original", 7],
  ["registerTerm:pt:original", 1],
  ["shareCapital:de:original", 7],
  ["shareCapital:en:original", 7],
  ["shareCapital:es:original", 7],
  ["shareCapital:it:original", 7],
  ["shareCapital:nl:original", 7],
  ["shareCapital:pl:original", 7],
  ["shareCapital:pt:original", 7],
]);

const gapNotes = new Map([
  [
    "bankLabel",
    "A bank row with an account number at the end of the card does not count as card evidence yet, so the whole card stays shown.",
  ],
  [
    "legalForm",
    "A company line that ends in the Polish forms sp. k. or sp. j. does not end a card yet, so the whole card stays shown.",
  ],
  [
    "legalFormName",
    "A register row that opens with a spelled-out legal form is only read in its German shape, with a court and a register number.",
  ],
  [
    "officeLabel",
    "A French branch heading with a second address below the card is not read as a second office yet.",
  ],
  [
    "officerAuthority",
    "The officer list with its representation note is only read in its German shape below the card.",
  ],
  [
    "registerCourt",
    "A French commercial court row at the end of the card is not read as a register row yet.",
  ],
  [
    "registerTerm",
    "Register rows outside the German shape, with a court, a place and an HR number, are not read at the end of a card yet.",
  ],
  [
    "shareCapital",
    "A capital row with an amount at the end of the card reads like a typed amount, so the card stays shown; the French form after a legal form folds.",
  ],
]);

const conceptOf = (id: string) => id.split(":")[0] ?? "";

const withGap = (item: SectionCase) => {
  const shown = shownToday.get(item.id.replace(":invariant:crlf", ":original"));

  if (shown === undefined) {
    return item;
  }

  let left = shown;

  const rows = item.rows
    .toReversed()
    .map((row) => {
      if (row === "" || row[0] !== "S" || left === 0) {
        return row;
      }

      left -= 1;

      return ["M", row[1]] satisfies Row;
    })
    .toReversed();

  return {
    ...item,
    gap: {
      note: gapNotes.get(conceptOf(item.id)) ?? "",
      wanted: codesOf(item),
    },
    rows,
  } satisfies SectionCase;
};

const blank: Row = "";

const lines = (text: string) => text.split("\n");

const codedRows = (code: Code, text: readonly string[]) =>
  text.map((line) => [code, line] satisfies Row);

const sign = (sender: Sender) => codedRows("S", [sender.closing, sender.name]);

const card = (sender: Sender) =>
  codedRows("S", [sender.company, sender.street, sender.place, sender.phone]);

const fromOf = (sender: Sender) =>
  `${sender.name.split(" ")[0]?.toLowerCase() ?? "mira"}@${sender.domain}`;

const caseOf = (
  id: string,
  lang: string,
  sender: Sender,
  scenario: string,
  rows: readonly Row[]
) =>
  withGap({
    author: sender.name,
    from: fromOf(sender),
    id,
    lang,
    rows,
    scenario,
    source: "company and register vocabulary of the language catalogs",
  });

const crlf = (item: SectionCase) =>
  ({
    ...item,
    id: item.id.replace(":original", ":invariant:crlf"),
    input: {
      text: item.rows.map((row) => (row === "" ? "" : row[1])).join("\r\n"),
    },
    scenario: `invariant, CRLF line ends: ${item.scenario}`,
  }) satisfies SectionCase;

const footerRows = (sender: Sender, row: string) => [
  ...codedRows("T", [sender.intro]),
  blank,
  ...sign(sender),
  ...card(sender),
  ...(row ? codedRows("S", lines(row)) : []),
];

const typedRows = (sender: Sender, row: string) => [
  ...codedRows("T", [sender.intro]),
  blank,
  ...codedRows("T", lines(row)),
  blank,
  ...sign(sender),
];

const proseRows = (sender: Sender, prose: string) => [
  ...codedRows("T", [sender.intro, prose]),
  blank,
  ...sign(sender),
];

const languageOrder = [
  "de",
  "en",
  "es",
  "fr",
  "it",
  "nl",
  "pl",
  "pt",
] as const satisfies readonly Language[];

const samplesOf = (samples: Samples) =>
  languageOrder.flatMap((lang) => {
    const sample = samples[lang];

    return sample ? [{ lang, sample, sender: senders[lang] }] : [];
  });

const footerCases = Object.entries(footerSamples).flatMap(([name, samples]) =>
  samplesOf(samples).flatMap(({ lang, sample, sender }) => {
    const original = caseOf(
      `${name}:${lang}:original`,
      lang,
      sender,
      `${name}: the row stands in the company card below the closing and name`,
      footerRows(sender, sample.row)
    );

    return [
      original,
      crlf(original),
      caseOf(
        `${name}:${lang}:counterexample`,
        lang,
        sender,
        `${name}: the same word in a typed sentence stays typed`,
        proseRows(sender, sample.prose)
      ),
    ];
  })
);

const typedCases = Object.entries(typedSamples).flatMap(([name, samples]) =>
  samplesOf(samples).flatMap(({ lang, sample, sender }) => {
    const original = caseOf(
      `${name}:${lang}:original`,
      lang,
      sender,
      `${name}: the rows that the word keeps typed stand above the closing`,
      typedRows(sender, sample.row)
    );

    return [
      original,
      crlf(original),
      caseOf(
        `${name}:${lang}:counterexample`,
        lang,
        sender,
        `${name}: the same word in a typed sentence stays typed`,
        proseRows(sender, sample.prose)
      ),
    ];
  })
);

const shortFormCases = shortForms.flatMap(([lang, key, company, prose]) => {
  const own = languageOrder.find((language) => language === lang);
  const sender = { ...senders[own ?? "en"], company };

  return [
    caseOf(
      `legalForm:${lang}:original:${key}`,
      lang,
      sender,
      `legalForm: ${company} names the company in the card below the name`,
      [
        ...codedRows("T", [sender.intro]),
        blank,
        ...sign(sender),
        ...card(sender),
      ]
    ),
    caseOf(
      `legalForm:${lang}:counterexample:${key}`,
      lang,
      sender,
      "legalForm: the short form in a typed sentence stays typed",
      proseRows(sender, prose)
    ),
  ];
});

const reorderedCases = (["de", "en"] as const).map((lang) => {
  const sender = senders[lang];
  const { row } = footerSamples.registerCourt[lang];

  return caseOf(
    `registerCourt:${lang}:invariant:reordered`,
    lang,
    sender,
    "registerCourt: the register row above the address, with an extra blank line",
    [
      ...codedRows("T", [sender.intro]),
      blank,
      blank,
      ...sign(sender),
      ...codedRows("S", [sender.company, row, sender.street, sender.place]),
    ]
  );
});

/** Company, register and reference vocabulary: originals, invariants and counterexamples. */
export const cases: SectionCase[] = [
  ...footerCases,
  ...typedCases,
  ...shortFormCases,
  ...reorderedCases,
];
