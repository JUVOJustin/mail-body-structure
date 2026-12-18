import { concept } from "./catalog.ts";

/**
 * The label of the sender field that opens a header block of a quoted or forwarded mail, as
 * "Von", "From" or "差出人" is. Many are short everyday words ("De", "Da", "Od"), so a label
 * decides only as the first field of a dated header block.
 */
export const mailHeaderFrom = concept("mailHeaderFrom", {
  ar: ["من"],
  cs: ["od"],
  da: ["fra"],
  de: ["von", "absender"],
  en: ["from"],
  es: ["de"],
  fi: ["lähettäjä"],
  fr: ["de"],
  it: ["da"],
  ja: ["差出人"],
  ko: ["보낸 사람"],
  nb: ["fra"],
  nl: ["van"],
  pl: ["od"],
  pt: ["de"],
  ru: ["от"],
  sv: ["från"],
  tr: ["kimden"],
  zh: ["发件人", "寄件者"],
});

/** The label of the date field of a header block, as "Gesendet", "Sent" or "Date" is. */
export const mailHeaderSent = concept("mailHeaderSent", {
  cs: ["odesláno", "datum"],
  da: ["sendt", "dato"],
  de: ["gesendet(?: am)?", "datum"],
  en: ["sent", "date"],
  es: ["enviado(?: el)?", "fecha"],
  fi: ["lähetetty", "päivämäärä"],
  fr: ["envoyé", "date"],
  it: ["inviato", "data"],
  ja: ["送信日時"],
  ko: ["보낸 날짜"],
  nb: ["sendt", "dato"],
  nl: ["verzonden", "datum"],
  pl: ["wysłano", "data"],
  pt: ["enviada(?: em)?", "enviado", "data"],
  ru: ["отправлено", "дата"],
  sv: ["skickat", "datum"],
  tr: ["gönderildi", "tarih"],
  zh: ["发送时间", "日期"],
});

/** The label of the recipient field of a header block, as "An", "To" or "À" is. */
export const mailHeaderTo = concept("mailHeaderTo", {
  cs: ["komu"],
  da: ["til"],
  de: ["an", "bis", "empfänger"],
  en: ["to"],
  es: ["para"],
  fi: ["vastaanottaja"],
  fr: ["à", "a"],
  it: ["a"],
  ja: ["宛先"],
  ko: ["받는 사람"],
  nb: ["til"],
  nl: ["aan"],
  pl: ["do"],
  pt: ["para"],
  ru: ["кому"],
  sv: ["till"],
  tr: ["kime"],
  zh: ["收件人"],
});

/** The label of the copy field of a header block, as "Cc", "DW" or "Kopia" is. */
export const mailHeaderCc = concept("mailHeaderCc", {
  cs: ["kopie"],
  da: ["cc", "kopi"],
  de: ["cc", "kopie"],
  en: ["cc", "bcc"],
  es: ["cc"],
  fi: ["kopio", "kopia"],
  fr: ["cc"],
  it: ["cc"],
  ko: ["참조"],
  nb: ["kopi"],
  nl: ["cc"],
  pl: ["dw", "kopia"],
  pt: ["cc"],
  ru: ["копия"],
  sv: ["kopia"],
  tr: ["bilgi"],
  zh: ["抄送"],
});

/** The label of the subject field of a header block, as "Betreff", "Subject" or "件名" is. */
export const mailHeaderSubject = concept("mailHeaderSubject", {
  cs: ["předmět"],
  da: ["emne"],
  de: ["betreff"],
  en: ["subject"],
  es: ["asunto"],
  fi: ["aihe"],
  fr: ["objet"],
  it: ["oggetto"],
  ja: ["件名"],
  ko: ["제목"],
  nb: ["emne"],
  nl: ["onderwerp"],
  pl: ["temat"],
  pt: ["assunto"],
  ru: ["тема"],
  sv: ["ämne"],
  tr: ["konu"],
  zh: ["主题", "主旨"],
});

