import { concept } from "./catalog.ts";

/**
 * How a mobile client line starts before the device it names, as "Sent from", "Gesendet von"
 * or "Enviado desde" does.
 */
export const sentFromLead = concept("sentFromLead", {
  cs: ["odesláno (?:z|ze)"],
  da: ["sendt (?:fra|med)"],
  de: ["gesendet (?:von|mit|über)"],
  en: ["sent (?:from|with|via|using)"],
  es: ["enviad[oa] (?:desde|con|de)"],
  fr: ["envoy[ée]e? (?:de|depuis|avec|à partir de)"],
  it: ["inviat[oa] (?:da|dal|dalla|con|tramite)"],
  nb: ["sendt (?:fra|med)"],
  nl: ["(?:verzonden|verstuurd) (?:vanaf|vanuit|met|via)"],
  pl: ["wysłan[eao] (?:z|ze|przy użyciu)", "wysłano (?:z|ze)"],
  pt: ["enviad[oa] (?:do|da|de|a partir do)"],
  ru: ["отправлено (?:с|из)"],
  sv: ["skickat (?:från|med)"],
});

/**
 * How a mobile client line starts that names the device before its verb, as "Von meinem" in
 * "Von meinem iPhone gesendet" does.
 */
export const sentFromOwnerLead = concept("sentFromOwnerLead", {
  de: ["von (?:meinem|meiner|unterwegs)"],
  en: { notApplicable: "English puts the verb before the device" },
  es: { notApplicable: "Spanish puts the verb before the device" },
  fr: { notApplicable: "French puts the verb before the device" },
  it: { notApplicable: "Italian puts the verb before the device" },
  nl: ["vanaf mijn"],
  pl: { notApplicable: "Polish puts the verb before the device" },
  pt: { notApplicable: "Portuguese puts the verb before the device" },
});

/** The participle that ends a mobile client line after its device, as "gesendet" does. */
export const sentParticiple = concept("sentParticiple", {
  de: ["gesendet"],
  en: { notApplicable: "English puts the verb before the device" },
  es: { notApplicable: "Spanish puts the verb before the device" },
  fr: { notApplicable: "French puts the verb before the device" },
  it: { notApplicable: "Italian puts the verb before the device" },
  nl: ["verzonden", "verstuurd"],
  pl: { notApplicable: "Polish puts the verb before the device" },
  pt: { notApplicable: "Portuguese puts the verb before the device" },
});

/** A possessive before the device of a mobile client line, as "my" or "meinem" is. */
export const devicePossessive = concept("devicePossessive", {
  cs: ["mého", "mé"],
  da: ["min"],
  de: ["meinem", "meiner", "meinen"],
  en: ["my"],
  es: ["mi"],
  fr: ["mon", "ma"],
  it: ["il", "mio"],
  nb: ["min"],
  nl: ["mijn"],
  pl: ["mojego", "mojej"],
  pt: ["o", "meu", "minha"],
  ru: ["моего", "моей"],
  sv: ["min", "mitt"],
});

/** A brand of a device or mail client, as "iPhone", "Galaxy" or "Outlook" is. */
export const deviceBrand = concept("deviceBrand", {
  de: { notApplicable: "brand names are the same in every language" },
  en: { notApplicable: "brand names are the same in every language" },
  es: { notApplicable: "brand names are the same in every language" },
  fr: { notApplicable: "brand names are the same in every language" },
  intl: [
    "i\\p{Lu}\\p{L}*",
    "outlook",
    "android",
    "samsung",
    "galaxy",
    "blackberry",
    "huawei",
    "xiaomi",
    "pixel",
    "nokia",
    "motorola",
    "oneplus",
    "sony",
    "xperia",
    "lg",
    "oppo",
    "realme",
    "lenovo",
    "htc",
    "asus",
    "zte",
    "surface",
    "mac",
    "macbook",
    "gmail",
    "yahoo",
    "proton",
    "spark",
    "aol",
    "gmx",
    "web\\.de",
    "t-online",
    "thunderbird",
    "windows",
    "airmail",
    "bluemail",
    "edison",
    "superhuman",
    "hey",
    "tuta",
    "tutanota",
    "zoho",
  ],
  it: { notApplicable: "brand names are the same in every language" },
  nl: { notApplicable: "brand names are the same in every language" },
  pl: { notApplicable: "brand names are the same in every language" },
  pt: { notApplicable: "brand names are the same in every language" },
});

