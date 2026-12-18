import { automatedFooter } from "./automated-footer.ts";
import { quoted, sourceLines } from "./conventions.ts";
import { layoutSignatures } from "./layout.ts";
import {
  disclaimerStart,
  isDisclaimerText,
  isNoticeBlock,
} from "./mail-disclaimer.ts";
import { registerCorrection } from "./mail-footer-safety.ts";
import type { MailSection, ParseOptions } from "./parse-sections.ts";
import { rowObjection } from "./signature-evidence.ts";
import {
  addressWord,
  automationWord as automation,
  cancelWord,
  correctionWord as correction,
  endsWithLegalForm as legalForm,
  eventWord as event,
  exampleWord,
  isDialWord,
  isDisclaimerHeading,
  isSignOff,
  mailNoun as mailObject,
  namesNotice,
  noReplyRequest as suppressReply,
  isSeatRow,
  isSocialHeading,
  linkPrompt,
  namesPolicyPage as terms,
  newsletterWord as newsletter,
  officerNamesStart,
  opensAttention,
  opensPolicyLink,
  opensWithRegister as registerLabel,
  registerNumberRow as registerNumber,
  relocationWord,
} from "./signature-lexicon.ts";
import { plainLine } from "./thread.ts";

const rule = /^\\?[-_=─━═—–]{3,}$/u;

const imageRow = /^(?:\[?!\[[^\]]*\]\([^)]+\)(?:\]\([^)]+\))?\s*)+$/u;

