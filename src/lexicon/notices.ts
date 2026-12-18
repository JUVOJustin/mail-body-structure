import { concept } from "./catalog.ts";

const generatedNotice = {
  de: [
    "(?:dies|das) ist eine? (?:automatisch generierte|automatisch erstellte|automatisierte|maschinell generierte) (?:mitteilung|hinweis|benachrichtigung|nachricht|e-?mail|mail)(?!\\p{L})",
    "diese (?:benachrichtigung|mitteilung|nachricht|e-?mail|mail) (?:wurde|wird|ist) (?:\\p{L}+ ){0,2}(?:automatisch|maschinell|systemseitig) (?:generiert|erstellt|versendet|verschickt|erzeugt)(?!\\p{L})",
  ],
  en: [
    "this is an? (?:automatically generated|auto[ -]?generated) (?:e-?mail|email|mail|message|notification|notice)(?!\\p{L})",
    "(?:automatically|auto)[ -]?generated (?:e-?mail|email|mail|message|notification|notice)(?!\\p{L})",
  ],
  es: [
    "(?:este|esta) es (?:un|una)? (?:aviso|mensaje|correo|notificaci[oó]n|comunicaci[oó]n|e-?mail) (?:generad[oa]|enviad[oa]|cread[oa])(?: autom[aá]ticamente)?(?!\\p{L})",
    "(?:este|esta) (?:aviso|mensaje|correo|notificaci[oó]n|comunicaci[oó]n|e-?mail) (?:fue|ha sido|es|está) (?:generad[oa]|enviad[oa]|cread[oa]) autom[aá]ticamente(?!\\p{L})",
  ],
  fr: [
    "(?:ceci|ce|cette) est (?:une? )?(?:notification|message|courriel|e-?mail|communication|avis) (?:généré[ea]?|envoyé[ea]?|créé[ea]?)(?: automatiquement)?(?!\\p{L})",
    "(?:ce|cette) (?:notification|message|courriel|e-?mail|communication|avis) (?:a été|est) (?:généré[ea]?|envoyé[ea]?|créé[ea]?)(?: automatiquement)?(?!\\p{L})",
  ],
  it: [
    "(?:questa|questo) è (?:una? )?(?:notifica|messaggio|avviso|e-?mail|comunicazione) (?:generat[oa]|inviat[oa]|creat[oa])(?: automaticamente)?(?!\\p{L})",
    "(?:questa|questo) (?:notifica|messaggio|avviso|e-?mail|comunicazione) (?:è stata|è stato|è) (?:inviata|inviato|generata|generato|creata|creato)(?: automaticamente)?(?!\\p{L})",
  ],
  nl: [
    "(?:dit|deze) is (?:een )?(?:automatisch )?(?:gegenereerde|gegenereerd|verzonden|verzende|automatische) (?:melding|bericht|e-?mail|mail|notificatie)(?!\\p{L})",
    "(?:deze|dit) (?:melding|bericht|e-?mail|mail|notificatie) (?:is|werd) (?:\\p{L}+ )?(?:automatisch )?(?:gegenereerd|verzonden|aangemaakt)(?!\\p{L})",
  ],
  pl: [
    "to jest (?:automatycznie )?(?:wy)?generowan\\p{L}* (?:powiadomienie|wiadomość|e-?mail|mail|zawiadomienie)(?!\\p{L})",
    "(?:ta|to) (?:wiadomość|powiadomienie) (?:została|zostało|jest) (?:\\p{L}+ )?(?:wysłana|wysłane|wygenerowana|wygenerowane|generowana|generowane)(?: automatycznie)?(?!\\p{L})",
  ],
  pt: [
    "(?:esta|este) é (?:uma? )?(?:notificaç[aã]o|aviso|mensagem|correio|e-?mail|comunicaç[aã]o) (?:gerad[oa]|enviad[oa]|criad[oa])(?: automaticamente)?(?!\\p{L})",
    "(?:esta|este) (?:notificaç[aã]o|aviso|mensagem|correio|e-?mail|comunicaç[aã]o) (?:foi|é) (?:gerad[oa]|enviad[oa]|criad[oa])(?: automaticamente)?(?!\\p{L})",
  ],
} as const;

