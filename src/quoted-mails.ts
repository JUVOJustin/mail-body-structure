import { canonicalAddress } from "./contact-key.ts";
import {
  attribution,
  datedMailboxAttribution,
  formattingRule,
  messageBanner,
  quotedHeader,
  wrappedAttribution,
} from "./conventions.ts";
import type { HeaderFieldRows } from "./conventions.ts";
import { plainLine } from "./thread.ts";

/** The deepest level of quoted mails that is split by default, and the most a caller can ask for. */
export const defaultHistoryDepth = 8;
export const maxHistoryDepth = 32;

/** Quoted mails that one body is split into. What follows stays unsplit history. */
export const maxQuotedMails = 32;

export interface QuotedSender {
  name?: string;
  mailbox?: string;
}

/** What introduces a quoted mail, as the splitter reads it. */
export interface SplitHeader {
  format: "attribution" | "banner" | "header";
  from?: QuotedSender;
  date?: string;
  to?: string;
  cc?: string;
  subject?: string;
}

/** A line range of a quoted mail: its own lines, or the history it quotes in turn. */
export type SplitPart =
  | { type: "own"; start: number; end: number }
  | { type: "quote"; start: number; end: number; mails?: SplitMail[] };

/** One quoted mail as half-open line ranges of the body. */
export interface SplitMail {
  start: number;
  end: number;
  /** The first row of the header. Blank lines can stand between `start` and it. */
  headerStart?: number;
  /** The first line below the header, or `start` without one. */
  bodyStart: number;
  header?: SplitHeader;
  continues?: true;
  /** Quote markers in front of the mail's own lines. */
  quoteDepth: number;
  /** The sender that the mail is read with: its header's, or that of the mail it continues. */
  sender?: QuotedSender;
  /** The lines from `bodyStart` on, in order and without gaps. */
  parts: SplitPart[];
}

const marker = /^ {0,3}(?:> ?)+/u;

const depthOf = (line: string) => {
  const found = marker.exec(line)?.[0];

  return found ? found.split(">").length - 1 : 0;
};

/** A line without the quote markers of a mail that is quoted `depth` levels deep. */
export const withoutMarkers = (line: string, depth: number) => {
  if (!depth || !line.includes(">")) {
    return line;
  }

  const rest = line.replace(new RegExp(`^ {0,3}(?:> ?){0,${depth}}`, "u"), "");

  // What is left of a line that holds nothing but markers is no text.
  return plainLine(rest) ? rest : "";
};

const mailbox = /[\p{L}\p{M}\d._%+'-]+@[\p{L}\p{M}\d.-]+\.\p{L}[\p{L}\p{M}]+/u;
const mailboxes = new RegExp(mailbox.source, "gu");
const emptyBrackets = /\[\s*\]|\(\s*\)/gu;
const maxName = 80;

// A sender field or an attribution is a short row. The patterns below look for a mailbox from
// every character on, so a longer value is not read at all: it names no sender.
const maxSenderText = 400;

// Quotation marks around the whole name, as in `"Ward, Pip" <pip@harbor.example>`.
const quotedName = /^["„“”«»](?<inner>[^"„“”«»]*)["„“”«»]$/u;

/** The sender that a header value or an attribution names: a name, a mailbox or both. */
const senderOf = (raw: string, text: string): QuotedSender | undefined => {
  if (text.length > maxSenderText) {
    return;
  }

  // The row as written holds markers and formatting as well, so it may be a little longer.
  const written = raw.length > 2 * maxSenderText ? "" : raw;

  // Without an at sign there is no mailbox to look for.
  const address =
    (text.includes("@") ? mailbox.exec(text)?.[0] : undefined) ??
    (written.includes("@") ? mailbox.exec(written)?.[0] : undefined);

  const found = address ? canonicalAddress(address) : undefined;

  const bare = (text.includes("@") ? text.replaceAll(mailboxes, "") : text)
    .replaceAll(/mailto:|&(?:lt|gt);|[<>]/giu, " ")
    .replaceAll(emptyBrackets, " ")
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/^[\s,;:'‚‘’-]+|[\s,;:'‚‘’-]+$/gu, "");

  // Marks inside the name stay as written: `Pip "The Crane" Ward`.
  const name = (quotedName.exec(bare)?.groups?.inner ?? bare).trim();

  const sender: QuotedSender = {};

  if (/\p{L}{2}/u.test(name) && name.length <= maxName) {
    sender.name = name;
  }

  if (found) {
    sender.mailbox = found;
  }

  return sender.name || sender.mailbox ? sender : undefined;
};

