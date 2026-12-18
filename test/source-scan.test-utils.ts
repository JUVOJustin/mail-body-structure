const regexContext = new Set([
  "",
  "!",
  "%",
  "&",
  "(",
  "*",
  "+",
  ",",
  "-",
  ":",
  ";",
  "<",
  "=",
  ">",
  "?",
  "[",
  "^",
  "{",
  "|",
  "}",
  "~",
]);

const keywords = new Set([
  "await",
  "case",
  "delete",
  "do",
  "else",
  "in",
  "of",
  "return",
  "throw",
  "typeof",
  "void",
  "yield",
]);

/** A regular expression or string literal of a source file, with the line it starts on. */
export interface Literal {
  kind: "regex" | "string";
  text: string;
  line: number;
}

interface Scan {
  at: number;
  previous: string;
  found: Literal[];
}

const lineAt = (source: string, at: number) =>
  source.slice(0, at).split("\n").length;

const skipComment = (source: string, at: number) => {
  if (source[at + 1] === "/") {
    const end = source.indexOf("\n", at);

    return end === -1 ? source.length : end;
  }

  return source.indexOf("*/", at + 2) + 2;
};

const readQuoted = (source: string, scan: Scan) => {
  const quote = source[scan.at];
  let end = scan.at + 1;
  let text = "";

  while (end < source.length && source[end] !== quote) {
    const step = source[end] === "\\" ? 2 : 1;
    text += source.slice(end, end + step);
    end += step;
  }

  scan.found.push({ kind: "string", line: lineAt(source, scan.at), text });
  scan.at = end + 1;
  scan.previous = "value";
};

const readRegex = (source: string, scan: Scan) => {
  let end = scan.at + 1;
  let inClass = false;
  let text = "";

  while (end < source.length && (inClass || source[end] !== "/")) {
    const step = source[end] === "\\" ? 2 : 1;

    if (step === 1 && source[end] === "[") {
      inClass = true;
    } else if (step === 1 && source[end] === "]") {
      inClass = false;
    }

    text += source.slice(end, end + step);
    end += step;
  }

  end += 1;

  while (/[a-z]/u.test(source[end] ?? "")) {
    end += 1;
  }

  scan.found.push({ kind: "regex", line: lineAt(source, scan.at), text });
  scan.at = end;
  scan.previous = "value";
};

const readWord = (source: string, scan: Scan) => {
  let end = scan.at;

  while (/[\p{L}\p{N}_$]/u.test(source[end] ?? "")) {
    end += 1;
  }

  const word = source.slice(scan.at, end);
  scan.previous = keywords.has(word) ? word : "value";
  scan.at = end;
};

const startsComment = (source: string, at: number) =>
  source[at] === "/" && (source[at + 1] === "/" || source[at + 1] === "*");

const startsRegex = (scan: Scan) =>
  regexContext.has(scan.previous) || keywords.has(scan.previous);

const step = (source: string, scan: Scan) => {
  const char = source[scan.at];

  if (startsComment(source, scan.at)) {
    scan.at = skipComment(source, scan.at);
  } else if (char === '"' || char === "'" || char === "`") {
    readQuoted(source, scan);
  } else if (char === "/" && startsRegex(scan)) {
    readRegex(source, scan);
  } else if (/[\p{L}\p{N}_$]/u.test(char)) {
    readWord(source, scan);
  } else {
    scan.previous = /\s/u.test(char) ? scan.previous : char;
    scan.previous = char === ")" || char === "]" ? "value" : scan.previous;
    scan.at += 1;
  }
};

/** Every regular expression and string literal of a TypeScript source, comments skipped. */
export const literalsOf = (source: string) => {
  const scan: Scan = { at: 0, found: [], previous: "" };

  while (scan.at < source.length) {
    step(source, scan);
  }

  return scan.found;
};

const escapes = /\\\\?[pPu]\{[^}]*\}|\\\\?./gu;
const classes = /\[(?:[^\]\\]|\\.)*\]/gu;
const groupOpeners = /\(\?(?:<?[=!:]|<[\p{L}\p{N}_]+>)/gu;
const naturalWord = /\p{L}{4,}/u;

/**
 * The alternatives of a pattern that hold a word of four letters or more, after escapes,
 * character classes and group openers are removed. Two or more such alternatives make a list
 * of words, which natural-language vocabulary is.
 */
export const wordAlternatives = (pattern: string) =>
  pattern
    .replaceAll(escapes, " ")
    .replaceAll(classes, " ")
    .replaceAll(groupOpeners, " ")
    .split("|")
    .filter((alternative) => naturalWord.test(alternative));

/** The literals of a source that list words in an alternation. */
export const keywordAlternations = (source: string) =>
  literalsOf(source).filter(
    ({ kind, text }) =>
      (kind === "regex" || text.includes("|")) &&
      wordAlternatives(text).length >= 2
  );
