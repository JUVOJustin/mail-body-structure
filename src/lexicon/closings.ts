import { concept } from "./catalog.ts";

/**
 * A sign-off in its exact form, as "Mit freundlichen Grüßen", "Kind regards" or "Cordialement"
 * is: alone on its row above a name, it may anchor the card below it.
 */
export const closing = concept("closing", {
  ar: [
    "مع خالص التحية",
    "مع أطيب التحيات",
    "مع التحية",
    "مع وافر التحية",
    "مع فائق الاحترام",
    "وتفضلوا بقبول فائق الاحترام",
    "وتفضلوا بقبول فائق الاحترام والتقدير",
    "تفضلوا بقبول فائق الاحترام",
    "وتقبلوا فائق الاحترام",
    "تحياتي",
  ],
  bn: ["শুভেচ্ছান্তে"],
  cs: ["s pozdravem", "s přátelským pozdravem", "s úctou"],
  da: ["(?:med )?venlig hilsen", "bedste hilsner"],
  de: [
    "(?:danke und |viele |liebe |beste |freundliche |herzliche |ganz liebe |schöne |sonnige |liebste |herzlichste |freundlichste )?gr(?:uß|üße|uss|üsse)",
    "(?:und )?mit (?:den |den aller)?(?:besten|freundlichen|herzlichen) gr[üu](?:ß|ss)en",
    "hochachtungsvoll",
    "bis bald",
    "alles (?:gute|liebe|beste)",
  ],
  el: ["με εκτίμηση", "με φιλικούς χαιρετισμούς"],
  en: [
    "(?:with )?(?:kind(?:est)?|best|warm(?:est)?|many) regards",
    "regards",
    "all the best",
    "(?:best|warm(?:est)?|kind) wishes",
    "take care",
    "yours (?:truly|sincerely|faithfully)",
    "sincerely(?: yours)?",
    "respectfully(?: yours)?",
    "warmly",
    "best",
    "cheers",
  ],
  es: [
    "(?:muchos |cordiales )?saludos(?: cordiales)?",
    "un (?:cordial )?saludo",
    "atentamente",
    "cordialmente",
  ],
  fa: ["با احترام", "با تقدیم احترام"],
  fi: ["(?:ystävällisin |parhain )?terveisin"],
  fr: [
    "bien (?:à|a) (?:vous|toi)",
    "(?:bien |très )?cordialement",
    "(?:meilleures |sincères |cordiales )?salutations(?: distinguées| cordiales)?",
    "(?:bien )?amicalement",
    "bises",
  ],
  he: ["בברכה", "בברכה רבה"],
  hi: ["सादर", "सादर धन्यवाद"],
  hu: ["üdvözlettel", "tisztelettel"],
  id: ["hormat kami", "salam hormat"],
  it: ["cordiali saluti", "distinti saluti", "(?:un )?saluti", "cordialmente"],
  ja: [
    "敬具",
    "よろしくお願いいたします",
    "よろしくお願い致します",
    "よろしくお願いします",
    "何卒よろしくお願いいたします",
    "引き続きよろしくお願いいたします",
    "今後ともよろしくお願いいたします",
  ],
  nb: ["(?:med )?vennlig hilsen", "beste hilsen"],
  nl: [
    "(?:met )?(?:vriendelijke|hartelijke|beste|lieve) groet(?:en)?",
    "met groet(?:en)?",
    "groeten",
    "groetjes",
    "hoogachtend",
  ],
  pl: [
    "pozdrawiam(?: serdecznie)?",
    "serdecznie pozdrawiam",
    "z poważaniem",
    "z wyrazami szacunku",
  ],
  pt: [
    "atenciosamente",
    "com os melhores cumprimentos",
    "(?:melhores )?cumprimentos",
    "cordialmente",
  ],
  ro: ["cu stimă", "cu respect"],
  ru: ["с уважением", "с наилучшими пожеланиями"],
  sv: ["(?:med )?vänliga hälsningar", "bästa hälsningar"],
  th: ["ขอแสดงความนับถือ"],
  tr: ["saygılarımla", "saygılarımızla"],
  uk: ["з повагою", "з найкращими побажаннями"],
  vi: ["trân trọng", "trân trọng kính chào"],
  zh: [
    "顺祝商祺",
    "順祝商祺",
    "顺颂商祺",
    "順頌商祺",
    "顺颂时祺",
    "祝好",
    "此致",
    "敬礼",
    "敬禮",
    "此致敬礼",
    "此致敬禮",
  ],
});