/** The label of the importance field that Outlook adds to a header block. */
export const mailHeaderImportance = concept("mailHeaderImportance", {
  de: ["wichtigkeit"],
  en: ["importance"],
  es: { notApplicable: "Spanish Outlook headers carry no importance row" },
  fr: ["importance"],
  it: { notApplicable: "Italian Outlook headers carry no importance row" },
  nl: { notApplicable: "Dutch Outlook headers carry no importance row" },
  pl: { notApplicable: "Polish Outlook headers carry no importance row" },
  pt: { notApplicable: "Portuguese Outlook headers carry no importance row" },
});

/**
 * The labels of a header block that web forms also write above a submitted message, so that a
 * block opened by one needs a date with digits, as "Absender:" and "Gesendet am:" do.
 */
export const formFieldLabel = concept("formFieldLabel", {
  de: ["absender", "gesendet am"],
  en: { notApplicable: "English forms write no mail header labels" },
  es: { notApplicable: "Spanish forms write no mail header labels" },
  fr: { notApplicable: "French forms write no mail header labels" },
  it: { notApplicable: "Italian forms write no mail header labels" },
  nl: { notApplicable: "Dutch forms write no mail header labels" },
  pl: { notApplicable: "Polish forms write no mail header labels" },
  pt: { notApplicable: "Portuguese forms write no mail header labels" },
});

/**
 * A subject prefix that marks a reply, as "AW", "RE" or "Odp" does. A prefix that another
 * language's `forwardPrefix` also lists, as "VS" is, proves neither on its own.
 */
export const replyPrefix = concept("replyPrefix", {
  cs: ["odp"],
  da: ["sv"],
  de: ["aw", "antw(?:ort)?"],
  en: ["re"],
  es: ["re"],
  fi: ["vs"],
  fr: ["re"],
  hu: ["vá"],
  it: ["r", "rif"],
  nb: ["sv"],
  nl: ["antw"],
  pl: ["odp"],
  pt: ["re", "res"],
  ru: ["отв"],
  sv: ["sv"],
  tr: ["ynt"],
});

/**
 * A subject prefix that marks a forward, as "WG", "Fwd" or "TR" does. In a header block, a
 * prefix that a reply shares decides only after a subject label of a language that forwards
 * with it, as the Danish "Emne: VS:" does.
 */
export const forwardPrefix = concept("forwardPrefix", {
  cs: ["př"],
  da: ["vs"],
  de: ["wg"],
  en: ["fw", "fwd"],
  es: ["rv", "reenv"],
  fi: ["vl"],
  fr: ["tr", "wtr"],
  hu: ["tov"],
  it: ["i"],
  nb: ["vs"],
  nl: ["doorst"],
  pl: ["pd"],
  pt: ["enc"],
  ru: ["пересл"],
  sv: ["vb"],
  tr: ["ilt"],
});

/**
 * The words of a banner that introduces an original message in reply history, as
 * "-----Ursprüngliche Nachricht-----" does.
 */
export const originalMessageBanner = concept("originalMessageBanner", {
  cs: ["původní zpráva"],
  da: ["oprindelig meddelelse"],
  de: ["ursprüngliche nachricht", "originalnachricht"],
  en: ["original message"],
  es: ["mensaje original"],
  fi: ["alkuperäinen viesti"],
  fr: ["message d'origine"],
  it: ["messaggio originale"],
  ja: ["元のメッセージ"],
  nb: ["opprinnelig melding"],
  nl: ["oorspronkelijk bericht"],
  pl: ["oryginalna wiadomość"],
  pt: ["mensagem original"],
  ru: ["исходное сообщение"],
  sv: ["ursprungligt meddelande"],
});

/**
 * The words of a banner that introduces a forwarded message, as "---------- Forwarded message
 * ---------" or Apple Mail's "Anfang der weitergeleiteten Nachricht:" does.
 */
