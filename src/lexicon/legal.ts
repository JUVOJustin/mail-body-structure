import { anyOf, concept, termsIn } from "./catalog.ts";
import type { Concept } from "./catalog.ts";

/**
 * One alternation of the words that the concepts have in one language, for a rule that pairs
 * the words of that language only.
 */
export const inLanguage = (language: string, ...concepts: readonly Concept[]) =>
  `(?:${concepts.flatMap((item) => termsIn(item, language)).join("|") || "(?!)"})`;

/** Words that ask the reader to do something, as "bitte", "please" or "veuillez" do. */
export const requestWord = concept("requestWord", {
  ar: ["يرجى", "نرجو", "الرجاء", "رجاء"],
  cs: ["prosím"],
  da: ["venligst"],
  de: ["bitte[nt]?", "rückruf", "dringend"],
  en: ["please", "kindly", "call ?back", "urgent", "asap"],
  es: ["por favor"],
  fr: ["veuillez", "merci de", "s['’]il vous pla[iî]t"],
  it: ["per favore", "per cortesia", "vi prego"],
  ja: [
    "ください",
    "下さい",
    "(?<!よろしく|宜しく)お願い(?:します|いたします|致します)",
  ],
  ko: ["\\p{L}*주세요"],
  nl: ["alstublieft", "a\\.u\\.b", "graag", "gelieve"],
  pl: ["proszę", "prosimy"],
  pt: ["por favor"],
  sv: ["snälla"],
  zh: ["(?<![申邀])[请請]", "麻[烦煩]"],
});

/**
 * Words that frame a notice statement instead of asking the reader for something, as "please
 * note" or "bitte beachten Sie" do.
 */
export const noticeFraming = concept("noticeFraming", {
  de: [
    "bitte beachten sie",
    "beachten sie bitte",
    "bitte zur kenntnis nehmen",
    "zur kenntnis nehmen",
  ],
  en: [
    "please note",
    "please notice",
    "please be aware",
    "please bear in mind",
    "please take note",
    "please be advised",
    "kindly note",
    "kindly be advised",
    "be advised",
  ],
  es: [
    "por favor,? tenga en cuenta",
    "tenga en cuenta",
    "tenga presente",
    "por favor,? note",
    "por favor,? observe",
    "por favor,? fíjese",
    "tome nota",
  ],
  fr: [
    "veuillez noter",
    "merci de noter",
    "veuillez prendre note",
    "veuillez remarquer",
    "veuillez observer",
    "veuillez constater",
    "s['’]il vous pla[iî]t,? noter",
  ],
  it: [
    "si prega di notare",
    "per favore,? nota",
    "per cortesia,? nota",
    "vi prego di notare",
    "si prega di osservare",
    "si prega di prendere atto",
  ],
  nl: [
    "let op",
    "let wel",
    "gelieve te noteren",
    "graag noteren",
    "gelieve op te merken",
    "neem er nota van",
    "houd er rekening mee",
  ],
  pl: [
    "proszę zauważyć",
    "prosimy zauważyć",
    "proszę zwrócić uwagę",
    "prosimy zwrócić uwagę",
    "proszę o uwagę",
    "należy zauważyć",
  ],
  pt: [
    "por favor,? note",
    "por favor,? observe",
    "por favor,? tenha em (?:conta|atenção)",
    "por favor,? tenha conhecimento",
    "note que",
    "observe que",
  ],
});

/**
 * Words of a transmission-risk clause in a notice: virus or malware risk, an insecure internet or
 * email medium, and no liability for what is transmitted.
 */