const label = /^[^:：]*[:：]\s*/u;

// A field value as written: without its label, formatting and the hard break that ends a row.
const fieldValue = (lines: readonly string[], field: HeaderFieldRows) =>
  lines
    .slice(field.line, field.end)
    .map((line, k) => {
      const row = plainLine(line).replace(/\\$/u, "").trim();

      return k ? row : row.replace(label, "");
    })
    .join(" ")
    .trim();

const headerOf = (
  lines: readonly string[],
  fields: readonly HeaderFieldRows[]
): SplitHeader => {
  const header: SplitHeader = { format: "header" };

  for (const field of fields) {
    const value = fieldValue(lines, field);

    if (field.kind === "from") {
      header.from ??= senderOf(
        lines.slice(field.line, field.end).join(" "),
        value
      );
    } else if (field.kind !== "other" && value) {
      header[field.kind] ??= value;
    }
  }

  return header;
};

// The wordings of `attribution` with the sender and the date that they hold.
const attributionWordings = [
  /^(?<who>.+?) schrieb am (?<date>.+)$/iu,
  /^(?<who>.+?) hat am (?<date>.+?) (?:folgendes )?geschrieben$/iu,
  /^Am (?<date>.+?) schrieb (?<who>.+)$/iu,
  /^Am (?<date>.+?) hat (?<who>.+?) (?:folgendes )?geschrieben$/iu,
  /^Op (?<date>.+?) schreef (?<who>.+)$/iu,
];

const datedWording =
  /^(?:On|Le|El|Il(?: giorno)?|Em) (?<rest>.+?) ?(?:wrote|a écrit|escribió|ha scritto|escreveu)$/iu;

// The end of a date or a time, with the time zone and the punctuation after it. It starts
// at the front of a number, so a long number is read once.
const stampEnd =
  /(?<![\d:./-])(?<number>\d[\d:./-]*)(?<cjk>[年月日])?(?:\([月火水木金土日]\))?(?<clock>\s?(?:[AaPp]\.?[Mm]\.?|[Uu]hr|h)\b)?(?:\s*\(?(?:[A-Z]{2,5}|[+-]\d{4})\)?)?(?<mark>[,;])?\s+(?=\D)/gu;

// A number of a date or a time: a year, digits with a separator between them, a time of day,
// a CJK date unit, or a number that a comma ends. The number in "Harbor 24 GmbH" is none.
const stamps = (groups: Record<string, string | undefined>) =>
  groups.clock !== undefined ||
  groups.cjk !== undefined ||
  groups.mark !== undefined ||
  /^\d{4}$|\d[:./-]\d/u.test(groups.number ?? "");

// In these wordings the sender follows the date. Without a digit, a comma separates the two.
const afterDate = (rest: string) => {
  let split = -1;

  for (const match of rest.matchAll(stampEnd)) {
    if (match.groups && stamps(match.groups)) {
      split = match.index + match[0].length;
    }
  }

  const stamped = split !== -1;

  if (!stamped) {
    split = rest.lastIndexOf(",") + 1;
  }

  return {
    date: rest.slice(0, split).replace(/[\s,;]+$/u, ""),
    stamped,
    who: rest.slice(split),
  };
};

