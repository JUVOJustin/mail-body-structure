import assert from "node:assert/strict";

import { test } from "vitest";

import {
  createMailThreads,
  compactMailText as compactText,
  keepsAuthoredText,
  parseEmailBody,
} from "../src/index.ts";
import { assertLosslessSections } from "./matrix.test-utils.ts";

const sender = "Mira Beispiel";
const senderMailbox = "mira@example.test";
const reply = "Die Unterlagen sind angehängt.";
const quoteHeader = "Am Montag schrieb Alex:";
const quotedLine = "> Bitte prüfen Sie die Fassung.";
const separator = "---";

const confidentialityNotice =
  "Diese E-Mail ist vertraulich und nur für die Empfängerin bestimmt. Wurde sie irrtümlich an Sie gesendet, löschen Sie diese Nachricht bitte.";

const hiddenPhrase = "irrtümlich";

const automationNotice =
  "Diese Nachricht wurde automatisch erstellt. Bitte nicht direkt antworten.";

const parseSections = (body: string) => {
  const mail = {
    id: "synthetic",
    body,
    author: sender,
    from: senderMailbox,
  };

  const thread = createMailThreads([mail]).get(mail.id);
  assert.ok(thread);

  const { children } = parseEmailBody(body, { thread });
  assertLosslessSections(body, children);

  return children;
};

const renderPaths = (body: string) => {
  const sections = parseSections(body);
  const compact = compactText(body, sections);

  const visible = sections
    .flatMap(({ type, value }) => (type === "message" ? [value] : []))
    .join("");

  return {
    authored: sections
      .flatMap(({ signatureEvidence, type, value }) =>
        type === "message" ||
        (type === "signature" && keepsAuthoredText(signatureEvidence))
          ? [value]
          : []
      )
      .join(""),
    compact: compact ?? body,
    details: sections
      .flatMap(({ type, value }) => (type === "message" ? [] : [value]))
      .join("\n"),
    lastKind: sections.findLast(({ value }) => value.trim() !== "")?.type,
    sections,
    visible,
    visibleHtml: visible,
  };
};

const expectFolded = (body: string, visiblePhrase: string) => {
  const rendered = renderPaths(body);

  assert.ok(rendered.visible.includes(visiblePhrase));
  assert.ok(!rendered.visible.includes(hiddenPhrase));
  assert.ok(!rendered.visibleHtml.includes(hiddenPhrase));
  assert.ok(!rendered.compact.includes(hiddenPhrase));
  assert.ok(!rendered.authored.includes(hiddenPhrase));
  assert.ok(rendered.details.includes(hiddenPhrase));
  assert.notEqual(rendered.lastKind, "message");

  return rendered;
};

const expectVisible = (body: string, phrases: readonly string[]) => {
  const rendered = renderPaths(body);

  for (const phrase of phrases) {
    assert.ok(
      rendered.visible.includes(phrase),
      `visible text dropped ${phrase}`
    );
    assert.ok(
      rendered.visibleHtml.includes(phrase),
      `visible HTML dropped ${phrase}`
    );
    assert.ok(
      !rendered.details.includes(phrase),
      `disclosure swallowed ${phrase}`
    );
    assert.ok(
      rendered.compact.includes(phrase),
      `compact read dropped ${phrase}`
    );
    assert.ok(
      rendered.authored.includes(phrase),
      `authored read dropped ${phrase}`
    );
  }

  return rendered;
};

const expectNoSignature = (body: string) => {
  const sections = parseSections(body);
  assert.equal(
    sections.filter(({ type }) => type === "signature").length,
    0,
    "the body must stay visible"
  );

  return sections;
};

const signatureStart = (body: string) =>
  parseSections(body).find(({ type }) => type === "signature")?.start;

const quoteBody = (notice: string, separatorLine = separator) =>
  [reply, "", quoteHeader, quotedLine, "", separatorLine, notice].join("\n");

const automatedBody = (marker = "*** ") =>
  [
    "Hallo Mira,",
    "",
    "anbei die Unterlagen.",
    "",
    automationNotice,
    "",
    marker,
    confidentialityNotice,
  ].join("\n");

test("confidentiality-after-quote / original", () => {
  const body = quoteBody(confidentialityNotice);
  const start = body.indexOf(`\n${separator}\n`) + 1;

  assert.equal(signatureStart(body), start);
  expectFolded(body, reply);
});