export const transmissionRisk = concept("transmissionRisk", {
  de: [
    "viren",
    "schadsoftware",
    "malware",
    "trojaner",
    "spyware",
    "(?:übernehmen|tragen) keine haftung",
    "keine haftung",
    "(?:haften|haftet)(?: wir)? nicht",
    "nicht haftbar",
    "haftung.{0,60}(?:ausgeschlossen|abgelehnt|übernommen)",
    "internet.{0,80}(?:nicht sicher|kein sicheres|unsicher)",
    "e-?mail.{0,80}(?:nicht sicher|kein sicheres|unsicher)",
    "nicht sichere[snmr]? (?:kommunikations|übertragungs)(?:medium|kanal|weg)",
    "kein sicheres kommunikationsmedium",
    "(?:übertragung|versand|transport).{0,80}(?:risiko|viren|haftung|sicher)",
    "keine garantie.{0,60}(?:übertragung|zustellung|empfang)",
    "risiko.{0,60}(?:viren|infektion|infiziert)",
    "(?:infektion|infiziert|befall).{0,60}(?:virus|viren|computer)",
  ],
  en: [
    "virus(?:es)?",
    "viral",
    "malware",
    "spyware",
    "trojan",
    "computer (?:virus|infection)",
    "(?:accept|assume)s? no liability",
    "no liability",
    "not (?:be )?liable",
    "(?:cannot|can not) be held liable",
    "exclude(?:s|d)? (?:all |any )?liability",
    "liability.{0,60}(?:excluded|disclaimed|accepted|assumed)",
    "not a secure (?:communication )?(?:medium|channel|means)",
    "insecure (?:communication |e-?mail )?(?:medium|channel|means)",
    "(?:internet|e-?mail|email).{0,80}(?:not secure|insecure|not a secure|not guaranteed|cannot be guaranteed)",
    "transmission.{0,80}(?:not guaranteed|cannot be guaranteed|insecure|no guarantee|at your own risk)",
    "no (?:guarantee|warranty).{0,60}(?:transmission|delivery|receipt|error)",
    "risks? (?:of|from) (?:infection|virus|virus transmission)",
    "infections? of computers",
  ],
  es: [
    "virus",
    "malware",
    "programas? malicios[oa]s?",
    "software malicioso",
    "c[oó]digo malicioso",
    "no (?:asumimos|asume|aceptamos|acepta) (?:ninguna )?responsabilidad",
    "sin (?:ninguna )?responsabilidad",
    "no (?:nos )?hacemos responsable",
    "no (?:se )?hace responsable",
    "exclu\\p{L}* (?:toda |cualquier )?responsabilidad",
    "internet.{0,80}(?:no es seguro|no es un medio seguro|inseguro|no seguro)",
    "correo.{0,80}(?:no es seguro|inseguro|no seguro)",
    "no (?:es )?(?:un )?(?:medio|canal) (?:de comunicaci[oó]n )?(?:seguro|segura)",
    "medio de comunicaci[oó]n no seguro",
    "transmisi[oó]n.{0,80}(?:no (?:est[aá] )?garantizad|insegur|riesgo|responsabilidad)",
    "no (?:se )?garantiza.{0,60}(?:transmisi[oó]n|entrega|recepci[oó]n)",
    "riesgo de (?:virus|infecci[oó]n|contagio)",
    "infecci[oó]n(?:es)? (?:por|de) virus",
  ],
  fr: [
    "virus",
    "malware",
    "logiciels? malveillants?",
    "programmes? malveillants?",
    "aucune responsabilit[ée]",
    "d[ée]clin(?:e|ons|ent) (?:toute )?responsabilit[ée]",
    "n['’](?:est|sommes|sont) ?(?:pas )?responsables?",
    "ne (?:saurait|saurions|peut|pouvons) (?:être )?tenus? pour responsable",
    "exclu(?:t|ons|e)? (?:toute )?responsabilit[ée]",
    "n['’]est pas (?:un )?(?:moyen|canal|support) (?:de communication )?(?:s[ée]curis[ée]|s[ûu]r)",
    "support de communication non s[ée]curis[ée]",
    "moyen de communication non s[ée]curis[ée]",
    "internet.{0,80}(?:n['’]est pas s[ée]curis|non s[ée]curis|pas un moyen s[ée]curis)",
    "messagerie.{0,80}(?:non s[ée]curis|pas s[ée]curis)",
    "transmission.{0,80}(?:non s[ée]curis|non garantie|pas garantie|risque|responsabilit)",
    "aucune garantie.{0,60}(?:transmission|r[ée]ception|livraison)",
    "risque de (?:virus|contamination|infection)",
    "infection(?:s)? (?:par|de) virus",
  ],
  it: [
    "virus",
    "malware",
    "software dannos[oi]",
    "programmi? malvagi[oe]",
    "(?:decliniamo|declina|declino|declinare) (?:ogni )?responsabilit[àa]",
    "nessuna responsabilit[àa]",
    "non (?:ci )?assumiamo (?:alcuna )?responsabilit[àa]",
    "non (?:siamo|è) responsabil[ei]",
    "esclud\\p{L}* (?:ogni )?responsabilit[àa]",
    "internet.{0,80}(?:non è sicuro|non sicuro|insicuro|non un mezzo sicuro)",
    "post[a-]?.{0,60}(?:non sicur|insicur)",
    "non (?:è )?un (?:mezzo|canale) (?:di comunicazione )?sicuro",
    "mezzo di comunicazione non sicuro",
    "trasmissione.{0,80}(?:non sicur|non garantit|rischio|responsabilit)",
    "nessuna garanzia.{0,60}(?:trasmissione|ricezione|consegna)",
    "rischio di (?:virus|infezione|contagio)",
    "infezion[ei] (?:da|di) virus",
  ],
  nl: [
    "virussen",
    "virus",
    "malware",
    "schadelijke software",
    "(?:aanvaarden|aanvaardt|accepteert|accepteer) geen (?:enkele )?aansprakelijkheid",
    "geen (?:enkele )?aansprakelijkheid",
    "niet aansprakelijk",
    "wijst (?:iedere |elke )?aansprakelijkheid af",
    "aansprakelijkheid.{0,60}(?:uitgesloten|afgewezen|aanvaard)",
    "internet.{0,80}(?:niet veilig|geen veilig|onveilig)",
    "e-?mail.{0,80}(?:niet veilig|onveilig)",
    "geen veilig (?:communicatie)?(?:medium|kanaal)",
    "niet (?:een )?veilig (?:communicatie)?(?:medium|kanaal)",
    "verzending.{0,80}(?:niet (?:is )?gegarandeerd|niet veilig|onveilig|risico|aansprakelijkheid)",
    "geen garantie.{0,60}(?:verzending|ontvangst|levering)",
    "risico (?:op|van) (?:virus|infectie|besmetting)",
    "infectie(?:s)? (?:met|door) virussen",
  ],
  pl: [
    "wirus",
    "malware",
    "złośliwe oprogramowanie",
    "oprogramowanie szkodliw\\p{L}*",
    "trojan",
    "(?:nie )?ponosz\\p{L}* (?:żadnej |jakiejkolwiek )?odpowiedzialności",
    "bez odpowiedzialności",
    "wyłącz\\p{L}* (?:całą |wszelką )?odpowiedzialność",
    "internet.{0,80}(?:nie jest bezpieczn|niezabezpieczon|niebezpieczn)",
    "poczta.{0,80}(?:nie jest bezpieczn|niezabezpieczon)",
    "nie (?:jest )?(?:bezpiecznym )?(?:medium|kanałem) komunikacji",
    "niezabezpieczone medium komunikacji",
    "medium komunikacji nie jest bezpieczne",
    "przesył.{0,80}(?:nie jest gwarantowan|niebezpieczn|ryzyk|odpowiedzialnoś)",
    "brak gwarancji.{0,60}(?:przesył|otrzymani|dostarcz)",
    "ryzyko (?:infekcji|zakażenia|wirus)",
    "infekcj\\p{L}* (?:wirus|komputer)",
  ],
  pt: [
    "v[íi]rus",
    "malware",
    "software malicioso",
    "programa malicioso",
    "c[oó]digo malicioso",
    "n[ãa]o (?:assumimos|assume|aceitamos|aceita) (?:qualquer )?responsabilidade",
    "sem (?:qualquer )?responsabilidade",
    "n[ãa]o (?:nos )?responsabilizamos",
    "exclu\\p{L}* (?:toda |qualquer )?responsabilidade",
    "internet.{0,80}(?:n[ãa]o é seguro|n[ãa]o seguro|inseguro|n[ãa]o é um meio seguro)",
    "e-?mail.{0,80}(?:n[ãa]o é seguro|inseguro|n[ãa]o seguro)",
    "n[ãa]o (?:é )?um meio de comunica[çc][ãa]o seguro",
    "meio de comunica[çc][ãa]o n[ãa]o seguro",
    "transmiss[ãa]o.{0,80}(?:n[ãa]o (?:é )?segura|n[ãa]o garantida|insegura|risco|responsabilidade)",
    "sem garantia.{0,60}(?:transmiss[ãa]o|rece[çc][ãa]o|entrega)",
    "risco de (?:v[íi]rus|infec[çc][ãa]o|cont[áa]gio)",
    "infec[çc][ãa]o (?:por|de) v[íi]rus",
  ],
});

