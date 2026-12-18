import { concept } from "./catalog.ts";

/**
 * The name of a commercial register, as "Handelsregister", "Companies House" or "Registro
 * Mercantil" is, or the English "registered in", "registered at" and "registered under" that name
 * it.
 */
export const registerTerm = concept("registerTerm", {
  de: ["handelsregister", "unternehmensregister", "firmenbuch"],
  en: ["companies house", "commercial register", "registered (?:in|at|under)"],
  es: ["registro mercantil"],
  fr: ["registre du commerce(?: et des sociétés)?"],
  it: ["registro delle imprese"],
  nl: ["kamer van koophandel", "handelsregister"],
  pl: ["krajowy rejestr sądowy", "rejestr przedsiębiorców"],
  pt: ["(?:conservatória do )?registo comercial"],
});

/** The court that keeps the register, as "Amtsgericht" or "Sąd Rejonowy" is. */
export const registerCourt = concept("registerCourt", {
  de: ["amtsgericht", "registergericht", "gerichtsstand"],
  en: ["court of registration", "register court"],
  es: {
    notApplicable: "the Registro Mercantil is a registry office, not a court",
  },
  fr: ["tribunal de commerce"],
  it: {
    notApplicable:
      "the Registro delle imprese is kept by the chamber of commerce, not a court",
  },
  nl: {
    notApplicable: "the Kamer van Koophandel keeps the register, not a court",
  },
  pl: ["sąd rejonowy"],
  pt: {
    notApplicable:
      "the Conservatória do Registo Comercial is a registry office, not a court",
  },
});

/**
 * The code of a register or of its number, as "HRB", "RCS", "KvK" or "KRS" is. Codes of three
 * letters or fewer count only as spelled here.
 */
export const registerCode = concept("registerCode", {
  cs: ["IČO"],
  da: ["CVR"],
  de: ["HR ?[AB]", "FN", "ZVR", "VR", "PR", "GnR"],
  en: ["ABN", "ACN"],
  es: {
    notApplicable:
      "Spanish footers cite the Registro Mercantil by volume and sheet, not by a code",
  },
  fr: ["R\\.C\\.S\\.", "RCS", "SIREN", "SIRET"],
  it: ["REA", "R\\.E\\.A\\.", "CCIAA"],
  nl: ["KvK[- ]?(?:nr|nummer)\\.?", "KvK", "KVK"],
  pl: ["KRS", "REGON"],
  pt: {
    notApplicable:
      "Portuguese companies are registered under their tax number, the NIPC",
  },
});

/** The label of a register number, as "Company number" or "Registernummer" is. */
export const registerNumberLabel = concept("registerNumberLabel", {
  de: ["handelsregisternummer", "registernummer", "registernr\\.?"],
  en: [
    "company (?:(?:registration|reg\\.?) )?(?:no\\.?|number)",
    "company (?:registration|reg)",
    "registration (?:no\\.?|number)",
    "registered number",
    "register number",
  ],
  es: ["número de registro"],
  fr: ["n(?:°|uméro) d['’]immatriculation"],
  it: ["numero (?:di )?iscrizione"],
  nl: ["inschrijvingsnummer"],
  pl: ["numer krs", "nr krs"],
  pt: ["número de matrícula"],
});

/** A word for a register in a sentence, as "register", "registro" or "rejestr" is. */
export const registerWord = concept("registerWord", {
  de: ["register(?:s)?"],
  en: ["register(?:s)?", "registration", "reg\\.?"],
  es: ["registro", "mercantil"],
  fr: ["registre"],
  it: ["registro", "imprese"],
  nl: ["register"],
  pl: ["rejestr\\p{L}*"],
  pt: ["registo", "registro"],
});

/** Where an English company is registered, as "England and Wales" is. */
export const registerJurisdiction = concept("registerJurisdiction", {
  de: { notApplicable: "the register is national; its court names a city" },
  en: ["england", "wales", "scotland", "(?:northern )?ireland"],
  es: { notApplicable: "the register is national; its sentence names a city" },
  fr: { notApplicable: "the register is national; its sentence names a city" },
  it: { notApplicable: "the register is national; its sentence names a city" },
  nl: { notApplicable: "the register is national; its sentence names a city" },
  pl: { notApplicable: "the register is national; its sentence names a city" },
  pt: { notApplicable: "the register is national; its sentence names a city" },
});

/**
 * The label of a VAT or tax identification number, as "USt-IdNr.", "VAT No." or "P. IVA" is.
 * Codes of three letters or fewer count only as spelled here.
 */
export const taxIdLabel = concept("taxIdLabel", {
  de: [
    "u(?:msatz)?st(?:euer)?[.\\s-]{0,3}(?:identifikations|id|nr|nummer)(?:[.\\s-]{0,3}(?:nr|nummer))?\\.?",
    "umsatzsteuer",
    "MwSt",
    "USt",
    "Ust",
    "UST",
    "UID",
  ],
  en: [
    "vat (?:id|no\\.?|number|reg(?:istration)?(?: no\\.?)?)",
    "VAT",
    "Vat",
    "tax id",
    "EIN",
  ],
  es: ["CIF", "NIF", "N\\.I\\.F\\."],
  fr: [
    "n° (?:de )?tva(?: intracommunautaire)?",
    "tva intracommunautaire",
    "TVA",
  ],
  it: ["partita iva", "p\\. ?iva"],
  nl: ["btw[- ]?(?:nummer|nr\\.?|id)", "BTW", "Btw"],
  pl: ["NIP"],
  pt: ["NIPC", "NIF"],
});

