import type { MailSection, QuotedMail } from "../src/index.ts";

const atLineStart = (source: string, offset: number) =>
  offset === 0 ||
  (/[\r\n]/u.test(source[offset - 1]) &&
    !(source[offset - 1] === "\r" && source[offset] === "\n"));

/**
 * What is wrong with the quoted mails below the sections of a body: the mails of a history
 * section cover it, forwarded mails cover their message section from the first one on, a
 * mail's sections cover it from the end of its header, every range starts at a line start
 * and holds its own slice of the source, and no level is deeper than allowed.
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

  const mail = (
    quoted: QuotedMail,
    depth: number,
    kind: QuotedMail["kind"]
  ) => {
    const { header } = quoted;
    count += 1;

    if (quoted.kind !== kind || quoted.depth !== depth) {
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

      // Forwarded mails stand in a message section of the body, below the author's note.
      const forwards = section.type === "message" && depth === 1;
      const first = section.quoted?.[0]?.start ?? section.start;

      if (
        section.quoted &&
        (section.quoted.length === 0 ||
          first < section.start ||
          !(section.type === "quote" || forwards))
      ) {
        found.push(`quoted: on a ${section.type} section at depth ${depth}`);
      }

      if (section.quoted) {
        cover(
          section.quoted,
          forwards ? first : section.start,
          section.end,
          "mails"
        );

        for (const quoted of section.quoted) {
          mail(quoted, depth, forwards ? "forward" : "history");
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

// The kind and evidence of the section that each line of a body starts in.
const lineKinds = (source: string, children: readonly MailSection[]) => {
  const kinds: string[] = [];
  let at = 0;

  for (const { end, signatureEvidence, type } of children) {
    for (; at < end; at = source.indexOf("\n", at) + 1 || source.length) {
      kinds.push(`${type} ${signatureEvidence ?? ""}`.trim());
    }
  }

  return kinds;
};

/**
 * How the sections of a parse with quoted mails differ from those without, beyond what the
 * mails may add: a block that a quoted mail of the sender confirms turns from message, or
 * from a signature that stays visible, into a `recurring` signature.
 */
export const flatProblems = (
  source: string,
  nested: readonly MailSection[],
  off: readonly MailSection[]
) => {
  const before = lineKinds(source, off);
  const found: string[] = [];

  for (const [i, kind] of lineKinds(source, nested).entries()) {
    const added =
      kind === "signature recurring" &&
      ["message", "signature layout", "signature sender"].includes(before[i]);

    if (kind !== before[i] && !added) {
      found.push(`line ${i}: ${before[i]} became ${kind}`);
    }
  }

  return found;
};

// The innermost ranges of a tree in source order: a mail's header, and every section that
// holds no mails.
const leaves = (
  children: readonly MailSection[]
): { end: number; kind: string }[] =>
  children.flatMap((section) =>
    section.quoted
      ? [
          // The author's note above a forwarded mail.
          ...(section.type === "message"
            ? [{ end: section.quoted[0].start, kind: "message" }]
            : []),
          ...section.quoted.flatMap((mail) => [
            ...(mail.header ? [{ end: mail.header.end, kind: "header" }] : []),
            ...leaves(mail.children),
          ]),
        ]
      : [
          {
            end: section.end,
            kind: `${section.type} ${section.signatureEvidence ?? ""}`.trim(),
          },
        ]
  );

/** What each line of a body is at the innermost level: a header, or a section's kind. */
export const deepKinds = (source: string, children: readonly MailSection[]) => {
  const kinds: string[] = [];
  let at = 0;

  for (const { end, kind } of leaves(children)) {
    for (; at < end; at = source.indexOf("\n", at) + 1 || source.length) {
      kinds.push(kind);
    }
  }

  return kinds;
};

/**
 * What reading quoted mails with the mails before them takes away: it may add signatures and
 * certainty, but a signature never turns into message or loses its certainty, and no mail
 * moves.
 */
export const evidenceProblems = (
  source: string,
  informed: readonly MailSection[],
  alone: readonly MailSection[]
) => {
  const before = deepKinds(source, alone);
  const found: string[] = [];

  for (const [i, kind] of deepKinds(source, informed).entries()) {
    const was = before[i];

    const moved =
      kind.split(" ")[0] !== was.split(" ")[0] &&
      !(was === "message" && kind.startsWith("signature"));

    // A signature without evidence is certain, and stays so.
    if (moved || (was === "signature" && kind !== was)) {
      found.push(`line ${i}: ${was} became ${kind}`);
    }
  }

  return found;
};