/** Words of a duty or a deadline put to the reader, as "muss", "must" or "uiterlijk" are. */
export const obligationWord = concept("obligationWord", {
  de: ["muss", "müssen", "spätestens"],
  en: ["must"],
  es: ["necesit\\p{L}*", "debe(?:n|mos)?"],
  fr: ["il faut"],
  it: ["deve(?:n|no)?"],
  nl: ["moet(?:en)?", "uiterlijk"],
  pl: ["musi(?:sz|cie|my)?", "muszą", "należy", "najpóźniej"],
  pt: ["precis[ae]\\p{L}*", "deve(?:m)?"],
});

/** The start of a word that calls a text confidential or privileged, as "vertraulich" does. */
export const confidentiality = concept("confidentiality", {
  de: ["vertraulich"],
  en: ["confidenti", "privileged"],
  es: ["confidenci"],
  fr: ["confidentiel"],
  it: ["confidenzi", "riservat"],
  ja: ["機密情報"],
  nl: ["vertrouwelijk"],
  pl: ["poufn"],
  pt: ["confidenci"],
  zh: ["机密信息", "机密内容", "機密內容"],
});

/** The heading of a confidentiality notice, as "Confidentiality notice" or "Nota prawna" is. */
export const disclaimerHeading = concept("disclaimerHeading", {
  de: ["vertraulichkeitshinweis"],
  en: ["confidential(?:ity)? (?:notice|correspondence)", "disclaimer"],
  es: ["aviso de confidencialidad"],
  fr: ["avis de confidentialité"],
  it: ["avviso di riservatezza"],
  ja: ["機密保持"],
  nl: ["vertrouwelijkheidsverklaring"],
  pl: ["nota prawna", "klauzula poufności"],
  pt: ["aviso de confidencialidade"],
  zh: ["保密声明", "保密聲明"],
});

/** The start of a word for the one a mail is meant for, as "Empfänger" or "addressee" is. */
export const addressee = concept("addressee", {
  de: ["adressat", "empfänger"],
  en: ["recipient", "addressee"],
  es: ["destinat"],
  fr: ["destinat"],
  it: ["destinat"],
  nl: ["geadresseerde", "ontvanger"],
  pl: ["adresat"],
  pt: ["destinat"],
});

const restrictedByAddressee =
  "the notice restricts the mail with the addressee word itself, as destinataire";

/** A word that says for whom a mail is meant, as "intended" or "nur für" does. */
export const meantFor = concept("meantFor", {
  de: ["nur für"],
  en: ["intended"],
  es: { notApplicable: restrictedByAddressee },
  fr: { notApplicable: restrictedByAddressee },
  it: { notApplicable: restrictedByAddressee },
  nl: { notApplicable: "the notice restricts the mail with geadresseerde" },
  pl: { notApplicable: "the notice restricts the mail with adresat" },
  pt: { notApplicable: restrictedByAddressee },
});

/**
 * A notice that restricts a mail to its addressee, as "intended solely for the addressee" or
 * "nur für den Empfänger bestimmt" does.
 */
export const intendedRecipient = concept("intendedRecipient", {
  de: [
    "(?<!\\p{L})(?:nur|ausschließlich) für (?:den|die) (?:\\p{L}+ )?(?:adressat|adressiert|empfänger)",
  ],
  en: [
    "intended (?:solely|only|exclusively) for (?:the (?:use of the )?(?:named |intended )?)?(?:recipient|addressee|individual|person|entity)",
  ],
  es: [
    "destinatari[oa] (?:previst|indicad|pretendid)",
    "exclusivamente (?:para|al|ao) (?:uso|destinatário|destinatario)",
  ],
  fr: [
    "destinataire (?:prévu|visé|désigné)",
    "(?:exclusivement|uniquement) (?:à l['’]usage|destiné)",
  ],
  it: [
    "destinatari(?:o|i) indicat",
    "esclusivamente (?:al|ai|per il) destinatari",
  ],
  ja: ["名宛人のみ(?:を対象|宛て)", "宛先(?:の方)?のみ(?:を対象|宛て)"],
  nl: ["uitsluitend bestemd voor de (?:geadresseerde|ontvanger)"],
  pl: ["przeznaczon[ae]\\s+wyłącznie dla (?:wskazanego |określonego )?adresat"],
  pt: [
    "exclusivamente (?:para|al|ao) (?:uso|destinatário|destinatario)",
    "destinatári[oa] (?:previst|indicad|pretendid)",
  ],
  zh: [
    "仅限(?:指定)?收件人(?:阅读|查收|使用|阅览)",
    "僅限(?:指定)?收件人(?:閱讀|查收|使用|閱覽)",
  ],
});

/**
 * A notice that tells the reader the mail may have reached them by mistake, as "if you are not
 * the intended recipient", "irrtümlich" or "ten onrechte ontvangen" does.
 */
export const misdelivery = concept("misdelivery", {
  de: [
    "irrtümlich",
    "fälschlich",
    "versehentlich",
    "(?<!\\p{L})(?:wenn|falls) sie nicht(?!\\p{L})",
    "(?<!\\p{L})nicht (?:der|die) (?:richtige|beabsichtigte|vorgesehene)",
    "(?<!\\p{L})nicht (?:der|die) (?:\\p{L}+ )?(?:adressat|empfänger)",
  ],
  en: [
    "not the intended (?:recipient|addressee)",
    "if you are not (?:the |an? |its )?(?:named |intended |correct )?(?:recipient|addressee|individual|person|entity)",
    "if you have received (?:it|(?:this|the) (?:e-?mail|message|communication|transmission))",
    "received (?:this|it)(?: [\\p{L}\\p{N}_-]+){0,2} (?:in error|by mistake)",
  ],
  es: ["por error", "no es (?:usted )?el destinatario"],
  fr: ["par erreur", "si vous n['’]êtes pas", "si vous avez reçu"],
  it: ["per errore", "non (?:è|siete|sei) il destinatario"],
  ja: ["誤って(?:受信|お受け取り)"],
  nl: [
    "per vergissing",
    "abusievelijk",
    "niet de (?:beoogde )?(?:geadresseerde|ontvanger)",
    "ten onrechte (?:\\p{L}+ )?ontvangen",
  ],
  pl: [
    "nie jest(?:eś| pan| pani)? (?:właściwym |wskazanym )?adresat",
    "przez pomyłkę",
    "(?:otrzym\\p{L}*|odebr\\p{L}*).{0,30}(?:pomyłk|omyłk)",
  ],
  pt: ["por engano", "por erro", "não (?:for|é) o destinatário"],
  zh: ["如误收", "如誤收", "误收(?:本|此)", "誤収(?:本|此)"],
});

