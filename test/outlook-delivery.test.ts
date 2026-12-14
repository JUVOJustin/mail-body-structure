import { expect, test } from "vitest";

import { createMailThreads, parseEmailBody } from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";

const intro = "My comments are below.";

const questions = [
  "Which colours do you prefer?",
  "Can we print in colour?",
  "Is the cover ready?",
  "When should the proof arrive?",
];

const sender = "lee@studio.example";

const header = [
  "From: Lee &lt;lee@studio.example&gt;",
  "Sent: Friday",
  "Subject: Re: Prints",
];

const paragraphs = (rows: string[]) =>
  htmlMailMarkdown(rows.map((line) => `<p>${line}</p>`).join(""));

const compare = (
  prior: string[],
  copy: string[],
  older = "",
  asHtml = false
) => {
  const body = asHtml
    ? paragraphs([intro, ...header, ...copy])
    : [intro, ...header, ...copy].join("\r\n");

  const thread = createMailThreads([
    { author: "Kim", id: "older", body: older },
    { author: "Lee", id: "sent", from: sender, body: prior.join("\n") },
    { author: "Kim", id: "reply", body },
  ]).get("reply");

  let refined = false;

  const parts = parseEmailBody(body, {
    thread,
    refineQuotedFooter: () => {
      refined = true;
    },
  }).children;

  expect(parts.map((part) => part.value).join("")).toBe(body);

  const answer = parts
    .filter((p) => p.type === "message")
    .map((p) => p.value.trim())
    .join("\n");

  return { parts, answer, refined };
};

test("an insertion into a complete copy is new even if the same words appeared earlier", () => {
  for (const reply of [
    "Ja",
    "Yes\nOn Friday",
    "موافق",
    "了解しました",
    "D’accord",
    "No\nNot yet",
  ]) {
    for (const at of [0, 1, questions.length]) {
      const copy = questions.toSpliced(at, 0, ...reply.split("\n"));

      for (const earlier of ["", reply]) {
        const { answer } = compare(questions, copy, earlier);
        expect(answer.replaceAll("\r", "")).toBe(`${intro}\n${reply}`);
      }
    }
  }
});

test("a short answer can repeat a line of the quoted message itself", () => {
  const prior = ["Yes", ...questions];
  expect(compare(prior, [...prior, "Yes"]).answer).toBe(`${intro}\nYes`);
});

test("quoting, blank lines, line wrapping and inline images do not create answers", () => {
  for (const copy of [
    questions,
    questions.flatMap((line) => [line, ""]),
    questions.with(1, "Can we print\nin colour?"),
    questions.map((line) => `> ${line}`),
    questions.toSpliced(1, 0, "![logo](cid:logo)"),
  ]) {
    expect(compare(questions, copy).answer).toBe(intro);
  }
});

test("a nested quote remains history when an answer follows it", () => {
  const nested = ["On Friday, Pip wrote:", "> Could you send a print sample?"];

  for (const reply of ["", "Ja", "We can ship tomorrow."]) {
    const { answer } = compare(
      questions,
      [...questions, ...nested, reply],
      reply
    );

    expect(answer).toBe([intro, reply].filter(Boolean).join("\n"));
  }
});

const tip =
  'You don’t often get email from lee@studio.example. <a href="https://aka.ms/LearnAboutSenderIdentification">Learn why this is important</a>';

const policy = '<a href="https://studio.example/privacy">Details</a>';

const contact = [
  "Orchid Print GmbH",
  "Telefon: +49 30 555 0111",
  "E-Mail: desk@studio.example",
];

const numbers = ["Tax ID: 12343226", "HRB 4321"];
const fields = ["Vertreten durch Alex Gray", "Marktstr. 17", "12345 Nordstadt"];
const sent = [...questions, "-- ", ...contact, ...fields, ...numbers];

const details = [
  "Vertreten durch: Alex Gray (Geschäftsführer)",
  "Marktstraße 17",
  "12345 Nordstadt, Deutschland",
];

const en = [
  "<b>Privacy information</b>",
  `We process your personal data to answer enquiries under Art. 6 GDPR. ${policy}.`,
];

const de = [
  "<b>Datenschutzinformationen</b>",
  `Zur Bearbeitung Ihrer Nachricht verarbeiten wir Ihre personenbezogenen Daten auf Grundlage von Art. 6 DSGVO. ${policy}.`,
];

const gateway = [...contact, ...details, numbers.join(" - "), ...de, ...en];

test("alternate layouts of the same delivered card stay inside the matched mail", () => {
  for (const extra of [
    gateway,
    [...contact, ...numbers, ...en],
    [
      ...contact,
      numbers.join(" | "),
      en[0],
      en[1].replace("GDPR. ", "GDPR. For details, please consult our "),
    ],
    [...contact, numbers.toReversed().join(" | "), ...en],
    [
      contact[0],
      ...details,
      contact[2],
      contact[1],
      numbers.join(" · "),
      ...de,
    ],
  ]) {
    const { parts, answer, refined } = compare(
      sent,
      [tip, ...sent, ...extra],
      "",
      true
    );

    expect(answer).toBe(intro);
    expect(parts.map((part) => part.type)).toEqual(["message", "quote"]);
    expect(parts[1].quoted?.map((mail) => mail.messageId)).toEqual(["sent"]);
    expect(refined).toBe(false);
    const reply = sent.toSpliced(2, 0, "Yes");
    expect(
      compare(sent, [...reply, ...extra, "No"], "Yes\nNo", true).answer
    ).toBe(`${intro}\nYes\nNo`);
  }
});

test("a new value, an unrelated request or an unverified source must stay visible", () => {
  for (const [field, change] of [
    [contact[1], "Telefon: +49 30 555 0199"],
    [contact[2], "E-Mail: sam@studio.example"],
    [details[0], "Vertreten durch: Jo Ray (Geschäftsführer)"],
    [details[1], "Marktstraße 19"],
    [details[2], "54321 Westhafen, Deutschland"],
    [numbers.join(" - "), "Tax ID: 12343226 - HRB 9999"],
    [
      en[1],
      `Please review the processing of personal data under Art. 6 GDPR. ${policy}.`,
    ],
    [
      en[1],
      en[1].replace("GDPR. ", "GDPR. Please consult your team before opening "),
    ],
    [en[1], en[1].replace("GDPR. ", "GDPR. Please review my draft. See ")],
    [en[1], en[1].replace("GDPR. ", "GDPR. Kindly confirm the new dates. ")],
    [en[1], en[1].replace("GDPR. ", "GDPR. Merci de confirmer la date. ")],
    [
      en[1],
      en[1]
        .replace("GDPR. ", "GDPR. Please consult our ")
        .replace("Details", "Please call me"),
    ],
    [de[1], `${de[1]} Bitte bis morgen bestätigen.`],
  ]) {
    const altered = gateway.with(gateway.indexOf(field), change);
    expect(compare(sent, [...sent, ...altered], "", true).answer).toContain(
      paragraphs([change])
    );
  }

  expect(
    compare(questions, [...sent, ...gateway], sent.join("\n"), true).answer
  ).toContain(details[0]);
});

test("a tip requires both the header mailbox and the entire provider notice", () => {
  for (const changed of [
    tip.replace("lee@", "other@"),
    tip.replace("aka.ms", "other.example"),
    `Please investigate: ${tip}`,
    `${tip} Call me.`,
  ]) {
    expect(
      compare(questions, [changed, ...questions], "", true).answer
    ).toContain(paragraphs([changed]));
  }
});