const unmonitoredMailbox = {
  de: [
    "(?:diese|dieser|dieses) (?:e-?mail-?adresse|mailadresse|adresse|mailbox|postfach) (?:kann|können) keine (?:antworten|e-?mails?|nachrichten|antwort-?e-?mails?) empfangen(?!\\p{L})",
    "(?:diese|dieser|dieses) (?:e-?mail-?adresse|mailadresse|adresse|mailbox|postfach) (?:wird|werden) nicht (?:überwacht|betreut|gelesen|geprüft|beantwortet)(?!\\p{L})",
  ],
  en: [
    "(?:this|the|your) (?:mailbox|e-?mail (?:address|inbox)|address|inbox) (?:is|will) (?:not|never) (?:be )?(?:monitored|read|checked|attended|answered)(?!\\p{L})",
    "this is an? (?:unmonitored|unattended|no-?reply) (?:mailbox|e-?mail (?:address|inbox)|address|inbox)(?!\\p{L})",
  ],
  es: [
    "(?:este|esta|la) (?:direcci[oó]n(?: de correo(?: electr[oó]nico)?)?|bandeja(?: de entrada)?|casilla(?: de correo)?|buz[oó]n(?: de correo)?|cuenta(?: de correo)?) (?:de correo )?(?:no puede recibir (?:respuestas|mensajes)|no recibe (?:respuestas|mensajes)|no (?:est[aá] (?:monitorizad[ao]|supervisad[ao]|atendid[ao]|le[ií]d[ao])|se (?:monitoriza|supervisa|atiende|lee)))",
  ],
  fr: [
    "cette (?:adresse(?: e-?mail| électronique)?|bo[iî]te (?:e-?mail|aux lettres)|messagerie) (?:ne peut pas recevoir de (?:r[ée]ponses|messages)|n['’]est pas (?:surveill[ée]e?|consult[ée]e?|relev[ée]e?|lue?))",
  ],
  it: [
    "(?:questo|questa) (?:indirizzo(?: e-?mail)?|casella(?: (?:di posta|e-?mail))?|e-?mail) (?:non può ricevere (?:risposte|messaggi)|non (?:viene|è) (?:monitorat[oa]|controllat[oa]|lett[oa])|non può essere (?:monitorat[oa]|lett[oa]))",
  ],
  nl: [
    "(?:dit|deze) (?:e-?mailadres|mailadres|adres|postvak(?: in)?|mailbox) (?:kan|kunnen) geen (?:antwoorden|reacties|berichten) (?:ontvangen)|(?:dit|deze) (?:e-?mailadres|mailadres|adres|postvak(?: in)?|mailbox) (?:is|wordt|worden) niet (?:gemonitord|bewaakt|gelezen|bekeken|behandeld)",
  ],
  pl: [
    "(?:ten|ta) (?:adres(?: e-?mail)?|skrzynka(?: e-?mail)?) (?:nie może (?:odbierać|przyjmować) (?:odpowiedzi|wiadomości)|nie jest (?:monitorowan[ay]|sprawdzan[ay]|czytan[ay]))",
  ],
  pt: [
    "(?:este|esse) (?:endere[cç]o(?: de e-?mail)?|caixa(?: de entrada| de correio)?|mailbox) (?:n[aã]o (?:pode )?recebe(?:r)? (?:respostas|mensagens)|n[aã]o (?:[eé] (?:monitorad[oa]|vigiado|supervisionado|lido)|est[aá] (?:monitorad[oa]|vigiado)))",
  ],
} as const;