/** The label of a national tax number, as "Steuernummer" or "Codice Fiscale" is. */
export const taxNumberLabel = concept("taxNumberLabel", {
  de: ["steuernummer", "steuer-?nr\\.?", "st\\.?[\\s-]?nr\\.?"],
  en: ["UTR"],
  es: ["número de identificación fiscal"],
  fr: ["numéro fiscal"],
  it: ["codice fiscale", "C\\. ?F\\.", "c\\. ?f\\."],
  nl: ["fiscaal nummer"],
  pl: ["numer identyfikacji podatkowej"],
  pt: ["número de contribuinte"],
});

/** The company's registered seat, as "Sitz der Gesellschaft" or "Siège social" is. */
export const registeredOffice = concept("registeredOffice", {
  de: ["sitz(?: der gesellschaft)?"],
  en: ["registered office"],
  es: ["domicilio social"],
  fr: ["siège social"],
  it: ["sede legale"],
  nl: ["statutaire zetel"],
  pl: ["siedziba"],
  pt: ["sede social"],
});

/** The share capital, as "Stammkapital" or "capital social" is. */
export const shareCapital = concept("shareCapital", {
  de: ["stammkapital", "grundkapital"],
  en: ["share capital"],
  es: ["capital social"],
  fr: ["capital social", "au capital de"],
  it: ["capitale sociale"],
  nl: ["geplaatst kapitaal", "maatschappelijk kapitaal"],
  pl: ["kapitał zakładowy"],
  pt: ["capital social"],
});

/**
 * The word of a sentence that says where a company is registered, as "registered", "eingetragen"
 * or "immatriculée" is.
 */
export const registrationSentence = concept("registrationSentence", {
  de: ["eingetragen"],
  en: ["registered", "incorporated"],
  es: ["registrad[ao]", "inscrit[ao]"],
  fr: ["immatricul\\p{L}*", "enregistr\\p{L}*", "inscrit\\p{L}*"],
  it: ["iscritt\\p{L}*", "registrat[ao]"],
  nl: ["ingeschreven"],
  pl: ["zarejestrowan\\p{L}*"],
  pt: ["registad[ao]", "registrad[ao]", "matriculad[ao]"],
});

/**
 * Words that tell of a changed or invalid register entry, as "no longer valid" or "geändert" do:
 * a sentence with them is typed news, not a standing notice.
 */
export const registerChange = concept("registerChange", {
  de: [
    "nicht mehr",
    "ungültig",
    "veraltet",
    "geändert",
    "korrigiert",
    "stattdessen",
  ],
  en: [
    "no longer",
    "not valid",
    "invalid",
    "outdated",
    "changed",
    "updated",
    "corrected",
    "instead",
  ],
  es: [
    "ya no",
    "no es válid[ao]",
    "cambiad[ao]",
    "actualizad[ao]",
    "en lugar de",
  ],
  fr: ["plus valable", "n['’]est plus", "modifié", "remplacé"],
  it: ["non più", "non è valid[ao]", "cambiat[ao]", "aggiornat[ao]", "invece"],
  nl: ["niet meer", "ongeldig", "gewijzigd", "in plaats van"],
  pl: ["nieaktualn\\p{L}*", "nieważn\\p{L}*", "zmienion\\p{L}*", "zamiast"],
  pt: ["já não", "inválid[ao]", "alterad[ao]", "atualizad[ao]", "em vez de"],
});

/**
 * Lower-case words that set a new number against an old one, as "new", "alte" or "ancienne" do.
 * Only the lower case counts: a company name such as "Neue Wege GmbH" capitalises them.
 */
export const newOrOld = concept("newOrOld", {
  de: ["neue[nmrs]?", "alte[nmrs]?", "bisherige[nmrs]?"],
  en: ["new", "old", "former"],
  es: ["nuev[ao]s?", "antigu[ao]s?", "anterior"],
  fr: ["ancien(?:ne)?", "nouve(?:au|lle)"],
  it: ["nuov[aoie]", "vecchi[aoe]?", "precedente"],
  nl: ["nieuwe?", "oude?"],
  pl: ["now[yaeo]", "star[yaeo]", "poprzedni"],
  pt: ["nov[ao]s?", "antig[ao]s?"],
});

/**
 * A word that leads from the country of an English registration sentence to its number, as
 * "under" in "Registered in England under number 09876543" does.
 */
export const registrationLink = concept("registrationLink", {
  de: {
    notApplicable:
      "a German register row names the court and the number directly",
  },
  en: ["company", "under", "with"],
  es: {
    notApplicable:
      "a Spanish register row names the register and the sheet directly",
  },
  fr: {
    notApplicable:
      "a French register row names the RCS and the number directly",
  },
  it: {
    notApplicable:
      "an Italian register row names the REA and the number directly",
  },
  nl: {
    notApplicable: "a Dutch register row names the KvK and the number directly",
  },
  pl: {
    notApplicable:
      "a Polish register row names the KRS and the number directly",
  },
  pt: { notApplicable: "a Portuguese register row names the NIPC directly" },
});
