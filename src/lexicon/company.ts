import { concept } from "./catalog.ts";

/**
 * The legal form that ends a company name, as "GmbH", "Ltd", "SARL", "S.r.l." or "sp. z o.o."
 * does. A form of three letters or fewer, as AG, SA, AS or Co is, is also an everyday word in
 * some language: it counts only as spelled here, and only where a company name ends.
 */
export const legalForm = concept("legalForm", {
  da: ["ApS", "APS", "A/S"],
  de: [
    "GmbH",
    "mbH",
    "KGaA",
    "AG",
    "KG",
    "OHG",
    "oHG",
    "UG",
    "GbR",
    "SE",
    "e\\.K\\.",
    "eK",
    "e\\.V\\.",
  ],
  en: [
    "Ltd",
    "LTD",
    "ltd",
    "limited",
    "LLC",
    "LLP",
    "Inc",
    "INC",
    "inc",
    "PLC",
    "Plc",
    "plc",
    "corp",
    "corporation",
    "Co",
    "CO",
    "Pty",
    "PTY",
    "Pte",
    "PTE",
  ],
  es: ["S\\.L\\.U\\.", "S\\.L\\.", "S\\.A\\."],
  fi: ["Oy", "Oyj"],
  fr: ["sarl", "sàrl", "sasu", "SAS", "SA", "eurl"],
  it: [
    "SpA",
    "SPA",
    "Srl",
    "SRL",
    "srl",
    "S\\.p\\.A\\.",
    "S\\.r\\.l\\.",
    "S\\.n\\.c\\.",
    "S\\.a\\.s\\.",
  ],
  nb: ["AS", "ASA"],
  nl: ["BV", "B\\.V\\.", "NV", "N\\.V\\.", "V\\.O\\.F\\.", "VOF"],
  pl: ["sp\\.? ?z ?o\\.? ?o", "sp\\. ?k\\.", "sp\\. ?j\\.", "S\\.K\\.A\\."],
  pt: ["Lda", "ltda"],
  sv: ["AB"],
});

/**
 * A legal form spelled out, as "Kommanditgesellschaft" or "société anonyme" is. It opens a
 * register row in place of the company name.
 */
export const legalFormName = concept("legalFormName", {
  de: [
    "kommanditgesellschaft",
    "aktiengesellschaft",
    "gesellschaft mit beschränkter haftung",
  ],
  en: [
    "limited liability company",
    "public limited company",
    "limited partnership",
  ],
  es: ["sociedad limitada", "sociedad anónima"],
  fr: [
    "société à responsabilité limitée",
    "société anonyme",
    "société par actions simplifiée",
  ],
  it: ["società a responsabilità limitata", "società per azioni"],
  nl: ["besloten vennootschap", "naamloze vennootschap"],
  pl: [
    "spółka z ograniczoną odpowiedzialnością",
    "spółka akcyjna",
    "spółka komandytowa",
  ],
  pt: ["sociedade por quotas", "sociedade anónima", "sociedade limitada"],
});

/**
 * The heading of the people who represent the company, as "Geschäftsführer", "Managing
 * Director", "Gérant" or "Zarząd" is.
 */
export const officerLabel = concept("officerLabel", {
  de: [
    "(?:vertretungsberechtigte?r? )?gesch[äa]ftsf[üu]hr(?:er(?:in|[:*/]?innen)?|ende[rn]?(?: gesellschafter(?:in)?)?|ung)",
    "vorstand(?:svorsitzende[rn]?)?",
    "aufsichtsrat(?:svorsitz(?:ende[rn]?)?)?",
    "inhaber(?:in)?",
    "prokurist(?:in)?",
    "persönlich haftende gesellschafter(?:in)?",
    "vertreten durch",
  ],
  en: [
    "managing directors?",
    "directors?",
    "CEO",
    "(?:executive )?board",
    "personally liable partner",
    "represented by",
  ],
  es: ["administrador único", "consejero delegado"],
  fr: ["gérante?", "directeur général", "représentée? par"],
  it: ["amministratore(?: delegato| unico)?", "legale rappresentante"],
  nl: ["bestuurder", "statutair directeur", "zaakvoerder"],
  pl: ["zarząd", "prezes zarządu", "członek zarządu"],
  pt: ["gerência", "sócio-gerente"],
});

