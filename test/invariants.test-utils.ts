import { parseMailBody, renderMailBody } from "../src/body.ts";
import {
  annotateMailBody,
  parseEmailBody,
  stripMailAnnotations,
} from "../src/index.ts";
import type { MailSection, ParseOptions } from "../src/index.ts";
import { plainLine } from "../src/thread.ts";
import {
  evidenceProblems,
  flat,
  flatProblems,
  quotedMails,
  treeProblems,
} from "./tree.test-utils.ts";

export const ada = "ada.lind@quarry.example";

const sectionVariants: readonly ParseOptions[] = [
  {},
  { from: ada },
  { layout: false },
  { from: ada, layout: false },
];

const nestedVariants: readonly ParseOptions[] = [
  {},
  { from: ada },
  { layout: false },
  { history: { maxDepth: 1 } },
  { from: ada, history: { maxDepth: 3 } },
];

const annotationVariants: readonly ParseOptions[] = [{}, { from: ada }];

const readerOf = (body: string) => {
  const parsed = new Map<string, MailSection[]>();

  return (options: ParseOptions) => {
    const key = JSON.stringify(options);
    const known = parsed.get(key);

    if (known) {
      return known;
    }

    const { children } = parseEmailBody(body, options);
    parsed.set(key, children);

    return children;
  };
};

type Reader = ReturnType<typeof readerOf>;

const tilingProblems = (body: string, children: readonly MailSection[]) => {
  const found: string[] = [];
  let at = 0;

  for (const section of children) {
    if (section.start !== at || section.value !== body.slice(at, section.end)) {
      found.push("gap");
    }

    if (section.end === section.start && body.length > 0) {
      found.push("empty section");
    }

    if (section.type === "signature" && !section.value.trim()) {
      found.push("blank signature");
    }

    at = section.end;
  }

  return found;
};

const emptySignatureElement = /<div class="moz-signature">\s*<\/div>/u;

const sectionProblems =
  (variants: readonly ParseOptions[]) => (body: string, read: Reader) =>
    variants.flatMap((options) => {
      const found = tilingProblems(body, read(options));

      const html = renderMailBody(
        parseMailBody({ format: "text", value: body }, options),
        { format: "html" }
      );

      if (emptySignatureElement.test(html)) {
        found.push("empty signature element");
      }

      return found.map((problem) => `${problem} ${JSON.stringify(options)}`);
    });

const withHistory = (
  options: ParseOptions,
  history: NonNullable<ParseOptions["history"]>
) => ({ ...options, history: { ...options.history, ...history } });

const historyWithoutMails = (children: readonly MailSection[]) =>
  children.some(
    (section) =>
      section.type === "quote" &&
      !section.quoted &&
      section.value.split(/[\r\n]/u).some((row) => plainLine(row))
  );

const recurringAlone = (alone: readonly MailSection[]) =>
  quotedMails(alone).some((mail) =>
    mail.children.some(
      ({ signatureEvidence }) => signatureEvidence === "recurring"
    )
  );

const problemLine = /^line (?<line>\d+):/u;

const onText = (body: string, problems: readonly string[]) => {
  const lines = body.split("\n");

  return problems.filter((problem) => {
    const line = problemLine.exec(problem)?.groups?.line;

    return line === undefined || lines[Number(line)]?.trim() !== "";
  });
};

const nestedProblems =
  (variants: readonly ParseOptions[]) => (body: string, read: Reader) =>
    variants.flatMap((options) => {
      const children = read(options);
      const off = read(withHistory(options, { nested: false }));
      const alone = read(withHistory(options, { evidence: false }));
      const found = treeProblems(body, children, options.history?.maxDepth);
      const sameAsFlat = JSON.stringify(flat(children)) === JSON.stringify(off);

      if (!options.from && !sameAsFlat) {
        found.push("sections differ from the flat parse");
      }

      found.push(...onText(body, flatProblems(body, children, off)));

      if (JSON.stringify(flat(alone)) !== JSON.stringify(off)) {
        found.push("sections differ from the flat parse without evidence");
      }

      found.push(...evidenceProblems(body, children, alone));

      if (off.some((section) => section.quoted)) {
        found.push("quoted mails without the option");
      }

      if (historyWithoutMails(children)) {
        found.push("history without mails");
      }

      if (recurringAlone(alone)) {
        found.push("evidence of other mails in a mail that was read alone");
      }

      return found.map((problem) => `${problem} ${JSON.stringify(options)}`);
    });

const mailFence = /^:{3,}mail(?:\{|$)/gmu;

const annotationProblems =
  (variants: readonly ParseOptions[]) => (body: string, read: Reader) =>
    variants.flatMap((options) => {
      const children = read(options);
      const annotated = annotateMailBody(body, children);
      const found: string[] = [];

      if (stripMailAnnotations(annotated) !== body) {
        found.push("annotations do not strip to the body");
      }

      const off = annotateMailBody(body, children, { nested: false });

      if (stripMailAnnotations(off) !== body) {
        found.push("flat annotations do not strip to the body");
      }

      if (
        (annotated.match(mailFence)?.length ?? 0) < quotedMails(children).length
      ) {
        found.push("fewer mail blocks than quoted mails");
      }

      return found.map((problem) => `${problem} ${JSON.stringify(options)}`);
    });

type Check = (body: string, read: Reader) => string[];

const everyCheck: readonly Check[] = [
  sectionProblems(sectionVariants),
  nestedProblems(nestedVariants),
  annotationProblems(annotationVariants),
];

const defaultOptions: readonly ParseOptions[] = [{}];

export const defaultChecks: readonly Check[] = [
  sectionProblems(defaultOptions),
  nestedProblems(defaultOptions),
  annotationProblems(defaultOptions),
];

/** Problems of every body under the given checks, each with the body it was found in. */
export const failures = (bodies: readonly string[], checks = everyCheck) =>
  bodies.flatMap((body) => {
    const read = readerOf(body);

    return checks
      .flatMap((check) => check(body, read))
      .map((problem) => `${problem}: ${JSON.stringify(body)}`);
  });

/** `[first, last, items]` slices of at most `size` items, for one test per slice. */
export const chunked = <Item>(items: readonly Item[], size: number) =>
  Array.from(
    { length: Math.ceil(items.length / size) },
    (_, at) =>
      [
        at * size,
        Math.min((at + 1) * size, items.length) - 1,
        items.slice(at * size, (at + 1) * size),
      ] as const
  );

/** The nested-history checks with every option set. */
export const nestedChecks: readonly Check[] = [nestedProblems(nestedVariants)];

/** The section checks with every option set. */
export const sectionChecks: readonly Check[] = [
  sectionProblems(sectionVariants),
];