const attributionOf = (raw: string, text: string): SplitHeader => {
  const line = text.replace(/\s*[:：]$/u, "");
  let found: { date?: string; who?: string } | undefined;

  for (const wording of attributionWordings) {
    found ??= wording.exec(line)?.groups;
  }

  const rest = datedWording.exec(line)?.groups?.rest;

  if (!found && rest) {
    found = afterDate(rest);
  }

  const header: SplitHeader = { format: "attribution" };
  const from = found?.who ? senderOf(raw, found.who) : undefined;

  if (from) {
    header.from = from;
  }

  if (found?.date && /\d/u.test(found.date)) {
    header.date = found.date;
  }

  return header;
};

interface Mark {
  /** The line below the boundary's last row. */
  end: number;
  contentDepth: number;
  header: SplitHeader;
}

interface Open {
  contentDepth: number;
  /** Absent for history beyond a cap, which is kept as one range. */
  mail?: SplitMail;
  part?: SplitPart;
}

/** The mails that stayed open at the end of a history section, outermost first. */
type Carry = readonly { contentDepth: number; sender?: QuotedSender }[];

const maxBannerGap = 3;
const maxAttributionRow = 400;

const maxSenderWords = 6;

// Words between the parts of a name, which stand after its first word: "Ada van der Lind",
// "Luc de La Fontaine", "Harbor Sales and Service", "Harbor GmbH & Co. KG".
const nameParticle =
  /^(?:von|van|vom|zu|zur|de|del|della|der|den|des|di|da|dos|das|du|la|le|los|las|bin|ibn|al|el|ten|ter|and|und|et|e|y|via|of|&)$/iu;

// Common articles and pronouns start no name and stand in none, with a capital letter or
// without: "The customer", "Der Kunde", "Mir", "Su Abogado", "Quelqu'un".
const functionWord = new RegExp(
  `^(?:${[
    // English
    "the|this|that|these|those|me|us|my|our|we|you|your|he|she|they|his|her|its|their",
    "someone|somebody|anyone|anybody|everyone|everybody|nobody",
    // German
    "der|die|das|dem|ein|eine|einen|einem|einer|mir|mich|uns|wir|ich|ihr|ihre|ihrem",
    "ihren|sie|er|unser|unsere|unserem|mein|meine|dein|deine|sein|seine|dieser|diese",
    "dieses|jemand|niemand|jeder|jede|alle|man|folgendes",
    // French
    "les|un|une|nous|moi|vous|notre|votre|nos|vos|ce|cet|cette|ces|son|sa|ses|leur",
    "leurs|il|elle|ils|elles|quelqu['’]un|personne",
    // Spanish
    "yo|lo|su|sus|este|esta|estos|estas|ese|esa|usted|ustedes|alguien|nadie|nuestro",
    "nuestra",
    // Italian
    "il|gli|noi|lei|lui|loro|questo|questa|questi|queste|quello|quella|qualcuno",
    "nessuno|suo|sua|nostro|nostra",
  ].join("|")})$`,
  "iu"
);

// Words that are an article or a pronoun in one language and a name in another: "Le Van
// Thanh", "La Toya Jones", "An Nguyen", "El Harbor Team". With a capital letter they start a
// name of several words.
const nameOrArticle = /^(?:A|An|Le|La|El|Los|Las|Mon|Ma|Mi|Tu)$/u;

// A word in a script without letter case, as in "林小明" or "田中 太郎".
const caseless = (word: string) =>
  /\p{L}/u.test(word) && !/[\p{Lu}\p{Ll}\p{Lt}]/u.test(word);

const nameWord = (word: string, at: number, count: number) => {
  if (at > 0 && nameParticle.test(word)) {
    return true;
  }

  if (functionWord.test(word)) {
    return false;
  }

  if (nameOrArticle.test(word)) {
    return at === 0 && count > 1;
  }

  return /^\p{Lu}/u.test(word) || caseless(word);
};

// A name as people and companies write it: a few words without a digit, each with a capital
// letter first or in a script without case, apart from the particles inside it. A noun alone,
// as in "Support" or "Kunde", reads like one; a name in lower case does not.
const looksLikeName = (name: string) => {
  const words = name
    .replaceAll(/[(),|]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);

  return (
    words.length > 0 &&
    words.length <= maxSenderWords &&
    !/\d/u.test(name) &&
    words.every((word, at) => nameWord(word, at, words.length))
  );
};

