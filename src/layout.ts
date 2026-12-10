// The layout pass: a third source of signature evidence after client markup and the card
// heuristic. It reads only lines both left as message, and it adds a signature only where the
// card heuristic has no objection to the block.
import { blankCardRow, cardRow, hasPostalCode } from "./card-rows.ts";
import type { CardRow, CardSites } from "./card-rows.ts";
import { pastedMessage, quoted } from "./conventions.ts";
import { lineFeatures } from "./layout-features.ts";
import type { LineFeatures } from "./layout-features.ts";
import {
  layoutHorizon,
  senderIdentity,
  splitSignature,
} from "./layout-signature.ts";
import type {
  LayoutConfidence,
  LayoutSplit,
  SegmentContext,
} from "./layout-signature.ts";
import { organizationRepeats, threadAuthorName } from "./layout-thread.ts";
import { onDomain, registrableDomain } from "./mail-domain.ts";
import { meetingBlocks } from "./meeting.ts";
import {
  cardObjection,
  isClosing,
  isReferenceLabel,
  rowObjection,
} from "./signature-evidence.ts";
import type { CardObjection, SignatureEvidence } from "./signature-evidence.ts";
import { comparable, plainLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

/** A signature the layout pass adds, as a half-open line range. */
export interface LayoutMark {
  start: number;
  end: number;
  signatureEvidence?: SignatureEvidence;
}

export interface LayoutInput {
  /** Source lines; protected lines hold a NUL placeholder. */
  lines: readonly string[];
  /** Whether the earlier passes left a line as authored text. */
  open: (line: number) => boolean;
  /** Whether the earlier passes marked a line as reply history. */
  history: (line: number) => boolean;
  from?: string;
  thread?: MailThread;
}

const placeholder = "\u0000";

const evidenceOf = (
  confidence: LayoutConfidence
): SignatureEvidence | undefined => {
  if (confidence === "likely") {
    return "likely";
  }

  return confidence === "possible" ? "layout" : undefined;
};

const signedReach = 24;

// Runs of authored lines that touch the start or the end of the body. Answers typed between
// two quoted parts carry no signature of their own.
const authoredRuns = (input: LayoutInput) => {
  const { lines } = input;
  const runs: [number, number, number][] = [];
  const blank = (i: number) => !lines[i].trim();
  let first = 0;

  while (first < lines.length && blank(first)) {
    first += 1;
  }

  let last = lines.length - 1;

  while (last >= 0 && blank(last)) {
    last -= 1;
  }

  for (let i = 0; i < lines.length; i += 1) {
    if (!input.open(i)) {
      continue;
    }

    const start = i;

    while (i < lines.length && input.open(i)) {
      i += 1;
    }

    const top = first >= start;
    const bottom = last < i;
    let next = i;

    while (next < lines.length && blank(next)) {
      next += 1;
    }

    // A signature that the other rules found below the run: only a short card fits between.
    const signed =
      next < lines.length && !input.history(next) && !input.open(next);

    if (top || bottom) {
      runs.push([start, i, signed ? signedReach : layoutHorizon + 8]);
    }
  }

  return runs;
};

// A forward is content: no signature in a run that carries one, except for the sender's own
// card alone above it. A pasted reply header ends the authored text above it.
const authoredEnd = (lines: readonly string[], start: number, end: number) => {
  for (let i = start; i < end; i += 1) {
    const pasted = lines[i].trim() ? pastedMessage(lines, i) : undefined;

    if (pasted) {
      return { end: i, forward: pasted === "forward" };
    }
  }

  return { end, forward: false };
};

// Nothing but a sign-off precedes the card in its run.
const aloneInRun = (lines: readonly string[], start: number, card: number) =>
  lines
    .slice(start, card)
    .every((line) => !line.trim() || isClosing(plainLine(line)));

// Only a card that holds the sender's mailbox can sign a forward.
const signsForward = (
  lines: readonly string[],
  start: number,
  end: number,
  mailbox?: string
) =>
  mailbox !== undefined &&
  lines.slice(start, end).some((line) => line.toLowerCase().includes(mailbox));

const trimEnd = (lines: readonly string[], start: number, end: number) => {
  let last = end;

  while (last > start && !lines[last - 1].trim()) {
    last -= 1;
  }

  return last;
};

// Meeting blocks are content. One at the end of the run ends it, so a card above it is
// judged like a card at the end of the message; one inside the run protects its lines.
const meetingCut = (
  lines: readonly string[],
  start: number,
  end: number,
  protect: Set<number>
) => {
  let last = end;
  let closed = false;

  // Once text follows a block, it follows every block above it too, so each gap is read once.
  for (const [from, to] of meetingBlocks(lines, start, end).toReversed()) {
    closed ||= trimEnd(lines, to, last) > to;

    if (closed) {
      for (let i = from; i < to; i += 1) {
        protect.add(i);
      }
    } else {
      last = from;
    }
  }

  return last;
};

const reachRow = /@|\d{2}|www\.|https?:/iu;

// A signature offers a way to reach someone, or it opens with a sign-off. Without either in
// reach, the run is not read further.
const mayHoldCard = (
  lines: readonly string[],
  start: number,
  end: number,
  limit: number
) => {
  let rows = 0;

  for (let i = end - 1; i >= start && rows < limit; i -= 1) {
    const line = lines[i];

    if (line.trim()) {
      rows += 1;

      if (reachRow.test(line) || isClosing(plainLine(line))) {
        return true;
      }
    }
  }

  return false;
};

// The pass reads up to `limit` nonblank lines: the horizon and a few above it for lead-ins.
const describeRun = (
  lines: readonly string[],
  start: number,
  end: number,
  limit: number
) => {
  const run: LineFeatures[] = [];
  let gap = 0;

  for (let i = end - 1; i >= start && run.length < limit; i -= 1) {
    if (lines[i].trim()) {
      run.push(lineFeatures(lines[i], i));
    }
  }

  run.reverse();

  for (const f of run) {
    let above = f.index - 1;

    while (above >= start && !lines[above].trim()) {
      above -= 1;
    }

    gap = f.index - above - 1;
    f.gap = gap;
  }

  return run.filter((f) => !f.blank);
};

const historyBudget = 150;

// Quote markers, spacing and case do not tell a copy from its original.
const historyKey = (line: string) =>
  line
    .replace(/^[\s>]+/u, "")
    .replaceAll(/\s+/gu, " ")
    .trim()
    .toLowerCase();

// Keys of the history lines, read once per body and only when a line asks.
const historyKeys = (input: LayoutInput) => {
  let keys: Set<string> | undefined;

  return (line: string) => {
    if (!keys) {
      keys = new Set();

      // The sender's last copy sits near the top of the history; older parts add little.
      let budget = historyBudget;

      for (let i = 0; i < input.lines.length && budget > 0; i += 1) {
        if (input.history(i) && input.lines[i].trim()) {
          const key = historyKey(input.lines[i]);

          budget -= 1;

          if (key.length >= 6) {
            keys.add(key);
          }
        }
      }
    }

    return keys.size > 0 && line.length >= 6 && keys.has(historyKey(line));
  };
};

const segmentContext = (
  input: LayoutInput,
  protect: ReadonlySet<number>,
  inHistory: (line: string) => boolean
): SegmentContext => {
  const { lines, thread } = input;
  const repeats = thread && organizationRepeats(thread);

  return {
    protectedLine: (i) =>
      protect.has(i) || lines[i] === placeholder || quoted.test(lines[i]),
    repeatedBySender: repeats && ((f) => repeats(f.raw)),
    repeatedInHistory: (f) => inHistory(f.raw),
    sender: senderIdentity(
      input.from ?? thread?.from,
      threadAuthorName(thread)
    ),
  };
};

// The rows above a block from the nearest sign-off on, within a few rows, or else the
// nonblank row directly above it.
const leadRows = (lines: readonly string[], start: number, at: number) => {
  let previous = -1;
  let rows = 0;

  for (let i = at - 1; i >= start && rows < 6; i -= 1) {
    const row = plainLine(lines[i]);

    if (!row) {
      continue;
    }

    previous = previous === -1 ? i : previous;
    rows += 1;

    if (isClosing(row)) {
      return lines.slice(i, at);
    }
  }

  return previous === -1 ? [] : lines.slice(previous, at);
};

// Fields that are not the sender's words, such as a register row the card rules do not know.
const structural = new Set<CardObjection>(["label", "link"]);

// A footer row with an objection ends the footer. The card above it keeps its confidence
// when that row is a field or follows other footer rows; a sentence directly below the card
// may mean that the author is still writing.
const footerEnd = (
  lines: readonly string[],
  split: LayoutSplit,
  template: (line: string) => boolean
) => {
  for (let i = split.cardEnd; i < split.end; i += 1) {
    const objection = template(lines[i]) ? undefined : rowObjection(lines[i]);

    if (objection) {
      const end = trimEnd(lines, split.cardEnd, i);

      return { end, field: structural.has(objection) || end > split.cardEnd };
    }
  }

  return { end: split.end, field: false };
};

const contactRow = /@|\+?\d[\d\s()./-]{6,}\d/u;

// A mail has one signature at its end. Contact rows that the authored text repeats further
// down belong to an example or an instruction; the last copy is the signature.
const repeatedBelow = (input: LayoutInput, split: LayoutSplit) => {
  const { lines } = input;
  const rows = new Set<string>();

  for (let i = split.start; i < split.cardEnd; i += 1) {
    // The digits in an image's target are no phone number, and without an alternative text
    // nothing of the row is left to compare.
    const row = comparable(lines[i]);

    if (contactRow.test(row)) {
      rows.add(row);
    }
  }

  if (!rows.size) {
    return false;
  }

  for (let i = split.end; i < lines.length; i += 1) {
    if (!input.history(i) && rows.has(comparable(lines[i]))) {
      return true;
    }
  }

  return false;
};

// The author writes on below the block: a sign-off in the middle of a message is not its end.
const writesOn = (
  lines: readonly string[],
  from: number,
  to: number,
  template: (line: string) => boolean
) =>
  lines
    .slice(from, to)
    .some((line) => !template(line) && rowObjection(line) !== undefined);

const thanks =
  /^(?:many |vielen |merci |muchas |mille )?(?:thanks|thank you|danke|dank|merci|gracias|grazie|bedankt|obrigad[oa])(?:[\s,.!]|$)/iu;

// A sign-off opens a signature. Below the first row of a block, it ends the contact details
// that the author typed into the message.
const closesBelow = (lines: readonly string[], split: LayoutSplit) => {
  const rows = lines.slice(split.start, split.end).flatMap((line) => {
    const row = plainLine(line);

    return row ? [row] : [];
  });

  return rows.slice(1).some((row) => isClosing(row) || thanks.test(row));
};

interface Accounted {
  cardEnd: number;
  end: number;
  /** A row inside the card says nothing about the sender, so the card stays visible. */
  card: boolean;
}

// The rows that may stand under the name: the name, a role and a company or department.
const headRows = 4;

// A role directly under the name may be any short row; rows further down must be
// capitalized words, as names, roles and companies are.
const looseHeadRows = 2;

// The card's own sites: the sender's domain and the first website and mailbox in the card.
const cardSites = (
  lines: readonly string[],
  split: LayoutSplit,
  site?: string
) => {
  const sites = new Set<string>(site ? [site] : []);
  let web: string | undefined;
  let mail: string | undefined;

  for (let i = split.start; i < split.cardEnd && !(web && mail); i += 1) {
    const f = lineFeatures(lines[i], 0);

    web ??= f.hosts.map((host) => registrableDomain(host)).find(Boolean);
    mail ??= f.mailboxes
      .map((mailbox) =>
        registrableDomain(mailbox.slice(mailbox.indexOf("@") + 1))
      )
      .find(Boolean);
  }

  for (const domain of [web, mail]) {
    if (domain) {
      sites.add(domain);
    }
  }

  return sites;
};

const onlyKinds = (row: CardRow, kinds: readonly string[]) =>
  row.kinds.size > 0 && [...row.kinds].every((kind) => kinds.includes(kind));

const isAddressRow = (row: CardRow | undefined) =>
  row !== undefined && row.kinds.has("place") && !row.office;

// How far the rows of a card have come: its head of identity rows, its address and numbers.
interface CardWalk {
  addresses: number;
  head: boolean;
  identities: number;
  inAddress: boolean;
  numbers: number;
  streetAbove: boolean;
}

// One address per card, with one street.
const addressFits = (walk: CardWalk, row: CardRow) => {
  if (!walk.inAddress) {
    walk.addresses += 1;
    walk.streetAbove = false;
  }

  if (walk.addresses > 1 || (row.street && walk.streetAbove)) {
    return false;
  }

  walk.inAddress = true;
  walk.streetAbove ||= row.street;

  return true;
};

// Whether a row fits the card at its place; `below` once the last contact row is above it.
const rowFits = (
  walk: CardWalk,
  row: CardRow,
  following: () => CardRow | undefined,
  below: boolean
) => {
  if (!row.kinds.size) {
    return true;
  }

  const identityRow = onlyKinds(row, ["identity", "legal"]);

  if (identityRow && walk.head && !below) {
    walk.identities += 1;

    return (
      walk.identities <= headRows &&
      (walk.identities <= looseHeadRows || !row.looseIdentity)
    );
  }

  walk.inAddress &&= row.kinds.has("place");
  walk.head &&= identityRow;

  if (row.kinds.has("legal")) {
    return true;
  }

  if (identityRow) {
    const after = following();

    // A company above the card's only address or above its legal rows.
    return (
      !row.looseIdentity &&
      ((walk.addresses === 0 && isAddressRow(after)) ||
        Boolean(after?.kinds.has("legal")))
    );
  }

  if (isAddressRow(row)) {
    return addressFits(walk, row);
  }

  walk.inAddress = false;

  if (below) {
    return onlyKinds(row, ["contact"]) && !row.phone && !row.foreignMail;
  }

  walk.numbers += row.bareNumber ? 1 : 0;

  return walk.numbers <= 1;
};

// Every row of a hidden card must say what it is, in its place. Under the name stand a few
// rows of identity; then contact channels, one address and the legal rows. An unexplained
// row above the first contact row may be the author's, typed into the card, so the whole
// block stays visible. Below a contact row, an unexplained row, a list of names, a second
// address or a second bare number ends the card, and that row and the rest stay message.
// Below the last contact row, only legal rows, own links and the card's one address follow.
const accountFor = (
  lines: readonly string[],
  split: LayoutSplit,
  end: number,
  sentBelowCard: (line: string) => boolean,
  sites: CardSites
): Accounted => {
  const postal = hasPostalCode(lines.slice(split.start, end));
  const rows = new Map<number, CardRow | undefined>();

  const describe = (i: number) => {
    if (!rows.has(i)) {
      const line = lines[i];

      rows.set(
        i,
        !line.trim() || sentBelowCard(line)
          ? blankCardRow()
          : cardRow(line, postal, sites)
      );
    }

    return rows.get(i);
  };

  const nextRow = (i: number) => {
    let next = i + 1;

    while (next < end && !lines[next].trim()) {
      next += 1;
    }

    return next < end ? describe(next) : undefined;
  };

  const walk: CardWalk = {
    addresses: 0,
    head: true,
    identities: 0,
    inAddress: false,
    numbers: 0,
    streetAbove: false,
  };

  let contact = -1;

  const last = (() => {
    let found = -1;

    for (let i = split.start; i < split.cardEnd; i += 1) {
      if (describe(i)?.kinds.has("contact")) {
        found = i;
      }
    }

    return found;
  })();

  for (let i = split.start; i < end; i += 1) {
    const row = describe(i);

    const below = last !== -1 && i > last;

    if (!(row && rowFits(walk, row, () => nextRow(i), below))) {
      if (contact === -1) {
        return { card: true, cardEnd: split.cardEnd, end };
      }

      const cardEnd = trimEnd(lines, split.start, i);

      return {
        card: false,
        cardEnd: Math.min(cardEnd, split.cardEnd),
        end: cardEnd,
      };
    }

    if (row.kinds.has("contact")) {
      contact = i;
    }
  }

  return { card: false, cardEnd: split.cardEnd, end };
};

const channelRow = (line: string) => {
  const f = lineFeatures(line, 0);

  return f.mailboxes.length + f.hosts.length + f.phones > 0;
};

// Words of a login or an access, anywhere in a label and as the start of a compound, as in
// "Benutzername", "Zugangsdaten" or "Your access".
const credentialLabel =
  /(?:^|[\s/-])(?:log-?in\p{L}*|benutzer\p{L}*|passw\p{L}*|kennw\p{L}*|zugang\p{L}*|account\p{L}*|konto\p{L}*|schlüssel\p{L}*|(?:user(?:name)?|pin|code|access|token|key|id)(?!\p{L}))/iu;

// A field whose label names a login, an access or a reference. The label is the text before
// the colon from its last separator on, so a company name in front, as in "Code Works GmbH,
// Registered seat:", is no label.
const accessRow = (line: string) => {
  const name = /^(?<name>[^:：]{1,48})[:：]/u.exec(plainLine(line))?.groups
    ?.name;

  const label = name
    ?.split(/[,;|│–—]/u)
    .at(-1)
    ?.trim();

  return Boolean(
    label && (credentialLabel.test(label) || isReferenceLabel(label))
  );
};

// A number, a code or a credential, which the recipient may need.
const identifierLike = (line: string) => /\p{N}/u.test(line) || accessRow(line);

// A label row below the card's last contact row, such as a promotion "NEW: our newsletter",
// ends the card above it instead of vetoing it, unless it holds an identifier.
const beforeObjection = (
  lines: readonly string[],
  split: LayoutSplit,
  template: (line: string) => boolean
) => {
  let contact = -1;

  for (let i = split.start; i < split.cardEnd; i += 1) {
    if (channelRow(lines[i]) && !rowObjection(lines[i])) {
      contact = i;
    }
  }

  if (contact === -1) {
    return split;
  }

  for (let i = contact + 1; i < split.cardEnd; i += 1) {
    const line = lines[i];

    const objection = template(line) ? undefined : rowObjection(line);

    if (objection) {
      // A link whose text and target disagree, a question or a request keeps its veto.
      if (objection !== "label" || identifierLike(line)) {
        return split;
      }

      const end = trimEnd(lines, split.start, i);

      return { ...split, cardEnd: end, end };
    }
  }

  return split;
};

const marksOf = (
  input: LayoutInput,
  run: readonly [number, number],
  found: LayoutSplit,
  rows: TemplateRows,
  site?: string
): LayoutMark[] => {
  const { template } = rows;
  const { lines } = input;
  const split = beforeObjection(lines, found, template);

  const card = lines
    .slice(split.start, split.cardEnd)
    .map((line) => (template(line) ? "" : line));

  const lead = leadRows(lines, run[0], split.start);

  // At the top of its run, the block follows whatever ended the run above, such as a quote.
  let previous = run[0] - 1;

  while (previous >= 0 && !lines[previous].trim()) {
    previous -= 1;
  }

  const above =
    lead.length || previous < 0 ? lead : lines.slice(previous, split.start);

  if (
    cardObjection(card, above, split.owned.size > 0) ||
    repeatedBelow(input, split) ||
    closesBelow(lines, split) ||
    writesOn(lines, found.end, run[1], template)
  ) {
    return [];
  }

  const footerRows = footerEnd(lines, split, template);

  const accounted = accountFor(
    lines,
    split,
    footerRows.end,
    rows.sentBelowCard,
    cardSites(lines, split, site)
  );

  const { cardEnd, end } = accounted;
  const cut = footerRows.end < split.end;

  const confidence =
    accounted.card || (cut && !footerRows.field)
      ? "possible"
      : split.confidence;

  const marks: LayoutMark[] = [
    {
      end: cardEnd,
      signatureEvidence: evidenceOf(confidence),
      start: split.start,
    },
  ];

  if (end > cardEnd) {
    const footer = cut ? "possible" : (split.footerConfidence ?? confidence);

    const signatureEvidence = evidenceOf(footer);

    if (signatureEvidence === marks[0].signatureEvidence) {
      marks[0].end = end;
    } else {
      marks.push({ end, signatureEvidence, start: cardEnd });
    }
  }

  return marks;
};

const linkAlone =
  /^(?:<(?<angled>https?:\/\/[^\s<>]+)>|(?<bare>https?:\/\/\S+)|\[[^\][\n]*\]\((?<linked>https?:\/\/[^\s()]+)\))$/iu;

const profileHost =
  /(?:^|\.)(?:bsky|facebook|github|instagram|linkedin|mastodon|threads|tiktok|twitter|x|xing|youtube)\.[a-z]{2,}$/iu;

// A link alone on its row that leads into another organization's site, such as a portal,
// a shared document or a booking page, is part of the message even directly below a card.
const contentLink = (line: string, site: string) => {
  const groups = linkAlone.exec(plainLine(line))?.groups;
  const href = groups?.angled ?? groups?.bare ?? groups?.linked;

  if (!(href && URL.canParse(href))) {
    return false;
  }

  const { hostname, pathname, search } = new URL(href);

  return (
    (pathname.length > 1 || search.length > 0) &&
    !onDomain(hostname, site) &&
    !profileHost.test(hostname)
  );
};

// The signature ends above the first such link.
const beforeContentLink = (
  lines: readonly string[],
  split: LayoutSplit,
  site?: string
): LayoutSplit | undefined => {
  if (!site) {
    return split;
  }

  for (let i = split.start; i < split.end; i += 1) {
    if (contentLink(lines[i], site)) {
      const end = trimEnd(lines, split.start, i);

      return end > split.start
        ? { ...split, cardEnd: Math.min(split.cardEnd, end), end }
        : undefined;
    }
  }

  return split;
};

const hrefs =
  /\]\(<?(?<href>https?:\/\/[^\s()<>]+)>?\)|(?<bare>(?:https?:\/\/|www\.)[^\s()<>[\]]+)/giu;

