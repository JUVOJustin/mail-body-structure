import { Buffer } from "node:buffer";

import { anyOf } from "../../dist/lexicon/catalog.js";
import { messageReferenceLabel, postBox } from "../../dist/lexicon/company.js";
import { academicTitle } from "../../dist/lexicon/contact.js";
import * as legal from "../../dist/lexicon/legal.js";
import * as notices from "../../dist/lexicon/notices.js";
import { firstPerson } from "../../dist/lexicon/speech.js";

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

export const programs = (name, patterns) => {
  const codes = [...new Set(patterns.map(compile))].toSorted(
    (a, b) => leadByte(a) - leadByte(b)
  );

  return `priv const ${name.toUpperCase()}: [str; ${codes.length}] = [${codes.map((code) => JSON.stringify(code).replaceAll("$", "$$$$")).join(", ")}]`;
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
