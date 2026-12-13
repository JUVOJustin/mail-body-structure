import { describe, expect, test } from "vitest";

import {
  createMailThreads,
  keepsAuthoredText,
  parseEmailBody,
} from "../src/index.ts";

const from = "ada.lind@quarry.example";

const card = `Kind regards

Ada Lind
Quarry Tools GmbH | Mill Lane 12 | 40210 Northport

E-Mail: ${from} | Web: www.quarry.example
Tel. +49 211 555 0147`;

const message = "Hi Tom,\n\nthe valve has not arrived yet.";

const sections = (body: string, sender = from) =>
  parseEmailBody(body, { from: sender }).children;

const textOf = (body: string, type: string, sender = from) =>
  sections(body, sender)
    .filter((section) => section.type === type)
    .map((section) => section.value)
    .join("");

describe("text below a signed card", () => {
  test.each([
    ["a request", "Please send the key to this address."],
    ["a question", "Can you call me on that number today?"],
    ["a sentence", "Our shop is closed until Monday."],
    ["a login", "Login: valve-portal"],
    ["a postscript", "P.S. I need two of them."],
    ["a short paragraph", "The second valve is for the workshop in Southport."],
  ])("%s stays message and the card above it is found", (_, typed) => {
    const body = `${message}\n\n${card}\n\n${typed}\n`;

    expect(textOf(body, "signature")).toContain("Ada Lind");
    expect(textOf(body, "signature")).not.toContain(typed);
    expect(textOf(body, "message")).toContain(typed);
  });

  test("stays message together with everything that follows it", () => {
    const below = "Please note:\n\nThe gate code is new.\n\nGate 4";
    const body = `${message}\n\n${card}\n\n${below}\n`;

    expect(textOf(body, "message")).toContain(below);
  });

  test("a row typed into the card ends it, also with contact rows below", () => {
    const typed = "NEW: read our [valve news](https://quarry.example/news)";
    const body = `${message}\n\n${card}\n\n${typed}\n\n[quarry.example](https://quarry.example/)\n`;

    expect(textOf(body, "signature")).toContain("Tel. +49 211 555 0147");
    expect(textOf(body, "message")).toContain(typed);
  });

  test("an image stays message", () => {
    const image = "![valve](/files/valve.png)";
    const body = `${message}\n\n${card}\n\nPlease look at this one.\n\n${image}\n`;

    expect(textOf(body, "message")).toContain(image);
  });

  test("every row of the card stays visible until it was shown", () => {
    const body = `${message}\n\n${card}\n\nOur shop is closed until Monday.\n`;

    for (const section of sections(body)) {
      if (section.type === "signature") {
        expect(section.signatureEvidence).toBe("layout");
      }
    }
  });
});

test.each([
  ["LG\nAda", "Ada"],
  ["Thanks,", "Thanks"],
  ['Viele Grüße\nAda\n\n![logo](/files/logo.png "size=240x18")', "Grüße"],
])(
  "a name or a logo can stand between the sign-off and the card: %j",
  (off) => {
    const body = `${message}\n\n${off}\n\n**Ada Lind**\nManager\nMill Lane 12\n40210 Northport\nTel: +49 211 555 0147\n${from}\n\nOur shop is closed until Monday.\n`;

    expect(textOf(body, "signature")).toContain("Mill Lane 12");
    expect(textOf(body, "message")).toContain("closed until Monday");
  }
);

// The rows can be marked as a possible signature, which stays in the authored text.
const hidden = (body: string) =>
  sections(body).filter(
    ({ signatureEvidence, type }) =>
      type !== "message" && !keepsAuthoredText(signatureEvidence)
  );

