import { pastedMessage } from "./conventions.ts";
import type {
  MailDocument,
  MailSection,
  ParseOptions,
} from "./parse-sections.ts";
import { chainThreads } from "./quoted-chain.ts";
import {
  copiedMessage,
  historyDepth,
  namedMailboxes,
} from "./quoted-evidence.ts";
import {
  everyMail,
  splitQuotedMailsOnce,
  withoutMarkers,
} from "./quoted-mails.ts";
import type { SplitMail, SplitPart, SplitRange } from "./quoted-mails.ts";
import type { MailThread } from "./thread.ts";

/** What introduces a quoted mail: a header block, an attribution or a banner. */
export interface QuotedMailHeader {
  /** How the boundary is written. A header block under a banner is a `header`. */
  format: "attribution" | "banner" | "header";
  /** UTF-16 offsets into the source, from the first row of the header to the mail's text.
   * Blank lines that open a history section stand in the mail above its header. */
  start: number;
  end: number;
  /** The sender: the name as written and the mailbox in lower case. */
  from?: { name?: string; mailbox?: string };
  /** Field values as written, without label and formatting. Dates are not parsed. */
  date?: string;
  to?: string;
  cc?: string;
  subject?: string;
}

/** One mail that a history section quotes. */
export interface QuotedMail {
  type: "mail";
  /** `history` for a mail in reply history, which is folded with its section. `forward` for a
   * mail that a message section forwards: it stays visible like the text around it, and the
   * history and the signatures inside it are sections of their own to fold. */
  kind: "forward" | "history";
  /** 1 for a mail directly in a section of the message, 2 for a mail that it quotes. */
  depth: number;
  /** UTF-16 offsets into the same source as every other section. */
  start: number;
  end: number;
  value: string;
  /** Absent when nothing introduces the mail: a deeper quote level, history that starts
   * without a header, or a mail that continues below an inline answer. */
  header?: QuotedMailHeader;
  /** The mail continues one of the history section above, which an inline answer interrupted. */
  continues?: true;
  /** Quote markers in front of the mail's own lines. `value` keeps them. */
  quoteDepth: number;
  /** With a thread: the identifier of the earlier message of the conversation that this mail
   * copies. Absent for a mail that the conversation does not hold. */
  messageId?: string;
  /** Message, signature and quote sections that cover the mail from the end of its header,
   * or from its start without one.
   * A `quote` section holds the next older mails in `quoted`. */
  children: MailSection[];
}

/**
 * Read the own lines of one quoted mail: like a first message from its sender, or with
 * `thread` like the message of a conversation that stands at the thread's position.
 */
export type ReadQuotedMail = (
  text: string,
  context: {
    /** Adapter evidence, one line per line of `text`. */
    evidence?: string[];
    from?: string;
    /** Line ranges of `text` that stand for the history that the mail quotes. */
    history: (readonly [number, number])[];
    thread?: MailThread;
  }
) => MailSection[];

export interface NestedHistoryInput {
  source: string;
  /** The source lines, with protected lines made opaque. */
  lines: readonly string[];
  offsets: readonly number[];
  evidence?: readonly string[];
  maxDepth?: number;
  read: ReadQuotedMail;
  /** The conversation, to link a quoted mail to the message that it copies. */
  thread?: MailThread;
  /** Whether a quoted mail is read with the mails before it, see `history.evidence`. */
  peers?: boolean;
  /** The caller's `layout` option, which the readings depend on. */
  layout?: boolean;
  /** Line ranges that client markup marks as a forwarded message. */
  forwards?: readonly (readonly [number, number])[];
}

// Stands for a line of quoted history where a mail is read on its own.
const opaque = "\u0000";

interface Assigned {
  type: MailSection["type"];
  /** Lines of one section share a key. */
  key: number | string;
  signatureEvidence?: MailSection["signatureEvidence"];
  part?: SplitPart;
}

const lead: Assigned = { key: "lead", type: "message" };

