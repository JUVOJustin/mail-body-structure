import type { QuotedMail } from "./nested-history.ts";
import type { MailSection } from "./parse-sections.ts";
import { keepsAuthoredText } from "./signature-evidence.ts";

export interface MailAnnotationOptions {
  /**
   * Leave out the sections that authored text hides: quotes and signatures for which
   * `keepsAuthoredText` is false. `stripMailAnnotations` cannot restore them. A forwarded
   * mail is authored content of its message and stays whole, with its blocks.
   */
  omitHidden?: boolean;
  /**
   * Write the quoted mails of a history section as `mail` blocks inside its `history` block,
   * with their own `signature` and `history` blocks, and the mails that a message forwards
   * as `mail` blocks of the body (default `true`). Pass `false` for one flat `history` block
   * per section and bare message text, as 0.7.0 wrote them.
   */
  nested?: boolean;
}

const minimumFence = 3;
const minFencePrefix = ":::";

const evidenceValues = new Set<string>([
  "layout",
  "position",
  "recurring",
  "sender",
]);

// A fence can stand at an offset that starts a line, never between CR and LF.
const startsLine = (source: string, at: number) =>
  at === 0 ||
  source[at - 1] === "\n" ||
  (source[at - 1] === "\r" && source[at] !== "\n");

// Start of the line if `at` follows at most three spaces from a line boundary, else -1.
const lineStartBefore = (text: string, at: number) => {
  let start = at;

  while (start > 0 && at - start < 3 && text[start - 1] === " ") {
    start -= 1;
  }

  return startsLine(text, start) ? start : -1;
};

// Longest leading colon run of at least `minimumFence` colons (0 if none reach 3).
// Both `annotateMailBody` and `stripMailAnnotations` treat 0, 1 and 2 identically.
const longestRun = (text: string) => {
  let longest = 0;

  for (let at = text.indexOf(minFencePrefix); at !== -1;) {
    let end = at + minimumFence;

    while (end < text.length && text[end] === ":") {
      end += 1;
    }

    if (lineStartBefore(text, at) !== -1) {
      longest = Math.max(longest, end - at);
    }

    at = text.indexOf(minFencePrefix, end);
  }

  return longest;
};

const longestOf = (runs: readonly number[]) => {
  let longest = 0;

  for (const run of runs) {
    longest = Math.max(longest, run);
  }

  return longest;
};

const endsLine = (text: string) => text.endsWith("\n") || text.endsWith("\r");

const label = (section: MailSection) => {
  if (section.type === "quote") {
    return "history";
  }

  return section.signatureEvidence
    ? `signature{evidence="${section.signatureEvidence}"}`
    : "signature";
};

