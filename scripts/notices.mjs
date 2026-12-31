import { Buffer } from "node:buffer";

import { anyOf, loadLexicon } from "./lexicon.mjs";

const { messageReferenceLabel, postBox } = loadLexicon("company");
const { academicTitle } = loadLexicon("contact");
const legal = loadLexicon("legal");
const notices = loadLexicon("notices");
const { firstPerson } = loadLexicon("speech");

const branch = (op, size) => {
  if (size >= 95 ** 2) {
    throw new Error("Notice branch too large");
  }

  return (
    op + String.fromCodePoint(32 + Math.floor(size / 95), 32 + (size % 95))
  );
};

const alternatives = (parts) =>
  parts.reduceRight(
    (rest, first) =>
      branch("?", Buffer.byteLength(first) + 3) +
      first +
      branch(">", Buffer.byteLength(rest)) +
      rest
  );

const printedMail = `(?:${anyOf(legal.thisMessage)}|${anyOf(legal.mailNoun)})`;

const compile = (pattern) => {
  const source = pattern
    .replaceAll(printedMail, "%")
    .replaceAll("(?!\\p{L})", "")
    .replaceAll("\\p{L}*", "*")
    .replaceAll("\\p{L}+", "+")
    .replaceAll("\\s+", " ")
    .replaceAll("\\d", "#")
    .replaceAll("\\.", ".")
    .toLowerCase();

  let at = 0;

  const take = (prefix) => {
    if (!source.startsWith(prefix, at)) {
      return false;
    }

    at += prefix.length;

    return true;
  };

  const group = () => {
    const choices = [];
    let part = "";

    while (at < source.length && source[at] !== ")") {
      if (take("|")) {
        choices.push(part);
        part = "";
        continue;
      }

      let atom;

      if (take("(?:")) {
        atom = group();

        if (!take(")")) {
          throw new Error(pattern);
        }
      } else if (take("[")) {
        const end = source.indexOf("]", at);

        if (end === -1) {
          throw new Error(pattern);
        }

        const letters = source.slice(at, end).match(/./gu);
        atom = alternatives(letters);
        at = end + 1;
      } else {
        atom = source[at];
        at += 1;

        if ("\\(){}?>^$".includes(atom)) {
          throw new Error(`Unsupported notice pattern: ${pattern}`);
        }
      }

      const repeat = /^\{(?<minimum>\d+)(?:,(?<maximum>\d+))?\}/u.exec(
        source.slice(at)
      );

      if (repeat) {
        at += repeat[0].length;
        const minimum = Number(repeat.groups.minimum);
        const maximum = Number(repeat.groups.maximum ?? repeat.groups.minimum);
        part +=
          atom.repeat(minimum) +
          alternatives([atom, ""]).repeat(maximum - minimum);
      } else {
        part += take("?") ? alternatives([atom, ""]) : atom;
      }
    }

    return alternatives([...choices, part]);
  };

  const result = group();

  if (!result || at !== source.length) {
    throw new Error(pattern);
  }

  return result;
};

const leadByte = (program) =>
  program.startsWith("?") || program.startsWith("*")
    ? 0
    : Buffer.from(program)[0];

export const programs = (name, patterns) => ({
  codes: [...new Set(patterns.map(compile))].toSorted(
    (a, b) => leadByte(a) - leadByte(b)
  ),
  name: name.toUpperCase(),
});

const bloodStr = (text) =>
  `"${[...text]
    .map((ch) => {
      const code = ch.codePointAt(0);

      if (ch === "\\") {
        return "\\\\";
      }

      if (ch === '"') {
        return '\\"';
      }

      if (ch === "$") {
        return "$$";
      }

      if (code < 32 || code === 127) {
        return `\\x${code.toString(16).padStart(2, "0")}`;
      }

      return ch;
    })
    .join("")}"`;

const letterBytes = Array.from({ length: 256 }, (_, byte) => byte).filter(
  (byte) => byte >= 128 || /[A-Za-z]/u.test(String.fromCodePoint(byte))
);

const everyByte = Array.from({ length: 256 }, (_, byte) => byte);

const firstBytes = (program, at, printed) => {
  if (at >= program.length) {
    return everyByte;
  }

  const op = String.fromCodePoint(program[at]);
  const skip = (program[at + 1] - 32) * 95 + program[at + 2] - 32;

  if (op === "?") {
    return [
      ...firstBytes(program, at + 3, printed),
      ...firstBytes(program, at + 3 + skip, printed),
    ];
  }

  if (op === ">") {
    return firstBytes(program, at + 3 + skip, printed);
  }

  if (op === "*") {
    return [...letterBytes, ...firstBytes(program, at + 1, printed)];
  }

  if (op === "+") {
    return letterBytes;
  }

  if (op === "%") {
    return printed;
  }

  return op === "#" ? [...Buffer.from("0123456789")] : [program[at]];
};

const startBytes = (codes, printed) =>
  codes.flatMap((code) => firstBytes(Buffer.from(code), 0, printed));

