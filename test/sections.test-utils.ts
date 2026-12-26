import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import type { BodyElement, BodyNode, MailBodyDocument } from "../src/body.ts";
import { parseHtmlMailBody } from "../src/body/html.ts";
import { parseTextMailBody } from "../src/body/text.ts";
import { htmlMailStructure, parseHtmlEmailBody } from "../src/html.ts";
import {
  alignMailStructure,
  compactMailText,
  createMailThreads,
  keepsAuthoredText,
  parseEmailBody,
  plainLine,
  readMailDirectives,
  writeMailDirectives,
} from "../src/index.ts";
import type {
  MailDocument,
  MailHistoryOptions,
  MailSection,
  MailStructure,
  MailStructureKind,
  MailStructureSource,
  MailThread,
  ParseOptions,
  SignatureEvidence,
  ThreadMessage,
} from "../src/index.ts";
import { textChecksum } from "../src/structure.ts";

/**
 * How a case reads one body: `text` with `parseEmailBody`, `html` with `parseHtmlEmailBody`
 * (paragraphs built from the rows unless `input.html` is given) and `markdown` with
 * `parseMailBody` (rows joined by hard breaks unless `input.markdown` is given). `stored` reads
 * the text an application stores for an HTML mail (`input.stored`, or paragraphs built from the
 * rows): `htmlMailMarkdown` of the HTML, with `parseEmailBody`, and with `storedStructure` the
 * client markup of `htmlMailStructure` aligned to that text.
 */
export type Format = "text" | "markdown" | "html" | "stored";

/**
 * One code per non-blank row:
 * - `M` message; `T` typed by the author, a message that the hard rule protects; `Q` quote;
 *   `*` no requirement.
 * - `S` signature, folded or hidden; `F` folded (`keepsAuthoredText` holds); `H` hidden.
 * - `F.layout`, `F.sender`, `F.recurring`, `H.position` and `H.none` pin the evidence too.
 */
export type Code =
  | "M"
  | "T"
  | "Q"
  | "S"
  | "F"
  | "H"
  | "*"
  | `F.${"layout" | "sender" | "recurring"}`
  | `H.${"position" | "none"}`;

/**
 * Notes on one row: another code for one format, and `limit`, the anchor of the
 * `docs/reference.md` heading that documents why a typed row is hidden by design.
 */
export interface RowNote extends Partial<Record<Format, Code>> {
  limit?: string;
}

/** `""` is a blank row. */
export type Row =
  | ""
  | readonly [Code, string]
  | readonly [Code, string, RowNote];

/** A range of client markup evidence, by row index; the runner adds the checksum. */
export interface StructureRange {
  kind: MailStructureKind;
  source: MailStructureSource;
  start: number;
  end: number;
}

/**
 * An earlier mail of the thread; `author` defaults to `Sender`, `id` to its position. A mail
 * with `html` holds the text stored for that HTML (see the `stored` format) as its body.
 */
export interface EarlierMail {
  author?: string;
  from?: string;
  id?: string;
  body?: string;
  html?: string;
  structure?: readonly StructureRange[];
  normalizeLine?: (line: string) => string;
}

/** What the parser should do instead of what `rows` record that it does today. */
export interface KnownGap {
  wanted: readonly Code[];
  /** Why it is not done yet. */
  note: string;
}

export interface SectionCase {
  id: string;
  lang: string;
  scenario: string;
  /** Where the case comes from, for example a review round or an anonymised report. */
  source?: string;
  /** Every format that the same rows are checked in; text by default. */
  formats?: readonly Format[];
  from?: string;
  /** Author of the mail under test in a thread. */
  author?: string;
  /** Earlier mails of the same thread, oldest first; the case is the newest mail. */
  thread?: readonly EarlierMail[];
  /** Fields of the mail under test as the thread holds it, where they differ from the case. */
  current?: Partial<EarlierMail>;
  /** Mails of the thread written after the mail under test. */
  later?: readonly EarlierMail[];
  layout?: false;
  protectedLines?: readonly (readonly [number, number])[];
  structure?: readonly StructureRange[];
  history?: MailHistoryOptions;
  /** HTML only: the subject of the mail. */
  subject?: string;
  /** Stored format: where `htmlMailMarkdown` points an inline image, per mail id. */
  contentImage?: (cid: string, id: string) => string;
  /** Stored format: pass the aligned client markup of every HTML mail as its structure. */
  storedStructure?: true;
  /** Callbacks or other options that the case needs beyond the fields above. */
  options?: ParseOptions;
  /** The exact input of a format, where it is not built from the rows. */
  input?: Partial<Record<Format, string>>;
  rows: readonly Row[];
  /** The kinds of the mails that the sections hold as `quoted`, in order (not for Markdown). */
  quoted?: readonly ("forward" | "history")[];
  gap?: KnownGap;
}

