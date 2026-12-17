import { signatureDelimiter as delimiter } from "./conventions.ts";
import { isMeetingLink } from "./meeting.ts";
import type { QuotedMail } from "./nested-history.ts";
import type { SectionKind, ParseOptions } from "./parse-sections.ts";
import { cardObjection } from "./signature-evidence.ts";
import { plainLine, comparable, extendsEarlierLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

const headerFrom = /^(?:von|from|de|da|van|od)\s*:\s*\S/iu;

const postscript = /^P\.?\s*S[.:]\s/iu;

const privacyHeading =
  /^(?:datenschutz(?:informationen|hinweise)|privacy (?:information|notice))[:.]?$/iu;

const privacyBoilerplate =
  /(?:verarbeit\S* .{0,80}personenbezogen|personenbezogen.{0,80}verarbeit|process(?:ing)? .{0,80}personal data)/iu;

const contactField =
  /^(?:vertreten durch:|represented by:|(?:tel(?:efon)?|phone|fax)[:.]?\s*\+?\d|e-?mail:\s*\S+@|(?:st\.?nr\.?|ust\.?-?id\.?|hrb)\s*[:.]?\s*\d|\d{4,5}\s+[\p{L} ,-]+$|[\p{L} .-]+(?:straße|strasse|street|road|weg)\s+\d+[\p{L}]?$)/iu;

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

    if (footer === -1 || !privacyHeading.test(line)) {
      continue;
    }

    let end = i + 1;

    while (end < lines.length && !lines[end].trim()) {
      end += 1;
    }

    if (
      end === lines.length ||
      !privacyBoilerplate.test(plainLine(lines[end])) ||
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
        (contactField.test(field) && seenInAnotherMessage(thread, field))
      ) {
        kinds[j] = "signature";
      }
    }

    kinds.fill("signature", i, end + 1);
    i = end;
  }
};

const registerRule = /^-{5,}$/u;
const registerNumber = /\bHR[AB]\s*\d+\b/iu;

const registerField =
  /^(?:Kommanditgesellschaft\b|(?:persönlich haftende|geschäftsführende) Gesellschafter|Sitz\b|Amtsgericht\b|Registergericht\b|Geschäftsführ(?:er|ung)\s*:)/iu;

const termsNotice =
  /^(?:Bitte beachten Sie unsere\b.*(?:bedingungen|Datenschutzerklärung)|Please refer to our\b.*(?:terms and conditions|privacy policy))[.\s]*$/iu;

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
    !/\b(?:GmbH|AG|KG|OHG|UG)$/u.test(company) ||
    !fields.some((field) => registerNumber.test(field))
  ) {
    return start;
  }

  const allFields = fields.every(
    (field, i) =>
      registerField.test(field) ||
      (fields[i - 1]?.endsWith("·") && /^(?:Dr\.|Prof\.|Dipl\.-)/u.test(field))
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

    if (!termsNotice.test(plainLine(lines[i]))) {
      break;
    }

    end = i + 1;
  }

  return end;
};

const orderReference = /^(?:Bestellung|Auftrag|Order)\s+#?\d/iu;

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

const closing =
  /^(?:mit (?:besten|freundlichen|herzlichen) grüßen|(?:viele|beste|liebe|freundliche|herzliche) grüße|lg|vg|mfg|(?:kind|best|warm) regards|regards|best wishes|yours sincerely|cheers)[,!]?$/iu;

export const withoutClosing = (text: string) => {
  const lines = text.split("\n");
  const index = lines.findLastIndex((line) => closing.test(line.trim()));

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