/**
 * A word after a list of officers that says how they represent the company, as "jointly
 * authorised" or "vertretungsberechtigt" does.
 */
export const officerAuthority = concept("officerAuthority", {
  de: [
    "vertretungsberechtigt",
    "vertretungsbefugt",
    "geschäftsführend",
    "gesellschafter",
    "vorsitzend",
  ],
  en: ["authori[sz]ed", "jointly"],
  es: ["mancomunad"],
  fr: ["conjointement"],
  it: ["congiuntamente"],
  nl: ["gezamenlijk"],
  pl: ["łącznie"],
  pt: ["conjuntamente"],
});

/** The heading of the company's legal details, as "Angaben zum Unternehmen" is. */
export const companyHeading = concept("companyHeading", {
  de: [
    "angaben zum unternehmen",
    "unternehmensangaben",
    "unternehmens-?information(?:en)?",
    "firmeninformation(?:en)?",
    "pflichtangaben",
    "firmenangaben",
  ],
  en: ["company information", "company details", "legal information"],
  es: ["datos de la empresa", "información legal"],
  fr: ["informations légales", "mentions obligatoires"],
  it: ["dati societari", "informazioni legali"],
  nl: ["bedrijfsgegevens"],
  pl: ["dane firmy", "dane spółki"],
  pt: ["dados da empresa", "informações legais"],
});

/** A word that names an office or a site of the company, as "Niederlassung" or "Head office" does. */
export const officeLabel = concept("officeLabel", {
  de: [
    "b[üu]ro",
    "niederlassung",
    "standort",
    "zentrale",
    "hauptsitz",
    "filiale",
    "gesch[äa]ftsstelle",
    "werk",
    "lager",
  ],
  en: [
    "office",
    "head ?office",
    "headquarters",
    "hq",
    "branch",
    "site",
    "location",
    "studio",
    "plant",
    "warehouse",
  ],
  es: ["sede", "oficina", "filial"],
  fr: ["bureau", "si[èe]ge", "agence"],
  it: ["sede", "ufficio", "filiale"],
  nl: ["vestiging", "kantoor"],
  pl: ["biuro", "oddział"],
  pt: ["sede", "escritório", "filial"],
});

/** The lower-case local part of a mailbox that a function or a team reads, as "info" or "vertrieb" is. */
export const roleMailbox = concept("roleMailbox", {
  de: [
    "kontakt",
    "hallo",
    "vertrieb",
    "buero",
    "büro",
    "bestellung",
    "bestellungen",
    "rechnung",
    "rechnungen",
    "buchhaltung",
    "einkauf",
    "presse",
    "datenschutz",
    "post",
  ],
  en: [
    "office",
    "contact",
    "hello",
    "welcome",
    "sales",
    "orders?",
    "billing",
    "invoices?",
    "accounting",
    "purchasing",
    "press",
    "privacy",
  ],
  es: ["hola", "ventas", "contabilidad", "facturacion", "pedidos"],
  fr: ["bonjour", "commercial", "comptabilite", "facturation", "commandes"],
  intl: [
    "info",
    "mail",
    "service",
    "support",
    "team",
    "admin",
    "noreply",
    "no-reply",
    "marketing",
    "jobs",
    "hr",
    "newsletter",
    "website",
    "wordpress",
  ],
  it: ["vendite", "amministrazione", "contabilita", "ordini"],
  nl: ["verkoop", "administratie", "facturen", "bestellingen"],
  pl: ["biuro", "sprzedaz", "ksiegowosc", "zamowienia"],
  pt: ["geral", "vendas", "faturacao", "encomendas"],
});