/** A Markdown hard break; editors and formatters strip trailing spaces. */
export const br = "  ";

const codePattern = /^(?<code>\S+)(?: (?<text>.*))?$/u;

const knownCodes = new Set<string>([
  "M",
  "T",
  "Q",
  "S",
  "F",
  "H",
  "*",
  "F.layout",
  "F.sender",
  "F.recurring",
  "H.position",
  "H.none",
]);

const isCode = (code: string): code is Code => knownCodes.has(code);

/**
 * Rows from a template: each line starts with its code and one space, a blank line is a blank
 * row. Leading indentation of a line is ignored, so the template can be indented.
 */
export const rows = (strings: TemplateStringsArray, ...values: unknown[]) =>
  String.raw({ raw: strings }, ...values)
    .replace(/^\n/u, "")
    .replace(/\n[ \t]*$/u, "")
    .split("\n")
    .map((line) => {
      const trimmed = line.replace(/^[ \t]+/u, "");

      if (trimmed === "") {
        return "" satisfies Row;
      }

      const { code = "", text = "" } = codePattern.exec(trimmed)?.groups ?? {};

      if (!isCode(code)) {
        throw new Error(`A row must start with its code: ${line}`);
      }

      return [code, text] satisfies Row;
    });

/** The same code for every line; a blank line stays a blank row. */
export const coded = (code: Code, lines: readonly string[]) =>
  lines.map((line) =>
    line === "" ? ("" satisfies Row) : ([code, line] satisfies Row)
  );

/**
 * Rows of a body from a space-separated list with one code per non-blank line; `notes` adds a
 * note to every row with that text.
 */
export const codedLines = (
  body: string,
  codes: string,
  notes: Readonly<Record<string, RowNote>> = {}
) => {
  const list = codes.split(" ").filter(isCode);
  const lines = body.split("\n");

  if (list.length !== lines.filter((line) => line.trim()).length) {
    throw new Error(`One known code per non-blank line: ${codes}`);
  }

  let at = 0;

  return lines.map((line) => {
    if (line.trim() === "") {
      return "" satisfies Row;
    }

    const code = list[at] ?? "*";
    const note = notes[line];
    at += 1;

    return (note ? [code, line, note] : [code, line]) satisfies Row;
  });
};

export const textOf = (items: readonly Row[]) =>
  items.map((row) => (row === "" ? "" : row[1])).join("\n");

const codeOf = (row: Exclude<Row, "">, format: Format) =>
  row[2]?.[format] ?? row[0];

/** The code of every non-blank row in one format. */
export const codesOf = (item: SectionCase, format: Format = "text") =>
  item.rows.flatMap((row) => (row === "" ? [] : [codeOf(row, format)]));

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const htmlLink = /\[(?<label>[^\]]*)\]\((?<href>[^)]*)\)/gu;

/** The text of a body in another format: paragraphs with line breaks, links kept. */
export const inFormat = (format: Format, body: string) => {
  if (format === "text") {
    return body;
  }

  if (format === "markdown") {
    return body.replaceAll(/(?<=\S)\n(?=\S)/gu, "  \n");
  }

  return body
    .trim()
    .split(/\n{2,}/u)
    .map(
      (paragraph) =>
        `<p>${escapeHtml(paragraph).replaceAll("\n", "<br>").replaceAll(htmlLink, '<a href="$<href>">$<label></a>')}</p>`
    )
    .join("");
};

const structureOf = (body: string, ranges?: readonly StructureRange[]) =>
  ranges
    ? {
        checksum: textChecksum(body),
        ranges: ranges.map((range) => ({ ...range })),
        version: 1 as const,
      }
    : undefined;

const threads = new WeakMap<SectionCase, MailThread | undefined>();

/** The text of the mail under test; the rows joined unless `input.text` is given. */
export const bodyOf = (item: SectionCase) =>
  item.input?.text ?? textOf(item.rows);

const builtThreads = new Map<string, ReturnType<typeof createMailThreads>>();