// A promotion row of the sender's organization, such as "NEW: our [newsletter](…)", is a
// label row to the card rules. It is footer text when the organization sent it before, every
// link in it leads to the organization's own site, and it holds no reference number or
// credential label.
interface TemplateRows {
  /** A promotion row that may stand in the card although the card rules object to it. */
  template: (line: string) => boolean;
  /** The sender's organization sent the row before, below a card. */
  sentBelowCard: (line: string) => boolean;
}

const templateRows = (input: LayoutInput, site?: string): TemplateRows => {
  const repeats = input.thread && organizationRepeats(input.thread, true);

  // A login, an access or an order number is the recipient's, however often it was sent.
  const sentBelowCard = (line: string) =>
    repeats !== undefined && !accessRow(line) && repeats(line);

  const template = (line: string) => {
    if (!(site && repeats) || /\d{3}/u.test(line)) {
      return false;
    }

    const targets = [...line.matchAll(hrefs)].map(({ groups }) => {
      const href = groups?.href ?? groups?.bare ?? "";

      return /^https?:/iu.test(href) ? href : `https://${href}`;
    });

    return (
      targets.length > 0 &&
      targets.every(
        (href) => URL.canParse(href) && onDomain(new URL(href).hostname, site)
      ) &&
      rowObjection(line) === "label" &&
      sentBelowCard(line)
    );
  };

  return { sentBelowCard, template };
};