const nameToken = /^(?:\p{Lu}[\p{L}.'’-]*|\(\p{Lu}+\)|von|van|de|und|and)$/u;

const date = /\b\d{1,2}[./]?(?:\s*\p{L}+\s*|[./-])\d{4}\b/u;

const phone = /^(?<label>[\p{L}]+)[:. ]+\+?[\d ()/-]{6,}$/u;

const officerPeople = (plain: string, continuation: boolean) => {
  const start = officerNamesStart(plain);

  if (start !== -1) {
    return plain.slice(start).trim();
  }

  return continuation && /\s/u.test(plain) && !rowObjection(plain)
    ? plain
    : undefined;
};

const legalSignal = (plain: string, continuation: boolean) => {
  if (registerLabel.test(plain) && registerNumber.test(plain)) {
    return "register";
  }

  if (isSeatRow(plain)) {
    return "seat";
  }

  if (legalForm.test(plain) && !/[?!]/u.test(plain)) {
    return "company";
  }

  const people = officerPeople(plain, continuation);

  if (
    people !== undefined &&
    people.length <= 240 &&
    people
      .split(/[ ,;·&/\s]+/u)
      .filter(Boolean)
      .every((token) => nameToken.test(token))
  ) {
    return "officer";
  }

  if (isDialWord(phone.exec(plain)?.groups?.label ?? "")) {
    return "contact";
  }
};

const campaignSignal = (raw: string, plain: string) => {
  const linked = raw.includes("](");

  if (linked && terms.test(plain) && opensPolicyLink.test(plain)) {
    return "terms";
  }

  if (
    linked &&
    (newsletter.test(plain) || (newsletter.test(raw) && linkPrompt.test(plain)))
  ) {
    return "newsletter";
  }

  if (isSocialHeading(plain)) {
    return "social";
  }

  if (event.test(plain) && date.test(plain) && !cancelWord.test(plain)) {
    return "event";
  }

  if (/^(?:\*\*|__).*?(?:\*\*|__)$/u.test(raw)) {
    if (opensAttention.test(plain)) {
      return "heading";
    }

    if (addressWord.test(plain) && /\d{4,5}/u.test(plain)) {
      return "address";
    }

    if (/\d/u.test(plain) && relocationWord.test(plain)) {
      return "detail";
    }
  }
};

const classifyRow = (raw: string, continuation: boolean) => {
  if (rule.test(raw)) {
    return "rule";
  }

  if (imageRow.test(raw)) {
    return "image";
  }

  const plain = plainLine(raw).trim();

  if (
    !plain ||
    plain.length > 450 ||
    /[?？]/u.test(plain) ||
    registerCorrection(plain) ||
    correction.test(plain)
  ) {
    return;
  }

  const objection = rowObjection(raw);

  if (
    objection === "question" ||
    objection === "postscript" ||
    objection === "request" ||
    objection === "first-person"
  ) {
    return;
  }

  return legalSignal(plain, continuation) ?? campaignSignal(raw, plain);
};

const supportedTail = (rows: string[]) => {
  const signals = new Set<string>();
  let previous = "";
  let continuing = false;

  for (const row of rows) {
    const kind = classifyRow(row, previous === "officer" && continuing);

    if (!kind) {
      return false;
    }

    previous = kind;
    continuing = /[,;·&]$/u.test(row);
    signals.add(kind);
  }

  const legal =
    signals.has("register") &&
    (signals.has("company") || signals.has("officer"));

  const campaign =
    signals.has("newsletter") &&
    (signals.has("image") || signals.has("social") || signals.has("event"));

  if (
    (signals.has("detail") || signals.has("heading")) &&
    !signals.has("address")
  ) {
    return false;
  }

  return legal || campaign;
};

const allowsFooter = (
  body: string,
  parts: MailSection[],
  start: number,
  options?: ParseOptions
) => {
  if (!options?.protectedLines?.length && !options?.canSplit) {
    return true;
  }

  const { lines, offsets } = sourceLines(body);
  const first = offsets.indexOf(start);

  if (
    first === -1 ||
    options.protectedLines?.some(
      ([begin, end]) => begin < lines.length && end > first
    )
  ) {
    return false;
  }

  if (!options.canSplit) {
    return true;
  }

  let part = 0;

  const kinds = offsets.map((offset) => {
    if (offset >= start) {
      return "signature";
    }

    while (parts[part].end <= offset) {
      part += 1;
    }

    return parts[part].type;
  });

  return options.canSplit(lines, kinds);
};

export const extendContactTail = (
  body: string,
  parts: MailSection[],
  options?: ParseOptions
) => {
  const first =
    parts.findLastIndex(
      (p) => p.type === "quote" || Boolean(p.quoted?.length)
    ) + 1;

  const anchor = parts.findIndex(
    (p, i) => i >= first && p.type === "signature"
  );

  if (anchor === -1) {
    return;
  }

  const start = parts.findIndex(
    (part, index) => index > anchor && part.type === "message"
  );

  const last = parts.at(-1);

  if (start === -1 || !last || last.end - parts[start].start > 6000) {
    return;
  }

  const tail = parts.slice(start);

  const rows = tail
    .flatMap((p) => p.value.split(/\r?\n/u))
    .flatMap((row) => (row.trim() ? [row.trim()] : []));

  if (
    !rows.length ||
    rows.length > 120 ||
    !supportedTail(rows) ||
    !allowsFooter(body, parts, parts[start].start, options)
  ) {
    return;
  }

  for (const part of tail) {
    if (part.type === "message") {
      part.type = "signature";
      part.signatureEvidence = "layout";
    }
  }
};

const lineStartAt = (body: string, at: number) => {
  let start = body.lastIndexOf("\n", at - 1) + 1;

  while (start > 0) {
    const end = start - 1;
    const previous = body.lastIndexOf("\n", end - 1) + 1;

    if (body.slice(previous, end).trim()) {
      break;
    }

    start = previous;
  }

  return start;
};

const disclaimerPart = (start: number, end: number, value: string) =>
  ({ type: "signature", start, end, value }) satisfies MailSection;

const noticePart = (start: number, end: number, value: string) =>
  ({
    type: "signature",
    signatureEvidence: "layout",
    start,
    end,
    value,
  }) satisfies MailSection;

type FooterTokenKind =
  | "disclaimer"
  | "heading"
  | "marker"
  | "notice"
  | "other"
  | "quote"
  | "signoff";

interface FooterToken {
  kind: FooterTokenKind;
  startLine: number;
  endLine: number;
  text: string;
}

interface FooterRegion {
  startToken: number;
  endToken: number;
  startLine: number;
  endLine: number;
}

const footerMarker = /^(?:\\?\*){3,}$|^\\?[-_=─━═—–]{3,}$/u;

const markerLine = (line: string) => footerMarker.test(line.trim());

const tokenText = (lines: readonly string[], from: number, to: number) =>
  lines
    .slice(from, to)
    .flatMap((line) => {
      const text = plainLine(line).trim();

      return text ? [text] : [];
    })
    .join(" ");

const noticePrefix = (lines: readonly string[], from: number, to: number) => {
  for (let cut = from + 1; cut < to; cut += 1) {
    if (!/[.!?。！？]$/u.test(lines[cut - 1]?.trimEnd() ?? "")) {
      continue;
    }

    const text = tokenText(lines, from, cut);

    if (isNoticeBlock(text)) {
      return { expression: text, endLine: cut };
    }
  }
};

const footerBlock = (block: Omit<FooterToken, "startLine">) => block;

const blockToken = (
  lines: readonly string[],
  from: number,
  to: number,
  line: string
) => {
  const text = tokenText(lines, from, to);

  if (isNoticeBlock(text)) {
    return footerBlock({ endLine: to, kind: "notice", text });
  }

  if (isDisclaimerText(text)) {
    return footerBlock({ endLine: to, kind: "disclaimer", text });
  }

  if (to === from + 1 && isSignOff(plainLine(line))) {
    return footerBlock({ endLine: to, kind: "signoff", text });
  }

  const prefix = noticePrefix(lines, from, to);

  if (prefix) {
    return footerBlock({
      endLine: prefix.endLine,
      kind: "notice",
      text: prefix.expression,
    });
  }

  return footerBlock({ endLine: to, kind: "other", text });
};

const footerTokens = (lines: readonly string[], floor: number) => {
  const tokens: FooterToken[] = [];

  for (let i = floor; i < lines.length;) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (quoted.test(line)) {
      let end = i + 1;

      while (end < lines.length && quoted.test(lines[end])) {
        end += 1;
      }

      tokens.push({ endLine: end, kind: "quote", startLine: i, text: "" });
      i = end;
      continue;
    }

    if (markerLine(line)) {
      tokens.push({
        endLine: i + 1,
        kind: "marker",
        startLine: i,
        text: plainLine(line).trim(),
      });
      i += 1;
      continue;
    }

    if (isDisclaimerHeading(plainLine(line))) {
      tokens.push({
        endLine: i + 1,
        kind: "heading",
        startLine: i,
        text: plainLine(line).trim(),
      });
      i += 1;
      continue;
    }

    let end = i;

    while (
      end < lines.length &&
      lines[end].trim() &&
      !quoted.test(lines[end]) &&
      !markerLine(lines[end]) &&
      !isDisclaimerHeading(plainLine(lines[end]))
    ) {
      end += 1;
    }

    const block = blockToken(lines, i, end, line);

    tokens.push({ ...block, startLine: i });
    i = block.endLine;
  }

  return tokens;
};

const disclaimerRegions = (tokens: readonly FooterToken[]) => {
  const regions: FooterRegion[] = [];
  const owner = Array.from<number | undefined>({ length: tokens.length });

  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].kind !== "disclaimer" || owner[i] !== undefined) {
      continue;
    }

    let start = i;

    while (
      start > 0 &&
      owner[start - 1] === undefined &&
      (tokens[start - 1].kind === "marker" ||
        tokens[start - 1].kind === "heading")
    ) {
      start -= 1;
    }

    let end = i + 1;

    while (end < tokens.length) {
      if (tokens[end].kind === "disclaimer" && owner[end] === undefined) {
        end += 1;
        continue;
      }

      if (
        tokens[end].kind === "marker" &&
        tokens[end + 1]?.kind === "disclaimer"
      ) {
        end += 1;
        continue;
      }

      break;
    }

    const region: FooterRegion = {
      endLine: tokens[end - 1].endLine,
      endToken: end,
      startLine: tokens[start].startLine,
      startToken: start,
    };

    for (let at = start; at < end; at += 1) {
      owner[at] = regions.length;
    }

    regions.push(region);
    i = end - 1;
  }

  return { owner, regions };
};