const unmonitoredReplies = {
  de: [
    "(?:antworten|antwort-?e-?mails?|e-?mails?|nachrichten|rückmeldungen) (?:auf (?:diese (?:e-?mail-?adresse|e-?mail|mail|nachricht|adresse)|diesen adress)|an diese (?:adresse|e-?mail-?adresse))? ?werden nicht (?:gelesen|bearbeitet|beantwortet|ausgewertet)(?!\\p{L})",
  ],
  en: [
    "(?:replies|answers|responses|messages|e-?mails?) (?:to (?:this|the) (?:address|mailbox|e-?mail|message|inbox))? ?(?:are|will) (?:not|never) (?:be )?(?:read|monitored|checked|answered|received)(?!\\p{L})",
  ],
  es: [
    "(?:las )?(?:respuestas|contestaciones|mensajes) (?:a (?:este|esta) (?:correo(?: electr[oó]nico)?|mensaje|direcci[oó]n(?: de correo)?))? ?no (?:se leen|se van a leer|ser[aá]n le[ií]das|se responden)(?!\\p{L})",
  ],
  fr: [
    "(?:les )?(?:r[ée]ponses|messages|e-?mails?|courriels?) (?:à (?:cette (?:adresse(?: e-?mail)?|bo[iî]te)|(?:ce|cet|cette) (?:message|courriel|e-?mail))|adress[ée]s? à (?:cette adresse|ce (?:message|courriel)))? ?(?:ne sont pas|ne seront pas) (?:lues?|lus|consult[ée]s?|relev[ée]s?)(?!\\p{L})",
  ],
  it: [
    "(?:le )?(?:risposte|e-?mail|mail|messaggi) (?:a (?:questa (?:e-?mail|mail|casella)|questo (?:messaggio|indirizzo)))? ?non (?:vengono lette|sono lette|verranno lette|si leggono)(?!\\p{L})",
  ],
  nl: [
    "(?:antwoorden|reacties|berichten) (?:op (?:deze (?:e-?mail|mail|bericht)|dit (?:bericht|adres)))? ?(?:worden|zijn) niet (?:gelezen|beantwoord|gemonitord|bekeken)(?!\\p{L})",
  ],
  pl: [
    "(?:odpowiedzi|wiadomości) (?:na (?:tę|ten|te|tą|to) (?:wiadomość|e-?mail|mail|adres))? ?nie są (?:czytane|odczytywane|monitorowane|przetwarzane)(?!\\p{L})",
  ],
  pt: [
    "(?:as )?(?:respostas|mensagens) (?:(?:a|para|ao) (?:este|esse|esta) (?:e-?mail|correio|mensagem|endere[cç]o))? ?n[aã]o (?:s[aã]o lidas|s[aã]o lidos|ser[aã]o lidas|s[aã]o respondidas)(?!\\p{L})",
  ],
} as const;

/**
 * The opening of a standing notice why or how a mail was sent, as "You receive this email
 * because …", "This message was generated by …", "This is an automatically generated
 * notification" or "Diese Nachricht wurde automatisch erstellt." is. It has to start the sentence.
 */