/** Words that tell of a mistake, as "by mistake", "versehentlich" or "par erreur" do. */
export const mistake = concept("mistake", {
  de: [
    "versehentlich",
    "irrtümlich",
    "fälschlich(?:erweise)?",
    "aus versehen",
    "unbeabsichtigt",
    "falsche[nmrs]?",
  ],
  en: [
    "by (?:mistake|error)",
    "in error",
    "(?:in case|because) of (?:an )?error",
    "due to an? (?:error|mistake)",
    "by accident",
    "accidentally",
    "mistakenly",
    "erroneously",
    "wrong(?:ly)?",
  ],
  es: ["por error", "por equivocación"],
  fr: ["par erreur", "par accident", "abusivement"],
  it: ["per errore", "per sbaglio"],
  nl: ["per vergissing", "abusievelijk", "ten onrechte"],
  pl: ["przez pomyłkę", "omyłkowo"],
  pt: ["por engano", "por erro"],
});

/** The start of a word for what nobody may do without leave, as "unbefugt" or "unauthorised". */
export const unauthorised = concept("unauthorised", {
  de: ["unbefugt", "unberechtigt"],
  en: ["unauthori[sz]ed"],
  es: ["no autorizad"],
  fr: ["non autoris"],
  it: ["non autorizzat"],
  nl: ["onbevoegd"],
  pl: ["nieuprawnion", "nieupoważnion"],
  pt: ["não autorizad"],
});

/**
 * Words by which a notice forbids anybody but its addressee to read or pass on a mail, as
 * "durch unberechtigte Dritte" or "by unauthorised third parties" do.
 */
export const unauthorisedThirdParty = concept("unauthorisedThirdParty", {
  de: [
    "(?:unberechtigte|unbefugte|nicht berechtigte|nicht autorisierte)n? dritten?",
  ],
  en: ["unauthori[sz]ed (?:third[ -]part(?:y|ies)|persons?)"],
  es: ["terceros no autorizados"],
  fr: ["tiers non autorisés?"],
  it: ["terzi non autorizzati"],
  nl: ["onbevoegde derden"],
  pl: ["os(?:oby|obom|ób) nieuprawnion\\p{L}*"],
  pt: ["terceiros não autorizados"],
});

/**
 * What a notice forbids, as "untersagt", "widerrechtlich", "do not copy" or "prohibited" does.
 */
export const prohibition = concept("prohibition", {
  de: [
    "unzulässig",
    "unerlaubt",
    "untersagt",
    "verboten",
    "widerrechtlich",
    "rechtswidrig",
    "nicht (?:erlaubt|gestattet|zulässig|rechtmäßig)",
    "nicht weiter\\p{L}*",
    "nicht (?:öffnen|speichern|kopieren|verwenden|verbreiten|veröffentlichen|vervielfältigen|vernichten|lesen)(?!\\p{L})",
    "(?:öffnen|speichern|kopieren|verwenden|verbreiten|veröffentlichen|vervielfältigen|vernichten|lesen)(?:\\s+[\\p{L}-]+){0,8}\\s+nicht(?!\\p{L})",
    "keine[n]? kopie(?:n)?",
  ],
  en: [
    "prohibited",
    "forbidden",
    "unlawful",
    "illegal",
    "not (?:permitted|allowed|lawful)",
    "do not (?:copy|disclose|distribute|forward|read|use|share|publish|reproduce|retain|save|store|open|print|send)",
  ],
  es: [
    "prohibid\\p{L}*",
    "il[íi]legal\\p{L}*",
    "no (?:est[áa] )?(?:permitid|autorizad|legal)\\p{L}*",
  ],
  fr: ["interdit\\p{L}*", "ill[ée]gal\\p{L}*", "non (?:permis|autoris)\\p{L}*"],
  it: [
    "vietat\\p{L}*",
    "illegal\\p{L}*",
    "non (?:permess|consentit|autorizzat)\\p{L}*",
  ],
  nl: ["verboden", "niet (?:toegestaan|geoorloofd)", "onwettig\\p{L}*"],
  pl: [
    "zabronion\\p{L}*",
    "bezprawn\\p{L}*",
    "nielegaln\\p{L}*",
    "niedozwolon\\p{L}*",
  ],
  pt: ["proibid\\p{L}*", "ilegal\\p{L}*", "não (?:permitid|autorizad)\\p{L}*"],
});

/**
 * What a notice tells the reader to do with a mail that reached them, or not to do with it, as
 * "delete", "benachrichtigen" or "supprimer" does.
 */
export const disclaimerAction = concept("disclaimerAction", {
  de: [
    "löschen",
    "vernichten",
    "benachrichtigen",
    "informieren",
    "verständigen",
    "weitergabe",
    "verbreitung",
  ],
  en: ["delete", "destroy", "notify", "disclos\\p{L}*", "distribut\\p{L}*"],
  es: [
    "elim[ií]n\\p{L}*",
    "destru\\p{L}*",
    "notifi\\p{L}*",
    "divulg\\p{L}*",
    "distribu\\p{L}*",
  ],
  fr: [
    "supprim\\p{L}*",
    "détrui\\p{L}*",
    "inform\\p{L}*",
    "avert\\p{L}*",
    "divulg\\p{L}*",
    "diffus\\p{L}*",
  ],
  it: [
    "cancell\\p{L}*",
    "elimin\\p{L}*",
    "distrugg\\p{L}*",
    "avvis\\p{L}*",
    "inform\\p{L}*",
    "divulg\\p{L}*",
    "diffus\\p{L}*",
  ],
  nl: [
    "verwijder\\p{L}*",
    "vernietig\\p{L}*",
    "verwittig\\p{L}*",
    "informeer\\p{L}*",
    "informeren",
    "openbaarmaking",
    "verspreiding",
  ],
  pl: [
    "usu[nń]\\p{L}*",
    "zniszcz\\p{L}*",
    "powiadom\\p{L}*",
    "poinform\\p{L}*",
    "rozpowszechni\\p{L}*",
  ],
  pt: [
    "apag\\p{L}*",
    "elimin\\p{L}*",
    "destru\\p{L}*",
    "inform\\p{L}*",
    "notifi\\p{L}*",
    "divulga\\p{L}*",
  ],
});

