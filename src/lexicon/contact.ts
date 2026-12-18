import { concept } from "./catalog.ts";

/** The label of a phone number in a card, as "Tel.", "Mobile", "Tlf." or "Puh." is. */
export const contactPhoneLabel = concept("contactPhoneLabel", {
  ar: ["هاتف", "الهاتف", "الجوال"],
  da: ["tlf"],
  de: [
    "tel",
    "tele",
    "telef",
    "telefon",
    "telefonnummer",
    "rufnummer",
    "ruf",
    "fon",
    "mob",
    "mobil",
    "mobilnummer",
    "mobiltelefon",
    "handy",
    "handynummer",
    "fax",
    "faxnummer",
    "telefax",
    "direkt",
    "durchwahl",
    "zentrale",
    "b[üu]ro",
  ],
  en: [
    "telephone",
    "phone",
    "ph",
    "call",
    "mobile",
    "cell",
    "cellphone",
    "direct",
    "switchboard",
    "hotline",
    "office",
    "sms",
  ],
  es: ["tel[eé]fono", "m[óo]vil"],
  fa: ["تلفن"],
  fi: ["puh"],
  fr: ["t[eé]l[eé]phone", "t[eé]l", "portable"],
  intl: ["whatsapp", "signal", "[tfmpdoe]"],
  it: ["telefono", "cellulare"],
  ja: ["電話(?:番号)?", "携帯(?:電話)?"],
  nb: ["tlf"],
  nl: ["mobiel", "gsm"],
  pl: { notApplicable: "Polish phone labels are not read yet" },
  pt: { notApplicable: "Portuguese phone labels are not read yet" },
  zh: ["电话", "手机", "移动电话"],
});

/** The label of a mailbox in a card, as "E-Mail", "Courriel", "E-post" or "Sähköposti" is. */
export const contactMailLabel = concept("contactMailLabel", {
  ar: ["البريد(?: الإلكتروني)?", "إيميل", "البريد الالكتروني"],
  de: { notApplicable: "German uses 'E-Mail', listed under en" },
  en: ["e[ -]?mail(?: address)?", "mail", "work email"],
  es: { notApplicable: "Spanish mail labels are not read yet" },
  fa: ["ایمیل"],
  fi: ["sähköposti"],
  fr: ["courriel", "adresse (?:mail|électronique)"],
  hi: ["ईमेल", "संपर्क"],
  intl: ["e"],
  it: { notApplicable: "Italian uses 'e-mail', listed under en" },
  ja: ["メール(?:アドレス)?"],
  nb: ["e-post"],
  nl: { notApplicable: "Dutch uses 'e-mail', listed under en" },
  pl: { notApplicable: "Polish mail labels are not read yet" },
  pt: { notApplicable: "Portuguese mail labels are not read yet" },
  sv: ["e-post"],
  zh: ["電郵", "邮箱", "郵箱"],
});

/** The label of a website in a card, as "Web", "Internet" or "Homepage" is. */
export const contactWebLabel = concept("contactWebLabel", {
  ar: ["الموقع(?: الإلكتروني)?"],
  de: ["webseite"],
  en: [
    "website",
    "site(?: web)?",
    "web(?:site)?",
    "homepage",
    "internet",
    "url",
    "www",
    "w",
  ],
  es: { notApplicable: "Spanish web labels are not read yet" },
  fr: { notApplicable: "French uses 'site web', listed under en" },
  it: { notApplicable: "Italian web labels are not read yet" },
  ja: ["ウェブサイト", "ホームページ", "公式サイト"],
  nl: { notApplicable: "Dutch uses 'website', listed under en" },
  pl: { notApplicable: "Polish web labels are not read yet" },
  pt: { notApplicable: "Portuguese web labels are not read yet" },
});

/** The name of a social network, as "LinkedIn" or "Instagram" is. */
export const socialNetwork = concept("socialNetwork", {
  de: { notApplicable: "network names are the same in every language" },
  en: { notApplicable: "network names are the same in every language" },
  es: { notApplicable: "network names are the same in every language" },
  fr: { notApplicable: "network names are the same in every language" },
  intl: [
    "bluesky",
    "facebook",
    "github",
    "instagram",
    "linkedin",
    "mastodon",
    "threads",
    "tiktok",
    "twitter",
    "xing",
    "youtube",
  ],
  it: { notApplicable: "network names are the same in every language" },
  nl: { notApplicable: "network names are the same in every language" },
  pl: { notApplicable: "network names are the same in every language" },
  pt: { notApplicable: "network names are the same in every language" },
});