// Without quoted lines below it, an attribution inside history needs a time and a sender: a
// mailbox, or a name. "On 12.03.2025 at 14:30 the system wrote:" and "Am Montag schrieb mir
// der Kunde um 14:30 Max Muster:" are sentences of the quoted mail.
const namesSender = (line: string, sender?: QuotedSender) =>
  /\d:\d\d/u.test(line) &&
  (sender?.mailbox !== undefined ||
    (sender?.name !== undefined && looksLikeName(sender.name)));

// Rows that the reply's own sections class as history, at the very start of a history section
// and directly above a quote block, introduce the mail in that block also in a wording that
// `attribution` does not know: Gmail writes "2026-03-02 10:00 Robin <robin@prism.example>:".
// They need a time of day, so that a typed line is no header. The sender follows the date: a
// mailbox, or a name that reads like one. Anything else there is left out, not guessed, as
// the word after the name in "pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):".
const leadHeader = (raw: string, text: string): SplitHeader | undefined => {
  const { date, stamped, who } = afterDate(text.replace(/\s*[:：]$/u, ""));

  if (!(stamped && /\d:\d\d/u.test(date))) {
    return;
  }

  const header: SplitHeader = { date, format: "attribution" };
  const sender = who ? senderOf(raw, who) : undefined;
  const named = sender?.name !== undefined && looksLikeName(sender.name);

  if (sender?.mailbox !== undefined) {
    header.from = named ? sender : { mailbox: sender.mailbox };
  } else if (sender && named) {
    header.from = sender;
  }

  // Without a sender, a day has to stand beside the time: "Kam gestern um 10:30:" is typed.
  return header.from || /\d{4}|\d[./-]\d/u.test(date) ? header : undefined;
};

const attributionRows = (first: string, second: string, third: string) => {
  if (/[:：]$/u.test(first) && attribution.test(first)) {
    return 1;
  }

  if (/[:：]$/u.test(second) && wrappedAttribution(first, second)) {
    return 2;
  }

  if (
    /[:：]$/u.test(third) &&
    wrappedAttribution(`${first} ${second}`, third)
  ) {
    return 3;
  }

  return 0;
};

const maxLeadRows = 3;

class SectionSplitter {
  readonly mails: SplitMail[] = [];
  count: number;
  private readonly lines: readonly string[];
  private readonly start: number;
  private readonly end: number;
  private readonly maxDepth: number;
  private readonly texts: string[];
  private readonly depths: number[];
  private readonly stack: Open[] = [];
  private readonly carry: Carry;
  /** Whether rows at the start of the section can introduce the quote block below them. */
  private readonly lead: boolean;
  /** Blank lines from here on belong to the mail that opens next. */
  private pending: number | undefined;

  constructor(
    lines: readonly string[],
    [start, end]: readonly [number, number],
    options: { carry: Carry; count: number; lead: boolean; maxDepth: number }
  ) {
    this.lines = lines;
    this.start = start;
    this.end = end;
    this.maxDepth = options.maxDepth;
    this.count = options.count;
    this.carry = options.carry;
    this.lead = options.lead;
    this.pending = start;
    this.texts = [];
    this.depths = [];

    for (let i = start; i < end; i += 1) {
      // A rule of underscores is a row of the mail, although its plain text is empty.
      this.texts.push(
        plainLine(lines[i]) || (formattingRule.test(lines[i]) ? "_" : "")
      );
      this.depths.push(depthOf(lines[i]));
    }
  }

  private text(i: number) {
    return i < this.end ? this.texts[i - this.start] : "";
  }

  private depth(i: number) {
    return this.depths[i - this.start];
  }

  private get top() {
    return this.stack.at(-1);
  }

  private get capped() {
    return this.count >= maxQuotedMails;
  }

  private append(i: number) {
    const { top } = this;

    if (!top) {
      return;
    }

    if (top.part) {
      top.part.end = i + 1;

      return;
    }

    const parts = top.mail?.parts;
    const last = parts?.at(-1);

    if (last?.type === "own" && last.end === i) {
      last.end = i + 1;
    } else {
      parts?.push({ end: i + 1, start: i, type: "own" });
    }
  }

