import assert from "node:assert/strict";

import { test } from "vitest";

import {
  address,
  company,
  contact,
  defaultContactRows,
  expectFoldedFooter,
  expectFullyVisible,
  expectVisibleContent,
  intro,
  legalBlock,
  legalNumber,
  marketing,
  messageWithFooter,
  rule,
  sender,
  senderMailbox,
  senderSite,
  terms,
} from "./contact.fixture.ts";

const contactHidden = [
  sender,
  senderMailbox,
  senderSite,
  "Tel. +49 30 5550101",
  "Mühlweg 7",
  "12345 Teststadt",
  company,
];

const contactBody = [intro, contact()].join("\n\n");

test("contact / original", () => {
  expectFoldedFooter(contactBody, contactHidden);
});

test("contact / invariant reordered rows", () => {
  const body = [
    intro,
    contact([
      "Tel. +49 30 5550101",
      senderMailbox,
      senderSite,
      address.join("\n"),
    ]),
  ].join("\n\n");

  expectFoldedFooter(body, contactHidden);
});

test("contact / invariant CRLF line endings", () => {
  expectFoldedFooter(contactBody.replaceAll("\n", "\r\n"), contactHidden);
});

test("contact / invariant optional closing", () => {
  const body = [intro, [sender, ...defaultContactRows].join("\n\n")].join(
    "\n\n"
  );

  expectFoldedFooter(body, contactHidden);
});

test("contact / counterexample billing address heading", () => {
  expectFullyVisible([intro, "Billing address:", contact()].join("\n\n"));
});

test("contact / counterexample trailing postscript", () => {
  const postscript = "P.S. Die Rechnung folgt.";
  const body = [contactBody, postscript].join("\n\n");

  const rendered = expectVisibleContent(body, [intro, postscript]);

  for (const phrase of contactHidden) {
    assert.ok(
      rendered.details.includes(phrase),
      `disclosure dropped ${phrase}`
    );
  }
});

const legalHidden = [
  sender,
  company,
  "HRB 1234",
  "Sitz Teststadt",
  "Dr. Mira Beispiel",
  "Jonas Muster",
];

const registerBody = messageWithFooter(legalBlock());

test("register / original", () => {
  expectFoldedFooter(registerBody, legalHidden);
});

test("register / invariant reordered fields", () => {
  const body = messageWithFooter(
    legalBlock({ fields: ["Sitz Teststadt", legalNumber] })
  );

  expectFoldedFooter(body, legalHidden);
});

test("register / invariant CRLF line endings", () => {
  expectFoldedFooter(registerBody.replaceAll("\n", "\r\n"), legalHidden);
});

test("register / invariant optional seat field", () => {
  const body = messageWithFooter(legalBlock({ fields: [legalNumber] }));

  expectFoldedFooter(body, [
    sender,
    company,
    "HRB 1234",
    "Dr. Mira Beispiel",
    "Jonas Muster",
  ]);
});

test("register / counterexample authored register prose", () => {
  const prose =
    "Die Handelsregisternummer HRB 1234 beim Amtsgericht Teststadt steht im Impressum.";

  expectFullyVisible([intro, prose].join("\n\n"));
});

test("register / counterexample inline register correction", () => {
  const correction = "Bitte korrigieren Sie HRB 1234 auf HRB 5678.";
  const correctedLine = `${legalNumber}. ${correction}`;

  const body = messageWithFooter(
    legalBlock({ fields: [correctedLine, "Sitz Teststadt"] })
  );

  expectVisibleContent(body, [intro, correctedLine, correction]);
});

const marketingHidden = [
  sender,
  senderMailbox,
  "Newsletter",
  "Kongress",
  "Besuchen Sie uns:",
  "Foto",
  "Profil",
];

const marketingBody = messageWithFooter(marketing);

test("marketing / original", () => {
  expectFoldedFooter(marketingBody, marketingHidden);
});

test("marketing / invariant reversed blocks", () => {
  const body = messageWithFooter(
    marketing.split("\n\n").toReversed().join("\n\n")
  );

  expectFoldedFooter(body, marketingHidden);
});

test("marketing / invariant single newline spacing", () => {
  const body = messageWithFooter(marketing.split("\n\n").join("\n"));

  expectFoldedFooter(body, marketingHidden);
});

test("marketing / invariant optional social block", () => {
  const body = messageWithFooter(
    [
      "Neuigkeiten finden Sie in unserem [Newsletter](https://example.test/news).",
      "Unser Kongress findet vom 3. bis 5. Juni 2027 statt.",
    ].join("\n\n")
  );

  expectFoldedFooter(body, [sender, senderMailbox, "Newsletter", "Kongress"]);
});

test("marketing / counterexample authored-only event", () => {
  const event = "Unser Kongress findet vom 3. bis 5. Juni 2027 statt.";

  expectFullyVisible([intro, event].join("\n\n"));
});

