import { perRow } from "./row-cache.ts";
import {
  hasLocalizedClosing,
  localizedClosingWords,
} from "./signature-vocabulary.ts";

export {
  Concept,
  concept,
  foldDotted,
  languages,
  startPattern,
  wordPattern,
} from "./lexicon/catalog.ts";

export type { Terms } from "./lexicon/catalog.ts";

const closingLength = 80;

const germanClosing =
  /^(?:(?:danke und |viele |liebe |beste |freundliche |herzliche |ganz liebe |schöne |sonnige |liebste |herzlichste |freundlichste )?gr(?:uß|üße|uss|üsse)|(?:und )?mit (?:den |den aller)?(?:besten|freundlichen|herzlichen) gr[üu](?:ß|ss)en|hochachtungsvoll)$/iu;

const looseGermanClosing =
  /^(?:(?:danke und )?(?:viele|liebe|beste|freundliche|herzliche|schöne|sonnige|sommerliche|herbstliche|winterliche|frühlingshafte|kollegiale|liebste|herzlichste)[nr]? gr(?:uß|üßen?|uss|üssen?)|mit (?:vielen|lieben?|besten?|freundliche[nm]?|herzliche[nm]?|kollegiale[nm]?) gr[üu](?:ß|ss)(?:en?)?)$/iu;

const englishClosing =
  /^(?:(?:with )?(?:kind(?:est)?|best|warm(?:est)?|many) regards|regards|all the best|(?:best|warm(?:est)?|kind) wishes|take care|yours (?:truly|sincerely|faithfully)|sincerely(?: yours)?|respectfully(?: yours)?|warmly)$/iu;

const dutchClosing =
  /^(?:(?:met )?(?:vriendelijke|hartelijke|beste|lieve) groet(?:en)?|met groet(?:en)?|groeten|groetjes|hoogachtend)$/iu;

const frenchClosing =
  /^(?:bien (?:à|a) (?:vous|toi)|(?:bien |très )?cordialement|(?:meilleures |sincères |cordiales )?salutations(?: distinguées| cordiales)?|(?:bien )?amicalement|bises)$/iu;

const romanceClosing =
  /^(?:(?:muchos |cordiales )?saludos(?: cordiales)?|un (?:cordial )?saludo|atentamente|cordiali saluti|distinti saluti|(?:un )?saluti|cordialmente)$/iu;

const abbreviation = /^(?:lg|glg|vg|bg|mfg|vlg|hg|br|kr|cdlt|mvg)$/iu;

const looseWords = /^(?:un saludo|un saluto|groet|pzdr|grüßle|grüessli)$/iu;

const koreanClosing = /^[\p{Script=Hangul}]{2,6}\s+(?:올림|드림)$/u;

const thanksWords =
  "(?:(?:many|vielen|besten|herzlichen|tausend|merci|muchas|mille) )?(?:thanks|thank you|thx|danke(?: schön| sehr)?|dank|merci(?: beaucoup)?|gracias|grazie|bedankt|obrigad[oa])(?: (?:again|nochmals|vielmals|in advance|im voraus|dir|euch|ihnen))?";

const thanksForm = new RegExp(`^${thanksWords}$`, "iu");

/** Thanks at the end of a text, as " Thank you." or " Vielen Dank!" closes a framed notice. */
export const endsWithThanks = new RegExp(`\\s+${thanksWords}[.!]?$`, "iu");

const farewell =
  /^(?:bis (?:dann|bald|später|morgen|nächste woche)|schönen? (?:tag|abend|feierabend|sonntag)|schönes wochenende|have a (?:nice|good|great) (?:day|weekend|evening)|see you(?: soon)?|ciao|tschüss|servus|cheers|bonne (?:journée|soirée|fin de journée)|belle journée|bon week-end|(?:à|a) bientôt|fijne dag|fijn weekend|tot (?:snel|morgen|ziens))$/iu;

const trailingMark = /[\s,;:!.。！，、]/u;

const bare = (part: string) => {
  let end = part.length;

  while (end > 0 && trailingMark.test(part[end - 1])) {
    end -= 1;
  }

  return part.slice(0, end).trim();
};

type Tier = "exact" | "loose" | "thanks" | "farewell";

const tierOf = (part: string) => {
  const text = bare(part);

  if (!text) {
    return;
  }

  if (
    germanClosing.test(text) ||
    englishClosing.test(text) ||
    dutchClosing.test(text) ||
    frenchClosing.test(text) ||
    romanceClosing.test(text) ||
    hasLocalizedClosing(text)
  ) {
    return "exact" satisfies Tier;
  }

  if (
    looseGermanClosing.test(text) ||
    looseWords.test(text) ||
    abbreviation.test(text)
  ) {
    return "loose" satisfies Tier;
  }

  if (thanksForm.test(text)) {
    return "thanks" satisfies Tier;
  }

  return farewell.test(text) ? ("farewell" satisfies Tier) : undefined;
};

const joiner =
  /\s*(?:\s&\s|\s\+\s|\s\/\s|\s[–—-]\s|,\s|\sund\s|\sand\s|\set\s)\s*/iu;

const joinerMark = /[&+/–—,-]|\s(?:und|and|et)\s/iu;

const placed =
  /^(?<head>.+?)\s+(?:aus|from|vom|von|de|depuis|desde|da)\s+(?<place>[\p{L}\p{M}.'’-]+(?:\s+[\p{L}\p{M}.'’-]+){0,3})$/iu;

