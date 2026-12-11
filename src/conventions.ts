import { roleMailbox } from "./mail-domain.ts";
import { lettersOf } from "./sender-words.ts";
import { comparable, plainLine } from "./thread.ts";

export const signatureDelimiter = /^\\?-\\?-[ \t]*$/u;

export const quoted = /^ {0,3}>/u;

// Webmail attributions that only differ by word order carry a time, which tells them apart from prose.
// The span before a connecting word stops at its first occurrence, so a row that never closes is read once.
export const attribution =
  /^(?:On .+ wrote:|Am .(?:(?! schrieb ).)* schrieb .+:|.(?:(?! schrieb am ).)* schrieb am .+:|Le .+ a écrit ?:|(?=.*\d:\d\d)(?:Am .(?:(?! hat ).)* hat .+ geschrieben|.(?:(?! hat am ).)* hat am .+ geschrieben|Op .(?:(?! schreef ).)* schreef .+|El .+ escribió|Il .+ ha scritto|Em .+ escreveu) ?:)$/iu;

// Outlook writes a header block instead of an attribution line and quotes without markers.
// A normalized header starts with one of these letters. Quote markers, whitespace,
// Markdown syntax and separators can precede or wrap it in the source.
const headerInitial = /^[adfov]/iu;
const formattedInitial = /^[\s\\*_>`[!=-]/u;

const headerFrom = /^(?:von|absender|from|de|da|van|od|fra|från)\s*:\s*\S/iu;

const headerDate =
  /^(?:gesendet(?: am)?|sent|date|datum|envoyé|enviado(?: el)?|enviada(?: em)?|fecha|data|inviato|verzonden|wysłano|odesláno|skickat|sendt)\s*:\s*\S/iu;

// "Absender" and "Gesendet am" also label authored forms, so with them only a
// date field that contains a digit marks a header.
const formLabel = /^(?:absender|gesendet am)\s*:/iu;

const datedField = (line: string, form: boolean) =>
  headerDate.test(line) &&
  (/\d/u.test(line) || !(form || formLabel.test(line)));

export const headerField =
  /^(?:von|absender|from|de|da|van|od|fra|från|an|bis|empfänger|to|à|a|para|aan|do|komu|till|til|cc|bcc|dw|kopie|gesendet(?: am)?|sent|date|datum|envoyé|enviado(?: el)?|enviada(?: em)?|fecha|data|inviato|verzonden|wysłano|odesláno|skickat|sendt|betreff|subject|objet|oggetto|asunto|assunto|onderwerp|temat|předmět|ämne|emne|wichtigkeit|importance)\s*:/iu;

const subjectLabel =
  "betreff|subject|objet|oggetto|asunto|assunto|onderwerp|temat|předmět|ämne|emne";

// Forward prefixes: WG (de), FW/FWD (en), TR (fr), I (it), RV/REENV (es),
// ENC (pt), DOORST (nl), PD (pl), VB (sv), VS (fi).
const forwardSubject = new RegExp(
  `^(?:${subjectLabel})\\s*:\\s*(?:wg|fw|fwd|tr|wtr|rv|reenv|i|enc|doorst|pd|vb|vs)\\s*:`,
  "iu"
);

const subjectField = new RegExp(`^(?:${subjectLabel})\\s*:`, "iu");

// Reply prefixes: RE (en, es, fr, it), AW/ANTWORT (de), ANTW (nl), SV (sv, da, no),
// ODP (pl), R/RIF (it), RES (pt), YNT (tr), VÁ (cs), ОТВ (ru). VS is left out: it
// also marks a forward.
const replyPrefix =
  /^\s*(?:re|aw|antw(?:ort)?|sv|odp|r|rif|res|ynt|vá|отв)\s*(?:(?:\[\d+\]|\(\d+\))\s*)?:/iu;

const forwardPrefix =
  /^\s*(?:wg|fw|fwd|tr|wtr|rv|reenv|i|enc|doorst|pd|vb|vs|vl)\s*(?:(?:\[\d+\]|\(\d+\))\s*)?:/iu;

/** Whether a message's own subject marks it as a reply or a forward. */
export const subjectKind = (subject: string | undefined) => {
  if (replyPrefix.test(subject ?? "")) {
    return "reply";
  }

  if (forwardPrefix.test(subject ?? "")) {
    return "forward";
  }
};

const forwardMarker =
  /forwarded message|weitergeleitete nachricht|anfang der weitergeleiteten|message transféré|message réexpédié|mensaje reenviado|messaggio inoltrato|mensagem encaminhada|mensagem reencaminhada|doorgestuurd bericht|wiadomość przekazana|przekazana wiadomość|przekazywanej wiadomości|vidarebefordrat meddelande|videresendt meddelelse/iu;

const originalMessage =
  "original message|ursprüngliche nachricht|originalnachricht|message d'origine|messaggio originale|mensaje original|mensagem original|oorspronkelijk bericht|původní zpráva|oryginalna wiadomość|ursprungligt meddelande|oprindelig meddelelse";

const originalBanner = new RegExp(
  `^-{2,}\\s*(?:${originalMessage})\\s*-{2,}$`,
  "iu"
);

const separator = new RegExp(
  `^(?:[-_*=]{3,}|-{2,}\\s*(?:${originalMessage})\\s*-{2,})$`,
  "iu"
);

// A forwarded-message heading on its own line: between dashes, or a short line that ends with
// a colon, as in "Begin forwarded message:".
const forwardBanner = (line: string) =>
  line.length <= 100 &&
  forwardMarker.test(line) &&
  (/^-{2,}.*-{2,}$/u.test(line) || /^[^.!?]{0,60}[:：]$/u.test(line));

/** The worded banner that a normalized line is: of an original or of a forwarded message. */
export const messageBanner = (line: string) => {
  if (originalBanner.test(line)) {
    return "original";
  }

  return forwardBanner(line) ? "forwarded" : undefined;
};

// A client wraps a long attribution after its date or mailbox. A sentence
// that ends before a lead-in such as "Er schrieb:" is authored.
export const wrappedAttribution = (first: string, second: string) =>
  Boolean(first) &&
  !/[.!?。]$/u.test(first) &&
  /\d|@/u.test(first) &&
  attribution.test(`${first} ${second}`);

export const isAttribution = (lines: string[], i: number) =>
  i < lines.length &&
  (attribution.test(plainLine(lines[i])) ||
    (i > 0 &&
      wrappedAttribution(plainLine(lines[i - 1]), plainLine(lines[i]))));

const datedLeadPrefix =
  /^(?:[\p{L}]{2,4}\.?,\s+)?(?:\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}年\d{1,2}月\d{1,2}日(?:\s*[（(][月火水木金土日][）)])?)(?:,\s*|T|\s+)\d{1,2}:\d{2}(?::\d{2})?(?:\s?(?:[AaPp]\.?[Mm]\.?|[Uu]hr))?(?:\s*\(?(?:[A-Z]{2,5}|GMT[+-]\d{1,2}(?::?\d{2})?|[+-]\d{4})\)?)?(?:,\s*|\s+)/u;

const trailingMailboxColon =
  /(?:<|&lt;)(?<local>[^\s<>@]+)@[^\s<>@.]+\.[^\s<>@]+(?:>|&gt;)\s*[:：]$/u;

const attributionParticle =
  /^(?:von|van|vom|zu|zur|de|del|della|der|den|des|di|da|dos|das|du|la|le|los|las|bin|ibn|al|el|ten|ter|&)$/iu;

// An imperative with a person's name ("Call Alice") can otherwise look like
// that sender even when the mailbox agrees with its last word.
const addressedRequest = /^(?:call|contact|email|send|please|bitte)\s/iu;

const isAttributionName = (name: string) =>
  !addressedRequest.test(name) &&
  name
    .split(/\s+/u)
    .every(
      (word, index) =>
        (index > 0 && attributionParticle.test(word)) ||
        /^[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'·.-]*,?$/u.test(word)
    );

// Compare whole name tokens or initials, never substrings or the organization.
// A shared mailbox like team@ cannot vouch for a name ending in "Team".
const matchesLocalPart = (name: string, local: string) => {
  const words = lettersOf(name);
  const [first] = words;
  const last = words.at(-1);
  const mailbox: readonly string[] = lettersOf(local.split("+")[0]);
  const key = mailbox.join("");

  if (!key || !first || !last || roleMailbox.test(key)) {
    return false;
  }

  return (
    mailbox.includes(first) ||
    mailbox.includes(last) ||
    key === words.map((word) => word[0]).join("") ||
    key === first[0] + last[0] ||
    key === first[0] + last ||
    key === first + last[0] ||
    key === first + last
  );
};

// The whole line must be a dated sender and mailbox. A single quoted excerpt
// can follow a typed label too, so require either a nested reply marker or a
// mailbox that corroborates the name when there is no second quoted line.
export const datedMailboxAttribution = (
  line: string,
  firstQuoted: string,
  multiple: boolean
) => {
  if (line.length > 320) {
    return false;
  }

  const prefix = datedLeadPrefix.exec(line);
  const tail = trailingMailboxColon.exec(line);

  if (!prefix || !tail?.groups || prefix[0].length > tail.index) {
    return false;
  }

  const raw = line.slice(prefix[0].length, tail.index).trim();

  const who =
    raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1).trim() : raw;

  if (who && !isAttributionName(who)) {
    return false;
  }

  if (multiple || matchesLocalPart(who, tail.groups.local)) {
    return true;
  }

  const nested = plainLine(firstQuoted);

  return attribution.test(nested) || headerFrom.test(nested);
};

/** A rule, an original-message banner or a signature delimiter, which can open a header block. */
export const isHeaderRule = (line: string) =>
  separator.test(plainLine(line)) || signatureDelimiter.test(line);

const outlookFrom = (lines: string[], i: number) => {
  const raw = lines[i];

  if (
    !formattedInitial.test(raw) &&
    !(headerInitial.test(raw) && raw.includes(":"))
  ) {
    return;
  }

  const normalized = plainLine(raw);
  let from = i;

  if (separator.test(normalized) || signatureDelimiter.test(raw)) {
    from += 1;

    while (from < lines.length && !lines[from].trim()) {
      from += 1;
    }
  }

  if (
    from < lines.length &&
    headerFrom.test(from === i ? normalized : plainLine(lines[from]))
  ) {
    return from;
  }
};

export type HeaderFieldKind =
  | "cc"
  | "date"
  | "from"
  | "other"
  | "subject"
  | "to";

/** One field of a header block: its first row and the row after its last one. */
export interface HeaderFieldRows {
  kind: HeaderFieldKind;
  line: number;
  end: number;
}

const headerTo = /^(?:an|bis|empfänger|to|à|a|para|aan|do|komu|till|til)\s*:/iu;

const headerCopy = /^(?:cc|dw|kopie)\s*:/iu;

const fieldKind = (line: string): HeaderFieldKind => {
  if (headerFrom.test(line)) {
    return "from";
  }

  if (subjectField.test(line)) {
    return "subject";
  }

  if (headerDate.test(line)) {
    return "date";
  }

  if (headerTo.test(line)) {
    return "to";
  }

  return headerCopy.test(line) ? "cc" : "other";
};

const headerWindow = 8;

/** The Outlook header block starting at `i`, unless it introduces a forwarded message. */
export const outlookHeader = (lines: string[], i: number) => {
  const from = outlookFrom(lines, i);

  if (from === undefined) {
    return null;
  }

  let end = from;
  let dated = false;
  const sender = plainLine(lines[from]);
  const form = formLabel.test(sender);
  // A mail header follows a separator or names a mailbox or a subject.
  // "Von: Hamburg, An: Berlin, Datum: 12.05." is a form the author filled in.
  let mail = from !== i || sender.includes("@");

  for (let k = from + 1; k < Math.min(lines.length, from + 8); k += 1) {
    const line = plainLine(lines[k]);

    if (!line) {
      continue;
    }

    if (!headerField.test(line)) {
      break;
    }

    if (forwardSubject.test(line)) {
      return null;
    }

    dated ||= datedField(line, form);
    mail ||= subjectField.test(line);
    end = k;
  }

  const before = lines
    .slice(Math.max(0, i - 3), i)
    .map(plainLine)
    .join(" ");

  return dated && mail && !forwardMarker.test(before)
    ? { end, start: i }
    : null;
};

// Without quote markers, only a time together with the quoted sender's mailbox
// tells a webmail attribution apart from an authored lead-in such as
// "Am 12.03.2025 um 14:30 schrieb mir Ihr Kollege, dass …:".
const webmailStamp = (line: string) =>
  /\d:\d\d/u.test(line) && /\S@\S/u.test(line);

/** An unquoted attribution with a timestamp, on one line or wrapped onto a second. */
export const datedAttribution = (lines: string[], i: number) => {
  if (quoted.test(lines[i]) || !lines[i].trim()) {
    return null;
  }

  const line = plainLine(lines[i]);

  if (webmailStamp(line) && attribution.test(line)) {
    return { end: i, start: i };
  }

  const second = plainLine(lines[i + 1] ?? "");
  const wrapped = `${line} ${second}`;

  return lines[i + 1]?.trim() &&
    !quoted.test(lines[i + 1]) &&
    webmailStamp(wrapped) &&
    wrappedAttribution(line, second)
    ? { end: i + 1, start: i }
    : null;
};

const historyLine = (lines: string[], i: number) =>
  Boolean(lines[i]?.trim()) &&
  (quoted.test(lines[i]) ||
    isAttribution(lines, i) ||
    outlookHeader(lines, i) !== null);

export const sourceLines = (source: string) => {
  const lines: string[] = [];
  const offsets = [0];
  let position = 0;

  const endings = /\r\n|[\r\n]/gu;

  for (let match = endings.exec(source); match; match = endings.exec(source)) {
    lines.push(source.slice(position, match.index));
    position = match.index + match[0].length;
    offsets.push(position);
  }

  lines.push(source.slice(position));

  return { lines, offsets };
};

/** Accepts an empty suffix or one that begins with a quotation history marker. */
export const startsWithHistory = (text: string) => {
  let start = text.search(/\S/u);

  if (start === -1) {
    return true;
  }

  while (start > 0 && text[start - 1] !== "\n" && text[start - 1] !== "\r") {
    start -= 1;
  }

  const lines: string[] = [];
  const lineEnding = /\r\n|[\r\n]/gu;
  lineEnding.lastIndex = start;

  while (lines.length < 11) {
    const end = lineEnding.exec(text);
    lines.push(text.slice(start, end?.index ?? text.length));

    if (!end) {
      break;
    }

    start = lineEnding.lastIndex;
  }

  return (
    historyLine(lines, 0) ||
    isAttribution(lines, 1) ||
    separator.test(plainLine(lines[0]))
  );
};

/** Gmail writes the separator before its signature container, which carries its own. */
export const duplicateSignatureSeparator =
  /(?<=^|[\r\n])\\?-\\?-[ \t]*(?:\r\n|[\r\n])[ \t\r\n]*(?<=[\r\n])(?=\\?-\\?-[ \t]*[\r\n])/gu;

export const singleSignatureSeparator = (text: string) =>
  text.replaceAll(duplicateSignatureSeparator, "");

/** Inserts the signature separator a client marked only in its HTML alternative. */
export const markTextSignature = (text: string, signature: string) => {
  const { lines, offsets } = sourceLines(text);

  const first = comparable(
    signature.split(/\r\n|[\r\n]/u).find((line) => comparable(line)) ?? ""
  );

  if (first.length < 3 || lines.some((line) => /^-- ?$/u.test(line))) {
    return text;
  }

  let end = lines.findIndex((_, i) => historyLine(lines, i));
  end = end === -1 ? lines.length : end;

  for (let i = end - 1; i > 0; i -= 1) {
    if (comparable(lines[i]) === first) {
      const at = offsets[i];
      const newline = text.slice(offsets[i - 1] + lines[i - 1].length, at);

      return `${text.slice(0, at)}-- ${newline}${text.slice(at)}`;
    }
  }

  return text;
};

export const quotedContentLines = (quote: string) => {
  const lines = quote.split(/\r\n|[\r\n]/u);

  return lines
    .filter(
      (line, i) =>
        !isAttribution(lines, i) &&
        !isAttribution(lines, i + 1) &&
        !headerField.test(plainLine(line)) &&
        !separator.test(plainLine(line))
    )
    .map(plainLine)
    .filter(Boolean);
};

const pastedField = /^(?<label>\p{L}[\p{L}\p{M} .-]{0,24}?)\s?[:：]\s*\S/u;
const timestamp = /\d:\d\d|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2}/u;
const anyMailbox = /\S@[^\s@]+\.\S/u;

// Header rows are short; a long recipient list is cut, which keeps every test on it linear.
const maxHeaderRow = 400;

const nextRows = (lines: readonly string[], from: number, count: number) => {
  const rows: string[] = [];

  for (let k = from; k < lines.length && rows.length < count; k += 1) {
    const row = plainLine(lines[k].slice(0, maxHeaderRow));

    if (row) {
      rows.push(row);
    }
  }

  return rows;
};

// Three or more `Label: value` rows naming a mailbox and a time: a mail header in any
// client language, as opposed to a filled-in form.
const isHeaderBlock = (rows: readonly string[]) => {
  let fields = 0;

  for (const row of rows) {
    const label = pastedField.exec(row)?.groups?.label;

    if (!label || label.trim().split(/\s+/u).length > 3) {
      break;
    }

    fields += 1;
  }

  const block = rows.slice(0, fields).join(" ");

  return fields >= 3 && anyMailbox.test(block) && timestamp.test(block);
};

const forwardHeader = (rows: readonly string[]) =>
  rows.some((row) => forwardSubject.test(row));

// A dated attribution with a mailbox, followed by quoted lines.
const pastedAttribution = (
  lines: readonly string[],
  i: number,
  line: string
) => {
  if (
    !(
      /[:：]$/u.test(line) &&
      line.split(/\s+/u).length <= 30 &&
      /\d:\d\d|\d{4}/u.test(line) &&
      anyMailbox.test(line)
    )
  ) {
    return false;
  }

  let next = i + 1;

  while (next < lines.length && !lines[next].trim()) {
    next += 1;
  }

  return next < lines.length && quoted.test(lines[next]);
};

/**
 * A message pasted or forwarded into authored text, starting at line `i`: a forwarded-message
 * banner, a mail header block or an attribution with a time and a mailbox above a quote.
 * Forwards are content, and a pasted reply header ends the authored text above it.
 */
export const pastedMessage = (lines: readonly string[], i: number) => {
  if (lines[i].length > 400) {
    return;
  }

  const line = plainLine(lines[i]);

  if (!line || line.length > 160) {
    return;
  }

  if (forwardMarker.test(line)) {
    return "forward";
  }

  // The rule above a header is a separator or the two hyphens of a signature delimiter.
  const ruled = separator.test(line) || signatureDelimiter.test(lines[i]);

  // Every header row and every attribution has a colon; most authored lines can stop here.
  if (!(ruled || /[:：]/u.test(line))) {
    return;
  }

  const rows = nextRows(lines, ruled ? i + 1 : i, 8);

  if (headerFrom.test(rows[0] ?? "") || isHeaderBlock(rows)) {
    const fields = rows.filter((row) => headerField.test(row)).length;

    if (forwardHeader(rows)) {
      return "forward";
    }

    const block = rows.join(" ");

    return isHeaderBlock(rows) ||
      (fields >= 3 && anyMailbox.test(block) && /\d/u.test(block))
      ? "reply"
      : undefined;
  }

  return pastedAttribution(lines, i, line) ? "reply" : undefined;
};

const listEnd = /[;,]$/u;
const maxRecipientRows = 8;

// A recipient list wraps onto rows that hold a mailbox or follow a row ending with a separator.
const continuesRecipients = (
  field: HeaderFieldRows | undefined,
  row: string,
  above: string
): field is HeaderFieldRows =>
  field !== undefined &&
  (field.kind === "to" || field.kind === "cc") &&
  field.end - field.line <= maxRecipientRows &&
  (row.includes("@") || listEnd.test(row) || listEnd.test(above));

const nextRow = (lines: readonly string[], from: number, limit: number) => {
  let row = from;

  while (row < limit && !plainLine(lines[row])) {
    row += 1;
  }

  return row;
};

// The field rows of a header block from line `first` on, with the last row of the block.
const fieldRows = (lines: readonly string[], first: number, limit: number) => {
  const fields: HeaderFieldRows[] = [];
  let end = first;
  let window = first + headerWindow;
  let above = "";

  for (let k = first; k < Math.min(limit, window); k += 1) {
    const row = plainLine(lines[k].slice(0, maxHeaderRow));

    if (!row) {
      // A header with a blank line between its rows is as long as one without.
      window += above ? 1 : 0;
      above = "";
      continue;
    }

    const last = fields.at(-1);

    if (headerField.test(row)) {
      const kind = fieldKind(row);

      // A second sender row starts the next header.
      if (kind === "from" && fields.some((field) => field.kind === "from")) {
        break;
      }

      fields.push({ end: k + 1, kind, line: k });
    } else if (above && continuesRecipients(last, row, above)) {
      last.end = k + 1;
      window += 1;
    } else {
      break;
    }

    end = k;
    above = row;
  }

  return { end, fields };
};

// A rule of characters that also mark formatting, which `plainLine` therefore drops.
export const formattingRule = /^[\s>]*[_*]{3,}\s*$/u;

/**
 * A mail header block inside reply history, starting at line `i` and ending before `limit`.
 * It is read to split history into its mails only, so it is wider than `outlookHeader`: the
 * fields can stand in any order, a forward subject and a forwarded-message banner are part of
 * the block, and a recipient list can wrap. `end` is the last row of the block.
 */
export const quotedHeader = (
  lines: readonly string[],
  i: number,
  limit = lines.length
) => {
  const opening = plainLine(lines[i].slice(0, maxHeaderRow));

  const ruled = isHeaderRule(lines[i]) || formattingRule.test(lines[i]);
  const banner = messageBanner(opening) ?? (ruled ? "rule" : undefined);

  if (!(banner || opening.includes(":"))) {
    return null;
  }

  const first = banner ? nextRow(lines, i + 1, limit) : i;
  const { end, fields } = fieldRows(lines, first, limit);
  const sender = fields.find((field) => field.kind === "from");

  if (!sender) {
    return null;
  }

  const from = plainLine(lines[sender.line]);
  const form = formLabel.test(from);

  const dated = fields.some(
    (field) =>
      field.kind === "date" && datedField(plainLine(lines[field.line]), form)
  );

  // As for `outlookHeader`: a mail header follows a banner or a rule, or names a mailbox or a
  // subject. A filled-in form does neither.
  const mail =
    banner !== undefined ||
    from.includes("@") ||
    fields.some((field) => field.kind === "subject");

  return dated && mail ? { banner, end, fields, start: i } : null;
};