export const bitMask = (bits, words) =>
  Array.from({ length: words }, (_, word) =>
    [...new Set(bits)]
      .filter((bit) => Math.floor(bit / 64) === word)
      .reduce((sum, bit) => sum + 2n ** BigInt(bit % 64), 0n)
  );

const firstMasks = (tables) => {
  const mail = tables.find(({ name }) => name === "PRINTEDMAIL");
  const printed = startBytes(mail.codes, []);

  return tables.flatMap(({ codes }) => bitMask(startBytes(codes, printed), 4));
};

export const emitProgramTables = (tables) => {
  let data = "";
  let offsets = "";
  const bases = [];
  const tabs = [0];
  const ids = [];
  let entryCount = 0;

  const pushOff = (value) => {
    if (value > 16_383) {
      throw new Error(`Packed notice table local offset overflow: ${value}`);
    }

    offsets += String.fromCodePoint(value % 128, Math.floor(value / 128));
  };

  for (const [index, { name, codes }] of tables.entries()) {
    ids.push(`priv const ${name}: u64 = ${index}`);
    const base = Buffer.byteLength(data);

    if (base > 65_535) {
      throw new Error(`Packed notice table base overflow: ${base}`);
    }

    bases.push(base);
    pushOff(0);

    for (const code of codes) {
      data += code;
      const rel = Buffer.byteLength(data) - base;
      pushOff(rel);
      entryCount += 1;
    }

    entryCount += 1;
    tabs.push(entryCount);
  }

  const total = Buffer.byteLength(data);

  if (total > 65_535) {
    throw new Error(`Packed notice table overflow: ${total}`);
  }

  bases.push(total);

  const first = firstMasks(tables);

  return [
    `priv const NOTICE_FIRST: [u64; ${first.length}] = [${first.join(", ")}]`,
    `priv const NOTICE_DATA: str = ${bloodStr(data)}`,
    `priv const NOTICE_OFF: str = ${bloodStr(offsets)}`,
    `priv const NOTICE_BASE: [u16; ${bases.length}] = [${bases.join(", ")}]`,
    `priv const NOTICE_TAB: [u16; ${tabs.length}] = [${tabs.join(", ")}]`,
    ...ids,
  ];
};

const terms = (item) => Object.values(item.terms).filter(Array.isArray).flat();

const concepts = [
  postBox,
  academicTitle,
  legal.thisMessage,
  legal.personalOpinion,
  legal.misdeliveryRemedy,
  legal.meantFor,
  legal.mistake,
  legal.misdeliveryAction,
  legal.privacyHeading,
  legal.footerPageLabel,
  firstPerson,
  legal.noticeFraming,
  legal.reviewRequest,
  legal.changeRequest,
  legal.exampleFraming,
  legal.privacyNotice,
  legal.dataProtectionLaw,
  legal.statuteArticle,
  legal.policyPage,
  legal.policyLinkLead,
  legal.companyPossessive,
  legal.companyVoice,
  legal.printNotice,
  legal.termsReference,
  notices.automatedNotice,
  notices.noReplyRequest,
  notices.machineGenerated,
  notices.newsletter,
  notices.subscriptionReason,
  notices.reasonClause,
  notices.unsubscribe,
  notices.whyReceived,
  notices.salutation,
  notices.poweredBy,
  notices.copyright,
];

export const noticeTables = () => {
  const tables = concepts.map((item) => programs(item.name, terms(item)));
  tables.push(
    programs(
      "riskNouns",
      terms(legal.transmissionRisk)
        .filter((term) => !term.includes(" ") && !term.includes(".{"))
        .map((term) => `${term}*`)
    ),
    programs(
      "prohibited",
      terms(legal.prohibition).filter((term) => !term.includes("{"))
    ),
    programs(
      "termsAcronym",
      terms(legal.termsReference).flatMap(
        (term) => term.match(/\b[A-Z]{2,}[a-z]*\b/gu) ?? []
      )
    ),
    programs(
      "deliveryError",
      terms(legal.misdelivery)
        .filter((term) => !term.includes("{0,"))
        .map((term) => term.replace("(?<!\\p{L})", ""))
    ),
    programs(
      "messageReference",
      terms(messageReferenceLabel).map((term) =>
        term.replace("(?<!\\p{L})", "")
      )
    ),
    programs("printedMail", [
      ...terms(legal.thisMessage),
      ...terms(legal.mailNoun),
    ]),
    programs(
      "noticeRequests",
      terms(legal.requestWord).map((text) =>
        text.replace(/^\(\?<![^)]+\)/u, "")
      )
    )
  );

  const policy = terms(legal.channelPolicy).flatMap((rule) =>
    [
      ...rule.matchAll(
        /\(\?=(?:\.\*\(\?<!\\p\{L\}\))?(?<condition>\(\?:[^()]+\))\(\?!\\p\{L\}\)\)/gu
      ),
    ].map((match) => match.groups.condition)
  );

  if (policy.length !== 4) {
    throw new Error("Unknown channel policy");
  }

  tables.push(programs("policyConditions", policy));

  return tables;
};
