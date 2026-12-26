import {
  anyOf,
  boundedOf,
  stemPattern,
  wordEnd,
  wordPattern,
  wordStart,
  partPattern,
  termsIn,
  termsOf,
} from "./lexicon/catalog.ts";
import type { Concept } from "./lexicon/catalog.ts";
import {
  appNoun,
  appPlatform,
  appPlatformPreposition,
  deviceBrand,
  deviceLinkWord,
  deviceNoun,
  devicePossessive,
  getAppInfinitive,
  getAppVerb,
  mobileApology,
  mobileClientStem,
  sentFromLead,
  sentFromOwnerLead,
  sentParticiple,
} from "./lexicon/clients.ts";
import {
  closing,
  closingAbbreviation,
  closingPlacePreposition,
  farewell as farewellWords,
  looseClosing,
  thanks,
} from "./lexicon/closings.ts";
import {
  companyHeading as companyHeadings,
  deliveryLabel,
  legalForm,
  legalFormName,
  messageNoun,
  messageReferenceLabel,
  officerLabel,
  typedReferenceLabel,
} from "./lexicon/company.ts";
import {
  academicTitle,
  addressLabel,
  addressWord as addressWords,
  contactMailLabel,
  contactPhoneLabel,
  contactWebLabel,
  courtesyTitle,
  legalNoticeHeading,
  logoWord as logoWords,
  pageLinkLabel,
  roleLabel,
  socialHeading,
  socialNetwork,
} from "./lexicon/contact.ts";
import {
  addressee,
  changeRequest as changeRequestTerms,
  companyPossessive,
  confidentiality,
  correctionWord as correctionTerms,
  dataProtectionLaw,
  disclaimerAction as disclaimerActionTerms,
  disclaimerHeading,
  disclaimerSentenceStart,
  exampleFraming,
  footerPageLabel,
  mailNoun as mailNounTerms,
  meantFor,
  mistake,
  obligationWord as obligationTerms,
  personalOpinion,
  policyLinkLead,
  policyPage,
  privacyHeading as privacyHeadingTerms,
  processingPersonalData,
  prohibition,
  requestWord as requestTerms,
  statuteArticle,
  unauthorised,
  unauthorisedThirdParty as thirdPartyTerms,
} from "./lexicon/legal.ts";
import {
  automatedNotice,
  linkPrompt as linkPromptTerms,
  machineGenerated,
  newsletter,
  noReplyRequest as noReplyTerms,
  salutation,
  sentMessageLead,
} from "./lexicon/notices.ts";
import {
  newOrOld,
  registerChange,
  registerCode,
  registerCourt,
  registeredOffice,
  registerJurisdiction,
  registerNumberLabel,
  registerTerm as registerTerms,
  registerWord as registerWords,
  registrationSentence,
} from "./lexicon/register.ts";
import {
  absence,
  attentionHeading,
  belowWord as belowWords,
  dayPart,
  determiner,
  event,
  eventChange,
  firstPerson as firstPersonWords,
  helpLead as helpLeadWords,
  helpPage as helpPageWords,
  leadIn,
  monthAbbreviation,
  monthName,
  notifyMe,
  relativeDay,
  relocationWord as relocationWords,
  seasonWish,
  statusWord,
  supportNoun,
  teamNoun,
  timePreposition,
  weekday,
  yourDeterminer,
} from "./lexicon/speech.ts";
import { eitherOf, spelledOf } from "./lexicon/spelling.ts";
import { Pattern } from "./pattern.ts";
import { perRow } from "./row-cache.ts";

export {
  Concept,
  concept,
  foldDotted,
  languages,
  startPattern,
  wordPattern,
} from "./lexicon/catalog.ts";

export type { Terms } from "./lexicon/catalog.ts";

const group = (terms: readonly string[]) => `(?:${terms.join("|")})`;

/** One alternation of the words that a concept lists in the given languages only. */
export const anyIn = (item: Concept, ...names: readonly string[]) =>
  group(names.flatMap((name) => termsIn(item, name)));

const closingLength = 80;

const closingEnd = "\\s*[,!.:،۔。！：，।]?$";

const exactClosing = new Pattern(() => `^${anyOf(closing)}${closingEnd}`, "iu");

