// The layout pass: a third source of signature evidence after client markup and the card
// heuristic. It reads only lines both left as message, and it adds a signature only where the
// card heuristic has no objection to the block.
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
import { onDomain } from "./mail-domain.ts";
import { meetingBlocks } from "./meeting.ts";
import {
  cardObjection,
  isClosing,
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
    if (contactRow.test(lines[i])) {
      rows.add(comparable(lines[i]));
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

const marksOf = (
  input: LayoutInput,
  run: readonly [number, number],
  split: LayoutSplit,
  template: (line: string) => boolean
): LayoutMark[] => {
  const { lines } = input;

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
    writesOn(lines, split.end, run[1], template)
  ) {
    return [];
  }

  const { end, field } = footerEnd(lines, split, template);
  const cut = end < split.end;
  const confidence = cut && !field ? "possible" : split.confidence;

  const marks: LayoutMark[] = [
    {
      end: split.cardEnd,
      signatureEvidence: evidenceOf(confidence),
      start: split.start,
    },
  ];

  if (end > split.cardEnd) {
    const footer = cut ? "possible" : (split.footerConfidence ?? confidence);
    const signatureEvidence = evidenceOf(footer);

    if (signatureEvidence === marks[0].signatureEvidence) {
      marks[0].end = end;
    } else {
      marks.push({ end, signatureEvidence, start: split.cardEnd });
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

const credentialLabel =
  /^(?:login|log-?in|user(?:name)?|benutzer|passwor[dt]|kennwort|pin|code|zugang|access|account|konto|token|key|schlüssel|id)\b/iu;

const hrefs =
  /\]\(<?(?<href>https?:\/\/[^\s()<>]+)>?\)|(?<bare>(?:https?:\/\/|www\.)[^\s()<>[\]]+)/giu;

// A promotion row of the sender's organization, such as "NEW: our [newsletter](…)", is a
// label row to the card rules. It is footer text when the organization sent it before, every
// link in it leads to the organization's own site, and it holds no reference number or
// credential label.
const templateRow = (input: LayoutInput, site?: string) => {
  const repeats = input.thread && organizationRepeats(input.thread);

  return (line: string) => {
    if (!(site && repeats) || /\d{3}/u.test(line)) {
      return false;
    }

    const targets = [...line.matchAll(hrefs)].map(({ groups }) => {
      const href = groups?.href ?? groups?.bare ?? "";

      return /^https?:/iu.test(href) ? href : `https://${href}`;
    });

    const label = /^[*_\s]*(?<name>[^:：]{1,24})[:：]/u.exec(line)?.groups
      ?.name;

    return (
      targets.length > 0 &&
      targets.every(
        (href) => URL.canParse(href) && onDomain(new URL(href).hostname, site)
      ) &&
      !(label && credentialLabel.test(label.trim())) &&
      rowObjection(line) === "label" &&
      repeats(line)
    );
  };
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
  let template: ((line: string) => boolean) | undefined;

  for (const [start, runEnd, reach] of authoredRuns(input)) {
    const found = splitRun(input, [start, runEnd, reach], inHistory);

    if (found) {
      template ??= templateRow(input, found.site);
      marks.push(...marksOf(input, [start, found.end], found.split, template));
    }
  }

  return marks;
};