// The section that the reader put each line of the text into.
const assignments = (text: string[], sections: readonly MailSection[]) => {
  const assigned: Assigned[] = [];
  let offset = 0;
  let index = 0;

  for (const line of text) {
    while (index < sections.length - 1 && sections[index].end <= offset) {
      index += 1;
    }

    const { signatureEvidence, type } = sections[index];

    assigned.push({ key: index, signatureEvidence, type });
    offset += line.length + 1;
  }

  return assigned;
};

// Reading a mail on its own gives blank lines next to its quoted history to that history.
// Here they are the mail's own lines: they join the section below them, or else the one above.
const settle = (lines: Assigned[], from: number) => {
  let next: Assigned | undefined;

  for (let i = lines.length - 1; i >= from; i -= 1) {
    if (lines[i].type === "quote") {
      lines[i] = next ?? lines[i];
    } else {
      next = lines[i];
    }
  }

  let previous: Assigned | undefined;

  for (let i = from; i < lines.length; i += 1) {
    if (lines[i].type === "quote") {
      lines[i] = previous ?? lead;
    } else {
      previous = lines[i];
    }
  }
};

/** Who a quoted mail is read as, and the thread of what was shown before it. */
interface MailReader {
  from?: string;
  thread?: MailThread;
}

// What a quoted mail is read from: its lines from the first own text on.
interface MailText {
  /** The body line of the first own text, or -1 for a mail without any. */
  first: number;
  text: string[];
  /** Adapter evidence for the lines of `text`. */
  marked?: string[];
  history: [number, number][];
}

// The readings of the quoted mails of a conversation, by what was read. They live as long as
// its index does.
const readings = new WeakMap<object, Map<string, readonly Assigned[]>>();

// Whether the plain reading of a line stands against a reading that knows more: its signature
// where the other reads message, and its certainty where the other is less sure.
const stands = (plain: Assigned, informed: Assigned) =>
  plain.type === "signature" &&
  (informed.type === "message" ||
    (informed.type === "signature" &&
      !plain.signatureEvidence &&
      informed.signatureEvidence !== undefined));

// A reading with the mails that were shown before may only add: a signature of the plain
// reading stays one, and stays certain where it was. A blank line of a signature goes with
// the signature above it, or else with the one below.
const added = (
  text: readonly string[],
  plain: readonly Assigned[],
  informed: readonly Assigned[]
): Assigned[] => {
  const lines = informed.map((line, i) =>
    text[i].trim() && stands(plain[i], line)
      ? { ...plain[i], key: `plain ${plain[i].key}` }
      : line
  );

  // The next line with text below each line.
  const below: (Assigned | undefined)[] = [];
  let next: Assigned | undefined;

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    below[i] = next;
    next = text[i].trim() ? lines[i] : next;
  }

  let above: Assigned | undefined;

  for (let i = 0; i < lines.length; i += 1) {
    if (text[i].trim()) {
      above = lines[i];
    } else if (lines[i].type === "signature" || plain[i].type === "signature") {
      const signature = [above, below[i]].find(
        (line) => line?.type === "signature"
      );

      lines[i] = signature ?? lines[i];
    }
  }

  return lines;
};

class MailBuilder {
  private readonly input: NestedHistoryInput;
  private readonly mails: readonly SplitMail[];
  private readonly texts = new Map<SplitMail, MailText>();

  /** The position of the message that a mail copies. */
  private readonly copied = new Map<SplitMail, number>();

  /** The message that the last mail of each level copies. */
  private readonly copies: (number | undefined)[] = [];

  /** The readings of quoted mails, kept with the conversation. */
  private readonly readings: Map<string, readonly Assigned[]>;

  private names?: ReturnType<typeof namedMailboxes>;
  private chain?: Map<SplitMail, MailThread | undefined>;

  constructor(input: NestedHistoryInput, mails: readonly SplitMail[]) {
    this.input = input;
    this.mails = mails;

    const key = input.thread?.index;
    const kept = (key && readings.get(key)) ?? new Map();

    if (key) {
      readings.set(key, kept);
    }

    this.readings = kept;
  }

