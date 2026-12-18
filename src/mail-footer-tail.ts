import { sourceLines } from "./conventions.ts";
import { disclaimerStart } from "./mail-disclaimer.ts";
import { registerCorrection } from "./mail-footer-safety.ts";
import type { MailSection, ParseOptions } from "./parse-sections.ts";
import { rowObjection } from "./signature-evidence.ts";
import {
  addressWord,
  cancelWord,
  correctionWord as correction,
  endsWithLegalForm as legalForm,
  eventWord as event,
  isDialWord,
  isSeatRow,
  isSocialHeading,
  linkPrompt,
  namesPolicyPage as terms,
  newsletterWord as newsletter,
  officerNamesStart,
  opensAttention,
  opensPolicyLink,
  opensWithRegister as registerLabel,
  registerNumberRow as registerNumber,
  relocationWord,
} from "./signature-lexicon.ts";
import { plainLine } from "./thread.ts";

const rule = /^\\?[-_=─━═—–]{3,}$/u;

const imageRow = /^(?:\[?!\[[^\]]*\]\([^)]+\)(?:\]\([^)]+\))?\s*)+$/u;

const nameToken = /^(?:\p{Lu}[\p{L}.'’-]*|\(\p{Lu}+\)|von|van|de|und|and)$/u;

const date = /\b\d{1,2}[./]?(?:\s*\p{L}+\s*|[./-])\d{4}\b/u;

const phone = /^(?<label>[\p{L}]+)[:. ]+\+?[\d ()/-]{6,}$/u;

const officerPeople = (plain: string, continuation: boolean) => {
  const start = officerNamesStart(plain);

  if (start !== -1) {
    return plain.slice(start).trim();
  }

  return continuation && /\s/u.test(plain) && !rowObjection(plain)
    ? plain
    : undefined;
};

const legalSignal = (plain: string, continuation: boolean) => {
  if (registerLabel.test(plain) && registerNumber.test(plain)) {
    return "register";
  }

  if (isSeatRow(plain)) {
    return "seat";
  }

  if (legalForm.test(plain) && !/[?!]/u.test(plain)) {
    return "company";
  }

  const people = officerPeople(plain, continuation);

  if (
    people !== undefined &&
    people.length <= 240 &&
    people
      .split(/[ ,;·&/\s]+/u)
      .filter(Boolean)
      .every((token) => nameToken.test(token))
  ) {
    return "officer";
  }

  if (isDialWord(phone.exec(plain)?.groups?.label ?? "")) {
    return "contact";
  }
};

const campaignSignal = (raw: string, plain: string) => {
  const linked = raw.includes("](");

  if (linked && terms.test(plain) && opensPolicyLink.test(plain)) {
    return "terms";
  }

  if (
    linked &&
    (newsletter.test(plain) || (newsletter.test(raw) && linkPrompt.test(plain)))
  ) {
    return "newsletter";
  }

  if (isSocialHeading(plain)) {
    return "social";
  }

  if (event.test(plain) && date.test(plain) && !cancelWord.test(plain)) {
    return "event";
  }

  if (/^(?:\*\*|__).*?(?:\*\*|__)$/u.test(raw)) {
    if (opensAttention.test(plain)) {
      return "heading";
    }

    if (addressWord.test(plain) && /\d{4,5}/u.test(plain)) {
      return "address";
    }

    if (/\d/u.test(plain) && relocationWord.test(plain)) {
      return "detail";
    }
  }
};

const classifyRow = (raw: string, continuation: boolean) => {
  if (rule.test(raw)) {
    return "rule";
  }

  if (imageRow.test(raw)) {
    return "image";
  }

  const plain = plainLine(raw).trim();

  if (
    !plain ||
    plain.length > 450 ||
    /[?？]/u.test(plain) ||
    registerCorrection(plain) ||
    correction.test(plain)
  ) {
    return;
  }

  const objection = rowObjection(raw);

  if (
    objection === "question" ||
    objection === "postscript" ||
    objection === "request" ||
    objection === "first-person"
  ) {
    return;
  }

  return legalSignal(plain, continuation) ?? campaignSignal(raw, plain);
};

const supportedTail = (rows: string[]) => {
  const signals = new Set<string>();
  let previous = "";
  let continuing = false;

  for (const row of rows) {
    const kind = classifyRow(row, previous === "officer" && continuing);

    if (!kind) {
      return false;
    }

    previous = kind;
    continuing = /[,;·&]$/u.test(row);
    signals.add(kind);
  }

  const legal =
    signals.has("register") &&
    (signals.has("company") || signals.has("officer"));

  const campaign =
    signals.has("newsletter") &&
    (signals.has("image") || signals.has("social") || signals.has("event"));

  if (
    (signals.has("detail") || signals.has("heading")) &&
    !signals.has("address")
  ) {
    return false;
  }

  return legal || campaign;
};

const allowsFooter = (
  body: string,
  parts: MailSection[],
  start: number,
  options?: ParseOptions
) => {
  if (!options?.protectedLines?.length && !options?.canSplit) {
    return true;
  }

  const { lines, offsets } = sourceLines(body);
  const first = offsets.indexOf(start);

  if (
    first === -1 ||
    options.protectedLines?.some(
      ([begin, end]) => begin < lines.length && end > first
    )
  ) {
    return false;
  }

  if (!options.canSplit) {
    return true;
  }

  let part = 0;

  const kinds = offsets.map((offset) => {
    if (offset >= start) {
      return "signature";
    }

    while (parts[part].end <= offset) {
      part += 1;
    }

    return parts[part].type;
  });

  return options.canSplit(lines, kinds);
};

export const extendContactTail = (
  body: string,
  parts: MailSection[],
  options?: ParseOptions
) => {
  const first =
    parts.findLastIndex(
      (p) => p.type === "quote" || Boolean(p.quoted?.length)
    ) + 1;

  const anchor = parts.findIndex(
    (p, i) => i >= first && p.type === "signature"
  );

  if (anchor === -1) {
    return;
  }

  const start = parts.findIndex(
    (part, index) => index > anchor && part.type === "message"
  );

  const last = parts.at(-1);

  if (start === -1 || !last || last.end - parts[start].start > 6000) {
    return;
  }

  const tail = parts.slice(start);

  const rows = tail
    .flatMap((p) => p.value.split(/\r?\n/u))
    .flatMap((row) => (row.trim() ? [row.trim()] : []));

  if (
    !rows.length ||
    rows.length > 120 ||
    !supportedTail(rows) ||
    !allowsFooter(body, parts, parts[start].start, options)
  ) {
    return;
  }

  for (const part of tail) {
    if (part.type === "message") {
      part.type = "signature";
      part.signatureEvidence = "layout";
    }
  }
};

const lineStartAt = (body: string, at: number) => {
  let start = body.lastIndexOf("\n", at - 1) + 1;

  while (start > 0) {
    const end = start - 1;
    const previous = body.lastIndexOf("\n", end - 1) + 1;

    if (body.slice(previous, end).trim()) {
      break;
    }

    start = previous;
  }

  return start;
};

const disclaimerPart = (start: number, end: number, value: string) =>
  ({ type: "signature", start, end, value }) satisfies MailSection;

const noticePart = (start: number, end: number, value: string) =>
  ({
    type: "signature",
    signatureEvidence: "layout",
    start,
    end,
    value,
  }) satisfies MailSection;

export const foldDisclaimer = (
  body: string,
  parts: MailSection[],
  options?: ParseOptions
) => {
  const last = parts.at(-1);

  if (!last || last.type === "quote" || last.quoted?.length) {
    return;
  }

  const found = disclaimerStart(body, parts.at(-2)?.type === "quote");

  if (found === undefined) {
    return;
  }

  const { marker } = found;

  const noticeStart =
    found.start < marker ? lineStartAt(body, found.start) : marker;

  const start =
    found.start < marker &&
    noticeStart >= last.start &&
    allowsFooter(body, parts, noticeStart, options)
      ? noticeStart
      : marker;

  if (
    start < last.start ||
    !allowsFooter(body, parts, start, options) ||
    !/\S/u.test(body.slice(0, start)) ||
    /(?:^|\n)(?:```|~~~)/u.test(last.value)
  ) {
    return;
  }

  if (start === last.start && start === marker) {
    last.type = "signature";
    delete last.signatureEvidence;

    return;
  }

  const { end } = last;

  if (start > last.start) {
    last.end = start;
    last.value = body.slice(last.start, start);
  } else {
    parts.pop();
  }

  if (start < marker) {
    parts.push(noticePart(start, marker, body.slice(start, marker)));
  }

  parts.push(disclaimerPart(marker, end, body.slice(marker, end)));
};