const noticeRegions = (tokens: readonly FooterToken[]) => {
  const regions: FooterRegion[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].kind !== "notice") {
      continue;
    }

    let end = i + 1;

    while (end < tokens.length && tokens[end].kind === "notice") {
      end += 1;
    }

    regions.push({
      endLine: tokens[end - 1].endLine,
      endToken: end,
      startLine: tokens[i].startLine,
      startToken: i,
    });
    i = end - 1;
  }

  return regions;
};

const partAt = (parts: readonly MailSection[], offset: number) =>
  parts.find((part) => part.start <= offset && offset < part.end);

const quotedRange = (
  lines: readonly string[],
  parts: readonly MailSection[],
  offsets: readonly number[],
  startLine: number,
  endLine: number
) => {
  for (let i = startLine; i < endLine; i += 1) {
    const line = lines[i];

    if (!line?.trim()) {
      continue;
    }

    if (quoted.test(line)) {
      return true;
    }

    const part = partAt(parts, offsets[i] ?? 0);

    if (part !== undefined && (part.type === "quote" || part.quoted?.length)) {
      return true;
    }
  }

  return false;
};

const exampleAbove = (previous: FooterToken | undefined) =>
  previous !== undefined &&
  (exampleWord.test(previous.text) || /[:：]\s*$/u.test(previous.text));