export const automatedNotice = concept("automatedNotice", {
  de: [
    "(?:sie|du) erh(?:alten|ältst) diese(?!\\p{L})",
    "diese (?:e-?mail|nachricht|mail|benachrichtigung) (?:wurde|wird|ist) (?:\\p{L}+ ){0,2}(?:automatisch|maschinell|systemseitig)(?!\\p{L})",
    "(?:diese|dies ist eine?) (?:transaktions|service|system|status)(?:nachricht|-?e-?mail|mail|benachrichtigung)(?!\\p{L})",
    "dies ist eine? (?:automatisch(?:e[rn]?| (?:erstellte|generierte|versendete))|automatisierte|maschinell (?:erstellte|generierte)) (?:e-?mail|nachricht|mail|benachrichtigung)(?!\\p{L})",
    "(?:bitte )?antworten sie nicht(?!\\p{L})",
    ...generatedNotice.de,
    ...unmonitoredMailbox.de,
    ...unmonitoredReplies.de,
  ],
  en: [
    "you(?:'re|’re| are)? (?:receiv(?:e|ed|ing)|get(?:ting)?) (?:this|these)(?!\\p{L})",
    "(?:this|the) (?:e-?mail|email|mail|message|notification|alert|report|newsletter) (?:was|has been|is|is being|were) (?:\\p{L}+ )?(?:sent|generated|created|delivered|automatically)(?!\\p{L})",
    "this is an? (?:automated|automatic|auto-generated|system[- ]generated|transactional|service|system|no-?reply) (?:e-?mail|email|mail|message|notification)(?!\\p{L})",
    "this (?:transactional|service|system|automated|automatic|auto-generated|system[- ]generated) (?:e-?mail|email|mail|message|notification)(?!\\p{L})",
    "(?:please )?do not reply(?!\\p{L})",
    ...generatedNotice.en,
    ...unmonitoredMailbox.en,
    ...unmonitoredReplies.en,
  ],
  es: [
    "(?:usted )?recibe(?:s)? este(?!\\p{L})",
    "este (?:mensaje|correo) (?:fue|ha sido|es) (?:enviado|generado)",
    ...generatedNotice.es,
    ...unmonitoredMailbox.es,
    ...unmonitoredReplies.es,
  ],
  fr: [
    "vous recevez (?:ce|cet)(?!\\p{L})",
    "ce (?:message|courriel|e-?mail) (?:a été|est) (?:envoyé|généré)",
    ...generatedNotice.fr,
    ...unmonitoredMailbox.fr,
    ...unmonitoredReplies.fr,
  ],
  it: [
    "ricev(?:i|e) questa(?!\\p{L})",
    "questo messaggio (?:è stato|è) (?:inviato|generato)",
    ...generatedNotice.it,
    ...unmonitoredMailbox.it,
    ...unmonitoredReplies.it,
  ],
  nl: [
    "(?:u|je) ontvangt deze(?!\\p{L})",
    "deze (?:e-?mail|mail|bericht) (?:is|werd) (?:automatisch|verzonden|gegenereerd)",
    ...generatedNotice.nl,
    ...unmonitoredMailbox.nl,
    ...unmonitoredReplies.nl,
  ],
  pl: [
    "otrzymuj(?:esz|ą państwo|e pan|e pani) tę(?!\\p{L})",
    "ta wiadomość (?:została|jest) (?:wysłana|wygenerowana)",
    ...generatedNotice.pl,
    ...unmonitoredMailbox.pl,
    ...unmonitoredReplies.pl,
  ],
  pt: [
    "(?:você )?recebe (?:esta|este)(?!\\p{L})",
    "esta mensagem (?:foi|é) (?:enviada|gerada)",
    ...generatedNotice.pt,
    ...unmonitoredMailbox.pt,
    ...unmonitoredReplies.pt,
  ],
});

/**
 * A phrase anywhere in a notice that says how a mail was sent, as "this email was sent to" or
 * "automatisch erstellt" does.
 */
export const automatedNoticePhrase = concept("automatedNoticePhrase", {
  de: [
    "diese (?:e-?mail|nachricht|mail|benachrichtigung) (?:ging|geht|wurde|wird|ist)(?!\\p{L})",
    "diese (?:e-?mails?|nachricht|mail|benachrichtigung) (?:\\p{L}+ ){0,3}(?:erhalten|bekommen)(?!\\p{L})",
    "(?:sie|du) erh(?:alten|ältst) diese",
    "keine werbung",
    "automatisch (?:erstellt|generiert|versendet|verschickt|erzeugt)",
    ...generatedNotice.de,
    ...unmonitoredMailbox.de,
    ...unmonitoredReplies.de,
  ],
  en: [
    "you(?:'re|’re| are)? (?:receiv(?:e|ed|ing)|get(?:ting)?) this",
    "this is an? (?:transactional|service|system) (?:e-?mail|email|mail|message|notification)",
    "(?:this|the) (?:e-?mail|email|mail|message|notification|alert|newsletter) (?:was|has been|is|is being) (?:sent|generated|delivered|automatically)",
    "(?:was|were|been) sent to \\S+@",
    "this is an? (?:automated|automatic|auto-generated|system[- ]generated) (?:message|e-?mail|mail|notification)",
    "(?:sent from|this is) an? (?:unmonitored|no-?reply)",
    ...generatedNotice.en,
    ...unmonitoredMailbox.en,
    ...unmonitoredReplies.en,
  ],
  es: [
    "este (?:mensaje|correo) (?:fue|ha sido|es) (?:enviado|generado)",
    ...generatedNotice.es,
    ...unmonitoredMailbox.es,
    ...unmonitoredReplies.es,
  ],
  fr: [
    "ce (?:message|courriel|e-?mail) (?:a été|est) (?:envoyé|généré)",
    ...generatedNotice.fr,
    ...unmonitoredMailbox.fr,
    ...unmonitoredReplies.fr,
  ],
  it: [
    "questo messaggio (?:è stato|è) (?:inviato|generato)",
    ...generatedNotice.it,
    ...unmonitoredMailbox.it,
    ...unmonitoredReplies.it,
  ],
  nl: [
    "(?:dit|deze) (?:bericht|e-?mail) (?:is|werd) (?:automatisch )?(?:verzonden|gegenereerd)",
    ...generatedNotice.nl,
    ...unmonitoredMailbox.nl,
    ...unmonitoredReplies.nl,
  ],
  pl: [
    "ta wiadomość (?:została|jest) (?:wysłana|wygenerowana)",
    ...generatedNotice.pl,
    ...unmonitoredMailbox.pl,
    ...unmonitoredReplies.pl,
  ],
  pt: [
    "esta mensagem (?:foi|é) (?:enviada|gerada)",
    ...generatedNotice.pt,
    ...unmonitoredMailbox.pt,
    ...unmonitoredReplies.pt,
  ],
});

