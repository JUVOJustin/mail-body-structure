import { readFileSync } from "node:fs";

import { transport, wasm } from "./bridge.mjs";

const invoke = wasm(
  new WebAssembly.Module(
    readFileSync(
      process.env.BLOOD_HELPERS_WASM ??
        new URL(
          `dist/${process.env.BLOOD_STAND ?? "stand"}.wasm`,
          import.meta.url
        )
    )
  )
);

const run = transport(invoke, 11);
const parse = transport(invoke, 1);

const helper = (name, source, args) =>
  JSON.parse(run(source ?? "", { helper: name, ...args })) ?? undefined;

const scalar = (name) => (source) => helper(name, source);

export const parseEmailBody = (source, options) =>
  JSON.parse(parse(source, options));

export const isMobileClientLine = scalar("isMobileClientLine");
export const isMeetingLink = scalar("isMeetingLink");
export const keepsAuthoredText = scalar("keepsAuthoredText");
export const rowObjection = scalar("rowObjection");
export const startsWithHistory = scalar("startsWithHistory");
export const withoutClosing = scalar("withoutClosing");
export const singleSignatureSeparator = scalar("singleSignatureSeparator");
export const plainLine = scalar("plainLine");
export const quotedContentLines = scalar("quotedContentLines");
export const signatureDelimiter = { test: scalar("signatureDelimiter") };

export const comparable = (line, normalizeLine) =>
  helper("comparable", normalizeLine ? normalizeLine(line) : line);

export const inspectMailLink = (label, href) =>
  helper("inspectMailLink", label, { href });

export const cardObjection = (rows, above, owned) =>
  helper("cardObjection", "", { rows, above, owned });

export const isForwardHeader = (source, mail) =>
  helper("isForwardHeader", source, { mail });

export const markTextSignature = (source, signature) =>
  helper("markTextSignature", source, { signature });

export const authoredSections = (source, sections) =>
  helper("authoredSections", source, { sections }) ?? sections;

export const compactMailText = (source, sections) =>
  helper("compactMailText", source, { sections });

export const alignMailStructure = (structure, from, to) =>
  helper("alignMailStructure", from, { structure, to });

const threadLines = ({ index, at }) => ({ lines: index.lines, at });

export const extendsEarlierLine = (thread, line) =>
  helper("extendsEarlierLine", line, threadLines(thread));

export const markQuotedLegalFooter = (rows, kinds, start, thread) => {
  const values = helper("markQuotedLegalFooter", "", {
    rows,
    kinds,
    start,
    ...threadLines(thread),
    normalized:
      thread.normalizeLine && rows.map((row) => thread.normalizeLine(row)),
  });

  for (const [i, value] of values.entries()) {
    kinds[i] = value;
  }
};

const missing = (value) => value ?? undefined;

export const createMailThreads = (correspondence) => {
  const messages = correspondence.map(
    ({ author, id, body, from, structure, normalizeLine }) => ({
      author,
      id,
      body,
      from,
      structure: structuredClone(structure),
      normalizeLine,
    })
  );

  const payload = messages.map(({ normalizeLine, ...message }) => ({
    ...message,
    normalized:
      normalizeLine &&
      helper("callbackLines", message.body).map((line) => normalizeLine(line)),
  }));

  const result = helper("createMailThreads", "", { messages: payload });

  if (result.error) {
    throw new RangeError(result.error);
  }

  const { footers, threads, ...index } = result;
  index.messages = messages;
  index.mailboxes = index.mailboxes.map(missing);
  index.authors = index.authors.map(missing);
  index.lengths = new Set(index.lengths);
  index.occurrences = new Map(index.occurrences);
  const known = new Map(footers.map(([id, entries]) => [id, new Map(entries)]));

  for (const [, thread] of threads) {
    thread.index = index;
    thread.normalizeLine = messages[thread.at].normalizeLine;

    if (thread.from) {
      thread.confirmedFooters = known.get(thread.from);
    }
  }

  return new Map(threads);
};