const buildThreads = (mails: readonly ThreadMessage[]) => {
  if (mails.some(({ normalizeLine }) => normalizeLine)) {
    return createMailThreads(mails);
  }

  const key = JSON.stringify(mails);
  const built = builtThreads.get(key) ?? createMailThreads(mails);

  builtThreads.set(key, built);

  return built;
};

interface StoredMail {
  body: string;
  structure?: MailStructure;
}

const storedMails = new Map<string, StoredMail>();

const decodeCid = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export const storedHtmlMarkdown = (
  html: string,
  contentImage?: (cid: string) => string | undefined
) =>
  renderMailBody(parseHtmlMailBody(html), {
    format: "markdown",
    renderElement: (element, { renderChildren }) => {
      if (element.tag === "signature") {
        return renderChildren();
      }

      if (element.tag === "img") {
        const src = element.attributes?.src ?? "";
        const alt = element.attributes?.alt ?? "";

        if (/^cid:/iu.test(src)) {
          const id = decodeCid(src.slice(4))
            .trim()
            .replace(/^<(?<inner>.*)>$/u, "$<inner>")
            .trim();

          const resolved = contentImage?.(id);

          return resolved ? `![${alt}](${resolved})` : alt;
        }
      }
    },
  });

export const storedTextMarkdown = (text: string) =>
  renderMailBody(parseTextMailBody(text), {
    format: "markdown",
    renderElement: (element, { renderChildren }) =>
      element.tag === "signature" ? renderChildren() : undefined,
  });

const storedMail = (item: SectionCase, html: string, id: string) => {
  const key = `${item.id}\u0000${id}\u0000${html}`;
  const cached = storedMails.get(key);

  if (cached) {
    return cached;
  }

  const { contentImage } = item;

  const body = contentImage
    ? storedHtmlMarkdown(html, (cid) => contentImage(cid, id))
    : storedHtmlMarkdown(html);

  const stored: StoredMail = { body };

  if (item.storedStructure) {
    const source = htmlMailStructure(html, { subject: item.subject });

    stored.structure = alignMailStructure(source.structure, source.text, body);
  }

  storedMails.set(key, stored);

  return stored;
};

const storedInput = (item: SectionCase) =>
  item.input?.stored ?? inFormat("html", bodyOf(item));

const currentId = (item: SectionCase) =>
  item.current?.id ?? String(item.thread?.length ?? 0);

/** The text and structure stored for the mail under test. */
export const storedOf = (item: SectionCase) =>
  storedMail(item, storedInput(item), currentId(item));

const isStored = (item: SectionCase) => formatsOf(item).includes("stored");

const threadOf = (item: SectionCase) => {
  if (!item.thread) {
    return;
  }

  if (threads.has(item)) {
    return threads.get(item);
  }

  const current: EarlierMail = {
    author: item.author,
    body: isStored(item) ? storedOf(item).body : bodyOf(item),
    from: item.from,
    structure: undefined,
    ...item.current,
  };

  const mails = [...item.thread, current, ...(item.later ?? [])].map(
    (mail, at) => {
      const { html, structure, ...rest } = mail;
      const id = mail.id ?? String(at);

      const stored =
        html === undefined ? undefined : storedMail(item, html, id);

      const body = stored?.body ?? mail.body ?? "";

      const message: ThreadMessage = {
        ...rest,
        author: mail.author ?? "Sender",
        body,
        id,
      };

      if (structure) {
        message.structure = structureOf(body, structure);
      } else if (stored?.structure) {
        message.structure = stored.structure;
      } else if (
        mail === current &&
        isStored(item) &&
        storedOf(item).structure
      ) {
        message.structure = storedOf(item).structure;
      } else {
        delete message.structure;
      }

      if (message.from === undefined) {
        delete message.from;
      }

      return message;
    }
  );

  const thread = buildThreads(mails).get(mails[item.thread.length]?.id ?? "");

  threads.set(item, thread);

  return thread;
};

/** The parse options of a case, with its thread built once. */
export const optionsOf = (item: SectionCase, format: Format = "text") => {
  const options: ParseOptions = { ...item.options };
  const thread = threadOf(item);

  if (thread) {
    options.thread = thread;
  } else if (item.from !== undefined) {
    options.from = item.from;
  }

  if (item.layout === false) {
    options.layout = false;
  }

  if (item.history) {
    options.history = item.history;
  }

  if ((format === "text" || format === "stored") && item.protectedLines) {
    options.protectedLines = item.protectedLines;
  }

  if (format === "text" && item.structure) {
    options.structure = structureOf(bodyOf(item), item.structure);
  }

  return options;
};

