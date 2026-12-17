import { sourceLines } from "./conventions.ts";
import { disclaimerStart } from "./mail-disclaimer.ts";
import { registerCorrection, registerNumber } from "./mail-footer-safety.ts";
import type { MailSection, ParseOptions } from "./parse-sections.ts";
import { rowObjection } from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";

const rule = /^\\?[-_=─━═—–]{3,}$/u;

const imageRow = /^(?:\[?!\[[^\]]*\]\([^)]+\)(?:\]\([^)]+\))?\s*)+$/u;

const correction =
  /(?:^|[^\p{L}])(?:korrigier|änder|berichtig|aktualisier|prüfen|bestätigen|falsch|fehlerhaft|stimmt nicht|nicht korrekt|incorrect|wrong|correct|change|update|confirm|check)\p{L}*/iu;

const legalForm = /\b(?:GmbH|AG|KG|OHG|UG|Ltd|LLC|Inc|PLC|BV|SARL)\.?$/iu;

const registerLabel =
  /^(?:Kommanditgesellschaft|Amtsgericht|Registergericht|Handelsregister|Sitz|Registered office|Company number|HR\s*[AB])\b/iu;

const officer =
  /^(?:Geschäftsführ(?:er(?:in)?|ung)|Vorstand|Managing Directors?|Directors?|Represented by|Vertreten durch)\s*:/iu;

const nameToken = /^(?:\p{Lu}[\p{L}.'’-]*|\(\p{Lu}+\)|von|van|de|und|and)$/u;

const newsletter = /\b(?:newsletter|mailing list|subscribe|abonnieren)\b/iu;

const social =
  /^(?:besuchen sie uns|folgen sie uns|find us|follow us)\b.{0,50}:$/iu;

const terms =
  /(?:bedingungen|Datenschutz|privacy policy|terms (?:and|&) conditions|impressum)/iu;

const event =
  /\b(?:kongress|tagung|messe|webinar|konferenz|veranstaltung|findet|conference|event|save the date)\b/iu;

const eventChange =
  /\b(?:nicht|kein\w*|entfällt|abgesagt|verschoben|stattdessen|not|cancelled|canceled|postponed|rescheduled)\b/iu;

const date = /\b\d{1,2}[./]?(?:\s*\p{L}+\s*|[./-])\d{4}\b/u;

const phone =
  /^(?:tel(?:efon)?|phone|mobile?|fax|fon|durchwahl)[:. ]+\+?[\d ()/-]{6,}$/iu;

const legalSignal = (plain: string, continuation: boolean) => {
  if (registerLabel.test(plain) && registerNumber.test(plain)) {
    return "register";
  }

  if (/^(?:Sitz|Registered office)[: ]+\p{Lu}[\p{L} .'-]*$/u.test(plain)) {
    return "seat";
  }

  if (legalForm.test(plain) && !/[?!]/u.test(plain)) {
    return "company";
  }

  if (
    officer.test(plain) ||
    (continuation && /\s/u.test(plain) && !rowObjection(plain))
  ) {
    const people = plain.replace(officer, "").trim();

    if (
      people.length <= 240 &&
      people
        .split(/[ ,;·&/\s]+/u)
        .filter(Boolean)
        .every((token) => nameToken.test(token))
    ) {
      return "officer";
    }
  }

  if (phone.test(plain)) {
    return "contact";
  }
};

const campaignSignal = (raw: string, plain: string) => {
  const linked = raw.includes("](");

  if (
    linked &&
    terms.test(plain) &&
    /^(?:Bitte beachten|Please refer|Datenschutz|Privacy|Terms|AGB)/iu.test(
      plain
    )
  ) {
    return "terms";
  }

  if (
    linked &&
    (newsletter.test(plain) ||
      (newsletter.test(raw) &&
        /\b(?:hier|finden|lesen|read|subscribe)\b/iu.test(plain)))
  ) {
    return "newsletter";
  }

  if (social.test(plain)) {
    return "social";
  }

  if (event.test(plain) && date.test(plain) && !eventChange.test(plain)) {
    return "event";
  }

  if (/^(?:\*\*|__).*?(?:\*\*|__)$/u.test(raw)) {
    if (/^(?:Achtung|Hinweis|Wichtig|Notice|Important)\b/iu.test(plain)) {
      return "heading";
    }

    if (
      /(?:anschrift|adresse|address)/iu.test(plain) &&
      /\d{4,5}/u.test(plain)
    ) {
      return "address";
    }

    if (
      /\d/u.test(plain) &&
      /\b(?:seit|ab|standort|umzug|erreichbar|ist|located|moved)\b/iu.test(
        plain
      )
    ) {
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

export const foldDisclaimer = (
  body: string,
  parts: MailSection[],
  options?: ParseOptions
) => {
  const last = parts.at(-1);

  if (!last || last.type === "quote" || last.quoted?.length) {
    return;
  }

  const start = disclaimerStart(body, parts.at(-2)?.type === "quote");

  if (
    start === undefined ||
    start < last.start ||
    !allowsFooter(body, parts, start, options) ||
    !/\S/u.test(body.slice(0, start)) ||
    /(?:^|\n)(?:```|~~~)/u.test(last.value)
  ) {
    return;
  }

  if (start === last.start) {
    last.type = "signature";
    delete last.signatureEvidence;

    return;
  }

  const { end } = last;
  last.end = start;
  last.value = body.slice(last.start, start);
  parts.push({ type: "signature", start, end, value: body.slice(start, end) });
};