describe("contact details that the author writes on below", () => {
  const details = `Ada Lind\nMill Lane 12\n40210 Northport\n${from}\n+49 211 555 0147`;

  test("stay visible without a sign-off", () => {
    const body = `${message}\n\n${details}\n\nPlease use this address on the invoice.\n`;

    expect(hidden(body)).toEqual([]);
  });

  test("stay visible when a sentence stands between the sign-off and them", () => {
    const body = `${message}\n\nThanks\n\nThe new address is as follows\n\n${details}\n\nPlease use it on the invoice.\n`;

    expect(hidden(body)).toEqual([]);
  });

  test("stay message when they are someone else's", () => {
    const body = `${message}\n\nThanks\n\nBen Holt\nMill Lane 12\n40210 Northport\nben@harbor.example\n+49 211 555 0199\n\nPlease send it to him.\n`;

    expect(textOf(body, "signature")).toBe("");
  });
});

describe("print notices", () => {
  test.each([
    "Please think of the environment before printing this message. Thanks.",
    "Schonen Sie die Umwelt, bevor Sie diese Nachricht drucken! | Think before printing!",
    "Bitte überlegen Sie, ob diese Nachricht gedruckt werden soll!",
    "Pensez à l'environnement avant d'imprimer ce message.",
    "Piense en el medio ambiente antes de imprimir este correo.",
    "Pensa all'ambiente prima di stampare questa e-mail.",
    "Denk aan het milieu voordat u deze e-mail afdrukt.",
    "Tänk på miljön innan du skriver ut detta mejl.",
    "Pomyśl o środowisku zanim wydrukujesz tę wiadomość.",
  ])("belong to the footer: %s", (notice) => {
    expect(
      textOf(`${message}\n\n${card}\n\n${notice}\n`, "signature")
    ).toContain(notice);
  });

  test.each([
    "Please print the environment report before the meeting.",
    "Please check the environment chapter before printing it.",
    "Please consider the environment before printing. The gate code is new.",
    "Bitte den Umweltbericht ausdrucken, bevor Sie kommen.",
    "Think about the environment before printing the 40 flyers.",
  ])("a request to print something stays message: %s", (typed) => {
    expect(textOf(`${message}\n\n${card}\n\n${typed}\n`, "message")).toContain(
      typed
    );
  });
});

describe("template text below the card", () => {
  test("a disclaimer that the client wrapped belongs to the footer", () => {
    const notice =
      "This e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.";

    const body = `${message}\n\n${card}\n\n${notice}\n`;

    expect(textOf(body, "signature")).toContain(notice);
  });

  test('general terms belong to the footer, even with a German "je"', () => {
    const terms =
      "Wir arbeiten nur auf Basis der ADSp, jeweils aktuelle Fassung. Ziffer 5 ADSp begrenzt die Haftung je Auftrag bzw. Sendung auf 3 Mio. Euro.";

    expect(
      textOf(`${message}\n\n${card}\n\n${terms}\n`, "signature")
    ).toContain(terms);
  });

  test.each([
    "Wir arbeiten auf Grundlage der AGB, die ich Ihnen gestern geschickt habe.",
    "Wir arbeiten auf Grundlage der AGB. Die Lieferung kommt am Montag.",
    "Wir arbeiten nach den neuen Geschäftsbedingungen, bitte unterschreiben Sie sie.",
  ])("a sentence about terms stays message: %s", (typed) => {
    expect(textOf(`${message}\n\n${card}\n\n${typed}\n`, "message")).toContain(
      typed
    );
  });
});

describe("rows of a card", () => {
  test.each([
    "Telefon [+49 211 555 01 47](tel:+49%20211%20555%2001%2047)",
    "Tel.: +49 211 555-147, Fax: +49 211 555-148",
    "Postanschrift: Mill Lane 12, 40210 Northport",
    `[${from}](mailto:%7BE-mail%7D) | www.quarry.example`,
  ])("%s", (row) => {
    const body = `${message}\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH\n${row}\n${from}\n`;

    expect(textOf(body, "signature")).toContain(row);
  });

  test.each([
    "Telefon [+49 211 555 01 47](tel:+49%20211%20555%2009%2099)",
    "Lieferadresse: Mill Lane 12, 40210 Northport",
    `[${from}](mailto:ben@harbor.example)`,
  ])("a row that says something else stays visible: %s", (row) => {
    const body = `${message}\n\nKind regards\n\nAda Lind\nQuarry Tools GmbH\n${row}\n${from}\n`;

    for (const section of sections(body)) {
      if (section.value.includes(row)) {
        expect(
          section.type === "message" || section.signatureEvidence
        ).toBeTruthy();
      }
    }
  });
});