test("confidentiality-after-quote / invariant wrapping and indentation", () => {
  const wrappedNotice = [
    "Diese E-Mail ist vertraulich und nur für die Empfängerin bestimmt.",
    "   Wurde sie irrtümlich an Sie gesendet, löschen Sie diese Nachricht bitte.",
  ].join("\n");

  const variants = [
    quoteBody(wrappedNotice, "  ---  "),
    quoteBody(wrappedNotice, "  ---  ").replaceAll("\n", "\r\n"),
  ];

  for (const body of variants) {
    assert.notEqual(signatureStart(body), undefined);
    expectFolded(body, reply);
  }
});

test("confidentiality-after-quote / invariant quoted colon does not introduce the notice", () => {
  const closingQuote = "> Bitte prüfen Sie die Fassung:";

  const body = [
    reply,
    "",
    quoteHeader,
    closingQuote,
    "",
    separator,
    confidentialityNotice,
  ].join("\n");

  assert.equal(signatureStart(body), body.indexOf(`\n${separator}\n`) + 1);
  expectFolded(body, reply);
});

test("confidentiality-after-quote / counterexample authored addition after notice", () => {
  const addition = "Bitte ändern Sie den Termin auf Freitag.";

  const variants = [
    `${quoteBody(confidentialityNotice)}\n\n${addition}`,
    `${quoteBody(confidentialityNotice)}\n${addition}`,
  ];

  for (const body of variants) {
    expectNoSignature(body);
    expectVisible(body, [reply, hiddenPhrase, addition]);
  }
});

test("confidentiality-after-quote / counterexample introduced example", () => {
  const introduced = "Hier ist ein Beispieltext für den Footer";

  const variants = [
    [
      reply,
      "",
      quoteHeader,
      quotedLine,
      "",
      `${introduced}:`,
      "",
      separator,
      confidentialityNotice,
    ].join("\n"),
    [
      reply,
      "",
      quoteHeader,
      quotedLine,
      "",
      `${introduced}.`,
      "",
      separator,
      confidentialityNotice,
    ].join("\n"),
  ];

  for (const body of variants) {
    expectNoSignature(body);
    expectVisible(body, [reply, introduced, hiddenPhrase]);
  }
});

test("automated-notice / original", () => {
  const body = automatedBody();

  assert.equal(signatureStart(body), body.lastIndexOf("*** "));
  const rendered = expectFolded(body, "anbei die Unterlagen.");

  assert.ok(rendered.visible.includes("automatisch erstellt"));
});

test("automated-notice / invariant wrapping and indentation", () => {
  const wrappedNotice = [
    "Diese Nachricht wurde automatisch erstellt.",
    "   Bitte nicht direkt antworten.",
  ].join("\n");

  const variants = [
    [
      "Hallo Mira,",
      "",
      "anbei die Unterlagen.",
      "",
      wrappedNotice,
      "",
      "  ***  ",
      confidentialityNotice,
    ].join("\n"),
    [
      "Hallo Mira,",
      "",
      "anbei die Unterlagen.",
      "",
      wrappedNotice,
      "",
      "  ***  ",
      confidentialityNotice,
    ]
      .join("\n")
      .replaceAll("\n", "\r\n"),
  ];

  for (const body of variants) {
    assert.notEqual(signatureStart(body), undefined);
    expectFolded(body, "anbei die Unterlagen.");
  }
});

test("automated-notice / invariant marker without trailing space", () => {
  const body = automatedBody("***");

  assert.equal(signatureStart(body), body.lastIndexOf("***"));
  expectFolded(body, "anbei die Unterlagen.");
});

test("automated-notice / invariant blank line after marker", () => {
  const body = [
    "Hallo Mira,",
    "",
    "anbei die Unterlagen.",
    "",
    automationNotice,
    "",
    "*** ",
    "",
    confidentialityNotice,
  ].join("\n");

  assert.equal(signatureStart(body), body.lastIndexOf("*** "));
  expectFolded(body, "anbei die Unterlagen.");
});

test("automated-notice / counterexample authored addition", () => {
  const addition = "Bitte ändern Sie den Termin auf Freitag.";

  const variants = [
    [
      "Hallo Mira,",
      "",
      "anbei die Unterlagen.",
      "",
      automationNotice,
      "",
      addition,
      "",
      "*** ",
      confidentialityNotice,
    ].join("\n"),
    `${automatedBody()}\n\n${addition}`,
  ];

  for (const body of variants) {
    expectNoSignature(body);
    expectVisible(body, ["anbei die Unterlagen.", hiddenPhrase, addition]);
  }
});