/** A heading of the sender's social profiles, as "Follow us" or "Folgen Sie uns" is. */
export const socialHeading = concept("socialHeading", {
  de: [
    "soziale[nr]? (?:medien|netzwerke[nr]?)",
    "folgen sie uns",
    "besuchen sie uns(?: auch auf| auf)?",
  ],
  en: ["follow us", "social media", "social networks", "find us(?: on)?"],
  es: ["síguenos", "redes sociales"],
  fr: ["suivez-nous", "réseaux sociaux"],
  it: ["seguici"],
  nl: { notApplicable: "Dutch social headings are not read yet" },
  pl: { notApplicable: "Polish social headings are not read yet" },
  pt: { notApplicable: "Portuguese social headings are not read yet" },
});

/** The label of a page that a footer links to, as "Impressum" or "Contact form" is. */
export const footerPageLabel = concept("footerPageLabel", {
  de: [
    "kontaktformular",
    "datenschutz(?:erklärung|hinweise?|informationen?)?",
    "(?:informationen|hinweise) zum datenschutz",
    "impressum",
    "agb",
    "karriere",
    "online-?shop",
  ],
  en: [
    "contact form",
    "information (?:on|about) (?:data protection|privacy)",
    "privacy(?: policy| notice| information)?",
    "imprint",
    "legal notice",
    "terms(?: (?:and|&) conditions| of (?:use|service))?",
    "newsletter",
    "careers?",
    "jobs",
  ],
  es: { notApplicable: "Spanish footer pages are not read yet" },
  fr: ["formulaire de contact", "mentions légales"],
  it: { notApplicable: "Italian footer pages are not read yet" },
  nl: { notApplicable: "Dutch footer pages are not read yet" },
  pl: { notApplicable: "Polish footer pages are not read yet" },
  pt: { notApplicable: "Portuguese footer pages are not read yet" },
});

/**
 * A heading of a legal notice in a footer, as "Impressum", "Privacy policy" or "Mentions légales"
 * is.
 */
export const legalNoticeHeading = concept("legalNoticeHeading", {
  ar: ["إشعار السرية", "إشعار الخصوصية"],
  bn: ["গোপনীয়তা নীতি"],
  cs: ["upozornění na důvěrnost", "zásady ochrany osobních údajů"],
  da: ["privatlivspolitik"],
  de: ["impressum", "agb", "haftungsausschluss", "datenschutzhinweis"],
  el: ["δήλωση εμπιστευτικότητας", "πολιτική απορρήτου"],
  en: ["privacy policy", "disclaimer", "confidentiality notice"],
  es: ["aviso legal", "aviso de confidencialidad", "política de privacidad"],
  fa: ["سیاست حفظ حریم خصوصی"],
  fi: ["tietosuojaseloste"],
  fr: [
    "mentions légales",
    "avis de confidentialité",
    "politique de confidentialité",
  ],
  he: ["הודעת סודיות", "מדיניות פרטיות"],
  hi: ["गोपनीयता सूचना", "गोपनीयता नीति"],
  hu: ["adatvédelmi tájékoztató"],
  id: ["pemberitahuan kerahasiaan", "kebijakan privasi"],
  it: ["informativa sulla privacy", "avviso di riservatezza"],
  ja: ["機密保持に関する注意事項", "プライバシーポリシー"],
  ko: ["개인정보 처리방침", "개인정보처리방침"],
  nb: ["personvernerklæring"],
  nl: ["privacyverklaring", "vertrouwelijkheidsverklaring"],
  pl: ["nota prawna", "polityka prywatności"],
  pt: ["aviso de confidencialidade", "política de privacidade"],
  ro: ["notificare privind confidențialitatea"],
  ru: ["уведомление о конфиденциальности", "политика конфиденциальности"],
  sv: ["integritetspolicy"],
  th: ["นโยบายความเป็นส่วนตัว"],
  tr: ["gizlilik bildirimi", "gizlilik politikası"],
  uk: ["політика конфіденційності"],
  vi: ["chính sách bảo mật"],
  zh: ["保密声明", "保密聲明", "隐私政策", "隱私政策"],
});