/**
 * A remedy a notice asks of a reader who got a mail by mistake, as "Bescheid", "notify" or
 * "supprimez" is: telling the sender or deleting the mail.
 */
export const misdeliveryAction = concept("misdeliveryAction", {
  de: [
    "bescheid",
    "lösch\\p{L}*",
    "vernicht\\p{L}*",
    "benachrichtig\\p{L}*",
    "informier\\p{L}*",
    "verständig\\p{L}*",
  ],
  en: [
    "notify",
    "inform",
    "advise",
    "contact",
    "let us know",
    "delete",
    "destroy",
    "remove",
    "erase",
  ],
  es: [
    "elim[ií]n\\p{L}*",
    "destru\\p{L}*",
    "notifi\\p{L}*",
    "inform\\p{L}*",
    "avis\\p{L}*",
    "comuni\\p{L}*",
  ],
  fr: [
    "supprim\\p{L}*",
    "détrui\\p{L}*",
    "inform\\p{L}*",
    "avert\\p{L}*",
    "préven\\p{L}*",
  ],
  it: [
    "cancell\\p{L}*",
    "elimin\\p{L}*",
    "distrugg\\p{L}*",
    "avvis\\p{L}*",
    "inform\\p{L}*",
    "comuni\\p{L}*",
  ],
  nl: [
    "verwijder\\p{L}*",
    "vernietig\\p{L}*",
    "verwittig\\p{L}*",
    "informeer\\p{L}*",
    "informeren",
    "op de hoogte",
    "laat (?:ons|de afzender) (?:dit )?weten",
  ],
  pl: [
    "usu[nń]\\p{L}*",
    "zniszcz\\p{L}*",
    "powiadom\\p{L}*",
    "poinform\\p{L}*",
  ],
  pt: [
    "apag\\p{L}*",
    "elimin\\p{L}*",
    "destru\\p{L}*",
    "inform\\p{L}*",
    "notifi\\p{L}*",
    "avis\\p{L}*",
  ],
});

/** Words of a notice that the views in a mail are the writer's own, as "opinions" are. */
export const personalOpinion = concept("personalOpinion", {
  de: ["ansichten", "meinung\\p{L}*"],
  en: ["views", "opinions?"],
  es: ["opini[oó]n(?:es)?"],
  fr: ["opinions?"],
  it: ["opinion[ei]"],
  nl: ["mening(?:en)?", "standpunten"],
  pl: ["opini[ae]", "poglądy"],
  pt: ["opini(?:ão|ões)"],
});

const removalRemedy =
  "the remedy is read from disclaimerAction and mailNoun in its sentence";

/**
 * The remedy a notice asks for right after its request word, as "notify the sender" or "delete
 * all copies" in "please notify the sender" is.
 */
export const misdeliveryRemedy = concept("misdeliveryRemedy", {
  de: { notApplicable: removalRemedy },
  en: [
    "(?:(?:immediately|promptly) )?(?:(?:notify|inform|contact|advise) (?:us|(?:the )?sender)|let us know|(?:delete|destroy|remove|erase) (?:it|(?:this|the) (?:e-?mail|message|communication)|(?:all|any) copies))",
  ],
  es: { notApplicable: removalRemedy },
  fr: { notApplicable: removalRemedy },
  it: { notApplicable: removalRemedy },
  nl: { notApplicable: removalRemedy },
  pl: { notApplicable: removalRemedy },
  pt: { notApplicable: removalRemedy },
});

const englishChannel = [
  "^(?=(?:send|submit|transmit|use)(?!\\p{L}))",
  "(?=.*(?<!\\p{L})(?:fax|facsimile|post|postal mail|regular mail|courier)(?!\\p{L}))",
  "(?=.*(?<!\\p{L})(?:correspondence|communications?|messages?|notices?)(?!\\p{L}))",
  "(?=.*(?<!\\p{L})(?:deadlines?|time[- ]sensitive|urgent|time limits?|legally binding)(?!\\p{L}))",
].join("");

const noChannelPolicy =
  "notices in this language are not known to send deadline mail by another channel";

/**
 * An instruction of a notice to send deadline mail by post or fax instead, as "send
 * time-sensitive correspondence by post" is.
 */
export const channelPolicy = concept("channelPolicy", {
  de: { notApplicable: noChannelPolicy },
  en: [englishChannel],
  es: { notApplicable: noChannelPolicy },
  fr: { notApplicable: noChannelPolicy },
  it: { notApplicable: noChannelPolicy },
  nl: { notApplicable: noChannelPolicy },
  pl: { notApplicable: noChannelPolicy },
  pt: { notApplicable: noChannelPolicy },
});

/** A noun for a mail or a part of it, as "Nachricht", "attachments", "Absender" or "copies" is. */
export const mailNoun = concept("mailNoun", {
  cs: ["zprávu"],
  de: ["nachricht", "absender", "anhänge", "kopien"],
  en: ["e-?mails?", "mails?", "messages?", "sender", "attachments", "copies"],
  es: [
    "correo(?: electrónico)?",
    "mensajes?",
    "remitente",
    "adjuntos",
    "copias",
  ],
  fr: ["courriel", "messages?", "expéditeur", "pièces jointes", "copies"],
  it: ["messaggi[oa]?", "mittente", "allegati", "copie"],
  nl: ["bericht(?:en)?", "afzender", "bijlagen", "kopieën"],
  pl: ["wiadomoś\\p{L}*", "nadawc\\p{L}*", "załącznik\\p{L}*", "kopi[ei]"],
  pt: ["mensage(?:m|ns)", "remetente", "anexos", "cópias"],
  sv: ["mejl"],
});