test("automated-notice / counterexample introduced example", () => {
  const introduced = "Beispieltext";

  const variants = [
    [
      "Hallo Mira,",
      "",
      "anbei die Unterlagen.",
      "",
      `${introduced}:`,
      "",
      automationNotice,
      "",
      "*** ",
      confidentialityNotice,
    ].join("\n"),
    [
      "Hallo Mira,",
      "",
      "anbei die Unterlagen.",
      "",
      `${introduced}: ${automationNotice}`,
      "",
      "*** ",
      confidentialityNotice,
    ].join("\n"),
  ];

  for (const body of variants) {
    expectNoSignature(body);
    expectVisible(body, [
      "anbei die Unterlagen.",
      `${introduced}:`,
      hiddenPhrase,
    ]);
  }
});

const legalNotice =
  "Diese Nachricht ist vertraulich und nur für den Empfänger bestimmt. Falls Sie sie irrtümlich erhalten haben, löschen Sie sie.";

const legalReply = "Freigabe 😀";

const legalPrefix = `${legalReply}\n\nAm Montag schrieb Alex:\n> Alte Frage\n\n---\n\n`;

for (const [label, text, answer] of [
  ["original", legalNotice, ""],
  ["invariant wrapped", legalNotice.replace(" Falls", "\nFalls"), ""],
  [
    "counterexample missing punctuation",
    legalNotice.slice(0, -1),
    "\nBitte senden Sie mir den Vertrag.",
  ],
  [
    "counterexample missing punctuation with personal reply",
    legalNotice.slice(0, -1),
    "\nIch habe das Angebot angenommen.",
  ],
  [
    "counterexample first person",
    legalNotice,
    "\nIch habe das Angebot angenommen.",
  ],
  ["counterexample short answer", legalNotice, " I approve the draft."],
  [
    "counterexample request",
    legalNotice,
    "\nBitte senden Sie mir den Vertrag.",
  ],
  [
    "counterexample unrelated action",
    legalNotice,
    "\nPlease delete my account.",
  ],
  [
    "counterexample statement",
    legalNotice,
    "\nDie Lieferung erfolgt am Freitag.",
  ],
]) {
  test(`same paragraph after a legal notice / ${label}`, () => {
    const body = legalPrefix + text + answer;
    const sections = parseSections(body);
    const compact = compactText(body, sections) ?? body;

    if (!answer) {
      assert.equal(compact, legalReply);

      const signature = sections.findLast(({ type }) => type === "signature");

      assert.ok(signature?.value.includes("vertraulich"));
      assert.ok(!keepsAuthoredText(signature?.signatureEvidence));

      return;
    }

    assert.ok(compact.includes(answer.trim()));

    const lastContent = sections.findLast(({ value }) => value.trim() !== "");

    assert.equal(lastContent?.type, "message");
    assert.ok(lastContent?.value.includes(answer.trim()));
  });
}

const automatic =
  "Status updated.\n\nAutomatically generated notification. Do not reply.\n\n";

const framed =
  "*** This message is confidential and intended only for the recipient. If received in error, notify the sender.";

for (const [label, closing] of [
  ["original", ""],
  [
    "invariant attribution",
    " Views expressed in this message belong to the sender. Thank you.",
  ],
  [
    "invariant wrapped instruction",
    "\nPlease notify the sender and delete this email.",
  ],
  ["invariant warning", " Distribution of this email is prohibited."],
]) {
  test(`framed notice / ${label}`, () => {
    const body = `${automatic}${framed}${closing} ***`;
    const sections = parseSections(body);

    assert.equal(compactText(body, sections), automatic.trim());

    const lastContent = sections.findLast(({ value }) => value.trim() !== "");

    assert.equal(lastContent?.type, "signature");
    assert.ok(!keepsAuthoredText(lastContent?.signatureEvidence));
  });
}

test("framed notice / counterexample text beyond the closing marker", () => {
  const answer = "Please delete my account.";
  const body = `${automatic}${framed} *** ${answer}`;
  const sections = parseSections(body);
  const compact = compactText(body, sections) ?? body;

  assert.ok(compact.includes(answer));

  const lastContent = sections.findLast(({ value }) => value.trim() !== "");

  assert.equal(lastContent?.type, "message");
  assert.ok(lastContent?.value.includes(answer));
});