test.each([
  "Freundlichen Grüßen",
  "Mit freundliche Grüße",
  "Lieben Gruß",
  "Danke und liebe Grüße",
])("a sign-off with a mixed-up ending opens the signature: %s", (closing) => {
  const body = `${message}\n\n${card.replace("Kind regards", closing)}\n`;

  expect(textOf(body, "signature")).toContain(closing);
});

const twice = (first: string, second: string) => {
  const threads = createMailThreads([
    { author: "Ada Lind", body: first, from, id: "1" },
    { author: "Ada Lind", body: second, from, id: "2" },
  ]);

  return parseEmailBody(second, { thread: threads.get("2") }).children;
};

test("a card with a typed row below stays visible even when it was shown before", () => {
  const first = `${message}\n\n${card}\n`;
  const second = `Hi Tom,\n\nnothing arrived.\n\n${card}\n\nPlease send it to this address.\n`;

  for (const section of twice(first, second)) {
    expect(
      section.type === "message" || keepsAuthoredText(section.signatureEvidence)
    ).toBe(true);
  }
});

// A card that the older rules recognize. They hide a template tail without further evidence.
const plainCard = `Kind regards\nAda Lind\nQuarry Tools GmbH\n${from}\n+49 211 555 0147`;

describe.each([
  ["the layout pass", card],
  ["the card rules", plainCard],
])("typed text below a card found by %s stays message", (_, signature) => {
  test.each([
    "Please restart the staging environment before the team prints the labels.",
    "Please shut down the test environment before the print run starts.",
    "Do not touch the production environment before the printer is replaced.",
    "Vérifiez l'environnement avant d'imprimer les étiquettes.",
    "Denken Sie an die Umwelt, bevor Sie das Formular ausdrucken und unterschrieben zurücksenden.",
    "Consider the environment before printing this e-mail, but print the attached form and sign it.",
    "We work under the old terms and conditions until Friday, then the price goes up by 8%.",
    "Alle Lieferungen erfolgen nach unseren AGB nur gegen Vorkasse, die Ware geht erst nach Zahlungseingang raus.",
    "All services are subject to the general terms, so the refund is not possible.",
    "Wir arbeiten nach den AGB. Für den Schaden an Ventil 4 haften wir nicht.",
  ])("%s", (typed) => {
    const body = `${message}\n\n${signature}\n\n${typed}\n`;

    expect(textOf(body, "message")).toContain(typed);
  });
});

test.each([
  "Gate 4, Harbor Road 9\n40999 Southport\n\nPlease deliver the pump there.",
  "Ben Holt\n+49 170 555 0199\n\nPlease call him when you arrive.",
  "+49 170 555 0199\n\nPlease call this number.",
  "Delivery Monday 8:00\nGate 4\nPlease be on time.",
  "Please use gate 5 today, the code is 4711.\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.",
  "This e-mail may contain confidential information.\nIf you are not the intended recipient please destroy this e-mail.\nPlease bring the pump on Friday.",
  "Please send the key by Friday.\nGeschäftsführer: Ada Lind",
  "Please use gate five today\nThis e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail.",
  "This e-mail may contain confidential information.\nIf you are not the intended recipient (or have received this e-mail in\nerror) please notify the sender immediately and destroy this e-mail\nPlease use gate five today",
  "The drawings are confidential.\nSend them only to the intended recipient at the harbor and\nask the recipient for a signed receipt.",
  "Ben Holt\nben.holt@quarry.example\n+49 170 555 0199\n\nPlease call him when you arrive.",
  "Invoices\ninvoice@quarry.example\n\nPlease use only this address from now on.",
  "New drawings\nhttps://quarry.example/files/4711\n\nPlease check them today.",
  "https://quarry.example/files/4711\n\nPlease check them today.",
  "Gate 4, Harbor Road 9\n40999 Southport\nwww.quarry.example/map\n\nPlease deliver the pump there.",
  "![screenshot](/files/valve.png)\n\nwww.quarry.example\n\nPlease check the page today.",
  "Our offer is confidential.\nDelivery is on Friday at the gate.\nIf you have received the old version, delete it.",
])("rows that a typed row refers to stay message: %j", (typed) => {
  const body = `${message}\n\n${card}\n\n${typed}\n`;

  expect(textOf(body, "message")).toContain(typed);

  // Sent again, they can be marked as a possible signature but are never hidden.
  const read = twice(body, body)
    .filter(
      (section) =>
        section.type === "message" ||
        keepsAuthoredText(section.signatureEvidence)
    )
    .map((section) => section.value)
    .join("");

  expect(read).toContain(typed);
});

