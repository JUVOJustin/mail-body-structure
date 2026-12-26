import { lineFeatures } from "./layout-features.ts";
import type { LineFeatures } from "./layout-features.ts";
import { anyOf } from "./lexicon/catalog.ts";
import { reviewRequest as reviewTerms } from "./lexicon/legal.ts";
import { onDomain } from "./mail-domain.ts";
import { Pattern } from "./pattern.ts";
import { looksLikeName } from "./quoted-mails.ts";
import { registerRow } from "./register-row.ts";
import { lettersOf, ownerOf } from "./sender-words.ts";
import type { Owner } from "./sender-words.ts";
import { legalForm } from "./signature-core.ts";
import {
  cardObjection,
  isFooterParagraph,
  isReferral,
  rowObjection,
} from "./signature-evidence.ts";
import { nameTitle } from "./signature-lexicon.ts";
import { plainLine } from "./thread.ts";

const features = (line: string) => lineFeatures(line, 0);

const titledName = (entry: string) => {
  const words = entry.trim().split(/\s+/u);

  const names = words.filter(
    (word) => !nameTitle.test(word.replace(/[,;]$/u, ""))
  );

  return (
    names.length >= 2 &&
    names.length < words.length &&
    looksLikeName(names.join(" "))
  );
};

const continuedNames = (text: string) => {
  const names = text.split(/[·•|]/u);

  return names.length >= 2 && names.every(titledName);
};

const companyRow = (f: LineFeatures) =>
  f.titleLike &&
  f.capital >= 3 &&
  f.lower <= 1 &&
  f.text
    .split(/\s+/u)
    .some(
      (word) =>
        legalForm.test(word) && (word.length > 2 || /^[A-Z]{2}$/u.test(word))
    );

const registerBody = (rows: readonly string[]) => {
  let records = 0;
  let afterNames = false;

  for (const row of rows) {
    const f = features(row);

    if (f.chars > 240 || f.image || f.hosts.length || f.mailboxes.length) {
      return false;
    }

    const objection = rowObjection(row);

    const continuation =
      afterNames &&
      (!objection || objection === "sentence") &&
      f.capital >= 4 &&
      f.lower * 2 < f.capital &&
      continuedNames(f.text);

    if ((objection || f.prose >= 0.5) && !continuation) {
      return false;
    }

    const record = registerRow.test(f.text);
    afterNames = record && registerRow.startsNames(f.text);

    if (record) {
      records += 1;
    } else if (!continuation && !companyRow(f)) {
      return false;
    }
  }

  return records >= 2;
};