/** What a section does with its rows: `M`, `Q`, or `F` or `H` with the evidence. */
export const sectionCode = ({ signatureEvidence, type }: MailSection) => {
  if (type !== "signature") {
    return type === "quote" ? "Q" : "M";
  }

  return signatureCode(signatureEvidence);
};

const signatureCode = (evidence?: SignatureEvidence) =>
  `${keepsAuthoredText(evidence) ? "F" : "H"}.${evidence ?? "none"}`;

const sectionAt = (sections: readonly MailSection[], offset: number) =>
  sections.find(({ end, start }) => start <= offset && offset < end);

const plain = (text: string) => plainLine(text).replaceAll(/\s+/gu, " ");

const searchRows = (
  item: SectionCase,
  text: string,
  codeAt: (offset: number) => string
) => {
  const offsets: number[] = [];
  let flat = "";

  for (const [at, char] of [...text].entries()) {
    const space = char === " " || char === "\t" || char === "\u00A0";

    if (!space || !flat.endsWith(" ")) {
      flat += space ? " " : char;
      offsets.push(at);
    }
  }

  let from = 0;

  return item.rows.flatMap((row) => {
    if (row === "") {
      return [];
    }

    const wanted = [row[1].trim().replaceAll(/\s+/gu, " "), plain(row[1])];

    const found = wanted
      .map((needle) => ({ at: flat.indexOf(needle, from), needle }))
      .find(({ at, needle }) => needle !== "" && at !== -1);

    if (!found) {
      return ["?"];
    }

    from = found.at + found.needle.length;

    return [codeAt(offsets[found.at] ?? found.at)];
  });
};

const textCodes = (item: SectionCase, document: MailDocument) => {
  const { children } = document;
  const codes: string[] = [];
  let start = 0;

  for (const line of bodyOf(item).split("\n")) {
    if (line.trim() !== "") {
      const section = sectionAt(children, start);
      codes.push(section ? sectionCode(section) : "?");
    }

    start += line.length + 1;
  }

  return codes;
};

const blockTags = new Set([
  "blockquote",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "li",
  "p",
  "pre",
  "signature",
  "table",
  "tr",
]);

interface Piece {
  code: string;
  text: string;
}

const bodyPieces: (nodes: readonly BodyNode[], code: string) => Piece[] = (
  nodes,
  code
) =>
  nodes.flatMap((node) => {
    if (node.type === "text") {
      return [{ code, text: node.value }];
    }

    if (node.tag === "br") {
      return [{ code, text: "\n" }];
    }

    if (node.tag === "img") {
      return [{ code, text: node.attributes?.alt ?? "" }];
    }

    let inner = code;

    if (node.tag === "signature") {
      inner = signatureCode(node.attributes?.signatureEvidence);
    } else if (node.tag === "blockquote" && node.attributes?.replyHistory) {
      inner = "Q";
    }

    const children = bodyPieces(node.children, inner);

    return blockTags.has(node.tag)
      ? [{ code, text: "\n" }, ...children, { code, text: "\n" }]
      : children;
  });

/** The visible text of a body tree with the code of every character's block. */
export const bodyCodes = (document: MailBodyDocument) => {
  const pieces = bodyPieces(document.children, "M");
  const text = pieces.map((piece) => piece.text).join("");
  const ends: number[] = [];
  let end = 0;

  for (const piece of pieces) {
    end += piece.text.length;
    ends.push(end);
  }

  const codeAt = (offset: number) =>
    pieces[ends.findIndex((last) => offset < last)]?.code ?? "?";

  return { codeAt, text };
};

const htmlInput = (item: SectionCase) =>
  item.input?.html ?? inFormat("html", bodyOf(item));

const markdownInput = (item: SectionCase) =>
  item.input?.markdown ?? inFormat("markdown", bodyOf(item));

const quotedResults = new Map<string, readonly string[]>();

const textSections = new Map<string, readonly MailSection[]>();