/** A platform that a client offers its app for, as "iOS" or "Android" is. */
export const appPlatform = concept("appPlatform", {
  de: { notApplicable: "platform names are the same in every language" },
  en: { notApplicable: "platform names are the same in every language" },
  es: { notApplicable: "platform names are the same in every language" },
  fr: { notApplicable: "platform names are the same in every language" },
  intl: [
    "iOS",
    "Android",
    "Windows(?: \\d+)?",
    "Mac",
    "macOS",
    "iPhone",
    "iPad",
  ],
  it: { notApplicable: "platform names are the same in every language" },
  nl: { notApplicable: "platform names are the same in every language" },
  pl: { notApplicable: "platform names are the same in every language" },
  pt: { notApplicable: "platform names are the same in every language" },
});

/** A noun for the device of a mobile client line, in lower case, as "phone" or "Handy" is. */
export const deviceNoun = concept("deviceNoun", {
  cs: ["mobilní", "zařízení", "telefonu"],
  da: ["enhed", "mobil", "telefon"],
  de: ["handy", "mobilgerät", "mobiltelefon", "smartphone", "tablet"],
  en: ["phone", "smartphone", "mobile", "device", "tablet"],
  es: ["móvil", "teléfono", "dispositivo"],
  fr: ["téléphone", "portable"],
  it: ["cellulare", "telefono", "dispositivo"],
  nb: ["mobil", "telefon"],
  nl: ["mobiel", "telefoon", "apparaat"],
  pl: ["telefon", "telefonu", "urządzenia", "komórki"],
  pt: ["telemóvel", "celular", "dispositivo"],
  ru: ["телефона", "устройства"],
  sv: ["mobil", "telefon", "telefonen"],
});

/** A noun for the app of a mobile client line, in lower case, as "app" or "courriel" is. */
export const appNoun = concept("appNoun", {
  de: { notApplicable: "German client lines use the English app nouns" },
  en: ["app", "apps", "mail", "e-mail", "email"],
  es: { notApplicable: "Spanish client lines use the English app nouns" },
  fr: ["courriel"],
  it: ["posta"],
  nl: { notApplicable: "Dutch client lines use the English app nouns" },
  pl: { notApplicable: "Polish client lines use the English app nouns" },
  pt: { notApplicable: "Portuguese client lines use the English app nouns" },
  ru: ["почты"],
});

/** The preposition before the platform of an app, in lower case, as "for" or "für" is. */
export const appPlatformPreposition = concept("appPlatformPreposition", {
  cs: ["pro"],
  da: ["til"],
  de: ["für"],
  en: ["for"],
  es: ["para"],
  fr: ["pour"],
  it: ["per"],
  nb: ["for"],
  nl: ["voor"],
  pl: ["dla(?: systemu)?"],
  pt: ["para"],
  ru: ["для"],
  sv: ["för"],
});

/**
 * Another small word that may stand between the words of a device, in lower case, as "on" in
 * "my phone on the go" or "di" does.
 */
export const deviceLinkWord = concept("deviceLinkWord", {
  de: ["auf"],
  en: ["on"],
  es: ["de", "del"],
  fr: ["sur", "de"],
  it: ["di", "del"],
  nl: ["op"],
  pl: { notApplicable: "Polish device lines hold no such word" },
  pt: ["de"],
});