test("marketing / counterexample negated event correction", () => {
  const correction = "Der Kongress findet nicht am 3. bis 5. Juni 2027 statt.";

  const body = messageWithFooter([marketing, correction].join("\n\n"));

  expectVisibleContent(body, [intro, correction]);
});

test("marketing / counterexample newsletter request", () => {
  const request =
    "Bitte senden Sie mir unseren [Newsletter](https://example.test/news).";

  const body = messageWithFooter([marketing, request].join("\n\n"));

  expectVisibleContent(body, [intro, "Bitte senden Sie mir unseren"]);
});

for (const [label, change] of [
  ["postponed event", "The conference on 5 June 2027 was postponed."],
  ["event cancellation", "Die Tagung am 5. Juni 2027 entfällt."],
]) {
  test(`marketing / counterexample ${label}`, () => {
    const body = messageWithFooter([marketing, change].join("\n\n"));
    expectVisibleContent(body, [intro, change]);
  });
}

test("register / counterexample request after a different register format", () => {
  const change = "Company number: 7842. Please send me the documents.";
  const body = messageWithFooter(legalBlock({ fields: [change] }));
  expectVisibleContent(body, [intro, change]);
});

test("changed row, field and block order keeps one contact footer boundary", () => {
  const fullFooter = [marketing, legalBlock(), terms].join("\n\n");

  const reorderedFields = messageWithFooter(
    [
      marketing,
      legalBlock({ fields: ["Sitz Teststadt", legalNumber] }),
      terms,
    ].join("\n\n")
  );

  const contactFirst = messageWithFooter(
    fullFooter,
    [senderMailbox, "Tel. +49 30 5550101", senderSite, address.join("\n")],
    "\n"
  );

  const interleavedRows = messageWithFooter(fullFooter, [
    company,
    "Tel. +49 30 5550101",
    "Mühlweg 7",
    "12345 Teststadt",
    senderSite,
    senderMailbox,
  ]);

  const reorderedBlocks = messageWithFooter(
    [legalBlock(), terms, marketing].join("\n\n")
  );

  for (const body of [
    reorderedFields,
    contactFirst,
    interleavedRows,
    reorderedBlocks,
  ]) {
    expectFoldedFooter(body, [
      sender,
      senderMailbox,
      senderSite,
      "Mühlweg 7",
      company,
      "HRB 1234",
      "Jonas Muster",
      "Newsletter",
      "Kongress",
      "Geschäftsbedingungen",
    ]);
  }
});

test("extra contact numbers stay inside the contact footer", () => {
  const fullFooter = [marketing, legalBlock(), terms].join("\n\n");

  const numbers = [
    "Tel. +49 30 5550201",
    "Mobil +49 30 5550202",
    "Fax +49 30 5550203",
  ];

  const bodies = [
    messageWithFooter(fullFooter, [
      address.join("\n"),
      ...numbers,
      senderMailbox,
      senderSite,
    ]),
    messageWithFooter(
      fullFooter,
      [
        senderMailbox,
        ...numbers,
        company,
        "Mühlweg 7",
        "12345 Teststadt",
        senderSite,
      ],
      "\n"
    ),
  ];

  for (const body of bodies) {
    expectFoldedFooter(body, [
      sender,
      ...numbers,
      senderMailbox,
      senderSite,
      company,
      "HRB 1234",
      "Jonas Muster",
    ]);
  }
});

test("multiple directors keep the legal footer folded", () => {
  const bodies = [
    messageWithFooter(
      [
        marketing,
        legalBlock({
          directors: [
            "Geschäftsführer: Dr. Mira Beispiel, Jonas Muster, Kim Probe",
          ],
        }),
        terms,
      ].join("\n\n")
    ),
    messageWithFooter(
      [
        marketing,
        legalBlock({
          directors: [
            "Geschäftsführer: Dr. Mira Beispiel,",
            "Jonas Muster,",
            "Kim Probe",
          ],
        }),
        terms,
      ].join("\n\n")
    ),
    messageWithFooter(
      [
        marketing,
        legalBlock({
          directors: [
            "Geschäftsführer: Dr. Mira Beispiel",
            "Geschäftsführer: Jonas Muster",
            "Geschäftsführerin: Kim Probe",
          ],
        }),
        terms,
      ].join("\n\n")
    ),
  ];

  for (const body of bodies) {
    expectFoldedFooter(body, [
      sender,
      company,
      "HRB 1234",
      "Dr. Mira Beispiel",
      "Jonas Muster",
      "Kim Probe",
      "Newsletter",
    ]);
  }
});

test("a contact footer without all marketing units is still recognized", () => {
  const partialMarketing =
    "Neuigkeiten finden Sie in unserem [Newsletter](https://example.test/news).";

  const bodies = [
    messageWithFooter([legalBlock(), terms].join("\n\n")),
    messageWithFooter(legalBlock()),
    messageWithFooter([partialMarketing, legalBlock(), terms].join("\n\n")),
    messageWithFooter(
      [
        marketing.split("\n\n").slice(0, 3).join("\n\n"),
        legalBlock(),
        terms,
      ].join("\n\n")
    ),
  ];

  for (const body of bodies) {
    expectFoldedFooter(body, [sender, company, "HRB 1234", "Jonas Muster"]);
  }
});