/** A word that calls a mail automated or generated by a system, as "automatisch" does. */
export const machineGenerated = concept("machineGenerated", {
  de: ["automat\\p{L}*", "maschinell", "systemseitig"],
  en: ["automat\\p{L}*", "(?:system|machine|auto)[ -]generated"],
  es: ["autom[aá]t\\p{L}*"],
  fr: ["automat\\p{L}*"],
  it: ["automat\\p{L}*"],
  nl: ["automat\\p{L}*"],
  pl: ["automat\\p{L}*"],
  pt: ["autom[aá]t\\p{L}*"],
});

/** A request not to reply, as "Bitte nicht direkt antworten" or "Do not reply" is. */
export const noReplyRequest = concept("noReplyRequest", {
  de: [
    "(?:nicht|keine) (?:direkt )?antwort\\p{L}*",
    "antworten sie nicht",
    "nicht (?:direkt )?auf diese (?:e-?mail|nachricht|mail)",
    ...unmonitoredMailbox.de,
    ...unmonitoredReplies.de,
  ],
  en: [
    "(?:do not|don['’]t|not to) (?:directly )?(?:reply|respond)",
    ...unmonitoredMailbox.en,
    ...unmonitoredReplies.en,
  ],
  es: [
    "no (?:responda|conteste)",
    ...unmonitoredMailbox.es,
    ...unmonitoredReplies.es,
  ],
  fr: ["ne pas répondre", ...unmonitoredMailbox.fr, ...unmonitoredReplies.fr],
  it: ["non rispondere", ...unmonitoredMailbox.it, ...unmonitoredReplies.it],
  nl: [
    "niet (?:op deze \\p{L}+ )?(?:beantwoorden|antwoorden)",
    "niet op deze",
    ...unmonitoredMailbox.nl,
    ...unmonitoredReplies.nl,
  ],
  pl: [
    "nie odpowiad\\p{L}*",
    ...unmonitoredMailbox.pl,
    ...unmonitoredReplies.pl,
  ],
  pt: [
    "não (?:responda|responder)",
    ...unmonitoredMailbox.pt,
    ...unmonitoredReplies.pt,
  ],
});

/** A link or sentence to unsubscribe or to manage notifications, as "Abmelden" is. */
export const unsubscribe = concept("unsubscribe", {
  de: ["abmelden", "abbestellen", "benachrichtigungseinstellungen"],
  en: [
    "unsubscribe",
    "opt[- ]out",
    "manage (?:your )?(?:e-?mail |notification )?(?:preferences|settings|notifications|subscriptions)",
    "you can (?:change|update|adjust) (?:your|these|which)",
  ],
  es: ["darse de baja", "cancelar (?:la )?suscripción"],
  fr: ["se désinscrire", "désabonner"],
  it: ["disiscriviti", "annulla l['’]iscrizione"],
  nl: ["afmelden", "uitschrijven"],
  pl: ["wypisz się", "rezygnacja z subskrypcji"],
  pt: ["cancelar (?:a )?(?:subscrição|inscrição)", "descadastr\\p{L}*"],
});

