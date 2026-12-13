import { sourceLines } from "./conventions.ts";
import type { MailDocument, MailSection } from "./parse-sections.ts";

/** What a range of client markup establishes. */
export type MailStructureKind = "history" | "forward" | "signature";

/** The mail-client markup that established a range, independent of any visible label. */
export type MailStructureSource =
  | "attribution-marker"
  | "cite-blockquote"
  | "gmail-quote"
  | "outlook-header"
  | "signature-container"
  | "yahoo-quote";

export interface MailStructureRange {
  kind: MailStructureKind;
  source: MailStructureSource;
  /** Zero-based, half-open line interval of the text the structure belongs to. */
  start: number;
  end: number;
}

/**
 * Serializable HTML evidence for one text rendering of a message. Store it next to the text and
 * pass it to `parseEmailBody`; a different text, such as an edited body, ignores it.
 */
export interface MailStructure {
  version: 1;
  /** FNV-1a hash of the exact text the line ranges refer to. */
  checksum: string;
  ranges: MailStructureRange[];
}

export interface TextRange {
  start: number;
  end: number;
}

/** FNV-1a over UTF-16 code units: cheap, stable and sufficient to detect a different text. */
export const textChecksum = (text: string) => {
  let hash = 0x81_1c_9d_c5;

  for (let i = 0; i < text.length; i += 1) {
    // oxlint-disable-next-line no-bitwise -- FNV-1a is defined on 32-bit words.
    hash = Math.imul(hash ^ (text.codePointAt(i) ?? 0), 0x01_00_01_93) >>> 0;
  }

  return `${text.length.toString(36)}-${hash.toString(16).padStart(8, "0")}`;
};

const kinds = new Set<string>(["forward", "history", "signature"]);

/** The ranges that apply to `text`, or none when the structure belongs to another text. */
export const structureRanges = (
  text: string,
  lineCount: number,
  structure: MailStructure | undefined
): MailStructureRange[] => {
  if (
    structure?.version !== 1 ||
    !Array.isArray(structure.ranges) ||
    structure.checksum !== textChecksum(text)
  ) {
    return [];
  }

  return structure.ranges.filter(
    (range) =>
      kinds.has(range.kind) &&
      Number.isInteger(range.start) &&
      Number.isInteger(range.end) &&
      range.start >= 0 &&
      range.start < range.end &&
      range.end <= lineCount
  );
};

/** Converts a line interval to UTF-16 offsets, including the line break after it. */
export const lineSpan = (
  offsets: readonly number[],
  length: number,
  { start, end }: TextRange
): TextRange => ({ end: offsets[end] ?? length, start: offsets[start] });

/** Converts character ranges that start on line boundaries to line intervals. */
export const lineRanges = <Range extends TextRange>(
  offsets: readonly number[],
  ranges: readonly Range[]
) => {
  let row = 0;

  return ranges.map((range) => {
    while (offsets[row] < range.start) {
      row += 1;
    }

    const start = row;

    while (offsets[row] < range.end) {
      row += 1;
    }

    return { ...range, end: row, start };
  });
};

// Client markup outranks the text heuristic: client history is a quote even when the sender
// omitted the attribution, and a forwarded message stays authored.
export const markRanges = (
  document: MailDocument,
  text: string,
  ranges: readonly TextRange[],
  kind: "quote" | "message"
) => {
  const sections: MailSection[] = [];
  let next = 0;

  const append = (
    type: MailSection["type"],
    start: number,
    end: number,
    signatureEvidence?: MailSection["signatureEvidence"]
  ) => {
    const previous = sections.at(-1);

    if (
      previous?.type === type &&
      previous.signatureEvidence === signatureEvidence
    ) {
      previous.end = end;
    } else {
      sections.push({
        end,
        start,
        type,
        value: "",
        ...(signatureEvidence && { signatureEvidence }),
      });
    }
  };

  for (const section of document.children) {
    let { start } = section;

    while (start < section.end) {
      const range = ranges[next];
      const inRange = range && range.start <= start;

      const end = Math.min(
        section.end,
        (inRange ? range.end : range?.start) ?? section.end
      );

      append(
        inRange ? kind : section.type,
        start,
        end,
        inRange ? undefined : section.signatureEvidence
      );
      start = end;

      if (range?.end === end) {
        next += 1;
      }
    }
  }

  for (const section of sections) {
    section.value = text.slice(section.start, section.end);
  }

  document.children = sections;
};

