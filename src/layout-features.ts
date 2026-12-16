import { profileHost } from "./mail-domain.ts";
import { rowCache, maxCachedRows } from "./row-cache.ts";
import { isDialWord, isLogoText, isRuleRow } from "./signature-lexicon.ts";

export interface LineFeatures {
  /** Source line index. */
  index: number;
  raw: string;
  /** No text, image or link once markup is removed. */
  blank: boolean;
  /** Text without quote markers, Markdown syntax and link targets. */
  text: string;
  /** Blank lines directly above. */
  gap: number;
  chars: number;
  words: number;
  /** Words starting with a lowercase letter. */
  lower: number;
  /** Lowercase words of at most three letters, a proxy for function words. */
  shortLower: number;
  /**
   * Words starting with an uppercase letter, and the second half of a compound after a
   * suspension hyphen, as "-trainerin" in "Beraterin und -trainerin" is.
   */
  capital: number;
  /** Words written entirely in uppercase. */
  upper: number;
  /** Words in scripts without case. */
  caseless: number;
  digits: number;
  mailboxes: string[];
  hosts: string[];
  phones: number;
  /** Words left once contact targets and separators are removed. */
  residueWords: number;
  postal: boolean;
  street: boolean;
  /** `Label: value` with a label of at most three words. */
  label?: string;
  endsSentence: boolean;
  endsColon: boolean;
  endsComma: boolean;
  question: boolean;
  exclamation: boolean;
  commas: number;
  cells: number;
  image: boolean;
  /**
   * An image without a declared size or larger than a logo, such as a pasted screenshot. A
   * size comes from a Markdown title `"size=WxH"` or a `#size=WxH` fragment of its target.
   */
  largeImage: boolean;
  linkOnly: boolean;
  rule: boolean;
  /** The whole line is wrapped in emphasis markers. */
  emphasized: boolean;
  /** Only contact targets with short labels. */
  contactOnly: boolean;
  nameLike: boolean;
  titleLike: boolean;
  /** Short, without digits, targets or a sentence end: the form of a sign-off. */
  closingForm: boolean;
  /** 0 for a label or card row, 1 for a full sentence. */
  prose: number;
}

const maxLine = 2048;

const target = "";
const stamp = "";
const placeholders = /[]/gu;

const quotePrefix = /^ {0,3}(?:> ?)+/u;
const image = /!\[(?<alt>[^\][\n]*)\]\((?<inner>[^()\n]*)\)/gu;

const imageSize =
  /(?:^|[\s"#])size=(?<width>\d{1,5})x(?<height>\d{1,5})(?=["\s]|$)/u;

const logoWidth = 600;
const logoHeight = 300;
const logoArea = 120_000;

const isLargeImage = (alt: string, inner: string) => {
  const size = imageSize.exec(inner)?.groups;

  if (!size) {
    return !isLogoText(alt);
  }

  const width = Number(size.width);
  const height = Number(size.height);

  return width > logoWidth || height > logoHeight || width * height > logoArea;
};

