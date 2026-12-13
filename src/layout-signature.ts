// Where the authored message ends, read from layout. Each trailing line of an authored run is
// scored for how well it fits a closing, a contact card, a footer or prose; a left-to-right
// dynamic program then picks the best split of the run into message → closing → card →
// footer (→ text after). The run only gets a signature when that split beats "everything is
// authored".
import type { LineFeatures } from "./layout-features.ts";
import { onDomain, organizationDomain } from "./mail-domain.ts";
import { registerRow } from "./register-row.ts";
import {
  briefReply,
  isSignOff,
  isFooterParagraph,
  isReferral,
  isTemplateNotice,
} from "./signature-evidence.ts";

export interface SenderIdentity {
  mailbox?: string;
  /** Lowercase tokens of the display name, the local part and the organization. */
  nameTokens: ReadonlySet<string>;
  /** The organization's label in the sender's domain, unless it is a public mail provider. */
  domain?: string;
  /** The sender's registrable domain, such as `quarry.co.uk`, with the same exception. */
  site?: string;
}

export interface SegmentContext {
  sender?: SenderIdentity;
  /** The sender's organization wrote this line first, in an earlier message. */
  repeatedBySender?: (f: LineFeatures) => boolean;
  /** The line occurs again in the quoted history of the same message. */
  repeatedInHistory?: (f: LineFeatures) => boolean;
  /** Lines that are content whatever they look like, such as code or a quotation. */
  protectedLine?: (index: number) => boolean;
  /**
   * A forwarded message follows the run, so a card needs no message of the author's above it:
   * the forward is what the sender signs.
   */
  aboveForward?: boolean;
}

export interface LayoutSplit {
  /** First source line of the signature, including its closing. */
  start: number;
  /** Source line after the contact card. */
  cardEnd: number;
  /** Source line after the footer; equals `cardEnd` without one. */
  end: number;
  /** The card rows that name the sender or were sent before, by source line. */
  owned: ReadonlySet<number>;
}

const weights = {
  belowClosingForm: 1.5,
  contact: 3,
  decoration: 0.4,
  enterCard: -4.5,
  enterClosing: -3.5,
  enterFooter: -0.5,
  horizon: 40,
  leaveToMessage: -3,
  legalField: 1,
  looseContact: 1.5,
  name: -0.1,
  nameAfterClosing: 1.5,
  postal: 2,
  repeated: 4,
  repeatedInHistory: 2,
  ruleAbove: 2,
  sameParagraph: -1.5,
  senderMailbox: 8,
  senderName: 4,
  street: 1.5,
  title: -0.3,
  unknown: -1,
  unseenImage: -1,
} as const;

export const layoutHorizon = weights.horizon;

const genericTokens = new Set([
  "admin",
  "and",
  "contact",
  "der",
  "hallo",
  "hello",
  "info",
  "kontakt",
  "mail",
  "office",
  "service",
  "support",
  "team",
  "the",
  "und",
  "van",
  "von",
]);

const fold = (value: string) =>
  value.normalize("NFKD").replaceAll(/\p{M}/gu, "").toLowerCase();

// Latin tokens need 3+ letters; caseless scripts (CJK) write surnames and full names in 2+ chars.
const tokensOf = (value: string) =>
  fold(value).match(/\p{L}{3,}|\p{Lo}{2,}/gu) ?? [];

// Each line is tokenized once, though several scores read its words.
const lineTokens = new WeakMap<LineFeatures, string[]>();

const wordsOf = (f: LineFeatures) => {
  let tokens = lineTokens.get(f);

  if (!tokens) {
    tokens = tokensOf(f.text);
    lineTokens.set(f, tokens);
  }

  return tokens;
};

const withoutGeneric = (tokens: readonly string[]) =>
  new Set(tokens.filter((token) => !genericTokens.has(token)));

