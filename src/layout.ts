// The layout pass: a third source of signature evidence after client markup and the card
// heuristic. It reads only lines both left as message, and it adds a signature only where the
// card heuristic has no objection to the block. What a block looks like cannot tell a card row
// from one the author typed, so the signature stays visible, except for the rows that the
// reader was already shown in an earlier signature of the same mailbox.
import { pastedMessage, quoted } from "./conventions.ts";
import { lineFeatures } from "./layout-features.ts";
import type { LineFeatures } from "./layout-features.ts";
import {
  layoutHorizon,
  senderIdentity,
  splitSignature,
} from "./layout-signature.ts";
import type {
  LayoutSplit,
  SegmentContext,
  SenderIdentity,
} from "./layout-signature.ts";
import {
  pastedMessages,
  senderWroteFirst,
  threadAuthorName,
} from "./layout-thread.ts";
import type { RepeatedRows } from "./layout-thread.ts";
import { onDomain } from "./mail-domain.ts";
import { meetingBlocks } from "./meeting.ts";
import {
  cardObjection,
  isSignOff,
  isReferenceLabel,
  isTemplateNotice,
  isWrappedDisclaimer,
  rowObjection,
} from "./signature-evidence.ts";
import { comparable, plainLine } from "./thread.ts";
import type { MailThread } from "./thread.ts";

/** A signature the layout pass adds, as a half-open line range. */
export interface LayoutMark {
  start: number;
  end: number;
  /** The rows stay visible; without it, the reader was already shown each of them. */
  signatureEvidence?: "layout" | "recurring";
  /** Typed text follows the card and may refer to it, so its rows stay visible for good. */
  typedBelow?: true;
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
  /** The rows of a block that an earlier signature of the same mailbox showed. */
  shownBefore?: RepeatedRows;
}

const placeholder = "\u0000";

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
    .every((line) => !line.trim() || isSignOff(plainLine(line)));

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

      if (reachRow.test(line) || isSignOff(plainLine(line))) {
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
  inHistory: (line: string) => boolean,
  pasted?: ReadonlySet<number>
): SegmentContext => {
  const { lines, thread } = input;
  const repeats = thread && senderWroteFirst(thread, pasted);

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

    if (isSignOff(row)) {
      return lines.slice(i, at);
    }
  }

  return previous === -1 ? [] : lines.slice(previous, at);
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
const writesOn = (lines: readonly string[], from: number, to: number) =>
  lines.slice(from, to).some((line) => rowObjection(line) !== undefined);

const thanks =
  /^(?:many |vielen |merci |muchas |mille )?(?:thanks|thank you|danke|dank|merci|gracias|grazie|bedankt|obrigad[oa])(?:[\s,.!]|$)/iu;

// A sign-off opens a signature. Below the first row of a block, it ends the contact details
// that the author typed into the message.
const closesBelow = (lines: readonly string[], split: LayoutSplit) => {
  const rows = lines.slice(split.start, split.end).flatMap((line) => {
    const row = plainLine(line);

    return row ? [row] : [];
  });

  return rows.slice(1).some((row) => isSignOff(row) || thanks.test(row));
};