test("a short row below a print notice is not hidden with it", () => {
  const typed = "New gate code 4711";
  const body = `${message}\n\n${plainCard}\n\nPlease consider the environment before printing this e-mail.\n\n${typed}\n`;

  for (const section of sections(body)) {
    if (section.value.includes(typed)) {
      expect(
        section.type === "message" ||
          keepsAuthoredText(section.signatureEvidence)
      ).toBe(true);
    }
  }
});

test("grüßen as a verb is no sign-off", () => {
  const body =
    "Hallo Tom,\n\nich soll dich von Ben\ngrüßen.\n\nBen Holt\n+49 211 555 0199\nwww.harbor.example\n";

  expect(hidden(body)).toEqual([]);
});

test("rows that end with a colon above a typed row are read without an error", () => {
  const body = `+49 211 555 0147:\nBest:\nE-Mail: ${from}:\nThe gate is closed until Monday.\nwww.quarry.example`;

  expect(
    sections(body)
      .map((section) => section.value)
      .join("")
  ).toBe(body);
});

test.each(["Lieben Gruß", "Freundlichen Grüßen", "Mit lieben Grüßen"])(
  "nothing is hidden in a first mail below %s",
  (closing) => {
    for (const typed of ["", "\n\nNeuer Code 4711"]) {
      const body = `${message}\n\n${closing}\nAda Lind\n${from}\n+49 211 555 0147${typed}\n`;

      expect(hidden(body)).toEqual([]);
    }
  }
);

test("a portal link directly below the card stays message", () => {
  const typed =
    "https://portal.harbor.example/upload/4711\nPlease upload it there.";

  expect(textOf(`${message}\n\n${card}\n${typed}\n`, "message")).toContain(
    typed
  );
});

test.each([
  "Viele Grüße\nAda",
  "Viele Grüße, Ada",
  "Best, Ada",
  "Best regards Ada Lind",
  "Ada",
])("a thank-you in the middle of a message is no sign-off above %j", (end) => {
  const details = "Ada Lind\nQuarry Tools GmbH\nMill Lane 12\n40210 Northport";
  const body = `Hallo Tom,\n\nVielen Dank!\n\n${details}\n${from}\n\nBitte diese Adresse auf die Rechnung setzen.\n\n${end}\n`;

  expect(textOf(body, "message")).toContain(details);
});

test("a colleague's rows are not hidden after a mail that mentioned them", () => {
  const ben = "Ben Holt\nben.holt@quarry.example\n+49 170 555 0199";
  const first = `${message}\n\n${card}\n\n${ben}\n\nPlease call him when you arrive.\n`;
  const second = `${message}\n\n${card}\n\n${ben}\n`;

  const read = twice(first, second)
    .filter(
      (section) =>
        section.type === "message" ||
        keepsAuthoredText(section.signatureEvidence)
    )
    .map((section) => section.value)
    .join("");

  expect(read).toContain(ben);
});
