import type { MailSection, QuotedMail } from "../src/index.ts";

const atLineStart = (source: string, offset: number) =>
  offset === 0 ||
  (/[\r\n]/u.test(source[offset - 1]) &&
    !(source[offset - 1] === "\r" && source[offset] === "\n"));

/**
 * What is wrong with the quoted mails below the sections of a body: the mails of a history
 * section cover it, a mail's sections cover it from the end of its header, every range starts
 * at a line start and holds its own slice of the source, and no level is deeper than allowed.
 */
export const treeProblems = (
  source: string,
  children: readonly MailSection[],
  maxDepth = 8
) => {
  const found: string[] = [];
  let count = 0;

  const cover = (
    ranges: readonly (MailSection | QuotedMail)[],
    from: number,
    to: number,
    where: string
  ) => {
    let at = from;

    for (const range of ranges) {
      if (range.start !== at) {
        found.push(`${where}: gap at ${at}`);
      }

      if (range.end <= range.start) {
        found.push(`${where}: empty at ${at}`);
      }

      if (range.value !== source.slice(range.start, range.end)) {
        found.push(`${where}: value at ${at}`);
      }

      if (!atLineStart(source, range.start)) {
        found.push(`${where}: inside a line at ${at}`);
      }

      at = range.end;
    }

    if (at !== to) {
      found.push(`${where}: covers to ${at}, not ${to}`);
    }
  };

  const mail = (quoted: QuotedMail, depth: number) => {
    const { header } = quoted;
    count += 1;

    if (quoted.kind !== "history" || quoted.depth !== depth) {
      found.push(`mail: kind ${quoted.kind} at depth ${quoted.depth}`);
    }

    if (depth > maxDepth) {
      found.push(`mail: deeper than ${maxDepth}`);
    }

    if (
      header &&
      (header.start < quoted.start ||
        /[^>\s]/u.test(source.slice(quoted.start, header.start)) ||
        !/[^>\s]/u.test(
          source.slice(header.start, header.end).split(/[\r\n]/u)[0]
        ) ||
        !atLineStart(source, header.start) ||
        header.end <= header.start ||
        header.end > quoted.end ||
        !(header.end === source.length || atLineStart(source, header.end)))
    ) {
      found.push(`header: range at ${quoted.start}`);
    }

    if (quoted.continues && header) {
      found.push("header: on a mail that continues");
    }

    if (!(header || quoted.children.length)) {
      found.push("mail: holds nothing");
    }

    cover(quoted.children, header?.end ?? quoted.start, quoted.end, "children");
    // oxlint-disable-next-line no-use-before-define -- mails and sections nest in turn
    sections(quoted.children, depth + 1);
  };

  const sections = (list: readonly MailSection[], depth: number) => {
    for (const section of list) {
      if (section.type === "signature" && !/[^>\s]/u.test(section.value)) {
        found.push("signature: blank");
      }

      if (section.quoted && section.type !== "quote") {
        found.push(`quoted: on a ${section.type} section`);
      }

      if (section.quoted) {
        cover(section.quoted, section.start, section.end, "mails");

        for (const quoted of section.quoted) {
          mail(quoted, depth);
        }
      }
    }
  };

  sections(children, 1);

  if (count > 32) {
    found.push(`mails: ${count}`);
  }

  return found;
};

/** Sections without the mails that they quote. */
export const flat = (children: readonly MailSection[]) =>
  children.map(({ quoted: _quoted, ...section }) => section);

/** Every quoted mail below the sections, outer mails first. */
export const quotedMails = (children: readonly MailSection[]): QuotedMail[] =>
  children.flatMap((section) =>
    (section.quoted ?? []).flatMap((quoted) => [
      quoted,
      ...quotedMails(quoted.children),
    ])
  );