export const channelRow = (line: string) => {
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
export const identifierLike = (line: string) =>
  /\p{N}/u.test(line) || accessRow(line);

const noticeRows = 40;

// A disclaimer that its client wrapped reads as a notice only as a whole paragraph. Such
// paragraphs directly below a signature belong to its footer.
const throughNotices = (
  lines: readonly string[],
  split: LayoutSplit,
  runEnd: number
): LayoutSplit => {
  let { end } = split;

  for (let start = end; start < runEnd;) {
    if (!lines[start].trim()) {
      start += 1;
      continue;
    }

    let stop = start;

    while (stop < runEnd && lines[stop].trim() && stop - start < noticeRows) {
      stop += 1;
    }

    const rows = lines.slice(start, stop);

    const notice =
      rows.length === 1
        ? isTemplateNotice(rows[0])
        : rows.every((row) => !quoted.test(row)) && isWrappedDisclaimer(rows);

    if (!notice) {
      break;
    }

    end = stop;
    start = stop;
  }

  return end === split.end ? split : { ...split, end };
};

const shortClosing = /^(?:br|kr|lg|mfg|vg)[,.!]?$/iu;

const signsOff = (line: string) => {
  const row = plainLine(line);

  return (
    isSignOff(row) ||
    shortClosing.test(row) ||
    (row.length <= 40 && thanks.test(row) && !rowObjection(line))
  );
};

// The sender signed off, at most a name or a logo follows, and the rows below hold their own
// mailbox. Whatever they typed further down, this is their signature.
const signedCard = (
  lines: readonly string[],
  split: LayoutSplit,
  runStart: number,
  mailbox?: string
) => {
  if (!signsForward(lines, split.start, split.cardEnd, mailbox)) {
    return false;
  }

  if (signsOff(lines[split.start])) {
    return true;
  }

  let rows = 0;

  for (let i = split.start - 1; i >= runStart && rows < 4; i -= 1) {
    if (!lines[i].trim()) {
      continue;
    }

    if (signsOff(lines[i])) {
      return true;
    }

    const f = lineFeatures(lines[i], i);

    if (!(f.nameLike || (f.image && !f.largeImage) || f.rule)) {
      return false;
    }

    rows += 1;
  }

  return false;
};

// "Best, Ada" or "Viele Grüße Ada Lind": a sign-off with up to two names on its row.
const signsOffByName = (line: string) => {
  const words = plainLine(line).split(/\s+/u);

  return (
    words.length <= 7 &&
    [1, 2].some(
      (names) =>
        words.length > names &&
        words.slice(-names).every((word) => /^\p{Lu}/u.test(word)) &&
        signsOff(words.slice(0, -names).join(" "))
    )
  );
};

// The message ends further down, with a sign-off or the sender's name alone on the last row.
const closesMessage = (rows: readonly string[], sender: SenderIdentity) => {
  const last = rows.findLast((row) => row.trim());

  const named =
    last !== undefined &&
    lineFeatures(last, 0).nameLike &&
    plainLine(last)
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .some((word) => sender.nameTokens.has(word));

  return named || rows.some((row) => signsOff(row) || signsOffByName(row));
};

const linkPath = /[\p{L}\d-]+\.[a-z]{2,}(?::\d+)?\/[^\s<>()[\]\\|]|[?#]\S/iu;

// A contact row with no mailbox but the sender's, and no link into a site.
const plainContact = (line: string, sender: SenderIdentity) => {
  const f = lineFeatures(line, 0);

  return (
    f.contactOnly &&
    !f.image &&
    !rowObjection(line) &&
    !linkPath.test(line) &&
    f.mailboxes.every((mailbox) => mailbox === sender.mailbox)
  );
};

const ownHomepage = (line: string, sender: SenderIdentity) => {
  const f = lineFeatures(line, 0);

  return (
    f.hosts.length > 0 &&
    !f.phones &&
    f.hosts.every((host) => sender.site && onDomain(host, sender.site)) &&
    plainContact(line, sender)
  );
};

// A signed card with typed text below it ends at the sender's mailbox, with the contact rows
// directly below and the homepage. Rows further down can belong to what was typed, such as an
// address above "Please deliver it there" or a colleague above "Please call him".
const ownRows = (
  lines: readonly string[],
  split: LayoutSplit,
  runEnd: number,
  sender: SenderIdentity
): LayoutSplit | undefined => {
  let end = split.start;

  while (
    end < split.cardEnd &&
    !lineFeatures(lines[end], end).mailboxes.includes(sender.mailbox ?? "")
  ) {
    end += 1;
  }

  if (end >= split.cardEnd) {
    return;
  }

  end += 1;

  while (
    end < runEnd &&
    lines[end].trim() &&
    plainContact(lines[end], sender)
  ) {
    end += 1;
  }

  let next = end;

  while (next < runEnd && !lines[next].trim()) {
    next += 1;
  }

  if (
    next > end &&
    next < runEnd &&
    !lines[next + 1]?.trim() &&
    ownHomepage(lines[next], sender)
  ) {
    end = next + 1;
  }

  // A message that closes further down has this block in its middle.
  return closesMessage(lines.slice(end, runEnd), sender)
    ? undefined
    : { ...split, cardEnd: end, end };
};

// A label row below the card's last contact row, such as a promotion "NEW: our newsletter",
// ends the signature above it instead of vetoing it, unless it holds an identifier. So does any
// row with an objection below the card, in its footer.
const beforeObjection = (
  lines: readonly string[],
  split: LayoutSplit
): LayoutSplit => {
  let below = split.cardEnd;

  for (let i = split.start; i < split.cardEnd; i += 1) {
    if (channelRow(lines[i]) && !rowObjection(lines[i])) {
      below = i + 1;
    }
  }

  for (let i = below; i < split.end; i += 1) {
    const objection = rowObjection(lines[i]);

    if (objection) {
      const inCard = i < split.cardEnd;

      // A link whose text and target disagree, a question or a request keeps its veto.
      if (inCard && (objection !== "label" || identifierLike(lines[i]))) {
        return split;
      }

      const end = trimEnd(lines, split.start, i);

      return { ...split, cardEnd: Math.min(split.cardEnd, end), end };
    }
  }

  return split;
};

// The signature in parts: rows that the reader was already shown, and rows that stay visible.
// Blank lines between two parts belong to the part above.
const partsOf = (input: LayoutInput, start: number, end: number) => {
  const marks: LayoutMark[] = [];
  const shown = input.shownBefore?.(start, end);

  for (let i = start; i < end; i += 1) {
    if (!input.lines[i].trim()) {
      continue;
    }

    const signatureEvidence = shown?.has(i) ? undefined : "layout";
    const last = marks.at(-1);

    if (last?.signatureEvidence !== signatureEvidence || !last) {
      marks.push({ end, signatureEvidence, start: i });

      if (last) {
        last.end = i;
      }
    }
  }

  return marks;
};

// Why the block is not the sender's signature.
const isObjected = (
  input: LayoutInput,
  runStart: number,
  split: LayoutSplit
) => {
  const { lines } = input;
  const lead = leadRows(lines, runStart, split.start);

  // At the top of its run, the block follows whatever ended the run above, such as a quote.
  let previous = runStart - 1;

  while (previous >= 0 && !lines[previous].trim()) {
    previous -= 1;
  }

  const above =
    lead.length || previous < 0 ? lead : lines.slice(previous, split.start);

  return (
    cardObjection(
      lines.slice(split.start, split.cardEnd),
      above,
      split.owned.size > 0
    ) !== undefined ||
    repeatedBelow(input, split) ||
    closesBelow(lines, split)
  );
};

const marksOf = (
  input: LayoutInput,
  [start, runEnd]: readonly [number, number],
  found: LayoutSplit,
  sender?: SenderIdentity
): LayoutMark[] => {
  const { lines } = input;
  const bounded = beforeObjection(lines, found);

  // Only a signature that kept its whole footer can continue into further notices.
  const split =
    bounded.end === found.end
      ? throughNotices(lines, bounded, runEnd)
      : bounded;

  if (
    !isObjected(input, start, split) &&
    !writesOn(lines, Math.max(found.end, split.end), runEnd)
  ) {
    return partsOf(input, split.start, split.end);
  }

  const own =
    sender && signedCard(lines, found, start, sender.mailbox)
      ? ownRows(lines, found, runEnd, sender)
      : undefined;

  // The typed text can refer to the card, so all of it stays visible, also when it was shown.
  return own && !isObjected(input, start, own)
    ? [
        {
          end: own.end,
          signatureEvidence: "layout",
          start: own.start,
          typedBelow: true,
        },
      ]
    : [];
};

const linkAlone =
  /^(?:<(?<angled>https?:\/\/[^\s<>]+)>|(?<bare>https?:\/\/\S+)|\[[^\][\n]*\]\((?<linked>https?:\/\/[^\s()]+)\))$/iu;

const profileHost =
  /(?:^|\.)(?:bsky|facebook|github|instagram|linkedin|mastodon|threads|tiktok|twitter|x|xing|youtube)\.[a-z]{2,}$/iu;

// A link alone on its row that leads into another organization's site, such as a portal,
// a shared document or a booking page, is part of the message even directly below a card.
export const contentLink = (line: string, site: string) => {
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

// The signature of one authored run, read up to its end or to a pasted message in it.
const splitRun = (
  input: LayoutInput,
  [start, runEnd, reach]: readonly [number, number, number],
  inHistory: (line: string) => boolean,
  pasted?: ReadonlySet<number>
) => {
  const { lines } = input;
  const protect = new Set<number>();
  const authored = authoredEnd(lines, start, runEnd);
  const context = segmentContext(input, protect, inHistory, pasted);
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
    return { end, sender: context.sender, split };
  }
};

/** Signatures that the layout of the authored runs shows and no card rule objects to. */
const signaturesOf = (input: LayoutInput, pasted?: ReadonlySet<number>) => {
  const marks: LayoutMark[] = [];
  const inHistory = historyKeys(input);

  for (const [start, runEnd, reach] of authoredRuns(input)) {
    const found = splitRun(input, [start, runEnd, reach], inHistory, pasted);

    if (found) {
      marks.push(
        ...marksOf(input, [start, found.end], found.split, found.sender)
      );
    }
  }

  return marks;
};

// The marks of one reading, cut down to what another reading allows: a line stays a signature
// only when both call it one, and stays hidden only when both hide it.
const agreed = (
  lines: readonly string[],
  marks: readonly LayoutMark[],
  other: readonly LayoutMark[]
) => {
  const allowed = new Map<number, LayoutMark>();

  for (const mark of other) {
    for (let i = mark.start; i < mark.end; i += 1) {
      allowed.set(i, mark);
    }
  }

  const kept: LayoutMark[] = [];

  for (const mark of marks) {
    let last: LayoutMark | undefined;

    for (let i = mark.start; i < mark.end; i += 1) {
      const also = allowed.get(i);

      if (!lines[i].trim()) {
        continue;
      }

      if (!also) {
        last = undefined;
        continue;
      }

      const signatureEvidence =
        mark.signatureEvidence ?? also.signatureEvidence;

      if (last && last.signatureEvidence === signatureEvidence) {
        last.end = i + 1;
      } else {
        last = { ...mark, end: i + 1, signatureEvidence, start: i };
        kept.push(last);
      }
    }
  }

  return kept;
};

/**
 * The signatures that the layout of the authored lines shows. A mail that the author pasted
 * in without a marker repeats rows as text, not as a template, so its rows do not count as
 * the sender's own. That reading may only take a signature away: it never adds one and never
 * hides a row that stays visible without it, because a sentence that opens an earlier mail
 * can also simply be typed again.
 */
export const layoutSignatures = (input: LayoutInput) => {
  const marks = signaturesOf(input);

  const pasted =
    input.thread && marks.length
      ? pastedMessages(
          input.thread,
          input.lines.filter((_, i) => input.open(i))
        )
      : undefined;

  return pasted?.size
    ? agreed(input.lines, signaturesOf(input, pasted), marks)
    : marks;
};
