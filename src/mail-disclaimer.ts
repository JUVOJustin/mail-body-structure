import { rowObjection } from "./signature-evidence.ts";

const confidentiality = /\b(?:confidential\w*|vertraulich\w*)\b/iu;

const recipient =
  /\b(?:intended|addressee|recipient|empfänger\w*|adressat\w*|nur für)\b/iu;

const misdelivery =
  /\b(?:error|mistake|irrtümlich|versehentlich|fälschlicherweise|unbeabsichtigt)\b/iu;

const automation =
  /\b(?:automat\w*|system[ -]generated|machine[ -]generated)\b/iu;

const suppressReply =
  /\b(?:do not|don['’]t|not to|nicht|keine)\s+(?:directly |direkt )?(?:reply|respond|antwort\w*)\b/iu;

const separator = /^-{3,}$/u;
const stars = /^(?:\\?\*){3,}(?:\s|$)/u;

const example =
  /(?:\b(?:example (?:text|footer|notice)|sample|template|vorlage|beispieltext|entwurf|mustertext)\b|:\s*$)/iu;

const objection =
  /(?:\?|^\s*(?:>|\u0060{3}|~{3}|P\.?S[.:])|\b(?:please (?:change|confirm|correct|reply)|bitte (?:ändern|bestätigen|korrigieren))\b)/imu;

const mailObject =
  /\b(?:e-?mail|message|nachricht|attachments|anhänge|sender|absender|copies|kopien)\b/iu;

const legalAction =
  /\b(?:delete|destroy|notify|disclos\w*|distribut\w*|views|opinions?|ansichten|meinung\w*|prohibited|privileged|löschen|vernichten|benachrichtigen|weitergabe|verbreitung|untersagt)\b/iu;

const legalSentence = (sentence: string) =>
  !/\p{L}/u.test(sentence) ||
  confidentiality.test(sentence) ||
  recipient.test(sentence) ||
  misdelivery.test(sentence) ||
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
  /\b(?:e-?mail|message|nachricht|attachments|anhänge)\b/iu.test(paragraph) &&
  !objection.test(paragraph) &&
  !paragraph.split("\n").some(authoredLine) &&
  paragraph.split(/(?<=[.!])\s+/u).every(legalSentence);

const legalTail = (tail: string) => {
  const block = tail.trim();
  const closing = stars.test(block) && /\s(?:\\?\*){3,}/u.exec(block);

  if (closing && closing.index + closing[0].length !== block.length) {
    return false;
  }

  const framed = closing
    ? block
        .slice(0, closing.index)
        .replace(/\s+(?:thank you|thanks|vielen dank|danke)[.!]?$/iu, "")
    : block;

  const content = framed.replace(/^(?:\\?\*){3,}\s+/u, "");
  const paragraphs = content.split(/\r?\n[ \t]*\r?\n/u);

  return misdelivery.test(tail) && paragraphs.every(legalParagraph);
};

const automatedNotice = (prefix: string) => {
  const blocks = prefix.trimEnd().split(/\r?\n[ \t]*\r?\n/u);
  const notice = blocks.at(-1) ?? "";

  return (
    automation.test(notice) &&
    suppressReply.test(notice) &&
    !example.test(notice) &&
    !example.test(blocks.at(-2) ?? "")
  );
};

const introducesExample = (prefix: string) => {
  const preceding = prefix.trimEnd().split("\n").at(-1)?.trimStart() ?? "";

  return !preceding.startsWith(">") && example.test(preceding);
};

export const disclaimerStart = (body: string, afterQuote: boolean) => {
  const floor = Math.max(0, body.length - 2500);
  const tail = body.slice(floor);

  if (!confidentiality.test(tail) || !misdelivery.test(tail)) {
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
    const prefix = body.slice(Math.max(0, start - 900), start);

    if (
      afterQuote &&
      separator.test(marker) &&
      !introducesExample(prefix) &&
      legalTail(tail.slice(match.index + match[0].length))
    ) {
      return start;
    }

    if (
      stars.test(match[0].trimStart()) &&
      automatedNotice(prefix) &&
      legalTail(tail.slice(match.index))
    ) {
      return start;
    }
  }
};