/** The sender's identity tokens from the From mailbox and display name. */
export const senderIdentity = (
  address?: string,
  displayName?: string
): SenderIdentity | undefined => {
  // Callers from plain JavaScript can hand over a parsed header instead of a string.
  const mailbox = address ? String(address).trim().toLowerCase() : undefined;

  const [local = "", host = ""] = mailbox?.includes("@")
    ? mailbox.split("@")
    : [];

  const site = organizationDomain(host);
  const domain = site && fold(site.split(".")[0]);

  const nameTokens = withoutGeneric([
    ...tokensOf(displayName ?? ""),
    ...tokensOf(local),
  ]);

  if (domain) {
    nameTokens.add(domain);
  }

  if (!mailbox && !nameTokens.size) {
    return;
  }

  return { domain, mailbox, nameTokens, site };
};

const senderNameHits = (f: LineFeatures, sender?: SenderIdentity) => {
  if (!sender?.nameTokens.size) {
    return 0;
  }

  return wordsOf(f).filter((token) => sender.nameTokens.has(token)).length;
};

const targetCount = (f: LineFeatures) =>
  f.mailboxes.length + f.phones + f.hosts.length;

const ownDomain = (f: LineFeatures, sender?: SenderIdentity) => {
  const site = sender?.site;

  return Boolean(
    site && [...f.hosts, ...f.mailboxes].some((value) => onDomain(value, site))
  );
};

const ownMailbox = (f: LineFeatures, sender?: SenderIdentity) =>
  Boolean(sender?.mailbox && f.mailboxes.includes(sender.mailbox));

const never = Number.NEGATIVE_INFINITY;

interface Scored {
  f: LineFeatures;
  card: number;
  footer: number;
  closing: number;
  tags: string[];
  repeated: boolean;
}

interface Placement {
  /** A colon-terminated or referral line that no contact row precedes. */
  leadIn: boolean;
  /** A row under such a line: the author lists it, the card does not. */
  introduced: boolean;
}

const contactRow = (f: LineFeatures) =>
  f.contactOnly || f.linkOnly || f.postal || f.street || targetCount(f) > 0;

// Standalone content headings introduce an address or contact block even without a colon.
const contentHeading =
  /^(?:billing address|shipping address|delivery address|invoice to|ship to|send to|contact|rechnungsadresse|lieferadresse|rechnung an|kontakt|meine daten|adresse de facturation|adresse de livraison|direcci[oó]n de facturaci[oó]n|direcci[oó]n de env[ií]o|contacto|indirizzo di fatturazione|contatto|spedizione|factuuradres|afleveradres|adres do faktury|adres dostawy|送付先|請求先|連絡先|收件地址|开票信息|联系方式)\s*[:：]?$/iu;

const placeRow = (f: LineFeatures, near: boolean) => {
  const row = contactRow(f) && f.prose < 0.75;
  // "Their contact details are below" introduces a card just as a colon does.
  const referred = !row && isReferral(f.text);
  const heading = !row && !near && contentHeading.test(f.text);

  return {
    leadIn: (f.endsColon && !row && !near) || referred || heading,
    row,
  };
};

/** Find lead-in lines and the rows they introduce. */
const placements = (run: readonly LineFeatures[]) => {
  const result: Placement[] = [];
  let open = false;
  let rows = 0;

  for (const [t, f] of run.entries()) {
    const near = run
      .slice(Math.max(0, t - 3), t)
      .some(
        (other) =>
          other.prose < 0.5 &&
          (other.postal || other.street || targetCount(other) > 0)
      );

    const { leadIn, row } = placeRow(f, near);

    // What a lead-in introduces is content, card-shaped or not. The block ends at a sentence,
    // or at a closing below other rows: "here are the dates:" has a list and then the
    // author's own sign-off.
    if (leadIn) {
      open = true;
      rows = 0;
    } else if (
      open &&
      ((!row && f.prose >= 0.5) || (rows > 0 && isSignOff(f.text)))
    ) {
      open = false;
    } else if (open) {
      rows += 1;
    }

    result.push({ introduced: open && !leadIn, leadIn });
  }

  return result;
};

const prosePenalty = (prose: number) => {
  if (prose >= 0.75) {
    return 7;
  }

  if (prose >= 0.5) {
    return 4;
  }

  return prose >= 0.35 ? 1.5 : 0;
};

// One row that packs an address, a number and a site between separators.
const compactRow = (f: LineFeatures) =>
  f.cells >= 3 &&
  !f.question &&
  targetCount(f) + Number(f.postal) + Number(f.street) >= 2;

