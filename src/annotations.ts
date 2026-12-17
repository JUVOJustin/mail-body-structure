import type { QuotedMail, QuotedMailHeader } from "./nested-history.ts";
import type { MailSection } from "./parse-sections.ts";
import type { SignatureEvidence } from "./signature-evidence.ts";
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

const startsLine = (source: string, at: number) =>
  at === 0 ||
  source[at - 1] === "\n" ||
  (source[at - 1] === "\r" && source[at] !== "\n");

const lineStartBefore = (text: string, at: number) => {
  let start = at;

  while (start > 0 && at - start < 3 && text[start - 1] === " ") {
    start -= 1;
  }

  return startsLine(text, start) ? start : -1;
};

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

interface Part {
  label?: string;
  text: string;
  parts: Part[];
}

const bare = (text: string) => ({ parts: [], text });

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

const sectionParts: (
  source: string,
  section: MailSection,
  nested: boolean
) => Part[] = (source, section, nested) => {
  const mails = nested ? section.quoted : undefined;

  if (section.type === "message" && !mails?.length) {
    return [bare(section.value)];
  }

  if (!mails) {
    return [{ label: label(section), parts: [bare(section.value)], text: "" }];
  }

  const blocks = mails.map<Part>((mail) => {
    const parts: Part[] = [];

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

const levels: (part: Part) => number = (part) =>
  part.label === undefined
    ? -1
    : 1 + Math.max(-1, ...part.parts.map((inside) => levels(inside)));

const longestIn: (part: Part) => number = (part) =>
  part.label === undefined
    ? longestRun(part.text)
    : longestOf(part.parts.map((inside) => longestIn(inside)));

const textOf: (part: Part) => string = (part) =>
  part.label === undefined
    ? part.text
    : part.parts.map((inside) => textOf(inside)).join("");

const written: (part: Part, fence: number, last: boolean) => string = (
  part,
  fence,
  last
) => {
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

const mailBlock = (rest: string) => {
  const groups = mailOpening.exec(rest)?.groups;

  if (!groups) {
    return;
  }

  return groups.named || groups.bare ? "forward" : "mail";
};

const blockLabel = (rest: string) => {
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
  length: number;

  labels: readonly BlockLabel[];

  cover?: boolean;
}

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

const closeBlockValue = (
  text: string,
  opened: number,
  lineStart: number,
  rest: string,
  ending: string
) => {
  if (rest || (ending !== "\n" && ending !== "")) {
    return;
  }

  const value = text.slice(opened, lineStart);

  if (!ending) {
    if (!value.endsWith("\n") || value.endsWith("\r\n")) {
      return;
    }

    return value.slice(0, -1);
  }

  return value;
};

const withoutFences = (text: string, fences: Fences) => {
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

  return cover && (outside > 0 || blocks === 0) ? undefined : parts.join("");
};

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

  if (longest < minimumFence) {
    return annotated;
  }

  const expected = parts.map((part) => textOf(part)).join("");

  return stripMailAnnotations(annotated) === expected
    ? annotated
    : write(fence + 1);
};

const directiveVersion = ":::mail-body{version=1}";

const sectionDirective =
  /^:::(?<tag>message|signature|history)\{end=(?<end>\d+)(?: evidence=(?<evidence>layout|position|recurring|sender))?\}$/u;

const mailDirective =
  /^:::mail\{start=(?<start>\d+) end=(?<end>\d+) quoteDepth=(?<quoteDepth>\d+)(?: header=(?<format>attribution|banner|header):(?<headerStart>\d+):(?<headerEnd>\d+))?(?<continues> continues=true)?\}$/u;

const isSignatureEvidence = (
  value: string | undefined
): value is SignatureEvidence =>
  value !== undefined && evidenceValues.has(value);

const sectionType = (tag: string | undefined) => {
  if (tag === "history") {
    return "quote";
  }

  return tag === "signature" ? "signature" : "message";
};

const headerFormat: (
  format: string | undefined
) => QuotedMailHeader["format"] = (format) => {
  if (format === "banner" || format === "header") {
    return format;
  }

  return "attribution";
};

interface SectionDirective {
  type: MailSection["type"];
  end: number;
  evidence?: SignatureEvidence;
}

const parseSectionDirective: (line: string) => SectionDirective | undefined = (
  line
) => {
  const groups = sectionDirective.exec(line)?.groups;

  if (!groups) {
    return;
  }

  const { tag, end, evidence } = groups;

  if (evidence && tag !== "signature") {
    return;
  }

  const type = sectionType(tag);
  const stop = Number(end);

  return isSignatureEvidence(evidence)
    ? { type, end: stop, evidence }
    : { type, end: stop };
};

interface MailDirective {
  start: number;
  end: number;
  quoteDepth: number;
  header?: QuotedMailHeader;
  continues: boolean;
}

const parseMailDirective: (line: string) => MailDirective | undefined = (
  line
) => {
  const groups = mailDirective.exec(line)?.groups;

  if (!groups) {
    return;
  }

  const { start, end, quoteDepth, format, headerStart, headerEnd, continues } =
    groups;

  const header =
    format === undefined
      ? undefined
      : {
          format: headerFormat(format),
          start: Number(headerStart),
          end: Number(headerEnd),
        };

  return {
    start: Number(start),
    end: Number(end),
    quoteDepth: Number(quoteDepth),
    header,
    continues: Boolean(continues),
  };
};

const mailFits = (
  mail: MailDirective,
  offset: number,
  end: number,
  previous: number | undefined,
  type: MailSection["type"],
  sourceLength: number
) =>
  mail.start >= offset &&
  mail.end >= mail.start &&
  mail.end <= end &&
  mail.quoteDepth <= sourceLength &&
  mail.start === (previous ?? (type === "quote" ? offset : mail.start));

const headerFits = (
  header: QuotedMailHeader | undefined,
  start: number,
  stop: number
) =>
  header === undefined ||
  (header.start >= start && header.end >= header.start && header.end <= stop);

const sectionFits = (
  section: SectionDirective | undefined,
  offset: number,
  limit: number
): section is SectionDirective =>
  section !== undefined && section.end >= offset && section.end <= limit;

const mailAllowed = (
  directive: MailDirective | undefined,
  type: MailSection["type"],
  sectionEnd: number,
  offset: number,
  previous: number | undefined,
  sourceLength: number
): directive is MailDirective =>
  directive !== undefined &&
  type !== "signature" &&
  mailFits(directive, offset, sectionEnd, previous, type, sourceLength) &&
  headerFits(directive.header, directive.start, directive.end);

const buildMail = (
  directive: MailDirective,
  type: MailSection["type"],
  children: MailSection[],
  depth: number,
  source: string
) => {
  const mail: QuotedMail = {
    type: "mail",
    kind: type === "quote" ? "history" : "forward",
    start: directive.start,
    end: directive.end,
    value: source.slice(directive.start, directive.end),
    children,
    depth,
    quoteDepth: directive.quoteDepth,
  };

  if (directive.header) {
    mail.header = directive.header;
  }

  if (directive.continues) {
    mail.continues = true;
  }

  return mail;
};

/** Persist section boundaries, evidence and nesting, without message text or identifiers. */
export const writeMailDirectives = (
  source: string,
  sections: readonly MailSection[]
) => {
  checkCover(source, sections, 0, source.length, true);

  const lines = [directiveVersion];

  const write = (parts: readonly MailSection[]) => {
    for (const part of parts) {
      const tag = part.type === "quote" ? "history" : part.type;

      const evidence = part.signatureEvidence
        ? ` evidence=${part.signatureEvidence}`
        : "";

      lines.push(`:::${tag}{end=${part.end}${evidence}}`);

      for (const mail of part.quoted ?? []) {
        const { header } = mail;

        const fields = header
          ? ` header=${header.format}:${header.start}:${header.end}`
          : "";

        const continuation = mail.continues ? " continues=true" : "";

        lines.push(
          `:::mail{start=${mail.start} end=${mail.end} quoteDepth=${mail.quoteDepth}${fields}${continuation}}`
        );
        write(mail.children);
        lines.push(":::");
      }
    }
  };

  write(sections);

  return lines.join("\n");
};

/**
 * Rehydrate a matching snapshot without running the detector. Callers must verify source
 * and thread freshness. Header ranges and formats survive, parsed field values and
 * referenced message IDs do not. Unknown versions and invalid ranges return undefined.
 */
export const readMailDirectives = (source: string, directives: string) => {
  const lines = directives.split("\n");

  if (lines[0] !== directiveVersion) {
    return;
  }

  let at = 1;

  const read: (
    from: number,
    limit: number,
    depth: number
  ) => MailSection[] | undefined = (from, limit, depth) => {
    if (depth > 32) {
      return;
    }

    let offset = from;

    const parts: MailSection[] = [];

    while (at < lines.length && lines[at] !== ":::") {
      const line = lines[at];

      at += 1;

      const section = parseSectionDirective(line);

      if (!sectionFits(section, offset, limit)) {
        return;
      }

      const part: MailSection = {
        type: section.type,
        start: offset,
        end: section.end,
        value: source.slice(offset, section.end),
      };

      if (section.evidence) {
        part.signatureEvidence = section.evidence;
      }

      while (lines[at]?.startsWith(":::mail{")) {
        const mailLine = lines[at];

        at += 1;

        const directive = parseMailDirective(mailLine);
        const previous = part.quoted?.at(-1)?.end;

        if (
          !mailAllowed(
            directive,
            section.type,
            section.end,
            offset,
            previous,
            source.length
          )
        ) {
          return;
        }

        const children = read(
          directive.header?.end ?? directive.start,
          directive.end,
          depth + 1
        );

        if (!children) {
          return;
        }

        const close = lines[at];

        at += 1;

        if (close !== ":::") {
          return;
        }

        (part.quoted ??= []).push(
          buildMail(directive, section.type, children, depth + 1, source)
        );
      }

      parts.push(part);
      offset = section.end;
    }

    return offset === limit ? parts : undefined;
  };

  const children = read(0, source.length, 0);

  if (!children || at !== lines.length) {
    return;
  }

  try {
    checkCover(source, children, 0, source.length, true);

    return children;
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }
  }
};
