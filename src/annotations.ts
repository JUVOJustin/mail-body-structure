import type { MailSection } from "./parse-sections.ts";
import { keepsAuthoredText } from "./signature-evidence.ts";

export interface MailAnnotationOptions {
  /**
   * Leave out the sections that authored text hides: quotes and signatures for which
   * `keepsAuthoredText` is false. `stripMailAnnotations` cannot restore them.
   */
  omitHidden?: boolean;
}

const lineEnding = /\r\n|\r|\n/gu;
const minimumFence = 3;

const evidenceValues = new Set<string>([
  "layout",
  "position",
  "recurring",
  "sender",
]);

interface SourceLine {
  /** Offset of the first character and of the line ending. */
  start: number;
  end: number;
  ending: string;
}

const linesOf = (text: string) => {
  const lines: SourceLine[] = [];
  let start = 0;

  for (const match of text.matchAll(lineEnding)) {
    lines.push({ end: match.index, ending: match[0], start });
    start = match.index + match[0].length;
  }

  lines.push({ end: text.length, ending: "", start });

  return lines;
};

// The colons that open a line, after the up to three spaces CommonMark allows before a fence.
const colonRun = (text: string, start: number, end: number) => {
  let at = start;

  while (at < end && at - start < 3 && text[at] === " ") {
    at += 1;
  }

  const from = at;

  while (at < end && text[at] === ":") {
    at += 1;
  }

  return at - from;
};

const longestRun = (text: string) => {
  let longest = 0;

  for (const line of linesOf(text)) {
    longest = Math.max(longest, colonRun(text, line.start, line.end));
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

// A fence can stand at an offset that starts a line, never between CR and LF.
const startsLine = (source: string, at: number) =>
  at === 0 ||
  source[at - 1] === "\n" ||
  (source[at - 1] === "\r" && source[at] !== "\n");

const label = (section: MailSection) => {
  if (section.type === "quote") {
    return "history";
  }

  return section.signatureEvidence
    ? `signature{evidence="${section.signatureEvidence}"}`
    : "signature";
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

const checkSections = (source: string, sections: readonly MailSection[]) => {
  let at = 0;

  for (const section of sections) {
    checkSection(source, section, at);
    at = section.end;
  }

  if (at !== source.length) {
    throw new RangeError(
      `The mail sections end at ${at}, before the end of the source at ${source.length}`
    );
  }
};

interface Block {
  label?: string;
  value: string;
}

const fenced = (fence: string, block: Block, last: boolean) => {
  const opening = `${fence}${block.label}\n${block.value}`;

  // Content without a final line ending only ends the body. The serializer then adds the line
  // ending, and the closing fence has none, so the stripped text ends where the source does.
  if (block.value && !endsLine(block.value)) {
    if (!last) {
      throw new RangeError(
        "A history or signature section without a final line ending must end the source"
      );
    }

    return `${opening}\n${fence}`;
  }

  return `${opening}${fence}\n`;
};

/**
 * Write a parsed body with its sections marked as CommonMark generic directives: message text
 * stays bare, history is a `:::history` block and a signature a `:::signature` block, with
 * `{evidence="…"}` when the section carries `signatureEvidence`. The text inside stays exactly
 * as in `source`. Every fence is one colon longer than any run of colons that starts a line of
 * the body, and at least three.
 *
 * The result is a snapshot for this thread state and library version, for display or a model
 * prompt; store the body and its structure instead. `stripMailAnnotations` restores `source`
 * exactly, unless `omitHidden` left sections out.
 */
export const annotateMailBody = (
  source: string,
  sections: readonly MailSection[],
  { omitHidden = false }: MailAnnotationOptions = {}
) => {
  checkSections(source, sections);

  const blocks: Block[] = [];

  for (const section of sections) {
    if (
      (omitHidden && hidden(section)) ||
      (section.type === "message" && !section.value)
    ) {
      continue;
    }

    const previous = blocks.at(-1);

    if (section.type !== "message") {
      blocks.push({ label: label(section), value: section.value });
    } else if (previous && previous.label === undefined) {
      previous.value += section.value;
    } else {
      blocks.push({ value: section.value });
    }
  }

  const longest = longestOf(blocks.map(({ value }) => longestRun(value)));

  // Without a fence, a body line of three or more colons would read as one. The whole body
  // then becomes a single message block.
  if (
    longest >= minimumFence &&
    blocks.every((block) => block.label === undefined)
  ) {
    const value = blocks.map((block) => block.value).join("");
    blocks.splice(0, blocks.length, { label: "message", value });
  }

  const fence = ":".repeat(Math.max(minimumFence, longest + 1));

  return blocks
    .map((block, i) =>
      block.label === undefined
        ? block.value
        : fenced(fence, block, i === blocks.length - 1)
    )
    .join("");
};

const openingLabel = (rest: string) => {
  if (rest === "history" || rest === "message" || rest === "signature") {
    return true;
  }

  const evidence = /^signature\{evidence="(?<value>[a-z]+)"\}$/u.exec(rest)
    ?.groups?.value;

  return evidence !== undefined && evidenceValues.has(evidence);
};

/**
 * Remove the fences that `annotateMailBody` wrote and return the body. The fences are the
 * lines with the longest run of leading colons; text whose longest lines are not a valid
 * sequence of such fences, or that has none of three or more colons, comes back unchanged.
 */
export const stripMailAnnotations = (text: string) => {
  const lines = linesOf(text);
  const runs = lines.map((line) => colonRun(text, line.start, line.end));
  const fenceLength = longestOf(runs);

  if (fenceLength < minimumFence) {
    return text;
  }

  const fence = ":".repeat(fenceLength);
  const parts: string[] = [];
  let copied = 0;
  let open = false;

  for (const [i, line] of lines.entries()) {
    if (runs[i] !== fenceLength) {
      continue;
    }

    const content = text.slice(line.start, line.end);

    if (!content.startsWith(fence)) {
      return text;
    }

    const rest = content.slice(fence.length);
    const next = line.end + line.ending.length;

    if (!open) {
      if (!openingLabel(rest) || line.ending !== "\n") {
        return text;
      }

      parts.push(text.slice(copied, line.start));
    } else if (rest || (line.ending !== "\n" && line.ending !== "")) {
      return text;
    } else if (line.ending) {
      parts.push(text.slice(copied, line.start));
    } else {
      // A closing fence without a line ending follows the one the serializer added.
      const value = text.slice(copied, line.start);

      if (!value.endsWith("\n") || value.endsWith("\r\n")) {
        return text;
      }

      parts.push(value.slice(0, -1));
    }

    copied = next;
    open = !open;
  }

  if (open) {
    return text;
  }

  parts.push(text.slice(copied));

  return parts.join("");
};