  private flush(to: number) {
    if (this.pending !== undefined && this.top) {
      for (let k = this.pending; k < to; k += 1) {
        this.append(k);
      }

      this.pending = undefined;
    }
  }

  private close(at: number) {
    const closed = this.stack.pop();

    if (closed?.mail) {
      closed.mail.end = at;
    }

    const part = this.top?.mail?.parts.at(-1);

    if (part) {
      part.end = at;
    }
  }

  // A line that is quoted less deeply than a mail ends it. Once the count cap is reached, the
  // outermost mail stays open, so that everything below it remains inside it.
  private closeDeeper(depth: number, at: number, keep = 0) {
    const floor = Math.max(keep, this.capped ? 1 : 0);

    while (this.stack.length > floor && (this.top?.contentDepth ?? 0) > depth) {
      this.close(at);
    }
  }

  private open(
    start: number,
    contentDepth: number,
    mark?: Mark,
    carried?: Carry[number]
  ) {
    const parent = this.top?.mail;

    if (parent && (this.capped || this.stack.length >= this.maxDepth)) {
      const part: SplitPart = { end: start, start, type: "quote" };

      parent.parts.push(part);
      this.stack.push({ contentDepth, part });

      return;
    }

    const mail: SplitMail = {
      bodyStart: mark?.end ?? start,
      end: start,
      parts: [],
      quoteDepth: contentDepth,
      start,
    };

    if (mark) {
      mail.header = mark.header;
    }

    if (carried) {
      mail.continues = true;
    }

    const sender = mark?.header.from ?? carried?.sender;

    if (sender) {
      mail.sender = sender;
    }

    const last = parent?.parts.at(-1);

    if (last?.type === "quote" && last.mails && last.end === start) {
      last.mails.push(mail);
    } else if (parent) {
      parent.parts.push({ end: start, mails: [mail], start, type: "quote" });
    } else {
      this.mails.push(mail);
    }

    this.stack.push({ contentDepth, mail });
    this.count += 1;
  }

  private sameDepth(from: number, to: number, depth: number) {
    for (let k = from; k < to; k += 1) {
      if (this.text(k) && this.depth(k) !== depth) {
        return false;
      }
    }

    return true;
  }

  // An attribution on up to three rows of one quote level. Inside history it needs quoted lines
  // below it, or a time and a sender.
  private attributionAt(at: number, depth: number): Mark | undefined {
    // A row that is too long for an attribution is none, on any of its rows.
    const row = (k: number) => {
      const text = k < this.end && this.depth(k) === depth ? this.text(k) : "";

      return text.length > maxAttributionRow ? "" : text;
    };

    const first = this.text(at);

    if (first.length > maxAttributionRow) {
      return;
    }

    const second = row(at + 1);
    const rows = attributionRows(first, second, second ? row(at + 2) : "");

    if (!rows && !/[:：]$/u.test(first)) {
      return;
    }

    const end = at + (rows || 1);
    let below = end;

    while (below < this.end && !this.text(below)) {
      below += 1;
    }

    const quotedBelow = below < this.end && this.depth(below) > depth;

    if (
      !rows &&
      !(
        quotedBelow &&
        datedMailboxAttribution(
          first,
          this.lines[below],
          below + 1 < this.end && this.depth(below + 1) > depth
        )
      )
    ) {
      return;
    }

    const joined = this.texts
      .slice(at - this.start, end - this.start)
      .join(" ");

    // Without quoted lines below and without a time, the row is none; the sender is not read.
    if (!(quotedBelow || /\d:\d\d/u.test(joined))) {
      return;
    }

    const raw = this.lines.slice(at, end).join(" ");

    const header = rows ? attributionOf(raw, joined) : leadHeader(raw, joined);

    if (!header || !(quotedBelow || namesSender(joined, header.from))) {
      return;
    }

    return {
      contentDepth: quotedBelow ? this.depth(below) : depth,
      end,
      header,
    };
  }