// Walk the recorded frontiers back from the end to recover the matched diagonals.
const backtrack = (
  trace: readonly Int32Array[],
  distance: number,
  n: number,
  m: number
) => {
  const pairs: [number, number][] = [];
  let x = n;
  let y = m;

  for (let d = distance; d >= 0; d -= 1) {
    const snapshot = trace[d];
    const at = (k: number) => snapshot[k + d + 1];
    const k = x - y;

    const previous =
      k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;

    const previousX = d ? at(previous) : 0;
    const previousY = d ? previousX - previous : 0;

    while (x > previousX && y > previousY) {
      x -= 1;
      y -= 1;
      pairs.push([x, y]);
    }

    x = previousX;
    y = previousY;
  }

  return pairs.toReversed();
};

const withPrefix = (prefix: number, tail: readonly [number, number][]) => {
  if (prefix === 0) {
    return [...tail];
  }

  const pairs: [number, number][] = Array.from({
    length: prefix + tail.length,
  });

  for (let i = 0; i < prefix; i += 1) {
    pairs[i] = [i, i];
  }

  for (let i = 0; i < tail.length; i += 1) {
    const [x, y] = tail[i];

    pairs[prefix + i] = [prefix + x, prefix + y];
  }

  return pairs;
};

// Myers' O((N+M)D) difference algorithm. Returns matched index pairs in order,
// or undefined when the sequences differ by more than `limit` edits.
const commonPairs = (
  a: readonly string[],
  b: readonly string[],
  limit: number
) => {
  const nTotal = a.length;
  const mTotal = b.length;

  // Myers' d=0 snake always consumes the full common prefix first, so stripping it upfront
  // produces identical pairs while avoiding Int32Array work on identical prefixes.
  let prefix = 0;

  while (prefix < nTotal && prefix < mTotal && a[prefix] === b[prefix]) {
    prefix += 1;
  }

  const n = nTotal - prefix;
  const m = mTotal - prefix;

  if (n === 0 || m === 0) {
    return n + m > limit ? undefined : withPrefix(prefix, []);
  }

  const maxD = Math.min(n + m, limit);
  const offset = maxD + 1;
  const v = new Int32Array(2 * maxD + 3);
  const trace: Int32Array[] = [];
  let distance = -1;

  for (let d = 0; d <= maxD && distance === -1; d += 1) {
    trace.push(v.slice(offset - d - 1, offset + d + 2));

    for (let k = -d; k <= d; k += 2) {
      let x =
        k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])
          ? v[offset + k + 1]
          : v[offset + k - 1] + 1;

      let y = x - k;

      while (x < n && y < m && a[prefix + x] === b[prefix + y]) {
        x += 1;
        y += 1;
      }

      v[offset + k] = x;

      if (x >= n && y >= m) {
        distance = d;
        break;
      }
    }
  }

  if (distance === -1) {
    return;
  }

  return withPrefix(prefix, backtrack(trace, distance, n, m));
};

const asciiWord = /[a-z0-9]+/gu;
const unicodeWord = /[\p{L}\p{N}]+/gu;

const nonAscii = /\P{ASCII}/u;
const isAscii = (value: string) => !nonAscii.test(value);

const words = (line: string) => {
  if (!line) {
    return [];
  }

  if (isAscii(line)) {
    return line.toLowerCase().match(asciiWord) ?? [];
  }

  return line.normalize("NFKC").toLowerCase().match(unicodeWord) ?? [];
};

const lineLimit = 2000;
const tokenLimit = 400;
const tokenGap = 6000;

interface Tokens {
  words: string[];
  lines: number[];
}