/** The capitalized verb before a client's name in its app line, as "Get" or "Hämta" is. */
export const getAppVerb = concept("getAppVerb", {
  cs: ["Stáhnout"],
  da: ["Hent"],
  de: ["Holen Sie sich"],
  en: ["Get", "Download"],
  es: ["Obtener"],
  fr: ["Obtenir", "Téléchargez"],
  it: ["Scarica"],
  nb: ["Hent"],
  nl: { notApplicable: "Dutch puts the verb last: getAppInfinitive" },
  pl: ["Pobierz(?: aplikację)?"],
  pt: ["Obter(?: o)?", "Baixe(?: o)?"],
  ru: ["Скачайте"],
  sv: ["Hämta"],
});

/** The infinitive that ends an app line after the platform, as "beziehen" does. */
export const getAppInfinitive = concept("getAppInfinitive", {
  de: ["beziehen", "herunterladen"],
  en: { notApplicable: "English puts the verb first: getAppVerb" },
  es: { notApplicable: "Spanish puts the verb first: getAppVerb" },
  fr: { notApplicable: "French puts the verb first: getAppVerb" },
  it: { notApplicable: "Italian puts the verb first: getAppVerb" },
  nl: ["downloaden"],
  pl: { notApplicable: "Polish puts the verb first: getAppVerb" },
  pt: { notApplicable: "Portuguese puts the verb first: getAppVerb" },
});

/**
 * A stem that every mobile client line holds in its own words, even in decomposed Unicode, as
 * "envoy" or "nderildi" is. A line without one is no client line.
 */
export const mobileClientStem = concept("mobileClientStem", {
  cs: ["hnout", "odesl"],
  da: ["hent", "sendt"],
  de: ["holen", "beziehen", "herunterladen", "gesendet"],
  en: ["get", "download", "sent"],
  es: ["obten", "enviad"],
  fr: ["obten", "chargez", "envoy"],
  it: ["scarica", "inviat"],
  nb: ["hent", "sendt"],
  nl: ["verzonden", "verstuurd", "download"],
  pl: ["pobierz", "wys"],
  pt: ["obter", "baixe", "enviad"],
  ru: ["скача", "отправлено"],
  sv: ["mta", "skickat"],
  tr: ["nderildi"],
});

/**
 * An apology for typos or brevity that may follow a mobile client line, as "please excuse
 * typos" or "Entschuldige die Kürze" is.
 */
export const mobileApology = concept("mobileApology", {
  de: [
    "(?:bitte )?(?:entschuldigen sie|entschuldige|verzeihen sie|verzeih)(?: bitte)? (?:eventuelle |etwaige |mögliche |die )?(?:tippfehler|kürze|rechtschreibfehler)",
    "(?:bitte )?(?:eventuelle |etwaige )?(?:tippfehler|kürze) (?:bitte )?(?:entschuldigen|verzeihen)",
  ],
  en: [
    "(?:please |pls |kindly )?(?:excuse|forgive|pardon) (?:any |my |the )?(?:typos?|brevity|spelling(?: mistakes| errors)?|typing errors|errors|mistakes|autocorrect(?: errors)?)",
    "sorry for (?:any |the )?(?:typos|brevity|spelling mistakes)",
  ],
  es: [
    "(?:disculpa|disculpe|perdona|perdone) (?:los |mis |la )?(?:errores(?: de tipeo)?|brevedad)",
  ],
  fr: [
    "(?:veuillez |merci d['’])?excuse[rz]? (?:les |mes )?(?:fautes(?: de frappe)?|la brièveté)",
  ],
  it: [
    "(?:scusa|scusate|scusi) (?:gli |eventuali |la )?(?:errori(?: di battitura)?|refusi|brevità)",
  ],
  nl: ["excuseer (?:de |eventuele )?(?:typefouten|tikfouten|beknoptheid)"],
  pl: ["(?:przepraszam za|wybacz(?:cie)?) (?:ewentualne )?literówki"],
  pt: [
    "(?:desculpe|desculpa) (?:os |eventuais |a )?(?:erros(?: de digitação)?|brevidade)",
  ],
});
