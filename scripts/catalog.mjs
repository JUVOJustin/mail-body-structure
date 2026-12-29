import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { grammar, loadLexicon } from "./lexicon.mjs";
import {
  bitMask,
  emitProgramTables,
  noticeTables,
  programs,
} from "./notices.mjs";

const calendar = loadLexicon("calendar");
const clients = loadLexicon("clients");

const {
  closing,
  thanks,
  looseClosing,
  closingAbbreviation,
  closingPlacePreposition,
  farewell,
} = loadLexicon("closings");

const {
  legalFormName,
  officeLabel,
  officerAuthority,
  numberWord,
  roleMailbox,
  countryName,
  bankLabel,
  legalForm,
  deliveryLabel,
  credentialLabel,
  typedReferenceLabel,
  officerLabel,
} = loadLexicon("company");

const {
  contentHeading,
  formNameLabel,
  formMailLabel,
  relayMailbox,
  contactPhoneLabel,
  contactMailLabel,
  roleLabel,
  addressLabel,
  academicTitle,
  courtesyTitle,
  logoWord,
  streetSuffix,
  socialHeading,
  socialNetwork,
  contactWebLabel,
  pageLinkLabel,
  legalNoticeHeading,
  addressWord,
} = loadLexicon("contact");

const headers = loadLexicon("headers");

const {
  confidentiality,
  misdelivery,
  intendedRecipient,
  thisMessage,
  privacyWord,
  processingPersonalData,
  addressee,
  disclaimerHeading,
  disclaimerSentenceStart,
  prohibition,
  unauthorised,
  unauthorisedThirdParty,
  requestWord,
  obligationWord,
  correctionWord,
} = loadLexicon("legal");

const { sentMessageLead, teamSignOff, linkPrompt } = loadLexicon("notices");

const {
  registrationSentence,
  registerChange,
  newOrOld,
  registerWord,
  registerJurisdiction,
  shareCapital,
  registerTerm,
  registerCode,
  registerNumberLabel,
  taxIdLabel,
  taxNumberLabel,
  registerCourt,
  registeredOffice: corporateSeat,
} = loadLexicon("register");

const {
  firstPerson,
  leadIn,
  belowWord,
  yourDeterminer,
  referralLead,
  referral,
  determiner,
  relativeDay,
  weekday,
  monthName,
  monthAbbreviation,
  dayPart,
  timePreposition,
  absence,
  statusWord,
  seasonWish,
  teamNoun,
  supportNoun,
  event,
  eventChange,
  meetingJoin,
  meetingService,
  meetingWord,
  helpLead,
  helpPage,
  attentionHeading,
  relocationWord,
} = loadLexicon("speech");

const terms = (item) => Object.values(item.terms).filter(Array.isArray).flat();

const expand = (pattern) => {
  const match =
    /\(\?:(?<choices>[^()]*)\)(?<optional>\?)?|\[(?<letters>[^\]]+)\](?<optionalLetter>\?)?/u.exec(
      pattern
    );

  if (!match) {
    const token = /(?<part>\\\.|[ \p{L}-])\?/u.exec(pattern);

    if (token) {
      return [token.groups.part, ""].flatMap((choice) =>
        expand(pattern.replace(token[0], choice))
      );
    }

    const literal = pattern.replaceAll("\\.", "");

    if (/[()[\]{}+*?\\|.^$]/u.test(literal)) {
      throw new Error(`Non-finite catalog entry: ${pattern}`);
    }

    return [pattern.replaceAll("\\.", ".")];
  }

  const { choices, optional, letters } = match.groups;
  const variants = letters ? [...letters] : choices.split("|");

  if (optional || match.groups.optionalLetter) {
    variants.push("");
  }

  return variants.flatMap((value) => expand(pattern.replace(match[0], value)));
};

const words = (array) => ({ terms: { all: array } });