test("near-miss messages stay fully visible", () => {
  const legalRequest = [
    "Bitte aktualisieren Sie unsere Angaben im Impressum:",
    company,
    legalNumber,
    "Sitz Teststadt",
    "Geschäftsführer: Dr. Mira Beispiel",
    "Ist das so vollständig?",
  ].join("\n");

  const prose = [
    "Die Handelsregisternummer HRB 1234 beim Amtsgericht Teststadt steht im Impressum.",
    "Bitte prüfen Sie, ob die Geschäftsführer-Angabe noch stimmt.",
  ].join("\n\n");

  expectFullyVisible(legalRequest);
  expectFullyVisible(prose);
});

test("incomplete legal evidence or a trailing request remains visible", () => {
  const incompleteLegal = [
    rule,
    "Geschäftsführer: Dr. Mira Beispiel",
    "Sitz Teststadt",
    rule,
  ].join("\n");

  const incompleteBody = messageWithFooter(incompleteLegal);
  expectVisibleContent(incompleteBody, [
    "Geschäftsführer: Dr. Mira Beispiel",
    "Sitz Teststadt",
  ]);

  const trailingRequest = "Bitte schicken Sie mir vorher die Unterlagen.";
  const trailingBody = [intro, contact(), trailingRequest].join("\n\n");
  const rendered = expectVisibleContent(trailingBody, [intro, trailingRequest]);

  const hiddenAt = rendered.sections.findLastIndex(
    ({ type }) => type !== "message"
  );

  const trailingAt = rendered.sections.findIndex(
    ({ type, value }) => type === "message" && value.includes(trailingRequest)
  );

  if (hiddenAt !== -1) {
    assert.ok(
      trailingAt > hiddenAt,
      "expected the trailing request after the footer"
    );
  }
});

test("a correction keeps the affected line readable", () => {
  const correction = "Bitte korrigieren Sie das auf HRB 5678.";
  const correctedLine = `${legalNumber}. ${correction}`;

  const inlineBody = messageWithFooter(
    [marketing, legalBlock().replace(legalNumber, correctedLine), terms].join(
      "\n\n"
    )
  );

  expectVisibleContent(inlineBody, [intro, correctedLine, correction]);

  const trailingCorrection = "Bitte korrigieren Sie HRB 1234 auf HRB 5678.";

  const trailingBody = [
    messageWithFooter([marketing, legalBlock(), terms].join("\n\n")),
    trailingCorrection,
  ].join("\n\n");

  const rendered = expectVisibleContent(trailingBody, [
    intro,
    trailingCorrection,
  ]);

  assert.ok(rendered.visible.endsWith(trailingCorrection));

  if (rendered.details) {
    const lastHidden = rendered.sections.findLastIndex(
      ({ type }) => type !== "message"
    );

    const trailingAt = rendered.sections.findIndex(
      ({ type, value }) =>
        type === "message" && value.includes(trailingCorrection)
    );

    assert.ok(
      trailingAt > lastHidden,
      "expected the trailing correction after the footer"
    );
  }
});

test("inline questions stay visible outside the footer boundary", () => {
  const contactQuestion = "Ist die Durchwahl noch aktuell?";

  const questionBody = messageWithFooter(
    [marketing, legalBlock(), terms].join("\n\n"),
    [
      address.join("\n"),
      "Tel. +49 30 5550101",
      contactQuestion,
      senderMailbox,
      senderSite,
    ]
  );

  expectVisibleContent(questionBody, [intro, contactQuestion]);

  const legalQuestion = "Ist die HRB-Nummer noch aktuell?";

  const legalBody = messageWithFooter(
    [
      marketing,
      legalBlock({
        fields: [legalNumber, "Sitz Teststadt", legalQuestion],
      }),
      terms,
    ].join("\n\n")
  );

  expectVisibleContent(legalBody, [intro, legalQuestion]);

  const trailingQuestion = "Können Sie die neue Nummer bestätigen?";

  const trailingBody = [
    messageWithFooter([marketing, legalBlock(), terms].join("\n\n")),
    trailingQuestion,
  ].join("\n\n");

  const rendered = expectVisibleContent(trailingBody, [
    intro,
    trailingQuestion,
  ]);

  assert.ok(rendered.visible.endsWith(trailingQuestion));

  if (rendered.details) {
    const lastHidden = rendered.sections.findLastIndex(
      ({ type }) => type !== "message"
    );

    const trailingAt = rendered.sections.findIndex(
      ({ type, value }) =>
        type === "message" && value.includes(trailingQuestion)
    );

    assert.ok(
      trailingAt > lastHidden,
      "expected the trailing question after the footer"
    );
  }
});