/** A phrase that points at the mail itself, as "this email", "diese Nachricht" or "本邮件" does. */
export const thisMessage = concept("thisMessage", {
  cs: ["(?:tento|tuto) (?:e-?mail|zprávu)"],
  da: ["(?:denne|dette) (?:e-?mail|mail|besked)"],
  de: ["(?:diese[rsm]?|der) (?:e-?mail|nachricht)"],
  en: [
    "(?:this|the)\\s+(?:e-?mail|mail|message|communication|transmission|information|contents?)",
  ],
  es: ["(?:este|esta) (?:mensaje|correo(?: electrónico)?)"],
  fr: ["(?:ce|cet|cette) (?:message|courriel|e-?mail)"],
  it: ["(?:questo|questa|detta) (?:messaggio|e-?mail|comunicazione)"],
  ja: ["本メール", "このメール"],
  nl: ["(?:dit|deze) (?:bericht|e-?mail)"],
  pl: [
    "(?:niniejsz[aąe]|t[aęe]|tej|tego)\\s+(?:wiadomoś\\p{L}*|korespondencj\\p{L}*|informacj\\p{L}*)",
  ],
  pt: ["(?:esta|este|esse|essa) (?:mensagem|e-?mail)"],
  sv: ["(?:detta|denna) (?:mejl|e-?post|meddelande)"],
  zh: ["本邮件", "本郵件", "此邮件", "此郵件"],
});

/**
 * How a sentence of a confidentiality notice starts, as "Der Inhalt dieser E-Mail",
 * "Jede Form", "Wir bitten Sie" or "If you" do.
 */
export const disclaimerSentenceStart = concept("disclaimerSentenceStart", {
  de: [
    "(?:diese[rs]?|der inhalt(?: dieser)?|die informationen?(?: in dieser)?) (?:e-?mail|mail|nachricht|ist|sind)",
    "die informationen?(?= )",
    "(?:sie ist|jeglicher|jede|wenn sie|falls sie|sollten sie|wir bitten sie,?|das unerlaubte|die unbefugte|unbefugte|die (?:weitergabe|veröffentlichung|vervielfältigung|verbreitung))(?= )",
    "(?:das )?(?:kopieren|weitergeben|weiterleiten|vervielfältigen|verbreiten)(?= )",
  ],
  en: [
    "(?:this|the (?:information|contents?)(?: \\p{L}+){0,3})(?= )",
    "(?:it|access|any|if you|unauthori[sz]ed)(?= )",
    "confidential",
    "(?:copying|forwarding|distributing|disclosing|passing)(?= )",
  ],
  es: ["(?:este|esta|la información|si (?:usted|no)|cualquier)(?= )"],
  fr: ["(?:ce|cet|cette|les informations|si vous|toute)(?= )"],
  it: ["(?:questo|questa|le informazioni|se (?:non|avete)|qualsiasi)(?= )"],
  nl: ["(?:dit|deze|de informatie|indien|als u)(?= )"],
  pl: ["(?:niniejsza|ta|jeżeli|jeśli|wszelkie)(?= )"],
  pt: ["(?:a informação|se você|qualquer)(?= )"],
});

const environment = {
  da: "tænk på ?miljøet,? (?:før|inden) (?:du )?(?:printer|udskriver)",
  de: "(?:bitte )?(?:denken sie an|denk(?:e|t)? an|schonen sie) ?(?:die |unsere )?umwelt,? (?:bevor|vor dem) (?:sie |du |ihr )?",
  en: "(?:please )?(?:consider|think (?:of|about)|respect) ?(?:the |our )?environment,? (?:before|prior to) (?:you )?",
  es: "(?:por favor,? )?piense en ?(?:el )?medio ?ambiente,? antes (?:de )?",
  fr: "(?:merci de )?pensez à ?(?:l['’])?environnement,? avant (?:de |d['’])?",
  it: "(?:per favore,? )?pensa al(?:l['’])? ?ambiente,? prima (?:di )?",
  nl: "denk aan ?(?:het )?milieu,? voordat (?:u |je )?",
  pl: "pomyśl o ?środowisku,? zanim ",
  pt: "pense no ?(?:meio )?ambiente,? antes (?:de )?",
  sv: "tänk på ?miljön,? innan (?:du )?",
};

const printedMail = `(?:${anyOf(thisMessage)}|${anyOf(mailNoun)})`;

/**
 * A notice that asks the reader to think of the environment before printing a mail, as "Please
 * consider the environment before printing this email" does.
 */
export const printNotice = concept("printNotice", {
  da: [`${environment.da}(?: ${printedMail})?`],
  de: [
    `${environment.de}(?:(?:druck(?:en)?|ausdrucken)(?: ${printedMail})?|${printedMail} (?:aus)?(?:drucken|druckst))`,
    `bitte (?:prüfen|überlegen) sie,? ob ${printedMail} (?:wirklich |tatsächlich )?(?:aus)?gedruckt werden (?:muss|soll(?:te)?)`,
  ],
  en: [
    `${environment.en}(?:print(?:ing)?(?: ${printedMail})?|${printedMail} print)`,
    "(?:please )?think before (?:you print|printing)",
  ],
  es: [`${environment.es}imprimir(?: ${printedMail})?`],
  fr: [`${environment.fr}imprimer(?: ${printedMail})?`],
  it: [`${environment.it}stampare(?: ${printedMail})?`],
  nl: [
    `${environment.nl}(?:print(?: ${printedMail})?|${printedMail} (?:afdrukt|print))`,
  ],
  pl: [`${environment.pl}wydrukujesz(?: ${printedMail})?`],
  pt: [`${environment.pt}imprimir(?: ${printedMail})?`],
  sv: [`${environment.sv}skriver ut(?: ${printedMail})?`],
});

/**
 * A standing sentence that the company works under its general terms, as "Wir arbeiten
 * ausschließlich auf Grundlage der ADSp" does.
 */