const processing = terms(processingPersonalData).map((pattern) =>
  pattern
    .replace("\\p{L}*", "")
    .split(".{0,80}")
    .map((value) => value.trim())
);

const layoutTables = Object.fromEntries(
  Object.entries(grammar.layoutTables).map(([key, list]) => [key, words(list)])
);

const data = {
  ...calendar,
  ...layoutTables,
  referralJa: words([grammar.referralJa]),
  referralZh: words([grammar.referralZh]),
  taxNumberLabel: words(
    terms(taxNumberLabel).map((value) => value.replace("[\\s-]?", "[- ]?"))
  ),
  yourDeterminer,
  referralPhrase: referral,
  requestCjk: words(
    [...requestWord.terms.ja, ...requestWord.terms.zh].flatMap((value) =>
      value.startsWith("(?<!") ? [] : [value]
    )
  ),
  requestJa: words(
    requestWord.terms.ja
      .filter((value) => value.startsWith("(?<!"))
      .map((value) => value.slice(value.indexOf(")") + 1))
  ),
  requestZh: words(
    requestWord.terms.zh
      .filter((value) => value.startsWith("(?<!"))
      .map((value) => value.slice(value.indexOf(")") + 1))
  ),
  requestKo: words(
    requestWord.terms.ko.map((value) => value.replace("\\p{L}*", ""))
  ),
  requestJaExcluded: words(
    requestWord.terms.ja
      .filter((value) => value.startsWith("(?<!"))
      .flatMap((value) => value.slice(4, value.indexOf(")")).split("|"))
  ),
  requestZhExcluded: words(
    requestWord.terms.zh
      .filter((value) => value.startsWith("(?<!"))
      .map((value) => value.slice(4, value.indexOf(")")))
  ),
  cjkFrame: words([...thisMessage.terms.ja, ...thisMessage.terms.zh]),
  cjkRecipient: words([
    ...intendedRecipient.terms.ja,
    ...intendedRecipient.terms.zh,
  ]),
  cjkMistake: words([...misdelivery.terms.ja, ...misdelivery.terms.zh]),
  logoWord,
  officerAuthority,
  registerJurisdiction,
  processing: words(processing.map(([first]) => first)),
  personalData: words(processing.map(([, second]) => second)),
  teamSignOff,
  meeting: words(
    [meetingJoin, meetingService, meetingWord]
      .flatMap(terms)
      .map((x) => x.replaceAll("\\b", ""))
  ),
  registry: registerTerm,
  registerCourt,
  registerCode,
  registerNumberLabel,
  tax: words(terms(taxIdLabel).map((x) => x.replaceAll("[.\\s-]{0,3}", ""))),
  delivery: words(terms(deliveryLabel).map((x) => x.replace("(?!\\p{L})", ""))),
  referral: words(
    [...terms(referralLead), ...terms(referral)].map((x) =>
      x
        .replaceAll("\\s+", " ")
        .replaceAll("\\s", " ")
        .replace("(?!\\p{L})", "")
        .replace("[, ]+", " ")
    )
  ),
  bank: words(terms(bankLabel).map((x) => x.replace("\\p{L}*", ""))),
  form: legalForm,
  contentHeading,
  formNameLabel,
  formMailLabel,
  relayMailbox,
  conjunction: headers.nameConjunction,
  academicTitle,
  courtesyTitle,
  particle: headers.nameParticle,
  phoneLabel: contactPhoneLabel,
  contactMailLabel,
  roleLabel,
  addressLabel,
  teamNoun,
  supportNoun,
  englishThanks: words(thanks.terms.en),
  closingLead: words(
    [closing, looseClosing, closingAbbreviation, thanks, farewell]
      .flatMap(terms)
      .flatMap((value) => expand(value.split(" \\p{")[0]))
      .map((value) => value.split(" ")[0])
  ),
  abbreviation: closingAbbreviation,
  place: closingPlacePreposition,
  capital: shareCapital,
  mobileLead: words(
    [
      clients.sentFromLead,
      clients.sentFromOwnerLead,
      clients.getAppVerb,
      sentMessageLead,
    ]
      .flatMap(terms)
      .flatMap(expand)
      .map((value) => value.split(" ")[0])
  ),
  mobileTurkish: words(
    headers.mailHeaderSent.terms.tr.filter((value) =>
      clients.mobileClientStem.terms.tr.some((stem) => value.endsWith(stem))
    )
  ),
  sent: clients.sentFromLead,
  sentMessage: sentMessageLead,
  possessive: clients.devicePossessive,
  device: clients.deviceNoun,
  app: clients.appNoun,
  link: clients.deviceLinkWord,
  platformLink: clients.appPlatformPreposition,
  platform: words(
    terms(clients.appPlatform).map((x) => x.replace("(?: \\d+)?", ""))
  ),
  versionedPlatform: words(
    terms(clients.appPlatform)
      .filter((x) => x.endsWith("(?: \\d+)?"))
      .map((x) => x.replace("(?: \\d+)?", ""))
  ),
  brand: words(
    terms(clients.deviceBrand).filter((x) => !x.includes("\\p{Lu}"))
  ),
  getApp: clients.getAppVerb,
  appAfter: clients.getAppInfinitive,
  sentOwner: clients.sentFromOwnerLead,
  participle: clients.sentParticiple,
  from: headers.mailHeaderFrom,
  date: headers.mailHeaderSent,
  recipient: headers.mailHeaderTo,
  subject: headers.mailHeaderSubject,
  copy: headers.mailHeaderCc,
  priority: headers.mailHeaderImportance,
  formField: headers.formFieldLabel,
  forwardLead: headers.forwardedWord,
  weekday,
  textPointer: headers.quotedTextPointer,
  textNoun: headers.quotedTextNoun,
  countryName,
  privacyWord,
  streetSuffix,
  firstContact: headers.firstContactBanner,
  firstContactLink: headers.firstContactLink,
  roleMailbox,
  requestStart: headers.addressedRequestStart,
  labelledForward: words(
    Object.entries(headers.forwardPrefix.terms).flatMap(
      ([language, prefixes]) => {
        const labels = headers.mailHeaderSubject.terms[language];

        return Array.isArray(labels) && Array.isArray(prefixes)
          ? labels.flatMap((label) =>
              prefixes.map((prefix) => `${label}:${prefix}`)
            )
          : [];
      }
    )
  ),
  forward: headers.forwardPrefix,
  reply: headers.replyPrefix,
  original: headers.originalMessageBanner,
  forwarded: headers.forwardedMessageBanner,
  confidentiality,
  addressee,
  disclaimerHeading,
  firstPerson,
  leadIn,
  closing,
  thanks,
};