const nameWord = /^\p{Lu}[\p{L}\p{M}'’-]*\.?$/u;

const rank = { exact: 3, farewell: 0, loose: 2, thanks: 1 } as const;

const compoundTier = (text: string) => {
  const single = tierOf(text);

  if (single) {
    return single;
  }

  if (!joinerMark.test(text)) {
    return;
  }

  const parts = text.split(joiner).filter((part) => bare(part));

  if (parts.length < 2 || parts.length > 3) {
    return;
  }

  let best: Tier | undefined;
  let worst: Tier | undefined;

  for (const part of parts) {
    const tier = tierOf(part);

    if (!tier) {
      return;
    }

    if (!best || rank[tier] > rank[best]) {
      best = tier;
    }

    if (!worst || rank[tier] < rank[worst]) {
      worst = tier;
    }
  }

  if (best !== "exact" && best !== "loose") {
    return;
  }

  return worst === "exact" ? "exact" : "loose";
};

const placeArticle =
  /^(?:dem|der|den|des|die|das|einem|einer|the|a|an|my|le|la|les|l['’]\p{L}*|el|los|las|il|lo|het|mijn|meinem|meiner|unserem|unserer)\s/iu;

const placedTier = (text: string) => {
  const match = placed.exec(text);
  const place = match?.groups?.place ?? "";

  if (!match || /\p{N}/u.test(place) || !/\p{Lu}/u.test(place)) {
    return;
  }

  const tier = compoundTier(match.groups?.head ?? "");

  if (tier !== "exact" && tier !== "loose") {
    return;
  }

  return placeArticle.test(place) ? "loose" : tier;
};

const noteWords = [
  "heute|morgen|übermorgen|gestern|today|tomorrow|tonight|yesterday|aujourd['’]hui|demain|vandaag|hoy|mañana|oggi|domani",
  "montags?|dienstags?|mittwochs?|donnerstags?|freitags?|samstags?|sonntags?|wochenende|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|weekend|lundi|mardi|mercredi|jeudi|vendredi",
  "januar|februar|märz|juni|juli|oktober|dezember|january|february|march|july|october|december|janvier|février|juin|juillet|décembre",
  "woche|week|vormittags?|nachmittags?|abends|morning|afternoon|evening|feiertage|festtage",
  "bis|ab|seit|until|till|since|jusqu['’]\\p{L}*|tot|hasta|fino",
  "urlaub|ferien|betriebsferien|krank|elternzeit|mutterschutz|homeoffice|abwesend|abwesenheit|vertretung|erreichbar|unterwegs|zurück|frei|vacation|holidays|leave|sick|away|absent|unavailable|ooo|back(?!\\s*(?:office|end))|out of (?:the )?office|congé|vacances|retour|vakantie|afwezig|ziek|terug|vacaciones|ausente|ferie|assente",
  "folgt|folgen|kommt|steht|genügt|reicht|passt|erteilt|erledigt|geprüft|geklärt|gebucht|bezahlt|überwiesen|bestätigt|freigegeben|gesendet|verschickt|anbei|wieder|gerne|fertig|klar|einverstanden|abgelehnt|offen|ja|nein|bin|ist|sind|war|habe|hat|wird|werde",
  "approved|done|confirmed|agreed|accepted|rejected|declined|received|noted|sent|attached|follows|pending|finished|completed|ok|okay|yes|no|is|are|was|were",
  "frohe|frohes|fröhliche|happy|merry|weihnachten|christmas|ostern|easter|neujahr|new year|season['’]?s",
];

const noteWord = new RegExp(
  `(?<!\\p{L})(?:${noteWords.join("|")})(?!\\p{L})`,
  "iu"
);

/**
 * A short row that tells the reader something for this mail: a day or a date, an absence, a
 * status or a wish, as "Ab Montag im Urlaub", "Freigabe erteilt", "Approved" or "Frohe
 * Weihnachten" do. Below a closing it is typed, not the writer's title or company.
 */
export const readsAsNote = perRow((row: string) =>
  noteWord.test(row.replaceAll(/[*_]/gu, ""))
);

const namedTier = (text: string) => {
  const comma = text.lastIndexOf(",");

  const [head, tail] =
    comma === -1
      ? [undefined, undefined]
      : [text.slice(0, comma), text.slice(comma + 1)];

  if (head !== undefined && tail !== undefined) {
    const names = tail.trim().split(/\s+/u);

    if (
      names.length <= 3 &&
      names.every((word) => nameWord.test(word)) &&
      !readsAsNote(tail)
    ) {
      const tier = compoundTier(head) ?? placedTier(head);

      if (tier) {
        return tier;
      }
    }
  }

  const words = text.split(/\s+/u);

  for (const names of [1, 2]) {
    if (
      words.length <= names ||
      !words.slice(-names).every((word) => nameWord.test(word)) ||
      readsAsNote(words.slice(-names).join(" "))
    ) {
      continue;
    }

    const lead = words.slice(0, -names).join(" ");

    if (germanClosing.test(lead)) {
      return "exact";
    }

    if (looseGermanClosing.test(lead) || abbreviation.test(lead)) {
      return "loose";
    }
  }
};

export interface Closing {
  tier: Tier;
  /** The row also names the writer, as "Beste Grüße, Anna" does. */
  named: boolean;
}

// WARNING: every closing form above holds one of these words; a form without one is never read.
const closingWords = new RegExp(
  [
    "gr",
    "hochachtungsvoll",
    "regards",
    "best",
    "wishes",
    "care",
    "yours",
    "sincerely",
    "respectfully",
    "warmly",
    "groet",
    "hoogachtend",
    "bien",
    "cordialement",
    "salutations",
    "amicalement",
    "bises",
    "saludo",
    "saluto",
    "saluti",
    "atentamente",
    "cordialmente",
    "lg",
    "vg",
    "bg",
    "mfg",
    "hg",
    "br",
    "kr",
    "cdlt",
    "mvg",
    "pzdr",
    "올림",
    "드림",
    "thank",
    "thx",
    "dank",
    "merci",
    "gracias",
    "grazie",
    "obrigad",
    "bis",
    "tag",
    "abend",
    "wochenende",
    "have",
    "see",
    "ciao",
    "tsch",
    "servus",
    "cheers",
    "bon",
    "belle",
    "bient",
    "fijn",
    "tot",
    ...localizedClosingWords,
  ].join("|"),
  "iu"
);

const readClosing = (line: string) => {
  if (line.length > closingLength * 2 || /[\p{N}@?？]/u.test(line)) {
    return;
  }

  const text = bare(line.normalize("NFC").replaceAll(/\s+/gu, " "));

  if (!text || text.length > closingLength || !closingWords.test(text)) {
    return;
  }

  if (koreanClosing.test(text)) {
    return { named: true, tier: "exact" } satisfies Closing;
  }

  const tier = compoundTier(text) ?? placedTier(text);

  if (tier) {
    return { named: false, tier } satisfies Closing;
  }

  const named = namedTier(text);

  return named ? ({ named: true, tier: named } satisfies Closing) : undefined;
};

/** How a row signs off, or nothing when it does not. */
export const closingOf = perRow(readClosing);

/** A sign-off abbreviation, as "LG" or "MfG" is. */
export const isClosingAbbreviation = (word: string) =>
  abbreviation.test(bare(word));

/** A sign-off in its exact form, below which the card rules may hide a card. */
export const isClosing = (line: string) => closingOf(line)?.tier === "exact";

/** A sign-off in its exact or loose form, as the layout pass reads one. */
export const isSignOff = (line: string) => {
  const tier = closingOf(line)?.tier;

  return tier === "exact" || tier === "loose";
};

/** A sign-off with the writer's name on the same row, as "Grüße, Anna" is. */
export const isNamedClosing = (line: string) => closingOf(line)?.named === true;

/** A row that only thanks, as "Vielen Dank!" or "Thanks," does. */
export const isThanks = (line: string) => closingOf(line)?.tier === "thanks";

const teamSignature =
  /^(?:your|ihr|dein|euer|eure|votre|vos|uw|jullie|il vostro|su|tu)\s+(?:[\p{L}\p{N}&.+'’-]+\s+){0,5}(?:support[- ]?|service[- ]?)?(?:team|équipe|equipo|squadra)$/iu;

const teamWord =
  /(?:^|[\s-])(?:team|teams|équipe|equipo|squadra|support|service|crew)$/iu;

/** A name that ends in a team word, as "The Orchid Team" does: a team, not a person. */
export const namesTeam = (line: string) =>
  teamWord.test(line.replaceAll(/[*_]/gu, "").trim());

/** A team that signs, as "your Example support team" or "Ihr Support-Team" does. */
export const isTeamSignature = (line: string) =>
  line.length <= closingLength && teamSignature.test(bare(line));

const thanksClosing =
  /^(?:many thanks|thanks(?: again| a lot| so much)?|thank you(?: again| so much)?|thanks (?:and|&) (?:best |kind |warm )?regards)\s*,$/iu;

/**
 * An English closing that thanks and ends with a comma, as "Thanks," or "Many thanks," does.
 * It signs only with a full name below it, because "Thanks!" alone can be the whole answer.
 */
export const isThanksClosing = (line: string) =>
  thanksClosing.test(
    line.replaceAll(/[*_]/gu, "").replaceAll(/\s+/gu, " ").trim()
  );

/** A row that starts by thanking, as "Danke für Ihr Vertrauen" does. */
export const startsWithThanks =
  /^(?:(?:many|vielen|besten|herzlichen|tausend|merci|muchas|mille) )?(?:thanks|thank you|thx|danke|dank|merci|gracias|grazie|bedankt|obrigad[oa])(?=[^\p{L}]|$)/iu;

/** Words that ask the reader to do something. */
export const requestWord =
  /(?:^|[^\p{L}])(?:bitte[nt]?|please|kindly|veuillez|merci de|s['’]il vous pla[iî]t|por favor|per favore|per cortesia|vi prego|alstublieft|a\.u\.b|graag|gelieve|proszę|prosím|snälla|venligst|rückruf|call ?back|urgent|dringend|asap|يرجى|نرجو|الرجاء|رجاء)(?=[^\p{L}]|$)|ください|下さい|(?<!よろしく|宜しく)お願い(?:します|いたします|致します)|(?<![申邀])[请請]|麻[烦煩]|주세요/iu;

const obligationWord =
  /(?:^|[^\p{L}])(?:il faut|moet(?:en)?|muss|müssen|must|spätestens|uiterlijk|necesit\p{L}*|precis[ae]\p{L}*|deve(?:m|n|no)?|debe(?:n|mos)?)(?=[^\p{L}]|$)/iu;

const politeImperative = /(?:^|[.!:]\s+)(?:#\S+\s+)?\p{L}+n\s+sie\b/iu;

/** Whether text asks or tells the reader something: a question, a request or a duty. */
export const asksReader = (text: string) =>
  /[?？]/u.test(text) ||
  requestWord.test(text) ||
  obligationWord.test(text) ||
  politeImperative.test(text);

/** The writer speaks of themselves. */
export const firstPerson =
  /(?:^|[^\p{L}])(?:ich|mir|mich|mein(?:e[mnrs]?)?|i|me|my|je|j['’]|moi|ik|mij|mijn|yo|mi|mis|io|mio|mia|eu|meu|minha|ja|mnie|mój|moja|já|mně|můj|jag|jeg|mig)(?=[^\p{L}]|$)/iu;

const titleConnector =
  /^(?:&|\+|und|and|of|for|für|de|du|des|la|le|et|y|e|the|in|im|am|an|zur|zum|der|die|das|van|von)$/iu;

const separatorI = /(?<=\p{Lu}[\p{L}.)-]*\*{0,3}\s+)I(?=\s+\*{0,3}\p{Lu})/gu;

/**
 * Text with a capital "I" between capitalised words read as the separator it is in a tagline
 * such as "Moderation I Coaching I Mediation", not as a pronoun. That holds only when every
 * other word is capitalised or a connector: a typed sentence has lowercase verbs.
 */
export const withoutSeparatorI = (text: string) => {
  if (!text.includes(" I ")) {
    return text;
  }

  const words = text.match(/[\p{L}&+]+/gu) ?? [];

  const tagline = words.every(
    (word) => /^\p{Lu}/u.test(word) || titleConnector.test(word)
  );

  return tagline ? text.replaceAll(separatorI, "|") : text;
};

const titleListLength = 100;
const titleListWords = 4;
const degree = /^(?:\p{L}{1,5}\.)(?:-?\p{L}{1,5}\.)+$/u;

/**
 * A row that lists degrees and titles between commas, as "M.Sc., Klima- und
 * Nachhaltigkeitsmanagerin (IHK), Dipl.-Ing." does: every part is short and capitalised, and a
 * final dot closes an abbreviation such as "Dipl.-Ing.", not a sentence.
 */
export const isTitleList = (text: string) => {
  const plain = text.replaceAll(/[*_]/gu, "").trim();

  if (plain.length > titleListLength || /[?？!:：;]/u.test(plain)) {
    return false;
  }

  const parts = plain.split(/\s*,\s*/u).filter(Boolean);
  const words = plain.split(/\s+/u);
  const last = words.at(-1) ?? "";

  return (
    parts.length >= 2 &&
    (!last.endsWith(".") || degree.test(last)) &&
    parts.every((part) => part.split(/\s+/u).length <= titleListWords) &&
    words.every(
      (word) =>
        /^[\p{Lu}(]/u.test(word) || titleConnector.test(word.replace(/,$/u, ""))
    )
  );
};

/** The writer speaks of themselves; a tagline's "I" separator does not count. */
export const speaksFirstPerson = (text: string) =>
  firstPerson.test(text) && firstPerson.test(withoutSeparatorI(text));

const writerNotified =
  /(?<!\p{L})(?:(?:geben|sagen) sie (?:mir|uns)(?: bitte)?(?: (?:kurz|umgehend|sofort))? bescheid|(?:benachrichtigen|informieren|kontaktieren) sie (?:mich|uns)|teilen sie (?:mir|uns)(?: dies| das)? mit|(?:notify|inform|tell|contact) me|let me know|prévenez-moi|avisez-moi)(?!\p{L})/giu;

/**
 * Text without the clause by which a one-person office's disclaimer asks to be told of a
 * misdirected mail, as "geben Sie mir bitte kurz Bescheid" or "notify me" does. The writer
 * names themselves there only as the one to tell.
 */
export const withoutWriterNotice = (text: string) =>
  text.replaceAll(writerNotified, " ");

const belowWord =
  /(?<!\p{L})(?:unten|darunter|untenstehend\p{L}*|nachfolgend\p{L}*|folgend\p{L}*|below|following|underneath|ci-dessous|suivant\p{L}*|hieronder|onderstaand\p{L}*|abajo|siguiente\p{L}*|sotto|seguent\p{L}*)(?!\p{L})/iu;

/** A question or request about the rows below it, as "Kannst du die Zeilen unten prüfen?" is. */
export const asksAboutBelow = (text: string) =>
  belowWord.test(text) && (/[?？]/u.test(text) || requestWord.test(text));

const hereWord =
  /(?<!\p{L})(?:here|hier|hierhin|hierher|anbei|ici|aquí|qui)[.!]?$/iu;

/**
 * A lead-in that hands over what follows it, as "Send it here.", "Bitte hierhin" or "My
 * address:" does: it ends with a colon or with a word for here or attached.
 */
export const announcesBelow = (text: string) => {
  const row = text.trim();

  return /[:：]$/u.test(row) || hereWord.test(row);
};

/** A postscript, as "P.S.", "PS:" or "PS " starts one. */
export const postscript = /^p\.?\s?s\.?(?:\s*[:：]|\s|$)/iu;

const dialWord =
  /^(?:tel|tele|telef|telefon|telefono|tel[eé]fono|telephone|t[eé]l[eé]phone|t[eé]l|telefonnummer|rufnummer|ruf|fon|phone|ph|call|mob|mobil|mobile|mobiel|mobilnummer|mobiltelefon|handy|handynummer|cell|cellphone|cellulare|fax|faxnummer|telefax|direct|direkt|durchwahl|zentrale|switchboard|hotline|b[üu]ro|office|whatsapp|gsm|portable|m[óo]vil|sms|signal|[tfmpdoe]|هاتف|الهاتف|الجوال|تلفن|電話(?:番号)?|携帯(?:電話)?|电话|手机|移动电话)$/iu;

/**
 * Whether a word labels a phone number, such as "Tel.", "Mobile" or "T". Digits under any
 * other word, such as "Customer no. 4711 2233", are a reference the author typed.
 */
export const isDialWord = (word: string) =>
  dialWord.test(word.replace(/[.:：]+$/u, ""));

const mailWord =
  /^(?:e[ -]?mail(?: address)?|mail|work email|courriel|adresse (?:mail|électronique)|البريد(?: الإلكتروني)?|إيميل|ایمیل|البريد الالكتروني|ईमेल|संपर्क|メール(?:アドレス)?|電郵|邮箱|郵箱|e)$/iu;

const webWord =
  /^(?:website|site(?: web)?|web(?:site)?|webseite|homepage|internet|url|www|w|bluesky|facebook|github|instagram|linkedin|mastodon|threads|tiktok|twitter|xing|youtube|الموقع(?: الإلكتروني)?|ウェブサイト|ホームページ|公式サイト)$/iu;

const labelEnd = /\s*[:：.]?$/u;

/** A label for a mailbox, as "E-Mail:" or "E" is. */
export const isMailLabel = (label: string) =>
  mailWord.test(label.trim().replace(labelEnd, ""));

/** A label for a website or a profile, as "Web:" or "Internet" is. */
export const isWebLabel = (label: string) =>
  webWord.test(label.trim().replace(labelEnd, ""));

const pageWord =
  /^(?:kontaktformular|contact form|formulaire de contact|datenschutz(?:erklärung|hinweise?|informationen?)?|(?:informationen|hinweise) zum datenschutz|information (?:on|about) (?:data protection|privacy)|privacy(?: policy| notice| information)?|impressum|imprint|legal notice|mentions légales|agb|terms(?: (?:and|&) conditions| of (?:use|service))?|newsletter|karriere|careers?|jobs|online-?shop)$/iu;

/** A label of a page that a footer links to, as "Datenschutzerklärung:" or "Imprint" is. */
export const isPageLabel = (label: string) =>
  pageWord.test(label.trim().replace(labelEnd, ""));

const officerTitles =
  "(?:vertretungsberechtigte?r? )?geschäftsführ(?:er|erin|erinnen|ung)|geschäftsführende?r? gesellschafter(?:in)?|managing directors?|directors?|ceo|vorstand|inhaber(?:in)?|prokurist(?:in)?|persönlich haftende gesellschafter(?:in)?|personally liable partner|vertreten durch|represented by";

const officerWord = new RegExp(`^(?:${officerTitles})$`, "iu");

/** A row that opens with an officer heading, as "Geschäftsführer:" or "persönlich haftende Gesellschafterin" does. */
export const opensWithOfficer = new RegExp(
  `^(?:${officerTitles})(?:\\s*[:：]|\\s|$)`,
  "iu"
);

/** A heading of the company's officers, as "Geschäftsführer:" above a list of names is. */
export const isOfficerLabel = (label: string) =>
  officerWord.test(label.replaceAll(/[*_]/gu, "").trim().replace(labelEnd, ""));

const officerNames =
  /^(?:\p{Lu}[\p{L}\p{M}.'’-]*|und|and|&|von|van|de|der|zu)(?:,?\s+(?:\p{Lu}[\p{L}\p{M}.'’-]*|und|and|&|von|van|de|der|zu))*$/u;

/**
 * Where the names after an officer heading start, as after "Geschäftsführer:" in
 * "Geschäftsführer: Dr. Mira Beispiel", or -1 when the row opens with no such heading.
 */
export const officerNamesStart = (text: string) => {
  const colon = text.search(/[:：]/u);

  return colon > 0 && isOfficerLabel(text.slice(0, colon)) ? colon + 1 : -1;
};

/** A row that names the company's officers, as "CEO: Jens Ahlers" does. */
export const isOfficerRow = (text: string) => {
  const start = officerNamesStart(text);

  return start !== -1 && officerNames.test(text.slice(start).trim());
};

const socialWords =
  /(?:^|\s)(?:follow us|social media|social networks|find us(?: on)?|soziale[nr]? (?:medien|netzwerke[nr]?)|folgen sie uns|besuchen sie uns(?: auch auf| auf)?|suivez-nous|réseaux sociaux|síguenos|redes sociales|seguici)(?=[\s:：]|$)/iu;

const headingWords = 8;

/** A heading of the sender's social profiles, as "Follow us:" or "Die Firma in den sozialen Medien:" is. */
export const isSocialHeading = (line: string) => {
  const text = line.replaceAll(/[*_]/gu, "").trim();

  return (
    /[:：]$/u.test(text) &&
    text.split(/\s+/u).length <= headingWords &&
    socialWords.test(text)
  );
};

/** Text that speaks of processing personal data, as "wir verarbeiten personenbezogene Daten" does. */
export const processesPersonalData =
  /(?:verarbeit\p{L}* .{0,80}personenbezogen|personenbezogen.{0,80}verarbeit|process(?:ing)? .{0,80}personal data)/iu;

const dataStatute = /\b(?:gdpr|dsgvo)\b/iu;
const statuteArticle = /\bart(?:icle|ikel)?\.?\s*\d/iu;

/**
 * A notice how the company processes personal data, citing the articles of the GDPR, as
 * "Wie wir Ihre personenbezogenen Daten verarbeiten, lesen Sie … nach Art. 13 DSGVO" is.
 */
export const isPrivacyNotice = (text: string) =>
  processesPersonalData.test(text) &&
  dataStatute.test(text) &&
  statuteArticle.test(text);

const confidentialStems =
  "confiden(?:ti|ci|zi)|privileged|vertraulich|vertrouwelijk|riservat";

const addresseeStems =
  "recipient|addressee|adressat|empfänger|destinat|geadresseerde|ontvanger";

const unauthorisedStems =
  "unauthori[sz]ed|unbefugt|unberechtigt|non autoris|no autorizad|non autorizzat";

const prohibitionStems =
  "unzulässig|unerlaubt|untersagt|prohibited|forbidden|nicht (?:erlaubt|gestattet|zulässig)|not (?:permitted|allowed)";

/**
 * A word by which a sentence of a confidentiality notice speaks of confidentiality, the addressee
 * or what is forbidden, as "Adressat", "unberechtigt" or "prohibited" do.
 */
export const disclaimerTerm = new RegExp(
  `${confidentialStems}|${addresseeStems}|${unauthorisedStems}|${prohibitionStems}|opinions or advice`,
  "iu"
);

/** A word that calls a text confidential or privileged, as "vertraulichen" or "Confidentiality" does. */
export const confidentialityWord = new RegExp(
  `(?<!\\p{L})(?:${confidentialStems})`,
  "iu"
);

/**
 * A word for the one a mail is meant for, as "Empfänger", "addressee" or "intended" does, or
 * "nur für" before that one.
 */
export const addresseeWord = new RegExp(
  `(?<!\\p{L})(?:${addresseeStems}|intended|nur für)`,
  "iu"
);

/** A word of a confidentiality notice for what the reader must do or must not do with a mail. */
export const disclaimerAction = new RegExp(
  `(?<!\\p{L})(?:delete|destroy|notify|disclos\\p{L}*|distribut\\p{L}*|löschen|vernichten|benachrichtigen|weitergabe|verbreitung|views|opinions?|ansichten|meinung\\p{L}*|privileged|${prohibitionStems})(?!\\p{L})`,
  "iu"
);

/** A noun for a mail or a part of it, as "Nachricht", "attachments", "Absender" or "copies" is. */
export const mailNoun =
  /(?<!\p{L})(?:e-?mail|mail|message|nachricht|attachments|anhänge|sender|absender|copies|kopien)(?!\p{L})/iu;

/** A word that calls a mail automated or generated by a system, as "automatisch" does. */
export const automationWord =
  /(?<!\p{L})(?:automat\p{L}*|(?:system|machine|auto)[ -]generated|maschinell|systemseitig)(?!\p{L})/iu;

/** A request not to reply, as "Bitte nicht direkt antworten" or "Do not reply" is. */
export const noReplyRequest =
  /(?<!\p{L})(?:(?:do not|don['’]t|not to) (?:directly )?(?:reply|respond)|(?:nicht|keine) (?:direkt )?antwort\p{L}*|antworten sie nicht|ne pas répondre|no (?:responda|conteste)|non rispondere|niet (?:op deze \p{L}+ )?(?:beantwoorden|antwoorden))(?!\p{L})/iu;

/** A word that calls a text an example or a draft, as "Beispieltext" or "template" does. */
export const exampleWord =
  /(?<!\p{L})(?:example (?:text|footer|notice)|sample|template|vorlage|beispieltext|entwurf|mustertext)(?!\p{L})/iu;

/** A request to change, confirm or answer something, as "please confirm" or "bitte ändern" is. */
export const changeRequest =
  /(?<!\p{L})(?:please|bitte) (?:change|confirm|correct|reply|ändern|bestätigen|korrigieren)(?!\p{L})/iu;

/**
 * A word by which a row asks for a correction or a check, as "korrigieren", "stimmt nicht" or
 * "update" does.
 */
export const correctionWord =
  /(?:^|[^\p{L}])(?:korrigier|änder|berichtig|aktualisier|prüfen|bestätigen|falsch|fehlerhaft|stimmt nicht|nicht korrekt|incorrect|wrong|correct|change|update|confirm|check)\p{L}*/iu;

/**
 * How a sentence of a confidentiality notice starts, as "Der Inhalt dieser E-Mail",
 * "Jede Form", "Wir bitten Sie" or "If you" do.
 */
export const disclaimerStart =
  /^(?:(?:this|the (?:information|contents?)(?: \p{L}+){0,3}) |(?:it|access|any|if you|unauthori[sz]ed) |confidential|(?:diese[rs]?|der inhalt(?: dieser)?|die informationen?(?: in dieser)?) (?:e-?mail|mail|nachricht|ist|sind)|die informationen? |(?:sie ist|jeglicher|jede|wenn sie|falls sie|sollten sie|wir bitten sie,?|das unerlaubte|die unbefugte|unbefugte|die (?:weitergabe|veröffentlichung|vervielfältigung|verbreitung)) |(?:ce|cet|cette|les informations|si vous|toute) |(?:este|esta|la información|si (?:usted|no)|cualquier) |(?:questo|questa|le informazioni|se (?:non|avete)|qualsiasi) |(?:dit|deze|de informatie|indien|als u) |(?:a informação|se você|qualquer) |(?:das )?(?:kopieren|weitergeben|weiterleiten|vervielfältigen|verbreiten) |(?:copying|forwarding|distributing|disclosing|passing) )/iu;

/**
 * Words by which a notice forbids anybody but its addressee to read or pass on a mail, as
 * "durch unberechtigte Dritte" or "by unauthorised third parties" do. Such a notice need not
 * say "vertraulich" or "confidential".
 */
export const unauthorisedThirdParty =
  /(?<!\p{L})(?:(?:unberechtigte|unbefugte|nicht berechtigte|nicht autorisierte)n? dritten?|unauthori[sz]ed (?:third[ -]part(?:y|ies)|persons?))(?!\p{L})/iu;

const logoWord =
  /(?:^|[^\p{L}])(?:logo|logotipo|logotyp|logotype|firmenlogo|signet|ロゴ|标志|標誌|徽标|شعار)(?=[^\p{L}]|$)/iu;

const fileName = /\.[a-z]{3,4}$/iu;

/**
 * The alternative text of an image that calls it a logo, as "Logo" or "Firmenlogo Example" does.
 * A file name such as "logo.png" says nothing: clients fill it in for any image.
 */
export const isLogoText = (alt: string) =>
  alt.length <= closingLength &&
  !fileName.test(alt.trim()) &&
  logoWord.test(alt);

const cardAddressWord =
  /^(?:地址|住所|所在地|公司地址|通讯地址|通訊地址|주소|العنوان|عنوان|כתובת|địa chỉ|ที่อยู่)$/iu;

/**
 * The label of the address row in cards of scripts without a separate postal form, as "地址" or
 * "العنوان" is. A Latin "Address:" stays a field the author may have typed.
 */
export const isCardAddressLabel = (label: string) =>
  cardAddressWord.test(label.trim().replace(labelEnd, ""));

const roleWord =
  /^(?:abteilung|bereich|funktion|position|rolle|titel|department|dept|division|function|role|title|job title|fonction|poste|función|cargo|departamento|funzione|ruolo|reparto|functie|afdeling)$/iu;

/** A label of the sender's role in a card, as "Abteilung:" or "Position:" is. */
export const isRoleLabel = (label: string) =>
  roleWord.test(label.trim().replace(labelEnd, "").replace(/\.$/u, ""));

/** Any label of a contact channel. */
export const isContactLabel = (label: string) =>
  isMailLabel(label) || isWebLabel(label) || isDialWord(label.trim());

const ruleMarks =
  /^(?:(?:\\?[-_=*~+#─━═—–·•✦✧◆◇]\s*){3,}|(?:\\?[.:|]\s*){5,})$/u;

/** A row of marks without a word, as a rule "-----", "\\_\\_\\_", "+++++" or "• • •" is. */
export const isRuleRow = (text: string) => ruleMarks.test(text.trim());

/** An academic or courtesy title, an abbreviated name part or initials, as "Dr." is. */
export const nameTitle =
  /^(?:(?:Dr|Prof|Dipl|Ing|Herr|Frau|Mr|Mrs|Ms|MBA|LL\.M)\.?|(?:\p{L}{1,5}\.)+(?:-\p{L}{1,12}\.?)?)$/iu;

const sentFrom =
  /^(?:sent (?:from|with|via|using)|gesendet (?:von|mit|über)|von|envoy[ée]e? (?:de|depuis|avec|à partir de)|(?:verzonden|verstuurd) (?:vanaf|vanuit|met|via)|enviad[oa] (?:desde|con|do|da|de|a partir do)|inviat[oa] (?:da|dal|dalla|con|tramite)|wysłan[eao] (?:z|ze|przy użyciu)|wysłano (?:z|ze)|skickat (?:från|med)|sendt (?:fra|med)|odesláno (?:z|ze)|отправлено (?:с|из))(?=\s)/iu;

const ownerWord =
  /^(?:my|meinem|meiner|meinen|mon|ma|mijn|mi|il|mio|o|meu|minha|mojego|mojej|min|mitt|mého|mé|моего|моей)$/iu;

const clientBrand =
  /^(?:i\p{Lu}\p{L}*|outlook|android|samsung|galaxy|blackberry|huawei|xiaomi|pixel|nokia|motorola|oneplus|sony|xperia|lg|oppo|realme|lenovo|htc|asus|zte|surface|mac|macbook|gmail|yahoo|proton|spark|aol|gmx|web\.de|t-online|thunderbird|windows|airmail|bluemail|edison|superhuman|hey|tuta|tutanota|zoho)$/iu;

const deviceNoun =
  /^(?:phone|smartphone|mobile|device|tablet|handy|mobilgerät|mobiltelefon|téléphone|portable|mobiel|telefoon|apparaat|móvil|teléfono|dispositivo|cellulare|telefono|telemóvel|celular|telefon|telefonu|urządzenia|komórki|mobil|telefonen|enhed|mobilní|zařízení|телефона|устройства)$/u;

const channelNoun = /^(?:app|apps|mail|e-mail|email|posta|courriel|почты)$/u;

const deviceLink =
  /^(?:for|für|pour|voor|para|per|dla|för|til|pro|для|on|auf|sur|op|de|di|del)$/u;

const deviceWord = (word: string) =>
  /^(?:\p{Lu}|i\p{Lu}|e\p{Lu}|\p{N})/u.test(word) ||
  deviceNoun.test(word.toLowerCase()) ||
  channelNoun.test(word.toLowerCase()) ||
  deviceLink.test(word.toLowerCase());

const deviceWords = 5;

const deviceWordsOf = (phrase: string) =>
  phrase
    .replaceAll(/['’](?:a|u|e|s|y)\b/gu, "")
    .split(/[\s-]+/u)
    .filter(Boolean);

const isDevice = (phrase: string) => {
  const words = deviceWordsOf(phrase);

  return (
    words.length > 0 &&
    words.length <= deviceWords &&
    words.every(deviceWord) &&
    words.some((word) => !deviceLink.test(word.toLowerCase()))
  );
};

const apology =
  /^(?:(?:please |pls |kindly )?(?:excuse|forgive|pardon) (?:any |my |the )?(?:typos?|brevity|spelling(?: mistakes| errors)?|typing errors|errors|mistakes|autocorrect(?: errors)?)|sorry for (?:any |the )?(?:typos|brevity|spelling mistakes)|(?:bitte )?(?:entschuldigen sie|entschuldige|verzeihen sie|verzeih)(?: bitte)? (?:eventuelle |etwaige |mögliche |die )?(?:tippfehler|kürze|rechtschreibfehler)|(?:bitte )?(?:eventuelle |etwaige )?(?:tippfehler|kürze) (?:bitte )?(?:entschuldigen|verzeihen)|(?:veuillez |merci d['’])?excuse[rz]? (?:les |mes )?(?:fautes(?: de frappe)?|la brièveté)|(?:disculpa|disculpe|perdona|perdone) (?:los |mis |la )?(?:errores|brevedad)|(?:scusa|scusate|scusi) (?:gli |eventuali |la )?(?:errori|refusi|brevità)|excuseer (?:de |eventuele )?(?:typefouten|tikfouten|beknoptheid))$/iu;

const clientApp =
  /^(?:Get|Download|Obtenir|Obtener|Scarica|Obter(?: o)?|Pobierz(?: aplikację)?|Hämta|Hent|Stáhnout|Скачайте|Holen Sie sich|Téléchargez) (?:\p{Lu}[\p{L}.]*(?: \p{Lu}[\p{L}.]*){0,2}) (?:for|für|pour|voor|para|per|dla(?: systemu)?|för|til|pro|для) (?:iOS|Android|Windows(?: \d+)?|Mac|macOS|iPhone|iPad)$/u;

const clientAppAfter =
  /^\p{Lu}[\p{L}.]*(?: \p{Lu}[\p{L}.]*){0,2} (?:für|voor) (?:iOS|Android|Windows|Mac) (?:beziehen|herunterladen|downloaden)$/u;

const verbLast =
  /^(?:von (?:meinem|meiner|unterwegs)|vanaf mijn) (?<device>.+?) (?:gesendet|verzonden|verstuurd)$/iu;

const turkishSent = /^(?<device>.+?)['’]\p{Ll}*dan gönderildi$/u;

const mobileLength = 120;

const clientText = (line: string) =>
  line
    .replaceAll(/!?\[(?<label>[^\][\n]*)\]\([^()\s]*\)/gu, "$<label>")
    .replaceAll(/<(?:https?:\/\/|mailto:)[^<>\s]*>/giu, " ")
    .replaceAll(/[*_]/gu, "")
    .replaceAll(/\s+/gu, " ")
    .trim()
    .replace(/[.!]$/u, "");

const namesDevice = (device: string) =>
  deviceWordsOf(device).some(
    (word) =>
      clientBrand.test(word) ||
      deviceNoun.test(word.toLowerCase()) ||
      /\p{L}(?:phone|fon)$/iu.test(word)
  );

const sentFromDevice = (text: string) => {
  const later = verbLast.exec(text) ?? turkishSent.exec(text);

  if (later?.groups) {
    return isDevice(later.groups.device) && namesDevice(later.groups.device);
  }

  const lead = sentFrom.exec(text);

  if (!lead || /^von$/iu.test(lead[0])) {
    return false;
  }

  const words = text.slice(lead[0].length).trim().split(" ");
  let owner = 0;

  while (owner < 2 && ownerWord.test(words[owner] ?? "")) {
    owner += 1;
  }

  const device = words.slice(owner).join(" ");

  return isDevice(device) && namesDevice(device);
};

const sentMessage =
  /^(?:diese (?:nachricht|e-?mail|mail) wurde|this (?:message|e-?mail|mail) was|ce (?:message|courriel|mail) a été|dit bericht is) /iu;

const mobileClientLine = perRow((line: string) => {
  const text = clientText(line.normalize("NFC")).replace(sentMessage, "");

  if (!text || text.length > mobileLength) {
    return false;
  }

  const [lead, ...rest] = text.split(/\s*(?:[,;.!]|\s[–—-])\s+/u);
  const tail = rest.join(" ").replace(/[.!]$/u, "");
  const head = `${lead.charAt(0).toUpperCase()}${lead.slice(1)}`;

  if (tail && !apology.test(tail)) {
    return false;
  }

  return (
    clientApp.test(head) || clientAppAfter.test(head) || sentFromDevice(head)
  );
});

const clientWord =
  /get|download|obten|obter|scarica|pobierz|mta|hent|hnout|скача|holen|chargez|beziehen|herunterladen|gesendet|verzonden|verstuurd|nderildi|sent|envoy|enviad|inviat|wys|skickat|sendt|odesl|отправлено/iu;

/**
 * A line a mail client adds below a mail written on the go, as "Sent from my iPhone",
 * "Verzonden vanaf mijn iPhone" or "Get Outlook for iOS" is, with an optional apology such as
 * ", please excuse typos". A device has to follow the client's words: "Sent from my iPhone while
 * travelling" is a sentence the author typed.
 */
export const isMobileClientLine = (line: string) =>
  line.length <= mobileLength * 4 &&
  (/[*_]|\]\(/u.test(line) || clientWord.test(line)) &&
  mobileClientLine(line);

const quotedSaying = /^["“„«»‚‘'].{8,}["”“»«‘’'][.!]?$/u;

/**
 * A saying in quotation marks, as a motto in a signature is, such as `"Du kriegst nicht, was du
 * verdienst, sondern was du verhandelst!"` above the name of its author.
 */
export const isMotto = (line: string) =>
  quotedSaying.test(line.replaceAll(/[*_\\]/gu, "").trim());

const registeredWord =
  /(?:^|[^\p{L}])(?:registered|incorporated|eingetragen|immatricul\p{L}*|enregistr\p{L}*|inscrit\p{L}*|iscritt\p{L}*|registrat[ao]|registrad[ao]|ingeschreven|zarejestrowan\p{L}*)(?!\p{L})/iu;

const registerWord =
  /(?:^|[^\p{L}])(?:company (?:number|no|reg)|registration|register(?:ed office|s|gericht|nummer|number|court)?|registre|registro|rejestr\p{L}*|rcs|kvk|kamer van koophandel|handelsregister|companies house|amtsgericht|mercantil|imprese|krs|hr[ab]|england|wales|scotland|ireland)(?!\p{L})/iu;

const registerNumber =
  /(?<![\p{L}\d])(?:\p{Lu}{1,3}[ -]?)?\d(?:[ ./-]?\d){4,}(?!\d)/u;

const registrationLength = 400;

const changeWord =
  /(?<!\p{L})(?:no longer|not valid|invalid|outdated|changed|updated|corrected|instead|nicht mehr|ungültig|veraltet|geändert|korrigiert|stattdessen|plus valable|niet meer)(?!\p{L})/iu;

const changedNumber =
  /(?<!\p{L})(?:new|old|former|neue[nmrs]?|alte[nmrs]?|bisherige[nmrs]?|ancien(?:ne)?|nouve(?:au|lle)|nieuwe?|oude?)(?!\p{L})/u;

const leadInLabel = (text: string) => {
  const colon = text.search(/[:：]/u);
  const registered = text.search(registeredWord);

  return colon !== -1 && (registered === -1 || colon < registered);
};

const registrationNotice = perRow((line: string) => {
  const text = line.replaceAll(/[*_]/gu, "").replaceAll(/\s+/gu, " ").trim();

  return (
    text.length <= registrationLength &&
    registeredWord.test(text) &&
    registerWord.test(text) &&
    registerNumber.test(text) &&
    !asksReader(text) &&
    !firstPerson.test(text) &&
    !changeWord.test(text) &&
    !changedNumber.test(text) &&
    !leadInLabel(text)
  );
});

const fiveDigits = /\d(?:\D*\d){4}/u;

/**
 * A legal sentence that says where the company is registered and under which number, as
 * "Example Ltd is registered in England and Wales, company number 09876543." or "Société
 * immatriculée au RCS de Lyon sous le numéro 812 345 678" is. Only the standing form counts: a
 * sentence that asks the reader something, speaks of the writer, tells of a changed or old
 * number or follows a typed label, as "For your vendor form: …" does, is typed.
 */
export const isRegistrationNotice = (line: string) =>
  fiveDigits.test(line) && registrationNotice(line);

const companyHeading =
  /^(?:angaben zum unternehmen|unternehmensangaben|unternehmens-?information(?:en)?|firmeninformation(?:en)?|pflichtangaben|firmenangaben|company information|company details|legal information|informations légales|mentions obligatoires|bedrijfsgegevens)$/iu;

const privacyHeading =
  /^(?:(?:nutzung|verarbeitung) (?:ihrer|von|personenbezogener) (?:personenbezogenen )?daten|datenschutz(?:hinweise?|information(?:en)?)?|hinweise zum datenschutz|(?:use|processing) of (?:your )?personal data|privacy(?: notice| information)?|data protection(?: notice| information)?|protection des données(?: personnelles)?)$/iu;

/** A heading of the company's legal details, as "Angaben zum Unternehmen" is. */
export const isCompanyHeading = (line: string) =>
  companyHeading.test(
    line.replaceAll(/[*_]/gu, "").trim().replace(labelEnd, "").trim()
  );

/** A heading of how the company uses personal data, as "Datenschutzhinweise" is. */
export const isPrivacyHeading = (line: string) =>
  privacyHeading.test(
    line.replaceAll(/[*_]/gu, "").trim().replace(labelEnd, "").trim()
  );

/**
 * A heading of a legal section below a card: the company's details or how it uses personal
 * data, as "Unternehmens-Information" or "Nutzung Ihrer personenbezogenen Daten" is.
 */
export const isLegalHeading = (line: string) =>
  isCompanyHeading(line) || isPrivacyHeading(line);

const registerTerm =
  /(?:^|[^\p{L}])(?:amtsgericht|registergericht|handelsregister|firmenbuch|sitz|registered (?:in|office|at|under)|company (?:number|no)|registre du commerce|siège social|kamer van koophandel|registro (?:delle imprese|mercantil)|hr[ab] ?\d)(?![\p{L}])/iu;

/** Text that names a register, a court of registration or a registered seat. */
export const namesRegister = (text: string) => registerTerm.test(text);

const noticeOpeners = [
  /^(?:you(?:'re|’re| are)? (?:receiv(?:e|ed|ing)|get(?:ting)?) (?:this|these)\b|(?:this|the) (?:e-?mail|email|mail|message|notification|alert|report|newsletter) (?:was|has been|is|is being|were) (?:\p{L}+ )?(?:sent|generated|created|delivered|automatically)\b|this is an? (?:automated|automatic|auto-generated|system[- ]generated|transactional|service|system|no-?reply) (?:e-?mail|email|mail|message|notification)\b|this (?:transactional|service|system|automated|automatic|auto-generated|system[- ]generated) (?:e-?mail|email|mail|message|notification)\b|(?:please )?do not reply\b)/iu,
  /^(?:(?:sie|du) erh(?:alten|ältst) diese\b|diese (?:e-?mail|nachricht|mail|benachrichtigung) (?:wurde|wird|ist) (?:\p{L}+ ){0,2}(?:automatisch|maschinell|systemseitig)\b|(?:diese|dies ist eine?) (?:transaktions|service|system|status)(?:nachricht|-?e-?mail|mail|benachrichtigung)\b|dies ist eine? (?:automatisch(?:e[rn]?| (?:erstellte|generierte|versendete))|automatisierte|maschinell (?:erstellte|generierte)) (?:e-?mail|nachricht|mail|benachrichtigung)\b|(?:bitte )?antworten sie nicht\b)/iu,
  /^(?:vous recevez (?:ce|cet)\b|ce (?:message|courriel|e-?mail) (?:a été|est) (?:envoyé|généré)|(?:usted )?recibe(?:s)? este\b|este (?:mensaje|correo) (?:fue|ha sido|es) (?:enviado|generado)|ricev(?:i|e) questa\b|questo messaggio (?:è stato|è) (?:inviato|generato)|(?:u|je) ontvangt deze\b|deze (?:e-?mail|mail|bericht) (?:is|werd) (?:automatisch|verzonden|gegenereerd))/iu,
];

/**
 * A sentence that opens a notice why or how a mail was sent, as "You receive this email because
 * …", "This message was generated by …" or "Diese Nachricht wurde automatisch erstellt." do. It
 * has to start the sentence: a typed sentence that only mentions such a mail, as "Ab Januar wird
 * diese E-Mail automatisch generiert" does, is not one.
 */
export const opensNotice = (sentence: string) =>
  noticeOpeners.some((pattern) => pattern.test(sentence));

const errorWord =
  /(?<!\p{L})(?:by (?:mistake|error)|in error|(?:in case|because) of (?:an )?error|due to an? (?:error|mistake)|by accident|accidentally|mistakenly|erroneously|wrong(?:ly)?|versehentlich|irrtümlich|fälschlich(?:erweise)?|aus versehen|unbeabsichtigt|falsche[nmrs]?|par erreur|par accident|por error|por equivocación|per errore|per sbaglio|per vergissing|abusivement)(?!\p{L})/iu;

/** Text that tells of a mistake, as "This email was sent to the wrong recipient by mistake." does. */
export const tellsOfError = (text: string) => errorWord.test(text);

const absenceWord =
  /(?:urlaub|ferien|pause|betriebsruhe|geschlossen|abwesen\p{L}*|elternzeit|out of (?:the )?office|on leave|annual leave|vacation|holidays?|closed|absent|congé|fermé|fermeture|vacances|vakantie|gesloten|afwezig|vacaciones|cerrado|ferie|chiuso)(?!\p{L})/iu;

const month =
  "(?:jan|feb|mär|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec|janv|févr|avr|juil|déc)\\p{L}*\\.?";

const dateWord = new RegExp(
  `\\d{1,2}\\s?[./]\\s?\\d{1,2}|\\d{1,2}\\.?\\s*${month}(?!\\p{L})|(?<!\\p{L})${month}\\s*\\d{1,2}(?!\\d)`,
  "iu"
);

const noticeLength = 200;

/**
 * A row that tells when the writer or the office is away, as "Urlaub vom 2. bis 9. August",
 * "Out of office 3–7 March" or "Weihnachtspause von 17.12. bis 13.1." does. It stays shown
 * when the card around it repeats: the reader needs it for this mail.
 */
export const isDatedAbsence = perRow(
  (row: string) =>
    row.length <= noticeLength &&
    /\d/u.test(row) &&
    absenceWord.test(row) &&
    dateWord.test(row)
);

const helpLead =
  /^(?:(?:any |got |have |still have )?questions|need (?:any )?help|(?:noch |haben sie |hast du )?fragen|brauchen sie hilfe|des questions|besoin d['’]aide|¿?preguntas|domande|vragen)\s*[?？]\s*/iu;

/** The question that opens a help row, as "Questions?" or "Fragen?" do. */
export const helpLeadOf = (text: string) => helpLead.exec(text)?.[0];

const helpPage =
  /^(?:(?:our|the|unser(?:em|en)?|notre|nuestro)\s+)?(?:help ?(?:center|centre|desk)|hilfe(?:-?(?:center|bereich|seiten?))?|support(?:-?(?:center|team|seite))?|kundenservice|customer (?:service|support)|faq|contact us|kontakt(?:formular)?|centre d['’]aide|centro (?:de )?ayuda)$/iu;

/** A link label that names a help or support page, as "help center" or "Support" does. */
export const isHelpLabel = (label: string) =>
  helpPage.test(label.replaceAll(/[*_]/gu, "").trim());

const deliveryWord =
  /(?:^|[\s/-])(?:liefer|versand|abhol|rechnungsadress|treffpunkt)|(?<!\p{L})(?:delivery|shipping|billing|pickup|pick-up|meeting|venue)(?!\p{L})/iu;

/**
 * A label that introduces a delivery, a billing address or a meeting place, as "Lieferadresse"
 * or "Meeting point" does: an address the author typed for this mail, not the sender's own.
 */
export const isDeliveryLabel = (label: string) => deliveryWord.test(label);

const messageWord = /(?:nachricht|message|e-?mail|mail)/iu;

/** Text that speaks of a message or mail, as "Referenz zu dieser Nachricht" does. */
export const namesMessage = (text: string) => messageWord.test(text);

const referenceLabel =
  /^(?=.{3,60}$)(?=.*(?:nachricht|message|e-?mail|mail))(?=.*(?:referenz|reference|kennung|nummer|number|(?<!\p{L})(?:ref|id)(?!\p{L})))[\p{L}\s.-]+$/iu;

/**
 * A label of the reference a sender gives to its message, as "Message ID" or "Referenz für
 * Rückfragen zu dieser Nachricht" is. A customer or order number is typed, not such a label.
 */
export const isMessageReferenceLabel = (label: string) =>
  referenceLabel.test(label.trim());

/** A register number with its register, as "HRB 1234" or "Company number: 7842" is. */
export const registerNumberRow =
  /(?<!\p{L})(?:HR\s*[AB]|VR|PR|GnR|company (?:number|no\.?))\s*[:#]?\s*\d+/iu;

const seatWords =
  "sitz|registered office|siège social|domicilio social|siedziba";

/** A row that opens with the company's registered seat, as "Sitz Teststadt" does. */
export const opensWithSeat = new RegExp(`^(?:${seatWords})(?!\\p{L})`, "iu");

const seatPlace = /^[: ]+\p{Lu}[\p{L} .'-]*$/u;

/** The seat and a place, as "Sitz: Teststadt" or "Registered office Northport" is. */
export const isSeatRow = (text: string) => {
  const seat = opensWithSeat.exec(text);

  return seat !== null && seatPlace.test(text.slice(seat[0].length));
};

const courtWords =
  "amtsgericht|registergericht|handelsregister|company number|kommanditgesellschaft";

/** A row that opens with a register, its court or a spelled-out company form. */
export const opensWithRegister = new RegExp(
  `^(?:${courtWords}|${seatWords}|hr\\s*[ab])(?!\\p{L})`,
  "iu"
);

const legalForms =
  "gmbh|mbh|ag|kg|ohg|ug|gbr|se|ltd|limited|llc|llp|inc|plc|corp|bv|nv|sarl|sas|sa|spa|srl";

/** A company name that ends in its legal form, as "Beispiel Systeme GmbH" does. */
export const endsWithLegalForm = new RegExp(
  `(?<!\\p{L})(?:${legalForms})\\.?$`,
  "iu"
);

/** A label of an order or a case the author refers to, followed by its number, as "Order #4567" is. */
export const orderReference =
  /^(?:bestellung|auftrag|order|invoice|rechnung|ticket|case|vorgang|commande|pedido|ordine)\s+#?\d/iu;

const pageWords =
  "(?:geschäfts|nutzungs|liefer|einkaufs)?bedingungen|datenschutz\\p{L}*|impressum|agb|privacy polic(?:y|ies)|terms (?:and|&) conditions|terms of (?:use|service)|imprint|legal notice|mentions légales|politique de confidentialité|política de privacidad";

/** Text that names a page of terms, privacy or the imprint, as "Datenschutzerklärung" does. */
export const namesPolicyPage = new RegExp(`(?<!\\p{L})(?:${pageWords})`, "iu");

const referLead =
  "bitte beachten sie unsere|please refer to our|please (?:read|see) our";

/** A row that refers the reader to the company's terms or privacy policy. */
export const policyNotice = new RegExp(
  `^(?:${referLead})(?!\\p{L}).*(?:${pageWords})[.\\s]*$`,
  "iu"
);

/** A row that opens a link to the company's terms or policies, as "Bitte beachten" or "AGB" does. */
export const opensPolicyLink =
  /^(?:bitte beachten|please refer|datenschutz|privacy|terms|agb)(?!\p{L})/iu;

/** A word of a newsletter or its subscription, as "Newsletter" or "abonnieren" is. */
export const newsletterWord =
  /(?<!\p{L})(?:newsletter|mailing list|subscribe|abonnieren)(?!\p{L})/iu;

/** A word that points to a link, as "hier", "lesen" or "subscribe" does. */
export const linkPrompt =
  /(?<!\p{L})(?:hier|here|finden|find|lesen|read|subscribe)(?!\p{L})/iu;

/** A word that names an event, as "Kongress", "webinar" or "save the date" does. */
export const eventWord =
  /(?<!\p{L})(?:kongress|tagung|messe|webinar|konferenz|veranstaltung|findet|conference|event|save the date)(?!\p{L})/iu;

/** A word that negates, cancels or replaces something, as "entfällt", "postponed" or "stattdessen" does. */
export const cancelWord =
  /(?<!\p{L})(?:nicht|kein\p{L}*|entfällt|abgesagt|verschoben|stattdessen|not|cancel+ed|postponed|rescheduled|instead|no longer)(?!\p{L})/iu;

/** A word that opens a notice to the reader, as "Achtung" or "Important" does. */
export const opensAttention =
  /^(?:achtung|hinweis|wichtig|notice|important)(?!\p{L})/iu;

/** A word for an address, as "Anschrift" or "address" is. */
export const addressWord = /(?:anschrift|adresse|address)/iu;

/** A word that tells where or since when the sender is, as "Umzug", "seit" or "moved" does. */
export const relocationWord =
  /(?<!\p{L})(?:seit|ab|standort|umzug|erreichbar|ist|located|moved)(?!\p{L})/iu;