const link =
  /\[(?<label>[^\][\n]*)\]\(<?(?<href>[^()<>\s]*)>?(?: "[^"\n]*")?\)/gu;

const autolink = /<(?<href>(?:https?:\/\/|mailto:|tel:)[^<>\s]+)>/giu;
const entity = /&(?:amp|lt|gt|quot|nbsp|#39);/gu;

const entities = new Map([
  ["&#39;", "'"],
  ["&amp;", "&"],
  ["&gt;", ">"],
  ["&lt;", "<"],
  ["&nbsp;", " "],
  ["&quot;", '"'],
]);

const mailbox =
  /(?<![\p{L}\p{N}._%+'-])[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;

const url = /(?:https?:\/\/|www\.)[^\s<>()[\]]+/giu;

const bareHost =
  /(?<![\p{L}\p{N}@.-])(?:[\p{L}\p{N}][\p{L}\p{N}-]+\.)+[a-z]{2,10}(?:\/[^\s<>()[\]]*)?(?![\p{L}\p{N}@])/gu;

const date =
  /(?<!\d)(?:\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})|\d{4}-\d{2}-\d{2})(?!\d)/gu;

const time = /(?<!\d)\d{1,2}:\d{2}(?::\d{2})?(?!\d)/gu;
const phone = /(?<![#\p{L}\p{N}])(?:\+|00|\(0)?\d[\d\s()./–-]{5,22}\d/gu;
const word = /(?:(?<=\s)-(?=\p{Ll}))?[\p{L}\p{M}][\p{L}\p{M}\p{N}'’-]*/gu;
const cellSeparator = /\s+(?:[│|｜·•‣▪●]|\/\/|[–—-])\s+|\s{3,}|\t/u;

const postal =
  /^(?:\p{Lu}{1,2}[- ])?\d{4,5}(?: ?\p{Lu}{2})?\s+\p{Lu}[\p{L}\p{M}.'’]*(?:-[\p{L}\p{M}.'’]+)*(?:(?:\s*\/\s*|\s+-\s*|\s+)\(?[\p{L}\p{M}.'’]+(?:-[\p{L}\p{M}.'’]+)*\)?){0,4}$/u;

const cjkPostal = /^〒\s*\d{3}-?\d{4}(?:\s+\S.*)?$/u;

const postalLength = 80;

const postalWords = 10;

const isPostal = (cell: string) =>
  cell.length <= postalLength && (postal.test(cell) || cjkPostal.test(cell));

const street =
  /^(?:(?:\p{L}[\p{L}\p{M}.'’-]*\s+){0,4}\p{L}[\p{L}\p{M}.'’-]*\.?\s+\d{1,4}(?:\s?[a-zA-Z])?(?:\s?[-/]\s?\d{1,4})?|\d{1,4}(?:bis|ter)?,?\s+(?:\p{L}[\p{L}\p{M}.'’-]*\s+){1,4}\p{L}[\p{L}\p{M}.'’-]*)$/u;

const particles =
  /^(?:von|van|de|der|den|del|della|di|da|dos|du|la|le|ten|ter|zu|zur|af|av|y|e|und|and|et|&)$/iu;

const titleToken =
  /^(?:\p{Lu}\p{L}{0,5}\.(?:-?\p{Lu}\p{L}{0,5}\.)*(?:-?\p{Lu}\p{L}{0,5})?|\p{Lu}\.)$/u;

const labelled =
  /^(?<name>\p{L}[\p{L}\p{M}.\-/ ]{0,24}?)\s?[:：]\s+(?<value>\S.*)$/u;

interface Stripped {
  emphasized: boolean;
  hrefs: string[];
  images: number;
  largeImages: number;
  text: string;
}

const strip = (raw: string) => {
  const hrefs: string[] = [];
  let images = 0;
  let largeImages = 0;

  if (!/[>#<\\&[*`_\u00AD\u200B-\u200F\u2060\uFEFF]/u.test(raw)) {
    return {
      emphasized: false,
      hrefs,
      images,
      largeImages,
      text: raw.replaceAll(/\s+/gu, " ").trim(),
    } satisfies Stripped;
  }

  let text = raw.replace(quotePrefix, "");

  if (text.includes("](")) {
    text = text
      .replaceAll(image, (_: string, alt: string, inner: string) => {
        images += 1;
        largeImages += isLargeImage(alt, inner) ? 1 : 0;

        return " ";
      })
      .replaceAll(link, (...match: string[]) => {
        hrefs.push(match[2]);

        return ` ${match[1]} `;
      });
  }

  if (text.includes("<")) {
    text = text.replaceAll(autolink, (...match: string[]) => {
      hrefs.push(match[1]);

      return ` ${match[1].replace(/^(?:mailto|tel):/iu, "")} `;
    });
  }

  if (text.includes("&")) {
    text = text.replaceAll(entity, (match) => entities.get(match) ?? match);
  }

  if (text.includes("\\")) {
    text = text.replaceAll(/\\(?<char>[^\p{L}\p{N}\s])/gu, "$<char>");
  }

  text = text.replace(/^\s*#{1,6}\s+/u, "");

  const bare = text.trim();

  const emphasized = /^(?:\*{1,3}|_{1,3})[^*_].*(?:\*{1,3}|_{1,3})$/u.test(
    bare
  );

  text = text
    .replaceAll(/[*`]+|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, "")
    .replaceAll(/[­​-‏⁠﻿]/gu, "")
    .replaceAll(/\s+/gu, " ")
    .trim();

  return { emphasized, hrefs, images, largeImages, text } satisfies Stripped;
};

const digitCount = (value: string) =>
  /\p{Nd}/u.test(value) ? value.replaceAll(/\P{Nd}/gu, "").length : 0;

const hostOf = (value: string) =>
  value
    .replace(/^https?:\/\//iu, "")
    .replace(/^www\./iu, "")
    .split(/[/?#:]/u, 1)[0]
    .toLowerCase();

const profileIcons = (images: number, hrefs: readonly string[]) =>
  hrefs.length >= images &&
  hrefs.every((href) => profileHost.test(hostOf(href)));

const emptyFeatures: (index: number, raw: string) => LineFeatures = (
  index,
  raw
) => ({
  blank: true,
  capital: 0,
  caseless: 0,
  cells: 0,
  chars: 0,
  closingForm: false,
  commas: 0,
  contactOnly: false,
  digits: 0,
  emphasized: false,
  endsColon: false,
  endsComma: false,
  endsSentence: false,
  exclamation: false,
  gap: 0,
  hosts: [],
  image: false,
  index,
  largeImage: false,
  linkOnly: false,
  lower: 0,
  mailboxes: [],
  nameLike: false,
  phones: 0,
  postal: false,
  prose: 0,
  question: false,
  raw,
  residueWords: 0,
  rule: false,
  shortLower: 0,
  street: false,
  text: "",
  titleLike: false,
  upper: 0,
  words: 0,
});

const lowerShare = (f: LineFeatures) => {
  const share = f.lower / f.words;

  return (share >= 0.3 ? 0.15 : 0) + (share >= 0.5 ? 0.1 : 0);
};

const casedProse = (f: LineFeatures) => {
  if (f.words < 3) {
    return f.endsSentence && f.lower ? 0.3 : 0.05;
  }

  let score =
    (f.words >= 5 ? 0.25 : 0) + (f.words >= 9 ? 0.15 : 0) + lowerShare(f);

  score += (f.shortLower >= 1 ? 0.1 : 0) + (f.shortLower >= 3 ? 0.1 : 0);
  score += (f.endsSentence ? 0.2 : 0) + (f.commas ? 0.05 : 0);

  if (f.label && f.words <= 8) {
    score -= 0.15;
  }

  return Math.max(0, Math.min(1, score));
};

const caselessLetters = 16;

const caselessProse = (f: LineFeatures) => {
  const letters = (f.text.match(/\p{L}/gu) ?? []).length;

  const score =
    (letters >= caselessLetters ? 0.5 : 0.1) + (f.endsSentence ? 0.4 : 0);

  return Math.min(1, score);
};

const proseScore = (f: LineFeatures) => {
  if (f.question) {
    return f.words >= 3 ? 1 : 0.7;
  }

  if (!(f.lower + f.capital + f.upper) && f.caseless) {
    return caselessProse(f);
  }

  return casedProse(f);
};

interface Targets {
  mailboxes: Set<string>;
  hosts: Set<string>;
  phones: number;
}

const hrefTargets = (hrefs: readonly string[], found: Targets) => {
  for (const href of hrefs) {
    if (/^mailto:/iu.test(href)) {
      found.mailboxes.add(href.slice(7).split(/[?#]/u, 1)[0].toLowerCase());
    } else if (/^tel:/iu.test(href)) {
      found.phones += 1;
    } else if (/^https?:\/\//iu.test(href)) {
      found.hosts.add(hostOf(href));
    }
  }
};

const fieldStart = /[,;:：|│｜·•\t]|\s[–—-]\s/u;
const leadWord = /\p{L}[\p{L}\p{M}.'’-]*/u;

const dialled = (match: string, before: string) => {
  if (/^[+(]/u.test(match)) {
    return true;
  }

  const field = before.split(fieldStart).at(-1) ?? "";
  const label = leadWord.exec(field)?.[0];

  return label === undefined || isDialWord(label);
};

const extractTargets = (f: LineFeatures, hrefs: readonly string[]) => {
  let phones = 0;
  let rest = f.text;

  if (!hrefs.length && !/[@.\d]/u.test(rest)) {
    return { phones, rest };
  }

  const found: Targets = { hosts: new Set(), mailboxes: new Set(), phones: 0 };

  hrefTargets(hrefs, found);

  if (rest.includes("@")) {
    rest = rest.replaceAll(mailbox, (match) => {
      found.mailboxes.add(match.toLowerCase());

      return ` ${target} `;
    });
  }

  if (rest.includes(".")) {
    rest = rest
      .replaceAll(url, (match) => {
        found.hosts.add(hostOf(match));

        return ` ${target} `;
      })
      .replaceAll(bareHost, (match) => {
        found.hosts.add(hostOf(match));

        return ` ${target} `;
      });
  }

  if (/\d/u.test(rest)) {
    rest = rest
      .replaceAll(date, () => ` ${stamp} `)
      .replaceAll(time, () => ` ${stamp} `)
      .replaceAll(phone, (match: string, offset: number, whole: string) => {
        const count = digitCount(match);

        if (
          count < 7 ||
          count > 15 ||
          !dialled(match, whole.slice(0, offset))
        ) {
          return match;
        }

        phones += 1;

        return ` ${target} `;
      });
  }

  f.phones = Math.max(found.phones, phones);
  f.mailboxes = [...found.mailboxes];
  f.hosts = [...found.hosts];

  return { phones, rest };
};

const dottedLegalForms = new Set([
  "s.à.r.l.",
  "s.c.a.r.l.",
  "s.a.r.l.",
  "s.a.s.",
  "s.r.l.",
  "s.p.a.",
  "s.n.c.",
  "s.l.u.",
  "s.l.l.",
  "s.k.a.",
  "s.a.",
  "s.l.",
  "b.v.",
  "n.v.",
  "v.o.f.",
  "s.r.o.",
  "a.s.",
  "v.o.s.",
  "d.o.o.",
  "o.o.o.",
  "g.m.b.h.",
  "e.v.",
  "e.k.",
  "k.k.",
  "l.l.c.",
  "l.l.p.",
  "p.l.c.",
]);

const multiWordLegalForm =
  /(?:^|[\s(])(?:sp\.\s*z\s*o\.o\.|sp\.\s*[kjp]\.|s\.à\s*r\.l\.|pvt\.\s*ltd\.|pty\.\s*ltd\.)(?=$|[\s),;|│·•])/giu;

const maxLegalRowLength = 160;

const collapseLegalForms = (text: string) => {
  if (text.length > maxLegalRowLength || !text.includes(".")) {
    return text;
  }

  const normalized = text.includes(" ")
    ? text.replaceAll(multiWordLegalForm, " ABBR ")
    : text;

  const parts = normalized.split(/\s+/u);
  let changed = normalized !== text;

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];

    if (!part.includes(".")) {
      continue;
    }

    const core = part
      .replaceAll(/^[([{"'«]+|[)\]},"';»]+$/gu, "")
      .toLowerCase();

    if (dottedLegalForms.has(core)) {
      parts[i] = "ABBR";
      changed = true;
    }
  }

  return changed ? parts.join(" ") : text;
};

const countCase = (f: LineFeatures, tokens: readonly string[]) => {
  for (const token of tokens) {
    const [first] = token;

    if (first === "-") {
      f.capital += 1;
    } else if (/\p{Ll}/u.test(first)) {
      f.lower += 1;
      f.shortLower += token.length <= 3 ? 1 : 0;
    } else if (/\p{Lu}/u.test(first)) {
      if (token.length >= 2 && !/\p{Ll}/u.test(token)) {
        f.upper += 1;
      } else {
        f.capital += 1;
      }
    } else {
      f.caseless += 1;
    }
  }
};

const punctuation = (f: LineFeatures, rest: string) => {
  const ending = f.text.replace(/(?<!["”»“’')\]])["”»“’')\]]+$/u, "");

  f.question = /[?？؟]/u.test(rest);
  f.exclamation = /[!！]/u.test(rest);

  f.endsSentence =
    /[.!?…。！？؟]$/u.test(ending) &&
    !/\b\p{Lu}\p{L}{0,3}\.$/u.test(ending) &&
    !/(?:^|[\s(])(?:\p{L}{1,4}\.){2,}$/u.test(ending);

  f.endsColon = /[:：]$/u.test(ending);
  f.endsComma = /[,،，]$/u.test(ending);
  f.commas = (ending.slice(0, -1).match(/[,;]/gu) ?? []).length;

  const field = labelled.exec(f.text)?.groups;

  if (field && field.name.split(/\s+/u).length <= 3) {
    f.label = field.name;
  }

  return ending;
};

const letterSeparator = /\sl\s/gu;

const cellsOf = (rest: string) => {
  const row =
    (rest.match(letterSeparator) ?? []).length >= 2
      ? rest.replaceAll(letterSeparator, " | ")
      : rest;

  return row.split(cellSeparator).filter((cell) => cell.trim());
};

const residue = (f: LineFeatures, rest: string, phones: number) => {
  const cells = cellsOf(rest);
  let contactCells = 0;
  let wordyCell = false;

  f.cells = cells.length;

  for (const cell of cells) {
    const count = (cell.replaceAll(placeholders, " ").match(word) ?? []).length;

    f.residueWords += count;

    if (cell.includes(target)) {
      contactCells += 1;
      wordyCell ||= count > 2;
    } else {
      wordyCell ||= count > 4;
    }
  }

  const targets = f.mailboxes.length + f.hosts.length + f.phones;

  f.contactOnly =
    targets > 0 &&
    contactCells > 0 &&
    !wordyCell &&
    !f.question &&
    !(f.endsSentence && f.residueWords > 2);

  return { cells, linked: f.residueWords === 0 && !phones };
};

const commaParts = (plain: string) => {
  const parts = plain.split(/,\s+/u);

  return parts.length === 2 ? parts : [];
};

const placeRow = (f: LineFeatures, cells: readonly string[]) => {
  const plain = f.text.replace(/[,;]$/u, "");
  const [place, locality] = commaParts(plain);
  const commaPostal = locality !== undefined && isPostal(locality);

  f.postal =
    cells.some((cell) => isPostal(cell.trim())) ||
    isPostal(plain) ||
    commaPostal ||
    (!f.endsSentence &&
      f.words <= postalWords &&
      plain.split(/,\s+/u).some((part) => isPostal(part)));

  f.street =
    !f.endsSentence &&
    f.words <= 6 &&
    f.lower <= 1 &&
    (cells.some((cell) => street.test(cell.trim())) ||
      street.test(plain) ||
      (commaPostal && street.test(place)));
};

const caselessName = 6;

const nameRow = (f: LineFeatures, tokens: readonly string[], end: string) => {
  const names = tokens.filter((token) => !particles.test(token));

  const plainEnd = !/[.!?…。！？]$/u.test(
    end.replace(/\b\p{Lu}\p{L}{0,5}\.$/u, "")
  );

  const named =
    !f.digits &&
    f.chars <= 48 &&
    tokens.length >= 1 &&
    tokens.length <= 5 &&
    names.length >= 1 &&
    names.length <= 4 &&
    !f.question &&
    !f.exclamation &&
    !f.endsColon &&
    plainEnd &&
    names.every(
      (token) =>
        /^\p{Lu}/u.test(token) ||
        (/^\p{Lo}/u.test(token) && token.length <= caselessName) ||
        titleToken.test(`${token}.`)
    );

  return named && !/[|/]/u.test(f.text.replace(cellSeparator, ""));
};

const titleRow = (f: LineFeatures) =>
  !f.question &&
  !f.exclamation &&
  !f.endsColon &&
  !f.endsSentence &&
  f.words >= 1 &&
  f.words <= 9 &&
  f.chars <= 90 &&
  f.shortLower <= 2 &&
  (f.lower <= f.words / 2 || f.emphasized || f.cells > 1);

const closingRow = (f: LineFeatures, end: string) =>
  !f.digits &&
  !f.label &&
  f.words >= 1 &&
  f.words <= 6 &&
  f.chars <= 48 &&
  !f.question &&
  !f.endsColon &&
  f.cells <= 1 &&
  !/[.…]$/u.test(end);

const describeLine = (source: string, index: number, gap = 0) => {
  const raw = source.length > maxLine ? source.slice(0, maxLine) : source;
  const { emphasized, hrefs, images, largeImages, text } = strip(raw);
  const f = emptyFeatures(index, source);

  if (!text && !images && !hrefs.length) {
    return f;
  }

  f.blank = false;
  f.gap = gap;
  f.text = text;
  f.chars = text.length;
  f.emphasized = emphasized;
  f.rule = isRuleRow(text) && !/[\p{L}\p{N}]/u.test(text);

  const { phones, rest } = extractTargets(f, hrefs);
  const tokens = collapseLegalForms(text).match(word) ?? [];

  f.digits = digitCount(text);
  f.words = tokens.length;
  countCase(f, tokens);

  const end = punctuation(f, rest);

  f.image = images > 0 && !/[\p{L}\p{N}]/u.test(text);
  f.largeImage = largeImages > 0 && !profileIcons(images, hrefs);

  const { cells, linked } = residue(f, rest, phones);
  const targets = f.mailboxes.length + f.hosts.length + f.phones;

  f.linkOnly = (hrefs.length > 0 || images > 0) && linked;

  if (f.digits) {
    placeRow(f, cells);
  }

  f.nameLike = !targets && nameRow(f, tokens, end);
  f.titleLike = !targets && titleRow(f);
  f.closingForm = !targets && closingRow(f, end);
  f.prose = proseScore(f);

  return f;
};

/** Describe one nonblank source line. `gap` counts the blank lines directly above it. */
export const lineFeatures = (source: string, index: number, gap = 0) => {
  const cache = rowCache()?.features;
  const cached = cache?.get(source);

  if (cached) {
    return { ...cached, gap: cached.blank ? 0 : gap, index };
  }

  const result = describeLine(source, index, gap);

  if (cache && cache.size < maxCachedRows && source.length <= maxLine) {
    cache.set(source, result);
  }

  return result;
};