/** The label of the sender's role in a card, as "Abteilung" or "Position" is. */
export const roleLabel = concept("roleLabel", {
  de: ["abteilung", "bereich", "funktion", "position", "rolle", "titel"],
  en: [
    "department",
    "dept",
    "division",
    "function",
    "role",
    "title",
    "job title",
  ],
  es: ["función", "cargo", "departamento"],
  fr: ["fonction", "poste"],
  it: ["funzione", "ruolo", "reparto"],
  nl: ["functie", "afdeling"],
  pl: { notApplicable: "Polish role labels are not read yet" },
  pt: { notApplicable: "Portuguese role labels are not read yet" },
});

/**
 * The label of the company's own address in a card, as "Postanschrift", "Visiting address" or
 * "地址" is. A bare Latin "Address:" is not one: the author may have typed it.
 */
export const addressLabel = concept("addressLabel", {
  ar: ["العنوان", "عنوان"],
  de: [
    "postanschrift",
    "hausanschrift",
    "firmenanschrift",
    "besucher(?:adresse|anschrift)",
  ],
  en: ["(?:postal|mailing|visiting|visitors?) address"],
  es: { notApplicable: "Spanish address labels are not read yet" },
  fr: ["adresse postale"],
  he: ["כתובת"],
  it: { notApplicable: "Italian address labels are not read yet" },
  ja: ["住所", "所在地"],
  ko: ["주소"],
  nl: ["bezoekadres", "postadres"],
  pl: { notApplicable: "Polish address labels are not read yet" },
  pt: { notApplicable: "Portuguese address labels are not read yet" },
  th: ["ที่อยู่"],
  vi: ["địa chỉ"],
  zh: ["地址", "公司地址", "通讯地址", "通訊地址"],
});

/** A word for an address anywhere in a row, as "Anschrift", "Adresse" or "address" is. */
export const addressWord = concept("addressWord", {
  de: ["anschrift", "adresse"],
  en: ["address"],
  es: { notApplicable: "Spanish address words are not read yet" },
  fr: { notApplicable: "French uses 'adresse', listed under de" },
  it: { notApplicable: "Italian address words are not read yet" },
  nl: { notApplicable: "Dutch address words are not read yet" },
  pl: { notApplicable: "Polish address words are not read yet" },
  pt: { notApplicable: "Portuguese address words are not read yet" },
});

/** The last word of a street's name, as "straße" in "Hauptstraße" or "Road" is. */
export const streetSuffix = concept("streetSuffix", {
  de: ["straße", "strasse", "weg"],
  en: ["street", "road"],
  es: { notApplicable: "Spanish street names lead with 'Calle', not a suffix" },
  fr: { notApplicable: "French street names lead with 'rue', not a suffix" },
  it: { notApplicable: "Italian street names lead with 'Via', not a suffix" },
  nl: { notApplicable: "Dutch street suffixes are not read yet" },
  pl: { notApplicable: "Polish street names lead with 'ul.', not a suffix" },
  pt: {
    notApplicable: "Portuguese street names lead with 'Rua', not a suffix",
  },
});

/** An academic title or degree before a name, as "Dr", "Prof" or "Dipl" is. */
export const academicTitle = concept("academicTitle", {
  de: ["Dipl", "Ing"],
  en: { notApplicable: "English uses the shared titles listed under intl" },
  es: { notApplicable: "Spanish uses the shared titles listed under intl" },
  fr: { notApplicable: "French uses the shared titles listed under intl" },
  intl: ["Dr", "Prof", "MBA", "LL\\.M"],
  it: { notApplicable: "Italian uses the shared titles listed under intl" },
  nl: { notApplicable: "Dutch uses the shared titles listed under intl" },
  pl: { notApplicable: "Polish uses the shared titles listed under intl" },
  pt: { notApplicable: "Portuguese uses the shared titles listed under intl" },
});

/** A courtesy title before a name, as "Herr" or "Mrs" is. */
export const courtesyTitle = concept("courtesyTitle", {
  de: ["Herr", "Frau"],
  en: ["Mr", "Mrs", "Ms"],
  es: { notApplicable: "Spanish courtesy titles are not read yet" },
  fr: { notApplicable: "French courtesy titles are not read yet" },
  it: { notApplicable: "Italian courtesy titles are not read yet" },
  nl: { notApplicable: "Dutch courtesy titles are not read yet" },
  pl: { notApplicable: "Polish courtesy titles are not read yet" },
  pt: { notApplicable: "Portuguese courtesy titles are not read yet" },
});