const offsetProblems = (
  source: string,
  section: MailSection,
  within: readonly [number, number]
) => {
  const found: string[] = [];

  if (source.slice(section.start, section.end) !== section.value) {
    found.push(
      `section ${section.start}-${section.end} differs from its source`
    );
  }

  if (section.start < within[0] || section.end > within[1]) {
    found.push(`section ${section.start}-${section.end} leaves its mail`);
  }

  for (const mail of section.quoted ?? []) {
    if (source.slice(mail.start, mail.end) !== mail.value) {
      found.push(
        `quoted mail ${mail.start}-${mail.end} differs from its source`
      );
    }

    for (const child of mail.children) {
      found.push(...offsetProblems(source, child, [mail.start, mail.end]));
    }
  }

  return found;
};

/**
 * Ways in which sections fail to restore their source: they must tile it with offsets that
 * read their values, nested mails included, and the directives written for them must read back
 * to sections with the same directives and the same compact text.
 */
export const restoreProblems = (
  source: string,
  sections: readonly MailSection[]
) => {
  const found: string[] = [];
  let next = 0;

  for (const section of sections) {
    if (section.start !== next) {
      found.push(`gap before ${section.start}`);
    }

    found.push(...offsetProblems(source, section, [0, source.length]));
    next = section.end;
  }

  if (next !== source.length) {
    found.push(`sections end at ${next} of ${source.length}`);
  }

  const directives = writeMailDirectives(source, sections);
  const restored = readMailDirectives(source, directives);

  if (!restored) {
    return [...found, "directives do not read back"];
  }

  if (writeMailDirectives(source, restored) !== directives) {
    found.push("restored sections write other directives");
  }

  if (compactMailText(source, restored) !== compactMailText(source, sections)) {
    found.push("restored sections compact to another text");
  }

  return found;
};

const keepQuoted = (
  item: SectionCase,
  format: Format,
  children: readonly MailSection[]
) => {
  quotedResults.set(
    `${item.id}\u0000${format}`,
    children.flatMap(({ quoted }) => (quoted ?? []).map(({ kind }) => kind))
  );
};

const parseFormat = (item: SectionCase, format: Format) => {
  if (format === "stored") {
    const { body, structure } = storedOf(item);
    const options = optionsOf(item, format);

    if (structure) {
      options.structure = structure;
    }

    const { children } = parseEmailBody(body, options);

    keepQuoted(item, format, children);

    return searchRows(item, body, (offset) => {
      const section = sectionAt(children, offset);

      return section ? sectionCode(section) : "?";
    });
  }

  if (format === "html") {
    const options = optionsOf(item, format);

    const context = {
      from: options.from,
      history: options.history,
      layout: options.layout,
      subject: item.subject,
      thread: options.thread,
    };

    const { document, text } = parseHtmlEmailBody(htmlInput(item), context);

    keepQuoted(item, format, document.children);

    return searchRows(item, text, (offset) => {
      const section = sectionAt(document.children, offset);

      return section ? sectionCode(section) : "?";
    });
  }

  if (format === "markdown") {
    const { codeAt, text } = bodyCodes(
      parseMailBody(
        { format: "markdown", value: markdownInput(item) },
        optionsOf(item, format)
      )
    );

    return searchRows(item, text, codeAt);
  }

  const document = parseEmailBody(bodyOf(item), optionsOf(item));

  keepQuoted(item, format, document.children);
  textSections.set(item.id, document.children);

  return textCodes(item, document);
};

const results = new Map<string, readonly string[]>();

/** The code that the parser gives every non-blank row, parsed once per case and format. */
export const actualCodes = (item: SectionCase, format: Format = "text") => {
  const key = `${item.id}\u0000${format}`;
  const cached = results.get(key);

  if (cached) {
    return cached;
  }

  const codes = parseFormat(item, format);
  results.set(key, codes);

  return codes;
};

/** Whether a row's actual code satisfies its expected code. */
export const accepts = (expected: Code, actual: string) => {
  if (expected === "*") {
    return true;
  }

  if (expected === "T") {
    return actual === "M";
  }

  if (expected === "S") {
    return actual.startsWith("F.") || actual.startsWith("H.");
  }

  return expected.includes(".")
    ? actual === expected
    : actual.split(".")[0] === expected;
};

export const matches = (codes: readonly Code[], actual: readonly string[]) =>
  codes.length === actual.length &&
  codes.every((code, at) => accepts(code, actual[at] ?? "?"));

const shorten = (line: string, width = 88) =>
  line.length > width ? `${line.slice(0, width - 1)}…` : line;

