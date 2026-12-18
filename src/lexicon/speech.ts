import { concept } from "./catalog.ts";

/** A word by which the writer speaks of themselves, as "ich", "my" or "mijn" does. */
export const firstPerson = concept("firstPerson", {
  cs: ["já", "mně", "můj"],
  da: ["jeg", "mig"],
  de: ["ich", "mir", "mich", "mein(?:e[mnrs]?)?"],
  en: ["i", "me", "my"],
  es: ["yo", "mi", "mis"],
  fr: ["je", "j['’]", "moi"],
  it: ["io", "mio", "mia", "mi"],
  nl: ["ik", "mij", "mijn"],
  pl: ["ja", "mnie", "mój", "moja"],
  pt: ["eu", "meu", "minha"],
  sv: ["jag", "mig"],
});

/** A word for here or attached that hands over what follows, as "anbei" or "here" does. */
export const leadIn = concept("leadIn", {
  de: ["hier", "hierhin", "hierher", "anbei"],
  en: ["here"],
  es: ["aquí"],
  fr: ["ici"],
  it: ["qui"],
  nl: { notApplicable: "Dutch lead-ins are not read yet" },
  pl: { notApplicable: "Polish lead-ins are not read yet" },
  pt: { notApplicable: "Portuguese lead-ins are not read yet" },
});

/** A word that points to the rows below, as "unten", "below" or "ci-dessous" does. */
export const belowWord = concept("belowWord", {
  de: [
    "unten",
    "darunter",
    "untenstehend\\p{L}*",
    "nachfolgend\\p{L}*",
    "folgend\\p{L}*",
  ],
  en: ["below", "following", "underneath"],
  es: ["abajo", "siguiente\\p{L}*"],
  fr: ["ci-dessous", "suivant\\p{L}*"],
  it: ["sotto", "seguent\\p{L}*"],
  nl: ["hieronder", "onderstaand\\p{L}*"],
  pl: { notApplicable: "Polish words for below are not read yet" },
  pt: { notApplicable: "Portuguese words for below are not read yet" },
});

/**
 * A clause by which a writer asks to be told, as "geben Sie mir bitte kurz Bescheid" or "let me
 * know" does.
 */
export const notifyMe = concept("notifyMe", {
  de: [
    "(?:geben|sagen) sie (?:mir|uns)(?: bitte)?(?: (?:kurz|umgehend|sofort))? bescheid",
    "(?:benachrichtigen|informieren|kontaktieren|verständigen) sie (?:mich|uns)",
    "teilen sie (?:mir|uns)(?: dies| das)? mit",
  ],
  en: ["(?:notify|inform|tell|contact) me", "let me know"],
  es: { notApplicable: "Spanish requests to be told are not read yet" },
  fr: ["prévenez-moi", "avisez-moi"],
  it: { notApplicable: "Italian requests to be told are not read yet" },
  nl: { notApplicable: "Dutch requests to be told are not read yet" },
  pl: { notApplicable: "Polish requests to be told are not read yet" },
  pt: { notApplicable: "Portuguese requests to be told are not read yet" },
});

/**
 * The start of a row that sends the reader to somebody else, as "Bitte wenden Sie sich an",
 * "Ihr Ansprechpartner" or "Please contact our" does.
 */
export const referralLead = concept("referralLead", {
  de: [
    "bitte\\s+(?:rufen|ruf|kontaktier|wende)",
    "(?:ihr|dein|euer)\\s+ansprechpartner(?!\\p{L})",
  ],
  en: ["(?:please\\s+)?(?:call|contact)\\s+(?:the|our)(?!\\p{L})"],
  es: ["(?:por favor[, ]+)?contacte\\s"],
  fr: ["(?:veuillez\\s+)?contactez\\s"],
  it: { notApplicable: "Italian referrals are not read yet" },
  nl: { notApplicable: "Dutch referrals are not read yet" },
  pl: { notApplicable: "Polish referrals are not read yet" },
  pt: { notApplicable: "Portuguese referrals are not read yet" },
});

