import { describe, expect, test } from "vitest";

import {
  annotateMailBody,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type {
  MailSection,
  ParseOptions,
  QuotedMail,
  SignatureEvidence,
} from "../src/index.ts";
import { chunked } from "./invariants.test-utils.ts";
import { generator, pick } from "./random.test-utils.ts";
import { sectionCode } from "./sections.test-utils.ts";
import { flat, quotedMails } from "./tree.test-utils.ts";

const lineStarts = (body: string, from: number, to: number) => {
  const starts: number[] = [];

  for (const match of body.matchAll(/\r\n|\r|\n/gu)) {
    const at = match.index + match[0].length;

    if (at > from && at < to) {
      starts.push(at);
    }
  }

  return starts;
};

const endings = ["\n", "\n", "\r\n", "\r"];

const randomBody = (
  draw: () => number,
  fragments: readonly string[],
  most: number
) => {
  const mixed = draw() < 0.2;
  const ending = pick(draw, endings);
  const count = Math.floor(draw() * most);
  let body = "";

  for (let i = 0; i < count; i += 1) {
    body += pick(draw, fragments) + (mixed ? pick(draw, endings) : ending);
  }

  if (draw() < 0.4) {
    body += pick(draw, fragments);
  }

  return body;
};

type Part = readonly [MailSection["type"], number, SignatureEvidence?];

const sectionsAt = (source: string, parts: readonly Part[]) => {
  let start = 0;

  return parts.map(([type, end, evidence]) => {
    const section: MailSection = {
      end,
      start,
      type,
      value: source.slice(start, end),
    };

    if (evidence) {
      section.signatureEvidence = evidence;
    }

    start = end;

    return section;
  });
};

const flatFragments = [
  "",
  "",
  " ",
  "Ready for Friday.",
  "Can you send the chart?",
  "Thanks,",
  "Best regards,",
  "Kit Moss",
  "Dock 4, Harbor Lane 2, 12345 Bayville",
  "Phone +49 30 1234 5678",
  "kit.moss@dock.example",
  "https://dock.example",
  "-- ",
  "--",
  "> Is Friday fine?",
  "> > Earlier: yes",
  ">",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "From: Pip Ward <pip@harbor.example>",
  "Sent: Tuesday, 4 March 2025 09:12",
  "Subject: RE: Chart",
  ":::",
  "::::",
  ":::history",
  ':::signature{evidence="layout"}',
  "   :::::",
  "    :::::::",
  "::",
  ":",
  "{",
  "}",
  '{evidence="sender"}',
  "<b>bold</b> <br>",
  "-->",
  "<!-- note -->",
  "Sent from my iPhone",
  "\t:::\t",
];

const evidences: readonly (SignatureEvidence | undefined)[] = [
  undefined,
  "sender",
  "layout",
  "recurring",
  "position",
];

const flatVariants: readonly ParseOptions[] = [
  {},
  { from: "kit.moss@dock.example" },
  { layout: false },
];

interface FlatSample {
  body: string;
  options: ParseOptions;
  parts: readonly Part[];
}

const flatSamplesOf = () => {
  const draw = generator(20_261_210);
  const seen = new Set<string>();
  const samples: FlatSample[] = [];
  let attempts = 0;

  while (seen.size < 2000) {
    attempts += 1;
    const body = randomBody(draw, flatFragments, 14);

    if (!seen.has(body)) {
      seen.add(body);

      const starts = [0, ...lineStarts(body, 0, body.length + 1)];

      const cuts = [
        ...starts.filter(() => draw() < 0.35),
        body.length,
      ].toSorted((a, b) => a - b);

      const parts = cuts.map((end) => {
        const type = pick(draw, ["message", "quote", "signature"] as const);

        return type === "signature"
          ? ([type, end, pick(draw, evidences)] satisfies Part)
          : ([type, end] satisfies Part);
      });

      samples.push({ body, options: flatVariants[seen.size % 3], parts });
    }
  }

  return { attempts, samples };
};

const authored = (sections: readonly MailSection[]) =>
  sections
    .flatMap((section) => {
      const code = sectionCode(section);

      return code === "M" || code.startsWith("F.") ? [section.value] : [];
    })
    .join("");

const roundTripProblems = (
  source: string,
  sections: readonly MailSection[]
) => {
  const found: string[] = [];

  if (stripMailAnnotations(annotateMailBody(source, sections)) !== source) {
    found.push("nested");
  }

  const flatText = annotateMailBody(source, sections, { nested: false });

  if (stripMailAnnotations(flatText) !== source) {
    found.push("flat");
  }

  const shown = annotateMailBody(source, sections, { omitHidden: true });

  if (stripMailAnnotations(shown) !== authored(sections)) {
    found.push("omitHidden");
  }

  return found;
};

const longestFence = (annotated: string) =>
  Math.max(
    0,
    ...annotated.split(/\r\n|\r|\n/u).map((line) => {
      const indent = /^ {0,3}/u.exec(line)?.[0].length ?? 0;

      return /^:*/u.exec(line.slice(indent))?.[0].length ?? 0;
    })
  );

const fenceProblems = (source: string, sections: readonly MailSection[]) => {
  const fenced = sections.filter(({ type }) => type !== "message");
  const annotated = annotateMailBody(source, sections);
  const longest = ":".repeat(longestFence(annotated));

  const fences = annotated
    .split(/\r\n|\r|\n/u)
    .filter((line) => line.startsWith(longest));

  return fenced.length > 0 && fences.length !== fenced.length * 2
    ? [`${fences.length} outer fences for ${fenced.length} sections`]
    : [];
};

const flatSampleProblems = ({ body, options, parts }: FlatSample) => {
  const sections = sectionsAt(body, parts);

  return [
    ...roundTripProblems(body, parseEmailBody(body, options).children).map(
      (problem) => `parsed ${problem}`
    ),
    ...roundTripProblems(body, sections).map((problem) => `drawn ${problem}`),
    ...fenceProblems(body, sections),
  ].map((problem) => `${problem}: ${JSON.stringify(body)}`);
};

const flatSamples = flatSamplesOf();

describe("annotations of random bodies and random flat sections", () => {
  test("the generator draws 2,000 distinct bodies", () => {
    expect({
      attempts: flatSamples.attempts >= 2000,
      bodies: flatSamples.samples.length,
    }).toStrictEqual({ attempts: true, bodies: 2000 });
  });

  test.each(chunked(flatSamples.samples, 250))(
    "from %i to %i round trip exactly",
    (_, _last, chunk) => {
      expect(chunk.flatMap(flatSampleProblems)).toStrictEqual([]);
    }
  );
});

const treeFragments = [
  "",
  "",
  " ",
  "Ready for Friday.",
  "Thanks,",
  "Kit Moss",
  "Dock 4, Harbor Lane 2, 12345 Bayville",
  "Phone +49 30 1234 5678",
  "kit.moss@dock.example",
  "-- ",
  "> Is Friday fine?",
  "> > Earlier: yes",
  ">> Earlier still",
  ">",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "> On Mon, 3 Mar 2025 at 17:01, Kit Moss <kit.moss@dock.example> wrote:",
  "From: Pip Ward <pip@harbor.example>",
  "Sent: Tuesday, 4 March 2025 09:12",
  "Subject: RE: Chart",
  "-----Original Message-----",
  ":::",
  "::::",
  ":::::",
  ":::history",
  "::::history",
  ":::mail",
  '::::mail{from="pip@harbor.example"}',
  ':::mail{from="Pip Ward" kind="forward"}',
  ":::signature",
  ':::signature{evidence="layout"}',
  "> :::",
  "> :::signature",
  "   :::::",
  "::",
  '{from="x"}',
  "Sent from my iPhone",
];

const treeDrawer = (draw: () => number) => {
  const cuts = (body: string, from: number, to: number, share: number) => [
    ...lineStarts(body, from, to).filter(() => draw() < share),
    to,
  ];

  const mailsIn: (
    body: string,
    range: readonly [number, number],
    depth: number,
    kind: QuotedMail["kind"]
  ) => QuotedMail[] = (body, [from, to], depth, kind) => {
    let at = from;

    return cuts(body, from, to, 0.2).map((mailEnd) => {
      const inside = lineStarts(body, at, mailEnd);
      const headerEnd = draw() < 0.6 ? (inside[0] ?? mailEnd) : at;

      const quoted: QuotedMail = {
        children:
          headerEnd < mailEnd
            ? // oxlint-disable-next-line no-use-before-define -- mails and sections nest in turn
              sectionsIn(body, headerEnd, mailEnd, depth + 1)
            : [],
        depth,
        end: mailEnd,
        kind,
        quoteDepth: 0,
        start: at,
        type: "mail",
        value: body.slice(at, mailEnd),
      };

      if (headerEnd > at) {
        quoted.header = {
          end: headerEnd,
          format: "header",
          from: pick(draw, [
            undefined,
            { mailbox: "pip@harbor.example" },
            { name: 'Pip "P" Ward' },
          ]),
          start: at,
        };
      }

      at = mailEnd;

      return quoted;
    });
  };

  const sectionsIn: (
    body: string,
    from: number,
    to: number,
    depth: number
  ) => MailSection[] = (body, from, to, depth) => {
    let start = from;

    return cuts(body, from, to, 0.3).map((end) => {
      const type = pick(draw, [
        "message",
        "quote",
        "quote",
        "signature",
      ] as const);

      const section: MailSection = {
        end,
        start,
        type,
        value: body.slice(start, end),
      };

      if (type === "signature" && draw() < 0.5) {
        section.signatureEvidence = pick(draw, ["sender", "layout"] as const);
      }

      if (type === "quote" && depth < 4 && draw() < 0.7) {
        section.quoted = mailsIn(body, [start, end], depth, "history");
      }

      if (type === "message" && depth === 1 && draw() < 0.4) {
        const first = pick(draw, [start, ...lineStarts(body, start, end)]);

        section.quoted = mailsIn(body, [first, end], depth, "forward");
      }

      start = end;

      return section;
    });
  };

  return sectionsIn;
};

interface TreeSample {
  body: string;
  tree?: MailSection[];
}

const treeSamplesOf = () => {
  const draw = generator(20_261_211);
  const sectionsIn = treeDrawer(draw);
  const seen = new Set<string>();
  const samples: TreeSample[] = [];

  while (seen.size < 2500) {
    const body = randomBody(draw, treeFragments, 18);

    if (!seen.has(body)) {
      seen.add(body);
      samples.push(
        body ? { body, tree: sectionsIn(body, 0, body.length, 1) } : { body }
      );
    }
  }

  return samples;
};

const treeRoundTrip = (body: string, sections: readonly MailSection[]) => {
  const nested = annotateMailBody(body, sections);
  const off = annotateMailBody(body, sections, { nested: false });
  const found: string[] = [];

  if (stripMailAnnotations(nested) !== body) {
    found.push("nested");
  }

  if (stripMailAnnotations(off) !== body) {
    found.push("flat");
  }

  if (off !== annotateMailBody(body, flat(sections))) {
    found.push("flat differs from the flat sections");
  }

  if (!sections.some(({ quoted }) => quoted) && nested !== off) {
    found.push("nested differs without quoted mails");
  }

  return found;
};

const treeSamples = treeSamplesOf();

describe("annotations of random bodies and random trees", () => {
  test.each(chunked(treeSamples, 250))(
    "from %i to %i round trip exactly",
    (_, _last, chunk) => {
      let nestedBlocks = 0;

      const found = chunk.flatMap(({ body, tree }) => {
        const parsed = parseEmailBody(body).children;
        nestedBlocks += quotedMails(parsed).length;

        const drawn = tree ? treeRoundTrip(body, tree) : [];

        return [
          ...treeRoundTrip(body, parsed).map((problem) => `parsed ${problem}`),
          ...drawn.map((problem) => `drawn ${problem}`),
        ].map((problem) => `${problem}: ${JSON.stringify(body)}`);
      });

      expect({ found, nests: nestedBlocks > 20 }).toStrictEqual({
        found: [],
        nests: true,
      });
    }
  );
});