export const forwardedMessageBanner = concept("forwardedMessageBanner", {
  ar: ["الرسالة المعاد توجيهها"],
  cs: ["přeposlaná zpráva"],
  da: ["videresendt meddelelse"],
  de: [
    "weitergeleitete nachricht",
    "anfang der weitergeleiteten(?: nachricht| e-mail)?",
  ],
  en: ["(?:begin )?forwarded message"],
  es: ["(?:inicio del )?mensaje reenviado"],
  fi: ["välitetty viesti"],
  fr: ["message transféré", "(?:début du )?message réexpédié"],
  it: ["(?:inizio (?:del )?)?messaggio inoltrato"],
  ja: ["転送メッセージ"],
  nb: ["videresendt melding"],
  nl: ["(?:begin )?doorgestuurd bericht"],
  pl: [
    "wiadomość przekazana",
    "przekazana wiadomość",
    "(?:początek )?przekazywanej wiadomości",
  ],
  pt: ["mensagem encaminhada", "mensagem reencaminhada"],
  sv: ["vidarebefordrat meddelande"],
  tr: ["yönlendirilen ileti(?: başlangıcı)?"],
});

/**
 * The start of a word that calls a message forwarded, as "weitergeleitet" or "Forward" does. It
 * decides only in the first line of a client's quotation, in a banner or before a colon.
 */
export const forwardedWord = concept("forwardedWord", {
  cs: ["přeposlan"],
  da: ["videresend"],
  de: ["weitergeleitet"],
  en: ["forward"],
  es: ["reenviado"],
  fi: ["välitet"],
  fr: ["transféré", "réexpédié"],
  hu: ["továbbított"],
  it: ["inoltrato"],
  nb: ["videresend"],
  nl: ["doorgestuurd"],
  pl: ["przekaz"],
  pt: ["encaminhad", "reencaminhad"],
  sv: ["vidarebefordra"],
  tr: ["iletilen", "yönlendirilen"],
});

/**
 * Outlook's banner above a message from a sender the recipient rarely hears from, before the
 * sender's mailbox, as "You don't often get email from" is.
 */
export const firstContactBanner = concept("firstContactBanner", {
  de: ["Sie erhalten nicht (?:häufig|oft) E-Mails von"],
  en: ["You (?:don['’]t|do not) often get email from"],
  es: { notApplicable: "the Spanish banner of Outlook is not verified" },
  fr: { notApplicable: "the French banner of Outlook is not verified" },
  it: { notApplicable: "the Italian banner of Outlook is not verified" },
  nl: { notApplicable: "the Dutch banner of Outlook is not verified" },
  pl: { notApplicable: "the Polish banner of Outlook is not verified" },
  pt: { notApplicable: "the Portuguese banner of Outlook is not verified" },
});

/** The link text that ends Outlook's first-contact banner, as "Learn why this is important" is. */
export const firstContactLink = concept("firstContactLink", {
  de: ["Erfahren Sie, warum dies wichtig ist"],
  en: ["Learn why this is important"],
  es: { notApplicable: "the Spanish banner of Outlook is not verified" },
  fr: { notApplicable: "the French banner of Outlook is not verified" },
  it: { notApplicable: "the Italian banner of Outlook is not verified" },
  nl: { notApplicable: "the Dutch banner of Outlook is not verified" },
  pl: { notApplicable: "the Polish banner of Outlook is not verified" },
  pt: { notApplicable: "the Portuguese banner of Outlook is not verified" },
});

/**
 * The wording of a line that attributes the quotation below it, as "On … wrote:" or
 * "Am … schrieb …:" is, with its colon. It needs no clock time on the line.
 */
export const replyAttribution = concept("replyAttribution", {
  de: [
    "Am .(?:(?! schrieb ).)* schrieb .+:",
    ".(?:(?! schrieb am ).)* schrieb am .+:",
  ],
  en: ["On .+ wrote:"],
  es: { notApplicable: "the Spanish wording needs a clock time on the line" },
  fr: ["Le .+ a écrit ?:"],
  it: { notApplicable: "the Italian wording needs a clock time on the line" },
  nl: { notApplicable: "the Dutch wording needs a clock time on the line" },
  pl: { notApplicable: "the Polish wording needs a clock time on the line" },
  pt: {
    notApplicable: "the Portuguese wording needs a clock time on the line",
  },
});