const tokensFromWords = (
  lineWords: readonly (readonly string[])[],
  from: number,
  to: number
) => {
  const result: Tokens = { lines: [], words: [] };

  for (let i = from; i < to; i += 1) {
    for (const word of lineWords[i]) {
      result.words.push(word);
      result.lines.push(i);
    }
  }

  return result;
};

// Blank lines never anchor an alignment.
const lineKeysFromWords = (
  lineWords: readonly (readonly string[])[],
  side: string
) => lineWords.map((row, i) => row.join(" ") || `\u0000${side}${i}`);

const message = -1;
const undecided = -2;

/**
 * Transfers a structure to another rendering of the same message, such as its plain-text
 * alternative or a Markdown conversion. Lines are matched by their words; a line takes a range
 * only when all its matched words come from that range, and unmatched lines take it only when
 * the lines around them agree. Returns undefined when `from` does not belong to the structure or
 * the renderings differ too much to align.
 */
export const alignMailStructure = (
  structure: MailStructure,
  from: string,
  to: string
): MailStructure | undefined => {
  const source = sourceLines(from).lines;
  const ranges = structureRanges(from, source.length, structure);

  if (!ranges.length) {
    return structure.checksum === textChecksum(from)
      ? { checksum: textChecksum(to), ranges: [], version: 1 }
      : undefined;
  }

  const target = sourceLines(to).lines;
  const owner = Array.from<number>({ length: source.length }).fill(message);

  for (const [index, range] of ranges.entries()) {
    owner.fill(index, range.start, range.end);
  }

  // Compute tokenized words once per line and reuse them for both line anchors and gap diffs.
  const sourceWords = source.map(words);
  const targetWords = target.map(words);

  const anchors = commonPairs(
    lineKeysFromWords(sourceWords, "a"),
    lineKeysFromWords(targetWords, "b"),
    lineLimit
  );

  if (!anchors) {
    return;
  }

  const votes = target.map(() => new Map<number, number>());

  const vote = (line: number, range: number, weight: number) => {
    votes[line].set(range, (votes[line].get(range) ?? 0) + weight);
  };

  let previousA = 0;
  let previousB = 0;

  const alignGap = (endA: number, endB: number) => {
    const a = tokensFromWords(sourceWords, previousA, endA);
    const b = tokensFromWords(targetWords, previousB, endB);

    if (
      a.words.length &&
      b.words.length &&
      a.words.length + b.words.length <= tokenGap
    ) {
      for (const [i, j] of commonPairs(a.words, b.words, tokenLimit) ?? []) {
        vote(b.lines[j], owner[a.lines[i]], 1);
      }
    }
  };

  for (const [i, j] of anchors) {
    alignGap(i, j);
    vote(j, owner[i], 1);
    previousA = i + 1;
    previousB = j + 1;
  }

  alignGap(source.length, target.length);

  // Link targets and escapes exist in only one rendering, so a line can match few of its words.
  // Words from two different ranges make it ambiguous; it then stays in the message.
  const assigned = votes.map((line) => {
    if (!line.size) {
      return undecided;
    }

    return line.size === 1 ? [...line.keys()][0] : message;
  });

  // An unmatched line, such as an image reference, belongs to a range only between
  // two lines of that range, or after the last one.
  for (let i = 0; i < assigned.length; i += 1) {
    if (assigned[i] !== undecided) {
      continue;
    }

    let end = i;

    while (end < assigned.length && assigned[end] === undecided) {
      end += 1;
    }

    const before = i ? assigned[i - 1] : message;
    const after = end < assigned.length ? assigned[end] : before;

    assigned.fill(before === after ? before : message, i, end);
    i = end - 1;
  }

  const aligned: MailStructureRange[] = [];

  for (let i = 0; i < assigned.length; i += 1) {
    const index = assigned[i];

    if (index < 0) {
      continue;
    }

    const previous = aligned.at(-1);
    const { kind, source: origin } = ranges[index];

    if (
      previous?.end === i &&
      previous.kind === kind &&
      previous.source === origin
    ) {
      previous.end = i + 1;
    } else {
      aligned.push({ end: i + 1, kind, source: origin, start: i });
    }
  }

  return { checksum: textChecksum(to), ranges: aligned, version: 1 };
};