const wordTable = (name, values) => {
  const unique = [...new Set(values)].toSorted((a, b) =>
    Buffer.compare(Buffer.from(a), Buffer.from(b))
  );

  const encoded = unique.map((value) => Buffer.from(value));
  const sizes = encoded.map(({ length }) => Math.min(length, 63));
  const longer = encoded.filter(({ length }) => length > 1);
  const pairs = longer.map(([first, second]) => (first * 29 + second) % 256);

  return `priv const ${name}: Words = Words { text: "|${unique.join("|").replaceAll('"', '\\"')}|", sizes: ${bitMask(sizes, 1)}, pairs: [${bitMask(pairs, 4).join(", ")}], sorted: true }`;
};

const clientTerms = new Set([
  ...Object.values(clients),
  data.mobileLead,
  data.closingLead,
  data.mobileTurkish,
  sentMessageLead,
]);

const tables = Object.entries(data).map(([name, item]) => {
  const values = [
    ...new Set(
      terms(item)
        .flatMap(expand)
        .flatMap((v) => {
          if (item === data.platform || item === data.versionedPlatform) {
            return [v];
          }

          if (item === clients.getAppVerb) {
            const initial = v.charAt(0).toLowerCase() + v.slice(1);

            return [v, initial, v.normalize("NFD"), initial.normalize("NFD")];
          }

          const lower = v.toLowerCase();

          return item === closing || clientTerms.has(item)
            ? [lower, lower.normalize("NFD")]
            : [lower];
        })
    ),
  ].toSorted();

  if (
    item === closing ||
    item === thanks ||
    name === "mobileLead" ||
    name === "closingLead"
  ) {
    const groups = Object.groupBy(values, (term) => Buffer.byteLength(term));
    const max = Math.max(...Object.keys(groups).map(Number));
    const offsets = [0];
    let entries = "";

    for (let size = 1; size <= max; size += 1) {
      entries += (groups[size] ?? [])
        .toSorted((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
        .join("");
      offsets.push(Buffer.byteLength(entries));
    }

    const key = name.toUpperCase();

    return `priv const ${key}_INDEX: [u16; ${offsets.length}] = [${offsets.join(", ")}]\npriv const ${key}_WORDS: str = "${entries}"`;
  }

  return wordTable(`${name.toUpperCase()}_WORDS`, values);
});

for (const item of [
  legalFormName,
  officeLabel,
  numberWord,
  registrationSentence,
  registerChange,
  newOrOld,
  registerWord,
]) {
  tables.push(programs(item.name, terms(item)));
}

tables.push(
  programs(
    "recipientRestriction",
    terms(intendedRecipient).map(
      (term) => `${term.replace("(?<!\\p{L})", "")}*`
    )
  ),
  programs(
    "polishTopic",
    confidentiality.terms.pl.map((term) => `${term}*`)
  ),
  programs(
    "confidentialTopic",
    terms(confidentiality).map((term) => `${term}*`)
  ),
  programs(
    "englishDelivery",
    misdelivery.terms.en.map((term) =>
      term.replace(
        "(?: [\\p{L}\\p{N}_-]+){0,2}",
        "(?: \\p{L}+(?:-\\p{L}+)?)?(?: \\p{L}+(?:-\\p{L}+)?)?"
      )
    )
  ),
  programs("registerLead", [registerTerm, registerCourt].flatMap(terms)),
  programs("mobileApology", terms(clients.mobileApology))
);

for (const item of [socialHeading, socialNetwork, event, linkPrompt]) {
  tables.push(programs(item.name, terms(item)));
}

tables.push(
  programs(
    "marketingCorrection",
    terms(correctionWord).map((term) => `${term}*`)
  ),
  programs(
    "marketingChange",
    terms(eventChange).map((term) =>
      term.replaceAll(/(?<letter>[a-z])\+/gu, "$<letter>$<letter>?")
    )
  ),
  programs("corporateSeat", terms(corporateSeat))
);

for (const item of [contactWebLabel, pageLinkLabel, legalNoticeHeading]) {
  tables.push(programs(item.name, terms(item)));
}

for (const item of [
  helpLead,
  helpPage,
  attentionHeading,
  relocationWord,
  addressWord,
  obligationWord,
  unauthorisedThirdParty,
]) {
  tables.push(programs(item.name, terms(item)));
}

const pairs = [];

for (const [lang, openers] of Object.entries(headers.attributionOpener.terms)) {
  if (Array.isArray(openers)) {
    for (const opener of openers.flatMap(expand)) {
      for (const verb of headers.attributionVerb.terms[lang].flatMap(expand)) {
        const stamped = Array.isArray(
          headers.stampedReplyAttribution.terms[lang]
        );

        pairs.push(
          `Attribution { opener: "${opener.toLowerCase()} ", verb: " ${verb}", stamped: ${stamped} }`
        );
      }
    }
  }
}

tables.push(
  `priv const PAIRS: [Attribution; ${pairs.length}] = [${pairs.toSorted((a, b) => b.length - a.length).join(", ")}]`
);

const [german, reverse] = headers.replyAttribution.terms.de;
const [written, reversedWritten] = headers.stampedReplyAttribution.terms.de;
const [dutch] = headers.stampedReplyAttribution.terms.nl;

for (const [name, value] of Object.entries({
  dutch_prefix: `${dutch.split(" ")[0]} `,
  dutch_infix: dutch.split("?!")[1].split(")")[0],
  prefix: `${german.split(" ")[0]} `,
  infix: german.split("?!")[1].split(")")[0],
  reverse: reverse.split("?!")[1].split(")")[0],
  written_infix: written.split("?!")[1].split(")")[0],
  written_reverse: reversedWritten.split("?!")[1].split(")")[0],
  written_suffix: ` ${written.split(" ").at(-1)}`,
})) {
  tables.push(
    `priv const ${name.toUpperCase()}: str = "${value.toLowerCase()}"`
  );
}

tables.push(
  programs(
    "leave",
    terms(absence).filter((x) => !x.includes("(?!"))
  ),
  programs("calendar", [monthName, monthAbbreviation].flatMap(terms)),
  programs("below", terms(belowWord)),
  programs(
    "layoutClause",
    terms(disclaimerSentenceStart).map((text) =>
      text.replace("(?= )", "").replace("(?: \\p{L}+){0,3}", "")
    )
  ),
  programs(
    "layoutTerm",
    [confidentiality, addressee, unauthorised, prohibition]
      .flatMap(terms)
      .map((term) => `${term}\\p{L}*`)
  ),
  programs(
    "officerDe",
    officerLabel.terms.de.map((x) => x.replace("[:*/]", "[:/]"))
  ),
  programs(
    "postalSeat",
    terms(corporateSeat).filter(
      (term) => !corporateSeat.terms.de.includes(term)
    )
  ),
  programs(
    "officer",
    terms(officerLabel).map((x) => x.replace("[:*/]", "[:/]"))
  ),
  programs(
    "notes",
    [
      relativeDay,
      weekday,
      monthName,
      dayPart,
      timePreposition,
      absence,
      statusWord,
      seasonWish,
    ]
      .flatMap(terms)
      .map((x) => x.split("(?!")[0])
  ),
  programs("credentials", terms(credentialLabel)),
  programs("refLabels", terms(typedReferenceLabel)),
  programs("germanClosing", closing.terms.de),
  programs("looseGermanClosing", looseClosing.terms.de),
  ...noticeTables(),
  ...[looseClosing, farewell, determiner].map((item) =>
    programs(item.name, terms(item))
  ),
  wordTable("CLOSING_JOINERS", grammar.closingJoiners),
  `priv const DEVICE_ENDINGS: [str; ${grammar.deviceEndings.length}] = ${JSON.stringify(grammar.deviceEndings)}`,
  `priv const DEVICE_INFLECTION: str = "${grammar.deviceInflection.join("")}"`,
  `priv const CLIENT_CASE: str = "${grammar.turkishClientCase}"`,
  wordTable("TITLECONNECTOR_WORDS", grammar.titleConnectors),
  wordTable("KOREAN_CLOSING", grammar.koreanClosing)
);

const lines = tables.filter((entry) => !entry.codes);
const programTables = tables.filter((entry) => Boolean(entry.codes));
const generated = `namespace mail\n\n${[...lines, ...emitProgramTables(programTables)].join("\n")}\n`;
const target = path.resolve(import.meta.dirname, "../pkg/mail/catalog.blood");

if (process.argv.includes("--check")) {
  const existing = existsSync(target) ? readFileSync(target, "utf-8") : "";

  if (existing !== generated) {
    throw new Error(
      "pkg/mail/catalog.blood is out of sync with lexicon/*.json; run node scripts/catalog.mjs"
    );
  }
} else {
  mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, generated);
  renameSync(temporary, target);
}