const footerStartBefore = (
  lines: readonly string[],
  endLine: number,
  options?: ParseOptions
) => {
  const floor = Math.max(0, endLine - 80);
  let start = endLine;
  const before = automatedFooter(lines, floor, endLine);

  if (before) {
    start = Math.min(start, before.start);
  }

  if (start === endLine) {
    const slice = lines.slice(floor, endLine);
    let last = slice.length - 1;

    while (last >= 0 && !slice[last].trim()) {
      last -= 1;
    }

    const marks =
      last < 0
        ? []
        : layoutSignatures({
            from: options?.from ?? options?.thread?.from,
            history: (i) => quoted.test(slice[i] ?? ""),
            lines: slice,
            open: () => true,
          });

    const mark = marks.find(
      (item) => item.end === last + 1 && item.signatureEvidence === "layout"
    );

    if (mark && floor + mark.start < start) {
      start = floor + mark.start;
    }
  }

  return start;
};

const noticeFooterStart = (
  lines: readonly string[],
  tokens: readonly FooterToken[],
  region: FooterRegion,
  options?: ParseOptions
) => {
  let start = footerStartBefore(lines, region.startLine, options);

  const including = automatedFooter(
    lines,
    Math.max(0, region.startLine - 80),
    region.endLine
  );

  if (including) {
    start = Math.min(start, including.start);
  }

  const previous = tokens[region.startToken - 1];

  if (previous?.kind === "signoff" && previous.startLine < start) {
    start = previous.startLine;
  }

  return start;
};

interface NoticePlan {
  hidden: (readonly [number, number])[];
  layout: (readonly [number, number])[];
  notice: (readonly [number, number])[];
}

const tokenSignature = (
  lines: readonly string[],
  parts: readonly MailSection[],
  offsets: readonly number[],
  token: FooterToken
) => {
  for (let i = token.startLine; i < token.endLine; i += 1) {
    if (!lines[i]?.trim()) {
      continue;
    }

    const part = partAt(parts, offsets[i] ?? 0);

    if (part?.type !== "signature" || part.quoted?.length) {
      return false;
    }
  }

  return true;
};

interface FooterScan {
  body: string;
  lines: readonly string[];
  offsets: readonly number[];
  options?: ParseOptions;
  owner: readonly (number | undefined)[];
  parts: MailSection[];
  regions: readonly FooterRegion[];
  tokens: readonly FooterToken[];
}

const scanOffset = (scan: FooterScan, line: number) =>
  scan.offsets[line] ?? scan.body.length;

const disclaimerClear = (scan: FooterScan, disclaimer: FooterRegion) =>
  !quotedRange(
    scan.lines,
    scan.parts,
    scan.offsets,
    disclaimer.startLine,
    disclaimer.endLine
  );

