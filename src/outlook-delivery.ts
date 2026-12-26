import { canonicalAddress } from "./contact-key.ts";
import { anyOf, boundedOf, wordStart } from "./lexicon/catalog.ts";
import { countryName, officerLabel } from "./lexicon/company.ts";
import { contactPhoneLabel } from "./lexicon/contact.ts";
import { firstContactBanner, firstContactLink } from "./lexicon/headers.ts";
import {
  policyLinkLead,
  privacyHeading as privacyHeadingTerms,
  privacyNotice,
  privacyWord,
  requestWord as requestTerms,
} from "./lexicon/legal.ts";
import {
  registerCourt,
  registerNumberLabel,
  taxIdLabel,
  taxNumberLabel,
} from "./lexicon/register.ts";
import { spelledOf } from "./lexicon/spelling.ts";
import { onDomain, organizationDomain } from "./mail-domain.ts";
import { Pattern } from "./pattern.ts";
import { isPrivacyNotice, requestWord } from "./signature-lexicon.ts";
import { plainLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

const identification = new Pattern(
  () =>
    `^${anyOf(firstContactBanner)} (?<address>\\S+@\\S+)\\. \\[${anyOf(firstContactLink)}\\]\\(https:\\/\\/aka\\.ms\\/LearnAboutSenderIdentification\\)$`,
  "iu"
);

export const senderTip = (line: string) => {
  if (line.length > 512 || !line.includes("LearnAboutSenderIdentification")) {
    return;
  }

  const address = identification.exec(line.trim())?.groups?.address;

  return address && canonicalAddress(address);
};

const cardContact = new Pattern(
  () =>
    `^(?:[^\\s@]+@[^\\s@]+\\.[^\\s@]+|(?:(?:${anyOf(contactPhoneLabel)})[.: ]+)?\\+?[\\d (][\\d ()/-]{6,}\\d)$`,
  "iu"
);

const officerField = new Pattern(
  () =>
    `^${spelledOf(officerLabel)}:\\s*\\p{Lu}[\\p{L}.-]+(?:[ -]\\p{Lu}[\\p{L}.-]+){1,4}$`,
  "u"
);

const deliveryField =
  /^(?:(?:[A-Z]{1,3}-)?\d{4,6} \p{Lu}[\p{L}-]+(?:,? \p{Lu}[\p{L}-]+){0,4}|HR[AB] ?\d{1,10})$/u;

const deliveryDetail = (raw: string) =>
  raw.length <= 150 &&
  !raw.includes("](") &&
  (deliveryField.test(plainLine(raw)) || officerField.test(plainLine(raw)));

const privacyHeading = new Pattern(
  () => `^${anyOf(privacyHeadingTerms)}:?$`,
  "iu"
);

const privacyText = new Pattern(
  () => `^${anyOf(privacyNotice)} [^.!?;:]{3,160}\\.$`,
  "iu"
);

const previousCard = (card: string[], thread: MailThread) => {
  if (
    card.length < 4 ||
    !card.some((row) => row.length <= 254 && cardContact.test(row))
  ) {
    return false;
  }

  const occurrences = thread.index.occurrences.get(card[1]) ?? [];

  return occurrences
    .slice(0, 32)
    .some(
      ([m, at]) =>
        m < thread.at &&
        at > 0 &&
        card.every((row, k) => thread.index.lines[m][at - 1 + k] === row)
    );
};

const legalLabel = new Pattern(
  () =>
    `^${spelledOf(taxIdLabel, taxNumberLabel, registerNumberLabel, registerCourt)}[\\s:]+`,
  "u"
);

const officerPrefix = new Pattern(
  () => `^(?<prefix>${anyOf(officerLabel)}): `,
  "u"
);

const officerSuffix = new Pattern(() => ` \\(${anyOf(officerLabel)}\\)$`, "u");

const homeCountry = new Pattern(
  () => `^(?<place>\\d{4,6} [\\p{L} -]+), ${anyOf(countryName)}$`,
  "u"
);

const fields = /\s+[-–|·]\s+/u;
const record = /^(?:hr[ab]\s*\d+|[a-z]{0,2}\d[\d/.-]{4,})$/iu;

const fieldKey = (row: string) =>
  homeCountry.replace(
    officerSuffix
      .replace(
        officerPrefix.replace(legalLabel.replace(row, ""), "$<prefix> "),
        ""
      )
      .replace(/str\.(?= \d)/u, "straße"),
    "$<place>"
  );

const objection = /[?？!]|(?:^|\s)(?:p\.?s[.:]|ich |i |my |meine? )/iu;

const referenceLead = () =>
  [boundedOf(wordStart, "", [requestTerms]), anyOf(policyLinkLead)].join(" ");

const referenceArticle = "(?: (?:our|the|unsere|die))?";

const reference = new Pattern(
  () =>
    `(?:^|\\s)${referenceLead()}${referenceArticle}[: ]{1,2}(?=\\[[^\\]\\n]{1,80}\\]\\(https:\\/\\/)`,
  "iu"
);

const policyLink = new Pattern(
  () =>
    `\\]\\(https:\\/\\/(?<host>[\\p{L}\\d.-]+)\\/[^)\\s]*?${anyOf(privacyWord)}[^)\\s]*\\)\\.$`,
  "iu"
);

const linkedPolicy = (raw: string, site: string) => {
  if (raw.length > 2048 || raw.indexOf("](") !== raw.lastIndexOf("](")) {
    return false;
  }

  const host = policyLink.exec(raw)?.groups?.host;
  const text = plainLine(reference.replace(raw, " "));

  return Boolean(
    host &&
    onDomain(host, site) &&
    isPrivacyNotice(text) &&
    !requestWord.test(text) &&
    !objection.test(text)
  );
};

const repeatedFields = (card: string[], copy: string[]) => {
  const mailbox = copy.find(
    (row) => card.includes(row) && canonicalAddress(row)
  );

  const site = organizationDomain(mailbox);

  if (
    !site ||
    !copy.some(
      (row) => card.includes(row) && !row.includes("@") && cardContact.test(row)
    )
  ) {
    return;
  }

  const known = new Set(
    card.flatMap((row) =>
      row.split(fields).flatMap((value) => [value, fieldKey(value)])
    )
  );

  const registration = new Set<string>();

  for (const row of copy) {
    const values = row.split(fields).map(fieldKey);

    if (!values.every((key) => known.has(key))) {
      return;
    }

    for (const value of values) {
      if (record.test(value)) {
        registration.add(value);
      }
    }
  }

  return registration.size >= 2 ? site : undefined;
};

const supplementalCard = (
  rows: string[],
  source: readonly string[],
  raw: (pos: number) => string
) => {
  const [, title] = rows;

  if (!title || title.length > 120) {
    return;
  }

  const repeat = rows.indexOf(title, 2);

  if (repeat < 4 || repeat > 24) {
    return;
  }

  const card = rows.slice(0, repeat);

  if (!card.every((value, i) => value === source[source.length - repeat + i])) {
    return;
  }

  let notice = repeat + 1;

  while (
    notice < rows.length &&
    notice - repeat < 24 &&
    !privacyHeading.test(rows[notice])
  ) {
    if (rows[notice].length > 240 || raw(notice).includes("](")) {
      return;
    }

    notice += 1;
  }

  const site = repeatedFields(card, rows.slice(repeat, notice));

  if (!site) {
    return;
  }

  let end = notice;

  while (
    end + 1 < rows.length &&
    end < notice + 4 &&
    privacyHeading.test(rows[end]) &&
    linkedPolicy(raw(end + 1).trim(), site)
  ) {
    end += 2;
  }

  return end > notice ? end : undefined;
};

export const quotedDeliveryRows = (
  tail: string[],
  nonempty: number[],
  thread: MailThread,
  raw: (i: number) => string,
  source?: readonly string[]
) => {
  const extra = new Set<number>();
  let prior = -1;

  for (const [pos, i] of nonempty.entries()) {
    if (tail[i] !== "--") {
      continue;
    }

    if (source) {
      const positions = nonempty.slice(pos, pos + 52);

      const end = supplementalCard(
        positions.map((index) => tail[index]),
        source,
        (k) => raw(positions[k])
      );

      if (end !== undefined) {
        for (const index of positions.slice(0, end)) {
          extra.add(index);
        }
      }
    }

    const start = prior;
    prior = pos;

    if (
      start < 0 ||
      pos - start > 24 ||
      tail[nonempty[start + 1]] !== tail[nonempty[pos + 1]]
    ) {
      continue;
    }

    const card = nonempty.slice(start, pos).map((index) => tail[index]);

    if (!previousCard(card, thread)) {
      continue;
    }

    let matched = 2;
    const additions: number[] = [];

    for (let j = pos + 2; j < Math.min(pos + 24, nonempty.length); j += 1) {
      const index = nonempty[j];
      const row = tail[index];

      if (row === card[matched]) {
        matched += 1;
      } else if (deliveryDetail(raw(index))) {
        additions.push(index);
      } else if (
        matched === card.length &&
        privacyHeading.test(row) &&
        privacyText.test(tail[nonempty[j + 1]] ?? "")
      ) {
        additions.push(index, nonempty[j + 1]);
        break;
      } else {
        break;
      }
    }

    if (matched === card.length && additions.length >= 2) {
      for (const row of additions) {
        extra.add(row);
      }
    }
  }

  return extra;
};