/** A currency or a unit after an amount, as "EUR", "Stück" or "kg" is. */
export const quantityUnit = concept("quantityUnit", {
  de: ["stk", "stück", "uhr"],
  en: ["pcs", "pieces"],
  es: ["piezas", "uds"],
  fr: ["pièces", "pces"],
  intl: ["eur", "euro", "usd", "chf", "gbp", "kg"],
  it: ["pezzi", "pz"],
  nl: ["stuks?"],
  pl: ["szt", "sztuk", "zł", "pln"],
  pt: ["peças", "unid"],
});

/** An abbreviation whose stop does not end a sentence, as "Abs." or "ca." does. */
export const shortAbbreviation = concept("shortAbbreviation", {
  de: [
    "abs",
    "art",
    "bzw",
    "ca",
    "inkl",
    "lit",
    "mio",
    "mrd",
    "nr",
    "ziff",
    "zzgl",
  ],
  en: ["no", "max", "approx", "incl"],
  es: ["aprox", "art", "núm", "pág"],
  fr: ["env", "art", "cf"],
  it: ["art", "pag", "ecc"],
  nl: ["bijv", "art", "nr"],
  pl: ["art", "nr", "pkt", "ust"],
  pt: ["art", "pág", "aprox"],
});

/**
 * The label of access data the author types, as "Login", "Passwort" or "Benutzername" is. Short
 * English words count as whole words only.
 */
export const credentialLabel = concept("credentialLabel", {
  de: ["benutzer", "passw", "kennw", "zugang", "konto", "schlüssel"],
  en: [
    "log-?in",
    "account",
    "user(?:name)?(?!\\p{L})",
    "pin(?!\\p{L})",
    "code(?!\\p{L})",
    "access(?!\\p{L})",
    "token(?!\\p{L})",
    "key(?!\\p{L})",
    "id(?!\\p{L})",
  ],
  es: ["usuario", "contraseña"],
  fr: ["identifiant", "mot de passe"],
  it: ["nome utente", "utente(?!\\p{L})"],
  nl: ["gebruikersnaam", "wachtwoord"],
  pl: ["hasło", "użytkownik"],
  pt: ["utilizador", "usuário", "senha", "palavra-passe"],
});

/**
 * The label of an order, an invoice, a customer or a case that the author refers to, as
 * "Rechnung" or "Order" is. English and Romance words count whole; a label reads German words as
 * a stem, as in "Rechnungsnummer".
 */
export const typedReferenceLabel = concept("typedReferenceLabel", {
  de: [
    "kunde",
    "bestell(?:ung)?",
    "rechnung",
    "auftrag",
    "vorgang",
    "aktenzeichen",
  ],
  en: [
    "order(?!\\p{L})",
    "customer(?!\\p{L})",
    "client(?!\\p{L})",
    "invoice(?!\\p{L})",
    "ticket(?!\\p{L})",
    "ref(?!\\p{L})",
    "reference(?!\\p{L})",
    "case(?!\\p{L})",
    "login(?!\\p{L})",
    "user(?!\\p{L})",
    "account(?!\\p{L})",
  ],
  es: ["pedido(?!\\p{L})", "factura(?!\\p{L})"],
  fr: ["commande(?!\\p{L})", "facture(?!\\p{L})"],
  it: ["ordine(?!\\p{L})", "fattura(?!\\p{L})"],
  nl: ["bestelling", "factuur"],
  pl: ["zamówieni[ae]", "faktur[ay]"],
  pt: ["encomenda", "fatura(?!\\p{L})"],
});

/**
 * The label of a delivery, a billing address or a meeting place, as "Lieferadresse" or "Meeting
 * point" is: an address the author typed for this mail. English words count whole.
 */