const tokenAllowedAfter = (
  scan: FooterScan,
  token: FooterToken,
  index: number
) => {
  const regionIndex = scan.owner[index];

  if (regionIndex !== undefined) {
    return disclaimerClear(scan, scan.regions[regionIndex]);
  }

  return tokenSignature(scan.lines, scan.parts, scan.offsets, token);
};

const noticeContext = (scan: FooterScan, region: FooterRegion) => {
  const previous = scan.tokens[region.startToken - 1];

  if (
    exampleAbove(previous) ||
    scan.body.slice(0, scanOffset(scan, region.startLine)).trim().length ===
      0 ||
    quotedRange(
      scan.lines,
      scan.parts,
      scan.offsets,
      region.startLine,
      region.endLine
    )
  ) {
    return false;
  }

  for (let at = region.endToken; at < scan.tokens.length; at += 1) {
    if (!tokenAllowedAfter(scan, scan.tokens[at], at)) {
      return false;
    }
  }

  const next = scan.tokens[region.endToken];

  const nextDisclaimer =
    next !== undefined && scan.owner[region.endToken] !== undefined;

  if (region.endToken >= scan.tokens.length || nextDisclaimer) {
    return true;
  }

  const previousIsFooter =
    previous !== undefined &&
    (previous.kind === "signoff" ||
      tokenSignature(scan.lines, scan.parts, scan.offsets, previous));

  return (
    previousIsFooter &&
    next !== undefined &&
    tokenSignature(scan.lines, scan.parts, scan.offsets, next)
  );
};

