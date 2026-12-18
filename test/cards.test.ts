import { expect, test } from "vitest";

import { footerOptions } from "../src/footer-boundaries.ts";
import { parseEmailBody } from "../src/index.ts";
import type { ParseOptions, SectionKind } from "../src/index.ts";
import { cases } from "./cards.fixture.ts";
import { describeSections } from "./sections.test-utils.ts";

describeSections("cards", cases);

const registerLines = [
  "-----",
  "Sample GmbH",
  "Amtsgericht Berlin HRB 42",
  "Geschäftsführer: Dr. Alex Beispiel ·",
  "Dr. Kim Beispiel",
  "-----",
  "",
  "Please refer to our privacy policy.",
  "Please reply.",
];

const messageKinds: SectionKind[] = registerLines.map(() => "message");

test("the register extension needs a closed company block and stops at prose", () => {
  const extend = footerOptions({}).contactExtensionEnd;

  expect(extend).toBeDefined();

  if (!extend) {
    return;
  }

  expect({
    closed: extend(registerLines, 0, messageKinds),
    notAtRule: extend(registerLines, 1, messageKinds),
    open: extend(registerLines.slice(0, 5), 0, messageKinds),
    prose: [1, 2, 4].map((at) =>
      extend(registerLines.with(at, "I agree."), 0, messageKinds)
    ),
    quotedField: extend(registerLines, 0, messageKinds.with(3, "quote")),
    quotedTerms: extend(registerLines, 0, messageKinds.with(6, "quote")),
  }).toStrictEqual({
    closed: 8,
    notAtRule: undefined,
    open: 0,
    prose: [0, 0, 0],
    quotedField: 0,
    quotedTerms: 6,
  });
});

const framedNotice =
  "Status.\n\nAutomated message. Do not reply.\n\n*** Confidential email for the intended recipient. Notify the sender in case of error. ***";

const framedKinds = (options: ParseOptions) =>
  parseEmailBody(framedNotice, options).children.map(({ type }) => type);

test("protected lines and an adapter veto keep a framed notice visible", () => {
  expect({
    plain: framedKinds({}).at(-1),
    protected: framedKinds({ protectedLines: [[4, 5]] }),
    vetoed: framedKinds({ canSplit: () => false }),
  }).toStrictEqual({
    plain: "signature",
    protected: ["message"],
    vetoed: ["message"],
  });
});