const germanClosing = new Pattern(() => `^${anyIn(closing, "de")}$`, "iu");

const looseGermanClosing = new Pattern(
  () => `^${anyIn(looseClosing, "de")}$`,
  "iu"
);

const abbreviation = new Pattern(() => `^${anyOf(closingAbbreviation)}$`, "iu");

const looseForm = new Pattern(() => `^${anyOf(looseClosing)}$`, "iu");

const koreanClosing = /^[\p{Script=Hangul}]{2,6}\s+(?:올림|드림)$/u;

const thanksWords = () => anyOf(thanks);

const thanksForm = new Pattern(() => `^${thanksWords()}$`, "iu");

/** Thanks at the end of a text, as " Thank you." or " Vielen Dank!" closes a framed notice. */
export const endsWithThanks = new Pattern(
  () => `\\s+${thanksWords()}[.!]?$`,
  "iu"
);

const farewell = new Pattern(() => `^${anyOf(farewellWords)}$`, "iu");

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

  if (exactClosing.test(text)) {
    return "exact" satisfies Tier;
  }

  if (looseForm.test(text) || abbreviation.test(text)) {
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

const placed = new Pattern(
  () =>
    `^(?<head>.+?)\\s+${anyOf(closingPlacePreposition)}\\s+(?<place>[\\p{L}\\p{M}.'’-]+(?:\\s+[\\p{L}\\p{M}.'’-]+){0,3})$`,
  "iu"
);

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

const placeArticle = new Pattern(() => `^${anyOf(determiner)}\\s`, "iu");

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

const noteWord = wordPattern(
  relativeDay,
  weekday,
  monthName,
  dayPart,
  timePreposition,
  absence,
  statusWord,
  seasonWish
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

const readClosing = (line: string) => {
  if (line.length > closingLength * 2 || /[\p{N}@?？]/u.test(line)) {
    return;
  }

  const text = bare(line.normalize("NFC").replaceAll(/\s+/gu, " "));

  if (!text || text.length > closingLength) {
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

const salutationStart = new Pattern(
  () => `^${anyOf(salutation)}(?!\\p{L})`,
  "iu"
);

/** A row that opens with a greeting word, as "Dear customer," or "Sehr geehrter Kunde," does. */
export const startsWithSalutation = (line: string) =>
  salutationStart.test(line.normalize("NFC").trim());

/** A sign-off in its exact or loose form, as the layout pass reads one. */
export const isSignOff = (line: string) => {
  const tier = closingOf(line)?.tier;

  return tier === "exact" || tier === "loose";
};

/** A sign-off with the writer's name on the same row, as "Grüße, Anna" is. */
export const isNamedClosing = (line: string) => closingOf(line)?.named === true;

/** A row that only thanks, as "Vielen Dank!" or "Thanks," does. */
export const isThanks = (line: string) => closingOf(line)?.tier === "thanks";

const teamSignature = new Pattern(
  () =>
    `^${anyOf(yourDeterminer)}\\s+(?:[\\p{L}\\p{N}&.+'’-]+\\s+){0,5}(?:${anyOf(supportNoun)}[- ]?)?${anyOf(teamNoun)}$`,
  "iu"
);

const teamWord = new Pattern(
  () => `(?:^|[\\s-])${anyOf(teamNoun, supportNoun)}$`,
  "iu"
);

/** A name that ends in a team word, as "The Orchid Team" does: a team, not a person. */
export const namesTeam = (line: string) =>
  teamWord.test(line.replaceAll(/[*_]/gu, "").trim());

/** A team that signs, as "your Example support team" or "Ihr Support-Team" does. */
export const isTeamSignature = (line: string) =>
  line.length <= closingLength && teamSignature.test(bare(line));

const conjunction = "(?:and|&)";

const thanksClosing = new Pattern(
  () =>
    `^${anyIn(thanks, "en")}(?: ${conjunction} ${anyIn(closing, "en")})?\\s*,$`,
  "iu"
);

/**
 * An English closing that thanks and ends with a comma, as "Thanks," or "Many thanks," does.
 * It signs only with a full name below it, because "Thanks!" alone can be the whole answer.
 */
export const isThanksClosing = (line: string) =>
  thanksClosing.test(
    line.replaceAll(/[*_]/gu, "").replaceAll(/\s+/gu, " ").trim()
  );

/** A row that starts by thanking, as "Danke für Ihr Vertrauen" does. */
export const startsWithThanks = new Pattern(
  () => `^${thanksWords()}(?=[^\\p{L}]|$)`,
  "iu"
);

/** Words that ask the reader to do something. */
export const requestWord = new Pattern(
  () => boundedOf(wordStart, wordEnd, [requestTerms]),
  "iu"
);

const obligationWord = wordPattern(obligationTerms);

const politeImperative = /(?:^|[.!:]\s+)(?:#\S+\s+)?\p{L}+n\s+sie\b/iu;

/** Whether text asks or tells the reader something: a question, a request or a duty. */
export const asksReader = perRow(
  (text: string) =>
    /[?？]/u.test(text) ||
    requestWord.test(text) ||
    obligationWord.test(text) ||
    politeImperative.test(text)
);

/** The writer speaks of themselves. */
export const firstPerson = new Pattern(
  () => `(?:^|[^\\p{L}])${anyOf(firstPersonWords)}(?=[^\\p{L}]|$)`,
  "iu"
);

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

const writerNotified = new Pattern(
  () => `${wordStart}${anyOf(notifyMe)}${wordEnd}`,
  "giu"
);

/**
 * Text without the clause by which a one-person office's disclaimer asks to be told of a
 * misdirected mail, as "geben Sie mir bitte kurz Bescheid" or "notify me" does. The writer
 * names themselves there only as the one to tell.
 */
export const withoutWriterNotice = (text: string) =>
  writerNotified.replace(text, " ");

const belowWord = wordPattern(belowWords);

/** A question or request about the rows below it, as "Kannst du die Zeilen unten prüfen?" is. */
export const asksAboutBelow = (text: string) =>
  belowWord.test(text) && (/[?？]/u.test(text) || requestWord.test(text));

const hereWord = new Pattern(() => `${wordStart}${anyOf(leadIn)}[.!]?$`, "iu");

/**
 * A lead-in that hands over what follows it, as "Send it here.", "Bitte hierhin" or "My
 * address:" does: it ends with a colon or with a word for here or attached.
 */
export const announcesBelow = (text: string) => {
  const row = text.trim();

  return /[:：]$/u.test(row) || hereWord.test(row);
};

const legalTerms = () =>
  termsOf(legalNoticeHeading).map((term) => term.replaceAll(" ", "\\s+"));

const legalHeading = new Pattern(
  () => `^${group(legalTerms())}${closingEnd}`,
  "iu"
);

/** A heading of a legal notice alone on its row, as "Impressum" or "Política de privacidad" is. */
export const hasLocalizedLegalHeading = (line: string) =>
  line.length <= closingLength && legalHeading.test(line.normalize("NFC"));

const disclaimerHeadingPattern = new Pattern(
  () => `^${anyOf(disclaimerHeading)}${closingEnd}`,
  "iu"
);

/** A heading of a confidentiality notice alone on its row, as "Confidentiality notice:" is. */
export const isDisclaimerHeading = (line: string) => {
  const text = line
    .replaceAll(/[*_\\]/gu, "")
    .replace(/^#{1,6}\s+/u, "")
    .trim();

  return (
    text.length <= closingLength &&
    disclaimerHeadingPattern.test(text.normalize("NFC"))
  );
};

/** A postscript, as "P.S.", "PS:" or "PS " starts one. */
export const postscript = /^p\.?\s?s\.?(?:\s*[:：]|\s|$)/iu;

const dialWord = new Pattern(() => `^${anyOf(contactPhoneLabel)}$`, "iu");

/**
 * Whether a word labels a phone number, such as "Tel.", "Mobile" or "T". Digits under any
 * other word, such as "Customer no. 4711 2233", are a reference the author typed.
 */
export const isDialWord = (word: string) =>
  dialWord.test(word.replace(/[.:：]+$/u, ""));

const mailWord = new Pattern(() => `^${anyOf(contactMailLabel)}$`, "iu");

const webWord = new Pattern(
  () => `^${anyOf(contactWebLabel, socialNetwork)}$`,
  "iu"
);

const labelEnd = /\s*[:：.]?$/u;

/** A label for a mailbox, as "E-Mail:" or "E" is. */
export const isMailLabel = (label: string) =>
  mailWord.test(label.trim().replace(labelEnd, ""));

/** A label for a website or a profile, as "Web:" or "Internet" is. */
export const isWebLabel = (label: string) =>
  webWord.test(label.trim().replace(labelEnd, ""));

const pageWord = new Pattern(() => `^${anyOf(pageLinkLabel)}$`, "iu");

/** A label of a page that a footer links to, as "Datenschutzerklärung:" or "Imprint" is. */
export const isPageLabel = (label: string) =>
  pageWord.test(label.trim().replace(labelEnd, ""));

const officerTitles = () => spelledOf(officerLabel);

const officerWord = new Pattern(() => `^${officerTitles()}$`, "u");

/** A row that opens with an officer heading, as "Geschäftsführer:" or "persönlich haftende Gesellschafterin" does. */
export const opensWithOfficer = new Pattern(
  () => `^${officerTitles()}(?:\\s*[:：]|\\s|$)`,
  "u"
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

const socialWords = new Pattern(
  () => `(?:^|\\s)${anyOf(socialHeading)}(?=[\\s:：]|$)`,
  "iu"
);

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
export const processesPersonalData = new Pattern(
  () => anyOf(processingPersonalData),
  "iu"
);

const dataStatute = wordPattern(dataProtectionLaw);

const statuteArticleNumber = new Pattern(
  () => `${wordStart}${anyOf(statuteArticle)}\\.?\\s*\\d`,
  "iu"
);

/**
 * A notice how the company processes personal data, citing the articles of the GDPR, as
 * "Wie wir Ihre personenbezogenen Daten verarbeiten, lesen Sie … nach Art. 13 DSGVO" is.
 */
export const isPrivacyNotice = (text: string) =>
  processesPersonalData.test(text) &&
  dataStatute.test(text) &&
  statuteArticleNumber.test(text);

/**
 * A word by which a sentence of a confidentiality notice speaks of confidentiality, the addressee
 * or what is forbidden, as "Adressat", "unberechtigt" or "prohibited" do.
 */
export const disclaimerTerm = new Pattern(
  () =>
    [
      anyOf(confidentiality, addressee, unauthorised, prohibition),
      `${wordStart}opinions or advice`,
    ].join("|"),
  "iu"
);

/** A word that calls a text confidential or privileged, as "vertraulichen" or "Confidentiality" does. */
export const confidentialityWord = stemPattern(confidentiality);

/**
 * A word for the one a mail is meant for, as "Empfänger", "addressee" or "intended" does, or
 * "nur für" before that one.
 */
export const addresseeWord = stemPattern(addressee, meantFor);

/** A word of a confidentiality notice for what the reader must do or must not do with a mail. */
export const disclaimerAction = new Pattern(
  () =>
    boundedOf(wordStart, wordEnd, [
      disclaimerActionTerms,
      personalOpinion,
      prohibition,
    ]),
  "iu"
);

/** A noun for a mail or a part of it, as "Nachricht", "attachments", "Absender" or "copies" is. */
export const mailNoun = wordPattern(mailNounTerms);

/** A word that calls a mail automated or generated by a system, as "automatisch" does. */
export const automationWord = wordPattern(machineGenerated);

/** A request not to reply, as "Bitte nicht direkt antworten" or "Do not reply" is. */
export const noReplyRequest = wordPattern(noReplyTerms);

/** A word that calls a text an example or a draft, as "Beispieltext" or "template" does. */
export const exampleWord = wordPattern(exampleFraming);

/** A request to change, confirm or answer something, as "please confirm" or "bitte ändern" is. */
export const changeRequest = wordPattern(changeRequestTerms);

/**
 * A word by which a row asks for a correction or a check, as "korrigieren", "stimmt nicht" or
 * "update" does.
 */
export const correctionWord = stemPattern(correctionTerms);

/**
 * How a sentence of a confidentiality notice starts, as "Der Inhalt dieser E-Mail",
 * "Jede Form", "Wir bitten Sie" or "If you" do.
 */
export const disclaimerStart = new Pattern(
  () => `^${anyOf(disclaimerSentenceStart)}`,
  "iu"
);

/**
 * Words by which a notice forbids anybody but its addressee to read or pass on a mail, as
 * "durch unberechtigte Dritte" or "by unauthorised third parties" do. Such a notice need not
 * say "vertraulich" or "confidential".
 */
export const unauthorisedThirdParty = wordPattern(thirdPartyTerms);

const logoWord = new Pattern(
  () => boundedOf("(?:^|[^\\p{L}])", "(?=[^\\p{L}]|$)", [logoWords]),
  "iu"
);

const fileName = /\.[a-z]{3,4}$/iu;

/**
 * The alternative text of an image that calls it a logo, as "Logo" or "Firmenlogo Example" does.
 * A file name such as "logo.png" says nothing: clients fill it in for any image.
 */
export const isLogoText = (alt: string) =>
  alt.length <= closingLength &&
  !fileName.test(alt.trim()) &&
  logoWord.test(alt);

const cardAddressWord = new Pattern(() => `^${anyOf(addressLabel)}$`, "iu");

/**
 * The label of the address row in cards of scripts without a separate postal form, as "地址" or
 * "العنوان" is. A Latin "Address:" stays a field the author may have typed.
 */
export const isCardAddressLabel = (label: string) =>
  cardAddressWord.test(label.trim().replace(labelEnd, ""));

const roleWord = new Pattern(() => `^${anyOf(roleLabel)}$`, "iu");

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
export const nameTitle = new Pattern(
  () =>
    `^(?:${anyOf(academicTitle, courtesyTitle)}\\.?|(?:\\p{L}{1,5}\\.)+(?:-\\p{L}{1,12}\\.?)?)$`,
  "iu"
);

const sentFrom = new Pattern(() => `^${anyOf(sentFromLead)}(?=\\s)`, "iu");

const ownerWord = new Pattern(() => `^${anyOf(devicePossessive)}$`, "iu");

const clientBrand = new Pattern(() => `^${anyOf(deviceBrand)}$`, "iu");

const deviceNounWord = new Pattern(() => `^${anyOf(deviceNoun)}$`, "u");

const channelNoun = new Pattern(() => `^${anyOf(appNoun)}$`, "u");

const deviceLink = new Pattern(
  () => `^${anyOf(appPlatformPreposition, deviceLinkWord)}$`,
  "u"
);

const deviceWord = (word: string) =>
  /^(?:\p{Lu}|i\p{Lu}|e\p{Lu}|\p{N})/u.test(word) ||
  deviceNounWord.test(word.toLowerCase()) ||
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

const apology = new Pattern(() => `^${anyOf(mobileApology)}$`, "iu");

const platform = () => anyOf(appPlatform);

const clientApp = new Pattern(
  () =>
    `^${anyOf(getAppVerb)} (?:\\p{Lu}[\\p{L}.]*(?: \\p{Lu}[\\p{L}.]*){0,2}) ${anyOf(appPlatformPreposition)} ${platform()}$`,
  "u"
);

const clientAppAfter = new Pattern(
  () =>
    `^\\p{Lu}[\\p{L}.]*(?: \\p{Lu}[\\p{L}.]*){0,2} ${anyOf(appPlatformPreposition)} ${platform()} ${anyOf(getAppInfinitive)}$`,
  "u"
);

const verbLast = new Pattern(
  () => `^${anyOf(sentFromOwnerLead)} (?<device>.+?) ${anyOf(sentParticiple)}$`,
  "iu"
);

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
      deviceNounWord.test(word.toLowerCase()) ||
      /\p{L}(?:phone|fon)$/iu.test(word)
  );

const sentFromDevice = (text: string) => {
  const later = verbLast.exec(text) ?? turkishSent.exec(text);

  if (later?.groups) {
    return isDevice(later.groups.device) && namesDevice(later.groups.device);
  }

  const lead = sentFrom.exec(text);

  if (!lead) {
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

const sentMessage = new Pattern(() => `^${anyOf(sentMessageLead)} `, "iu");

const mobileClientLine = perRow((line: string) => {
  const text = sentMessage.replace(clientText(line.normalize("NFC")), "");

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

const clientWord = new Pattern(() => anyOf(mobileClientStem), "iu");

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

const registeredWord = new Pattern(
  () => `(?:^|[^\\p{L}])${anyOf(registrationSentence)}(?!\\p{L})`,
  "iu"
);

const registerWord = new Pattern(
  () =>
    `(?:^|[^\\p{L}])${spelledOf(
      registerNumberLabel,
      registerWords,
      registeredOffice,
      registerCode,
      registerTerms,
      registerCourt,
      registerJurisdiction
    )}(?!\\p{L})`,
  "u"
);

const registerNumber =
  /(?<![\p{L}\d])(?:\p{Lu}{1,3}[ -]?)?\d(?:[ ./-]?\d){4,}(?!\d)/u;

const registrationLength = 400;

const changeWord = new Pattern(
  () => boundedOf(wordStart, wordEnd, [registerChange]),
  "iu"
);

const changedNumber = new Pattern(
  () => boundedOf(wordStart, wordEnd, [newOrOld]),
  "u"
);

const leadInLabel = (text: string) => {
  const colon = text.search(/[:：]/u);
  const registered = registeredWord.exec(text)?.index ?? -1;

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

const companyHeading = new Pattern(() => `^${anyOf(companyHeadings)}$`, "iu");

const privacyHeading = new Pattern(
  () => `^${anyOf(privacyHeadingTerms)}$`,
  "iu"
);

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

const registerTerm = new Pattern(
  () =>
    `(?:^|[^\\p{L}])${eitherOf(
      spelledOf(
        registerCourt,
        registerTerms,
        registeredOffice,
        registerNumberLabel
      ),
      `${spelledOf(registerCode)} ?\\d`
    )}(?![\\p{L}])`,
  "u"
);

/** Text that names a register, a court of registration or a registered seat. */
export const namesRegister = (text: string) => registerTerm.test(text);

const noticePattern = () => anyOf(automatedNotice);

/** Text that names an automated, no-reply or unmonitored-mailbox notice anywhere. */
export const namesNotice = new Pattern(noticePattern, "iu");

const noticeOpener = new Pattern(() => `^${noticePattern()}`, "iu");

/**
 * A sentence that opens a notice why or how a mail was sent, as "You receive this email because
 * …", "This message was generated by …" or "Diese Nachricht wurde automatisch erstellt." do. It
 * has to start the sentence: a typed sentence that only mentions such a mail, as "Ab Januar wird
 * diese E-Mail automatisch generiert" does, is not one.
 */
export const opensNotice = (sentence: string) => noticeOpener.test(sentence);

const errorWord = wordPattern(mistake);

/** Text that tells of a mistake, as "This email was sent to the wrong recipient by mistake." does. */
export const tellsOfError = (text: string) => errorWord.test(text);

const absenceWord = new Pattern(() => `${anyOf(absence)}${wordEnd}`, "iu");

const monthStem = () => `${anyOf(monthAbbreviation)}\\p{L}*\\.?`;

const dateWord = new Pattern(
  () =>
    [
      "\\d{1,2}\\s?[./]\\s?\\d{1,2}",
      `\\d{1,2}\\.?\\s*${monthStem()}${wordEnd}`,
      `${wordStart}${monthStem()}\\s*\\d{1,2}(?!\\d)`,
    ].join("|"),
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

const helpLead = new Pattern(
  () => `^${anyOf(helpLeadWords)}\\s*[?？]\\s*`,
  "iu"
);

/** The question that opens a help row, as "Questions?" or "Fragen?" do. */
export const helpLeadOf = (text: string) => helpLead.exec(text)?.[0];

const helpPage = new Pattern(
  () => `^(?:${anyOf(determiner)}\\s+)?${anyOf(helpPageWords)}$`,
  "iu"
);

/** A link label that names a help or support page, as "help center" or "Support" does. */
export const isHelpLabel = (label: string) =>
  helpPage.test(label.replaceAll(/[*_]/gu, "").trim());

const deliveryWord = new Pattern(
  () => boundedOf(wordStart, "", [deliveryLabel]),
  "iu"
);

/**
 * A label that introduces a delivery, a billing address or a meeting place, as "Lieferadresse"
 * or "Meeting point" does: an address the author typed for this mail, not the sender's own.
 */
export const isDeliveryLabel = (label: string) => deliveryWord.test(label);

const messageWord = new Pattern(() => anyOf(messageNoun), "iu");

/** Text that speaks of a message or mail, as "Referenz zu dieser Nachricht" does. */
export const namesMessage = (text: string) => messageWord.test(text);

const referenceLabel = new Pattern(
  () =>
    `^(?=.{3,60}$)(?=.*${anyOf(messageNoun)})(?=.*${anyOf(messageReferenceLabel)})[\\p{L}\\s.-]+$`,
  "iu"
);

/**
 * A label of the reference a sender gives to its message, as "Message ID" or "Referenz für
 * Rückfragen zu dieser Nachricht" is. A customer or order number is typed, not such a label.
 */
export const isMessageReferenceLabel = (label: string) =>
  referenceLabel.test(label.trim());

/** A register number with its register, as "HRB 1234" or "Company number: 7842" is. */
export const registerNumberRow = new Pattern(
  () =>
    `(?<!\\p{L})${spelledOf(registerCode, registerNumberLabel)}\\s*[:#]?\\s*\\d+`,
  "u"
);

const seatWords = () => spelledOf(registeredOffice);

/** A row that opens with the company's registered seat, as "Sitz Teststadt" does. */
export const opensWithSeat = new Pattern(
  () => `^${seatWords()}(?!\\p{L})`,
  "u"
);

const seatPlace = /^[: ]+\p{Lu}[\p{L} .'-]*$/u;

/** The seat and a place, as "Sitz: Teststadt" or "Registered office Northport" is. */
export const isSeatRow = (text: string) => {
  const seat = opensWithSeat.exec(text);

  return seat !== null && seatPlace.test(text.slice(seat[0].length));
};

const courtWords = () =>
  spelledOf(registerCourt, registerTerms, registerNumberLabel, legalFormName);

/** A row that opens with a register, its court or a spelled-out company form. */
export const opensWithRegister = new Pattern(
  () =>
    `^${eitherOf(courtWords(), seatWords(), spelledOf(registerCode))}(?!\\p{L})`,
  "u"
);

/** A company name that ends in its legal form, as "Beispiel Systeme GmbH" does. */
export const endsWithLegalForm = new Pattern(
  () => `(?<!\\p{L})${spelledOf(legalForm)}\\.?$`,
  "u"
);

/** A label of an order or a case the author refers to, followed by its number, as "Order #4567" is. */
export const orderReference = new Pattern(
  () => `^${anyOf(typedReferenceLabel)}\\s+#?\\d`,
  "iu"
);

/** Text that names a page of terms, privacy or the imprint, as "Datenschutzerklärung" does. */
export const namesPolicyPage = stemPattern(policyPage);

const referStart = () =>
  [boundedOf(wordStart, "", [requestTerms]), anyOf(policyLinkLead)].join(" ");

const referLead = () => `${referStart()} ${anyOf(companyPossessive)}`;

/** A row that refers the reader to the company's terms or privacy policy. */
export const policyNotice = new Pattern(
  () => `^${referLead()}${wordEnd}.*${anyOf(policyPage)}[.\\s]*$`,
  "iu"
);

const policyLinkStart = () =>
  [referStart(), anyOf(policyPage, footerPageLabel)].join("|");

/** A row that opens a link to the company's terms or policies, as "Bitte beachten" or "AGB" does. */
export const opensPolicyLink = new Pattern(
  () => `^(?:${policyLinkStart()})${wordEnd}`,
  "iu"
);

/** A word of a newsletter or its subscription, as "Newsletter" or "abonnieren" is. */
export const newsletterWord = wordPattern(newsletter);

/** A word that points to a link, as "hier", "lesen" or "subscribe" does. */
export const linkPrompt = wordPattern(linkPromptTerms);

/** A word that names an event, as "Kongress", "webinar" or "save the date" does. */
export const eventWord = wordPattern(event);

/** A word that negates, cancels or replaces something, as "entfällt", "postponed" or "stattdessen" does. */
export const cancelWord = wordPattern(eventChange);

/** A word that opens a notice to the reader, as "Achtung" or "Important" does. */
export const opensAttention = new Pattern(
  () => `^${anyOf(attentionHeading)}${wordEnd}`,
  "iu"
);

/** A word for an address, as "Anschrift" or "address" is. */
export const addressWord = partPattern(addressWords);

/** A word that tells where or since when the sender is, as "Umzug", "seit" or "moved" does. */
export const relocationWord = wordPattern(relocationWords);