/**
 * Words by which a row names somebody else's contact details, as "Kontaktdaten von", "their
 * contact details" or "datos de contacto de" do.
 */
export const referral = concept("referral", {
  de: ["kontaktdaten (?:von|unser)", "(?:seine|ihre|deren) kontaktdaten"],
  en: [
    "contact (?:this|the following|our supplier)",
    "(?:their|her|his) contact details",
    "(?:the following|the selected) contact",
  ],
  es: ["datos de contacto de"],
  fr: ["(?:ses|leurs) coordonnées", "coordonnées (?:du|de notre)"],
  it: { notApplicable: "Italian referrals are not read yet" },
  ja: ["(?:担当者|先方)の連絡先"],
  nl: { notApplicable: "Dutch referrals are not read yet" },
  pl: { notApplicable: "Polish referrals are not read yet" },
  pt: { notApplicable: "Portuguese referrals are not read yet" },
  zh: ["(?:对方|對方)的(?:联系方式|聯絡方式)"],
});

/**
 * A word that the writer or the office is away or closed, as "Urlaub", "out of office",
 * "krank" or "vacances" is.
 */
export const absence = concept("absence", {
  de: [
    "urlaub",
    "ferien",
    "betriebsferien",
    "pause",
    "betriebsruhe",
    "geschlossen",
    "abwesen\\p{L}*",
    "elternzeit",
    "krank",
    "mutterschutz",
    "homeoffice",
    "vertretung",
    "erreichbar",
    "unterwegs",
    "zurück",
    "frei",
  ],
  en: [
    "out of (?:the )?office",
    "on leave",
    "annual leave",
    "vacation",
    "holidays?",
    "closed",
    "absent",
    "leave",
    "sick",
    "away",
    "unavailable",
    "ooo",
    "back(?!\\s*(?:office|end))",
  ],
  es: ["vacaciones", "cerrado", "ausente"],
  fr: ["congé", "fermé", "fermeture", "vacances", "retour"],
  it: ["ferie", "chiuso", "assente"],
  nl: ["vakantie", "gesloten", "afwezig", "ziek", "terug"],
  pl: { notApplicable: "Polish absences are not read yet" },
  pt: { notApplicable: "Portuguese absences are not read yet" },
});