  private at(line: number) {
    return this.input.offsets[line] ?? this.input.source.length;
  }

  private own(line: number, depth: number, lines = this.input.lines) {
    return withoutMarkers(lines[line], depth);
  }

  private firstText({ parts, quoteDepth }: SplitMail) {
    for (const part of parts) {
      for (let line = part.start; line < part.end; line += 1) {
        if (part.type === "own" && this.own(line, quoteDepth).trim()) {
          return line;
        }
      }
    }

    return -1;
  }

  // The mail's lines from its first own text on, with quoted history made opaque.
  private textOf(mail: SplitMail) {
    const known = this.texts.get(mail);

    if (known) {
      return known;
    }

    const { evidence } = this.input;
    const first = this.firstText(mail);
    const found: MailText = { first, history: [], text: [] };
    const marked: string[] = [];

    for (const part of first === -1 ? [] : mail.parts) {
      // However long the history is that a mail quotes, one line stands for it: the same
      // mail reads the same wherever it is quoted.
      if (part.type === "quote" && part.end > first) {
        found.history.push([found.text.length, found.text.length + 1]);
        found.text.push(opaque);
        marked.push(opaque);
      }

      for (
        let line = Math.max(part.start, first);
        part.type === "own" && line < part.end;
        line += 1
      ) {
        found.text.push(this.own(line, mail.quoteDepth));

        if (evidence) {
          marked.push(this.own(line, mail.quoteDepth, evidence));
        }
      }
    }

    if (evidence) {
      found.marked = marked;
    }

    this.texts.set(mail, found);

    return found;
  }

  // The mailbox that a mail came from: the one in its header, or the one that its name
  // belongs to among the participants.
  private mailboxOf({ sender }: SplitMail) {
    if (sender?.mailbox || !this.input.peers) {
      return sender?.mailbox;
    }

    this.names ??= namedMailboxes(this.mails, this.input.thread);

    return this.names(sender?.name);
  }

  // The mails of the body as a conversation of their own, the deepest and oldest first.
  private chainThread(mail: SplitMail) {
    if (!this.chain) {
      const oldestFirst = this.mails.toReversed();

      const threads = chainThreads(
        oldestFirst.map((quoted) => ({
          ...this.textOf(quoted),
          mailbox: this.mailboxOf(quoted),
          name: quoted.sender?.name,
        }))
      );

      this.chain = new Map(
        oldestFirst.map((quoted, at) => [quoted, threads[at]])
      );
    }

    return this.chain.get(mail);
  }

  // What was shown before a quoted mail. For a copy of a message of the conversation these
  // are the messages before that message, and for a mail that only the history holds, the
  // mails below it in the body.
  private readerOf(mail: SplitMail): MailReader {
    const from = this.mailboxOf(mail);
    const { peers, thread } = this.input;
    const at = this.copied.get(mail);

    if (!peers) {
      return { from };
    }

    if (!thread || at === undefined) {
      return { from, thread: this.chainThread(mail) };
    }

    const { index } = thread;
    const sender = index.mailboxes?.[at] ?? from;

    const { authors, mailboxes } = index;

    // Without another message of the same sender, the conversation shows nothing more.
    const alone = !authors.some(
      (author, other) =>
        other !== at &&
        (sender && mailboxes?.[other]
          ? mailboxes[other] === sender
          : Boolean(author) && author === authors[at])
    );

    if (alone) {
      return { from: from ?? sender };
    }

    const original: MailThread = {
      at,
      index,
      normalizeLine: index.messages?.[at].normalizeLine,
    };

    if (sender) {
      original.from = sender;
    }

    return { from: from ?? sender, thread: original };
  }