/** A clause that tells why the reader receives a mail, as "because you signed up" does. */
export const subscriptionReason = concept("subscriptionReason", {
  de: ["weil sie (?:sich )?(?:angemeldet|registriert)"],
  en: [
    "because you (?:signed up|subscribed|have an account|are (?:a|an|registered|subscribed))",
  ],
  es: ["porque (?:usted )?(?:se ha suscrito|se registró|está suscrito)"],
  fr: [
    "(?:parce que|car) vous (?:êtes inscrit|vous êtes inscrit|avez souscrit)",
  ],
  it: ["perché (?:sei|è) iscritt\\p{L}*"],
  nl: ["omdat u (?:zich )?(?:heeft )?(?:aangemeld|ingeschreven)"],
  pl: ["ponieważ (?:zapisał|zarejestrował)\\p{L}*"],
  pt: ["porque (?:você )?(?:se inscreveu|subscreveu|está inscrito)"],
});

/** The heading of a link why the reader got a mail, as "Why am I receiving this?" is. */
export const whyReceived = concept("whyReceived", {
  de: ["warum (?:erhalte|bekomme|habe) ich diese"],
  en: [
    "why (?:am I|do I|did I|have I) (?:receiv(?:e|ed|ing)|get(?:ting)?|got(?:ten)?) (?:this|these)",
    "why did (?:this|the) (?:e-?mail|email|message|mail|notification) reach me",
  ],
  es: ["¿?por qué (?:recibo|he recibido)"],
  fr: ["pourquoi (?:ai-je reçu|est-ce que je reçois|je reçois)"],
  it: ["perché ricevo"],
  nl: ["waarom ontvang ik"],
  pl: ["dlaczego (?:otrzymuję|dostaję)"],
  pt: ["por que (?:recebo|recebi)"],
});

/** A conjunction that gives a reason, as "because", "weil" or "parce que" does. */
export const reasonClause = concept("reasonClause", {
  de: ["weil", "da", "denn"],
  en: ["because", "as", "since"],
  es: ["porque", "ya que"],
  fr: ["parce que", "car"],
  it: ["perché", "poiché"],
  nl: ["omdat", "aangezien"],
  pl: ["ponieważ", "gdyż"],
  pt: ["porque", "já que"],
});

/**
 * A word of the details a notice points to, as "Datenschutz", "learn more" or "settings" is.
 * These count anywhere in a word.
 */
export const noticeDetail = concept("noticeDetail", {
  de: [
    "bedingungen",
    "datenschutz",
    "agb",
    "impressum",
    "weitere",
    "mehr",
    "erfahren",
    "einstellungen",
    "abmelde",
  ],
  en: [
    "terms",
    "conditions",
    "privacy",
    "imprint",
    "more",
    "learn",
    "details",
    "preferences",
    "settings",
    "unsubscribe",
  ],
  es: ["condiciones", "privacidad", "más información", "preferencias"],
  fr: ["conditions", "confidentialité", "en savoir plus", "préférences"],
  it: ["condizioni", "privacy", "maggiori informazioni", "preferenze"],
  nl: ["voorwaarden", "privacy", "meer informatie", "voorkeuren"],
  pl: ["warunki", "prywatnoś", "więcej informacji", "ustawienia"],
  pt: ["condições", "privacidade", "saiba mais", "preferências"],
});

/** A word of a newsletter or its subscription, as "Newsletter" or "abonnieren" is. */
export const newsletter = concept("newsletter", {
  de: ["newsletter", "abonnieren"],
  en: ["newsletter", "mailing list", "subscribe"],
  es: ["boletín", "suscríbete"],
  fr: ["lettre d['’]information", "s['’]abonner"],
  it: ["iscriviti"],
  nl: ["nieuwsbrief", "abonneer"],
  pl: ["biuletyn", "zapisz się"],
  pt: ["boletim", "subscreva"],
});

