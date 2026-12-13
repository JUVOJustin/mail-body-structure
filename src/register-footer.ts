import { lineFeatures } from "./layout-features.ts";
import { onDomain } from "./mail-domain.ts";
import { registerRow } from "./register-row.ts";
import { lettersOf } from "./sender-words.ts";
import type { Owner } from "./sender-words.ts";
import {
  cardObjection,
  isFooterParagraph,
  isReferral,
  rowObjection,
} from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";

const features = (line: string) => lineFeatures(line, 0);

// A register may wrap its list of directors. Academic initials at the end of
// the continuation look like a sentence, but a request still vetoes the card.
const registerBody = (rows: readonly string[]) => {
  let records = 0;

  for (const [i, row] of rows.entries()) {
    const f = features(row);
    const objection = rowObjection(row);

    const continuation =
      objection === "sentence" &&
      i > 0 &&
      registerRow.test(features(rows[i - 1]).text) &&
      f.capital >= 4 &&
      f.lower * 2 < f.capital &&
      /[·•|]/u.test(f.text);

    if (
      f.chars > 240 ||
      f.image ||
      f.hosts.length ||
      f.mailboxes.length ||
      ((objection || f.prose >= 0.5) && !continuation)
    ) {
      return false;
    }

    if (registerRow.test(f.text)) {
      records += 1;
    } else if (
      !continuation &&
      !(f.titleLike && f.capital >= 3 && f.lower <= 1)
    ) {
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

  const matched = new Set(
    lettersOf(title.text).filter((word) => owner.organization.has(word))
  );

  if (matched.size >= 2 && notices.every((row) => isFooterParagraph([row]))) {
    return "company";
  }

  if (owner.site && onDomain(host, owner.site)) {
    return "site";
  }
};

const reviewRequest =
  /(?:review|check|below|following|prüf|folgend|signatur|disclaimer|text|notice|footer)/iu;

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

  // A standalone request separated from a confirmed template stays above it.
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