  // The section that each line of the mail's text belongs to. The mail is read like a first
  // message from the mailbox in its header. Where more is known, a sender that its name
  // resolves to or mails that were shown before it, it is read once more with that, and that
  // reading only adds to the first.
  private read(mail: SplitMail) {
    const { history, marked, text } = this.textOf(mail);
    const { from, thread } = this.readerOf(mail);
    const body = text.join("\n");
    const written = mail.sender?.mailbox;

    // Later messages of a conversation quote the same mails again.
    const key = [
      this.input.layout,
      history.join(";"),
      marked?.join("\n"),
      body,
    ].join("\u0001");

    const context = { evidence: marked, history };

    const plain = this.once(`plain ${written} ${key}`, () =>
      assignments(text, this.input.read(body, { ...context, from: written }))
    );

    if (!thread && from === written) {
      return plain;
    }

    const informed = () =>
      added(
        text,
        plain,
        assignments(text, this.input.read(body, { ...context, from, thread }))
      );

    // What the mails of this body show depends on the body. The position of a message of the
    // conversation does not, and neither does a sender.
    const at = this.copied.get(mail);

    return thread && at === undefined
      ? informed()
      : this.once(`${at} ${from} ${written} ${key}`, informed);
  }

  private once(key: string, read: () => readonly Assigned[]) {
    const known = this.readings.get(key);

    if (known) {
      return known;
    }

    const found = read();

    this.readings.set(key, found);

    return found;
  }

  // One entry per line from the end of the header on: the nested history it belongs to, or
  // the section that reading the mail put it into.
  private assign(mail: SplitMail) {
    const { first } = this.textOf(mail);
    const read = first === -1 ? [] : this.read(mail);
    const lines: Assigned[] = [];
    let next = 0;

    for (const part of mail.parts) {
      const from = lines.length;

      // In the text that was read, one line stands for a quoted part.
      next += part.type === "quote" && part.end > first && first !== -1 ? 1 : 0;

      for (let line = part.start; line < part.end; line += 1) {
        if (part.type === "quote") {
          lines.push({ key: part.start, part, type: "quote" });
        } else if (line < first || first === -1) {
          lines.push(lead);
        } else {
          lines.push(read[next]);
          next += 1;
        }
      }

      if (part.type === "own") {
        settle(lines, from);
      }
    }

    return lines;
  }

  private sections(mail: SplitMail, depth: number) {
    const sections: MailSection[] = [];
    const lines = this.assign(mail);
    let from = 0;

    for (let to = 1; to <= lines.length; to += 1) {
      const { key, part, signatureEvidence, type } = lines[from];

      if (lines[to]?.key === key && lines[to].type === type) {
        continue;
      }

      const start = this.at(mail.bodyStart + from);
      const end = this.at(mail.bodyStart + to);
      const previous = sections.at(-1);
      const value = this.input.source.slice(start, end);
      const mails = part?.type === "quote" ? part.mails : undefined;

      if (
        previous?.type === type &&
        !mails &&
        !previous.quoted &&
        (type !== "signature" || key === "lead")
      ) {
        // Blank lines above the mail's text and history beyond a cap join what stands above.
        previous.end = end;
        previous.value += value;
      } else {
        const section: MailSection = { end, start, type, value };

        if (signatureEvidence) {
          section.signatureEvidence = signatureEvidence;
        }

        if (mails) {
          section.quoted = mails.map((nested) => this.build(nested, depth + 1));
        }

        sections.push(section);
      }

      from = to;
    }

    return sections;
  }

  // A mail that continues below an inline answer copies what its upper part copies.
  private link(mail: SplitMail, depth: number) {
    const { thread } = this.input;

    const at =
      mail.continues || !thread
        ? this.copies[depth]
        : copiedMessage(this.input.lines, mail, thread);

    this.copies[depth] = at;

    if (at !== undefined) {
      this.copied.set(mail, at);
    }

    return at === undefined ? undefined : thread?.index.messages?.[at].id;
  }

