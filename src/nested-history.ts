import type {
  MailDocument,
  MailSection,
  ParseOptions,
} from "./parse-sections.ts";
import { copiedMessage, historyDepth } from "./quoted-evidence.ts";
import { splitQuotedMailsOnce, withoutMarkers } from "./quoted-mails.ts";
import type { SplitMail, SplitPart } from "./quoted-mails.ts";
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
  /** `history` is folded with its section. `forward` is reserved for forwarded mails in
   * message sections, which a later version adds; this version only returns `history`. */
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

/** Read the own lines of one quoted mail like a first message from its sender. */
export type ReadQuotedMail = (
  text: string,
  context: {
    /** Adapter evidence, one line per line of `text`. */
    evidence?: string[];
    from?: string;
    /** Line ranges of `text` that stand for the history that the mail quotes. */
    history: (readonly [number, number])[];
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

class MailBuilder {
  private readonly input: NestedHistoryInput;

  /** The message that the last mail of each level copies. */
  private readonly copies: (string | undefined)[] = [];

  constructor(input: NestedHistoryInput) {
    this.input = input;
  }

  private at(line: number) {
    return this.input.offsets[line] ?? this.input.source.length;
  }

  private own(line: number, depth: number, lines = this.input.lines) {
    return withoutMarkers(lines[line], depth);
  }

  // The mail's lines from its first own text on, with quoted history made opaque, read like
  // a message of its own.
  private read(mail: SplitMail, first: number) {
    const { evidence, read } = this.input;
    const text: string[] = [];
    const marked: string[] = [];
    const history: [number, number][] = [];

    for (const part of mail.parts) {
      const from = Math.max(part.start, first);

      if (part.type === "quote" && part.end > first) {
        history.push([from - first, part.end - first]);
      }

      for (let line = from; line < part.end; line += 1) {
        const own = part.type === "own";

        text.push(own ? this.own(line, mail.quoteDepth) : opaque);

        if (evidence) {
          marked.push(own ? this.own(line, mail.quoteDepth, evidence) : opaque);
        }
      }
    }

    const sections = read(text.join("\n"), {
      evidence: evidence ? marked : undefined,
      from: mail.sender?.mailbox,
      history,
    });

    return assignments(text, sections);
  }

  // One entry per line from the end of the header on: the nested history it belongs to, or
  // the section that reading the mail put it into.
  private assign(mail: SplitMail) {
    const { quoteDepth, parts } = mail;
    let first = -1;

    for (const part of parts) {
      for (let line = part.start; line < part.end && first === -1; line += 1) {
        if (part.type === "own" && this.own(line, quoteDepth).trim()) {
          first = line;
        }
      }
    }

    const read = first === -1 ? [] : this.read(mail, first);
    const lines: Assigned[] = [];

    for (const part of parts) {
      const from = lines.length;

      for (let line = part.start; line < part.end; line += 1) {
        if (part.type === "quote") {
          lines.push({ key: part.start, part, type: "quote" });
        } else {
          lines.push(line < first || first === -1 ? lead : read[line - first]);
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

  build(mail: SplitMail, depth: number): QuotedMail {
    const start = this.at(mail.start);
    const end = this.at(mail.end);

    const quoted: QuotedMail = {
      children: this.sections(mail, depth),
      depth,
      end,
      kind: "history",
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

    // A mail that continues below an inline answer copies what its upper part copies.
    const copied =
      mail.continues || !this.input.thread
        ? this.copies[depth]
        : copiedMessage(this.input.lines, mail, this.input.thread);

    this.copies[depth] = copied;

    if (copied !== undefined) {
      quoted.messageId = copied;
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

/**
 * Add the mails that each history section quotes as `quoted`. The sections themselves stay as
 * they are: the tree hangs below them.
 */
export const nestHistory = (
  document: MailDocument,
  input: NestedHistoryInput
) => {
  const history = document.children.filter(({ type }) => type === "quote");

  if (!history.length) {
    return;
  }

  const { offsets } = input;

  const split = splitQuotedMailsOnce(
    input.lines,
    history.map(
      ({ start, end }) =>
        [lineAt(offsets, start), lineAt(offsets, end)] as const
    ),
    historyDepth(input.maxDepth)
  );

  const builder = new MailBuilder(input);

  for (const [i, section] of history.entries()) {
    const mails = split[i];

    if (mails) {
      section.quoted = mails.map((mail) => builder.build(mail, 1));
    }
  }
};