/** A word that calls an image a logo, as "Logo" or "Firmenlogo" does. */
export const logoWord = concept("logoWord", {
  ar: ["شعار"],
  de: ["firmenlogo", "signet"],
  en: ["logo", "logotype"],
  es: ["logotipo"],
  fr: { notApplicable: "French uses 'logo', listed under en" },
  it: {
    notApplicable: "Italian uses 'logo' and 'logotipo', listed under en and es",
  },
  ja: ["ロゴ"],
  nl: { notApplicable: "Dutch uses 'logo', listed under en" },
  pl: ["logotyp"],
  pt: { notApplicable: "Portuguese uses 'logotipo', listed under es" },
  zh: ["标志", "標誌", "徽标"],
});

/**
 * A heading of content the author typed for this mail, as "Lieferadresse:", "Ship to" or
 * "Meine Daten" is: the address or the details below it are not the sender's card.
 */
export const contentHeading = concept("contentHeading", {
  de: [
    "rechnungsadresse",
    "lieferadresse",
    "rechnung an",
    "kontakt",
    "meine daten",
  ],
  en: [
    "billing address",
    "shipping address",
    "delivery address",
    "invoice to",
    "ship to",
    "send to",
    "contact",
  ],
  es: [
    "direcci[oó]n de facturaci[oó]n",
    "direcci[oó]n de env[ií]o",
    "contacto",
  ],
  fr: ["adresse de facturation", "adresse de livraison"],
  it: ["indirizzo di fatturazione", "contatto", "spedizione"],
  ja: ["送付先", "請求先", "連絡先"],
  nl: ["factuuradres", "afleveradres"],
  pl: ["adres do faktury", "adres dostawy"],
  pt: { notApplicable: "Portuguese content headings are not read yet" },
  zh: ["收件地址", "开票信息", "联系方式"],
});

/** The label of a web form's name field, as "Ihr Name" or "Full name" is. */
export const formNameLabel = concept("formNameLabel", {
  de: ["ihr name", "vor- und nachname"],
  en: ["name", "full name", "your name"],
  es: ["nombre"],
  fr: ["nom"],
  it: ["nome"],
  nl: { notApplicable: "Dutch uses 'naam', not read yet" },
  pl: { notApplicable: "Polish form labels are not read yet" },
  pt: { notApplicable: "Portuguese uses 'nome', listed under it" },
});

/** The label of a web form's mailbox field, as "E-Mail-Adresse" or "Your email" is. */
export const formMailLabel = concept("formMailLabel", {
  de: ["e-?mail-?adresse", "ihre e-?mail(?:-adresse)?"],
  en: ["e-?mail(?: address)?", "mail", "your email"],
  es: ["correo"],
  fr: ["courriel"],
  it: { notApplicable: "Italian uses 'e-mail', listed under en" },
  nl: { notApplicable: "Dutch uses 'e-mail', listed under en" },
  pl: { notApplicable: "Polish form labels are not read yet" },
  pt: { notApplicable: "Portuguese form labels are not read yet" },
});

/**
 * The local part of a mailbox that relays a web form, as "website" in "website@…" or
 * "kontaktformular" is.
 */
export const relayMailbox = concept("relayMailbox", {
  de: ["formular", "kontaktformular", "kontakt"],
  en: [
    "website",
    "wordpress",
    "web",
    "form",
    "forms",
    "contactform",
    "no-?reply",
    "donotreply",
    "do-not-reply",
    "info",
    "contact",
    "mail",
    "office",
  ],
  es: { notApplicable: "Spanish relay mailboxes are not read yet" },
  fr: { notApplicable: "French relay mailboxes are not read yet" },
  it: { notApplicable: "Italian relay mailboxes are not read yet" },
  nl: { notApplicable: "Dutch relay mailboxes are not read yet" },
  pl: { notApplicable: "Polish relay mailboxes are not read yet" },
  pt: { notApplicable: "Portuguese relay mailboxes are not read yet" },
});
