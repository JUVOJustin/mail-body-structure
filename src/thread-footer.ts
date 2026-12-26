import { canonicalAddress, contactKey, isWebHostLabel } from "./contact-key.ts";
import { anyOf } from "./lexicon/catalog.ts";
import {
  forwardedMessageBanner,
  mailHeaderFrom,
  originalMessageBanner,
} from "./lexicon/headers.ts";
import { Pattern } from "./pattern.ts";
import { standaloneImage } from "./signature-evidence.ts";
import type { MailParseContext } from "./thread.ts";

const contactTokens =
  /!?\[(?<label>[^\][\n]*)\]\((?<open><?)(?<href>[^()<>\s]+)(?<close>>?)\)|<(?<enclosed>[^<>\s]+)>|\S+/gu;

const comparableContacts = (row: string) =>
  row.replaceAll(contactTokens, (token, label, open, href, close, enclosed) => {
    if (href !== undefined) {
      if (token.startsWith("!")) {
        return token;
      }

      const text = isWebHostLabel(label, href)
        ? label.toLowerCase()
        : contactKey(label);

      return `[${text}](${open}${contactKey(href)}${close})`;
    }

    return enclosed === undefined
      ? contactKey(token)
      : `<${contactKey(enclosed)}>`;
  });

export const footerKey = (
  lines: readonly string[],
  start: number,
  end: number,
  normalizeLine?: (line: string) => string
) => {
  if (end - start < 3 || end - start > 24) {
    return;
  }

  const rows: string[] = [];
  let length = 0;

  for (let i = start; i < end; i += 1) {
    const row = lines[i].trim();
    length += row.length + 1;

    if (length > 4096 || row.includes("\u0000")) {
      return;
    }

    if (row) {
      rows.push(
        normalizeLine && standaloneImage.test(row)
          ? normalizeLine(row)
          : comparableContacts(row)
      );
    }
  }

  return rows.length >= 3 ? rows.join("\n") : undefined;
};

const copiedBanner = () =>
  `\\s*(?:[-_]+\\s*)?${anyOf(forwardedMessageBanner, originalMessageBanner)}`;

const copiedHeader = () => `\\s*${anyOf(mailHeaderFrom)}\\s*[:：]`;

export const copiedContext = new Pattern(
  () =>
    `^(?:${["\\s*>", "\\s*(?:\\x60{3}|~{3})", copiedBanner(), copiedHeader()].join("|")})`,
  "iu"
);

export const delimitedFooterKey = (
  rows: string[],
  normalizeLine?: (line: string) => string
) => {
  const marker = rows.lastIndexOf("-- ");

  if (marker < 1 || rows.some((line) => copiedContext.test(line))) {
    return;
  }

  let before = marker - 1;

  while (before >= 0 && !rows[before].trim()) {
    before -= 1;
  }

  if (before < 0 || /[:：]$/u.test(rows[before].trimEnd())) {
    return;
  }

  let end = rows.length;

  while (end > marker + 1 && !rows[end - 1].trim()) {
    end -= 1;
  }

  let start = marker + 1;

  while (start < end && !rows[start].trim()) {
    start += 1;
  }

  return footerKey(rows, start, end, normalizeLine);
};

export const knownThreadFooter = (
  lines: readonly string[],
  at: number,
  end: number,
  context: MailParseContext
) => {
  const { thread, from } = context;

  if (!thread?.confirmedFooters?.size || !thread.from) {
    return false;
  }

  if (from !== undefined && canonicalAddress(from) !== thread.from) {
    return false;
  }

  const key = footerKey(lines, at, end, thread.normalizeLine);

  if (!key || (thread.confirmedFooters.get(key) ?? Infinity) >= thread.at) {
    return false;
  }

  for (let i = 0; i < at; i += 1) {
    if (copiedContext.test(lines[i])) {
      return false;
    }
  }

  return true;
};