export const termsReference = concept("termsReference", {
  de: [
    "wir arbeiten(?: (?:ausschließlich|nur|stets))? (?:auf (?:der )?(?:grundlage|basis)|gemäß|nach)(?: (?:der|den|unserer|unseren))?(?: (?:allgemeinen|deutschen)){0,2} (?:ADSp(?: \\d{4})?|spediteurbedingungen|geschäftsbedingungen|AGB)(?:,? (?:(?:in|der|jeweils|neuesten?|aktuellen?|gültigen?|geltenden?) ){1,4}fassung)?",
  ],
  en: [
    "we (?:operate|trade|work)(?: (?:exclusively|only))? (?:on the basis of|under|according to)(?: (?:our|the))?(?: (?:general|standard)){0,2} (?:ADSp(?: \\d{4})?|terms and conditions)",
  ],
  es: [
    "trabajamos(?: (?:exclusivamente|únicamente))? (?:según|conforme a|con arreglo a)(?: (?:nuestras|las))? condiciones generales(?: de (?:venta|contratación))?",
  ],
  fr: [
    "nous (?:travaillons|opérons)(?: (?:exclusivement|uniquement))? (?:selon|conformément à|sur la base de)(?: (?:nos|les))? conditions générales(?: de vente)?",
  ],
  it: [
    "(?:operiamo|lavoriamo)(?: esclusivamente)? (?:secondo|in base alle)(?: (?:nostre|le))? condizioni generali(?: di (?:vendita|contratto))?",
  ],
  nl: [
    "(?:wij|we) werken(?: uitsluitend)? (?:volgens|onder|op basis van)(?: (?:de|onze))? (?:algemene (?:leverings|verkoop)?voorwaarden|nederlandse expeditievoorwaarden)",
  ],
  pl: [
    "działamy(?: wyłącznie)? (?:na podstawie|zgodnie z)(?: nasz\\p{L}*)? ogóln\\p{L}* warunk\\p{L}*",
  ],
  pt: [
    "trabalhamos(?: exclusivamente)? (?:de acordo com|segundo)(?: as)?(?: nossas)? condições gerais",
  ],
});

/** The name of a page of terms, privacy or the imprint, as "Datenschutzerklärung" is. */
export const policyPage = concept("policyPage", {
  de: [
    "(?:geschäfts|nutzungs|liefer|einkaufs)?bedingungen",
    "allgemeine[nr]? (?:geschäfts|einkaufs)bedingungen",
    "datenschutz\\p{L}*",
    "impressum",
    "agb",
  ],
  en: [
    "privacy polic(?:y|ies)",
    "terms (?:and|&) conditions",
    "terms of (?:use|service)",
    "imprint",
    "legal notice",
  ],
  es: ["política de privacidad", "aviso legal", "condiciones generales"],
  fr: [
    "mentions légales",
    "politique de confidentialité",
    "conditions générales",
  ],
  it: ["informativa (?:sulla )?privacy", "note legali", "condizioni generali"],
  nl: ["privacyverklaring", "privacybeleid", "algemene voorwaarden"],
  pl: ["polityk\\p{L}* prywatności", "ogóln\\p{L}* warunk\\p{L}*"],
  pt: ["política de privacidade", "termos de uso", "condições gerais"],
});

/** A word for privacy as a page or a link names it, as "Datenschutz" or "privacy" does. */
export const privacyWord = concept("privacyWord", {
  de: ["datenschutz"],
  en: ["privacy"],
  es: ["privacidad"],
  fr: ["confidentialit[eé]"],
  it: ["privacy"],
  nl: ["privacy"],
  pl: ["prywatno[sś][cć]"],
  pt: ["privacidade"],
});

/** The label of a footer link other than a legal page, as "Hilfe", "Contact us" or "Settings" is. */
export const footerPageLabel = concept("footerPageLabel", {
  de: [
    "datenschutz(?:erklärung|hinweise|richtlinie)?",
    "hilfe",
    "kontakt",
    "einstellungen",
  ],
  en: [
    "privacy(?: policy| notice| statement)?",
    "legal(?: notice)?",
    "terms(?: of (?:service|use))?",
    "help(?: center)?",
    "support",
    "faq",
    "contact(?: us| page)?",
    "preferences",
    "settings",
    "cookies?(?: policy)?",
    "website",
    "homepage",
    "web",
    "internet",
    "blog",
    "forum",
    "community",
  ],
  es: ["ayuda", "contacto", "preferencias", "configuración"],
  fr: ["aide", "contact", "préférences", "paramètres"],
  it: ["aiuto", "contatti", "preferenze", "impostazioni"],
  nl: ["contact", "voorkeuren", "instellingen"],
  pl: ["pomoc", "kontakt", "ustawienia"],
  pt: ["ajuda", "conta(?:c)?to", "preferências", "configurações"],
});

/** A verb that points the reader to a page, as "refer to" or "beachten Sie" does. */
export const policyLinkLead = concept("policyLinkLead", {
  de: ["(?:beachten|lesen)(?: sie)?"],
  en: ["view", "see", "read", "refer to", "consult"],
  es: ["consulte", "lea"],
  fr: ["consulter", "lire"],
  it: ["consultare", "leggere"],
  nl: ["raadpleeg", "lees", "zie"],
  pl: ["zapoznać się z", "przeczytać"],
  pt: ["consulte", "leia"],
});

/** The company's own, before its policies, as "our" or "unsere" is. */
export const companyPossessive = concept("companyPossessive", {
  de: ["unsere[nr]?"],
  en: ["our"],
  es: ["nuestr[ao]s?"],
  fr: ["notre", "nos"],
  it: ["(?:la |le |il |i )?nostr[aeio]"],
  nl: ["onze"],
  pl: ["nasz\\p{L}*"],
  pt: ["(?:a |as |o |os )?noss[ao]s?"],
});

/** A heading of how the company uses personal data, as "Datenschutzhinweise" is. */
export const privacyHeading = concept("privacyHeading", {
  de: [
    "(?:nutzung|verarbeitung) (?:ihrer|von|personenbezogener) (?:personenbezogenen )?daten",
    "datenschutz(?:hinweise?|information(?:en)?)?",
    "hinweise zum datenschutz",
    "die informationen zur datenverarbeitung",
  ],
  en: [
    "(?:use|processing) of (?:your )?personal data",
    "privacy(?: notice| information)?",
    "data protection(?: notice| information)?",
  ],
  es: ["protección de datos(?: personales)?", "aviso de privacidad"],
  fr: ["protection des données(?: personnelles)?"],
  it: ["informativa (?:sulla )?privacy", "protezione dei dati(?: personali)?"],
  nl: ["privacyverklaring", "gegevensbescherming"],
  pl: ["ochrona danych(?: osobowych)?", "klauzula informacyjna"],
  pt: ["proteção de dados(?: pessoais)?", "aviso de privacidade"],
});

