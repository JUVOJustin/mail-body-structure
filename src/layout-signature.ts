// Where the authored message ends, read from layout. Each trailing line of an authored run is
// scored for how well it fits a closing, a contact card, a footer or prose; a left-to-right
// dynamic program then picks the best split of the run into message → closing → card →
// footer (→ text after). The run only gets a signature when that split beats "everything is
// authored", and the margin and the kind of evidence set the confidence.
import type { LineFeatures } from "./layout-features.ts";
import { onDomain, organizationDomain } from "./mail-domain.ts";
import {
  isClosing,
  isFooterParagraph,
  isReferral,
} from "./signature-evidence.ts";

export type LayoutConfidence = "confirmed" | "likely" | "possible";

export interface SenderIdentity {
  mailbox?: string;
  /** Lowercase tokens of the display name, the local part and the organization. */
  nameTokens: ReadonlySet<string>;
  /** The tokens that name the person: display name and local part. */
  personTokens: ReadonlySet<string>;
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
  confidence: LayoutConfidence;
  /** Confidence of the footer paragraphs, which only their position attributes to the card. */
  footerConfidence?: LayoutConfidence;
  /** Score of the best split over "everything is authored". */
  margin: number;
  evidence: string[];
  /** The card rows that name the sender or were sent before, by source line. */
  owned: ReadonlySet<number>;
  /** Text follows the signature in the same run. */
  continues: boolean;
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
  likely: 2.5,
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

const tokensOf = (value: string) => fold(value).match(/\p{L}{3,}/gu) ?? [];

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

const withoutGeneric = (tokens: Iterable<string>, domain?: string) =>
  new Set(
    [...tokens].filter((token) => !genericTokens.has(token) && token !== domain)
  );

/**
 * The sender's identity tokens from the From mailbox and display name. A local part names a
 * person only when it joins several parts, as in `ada.lind`; `studio@` names a role.
 */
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

  const display = tokensOf(displayName ?? "");
  const parts = tokensOf(local);
  const personal = /[._-]/u.test(local) ? [...display, ...parts] : display;
  const personTokens = withoutGeneric(personal, domain);
  const nameTokens = withoutGeneric([...display, ...parts]);

  if (domain) {
    nameTokens.add(domain);
  }

  if (!mailbox && !nameTokens.size) {
    return;
  }

  return { domain, mailbox, nameTokens, personTokens, site };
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
  /** The library's vocabulary knows the line as legal or disclaimer text. */
  legal: boolean;
}

interface Placement {
  /** A colon-terminated or referral line that no contact row precedes. */
  leadIn: boolean;
  /** A row under such a line: the author lists it, the card does not. */
  introduced: boolean;
}

const contactRow = (f: LineFeatures) =>
  f.contactOnly || f.linkOnly || f.postal || f.street || targetCount(f) > 0;