/**
 * The wording of an attribution that counts only with a clock time on the line, as
 * "El … escribió" or "Op … schreef …" does, without its colon.
 */
export const stampedReplyAttribution = concept("stampedReplyAttribution", {
  de: [
    "Am .(?:(?! hat ).)* hat .+ geschrieben",
    ".(?:(?! hat am ).)* hat am .+ geschrieben",
  ],
  en: { notApplicable: "the English wording stands without a clock time" },
  es: ["El .+ escribió"],
  fr: { notApplicable: "the French wording stands without a clock time" },
  it: ["Il .+ ha scritto"],
  nl: ["Op .(?:(?! schreef ).)* schreef .+"],
  pl: {
    notApplicable:
      "Polish attributions are read by their date and mailbox or by client markup",
  },
  pt: ["Em .+ escreveu"],
});

/** The word that opens an attribution before its date, as "On", "Le" or "Il giorno" does. */
export const attributionOpener = concept("attributionOpener", {
  de: { notApplicable: "German puts the verb second, before the sender" },
  en: ["On"],
  es: ["El"],
  fr: ["Le"],
  it: ["Il(?: giorno)?"],
  nl: { notApplicable: "Dutch puts the verb second, before the sender" },
  pl: { notApplicable: "Polish attributions open with the date itself" },
  pt: ["Em"],
});

/** The verb that ends an attribution after its sender, as "wrote" or "a écrit" does. */
export const attributionVerb = concept("attributionVerb", {
  de: { notApplicable: "German puts the verb second, before the sender" },
  en: ["wrote"],
  es: ["escribió"],
  fr: ["a écrit"],
  it: ["ha scritto"],
  nl: { notApplicable: "Dutch puts the verb second, before the sender" },
  pl: { notApplicable: "Polish attributions open with the date itself" },
  pt: ["escreveu"],
});

/**
 * A particle inside a name, as "von", "van" or "de la" are: it may follow the first word of a
 * sender's name in lower case.
 */
export const nameParticle = concept("nameParticle", {
  ar: ["bin", "ibn", "al", "el"],
  de: ["von", "vom", "zu", "zur", "der", "den"],
  en: { notApplicable: "English names take no particles of their own" },
  es: ["de", "del", "la", "los", "las"],
  fr: ["de", "du", "des", "la", "le"],
  intl: ["&"],
  it: ["di", "da", "del", "della"],
  nl: ["van", "de", "den", "der", "ten", "ter"],
  pl: { notApplicable: "Polish names take no particles" },
  pt: ["da", "dos", "das", "de"],
});

/** A word that joins two names of one sender, as "and" or "und" does. */
export const nameConjunction = concept("nameConjunction", {
  de: ["und"],
  en: ["and", "of", "via"],
  es: ["y"],
  fr: ["et"],
  it: ["e"],
  nl: { notApplicable: "Dutch sender names are read without a conjunction" },
  pl: { notApplicable: "Polish sender names are read without a conjunction" },
  pt: ["e"],
});

/**
 * An article, pronoun or determiner that is no part of a sender's name, as "the", "ich" or
 * "nous" is.
 */