const linkedNotice = (row: string, host: string) => {
  const f = features(row);
  const objection = rowObjection(row);

  return (
    (!objection || objection === "sentence") &&
    !f.image &&
    f.hosts.length === 1 &&
    f.hosts[0] === host &&
    f.chars >= 120 &&
    (row.match(/\]\(https?:\/\//giu)?.length ?? 0) >= 2
  );
};

const registerHeader = (rows: readonly string[]) => {
  const [heading, strip, rule, title] = rows.slice(0, 4).map(features);
  const [host] = heading.hosts;

  if (
    !host ||
    heading.hosts.length !== 1 ||
    heading.words > 8 ||
    !/[:：]\s*\[/u.test(heading.raw) ||
    heading.prose >= 0.5 ||
    rowObjection(heading.raw) ||
    !strip.linkOnly ||
    !strip.image ||
    strip.largeImage ||
    rowObjection(strip.raw) ||
    (strip.raw.match(/!\[/gu)?.length ?? 0) < 2 ||
    !rule.rule ||
    !title.emphasized ||
    !title.titleLike ||
    rowObjection(title.raw)
  ) {
    return;
  }

  return { host, title };
};

const companyTitle = (title: string, owner: Owner) => {
  const matched = new Set(
    lettersOf(title).filter((word) => owner.organization.has(word))
  );

  return matched.size >= 2;
};

export const registerEvidence = (rows: readonly string[], owner: Owner) => {
  const header = registerHeader(rows);

  if (!header) {
    return;
  }

  const { host, title } = header;
  const end = rows.findLastIndex((row) => features(row).rule);
  const notices = rows.slice(end + 1);

  if (
    end < 6 ||
    notices.length < 2 ||
    !notices.every((row) => linkedNotice(row, host)) ||
    !registerBody(rows.slice(4, end))
  ) {
    return;
  }

  if (
    companyTitle(title.text, owner) &&
    notices.every((row) => isFooterParagraph([row]))
  ) {
    return "company";
  }

  if (owner.site && onDomain(host, owner.site)) {
    return "site";
  }
};

const reviewRequest = new Pattern(() => anyOf(reviewTerms), "iu");

export const introducedRegister = (
  above: readonly string[],
  confirmed: boolean
) => {
  const previous = above.findLast((row) => row.trim()) ?? "";
  const request = rowObjection(previous) === "request";

  if (
    (request || features(previous).question) &&
    reviewRequest.test(previous)
  ) {
    return true;
  }

  if (
    confirmed &&
    request &&
    !above.at(-1)?.trim() &&
    !features(previous).endsColon &&
    !isReferral(plainLine(previous))
  ) {
    return false;
  }

  return cardObjection([], above, true) !== undefined;
};

const titleKey = (line: string) =>
  plainLine(line).replaceAll(/\s/gu, "").toLowerCase();

const ruleStart = /^[\s\\>]*[-=~─━═·•_*]/u;
const isRule = (row: string) => ruleStart.test(row) && features(row).rule;
const registerWindow = 48;

const beforeRegister = (rows: readonly CardRow[], rule: number) => {
  const header =
    rule >= 2 &&
    registerHeader(rows.slice(rule - 2, rule + 2).map((row) => row.raw));

  const above = rows.slice(0, header ? rule - 2 : rule);

  const last = above.findLastIndex(({ raw }) => {
    const f = features(raw);

    return f.mailboxes.length > 0 || (f.phones > 0 && f.contactOnly);
  });

  if (last === -1) {
    return;
  }

  return above.slice(last + 1).find(({ raw }) => {
    const f = features(raw);

    return !(
      f.contactOnly ||
      f.linkOnly ||
      f.street ||
      f.postal ||
      registerRow.test(f.text)
    );
  })?.at;
};

const throughNotices = (rows: readonly CardRow[], after: number) => {
  let end = rows[after].at + 1;

  for (const { raw, at } of rows.slice(after + 1)) {
    if (raw.length > 2048 || rowObjection(raw) || !isFooterParagraph([raw])) {
      break;
    }

    end = at + 1;
  }

  return end;
};

interface CardRow {
  raw: string;
  at: number;
}

/** A ruled register is one unit. An unexplained line keeps the block in the message. */
export const signedRegisterEnd = (
  lines: readonly string[],
  start: number,
  end: number,
  limit: number,
  mailbox?: string
) => {
  const first = Math.max(start, end - registerWindow);
  const open = lines.slice(first, end).findIndex(isRule);

  if (open === -1) {
    return;
  }

  const rows = lines
    .slice(first, Math.min(first + open + registerWindow, limit + 1))
    .flatMap((raw, i) => (raw.trim() ? [{ raw, at: first + i }] : []));

  const rule = rows.findIndex((row) => row.at === first + open);
  const close = rows.findIndex((row, i) => i > rule && isRule(row.raw));

  if (rule < 1 || close - rule < 4) {
    return;
  }

  const title = rows[rule + 1].raw;
  const body = rows.slice(rule + 2, close).map((row) => row.raw);
  const key = titleKey(title);

  if (
    !features(title).titleLike ||
    !rows.slice(0, rule).some((row) => titleKey(row.raw) === key) ||
    !body.some((row) => registerRow.test(plainLine(row)))
  ) {
    return;
  }

  const objection = beforeRegister(rows, rule);

  if (objection !== undefined || !registerBody(body)) {
    return objection ?? rows[rule].at;
  }

  const through = Math.min(throughNotices(rows, close), limit);

  if (through <= end || companyTitle(title, ownerOf(mailbox))) {
    return through;
  }
};