// The sender of a quoted mail as an attribute: its mailbox, or else its name, without NUL
// characters, which stored text cannot hold. A value that the attribute cannot hold is left
// out.
const mailLabel = ({ header, kind }: QuotedMail) => {
  const from = (header?.from?.mailbox ?? header?.from?.name)?.replaceAll(
    "\0",
    ""
  );

  const attributes = [
    ...(from && !/["\r\n]/u.test(from) ? [`from="${from}"`] : []),
    ...(kind === "forward" ? ['kind="forward"'] : []),
  ];

  return attributes.length ? `mail{${attributes.join(" ")}}` : "mail";
};

const hidden = (section: MailSection) =>
  section.type === "quote" ||
  (section.type === "signature" &&
    !keepsAuthoredText(section.signatureEvidence));

const checkSection = (source: string, section: MailSection, at: number) => {
  const { start, end, type } = section;

  if (start !== at) {
    throw new RangeError(
      `A mail section starts at ${start} where ${at} was expected; sections must cover the source in order, without gaps or overlaps`
    );
  }

  if (end < start || end > source.length) {
    throw new RangeError(
      `A mail section ends at ${end}, outside ${start} to ${source.length}`
    );
  }

  if (section.value !== source.slice(start, end)) {
    throw new RangeError(
      `The value of the mail section from ${start} to ${end} differs from that range of the source`
    );
  }

  if (type !== "message" && !startsLine(source, start)) {
    throw new RangeError(
      `A ${type} section must start at a line boundary, not at ${start}`
    );
  }

  if (type !== "message" && end < source.length && !startsLine(source, end)) {
    throw new RangeError(
      `A ${type} section must end at a line boundary or the end of the source, not at ${end}`
    );
  }
};

const checkCover = (
  source: string,
  sections: readonly MailSection[],
  from: number,
  to: number,
  nested: boolean
) => {
  let at = from;

  for (const section of sections) {
    checkSection(source, section, at);
    at = section.end;

    if (nested && section.quoted) {
      // oxlint-disable-next-line no-use-before-define -- sections and mails hold each other
      checkQuoted(source, section, section.quoted);
    }
  }

  if (at !== to) {
    throw new RangeError(
      `The mail sections end at ${at}, before the end of the ${from === 0 && to === source.length ? "source" : "quoted mail"} at ${to}`
    );
  }
};

// A mail continues its section at `at` with the text of its range, and its header lies in it.
const checkMail = (source: string, mail: QuotedMail, at: number) => {
  const body = mail.header?.end ?? mail.start;

  if (
    mail.start !== at ||
    (mail.header?.start ?? body) < mail.start ||
    body < (mail.header?.start ?? mail.start) ||
    body > mail.end ||
    mail.value !== source.slice(mail.start, mail.end) ||
    !startsLine(source, mail.start) ||
    (body < source.length && !startsLine(source, body))
  ) {
    throw new RangeError(
      `The quoted mail from ${mail.start} to ${mail.end} does not continue its section at ${at} with the text of that range`
    );
  }

  return body;
};

// Quoted mails cover their history section, forwarded mails their message section from the
// first one on, and a mail's sections cover it from the end of its header.
const checkQuoted = (
  source: string,
  section: MailSection,
  mails: readonly QuotedMail[]
) => {
  const forwards = section.type === "message";
  let at = forwards ? (mails[0]?.start ?? section.end) : section.start;

  if (at < section.start) {
    throw new RangeError(
      `The forwarded mail from ${at} starts before its message section at ${section.start}`
    );
  }

  for (const mail of mails) {
    if ((mail.kind === "forward") !== forwards) {
      throw new RangeError(
        `The quoted mail from ${mail.start} to ${mail.end} is of kind ${mail.kind} in a ${section.type} section; a message section holds forwarded mails and a history section the mails of the history`
      );
    }

    checkCover(
      source,
      mail.children,
      checkMail(source, mail, at),
      mail.end,
      true
    );
    at = mail.end;
  }

  if (at !== section.end || section.type === "signature") {
    throw new RangeError(
      `The quoted mails of the ${section.type} section from ${section.start} to ${section.end} end at ${at}; they must cover a history section, or a message section from the first forwarded mail on`
    );
  }
};

/** Bare text, or with a `label` a fenced block that holds text and further blocks. */
interface Part {
  label?: string;
  text: string;
  parts: Part[];
}

const bare = (text: string): Part => ({ parts: [], text });

const push = (parts: Part[], part: Part) => {
  const previous = parts.at(-1);

  if (part.label !== undefined) {
    parts.push(part);
  } else if (previous && previous.label === undefined) {
    previous.text += part.text;
  } else if (part.text) {
    parts.push(part);
  }
};

// A section as parts: bare text for a message, a block for history and signatures. A
// message that forwards mails is its note as text and one `mail` block for each of them.
const sectionParts = (
  source: string,
  section: MailSection,
  nested: boolean
): Part[] => {
  const mails = nested ? section.quoted : undefined;

  if (section.type === "message" && !mails?.length) {
    return [bare(section.value)];
  }

  if (!mails) {
    return [{ label: label(section), parts: [bare(section.value)], text: "" }];
  }

  const blocks = mails.map((mail): Part => {
    const parts: Part[] = [];

    // The rows that introduce the mail stay bare text at the top of its block.
    push(parts, bare(source.slice(mail.start, mail.header?.end ?? mail.start)));

    for (const child of mail.children) {
      for (const part of sectionParts(source, child, nested)) {
        push(parts, part);
      }
    }

    return { label: mailLabel(mail), parts, text: "" };
  });

  return section.type === "message"
    ? [bare(source.slice(section.start, mails[0].start)), ...blocks]
    : [{ label: "history", parts: blocks, text: "" }];
};

// The levels of blocks below a part: none for text and for a block that holds only text.
const levels = (part: Part): number =>
  part.label === undefined
    ? -1
    : 1 + Math.max(-1, ...part.parts.map((inside) => levels(inside)));

const longestIn = (part: Part): number =>
  part.label === undefined
    ? longestRun(part.text)
    : longestOf(part.parts.map((inside) => longestIn(inside)));

const textOf = (part: Part): string =>
  part.label === undefined
    ? part.text
    : part.parts.map((inside) => textOf(inside)).join("");

const written = (part: Part, fence: number, last: boolean): string => {
  if (part.label === undefined) {
    return part.text;
  }

  const content = part.parts
    .map((inside, i) =>
      written(inside, fence - 1, last && i === part.parts.length - 1)
    )
    .join("");

  const colons = ":".repeat(fence);
  const opening = `${colons}${part.label}\n${content}`;

  // Content without a final line ending only ends the body. The serializer then adds the line
  // ending, and the closing fence has none, so the stripped text ends where the source does.
  if (content && !endsLine(content)) {
    if (!last) {
      throw new RangeError(
        "A history, signature or forwarded mail without a final line ending must end the source"
      );
    }

    return `${opening}\n${colons}`;
  }

  return `${opening}${colons}\n`;
};

type BlockLabel = "forward" | "history" | "mail" | "message" | "signature";

const mailOpening =
  /^mail(?:\{from="[^"\r\n]*"(?<named> kind="forward")?\}|(?<bare>\{kind="forward"\}))?$/u;

// A `mail` block with `kind="forward"` is a forwarded mail, any other a mail in history.
const mailBlock = (rest: string): BlockLabel | undefined => {
  const groups = mailOpening.exec(rest)?.groups;

  if (!groups) {
    return;
  }

  return groups.named || groups.bare ? "forward" : "mail";
};

const blockLabel = (rest: string): BlockLabel | undefined => {
  if (rest === "history" || rest === "message" || rest === "signature") {
    return rest;
  }

  if (rest.startsWith("mail")) {
    return mailBlock(rest);
  }

  const evidence = /^signature\{evidence="(?<value>[a-z]+)"\}$/u.exec(rest)
    ?.groups?.value;

  return evidence !== undefined && evidenceValues.has(evidence)
    ? "signature"
    : undefined;
};

// The blocks that the body holds, a forwarded mail among them, and those that a block of
// each label holds one colon shorter. Message and signature blocks hold text only.
const bodyBlocks: readonly BlockLabel[] = [
  "forward",
  "history",
  "message",
  "signature",
];

const blocksInside: Record<BlockLabel, readonly BlockLabel[]> = {
  forward: ["history", "signature"],
  history: ["mail"],
  mail: ["history", "signature"],
  message: [],
  signature: [],
};

interface Fences {
  /** The colons of each fence. */
  length: number;
  /** The labels that can open a block here. */
  labels: readonly BlockLabel[];
  /** The blocks cover the text: none of it stands outside them. */
  cover?: boolean;
}

// Locate the end of a line starting at or before `from`, and its line ending.
const findLineEnd = (text: string, from: number) => {
  const len = text.length;
  let end = from;

  while (end < len) {
    const ch = text[end];

    if (ch === "\n") {
      return { end, ending: "\n", next: end + 1 };
    }

    if (ch === "\r") {
      const crlf = text[end + 1] === "\n";

      return {
        end,
        ending: crlf ? "\r\n" : "\r",
        next: end + (crlf ? 2 : 1),
      };
    }

    end += 1;
  }

  return { end: len, ending: "", next: len };
};

// Validate a closing fence line and return the block body inside it, or undefined when invalid.
const closeBlockValue = (
  text: string,
  opened: number,
  lineStart: number,
  rest: string,
  ending: string
): string | undefined => {
  if (rest || (ending !== "\n" && ending !== "")) {
    return;
  }

  const value = text.slice(opened, lineStart);

  // A closing fence without a line ending follows the one the serializer added.
  if (!ending) {
    if (!value.endsWith("\n") || value.endsWith("\r\n")) {
      return;
    }

    return value.slice(0, -1);
  }

  return value;
};

// The text between the fences of `length` colons, with the blocks inside each of them read
// the same way one colon shorter. Undefined when those lines are no valid sequence of fences.
const withoutFences = (text: string, fences: Fences): string | undefined => {
  const { cover, labels, length } = fences;
  const fence = ":".repeat(length);
  let at = text.indexOf(fence);

  if (at === -1) {
    return cover ? undefined : text;
  }

  const parts: string[] = [];
  let copied = 0;
  let opened = -1;
  let block: BlockLabel | undefined;
  let outside = 0;
  let blocks = 0;

  // Jump directly between occurrences of `fence` instead of splitting every line.
  while (at !== -1) {
    let runEnd = at + length;

    while (runEnd < text.length && text[runEnd] === ":") {
      runEnd += 1;
    }

    const lineStart = lineStartBefore(text, at);

    if (lineStart === -1 || runEnd - at !== length) {
      at = text.indexOf(fence, runEnd);
      continue;
    }

    // Indented fence of exact `length` colons does not start with `fence`.
    if (lineStart !== at) {
      return;
    }

    const { end, ending, next } = findLineEnd(text, runEnd);
    const rest = text.slice(runEnd, end);

    if (block === undefined) {
      block = blockLabel(rest);

      if (!(block && labels.includes(block)) || ending !== "\n") {
        return;
      }

      parts.push(text.slice(copied, lineStart));
      outside += lineStart - copied;
      opened = next;
      copied = next;
      at = text.indexOf(fence, next);
      continue;
    }

    const value = closeBlockValue(text, opened, lineStart, rest, ending);

    if (value === undefined) {
      return;
    }

    // oxlint-disable-next-line no-use-before-define -- blocks hold blocks
    parts.push(inner(value, block, length - 1));
    copied = next;
    block = undefined;
    blocks += 1;
    at = text.indexOf(fence, next);
  }

  if (block !== undefined) {
    return;
  }

  parts.push(text.slice(copied));
  outside += text.length - copied;

  // History is split into mails entirely or not at all.
  return cover && (outside > 0 || blocks === 0) ? undefined : parts.join("");
};

// The content of a block. In a history block, lines with one colon less are the fences of its
// mails when the mails cover it; in a mail block, they are the fences of its history and
// signature blocks when they pair up. Anything else is text.
const inner = (value: string, block: BlockLabel, length: number) => {
  const labels = blocksInside[block];

  if (!labels.length || length < minimumFence) {
    return value;
  }

  return (
    withoutFences(value, { cover: block === "history", labels, length }) ??
    value
  );
};

/**
 * Remove the fences that `annotateMailBody` wrote and return the body. The fences are the
 * lines with the longest run of leading colons: `history`, `signature` and `message` blocks
 * and the `mail{… kind="forward"}` blocks of forwarded mails. Inside a `history` block, the lines with one
 * colon less are the fences of its `mail` blocks, and inside a `mail` block those of its
 * `history` and `signature` blocks, level by level. Text whose longest lines are not a valid
 * sequence of such fences, or that has none of three or more colons, comes back unchanged;
 * so does the content of a block whose shorter lines are no valid sequence.
 */
export const stripMailAnnotations = (text: string) => {
  const length = longestRun(text);

  return length < minimumFence
    ? text
    : (withoutFences(text, { labels: bodyBlocks, length }) ?? text);
};

/**
 * Write a parsed body with its sections marked as CommonMark generic directives: message text
 * stays bare, history is a `:::history` block and a signature a `:::signature` block, with
 * `{evidence="…"}` when the section carries `signatureEvidence`. A history section that holds
 * `quoted` mails writes each of them as a `mail{from="…"}` block inside its `history` block,
 * with the mail's own `signature` and `history` blocks inside that. A mail that a message
 * section forwards is a `mail{from="…" kind="forward"}` block of the body, below the bare
 * text of the author's note. The text inside stays exactly as in `source`.
 *
 * Top-level fences are the longest. A block inside another has one colon less than its
 * parent, and the innermost fences are one colon longer than any run of colons that starts a
 * line of the body, and at least three.
 *
 * The result is a snapshot for this thread state and library version, for display or a model
 * prompt; store the body and its structure instead. `stripMailAnnotations` restores `source`
 * exactly, unless `omitHidden` left sections out.
 */
export const annotateMailBody = (
  source: string,
  sections: readonly MailSection[],
  { nested = true, omitHidden = false }: MailAnnotationOptions = {}
) => {
  checkCover(source, sections, 0, source.length, nested);

  const kept: Part[] = [];

  for (const section of sections) {
    if (!(omitHidden && hidden(section))) {
      for (const part of sectionParts(source, section, nested)) {
        push(kept, part);
      }
    }
  }

  const longest = longestOf(kept.map((part) => longestIn(part)));

  // Without a fence, a body line of three or more colons would read as one. The whole body
  // then becomes a single message block.
  const parts: Part[] =
    longest >= minimumFence && kept.every((part) => part.label === undefined)
      ? [{ label: "message", parts: kept, text: "" }]
      : kept;

  const depth = Math.max(0, ...parts.map((part) => levels(part)));

  const write = (innermost: number) =>
    parts
      .map((part, i) =>
        written(part, innermost + depth, i === parts.length - 1)
      )
      .join("");

  const fence = Math.max(minimumFence, longest + 1);
  const annotated = write(fence);

  // Without any body line of 3+ leading colons, no body line can collide with any inner fence.
  if (longest < minimumFence) {
    return annotated;
  }

  const expected = parts.map((part) => textOf(part)).join("");

  // Text with one colon less than the fence around it can read like the blocks of that block:
  // history that is nothing but `mail` blocks, or a `signature` block in the text of a quoted
  // mail. One more colon on every fence puts all of them out of its reach.
  return stripMailAnnotations(annotated) === expected
    ? annotated
    : write(fence + 1);
};
