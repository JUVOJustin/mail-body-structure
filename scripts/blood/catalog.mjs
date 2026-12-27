import { writeFileSync } from "node:fs";

import { closing, thanks } from "../../dist/lexicon/closings.js";
import * as headers from "../../dist/lexicon/headers.js";
import {
  confidentiality,
  addressee,
  disclaimerHeading,
} from "../../dist/lexicon/legal.js";
import { firstPerson, leadIn } from "../../dist/lexicon/speech.js";

const terms = (item) => Object.values(item.terms).filter(Array.isArray).flat();

const expand = (pattern) => {
  const match =
    /\(\?:(?<choices>[^()]*)\)(?<optional>\?)?|\[(?<letters>[^\]]+)\](?<optionalLetter>\?)?/u.exec(
      pattern
    );

  if (!match) {
    if (/[()[\]{}+*?\\|.^$]/u.test(pattern)) {
      throw new Error(`Non-finite catalog entry: ${pattern}`);
    }

    return [pattern];
  }

  const { choices, optional, letters } = match.groups;
  const variants = letters ? [...letters] : choices.split("|");

  if (optional || match.groups.optionalLetter) {
    variants.push("");
  }

  return variants.flatMap((value) => expand(pattern.replace(match[0], value)));
};

const data = {
  from: headers.mailHeaderFrom,
  date: headers.mailHeaderSent,
  recipient: headers.mailHeaderTo,
  subject: headers.mailHeaderSubject,
  copy: headers.mailHeaderCc,
  priority: headers.mailHeaderImportance,
  forward: headers.forwardPrefix,
  reply: headers.replyPrefix,
  original: headers.originalMessageBanner,
  forwarded: headers.forwardedMessageBanner,
  confidentiality,
  addressee,
  disclaimerHeading,
  firstPerson,
  leadIn,
  closing,
  thanks,
};

const tables = Object.entries(data).map(([name, item]) => {
  const values = [
    ...new Set(
      terms(item)
        .flatMap(expand)
        .map((v) => v.toLowerCase())
    ),
  ].toSorted();

  return `priv const ${name.toUpperCase()}_WORDS: str = "|${values.join("|")}|"`;
});

const pairs = [];

for (const [lang, openers] of Object.entries(headers.attributionOpener.terms)) {
  if (Array.isArray(openers)) {
    for (const opener of openers.flatMap(expand)) {
      for (const verb of headers.attributionVerb.terms[lang].flatMap(expand)) {
        const stamped = Array.isArray(
          headers.stampedReplyAttribution.terms[lang]
        );

        pairs.push(
          `Attribution { opener: "${opener.toLowerCase()} ", verb: " ${verb}", stamped: ${stamped} }`
        );
      }
    }
  }
}

tables.push(
  `priv const PAIRS: [Attribution; ${pairs.length}] = [${pairs.toSorted((a, b) => b.length - a.length).join(", ")}]`
);

const [german, reverse] = headers.replyAttribution.terms.de;

for (const [name, value] of Object.entries({
  prefix: `${german.split(" ")[0]} `,
  infix: german.split("?!")[1].split(")")[0],
  reverse: reverse.split("?!")[1].split(")")[0],
})) {
  tables.push(
    `priv const ${name.toUpperCase()}: str = "${value.toLowerCase()}"`
  );
}

writeFileSync("catalog.blood", `namespace mail\n\n${tables.join("\n")}\n`);