/**
 * A sign-off in a looser form, as "Sommerliche Grüße", "Un saluto" or "Hilsen" is: it ends a
 * mail, but alone it never hides a card.
 */
export const looseClosing = concept("looseClosing", {
  da: ["hilsen"],
  de: [
    "(?:danke und )?(?:viele|liebe|beste|freundliche|herzliche|schöne|sonnige|sommerliche|herbstliche|winterliche|frühlingshafte|kollegiale|liebste|herzlichste)[nr]? gr(?:uß|üßen?|uss|üssen?)",
    "mit (?:vielen|lieben?|besten?|freundliche[nm]?|herzliche[nm]?|kollegiale[nm]?) gr[üu](?:ß|ss)(?:en?)?",
    "grüßle",
    "grüessli",
  ],
  en: { notApplicable: "every English sign-off of the catalog is exact" },
  es: { notApplicable: "every Spanish sign-off of the catalog is exact" },
  fr: { notApplicable: "every French sign-off of the catalog is exact" },
  it: ["un saluto"],
  nb: ["hilsen"],
  nl: ["groet"],
  pl: ["pzdr"],
  pt: { notApplicable: "every Portuguese sign-off of the catalog is exact" },
  sv: ["hälsningar"],
});

/** A sign-off abbreviated to its initials, as "LG", "MfG", "Cdlt" or "Mvh" is. */
export const closingAbbreviation = concept("closingAbbreviation", {
  da: ["mvh", "vh"],
  de: ["lg", "glg", "vg", "bg", "mfg", "vlg", "hg"],
  en: ["br", "kr"],
  es: {
    notApplicable: "Spanish business mail has no common abbreviated sign-off",
  },
  fr: ["cdlt"],
  it: {
    notApplicable: "Italian business mail has no common abbreviated sign-off",
  },
  nb: ["mvh", "vh"],
  nl: ["mvg"],
  pl: { notApplicable: "'Pzdr' is read as a loose sign-off, not as initials" },
  pt: {
    notApplicable: "'Att.' also abbreviates an attachment, so it is not read",
  },
  sv: ["mvh"],
});

/** Words that only thank, as "Vielen Dank", "Thanks again" or "Muchas gracias" do. */
export const thanks = concept("thanks", {
  de: [
    "(?:(?:vielen|besten|herzlichen|tausend) )?(?:danke(?: schön| sehr)?|dank)(?: (?:nochmals|vielmals|im voraus|dir|euch|ihnen))?",
  ],
  en: [
    "(?:many )?(?:thanks|thank you|thx)(?: (?:again|in advance|a lot|so much))?",
  ],
  es: ["(?:muchas )?gracias"],
  fr: ["merci(?: beaucoup)?"],
  it: ["(?:mille )?grazie"],
  nl: ["bedankt"],
  pl: {
    notApplicable:
      "Polish thanks are not read yet; 'Dziękuję' also opens typed sentences",
  },
  pt: ["obrigad[oa]"],
});

/**
 * A short wish or see-you row, as "Schönen Tag noch", "Have a nice day" or "À bientôt" is: it
 * closes a mail but never signs it on its own.
 */
export const farewell = concept("farewell", {
  de: [
    "bis (?:dann|bald|später|morgen|nächste woche)",
    "schönen? (?:tag|abend|feierabend|sonntag)",
    "schönes wochenende",
    "tschüss",
    "servus",
  ],
  en: [
    "have a (?:nice|good|great) (?:day|weekend|evening)",
    "see you(?: soon)?",
    "cheers",
    "stay safe",
    "happy \\p{L}+ing",
  ],
  es: { notApplicable: "Spanish see-you rows are not read yet" },
  fr: [
    "bonne (?:journée|soirée|fin de journée)",
    "belle journée",
    "bon week-end",
    "(?:à|a) bientôt",
  ],
  it: ["ciao"],
  nl: ["fijne dag", "fijn weekend", "tot (?:snel|morgen|ziens)"],
  pl: { notApplicable: "Polish see-you rows are not read yet" },
  pt: { notApplicable: "Portuguese see-you rows are not read yet" },
});

/** The preposition between a sign-off and a place, as "aus" in "Grüße aus Berlin" is. */
export const closingPlacePreposition = concept("closingPlacePreposition", {
  de: ["aus", "vom", "von"],
  en: ["from"],
  es: ["desde", "de"],
  fr: ["de", "depuis"],
  it: ["da"],
  nl: { notApplicable: "Dutch 'uit' is not read yet" },
  pl: { notApplicable: "Polish 'z' is not read yet" },
  pt: { notApplicable: "Portuguese uses 'de' and 'desde', listed under es" },
});