  build(
    mail: SplitMail,
    depth: number,
    kind: QuotedMail["kind"] = "history"
  ): QuotedMail {
    const start = this.at(mail.start);
    const end = this.at(mail.end);
    const messageId = this.link(mail, depth);

    const quoted: QuotedMail = {
      children: this.sections(mail, depth),
      depth,
      end,
      kind,
      quoteDepth: mail.quoteDepth,
      start,
      type: "mail",
      value: this.input.source.slice(start, end),
    };

    if (mail.header) {
      quoted.header = {
        ...mail.header,
        end: this.at(mail.bodyStart),
        start: this.at(mail.headerStart ?? mail.start),
      };
    }

    if (mail.continues) {
      quoted.continues = true;
    }

    if (messageId !== undefined) {
      quoted.messageId = messageId;
    }

    return quoted;
  }
}

// The first line that starts at or after an offset.
const lineAt = (offsets: readonly number[], offset: number) => {
  let low = 0;
  let high = offsets.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (offsets[middle] < offset) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
};

/** The options with `history.nested` switched on unless the caller switched it off. */
export const withNestedHistory = (
  options: ParseOptions = {}
): ParseOptions => ({
  ...options,
  history: { ...options.history, nested: options.history?.nested ?? true },
});

// Rows between the start of a forward and the header that the splitter finds for it: a
// banner, a rule and blank lines.
const maxForwardLead = 4;

// Where a forwarded mail starts in the lines of a message section: where client markup marks
// a forward, or at a banner or a header block that the author pasted. The forward runs to the
// end of its section.
const forwardStart = (
  { forwards, lines }: NestedHistoryInput,
  start: number,
  end: number
) => {
  let marked = end;

  for (const [from, to] of forwards ?? []) {
    if (from < end && to > start) {
      marked = Math.min(marked, Math.max(from, start));
    }
  }

  for (let line = start; line < marked; line += 1) {
    if (pastedMessage(lines, line)) {
      return { marked: false, start: line };
    }
  }

  return marked < end ? { marked: true, start: marked } : undefined;
};

// Without client markup, a forward is one only where the splitter finds its header as well.
const opensForward = (mails: readonly SplitMail[], start: number) =>
  mails[0].header !== undefined &&
  (mails[0].headerStart ?? mails[0].start) - start <= maxForwardLead;

interface Target {
  section: MailSection;
  range: SplitRange;
  /** Whether client markup marks the forward; history needs no mark. */
  marked: boolean;
}

// The sections that hold quoted mails with the lines to split: history as a whole, and a
// message from the start of a forward on.
const targetsOf = (document: MailDocument, input: NestedHistoryInput) => {
  const targets: Target[] = [];

  for (const section of document.children) {
    const start = lineAt(input.offsets, section.start);
    const end = lineAt(input.offsets, section.end);

    const forward =
      section.type === "message" ? forwardStart(input, start, end) : undefined;

    if (section.type === "quote") {
      targets.push({ marked: true, range: [start, end], section });
    } else if (forward) {
      targets.push({
        marked: forward.marked,
        range: [forward.start, end, "forward"],
        section,
      });
    }
  }

  return targets;
};

/**
 * Add the mails that each history section quotes, and the mails that a message section
 * forwards, as `quoted`. The sections themselves stay as they are: the tree hangs below them.
 */
export const nestHistory = (
  document: MailDocument,
  input: NestedHistoryInput
) => {
  const targets = targetsOf(document, input);

  if (!targets.length) {
    return;
  }

  const split = splitQuotedMailsOnce(
    input.lines,
    targets.map(({ range }) => range),
    historyDepth(input.maxDepth)
  );

  const found = targets.flatMap(({ marked, range, section }, i) => {
    const mails = split[i];

    return mails && (marked || opensForward(mails, range[0]))
      ? [{ kind: range[2] ?? ("history" as const), mails, section }]
      : [];
  });

  const builder = new MailBuilder(
    input,
    found.flatMap(({ mails }) => everyMail(mails))
  );

  for (const { kind, mails, section } of found) {
    section.quoted = mails.map((mail) => builder.build(mail, 1, kind));
  }
};