const noticePlan = (scan: FooterScan, region: FooterRegion) => {
  if (!noticeContext(scan, region)) {
    return;
  }

  let startLine = noticeFooterStart(
    scan.lines,
    scan.tokens,
    region,
    scan.options
  );

  const hiddenRegions: FooterRegion[] = [];
  const previousRegion = scan.owner[region.startToken - 1];
  const nextRegion = scan.owner[region.endToken];

  if (previousRegion !== undefined) {
    const disclaimer = scan.regions[previousRegion];

    hiddenRegions.push(disclaimer);
    startLine = Math.min(
      startLine,
      footerStartBefore(scan.lines, disclaimer.startLine, scan.options)
    );
  }

  if (nextRegion !== undefined) {
    hiddenRegions.push(scan.regions[nextRegion]);
  }

  const guardLine = Math.min(
    startLine,
    ...hiddenRegions.map((item) => item.startLine)
  );

  const following = scan.tokens[region.endToken];

  const noticeEnd = following
    ? scanOffset(scan, following.startLine)
    : scan.body.length;

  const guardOffset = scanOffset(scan, guardLine);

  if (
    !allowsFooter(scan.body, scan.parts, guardOffset, scan.options) ||
    quotedRange(
      scan.lines,
      scan.parts,
      scan.offsets,
      guardLine,
      region.endLine
    ) ||
    /(?:^|\n)[ \t]*(?:```|~~~)/u.test(scan.body.slice(guardOffset, noticeEnd))
  ) {
    return;
  }

  const layoutEnd = scanOffset(scan, region.startLine);

  return {
    hidden: hiddenRegions.map((item) => {
      const after = scan.tokens[item.endToken];

      return [
        scanOffset(scan, item.startLine),
        after ? scanOffset(scan, after.startLine) : scan.body.length,
      ] as const;
    }),
    layout:
      scanOffset(scan, startLine) < layoutEnd
        ? [[scanOffset(scan, startLine), layoutEnd] as const]
        : [],
    notice: [[layoutEnd, noticeEnd] as const],
  };
};

const splitSections = (
  body: string,
  entries: readonly MailSection[],
  cuts: readonly number[]
) => {
  const unique = [...new Set(cuts)]
    .filter((at) => at > 0 && at < body.length)
    .toSorted((a, b) => a - b);

  const result: MailSection[] = [];

  for (const entry of entries) {
    const inside = unique.filter((at) => at > entry.start && at < entry.end);

    if (!inside.length) {
      result.push(entry);
      continue;
    }

    if (entry.type === "quote" || entry.quoted?.length) {
      return;
    }

    let { start } = entry;

    for (const at of inside) {
      result.push({
        ...entry,
        end: at,
        start,
        value: body.slice(start, at),
      });
      start = at;
    }

    result.push({
      ...entry,
      end: entry.end,
      start,
      value: body.slice(start, entry.end),
    });
  }

  return result;
};

const within = (
  intervals: readonly (readonly [number, number])[],
  entry: MailSection
) => intervals.some(([from, to]) => entry.start >= from && entry.end <= to);

const applyPlans = (
  body: string,
  parts: MailSection[],
  plans: readonly NoticePlan[]
) => {
  const points = plans.flatMap((plan) => [
    ...plan.hidden.flat(),
    ...plan.layout.flat(),
    ...plan.notice.flat(),
  ]);

  const split = splitSections(body, parts, points);

  if (!split) {
    return;
  }

  for (const entry of split) {
    if (entry.type === "quote") {
      continue;
    }

    if (plans.some((plan) => within(plan.hidden, entry))) {
      entry.type = "signature";
      delete entry.signatureEvidence;
      continue;
    }

    if (plans.some((plan) => within(plan.notice, entry))) {
      entry.type = "signature";
      entry.signatureEvidence = "layout";
      continue;
    }

    if (
      entry.type === "message" &&
      plans.some((plan) => within(plan.layout, entry))
    ) {
      entry.type = "signature";
      entry.signatureEvidence = "layout";
    }
  }

  const merged: MailSection[] = [];

  for (const entry of split) {
    const previous = merged.at(-1);

    if (!entry.value.trim() && previous) {
      previous.end = entry.end;
      previous.value += entry.value;
    } else {
      merged.push(entry);
    }
  }

  parts.splice(0, parts.length, ...merged);
};

export const foldFooterNotices = (
  body: string,
  parts: MailSection[],
  options?: ParseOptions
) => {
  const tail = body
    .slice(Math.max(0, body.length - 12_000))
    .replaceAll(/\s+/gu, " ");

  if (
    !namesNotice.test(tail) &&
    !suppressReply.test(tail) &&
    !(automation.test(tail) && mailObject.test(tail))
  ) {
    return;
  }

  const { lines, offsets } = sourceLines(body);
  const floor = Math.max(0, lines.length - 160);
  const tokens = footerTokens(lines, floor);
  const { owner, regions } = disclaimerRegions(tokens);

  const scan: FooterScan = {
    body,
    lines,
    offsets,
    options,
    owner,
    parts,
    regions,
    tokens,
  };

  const plans = noticeRegions(tokens).flatMap((region) => {
    const plan = noticePlan(scan, region);

    return plan ? [plan] : [];
  });

  if (plans.length) {
    applyPlans(body, parts, plans);
  }
};

export const foldDisclaimer = (
  body: string,
  parts: MailSection[],
  options?: ParseOptions
) => {
  const last = parts.at(-1);

  if (!last || last.type === "quote" || last.quoted?.length) {
    return;
  }

  const found = disclaimerStart(body, parts.at(-2)?.type === "quote");

  if (found === undefined) {
    return;
  }

  const { marker } = found;

  const noticeStart =
    found.start < marker ? lineStartAt(body, found.start) : marker;

  const start =
    found.start < marker &&
    noticeStart >= last.start &&
    allowsFooter(body, parts, noticeStart, options)
      ? noticeStart
      : marker;

  if (
    start < last.start ||
    !allowsFooter(body, parts, start, options) ||
    !/\S/u.test(body.slice(0, start)) ||
    /(?:^|\n)(?:```|~~~)/u.test(last.value)
  ) {
    return;
  }

  if (start === last.start && start === marker) {
    last.type = "signature";
    delete last.signatureEvidence;

    return;
  }

  const { end } = last;

  if (start > last.start) {
    last.end = start;
    last.value = body.slice(last.start, start);
  } else {
    parts.pop();
  }

  if (start < marker) {
    parts.push(noticePart(start, marker, body.slice(start, marker)));
  }

  parts.push(disclaimerPart(marker, end, body.slice(marker, end)));
};