/** The expected and actual code of every row, for a failure message. */
export const codeTable = (
  item: SectionCase,
  format: Format,
  actual: readonly string[]
) => {
  const expected = codesOf(item, format);
  const lines = item.rows.flatMap((row) => (row === "" ? [] : [row[1]]));

  return [
    `${item.id} [${format}] (${item.lang}): ${item.scenario}`,
    "    exp          act          row",
    ...lines.map((line, at) => {
      const mark = accepts(expected[at] ?? "*", actual[at] ?? "?") ? " " : "✗";

      return `  ${mark} ${(expected[at] ?? "").padEnd(12)} ${(actual[at] ?? "").padEnd(12)} ${shorten(line)}`;
    }),
  ].join("\n");
};

/** `fixed` once the parser does what a gap wants, `changed` when it does neither. */
export type GapState = "as recorded" | "changed" | "fixed";

export const gapState = (recorded: boolean, wanted: boolean) => {
  if (wanted) {
    return "fixed" satisfies GapState;
  }

  return (recorded ? "as recorded" : "changed") satisfies GapState;
};

export const gapMessage: Record<GapState, string> = {
  "as recorded": "",
  changed: "The parser no longer does what this known gap records.",
  fixed:
    "This known gap is fixed: copy gap.wanted into the recorded expectation and delete the gap entry.",
};

/** The HTML and text that a Markdown body renders to. */
export const renderedMarkdown = (markdown: string) => {
  const document = parseMailBody({ format: "markdown", value: markdown });

  return {
    html: renderMailBody(document),
    text: renderMailBody(document, { format: "text" }),
  };
};

/**
 * How a body reads on every prepared path: the kinds of its sections, its compact text, its
 * rendering as Markdown, and the problems of its sections with and without nested history,
 * which must restore their source and agree on kinds and compact text.
 */
export const preparedPaths = (body: string) => {
  const { children } = parseEmailBody(body);
  const flat = parseEmailBody(body, { history: { nested: false } }).children;
  const kinds = children.map(({ type }) => type);
  const compact = compactMailText(body, children);

  const problems = [
    ...restoreProblems(body, children),
    ...restoreProblems(body, flat).map((problem) => `flat: ${problem}`),
  ];

  if (JSON.stringify(flat.map(({ type }) => type)) !== JSON.stringify(kinds)) {
    problems.push("the flat parse has other section kinds");
  }

  if (compactMailText(body, flat) !== compact) {
    problems.push("the flat parse compacts to another text");
  }

  return { compact, kinds, problems, ...renderedMarkdown(body) };
};

/** Every format of a case. */
export const formatsOf = (item: SectionCase) => item.formats ?? ["text"];

const runsOf = (cases: readonly SectionCase[]) =>
  cases.flatMap((item) =>
    formatsOf(item).map(
      (format) =>
        [
          format === "text" ? item.id : `${item.id} [${format}]`,
          item,
          format,
        ] as const
    )
  );

const typedRows = (item: SectionCase, format: Format) =>
  item.rows.flatMap((row) => {
    if (row === "") {
      return [];
    }

    return [{ code: codeOf(row, format), limit: row[2]?.limit, text: row[1] }];
  });

const hardRuleViolations = (cases: readonly SectionCase[]) =>
  runsOf(cases).flatMap(([label, item, format]) => {
    const actual = actualCodes(item, format);

    return typedRows(item, format).flatMap(({ code, limit, text }, at) =>
      code === "T" && !limit && actual[at] !== "M"
        ? [`${label}: ${actual[at]} ${shorten(text, 72)}`]
        : []
    );
  });

type Run = ReturnType<typeof runsOf>[number];

const describeGaps = (name: string, gapRuns: readonly Run[]) => {
  describe(name, () => {
    test.each(gapRuns)("%s", (_, item, format) => {
      const actual = actualCodes(item, format);

      const state = gapState(
        matches(codesOf(item, format), actual),
        matches(item.gap?.wanted ?? [], actual)
      );

      expect(
        state,
        `${gapMessage[state]}\n${codeTable(item, format, actual)}\nwanted: ${item.gap?.wanted.join(" ")}`
      ).toBe("as recorded");
    });
  });
};

/**
 * One test per case and format, one per known gap, and the hard rule over all of them.
 */