const contactScore = (f: LineFeatures, sender: SenderIdentity | undefined) => {
  const targets = targetCount(f);

  if (ownMailbox(f, sender) && f.residueWords <= 6) {
    return { score: weights.senderMailbox, tags: ["sender-mailbox"] };
  }

  if (f.contactOnly) {
    const own = ownDomain(f, sender);
    let kind = "web";

    if (f.mailboxes.length) {
      kind = "mail";
    } else if (f.phones) {
      kind = "phone";
    }

    return {
      score: weights.contact + (own ? 1 : 0),
      tags: own ? [kind, "sender-domain"] : [kind],
    };
  }

  const loose =
    targets && f.residueWords <= 6 && !f.endsSentence && !f.question;

  if (loose || compactRow(f)) {
    return { score: weights.looseContact, tags: ["contact"] };
  }

  return { score: 0, tags: [] };
};

const placeScore = (f: LineFeatures) => {
  if (f.postal) {
    return { score: weights.postal, tags: ["postal"] };
  }

  if (f.street) {
    return { score: weights.street, tags: ["street"] };
  }

  return { score: 0, tags: [] };
};

// A short line that ends with a comma addresses someone or leads into more text.
const isSalutation = (f: LineFeatures) =>
  f.endsComma &&
  !f.digits &&
  !targetCount(f) &&
  f.words <= 8 &&
  !isSignOff(f.text);

const identityScore = (f: LineFeatures, sender: SenderIdentity | undefined) => {
  const hits = senderNameHits(f, sender);

  if (f.nameLike) {
    return hits
      ? { score: weights.senderName, tags: ["sender-name"] }
      : { score: weights.name, tags: ["name"] };
  }

  if (hits && !f.linkOnly && f.words <= 9 && f.prose < 0.5) {
    return { score: weights.senderName - 1, tags: ["sender-name"] };
  }

  if (f.titleLike && !f.postal && !f.street && !isSignOff(f.text)) {
    return { score: weights.title, tags: ["title"] };
  }

  return { score: 0, tags: [] };
};

// A register or tax row: a label or comma-separated parts around a number, not a sentence.
const fieldRow = (f: LineFeatures) =>
  Boolean(f.label || f.commas) &&
  f.digits >= 4 &&
  f.prose < 0.5 &&
  !targetCount(f) &&
  !f.postal;

// A logo repeats in the sender's mails; a screenshot does not. An image that the
// conversation has not seen before is content until proven otherwise.
const decorationScore = (f: LineFeatures, repeated: boolean) => {
  if (f.image) {
    return {
      score: repeated ? weights.decoration : weights.unseenImage,
      tags: ["image"],
    };
  }

  if (f.linkOnly || f.rule) {
    return { score: weights.decoration, tags: ["decoration"] };
  }

  return { score: 0, tags: [] };
};

// "Thanks!" and "Done." are the shortest messages there are, however often they were sent.
const isRemark = (f: LineFeatures) =>
  !targetCount(f) &&
  !f.postal &&
  !f.street &&
  (f.endsSentence || f.exclamation) &&
  !f.label;

interface Partial {
  card: number;
  footer: number;
}

// A repeated row is template text. A repeated sentence can also be a reminder that restates
// the request, so above the card it earns nothing; below it, only a paragraph of footer
// length is template text on repetition alone.
const repetition = (line: Partial, f: LineFeatures, kind: string) => {
  const prose = f.prose >= 0.5;
  const remark = isRemark(f);

  if (kind === "repeated") {
    let card: number = weights.repeated;

    if (prose) {
      card = -1.5;
    } else if (remark) {
      card = -2;
    }

    line.card += card;
    line.footer +=
      (remark && !prose) || (prose && f.chars < 120) ? 0 : weights.repeated;
  } else if (kind === "in-history") {
    line.card += prose ? 0 : weights.repeatedInHistory;
    line.footer += weights.repeatedInHistory;
  }
};

// Prose below a card is usually template text, though nothing but its position says so.
const proseCost = (line: Partial, f: LineFeatures) => {
  const penalty = compactRow(f) ? 0 : prosePenalty(f.prose);

  line.card -= penalty;

  if (penalty) {
    line.footer -= f.chars >= 120 && !f.exclamation ? 1 : 3.5;
  }
};