export const functionWord = concept("functionWord", {
  de: [
    "der",
    "die",
    "das",
    "dem",
    "ein",
    "eine",
    "einen",
    "einem",
    "einer",
    "mir",
    "mich",
    "uns",
    "wir",
    "ich",
    "ihr",
    "ihre",
    "ihrem",
    "ihren",
    "sie",
    "er",
    "unser",
    "unsere",
    "unserem",
    "mein",
    "meine",
    "dein",
    "deine",
    "sein",
    "seine",
    "dieser",
    "diese",
    "dieses",
    "jemand",
    "niemand",
    "jeder",
    "jede",
    "alle",
    "man",
    "folgendes",
  ],
  en: [
    "the",
    "this",
    "that",
    "these",
    "those",
    "me",
    "us",
    "my",
    "our",
    "we",
    "you",
    "your",
    "he",
    "she",
    "they",
    "his",
    "her",
    "its",
    "their",
    "someone",
    "somebody",
    "anyone",
    "anybody",
    "everyone",
    "everybody",
    "nobody",
  ],
  es: [
    "yo",
    "lo",
    "su",
    "sus",
    "este",
    "esta",
    "estos",
    "estas",
    "ese",
    "esa",
    "usted",
    "ustedes",
    "alguien",
    "nadie",
    "nuestro",
    "nuestra",
  ],
  fr: [
    "les",
    "un",
    "une",
    "nous",
    "moi",
    "vous",
    "notre",
    "votre",
    "nos",
    "vos",
    "ce",
    "cet",
    "cette",
    "ces",
    "son",
    "sa",
    "ses",
    "leur",
    "leurs",
    "il",
    "elle",
    "ils",
    "elles",
    "quelqu['’]un",
    "personne",
  ],
  it: [
    "il",
    "gli",
    "noi",
    "lei",
    "lui",
    "loro",
    "questo",
    "questa",
    "questi",
    "queste",
    "quello",
    "quella",
    "qualcuno",
    "nessuno",
    "suo",
    "sua",
    "nostro",
    "nostra",
  ],
  nl: { notApplicable: "Dutch sender names are read without this list" },
  pl: { notApplicable: "Polish sender names are read without this list" },
  pt: { notApplicable: "Portuguese sender names are read without this list" },
});

/**
 * A capitalized word that is a name or an article, as "Le" or "Mon" is: it counts as a name
 * only as the first of several words.
 */
export const articleOrName = concept("articleOrName", {
  de: { notApplicable: "German articles are never names" },
  en: ["A", "An"],
  es: ["El", "Los", "Las", "Mi", "Tu"],
  fr: ["Le", "La", "Mon", "Ma"],
  it: { notApplicable: "Italian articles are read as function words" },
  nl: { notApplicable: "Dutch articles are read as name particles" },
  pl: { notApplicable: "Polish has no articles" },
  pt: { notApplicable: "Portuguese articles are read as name particles" },
});

/**
 * The start of a request addressed to the reader, as "Please" or "Bitte" is, which no
 * attributed sender's name starts with.
 */
export const addressedRequestStart = concept("addressedRequestStart", {
  de: ["bitte"],
  en: ["call", "contact", "email", "send", "please"],
  es: { notApplicable: "no Spanish request was seen before a mailbox" },
  fr: { notApplicable: "no French request was seen before a mailbox" },
  it: { notApplicable: "no Italian request was seen before a mailbox" },
  nl: { notApplicable: "no Dutch request was seen before a mailbox" },
  pl: { notApplicable: "no Polish request was seen before a mailbox" },
  pt: { notApplicable: "no Portuguese request was seen before a mailbox" },
});

/**
 * A word that points at a text the author asks about, as "this" or "folgende" in "Is this
 * signature right?" does.
 */
export const quotedTextPointer = concept("quotedTextPointer", {
  de: ["diese[snrm]?", "folgende[snrm]?"],
  en: ["this", "following", "below"],
  es: { notApplicable: "questions about a Spanish text are not read yet" },
  fr: ["ce", "cette", "suivant[e]?"],
  it: { notApplicable: "questions about an Italian text are not read yet" },
  nl: { notApplicable: "questions about a Dutch text are not read yet" },
  pl: { notApplicable: "questions about a Polish text are not read yet" },
  pt: { notApplicable: "questions about a Portuguese text are not read yet" },
});

/** A noun for a text the author asks about, as "signature" or "Hinweis" is. */
export const quotedTextNoun = concept("quotedTextNoun", {
  de: ["text", "signatur", "hinweis", "formulierung", "klausel"],
  en: ["text", "wording", "notice", "disclaimer", "signature", "footer"],
  es: { notApplicable: "questions about a Spanish text are not read yet" },
  fr: ["texte", "signature"],
  it: { notApplicable: "questions about an Italian text are not read yet" },
  nl: { notApplicable: "questions about a Dutch text are not read yet" },
  pl: { notApplicable: "questions about a Polish text are not read yet" },
  pt: { notApplicable: "questions about a Portuguese text are not read yet" },
});