  // The first rows of a history section, up to three that end with a colon, directly above
  // lines that are quoted more deeply. See `leadHeader`.
  private leadAt(at: number, depth: number): Mark | undefined {
    const closes = (k: number) => /[:：]$/u.test(this.text(k));
    const limit = Math.min(this.end, at + maxLeadRows);
    let end = at;

    while (
      end < limit &&
      !(end > at && closes(end - 1)) &&
      this.depth(end) === depth &&
      this.text(end) &&
      this.text(end).length <= maxAttributionRow
    ) {
      end += 1;
    }

    if (end === at || !closes(end - 1)) {
      return;
    }

    // A wrapped row goes on in the next one: it ends no sentence, and no row below the first
    // introduces a mail by itself.
    for (let k = at; k < end - 1; k += 1) {
      if (/[.!?。]$/u.test(this.text(k)) || this.boundaryAt(k + 1, depth)) {
        return;
      }
    }

    let below = end;

    while (below < this.end && !this.text(below)) {
      below += 1;
    }

    if (below >= this.end || this.depth(below) <= depth) {
      return;
    }

    const header = leadHeader(
      this.lines.slice(at, end).join(" "),
      this.texts.slice(at - this.start, end - this.start).join(" ")
    );

    return header && { contentDepth: this.depth(below), end, header };
  }

  // What introduces a quoted mail at a line: a header block, an attribution, or the banner of
  // an original or a forwarded message with either of them or alone.
  private boundaryAt(i: number, depth: number): Mark | undefined {
    const header = quotedHeader(this.lines, i, this.end);

    if (header && this.sameDepth(i, header.end + 1, depth)) {
      return {
        contentDepth: depth,
        end: header.end + 1,
        header: headerOf(this.lines, header.fields),
      };
    }

    const banner = messageBanner(this.text(i));
    let at = i;

    if (banner) {
      at += 1;

      while (at < this.end && at <= i + maxBannerGap && !this.text(at)) {
        at += 1;
      }
    }

    const attributed =
      at < this.end && this.text(at) && this.depth(at) === depth
        ? this.attributionAt(at, depth)
        : undefined;

    if (attributed) {
      return attributed;
    }

    return banner
      ? { contentDepth: depth, end: i + 1, header: { format: "banner" } }
      : undefined;
  }

  // A run of blank lines, read with the line below it. A blank line never ends a mail by
  // itself: clients quote the gap between two paragraphs with fewer markers. Where the next
  // line does end mails, the blank lines from the first one that is quoted less deeply on
  // belong to the mail that goes on. Where the next line is quoted more deeply, the blank
  // lines of that depth open the deeper mail. Returns the last line of the run.
  private blanks(i: number) {
    let next = i;

    while (next < this.end && !this.text(next)) {
      next += 1;
    }

    const top = this.top?.contentDepth;

    // Blank lines above the first mail of the section belong to it.
    if (top === undefined) {
      return next - 1;
    }

    const below = next < this.end ? this.depth(next) : top;
    const quoted = (k: number) => this.lines[k].includes(">");
    let from = i;

    if (below > top && this.top?.mail) {
      let deeper = next;

      while (deeper > i && quoted(deeper - 1) && this.depth(deeper - 1) > top) {
        deeper -= 1;
      }

      for (; from < deeper; from += 1) {
        this.append(from);
      }

      this.pending = deeper < next ? deeper : undefined;

      return next - 1;
    }

    for (; from < next; from += 1) {
      if (below < top && quoted(from)) {
        this.closeDeeper(Math.max(below, this.depth(from)), from, 1);
      }

      this.append(from);
    }

    return next - 1;
  }