// The signature of one authored run, read up to its end or to a pasted message in it.
const splitRun = (
  input: LayoutInput,
  [start, runEnd, reach]: readonly [number, number, number],
  inHistory: (line: string) => boolean
) => {
  const { lines } = input;
  const protect = new Set<number>();
  const authored = authoredEnd(lines, start, runEnd);
  const context = segmentContext(input, protect, inHistory);
  const site = context.sender?.site;

  const end = meetingCut(lines, start, authored.end, protect);

  const run = mayHoldCard(lines, start, end, reach)
    ? describeRun(lines, start, end, reach)
    : [];

  const found =
    run.length >= 2
      ? splitSignature(run, { ...context, aboveForward: authored.forward })
      : undefined;

  const split = found && beforeContentLink(lines, found, site);

  // A card that signs a forward is all the run holds above it, and it holds the sender's
  // mailbox. With a note above, the card may belong to the note.
  const signs =
    !authored.forward ||
    (split !== undefined &&
      aloneInRun(lines, start, split.start) &&
      split.end === trimEnd(lines, start, end) &&
      signsForward(lines, split.start, split.end, context.sender?.mailbox));

  if (split && signs) {
    return { end, site, split };
  }
};

/** Signatures that the layout of the authored runs shows and no card rule objects to. */
export const layoutSignatures = (input: LayoutInput) => {
  const marks: LayoutMark[] = [];
  const inHistory = historyKeys(input);
  let rows: TemplateRows | undefined;

  for (const [start, runEnd, reach] of authoredRuns(input)) {
    const found = splitRun(input, [start, runEnd, reach], inHistory);

    if (found) {
      rows ??= templateRows(input, found.site);
      marks.push(
        ...marksOf(input, [start, found.end], found.split, rows, found.site)
      );
    }
  }

  return marks;
};
