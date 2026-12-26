import { signatureDelimiter as delimiter, headerFrom } from "./conventions.ts";
import { anyOf } from "./lexicon/catalog.ts";
import { academicTitle, streetSuffix } from "./lexicon/contact.ts";
import {
  registerCode,
  taxIdLabel,
  taxNumberLabel,
} from "./lexicon/register.ts";
import { spelledOf } from "./lexicon/spelling.ts";
import { isMeetingLink } from "./meeting.ts";
import type { QuotedMail } from "./nested-history.ts";
import type { SectionKind, ParseOptions } from "./parse-sections.ts";
import { Pattern } from "./pattern.ts";
import { cardObjection } from "./signature-evidence.ts";
import {
  closingOf,
  endsWithLegalForm,
  isDialWord,
  isMailLabel,
  isPrivacyHeading,
  officerNamesStart,
  opensWithOfficer,
  opensWithRegister,
  orderReference,
  policyNotice,
  postscript,
  processesPersonalData,
  registerNumberRow,
} from "./signature-lexicon.ts";
import { plainLine, comparable, extendsEarlierLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

const labelled =
  /^(?<label>[\p{L}.-]+(?: [\p{L}.-]+)?)\s*[:.]?\s*(?<value>.*)$/u;

const taxLabel = new Pattern(
  () => `^${spelledOf(taxNumberLabel, taxIdLabel, registerCode)}$`,
  "u"
);

const placeField = /^\d{4,5}\s+[\p{L} ,-]+$/u;

const streetField = new Pattern(
  () => `^[\\p{L} .-]+${anyOf(streetSuffix)}\\s+\\d+\\p{L}?$`,
  "iu"
);

const titledField = new Pattern(() => `^${anyOf(academicTitle)}\\.`, "u");

const contactField = (field: string) => {
  const { label = "", value = "" } = labelled.exec(field)?.groups ?? {};

  return (
    officerNamesStart(field) !== -1 ||
    (isDialWord(label) && /^\+?\d/u.test(value)) ||
    (isMailLabel(label) && /^\S+@/u.test(value)) ||
    (taxLabel.test(label) && /^\d/u.test(value)) ||
    placeField.test(field) ||
    streetField.test(field)
  );
};

const seenInAnotherMessage = (thread: MailThread, field: string) => {
  const hits = thread.index.occurrences.get(field);

  return Boolean(
    hits?.length && (hits[0][0] !== thread.at || hits.at(-1)?.[0] !== thread.at)
  );
};

export const markQuotedLegalFooter = (
  lines: string[],
  kinds: SectionKind[],
  start: number,
  thread: MailThread
) => {
  let footer = -1;

  for (let i = start; i + 1 < lines.length; i += 1) {
    const line = plainLine(lines[i]);

    if (delimiter.test(lines[i].trim())) {
      footer = i;
    } else if (headerFrom.test(line) || postscript.test(line)) {
      footer = -1;
    }

    if (footer === -1 || !isPrivacyHeading(line)) {
      continue;
    }

    let end = i + 1;

    while (end < lines.length && !lines[end].trim()) {
      end += 1;
    }

    if (
      end === lines.length ||
      !processesPersonalData.test(plainLine(lines[end])) ||
      (kinds[end] === "message" &&
        extendsEarlierLine(
          thread,
          comparable(lines[end], thread.normalizeLine)
        ))
    ) {
      continue;
    }

    for (let j = Math.max(footer, i - 60); j < i; j += 1) {
      const field = comparable(lines[j], thread.normalizeLine);

      if (
        kinds[j] !== "message" ||
        !field ||
        (contactField(field) && seenInAnotherMessage(thread, field))
      ) {
        kinds[j] = "signature";
      }
    }

    kinds.fill("signature", i, end + 1);
    i = end;
  }
};

const registerRule = /^-{5,}$/u;

const registerField = (field: string) =>
  opensWithRegister.test(field) || opensWithOfficer.test(field);

const registerFooterEnd = (
  lines: string[],
  start: number,
  kinds: SectionKind[]
) => {
  const block = lines.slice(start + 1, start + 32);
  const close = block.findIndex((line) => registerRule.test(line.trim()));

  if (
    close === -1 ||
    kinds.slice(start + 1, start + close + 2).includes("quote")
  ) {
    return start;
  }

  const [company, ...fields] = block
    .slice(0, close)

    .flatMap((raw) => {
      const text = plainLine(raw);

      return text ? [text] : [];
    });

  if (
    !company ||
    !endsWithLegalForm.test(company) ||
    !fields.some((field) => registerNumberRow.test(field))
  ) {
    return start;
  }

  const allFields = fields.every(
    (field, i) =>
      registerField(field) ||
      (fields[i - 1]?.endsWith("·") && titledField.test(field))
  );

  if (!allFields) {
    return start;
  }

  let end = start + close + 2;

  for (let i = end; i < lines.length; i += 1) {
    if (kinds[i] === "quote") {
      break;
    }

    if (!lines[i].trim()) {
      continue;
    }

    if (!policyNotice.test(plainLine(lines[i]))) {
      break;
    }

    end = i + 1;
  }

  return end;
};

export const footerOptions: (options: ParseOptions) => ParseOptions = (
  options
) => ({
  ...options,
  canSplit: (lines, kinds) =>
    !lines.some(
      (line, index) =>
        kinds[index] === "signature" && orderReference.test(line.trim())
    ) &&
    (options.canSplit?.(lines, kinds) ?? true),
  contactExtensionEnd:
    options.contactExtensionEnd ??
    ((lines, start, kinds) =>
      registerRule.test(lines[start].trim())
        ? registerFooterEnd(lines, start, kinds)
        : undefined),
});

export const isForwardHeader = (source: string, mail: QuotedMail) =>
  mail.kind === "forward" &&
  headerFrom.test(
    plainLine(
      source
        .slice(mail.start, mail.children[0]?.start ?? mail.end)
        .trim()
        .split("\n", 1)[0]
    )
  );

const isPreviewClosing = (line: string) => {
  const tier = closingOf(line)?.tier;

  return tier !== undefined && tier !== "thanks";
};

export const withoutClosing = (text: string) => {
  const lines = text.split("\n");
  const index = lines.findLastIndex((line) => isPreviewClosing(line.trim()));

  if (index === -1 || lines.length - index > 10) {
    return text;
  }

  const tail = lines.slice(index + 1);
  const ps = tail.findIndex((line) => postscript.test(line.trim()));
  const card = ps === -1 ? tail : tail.slice(0, ps);

  if (
    cardObjection(card) ||
    card.some((line) => isMeetingLink(line) || orderReference.test(line.trim()))
  ) {
    return text;
  }

  const authored = lines.slice(0, index).join("\n").trimEnd();

  return ps === -1
    ? authored
    : [authored, tail.slice(ps).join("\n")].filter(Boolean).join("\n\n");
};