/** The name of a month, as "Januar", "March" or "décembre" is. */
export const monthName = concept("monthName", {
  de: [
    "Januar",
    "Februar",
    "März",
    "April",
    "Mai",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "Dezember",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  es: { notApplicable: "Spanish month names are not read yet" },
  fr: [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
  ],
  it: { notApplicable: "Italian month names are not read yet" },
  nl: { notApplicable: "Dutch month names are not read yet" },
  pl: { notApplicable: "Polish month names are not read yet" },
  pt: { notApplicable: "Portuguese month names are not read yet" },
});

/** The start of a month's name, as "Jan", "Okt" or "févr" is: a date reads it with any ending. */
export const monthAbbreviation = concept("monthAbbreviation", {
  de: ["mär", "mai", "okt", "dez"],
  en: [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ],
  es: { notApplicable: "Spanish month abbreviations are not read yet" },
  fr: ["janv", "févr", "avr", "juil", "déc"],
  it: { notApplicable: "Italian month abbreviations are not read yet" },
  nl: { notApplicable: "Dutch month abbreviations are not read yet" },
  pl: { notApplicable: "Polish month abbreviations are not read yet" },
  pt: { notApplicable: "Portuguese month abbreviations are not read yet" },
});

/** A day relative to today, as "heute", "tomorrow" or "demain" is. */
export const relativeDay = concept("relativeDay", {
  de: ["heute", "morgen", "übermorgen", "gestern"],
  en: ["today", "tomorrow", "tonight", "yesterday"],
  es: ["hoy", "mañana"],
  fr: ["aujourd['’]hui", "demain"],
  it: ["oggi", "domani"],
  nl: ["vandaag"],
  pl: { notApplicable: "Polish relative days are not read yet" },
  pt: { notApplicable: "Portuguese relative days are not read yet" },
});

/** A day of the week, as "Montag", "fridays" or "mardi" is. */
export const weekday = concept("weekday", {
  de: [
    "montags?",
    "dienstags?",
    "mittwochs?",
    "donnerstags?",
    "freitags?",
    "samstags?",
    "sonntags?",
  ],
  en: [
    "mondays?",
    "tuesdays?",
    "wednesdays?",
    "thursdays?",
    "fridays?",
    "saturdays?",
    "sundays?",
  ],
  es: { notApplicable: "Spanish weekdays are not read yet" },
  fr: ["lundi", "mardi", "mercredi", "jeudi", "vendredi"],
  it: { notApplicable: "Italian weekdays are not read yet" },
  nl: { notApplicable: "Dutch weekdays are not read yet" },
  pl: { notApplicable: "Polish weekdays are not read yet" },
  pt: { notApplicable: "Portuguese weekdays are not read yet" },
});

/** A part of a day, a week or the year, as "Wochenende", "afternoon" or "Feiertage" is. */
export const dayPart = concept("dayPart", {
  de: [
    "wochenende",
    "woche",
    "vormittags?",
    "nachmittags?",
    "abends",
    "feiertage",
    "festtage",
  ],
  en: ["weekend", "week", "mornings?", "afternoons?", "evenings?"],
  es: { notApplicable: "Spanish parts of the day are not read yet" },
  fr: { notApplicable: "French parts of the day are not read yet" },
  it: { notApplicable: "Italian parts of the day are not read yet" },
  nl: { notApplicable: "Dutch uses 'week' and 'weekend', listed under en" },
  pl: { notApplicable: "Polish parts of the day are not read yet" },
  pt: { notApplicable: "Portuguese parts of the day are not read yet" },
});

/** A preposition that bounds a time, as "bis", "since" or "jusqu'à" does. */
export const timePreposition = concept("timePreposition", {
  de: ["bis", "ab", "seit"],
  en: ["until", "till", "since"],
  es: ["hasta"],
  fr: ["jusqu['’]\\p{L}*"],
  it: ["fino"],
  nl: ["tot"],
  pl: { notApplicable: "Polish time prepositions are not read yet" },
  pt: { notApplicable: "Portuguese time prepositions are not read yet" },
});

/**
 * A word that tells the state of something, as "erledigt", "approved", "ja" or "is" does: a
 * short row with it answers the mail.
 */
export const statusWord = concept("statusWord", {
  de: [
    "folgt",
    "folgen",
    "kommt",
    "steht",
    "genügt",
    "reicht",
    "passt",
    "erteilt",
    "erledigt",
    "geprüft",
    "geklärt",
    "gebucht",
    "bezahlt",
    "überwiesen",
    "bestätigt",
    "freigegeben",
    "gesendet",
    "verschickt",
    "anbei",
    "wieder",
    "gerne",
    "fertig",
    "klar",
    "einverstanden",
    "abgelehnt",
    "offen",
    "ja",
    "nein",
    "bin",
    "ist",
    "sind",
    "war",
    "habe",
    "hat",
    "wird",
    "werde",
  ],
  en: [
    "approved",
    "done",
    "confirmed",
    "agreed",
    "accepted",
    "rejected",
    "declined",
    "received",
    "noted",
    "sent",
    "attached",
    "follows",
    "pending",
    "finished",
    "completed",
    "ok",
    "okay",
    "yes",
    "no",
    "is",
    "are",
    "was",
    "were",
  ],
  es: { notApplicable: "Spanish status words are not read yet" },
  fr: { notApplicable: "French status words are not read yet" },
  it: { notApplicable: "Italian status words are not read yet" },
  nl: { notApplicable: "Dutch status words are not read yet" },
  pl: { notApplicable: "Polish status words are not read yet" },
  pt: { notApplicable: "Portuguese status words are not read yet" },
});

/** A seasonal wish, as "Frohe Weihnachten" or "Happy new year" is. */
export const seasonWish = concept("seasonWish", {
  de: ["frohe", "frohes", "fröhliche", "weihnachten", "ostern", "neujahr"],
  en: ["happy", "merry", "christmas", "easter", "new year", "season['’]?s"],
  es: { notApplicable: "Spanish seasonal wishes are not read yet" },
  fr: { notApplicable: "French seasonal wishes are not read yet" },
  it: { notApplicable: "Italian seasonal wishes are not read yet" },
  nl: { notApplicable: "Dutch seasonal wishes are not read yet" },
  pl: { notApplicable: "Polish seasonal wishes are not read yet" },
  pt: { notApplicable: "Portuguese seasonal wishes are not read yet" },
});

/** A word that names an event, as "Kongress", "webinar" or "save the date" does. */
export const event = concept("event", {
  de: [
    "kongress",
    "tagung",
    "messe",
    "webinar",
    "konferenz",
    "veranstaltung",
    "findet",
  ],
  en: ["conference", "event", "save the date"],
  es: { notApplicable: "Spanish event words are not read yet" },
  fr: { notApplicable: "French event words are not read yet" },
  it: { notApplicable: "Italian event words are not read yet" },
  nl: { notApplicable: "Dutch event words are not read yet" },
  pl: { notApplicable: "Polish event words are not read yet" },
  pt: { notApplicable: "Portuguese event words are not read yet" },
});

/**
 * A word that negates, cancels or replaces something, as "entfällt", "postponed" or
 * "stattdessen" does: an event row with it is news.
 */
export const eventChange = concept("eventChange", {
  de: [
    "nicht",
    "kein\\p{L}*",
    "entfällt",
    "abgesagt",
    "verschoben",
    "stattdessen",
  ],
  en: ["not", "cancel+ed", "postponed", "rescheduled", "instead", "no longer"],
  es: { notApplicable: "Spanish event changes are not read yet" },
  fr: { notApplicable: "French event changes are not read yet" },
  it: { notApplicable: "Italian event changes are not read yet" },
  nl: { notApplicable: "Dutch event changes are not read yet" },
  pl: { notApplicable: "Polish event changes are not read yet" },
  pt: { notApplicable: "Portuguese event changes are not read yet" },
});

/** A word that opens a notice to the reader, as "Achtung" or "Important" does. */
export const attentionHeading = concept("attentionHeading", {
  de: ["achtung", "hinweis", "wichtig"],
  en: ["notice", "important"],
  es: { notApplicable: "Spanish attention words are not read yet" },
  fr: { notApplicable: "French attention words are not read yet" },
  it: { notApplicable: "Italian attention words are not read yet" },
  nl: { notApplicable: "Dutch attention words are not read yet" },
  pl: { notApplicable: "Polish attention words are not read yet" },
  pt: { notApplicable: "Portuguese attention words are not read yet" },
});

/** A word that tells where or since when the sender is, as "Umzug", "seit" or "moved" does. */
export const relocationWord = concept("relocationWord", {
  de: ["seit", "ab", "standort", "umzug", "erreichbar", "ist"],
  en: ["located", "moved"],
  es: { notApplicable: "Spanish relocation words are not read yet" },
  fr: { notApplicable: "French relocation words are not read yet" },
  it: { notApplicable: "Italian relocation words are not read yet" },
  nl: { notApplicable: "Dutch relocation words are not read yet" },
  pl: { notApplicable: "Polish relocation words are not read yet" },
  pt: { notApplicable: "Portuguese relocation words are not read yet" },
});

/** The question that opens a help row, as "Questions" or "Fragen" does before its "?". */
export const helpLead = concept("helpLead", {
  de: ["(?:noch |haben sie |hast du )?fragen", "brauchen sie hilfe"],
  en: ["(?:any |got |have |still have )?questions", "need (?:any )?help"],
  es: ["¿?preguntas"],
  fr: ["des questions", "besoin d['’]aide"],
  it: ["domande"],
  nl: ["vragen"],
  pl: { notApplicable: "Polish help questions are not read yet" },
  pt: { notApplicable: "Portuguese help questions are not read yet" },
});

/** The name of a help or support page, as "help center", "Kundenservice" or "FAQ" is. */
export const helpPage = concept("helpPage", {
  de: [
    "hilfe(?:-?(?:center|bereich|seiten?))?",
    "kundenservice",
    "kontakt(?:formular)?",
  ],
  en: [
    "help ?(?:center|centre|desk)",
    "support(?:-?(?:center|team|seite))?",
    "customer (?:service|support)",
    "faq",
    "contact us",
  ],
  es: ["centro (?:de )?ayuda"],
  fr: ["centre d['’]aide"],
  it: { notApplicable: "Italian help pages are not read yet" },
  nl: { notApplicable: "Dutch help pages are not read yet" },
  pl: { notApplicable: "Polish help pages are not read yet" },
  pt: { notApplicable: "Portuguese help pages are not read yet" },
});

/**
 * An article or a possessive before a noun, as "dem", "the", "our" or "notre" is: a place or a
 * page named with one is a phrase, not a bare name.
 */
export const determiner = concept("determiner", {
  de: [
    "dem",
    "der",
    "den",
    "des",
    "die",
    "das",
    "einem",
    "einer",
    "meinem",
    "meiner",
    "unser(?:em|en|er)?",
  ],
  en: ["the", "a", "an", "my", "our"],
  es: ["el", "los", "las", "nuestro"],
  fr: ["le", "la", "les", "l['’]\\p{L}*", "notre"],
  it: ["il", "lo"],
  nl: {
    notApplicable:
      "Dutch places a closing with 'uit', which is not read, so no article follows a read preposition",
  },
  pl: { notApplicable: "Polish has no articles" },
  pt: { notApplicable: "Portuguese articles are not read yet" },
});

/** A possessive that addresses the reader, as "your", "Ihr" or "votre" before a team does. */
export const yourDeterminer = concept("yourDeterminer", {
  de: ["ihr", "dein", "euer", "eure"],
  en: ["your"],
  es: ["su", "tu"],
  fr: ["votre", "vos"],
  it: ["il vostro"],
  nl: ["uw", "jullie"],
  pl: { notApplicable: "Polish team sign-offs are not read yet" },
  pt: { notApplicable: "Portuguese team sign-offs are not read yet" },
});

/** A noun for a team, as "team", "équipe" or "squadra" is. */
export const teamNoun = concept("teamNoun", {
  de: { notApplicable: "German uses 'Team', listed under en" },
  en: ["team", "teams", "crew"],
  es: ["equipo"],
  fr: ["équipe"],
  it: ["squadra"],
  nl: { notApplicable: "Dutch uses 'team', listed under en" },
  pl: { notApplicable: "Polish team names are not read yet" },
  pt: { notApplicable: "Portuguese team names are not read yet" },
});

/** A noun for the service desk a team signs as, as "support" or "service" is. */
export const supportNoun = concept("supportNoun", {
  de: { notApplicable: "German uses 'Support' and 'Service', listed under en" },
  en: ["support", "service"],
  es: { notApplicable: "Spanish service desks are not read yet" },
  fr: { notApplicable: "French uses 'service', listed under en" },
  it: { notApplicable: "Italian service desks are not read yet" },
  nl: { notApplicable: "Dutch uses 'support' and 'service', listed under en" },
  pl: { notApplicable: "Polish service desks are not read yet" },
  pt: { notApplicable: "Portuguese service desks are not read yet" },
});

/** A word for a meeting or a call, as "Besprechung", "meeting" or "réunion" is. */
export const meetingWord = concept("meetingWord", {
  de: ["besprechung", "konferenz", "anruf"],
  en: ["meeting", "conference", "webinar", "\\bcall\\b"],
  es: ["reuni[óo]n"],
  fr: ["r[ée]union"],
  it: ["riunione"],
  nl: ["vergadering"],
  pl: { notApplicable: "Polish meeting words are not read yet" },
  pt: { notApplicable: "Portuguese meeting words are not read yet" },
});

/** A word that invites to join a meeting, as "beitreten", "join" or "rejoindre" does. */
export const meetingJoin = concept("meetingJoin", {
  de: ["beitreten", "teilnehmen", "nehmen sie", "klicken"],
  en: ["join", "click", "computer", "\\bapp\\b"],
  es: ["unirse"],
  fr: ["rejoindre"],
  it: ["partecipa"],
  nl: ["deelnemen"],
  pl: { notApplicable: "Polish join words are not read yet" },
  pt: { notApplicable: "Portuguese join words are not read yet" },
});

/** The name of an online meeting service, as "Zoom" or "Teams" is. */
export const meetingService = concept("meetingService", {
  de: { notApplicable: "service names are the same in every language" },
  en: { notApplicable: "service names are the same in every language" },
  es: { notApplicable: "service names are the same in every language" },
  fr: { notApplicable: "service names are the same in every language" },
  intl: ["zoom", "teams", "webex", "google meet", "jitsi"],
  it: { notApplicable: "service names are the same in every language" },
  nl: { notApplicable: "service names are the same in every language" },
  pl: { notApplicable: "service names are the same in every language" },
  pt: { notApplicable: "service names are the same in every language" },
});

/** A word of dialling into a meeting, as "Einwahl", "passcode" or "PIN" is. */
export const dialIn = concept("dialIn", {
  de: ["einwahl", "kenncode"],
  en: ["dial", "passcode", "\\bpin\\b", "\\bid\\b"],
  es: { notApplicable: "Spanish dial-in words are not read yet" },
  fr: { notApplicable: "French dial-in words are not read yet" },
  it: { notApplicable: "Italian dial-in words are not read yet" },
  nl: { notApplicable: "Dutch dial-in words are not read yet" },
  pl: { notApplicable: "Polish dial-in words are not read yet" },
  pt: { notApplicable: "Portuguese dial-in words are not read yet" },
});

/** A further word of a meeting invitation's details, as "Passwort", "audio" or "learn more" is. */
export const meetingDetail = concept("meetingDetail", {
  de: ["passwort", "kennwort", "w[äa]hlen", "telefon", "weitere", "ortsnummer"],
  en: [
    "password",
    "\\bcode\\b",
    "\\btap\\b",
    "phone",
    "audio",
    "download",
    "learn more",
    "option",
    "local number",
  ],
  es: { notApplicable: "Spanish invitation details are not read yet" },
  fr: { notApplicable: "French invitation details are not read yet" },
  it: { notApplicable: "Italian invitation details are not read yet" },
  nl: { notApplicable: "Dutch invitation details are not read yet" },
  pl: { notApplicable: "Polish invitation details are not read yet" },
  pt: { notApplicable: "Portuguese invitation details are not read yet" },
});

/** The label of a meeting's topic or agenda, as "Thema:" or "Agenda:" is. */
export const agendaLabel = concept("agendaLabel", {
  de: ["thema", "tagesordnung"],
  en: ["topic", "agenda"],
  es: ["tema", "orden del d[ií]a"],
  fr: ["sujet", "ordre du jour"],
  it: ["ordine del giorno"],
  nl: { notApplicable: "Dutch agenda labels are not read yet" },
  pl: { notApplicable: "Polish agenda labels are not read yet" },
  pt: { notApplicable: "Portuguese agenda labels are not read yet" },
});