export const deliveryLabel = concept("deliveryLabel", {
  de: ["liefer", "versand", "abhol", "rechnungsadress", "treffpunkt", "termin"],
  en: [
    "delivery(?!\\p{L})",
    "deliver(?!\\p{L})",
    "shipping(?!\\p{L})",
    "ship(?!\\p{L})",
    "billing(?!\\p{L})",
    "pickup(?!\\p{L})",
    "pick-up(?!\\p{L})",
    "collection(?!\\p{L})",
    "meeting(?!\\p{L})",
    "venue(?!\\p{L})",
    "destination(?!\\p{L})",
    "site visit(?!\\p{L})",
  ],
  es: ["entrega", "envío"],
  fr: ["livraison", "retrait"],
  it: ["consegna", "ritiro"],
  nl: ["aflever", "bezorg"],
  pl: ["dostaw", "odbiór"],
  pt: ["entrega", "recolha"],
});

/** A word for a number after a label, as "Nr.", "No." or "Nummer" is. */
export const numberWord = concept("numberWord", {
  de: ["identifikationsnummer", "idnr", "ident", "nummer", "nr"],
  en: ["id", "no", "number", "reg"],
  es: ["n[º°]", "núm", "número"],
  fr: ["n°", "numéro"],
  it: ["n\\.", "numero"],
  nl: ["nummer", "nr"],
  pl: ["nr", "numer"],
  pt: ["n\\.?[º°]", "número"],
});

/** A word for the message or mail itself, as "Nachricht" or "message" is. */
export const messageNoun = concept("messageNoun", {
  de: ["nachricht"],
  en: ["message"],
  es: ["mensaje", "correo"],
  fr: ["courriel"],
  intl: ["e-?mail", "mail"],
  it: ["messaggio"],
  nl: ["(?<!\\p{L})bericht(?!\\p{L})"],
  pl: ["wiadomoś"],
  pt: ["mensagem"],
});

/**
 * A word of the reference a sender gives to its message, as "Referenz" or "Message ID" is,
 * beside a word for the message.
 */
export const messageReferenceLabel = concept("messageReferenceLabel", {
  de: ["referenz", "kennung", "nummer"],
  en: [
    "message[- ]?id",
    "reference",
    "number",
    "(?<!\\p{L})ref(?!\\p{L})",
    "(?<!\\p{L})id(?!\\p{L})",
  ],
  es: ["referencia", "número"],
  fr: ["référence", "numéro"],
  it: ["riferimento", "numero"],
  nl: ["referentie", "kenmerk"],
  pl: ["numer", "identyfikator"],
  pt: ["referência", "número"],
});

/** The label of a bank account, as "IBAN", "Bankverbindung" or "Konto" is. */
export const bankLabel = concept("bankLabel", {
  de: ["bank\\p{L}*", "konto\\p{L}*", "BLZ", "Blz", "blz"],
  en: ["bank\\p{L}*", "account", "sort"],
  es: ["banco", "cuenta"],
  fr: ["banque", "compte"],
  intl: ["iban", "BIC", "Bic", "bic", "swift"],
  it: ["banca", "conto"],
  nl: ["rekening\\p{L}*"],
  pl: ["rachunek", "konto"],
  pt: ["banco", "conta"],
});

/** The label of a post office box, as "Postfach" or "P.O. Box" is. */
export const postBox = concept("postBox", {
  de: ["postfach", "PF", "Pf", "pf"],
  en: ["PO", "Po", "po", "P\\.O\\.", "p\\.o\\.", "Box", "box", "BOX"],
  es: ["apartado"],
  fr: ["BP", "bp", "B\\.P\\."],
  it: ["casella"],
  nl: ["postbus"],
  pl: ["skrytka"],
  pt: ["apartado", "caixa postal"],
});

/** The country after a postcode and a place, as "Deutschland" is. */
export const countryName = concept("countryName", {
  de: ["deutschland", "österreich", "schweiz"],
  en: ["germany", "austria", "switzerland"],
  es: ["alemania", "austria", "suiza"],
  fr: ["allemagne", "autriche", "suisse"],
  it: ["germania", "austria", "svizzera"],
  nl: ["duitsland", "oostenrijk", "zwitserland"],
  pl: ["niemcy", "austria", "szwajcaria"],
  pt: ["alemanha", "áustria", "suíça"],
});
