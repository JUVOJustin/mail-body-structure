import { rowObjection } from "./signature-evidence.ts";
import {
  addresseeWord as recipient,
  automationWord as automation,
  changeRequest,
  confidentialityWord as confidentiality,
  disclaimerAction as legalAction,
  endsWithThanks,
  exampleWord,
  firstPerson,
  mailNoun as mailObject,
  noReplyRequest as suppressReply,
  opensNotice,
  postscript,
  tellsOfError,
} from "./signature-lexicon.ts";

const separator = /^-{3,}$/u;
const stars = /^(?:\\?\*){3,}(?:\s|$)/u;

const example = (text: string) => exampleWord.test(text) || /:\s*$/u.test(text);

const objection = (paragraph: string) =>
  /(?:\?|^\s*(?:>|\u0060{3}|~{3}|P\.?S[.:]))/mu.test(paragraph) ||
  changeRequest.test(paragraph);

const legalSentence = (sentence: string) =>
  !/\p{L}/u.test(sentence) ||
  confidentiality.test(sentence) ||
  recipient.test(sentence) ||
  tellsOfError(sentence) ||
  (legalAction.test(sentence) && mailObject.test(sentence));

const authoredLine = (line: string) => {
  const reason = rowObjection(line.trim());

  return (
    reason === "first-person" ||
    reason === "postscript" ||
    (reason === "request" && !legalSentence(line))
  );
};

const legalParagraph = (paragraph: string) =>
  confidentiality.test(paragraph) &&
  recipient.test(paragraph) &&
  mailObject.test(paragraph) &&
  !objection(paragraph) &&
  !paragraph.split("\n").some(authoredLine) &&
  paragraph.split(/(?<=[.!])\s+/u).every(legalSentence);

const legalTail = (tail: string) => {
  const block = tail.trim();
  const closing = stars.test(block) && /\s(?:\\?\*){3,}/u.exec(block);

  if (closing && closing.index + closing[0].length !== block.length) {
    return false;
  }

  const framed = closing
    ? block.slice(0, closing.index).replace(endsWithThanks, "")
    : block;

  const content = framed.replace(/^(?:\\?\*){3,}\s+/u, "");
  const paragraphs = content.split(/\r?\n[ \t]*\r?\n/u);

  return tellsOfError(tail) && paragraphs.every(legalParagraph);
};

const sentence = /(?<=[.!])\s+(?=\p{Lu})/u;

const noticePart = (part: string) =>
  opensNotice(part) ||
  suppressReply.test(part) ||
  (automation.test(part) && mailObject.test(part));

const automatedNotice = (prefix: string) => {
  const trimmed = prefix.trimEnd();
  const blocks = trimmed.split(/\r?\n[ \t]*\r?\n/u);
  const notice = blocks.at(-1) ?? "";

  const above = blocks
    .toReversed()
    .slice(1)
    .find((block) => block.trim());

  if (
    !automation.test(notice) ||
    !suppressReply.test(notice) ||
    example(notice) ||
    (above !== undefined && example(above)) ||
    /[?？]/u.test(notice) ||
    postscript.test(notice) ||
    firstPerson.test(notice) ||
    changeRequest.test(notice)
  ) {
    return;
  }

  const parts = notice
    .replaceAll(/\s+/gu, " ")
    .split(sentence)
    .map((part) => part.trim())
    .filter(Boolean);

  if (!parts.length || !parts.every(noticePart)) {
    return;
  }

  return trimmed.length - notice.length;
};

const introducesExample = (prefix: string) => {
  const preceding = prefix.trimEnd().split("\n").at(-1)?.trimStart() ?? "";

  return !preceding.startsWith(">") && example(preceding);
};

export interface DisclaimerFold {
  marker: number;
  start: number;
}

export const disclaimerStart = (body: string, afterQuote: boolean) => {
  const floor = Math.max(0, body.length - 2500);
  const tail = body.slice(floor);

  if (!confidentiality.test(tail) || !tellsOfError(tail)) {
    return;
  }

  for (const match of tail.matchAll(
    /^(?: {0,3})(?:-{3,}[ \t]*$|(?:\\?\*){3,}(?:[ \t]|$))/gmu
  )) {
    const start = floor + match.index;

    if (!start || body[start - 1] !== "\n") {
      continue;
    }

    const marker = match[0].trim();
    const prefixStart = Math.max(0, start - 900);
    const prefix = body.slice(prefixStart, start);

    if (
      afterQuote &&
      separator.test(marker) &&
      !introducesExample(prefix) &&
      legalTail(tail.slice(match.index + match[0].length))
    ) {
      return { marker: start, start } satisfies DisclaimerFold;
    }

    const noticeOffset = stars.test(match[0].trimStart())
      ? automatedNotice(prefix)
      : undefined;

    if (noticeOffset !== undefined && legalTail(tail.slice(match.index))) {
      return {
        marker: start,
        start: prefixStart + noticeOffset,
      } satisfies DisclaimerFold;
    }
  }
};