  private line(i: number) {
    const depth = this.depth(i);

    this.closeDeeper(depth, i);

    // History beyond a cap is not read any further.
    if (this.top?.part) {
      this.append(i);

      return i;
    }

    const start = this.pending ?? i;
    const first = this.lead && !this.top && this.mails.length === 0;

    const mark =
      this.boundaryAt(i, depth) ?? (first ? this.leadAt(i, depth) : undefined);

    if (mark) {
      this.pending = undefined;
      this.open(start, mark.contentDepth, mark);

      if (this.top?.mail) {
        this.top.mail.headerStart = i;

        return mark.end - 1;
      }
    } else {
      this.openUnintroduced(start, depth);
    }

    this.flush(i);
    this.append(i);

    return i;
  }

  // Lines that nothing introduces: the start of a section, where a mail of the section above
  // can continue, a deeper quote level, or lines outside the outermost mail after the cap.
  private openUnintroduced(start: number, depth: number) {
    if (!this.top) {
      const carried = this.mails.length
        ? undefined
        : this.carry.findLast(({ contentDepth }) => contentDepth <= depth);

      this.open(start, carried?.contentDepth ?? depth, undefined, carried);
    }

    const top = this.top?.contentDepth ?? depth;

    if (depth > top || (depth < top && this.capped)) {
      this.open(start, depth);
    }
  }

  /** Split the section and return the mails that are still open at its end. */
  split(): Carry {
    for (let i = this.start; i < this.end; i += 1) {
      i = this.text(i) ? this.line(i) : this.blanks(i);
    }

    this.flush(this.end);

    const carry = this.stack.flatMap(({ contentDepth, mail }) =>
      mail ? [{ contentDepth, sender: mail.sender }] : []
    );

    while (this.stack.length) {
      this.close(this.end);
    }

    return carry;
  }
}

/** A line range to split: reply history, or with `"forward"` a forwarded mail in a message. */
export type SplitRange = readonly [
  start: number,
  end: number,
  kind?: "forward",
];

/**
 * Split reply history into the mails that it quotes. `sections` are the line ranges of the
 * history sections of one body, in order. Each one yields its mails, which cover it, or
 * `undefined` when it holds no text or follows the cap of `maxQuotedMails`. A mail continues
 * from one history section into the next, but not into or out of a forwarded mail.
 *
 * A header block or an attribution opens a mail inside the one above it, so a chain of replies
 * nests. A line that is quoted less deeply than a mail ends it, and a deeper quote level that
 * nothing introduces is a mail without a header. Below `maxDepth` levels history stays one
 * range without mails.
 */
export const splitQuotedMails = (
  lines: readonly string[],
  sections: readonly SplitRange[],
  maxDepth = defaultHistoryDepth
): (SplitMail[] | undefined)[] => {
  const split: (SplitMail[] | undefined)[] = [];
  let count = 0;
  let carry: Carry = [];

  for (const [start, end, kind] of sections) {
    const splitter = new SectionSplitter(lines, [start, end], {
      carry: kind ? [] : carry,
      count,
      lead: !kind,
      maxDepth,
    });

    if (count < maxQuotedMails) {
      const open = splitter.split();

      carry = kind ? [] : open;
      ({ count } = splitter);
    }

    split.push(splitter.mails.length ? splitter.mails : undefined);
  }

  return split;
};

const splits = new WeakMap<
  readonly string[],
  { key: string; split: (SplitMail[] | undefined)[] }
>();

/**
 * `splitQuotedMails`, kept for the last ranges and depth asked for one array of lines: the
 * parser reads the quoted mails of a body as evidence first and returns them later.
 */
export const splitQuotedMailsOnce = (
  lines: readonly string[],
  sections: readonly SplitRange[],
  maxDepth = defaultHistoryDepth
) => {
  const key = `${maxDepth}|${sections.join("|")}`;
  const kept = splits.get(lines);

  if (kept?.key === key) {
    return kept.split;
  }

  const split = splitQuotedMails(lines, sections, maxDepth);

  splits.set(lines, { key, split });

  return split;
};

/** Every mail of a split with the mails that it quotes, in source order. */
export const everyMail = (mails: readonly SplitMail[]): SplitMail[] =>
  mails.flatMap((mail) => [
    mail,
    ...mail.parts.flatMap((part) =>
      part.type === "quote" && part.mails ? everyMail(part.mails) : []
    ),
  ]);