const requestWord =
  /(?:^|[^\p{L}])(?:bitte[nt]?|please|kindly|veuillez|merci de|s['’]il vous pla[iî]t|por favor|per favore|per cortesia|alstublieft|a\.u\.b|graag|gelieve|proszę|prosím|snälla|venligst|rückruf|call ?back|urgent|dringend|asap)(?=[^\p{L}]|$)/iu;

const firstPerson =
  /(?:^|[^\p{L}])(?:ich|mir|mich|mein(?:e[mnrs]?)?|i|me|my|je|j['’]|moi|ik|mij|mijn|yo|mi|mis|io|mio|mia|eu|meu|minha|ja|mnie|mój|moja|já|mně|můj|jag|jeg|mig|min)(?=[^\p{L}]|$)/iu;

const postscript = /^P\.?\s*S\b[.:]?\s/iu;

const vetoes = (line: Partial, f: LineFeatures) => {
  if (f.question) {
    line.card -= 10;
    line.footer -= 10;
  }

  // A long paragraph below a card that says "please" is far more often a disclaimer than a
  // request.
  if (requestWord.test(f.text) && !f.contactOnly && !f.linkOnly) {
    line.card -= 8;
    line.footer -= f.chars >= 200 ? 0 : 6;
  }

  const personal = firstPerson.test(f.text) && f.prose >= 0.35;

  if (postscript.test(f.text) || (personal && f.chars < 200)) {
    line.card -= 3;
    line.footer -= 6;
  }
};

const repetitionKind = (f: LineFeatures, context: SegmentContext) => {
  if (context.repeatedBySender?.(f)) {
    return "repeated";
  }

  return context.repeatedInHistory?.(f) ? "in-history" : undefined;
};

const evidenceScore = (
  f: LineFeatures,
  sender: SenderIdentity | undefined,
  repeated: boolean,
  tags: string[]
) => {
  let card = 0;

  for (const part of [
    contactScore(f, sender),
    placeScore(f),
    identityScore(f, sender),
    decorationScore(f, repeated),
  ]) {
    card += part.score;
    tags.push(...part.tags);
  }

  if (fieldRow(f)) {
    card += weights.legalField;
  }

  return card;
};

const blocked = (line: Partial, card: boolean, footer: boolean) => {
  if (card) {
    line.card = never;
  }

  if (footer) {
    line.footer = never;
  }
};

// A salutation opens another message; a lead-in, the rows it introduces and protected
// lines are content. A card row is not a sentence, and "Thanks!" is no card row.
const isContent = (
  f: LineFeatures,
  context: SegmentContext,
  placement: Placement,
  line: Partial,
  seen: boolean
) => {
  // A large image that the conversation has not shown before, such as a pasted screenshot,
  // belongs to the message; a signature can only start below it.
  const content =
    isSalutation(f) ||
    placement.leadIn ||
    placement.introduced ||
    (f.largeImage && !seen) ||
    Boolean(context.protectedLine?.(f.index));

  const remark = isRemark(f) && f.prose < 0.5;

  blocked(line, content || remark, content || remark);
  blocked(line, f.prose >= 0.75 && f.words >= 10 && !compactRow(f), false);

  return content;
};

// A confidentiality disclaimer, a legal heading or a register row is footer text on first
// contact too. It cannot start a signature, only extend one.
const legalRow = (line: Partial, f: LineFeatures, content: boolean) => {
  const legal =
    !content &&
    !f.question &&
    !f.image &&
    (isFooterParagraph([f.raw]) || isTemplateNotice(f.raw));

  if (legal) {
    line.footer = Math.max(line.footer, 0) + weights.repeated;
    line.card = Math.max(line.card, weights.legalField);
  }
};

const scoreLine = (
  f: LineFeatures,
  context: SegmentContext,
  placement: Placement
): Scored => {
  const tags: string[] = [];
  const kind = repetitionKind(f, context);
  const repeated = kind === "repeated";
  const card = evidenceScore(f, context.sender, repeated, tags);
  const line: Partial = { card, footer: Math.min(card, 2) };

  repetition(line, f, kind ?? "");

  if (!repeated) {
    proseCost(line, f);
  }

  vetoes(line, f);

  const content = isContent(f, context, placement, line, kind !== undefined);

  if (line.card === 0 && !repeated) {
    line.card = weights.unknown;
    line.footer = weights.unknown;
  }

  legalRow(line, f, content);

  // The line above a card has the form of a closing whatever it says. It only folds into
  // the signature when it is a known closing, so an unknown sign-off costs one visible line.
  // A known closing inside a card means the card started too early. A quoted or protected
  // closing belongs to the text it closes.
  const known = isSignOff(f.text);

  blocked(line, known, false);

  return {
    card: line.card,
    closing:
      f.closingForm && !content && !requestWord.test(f.text) && known
        ? 0.5
        : never,
    f,
    footer: line.footer,
    repeated,
    tags,
  };
};

const bareDelimiter = /^\\?-\\?-[ \t]*$/u;

// States of the segmentation.
const body = 0;
const closingState = 1;
const cardState = 2;
const footerState = 3;
const after = 4;

type Step = [number, number];

const best = (row: number[], from: number[], state: number, steps: Step[]) => {
  for (const [value, source] of steps) {
    if (value > row[state]) {
      row[state] = value;
      from[state] = source;
    }
  }
};

interface Lattice {
  lines: readonly Scored[];
  previousLine?: LineFeatures;
  loose: boolean;
  top: boolean;
}

const enterCost = (lattice: Lattice, t: number, base: number) => {
  const { f } = lattice.lines[t];
  const previous = t > 0 ? lattice.lines[t - 1].f : lattice.previousLine;
  let cost = base;

  if (!lattice.loose && f.gap === 0 && previous) {
    cost += weights.sameParagraph;
  }

  // A short unpunctuated line above marks the end of the message, whatever its words.
  if (
    base === weights.enterCard &&
    previous?.closingForm &&
    previous.prose < 0.75
  ) {
    cost += weights.belowClosingForm;
  }

  return cost;
};

const unnamed = (line: Scored) =>
  line.f.nameLike && !line.tags.includes("sender-name");

const ruleBonus = (line: Scored) => {
  const bare = bareDelimiter.test(line.f.raw.trim());

  if (!line.f.rule && !bare) {
    return 0;
  }

  return weights.ruleAbove + (bare ? 1 : 0);
};

const firstRow = (lattice: Lattice) => {
  const [line] = lattice.lines;
  const row = [0, never, never, never, never];

  // A signature needs a message above it. A mail that is nothing but a card stays visible.
  if (!lattice.top) {
    row[cardState] =
      enterCost(lattice, 0, weights.enterCard) + line.card + ruleBonus(line);
  }

  return row;
};

const nextRow = (lattice: Lattice, t: number, previous: readonly number[]) => {
  const line = lattice.lines[t];
  const row = [previous[body], never, never, never, never];
  const from = [body, body, body, body, body];

  if (line.closing !== never) {
    row[closingState] =
      previous[body] +
      enterCost(lattice, t, weights.enterClosing) +
      line.closing;
  }

  const named = unnamed(line) ? weights.nameAfterClosing : 0;
  const belowClosing = lattice.lines[t - 1].f.closingForm ? named : 0;

  // Card: continue, follow a closing, or start unannounced.
  best(row, from, cardState, [
    [previous[cardState] + line.card, cardState],
    [previous[closingState] + line.card + named, closingState],
    [
      previous[body] +
        enterCost(lattice, t, weights.enterCard) +
        line.card +
        ruleBonus(line) +
        belowClosing,
      body,
    ],
  ]);

  best(row, from, footerState, [
    [previous[footerState] + line.footer, footerState],
    [previous[cardState] + weights.enterFooter + line.footer, cardState],
  ]);

  best(row, from, after, [
    [previous[after], after],
    [previous[cardState] + weights.leaveToMessage, cardState],
    [previous[footerState] + weights.leaveToMessage, footerState],
  ]);

  return { from, row };
};

const decode = (lattice: Lattice) => {
  const n = lattice.lines.length;
  const score = [firstRow(lattice)];
  const back = [[body, body, body, body, body]];

  for (let t = 1; t < n; t += 1) {
    const { from, row } = nextRow(lattice, t, score[t - 1]);

    score.push(row);
    back.push(from);
  }

  // A closing must lead into a card, so a run cannot end on one.
  const last = score[n - 1];
  let state = body;

  for (const candidate of [cardState, footerState, after]) {
    if (last[candidate] > last[state]) {
      state = candidate;
    }
  }

  if (state === body || last[state] <= 0) {
    return;
  }

  const path: number[] = Array.from({ length: n }, () => body);

  for (let t = n - 1; t >= 0; t -= 1) {
    path[t] = state;
    state = back[t][state];
  }

  return path;
};

// The sender's own name anchors the card. Rows above it belong to the card only when the
// sender's earlier mails carry them too: a mailbox typed above "Thanks, Ada" is content.
const anchorOnName = (lines: readonly Scored[]) => {
  const anchor = lines.findIndex(
    (line) => line.f.nameLike && line.tags.includes("sender-name")
  );

  // A linked site and small icons above a ruled company register belong
  // together. A standalone address above a person's name stays authored.
  if (anchor < 1) {
    return;
  }

  const icons = lines[anchor - 2]?.f;
  const site = lines[anchor - 3];

  const company =
    anchor >= 4 &&
    lines[anchor - 1].f.rule &&
    icons.linkOnly &&
    !icons.largeImage &&
    icons.raw.includes("![") &&
    site.f.linkOnly &&
    site.f.hosts.length === 1 &&
    site.tags.includes("sender-domain") &&
    lines.slice(anchor + 1).some(({ f }) => registerRow.test(f.text));

  const start = company ? anchor - 3 : anchor;

  for (let i = 0; i < start; i += 1) {
    const line = lines[i];
    const smallLogo = line.f.image && !line.f.largeImage;

    if (!line.repeated && !line.f.rule && !smallLogo) {
      line.card = never;
      line.footer = never;
    }
  }
};

// Repetition tells a template from typing; identity tells whose template it is. A third
// party's card that the author sends twice repeats as well, so repetition only counts in a
// run that names the sender.
const linkedToSender = (
  run: readonly LineFeatures[],
  sender?: SenderIdentity
) =>
  run.some(
    (f) =>
      senderNameHits(f, sender) > 0 ||
      ownMailbox(f, sender) ||
      ownDomain(f, sender)
  );

const ownerTags = new Set(["sender-name", "sender-mailbox", "sender-domain"]);

interface Verdict {
  card: readonly Scored[];
  closing: boolean;
  continues: boolean;
  sender?: SenderIdentity;
}

const channelCount = (tags: ReadonlySet<string>) =>
  Number(tags.has("mail") || tags.has("sender-mailbox")) +
  Number(tags.has("phone")) +
  Number(tags.has("web"));

const reachable = (tags: ReadonlySet<string>) =>
  channelCount(tags) > 0 || tags.has("postal") || tags.has("street");

const identityTags = ["name", "sender-name", "title", "postal", "street"];

// A card says who sends it or gives two ways to reach them; a row of links alone does not.
const describesSomeone = (tags: ReadonlySet<string>) =>
  identityTags.some((tag) => tags.has(tag)) || channelCount(tags) >= 2;

const knownSender = (sender?: SenderIdentity) =>
  Boolean(sender?.nameTokens.size || sender?.domain);

// No section for a block that may be someone else's: a known sender whom nothing in the card
// names, or a card followed by more text that does not name the sender, as when the author
// copies a card and writes on. A name without a way to reach anyone is only a sign-off
// after a known closing.
const cardShown = (verdict: Verdict, tags: ReadonlySet<string>) => {
  const { sender } = verdict;
  const known = knownSender(sender);
  const owned = [...ownerTags].some((tag) => tags.has(tag));
  const repeated = verdict.card.some((line) => line.repeated);

  if ((known && !owned) || (verdict.continues && !owned && !repeated)) {
    return false;
  }

  // A company word can match even when every linked field points elsewhere.
  if (
    sender?.site &&
    tags.has("web") &&
    channelCount(tags) === 1 &&
    !verdict.card.some(
      ({ f }) => ownDomain(f, sender) || senderNameHits(f, sender) > 1
    )
  ) {
    return false;
  }

  return reachable(tags) ? describesSomeone(tags) : verdict.closing;
};

// A signature needs a message above it. A name above the card is the top of the card
// itself: a mail that is nothing but a card stays visible as a whole.
const saidBefore = (lines: readonly Scored[], first: number, offset: number) =>
  offset > 0 ||
  lines.slice(0, first).some(({ f }) => !f.nameLike && !f.image && !f.rule);

const scoreLines = (run: readonly LineFeatures[], context: SegmentContext) => {
  const offset = Math.max(0, run.length - weights.horizon);
  const window = run.slice(offset);
  const linked = linkedToSender(window, context.sender);

  // No path can satisfy cardShown if the entire window lacks a known sender's identity.
  if (!linked && knownSender(context.sender)) {
    return;
  }

  const placed = placements(run);

  const scoring = linked
    ? context
    : { ...context, repeatedBySender: undefined };

  const lines = window.map((f, k) => scoreLine(f, scoring, placed[offset + k]));

  anchorOnName(lines);

  return { lines, offset };
};

// Even a repeated one-word answer can stand alone below a compact card. A
// detached phone needs the same field on that card: a first fax or mobile stays.
const detachedReply = (
  lines: readonly Scored[],
  first: number,
  last: number
) => {
  const { f, tags } = lines[last];

  if (!f.gap || tags.some((tag) => ownerTags.has(tag))) {
    return false;
  }

  const phone =
    f.label && f.contactOnly && f.phones === 1 && targetCount(f) === 1;

  if (!(phone || briefReply.test(f.raw.trim()))) {
    return false;
  }

  const above = lines.slice(first, last);

  return (
    above.some((line) => !line.f.gap && line.f.mailboxes.length > 0) &&
    above.some((line) => line.f.phones && (!phone || line.f.label === f.label))
  );
};

const splitOf = (
  lines: readonly Scored[],
  path: readonly number[],
  verdict: Omit<Verdict, "card">
): LayoutSplit | undefined => {
  const first = path.findIndex((state) => state !== body);
  const cardLast = path.lastIndexOf(cardState);
  const footerLast = path.lastIndexOf(footerState);

  if (first === -1 || cardLast === -1) {
    return;
  }

  const last = Math.max(cardLast, footerLast);
  const end = detachedReply(lines, first, last) ? last - 1 : last;
  const cardEnd = Math.min(cardLast, end);
  const card = lines.slice(first, cardEnd + 1);
  const tags = new Set(card.flatMap((line) => line.tags));

  if (!cardShown({ ...verdict, card }, tags)) {
    return;
  }

  const owned = new Set(
    card.flatMap((line) =>
      line.repeated || line.tags.some((tag) => ownerTags.has(tag))
        ? [line.f.index]
        : []
    )
  );

  return {
    cardEnd: lines[cardEnd].f.index + 1,
    end: lines[end].f.index + 1,
    owned,
    start: lines[first].f.index,
  };
};

/**
 * Split one authored run. `run` holds its nonblank lines in order. Returns nothing when the
 * best split leaves every line authored.
 */
export const splitSignature = (
  run: readonly LineFeatures[],
  context: SegmentContext = {}
): LayoutSplit | undefined => {
  const scored = run.length >= 2 ? scoreLines(run, context) : undefined;

  if (!scored) {
    return;
  }

  const { lines, offset } = scored;
  const gaps = lines.filter(({ f }) => f.gap > 0).length;

  // In a loose document every line is its own paragraph, so a gap says nothing.
  const path = decode({
    lines,
    loose: gaps * 10 >= lines.length * 7,
    previousLine: run[offset - 1],
    top: offset === 0 && !context.aboveForward,
  });

  if (!path) {
    return;
  }

  const first = path.findIndex((state) => state !== body);

  if (!(context.aboveForward || saidBefore(lines, first, offset))) {
    return;
  }

  return splitOf(lines, path, {
    closing: path[first] === closingState,
    continues: path.includes(after),
    sender: context.sender,
  });
};