export const describeSections = (
  name: string,
  cases: readonly SectionCase[]
) => {
  const runs = runsOf(cases);

  describe(name, () => {
    test.each(runs.filter(([, item]) => !item.gap))("%s", (_, item, format) => {
      const actual = actualCodes(item, format);

      const quoted =
        item.quoted && quotedResults.get(`${item.id}\u0000${format}`);

      expect(
        { codes: matches(codesOf(item, format), actual), quoted },
        codeTable(item, format, actual)
      ).toStrictEqual({ codes: true, quoted: item.quoted });
    });
  });

  const gapRuns = runs.filter(([, item]) => item.gap);

  if (gapRuns.length > 0) {
    describeGaps(`${name}: known gaps`, gapRuns);
  }

  test(`${name}: no typed row is hidden or quoted`, () => {
    expect(hardRuleViolations(cases)).toStrictEqual([]);
  });

  test(`${name}: the text sections restore their source and directives`, () => {
    const problems = cases.flatMap((item) => {
      actualCodes(item);

      return restoreProblems(bodyOf(item), textSections.get(item.id) ?? []).map(
        (problem) => `${item.id}: ${problem}`
      );
    });

    expect(problems).toStrictEqual([]);
  });
};

const slug = (heading: string) =>
  heading
    .trim()
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}\s-]/gu, "")
    .replaceAll(/\s/gu, "-");

/** The GitHub anchors of every heading in a Markdown file, with `-1` for repeats. */
export const headingAnchors = (url: URL) => {
  const seen = new Map<string, number>();
  const anchors: string[] = [];

  for (const line of readFileSync(url, "utf-8").split("\n")) {
    const heading = /^#{1,6} (?<title>.+)$/u.exec(line)?.groups?.title;

    if (heading !== undefined) {
      const base = slug(heading);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      anchors.push(count ? `${base}-${count}` : base);
    }
  }

  return anchors;
};

/** Ways in which a case table is malformed; empty when every case is well formed. */
export const caseProblems = (cases: readonly SectionCase[]) => {
  const ids = new Set<string>();
  const problems: string[] = [];

  for (const item of cases) {
    if (ids.has(item.id)) {
      problems.push(`${item.id}: duplicate id`);
    }

    ids.add(item.id);

    if (item.gap && item.gap.wanted.length !== codesOf(item).length) {
      problems.push(`${item.id}: gap.wanted needs one code per non-blank row`);
    }

    if (item.input?.text === undefined) {
      const blank = item.rows.some((row) => row !== "" && row[1].trim() === "");

      if (blank) {
        problems.push(`${item.id}: a coded row holds no text`);
      }
    }
  }

  return problems;
};

/**
 * A known gap must record a safe reading today: no row that it wants as message is hidden or
 * quoted now. It must also want something else than it records.
 */
export const unsafeGapRows = (item: SectionCase) => {
  const current = codesOf(item);
  const wanted = item.gap?.wanted ?? [];

  return current.flatMap((code, at) =>
    /^[HQ]/u.test(code) && /^[MT]$/u.test(wanted[at] ?? "")
      ? [`${at}: ${code} where ${wanted[at]} is wanted`]
      : []
  );
};

/** Typed rows hidden by design: `limit` points at the heading that documents them. */
export const limitRows = (cases: readonly SectionCase[]) =>
  cases.flatMap((item) =>
    item.rows.flatMap((row) =>
      row !== "" && row[2]?.limit
        ? [{ code: row[0], id: item.id, limit: row[2].limit, text: row[1] }]
        : []
    )
  );

/** Whether agents still see a section as text that the author wrote. */
export const shown = (section: MailSection) =>
  section.type === "message" ||
  (section.type === "signature" &&
    keepsAuthoredText(section.signatureEvidence));

/** The text of the sections that agents do not see as authored. */
export const hiddenText = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter((section) => !shown(section))
    .map(({ type, value }) => [type, value]);

/**
 * Whether the layout pass hides nothing in `source`: what the heuristic alone hides is all that
 * the full parse hides. Without a repeated card, the pass hides only an exact closing and the
 * sender's name below it that end the text, so this holds for every body that does not end that
 * way.
 */
export const layoutHidesNothing = (source: string, options?: ParseOptions) =>
  JSON.stringify(hiddenText(source, options)) ===
  JSON.stringify(hiddenText(source, { ...options, layout: false }));

export const isSignature = (
  node: BodyNode
): node is BodyElement & { tag: "signature" } =>
  node.type === "element" && node.tag === "signature";