/** A word that points to a link, as "hier", "lesen" or "subscribe" does. */
export const linkPrompt = concept("linkPrompt", {
  de: ["hier", "finden", "lesen"],
  en: ["here", "find", "read", "subscribe"],
  es: ["aquí", "leer"],
  fr: ["ici", "lire"],
  it: ["qui", "leggere"],
  nl: ["hier", "lezen"],
  pl: ["tutaj", "przeczytaj"],
  pt: ["aqui", "ler"],
});

/** The reservation of rights of a copyright row, as "All rights reserved" is. */
export const copyright = concept("copyright", {
  de: ["alle rechte vorbehalten"],
  en: ["all rights reserved"],
  es: ["todos los derechos reservados"],
  fr: ["tous droits réservés"],
  it: ["tutti i diritti riservati"],
  nl: ["alle rechten voorbehouden"],
  pl: ["wszelkie prawa zastrzeżone"],
  pt: ["todos os direitos reservados"],
});

/** The lead of a row that names the service that sent a mail, as "Powered by" does. */
export const poweredBy = concept("poweredBy", {
  de: ["versendet (?:mit|über)", "bereitgestellt von"],
  en: ["powered by", "sent (?:with|via|by)"],
  es: ["con la tecnología de"],
  fr: ["propulsé par"],
  it: ["realizzato con"],
  nl: ["mogelijk gemaakt door"],
  pl: ["wysłano za pomocą"],
  pt: ["enviado com"],
});

/** The noun of a team that signs a mail, as "Team" or "équipe" is. */
export const teamSignOff = concept("teamSignOff", {
  de: ["team"],
  en: ["teams?"],
  es: ["equipo"],
  fr: ["équipe"],
  it: ["team"],
  nl: ["team"],
  pl: ["zespół"],
  pt: ["equipa", "equipe", "time"],
});

/** The article or possessive before a signing team, as "Your" or "Ihr" is. */
export const teamOwner = concept("teamOwner", {
  de: ["ihr", "dein", "euer", "eure", "das", "unser"],
  en: ["the", "your"],
  es: ["el"],
  fr: ["l['’]", "votre"],
  it: ["il"],
  nl: ["het", "uw", "jouw", "je"],
  pl: { notApplicable: "Polish signs a team without an article, as Zespół X" },
  pt: ["o", "a"],
});

/** A greeting that opens a letter, as "Hello" or "Liebe" does. */
export const salutation = concept("salutation", {
  de: [
    "hallo",
    "liebe[sr]?",
    "moin",
    "servus",
    "sehr geehrte[srn]?",
    "guten (?:tag|morgen|abend)",
  ],
  en: [
    "hi",
    "hello",
    "hey",
    "dear",
    "good (?:morning|afternoon|evening)",
    "to whom it may concern",
  ],
  es: [
    "hola",
    "estimad[oa]s?",
    "buenos días",
    "buen día",
    "buenas (?:tardes|noches)",
  ],
  fr: [
    "bonjour",
    "bonsoir",
    "cher",
    "chère",
    "madame",
    "monsieur",
    "messieurs",
  ],
  it: ["ciao", "buongiorno", "buonasera", "gentile"],
  nl: ["hallo", "hoi", "beste", "geachte", "goedemorgen", "goedemiddag"],
  pl: ["cześć", "witam", "szanown\\p{L}*", "dzień dobry", "dobry wieczór"],
  pt: ["olá", "prezad[oa]s?", "bom dia", "boa (?:tarde|noite)"],
});

/**
 * The lead by which a sentence says how a mail was sent before naming the device, as "This
 * message was" in "This message was sent from my phone" is.
 */
export const sentMessageLead = concept("sentMessageLead", {
  de: ["diese (?:nachricht|e-?mail|mail) wurde"],
  en: ["this (?:message|e-?mail|mail) was"],
  es: ["este (?:mensaje|correo) (?:fue|ha sido)"],
  fr: ["ce (?:message|courriel|mail) a été"],
  it: ["questo messaggio è stato"],
  nl: ["dit bericht is"],
  pl: ["ta wiadomość została"],
  pt: ["esta mensagem foi"],
});