/**
 * Text that speaks of processing personal data, as "wir verarbeiten personenbezogene Daten"
 * does.
 */
export const processingPersonalData = concept("processingPersonalData", {
  de: [
    "verarbeit\\p{L}* .{0,80}personenbezogen",
    "personenbezogen.{0,80}verarbeit",
  ],
  en: ["process(?:ing)? .{0,80}personal data"],
  es: ["trat\\p{L}* .{0,80}datos personales"],
  fr: ["trait\\p{L}* .{0,80}données (?:personnelles|à caractère personnel)"],
  it: ["tratt\\p{L}* .{0,80}dati personali"],
  nl: ["verwerk\\p{L}* .{0,80}persoonsgegevens"],
  pl: ["przetwarz\\p{L}* .{0,80}dan(?:e|ych) osobow(?:e|ych)"],
  pt: ["trat\\p{L}* .{0,80}dados pessoais"],
});

/**
 * The opening of a standing notice how the company processes personal data, as "We process
 * your personal data to" does.
 */
export const privacyNotice = concept("privacyNotice", {
  de: ["wir verarbeiten ihre personenbezogenen daten (?:zur|um)"],
  en: ["we process your personal data to"],
  es: ["tratamos sus datos personales para"],
  fr: ["nous traitons vos données personnelles (?:pour|afin de)"],
  it: ["trattiamo i (?:suoi|vostri) dati personali per"],
  nl: ["(?:wij|we) verwerken uw persoonsgegevens (?:om|voor)"],
  pl: ["przetwarzamy (?:pana|pani|państwa) dane osobowe w celu"],
  pt: ["tratamos os seus dados pessoais para"],
});

/** The name of a data protection law, as "GDPR" or "DSGVO" is. */
export const dataProtectionLaw = concept("dataProtectionLaw", {
  de: ["dsgvo"],
  en: ["gdpr"],
  es: ["rgpd"],
  fr: ["rgpd"],
  it: ["gdpr"],
  nl: ["avg"],
  pl: ["rodo"],
  pt: ["rgpd", "lgpd"],
});

/** The word for an article of a law, as "Art." or "Artikel" is. */
export const statuteArticle = concept("statuteArticle", {
  de: ["art(?:ikel)?"],
  en: ["art(?:icle)?"],
  es: ["art(?:ículo)?"],
  fr: ["art(?:icle)?"],
  it: ["art(?:icolo)?"],
  nl: ["art(?:ikel)?"],
  pl: ["art(?:ykuł)?"],
  pt: ["art(?:igo)?"],
});

/** A word that calls a text an example or a draft, as "Beispieltext" or "template" does. */
export const exampleFraming = concept("exampleFraming", {
  de: ["vorlage", "beispieltext", "entwurf", "mustertext"],
  en: ["example (?:text|footer|notice)", "sample", "template"],
  es: ["texto de ejemplo", "plantilla", "borrador"],
  fr: ["exemple de texte", "modèle", "brouillon"],
  it: ["testo di esempio", "bozza"],
  nl: ["voorbeeldtekst", "sjabloon"],
  pl: ["przykładowy tekst", "szablon"],
  pt: ["texto de exemplo", "rascunho"],
});

/** A request to change, confirm or answer something, as "please confirm" or "bitte ändern" is. */
export const changeRequest = concept("changeRequest", {
  de: ["bitte (?:ändern|bestätigen|korrigieren)"],
  en: ["please (?:change|confirm|correct|reply)"],
  es: ["por favor,? (?:cambi|confirm|corrij|respond)\\p{L}*"],
  fr: ["(?:veuillez|merci de) (?:modifier|confirmer|corriger|répondre)"],
  it: ["per favore,? (?:modific|conferm|corregg|rispond)\\p{L}*"],
  nl: ["(?:graag|gelieve) (?:wijzigen|bevestigen|corrigeren|antwoorden)"],
  pl: ["(?:proszę|prosimy) (?:o )?(?:zmian|potwierdz|popraw|odpowied)\\p{L}*"],
  pt: ["por favor,? (?:alter|confirm|corrij|respond)\\p{L}*"],
});

/**
 * The start of a word by which a row asks for a correction or a check, as "korrigieren",
 * "stimmt nicht" or "update" does.
 */
export const correctionWord = concept("correctionWord", {
  de: [
    "korrigier",
    "änder",
    "berichtig",
    "aktualisier",
    "prüfen",
    "bestätigen",
    "falsch",
    "fehlerhaft",
    "stimmt nicht",
    "nicht korrekt",
  ],
  en: ["incorrect", "wrong", "correct", "change", "update", "confirm", "check"],
  es: ["corrig", "corrij", "modific", "actualiz", "incorrect", "confirm"],
  fr: ["corrig", "modifi", "rectifi", "erroné", "incorrect", "confirm"],
  it: ["corregg", "modific", "aggiorn", "errat", "sbagliat", "conferm"],
  nl: ["corrigeer", "wijzig", "aanpass", "onjuist", "bevestig"],
  pl: ["popraw", "zmie[nń]", "aktualiz", "błędn", "nieprawidłow", "potwierd"],
  pt: ["corrig", "alter", "atualiz", "incorret", "errad", "confirm"],
});

/**
 * Words by which a row asks the reader to review the text below it, as "please check the
 * disclaimer below" or "bitte prüfen Sie folgende Signatur" does.
 */
export const reviewRequest = concept("reviewRequest", {
  de: ["prüf", "folgend", "signatur"],
  en: [
    "review",
    "check",
    "below",
    "following",
    "disclaimer",
    "text",
    "notice",
    "footer",
  ],
  es: ["revis", "abajo", "siguiente", "firma"],
  fr: ["vérifi", "ci-dessous", "suivant", "mention"],
  it: ["controll", "verific", "seguente", "firma"],
  nl: ["controleer", "hieronder", "volgende", "handtekening"],
  pl: ["sprawdź", "poniż", "następując", "podpis", "stopk"],
  pt: ["revis", "verifiq", "abaixo", "seguinte", "assinatura"],
});