const placeRow = (f: LineFeatures, near: boolean) => {
  const row = contactRow(f) && f.prose < 0.75;
  // "Their contact details are below" introduces a card just as a colon does.
  const referred = !row && isReferral(f.text);

  return { leadIn: (f.endsColon && !row && !near) || referred, row };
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
      ((!row && f.prose >= 0.5) || (rows > 0 && isClosing(f.text)))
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
  !isClosing(f.text);

const personHits = (f: LineFeatures, sender?: SenderIdentity) =>
  sender?.personTokens.size
    ? wordsOf(f).some((token) => sender.personTokens.has(token))
    : false;

// The sender's name: a personal token, or the organization, which only names the company.
const senderTags = (f: LineFeatures, sender?: SenderIdentity) =>
  personHits(f, sender) ? ["sender-name", "sender-person"] : ["sender-name"];

const identityScore = (f: LineFeatures, sender: SenderIdentity | undefined) => {
  const hits = senderNameHits(f, sender);

  if (f.nameLike) {
    return hits
      ? { score: weights.senderName, tags: senderTags(f, sender) }
      : { score: weights.name, tags: ["name"] };
  }

  if (hits && f.words <= 9 && f.prose < 0.5) {
    return { score: weights.senderName - 1, tags: senderTags(f, sender) };
  }

  if (f.titleLike && !f.postal && !f.street && !isClosing(f.text)) {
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

// Prose below a card is usually template text. Nothing but its position says so, which is
// why a footer of unrepeated prose never gets more than "possible".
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
  // request, and a footer of unrepeated prose stays "possible" anyway.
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
    tags.push("field");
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
    !content && !f.question && !f.image && isFooterParagraph([f.raw]);

  if (legal) {
    line.footer = Math.max(line.footer, 0) + weights.repeated;
    line.card = Math.max(line.card, weights.legalField);
  }

  return legal;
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

  if (kind) {
    tags.push(kind);
  }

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

  const legal = legalRow(line, f, content);

  if (legal) {
    tags.push("legal");
  }

  // The line above a card has the form of a closing whatever it says. It only folds into
  // the signature when it is a known closing, so an unknown sign-off costs one visible line.
  // A known closing inside a card means the card started too early. A quoted or protected
  // closing belongs to the text it closes.
  const known = isClosing(f.text);

  blocked(line, known, false);

  return {
    card: line.card,
    closing:
      f.closingForm && !content && !requestWord.test(f.text) && known
        ? 0.5
        : never,
    f,
    footer: line.footer,
    legal,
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

  const margin = last[state];

  if (state === body || margin <= 0) {
    return;
  }

  const path: number[] = Array.from({ length: n }, () => body);

  for (let t = n - 1; t >= 0; t -= 1) {
    path[t] = state;
    state = back[t][state];
  }

  return { margin, path };
};

// The sender's own name anchors the card. Rows above it belong to the card only when the
// sender's earlier mails carry them too: a mailbox typed above "Thanks, Ada" is content.
const anchorOnName = (lines: readonly Scored[]) => {
  const anchor = lines.findIndex(
    (line) => line.f.nameLike && line.tags.includes("sender-name")
  );

  for (const line of lines.slice(0, Math.max(0, anchor))) {
    if (!line.repeated && !line.f.rule) {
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
  margin: number;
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

// No section for a block that may be someone else's: a known sender whom nothing in the card
// names, or a card followed by more text that does not name the sender, as when the author
// copies a card and writes on. A name without a way to reach anyone is only a sign-off
// after a known closing.
const cardShown = (verdict: Verdict, tags: ReadonlySet<string>) => {
  const { sender } = verdict;
  const known = Boolean(sender?.nameTokens.size || sender?.domain);
  const owned = [...ownerTags].some((tag) => tags.has(tag));
  const repeated = verdict.card.some((line) => line.repeated);

  if ((known && !owned) || (verdict.continues && !owned && !repeated)) {
    return false;
  }

  return reachable(tags) ? describesSomeone(tags) : verdict.closing;
};

const confirmedCard = (verdict: Verdict, tags: ReadonlySet<string>) => {
  const repeated = verdict.card.filter((line) => line.repeated).length;

  return (
    (repeated >= 2 && repeated * 2 >= verdict.card.length) ||
    (tags.has("sender-mailbox") &&
      (verdict.closing || tags.has("sender-name") || channelCount(tags) >= 2))
  );
};

const likelyCard = (verdict: Verdict, tags: ReadonlySet<string>) =>
  verdict.margin >= weights.likely &&
  (channelCount(tags) >= 2 ||
    tags.has("sender-name") ||
    tags.has("sender-mailbox") ||
    verdict.card.some((line) => line.repeated));

// Three conditions cap a section at "possible" whatever it scores. A sign-off without any
// way to reach the sender is also what a quoted extract looks like. Text below the block
// means the author kept writing, so the block may be pasted. And a card that names neither
// the sender's mailbox nor the person is a company card, which may hold the details of a
// colleague, a branch or a supplier; without a mailbox, the display name can name a company.
const cardConfidence = (
  verdict: Verdict,
  tags: ReadonlySet<string>
): LayoutConfidence => {
  const personal =
    Boolean(verdict.sender?.mailbox) &&
    (tags.has("sender-mailbox") || tags.has("sender-person"));

  if (!reachable(tags) || verdict.continues || !personal) {
    return "possible";
  }

  if (confirmedCard(verdict, tags)) {
    return "confirmed";
  }

  return likelyCard(verdict, tags) ? "likely" : "possible";
};

const footerConfidence = (
  footer: readonly Scored[],
  confidence: LayoutConfidence
) => {
  const unproven = footer.some(
    (line) =>
      !line.repeated &&
      !line.legal &&
      line.f.prose >= 0.35 &&
      !line.tags.includes("field")
  );

  return unproven ? "possible" : confidence;
};

// A signature needs a message above it. A name above the card is the top of the card
// itself: a mail that is nothing but a card stays visible as a whole.
const saidBefore = (lines: readonly Scored[], first: number, offset: number) =>
  offset > 0 ||
  lines.slice(0, first).some(({ f }) => !f.nameLike && !f.image && !f.rule);

const scoreLines = (run: readonly LineFeatures[], context: SegmentContext) => {
  const offset = Math.max(0, run.length - weights.horizon);
  const placed = placements(run);

  const scoring = linkedToSender(run.slice(offset), context.sender)
    ? context
    : { ...context, repeatedBySender: undefined };

  const lines = run
    .slice(offset)
    .map((f, k) => scoreLine(f, scoring, placed[offset + k]));

  anchorOnName(lines);

  return { lines, offset };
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

  const card = lines.slice(first, cardLast + 1);
  const tags = new Set(card.flatMap((line) => line.tags));

  if (!cardShown({ ...verdict, card }, tags)) {
    return;
  }

  const confidence = cardConfidence({ ...verdict, card }, tags);
  const end = (footerLast === -1 ? cardLast : footerLast) + 1;
  const evidence = verdict.closing ? [...tags, "closing"] : [...tags];

  const owned = new Set(
    card.flatMap((line) =>
      line.repeated || line.tags.some((tag) => ownerTags.has(tag))
        ? [line.f.index]
        : []
    )
  );

  return {
    cardEnd: lines[cardLast].f.index + 1,
    confidence,
    continues: verdict.continues,
    end: lines[end - 1].f.index + 1,
    evidence,
    footerConfidence:
      footerLast === -1
        ? undefined
        : footerConfidence(
            lines.slice(cardLast + 1, footerLast + 1),
            confidence
          ),
    margin: verdict.margin,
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
  const { lines, offset } = scoreLines(run, context);

  if (lines.length < 2) {
    return;
  }

  const gaps = lines.filter(({ f }) => f.gap > 0).length;

  // In a loose document every line is its own paragraph, so a gap says nothing.
  const decoded = decode({
    lines,
    loose: gaps * 10 >= lines.length * 7,
    previousLine: run[offset - 1],
    top: offset === 0 && !context.aboveForward,
  });

  if (!decoded) {
    return;
  }

  const { margin, path } = decoded;
  const first = path.findIndex((state) => state !== body);

  if (!(context.aboveForward || saidBefore(lines, first, offset))) {
    return;
  }

  return splitOf(lines, path, {
    closing: path[first] === closingState,
    continues: path.includes(after),
    margin,
    sender: context.sender,
  });
};
