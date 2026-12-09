import { describe, expect, test } from "vitest";

import type { BodyNode, MailBodyDocument } from "../src/body-document.ts";
import { parseBodyHtml } from "../src/body-html.ts";
import { renderMailBody } from "../src/body-render.ts";
import {
  htmlMailText,
  parseHtmlEmailBody,
  plainMailText,
} from "../src/html.ts";
import { parseEmailBody } from "../src/index.ts";

// All names, companies and addresses below are invented.
const request = "Can you send twelve blue jars by Friday?";

const sections = (html: string) =>
  parseHtmlEmailBody(html).document.children.map(({ type, value }) => [
    type,
    value.trim(),
  ]);

const types = (html: string) =>
  parseHtmlEmailBody(html).document.children.map(({ type }) => type);

const storedTypes = (html: string) =>
  parseEmailBody(htmlMailText(html)).children.map(({ type }) => type);

const visible = (html: string) =>
  parseHtmlEmailBody(html)
    .document.children.filter(({ type }) => type === "message")
    .map(({ value }) => value)
    .join("");

const historyNodes = (document: MailBodyDocument | BodyNode): BodyNode[] => {
  if ("type" in document && document.type === "text") {
    return [];
  }

  const own =
    document.type === "element" && document.attributes?.replyHistory
      ? [document]
      : [];

  return [...own, ...document.children.flatMap(historyNodes)];
};

const richHistory = (html: string) =>
  historyNodes(parseBodyHtml(html))
    .map((node) => renderMailBody({ children: [node], type: "document" }))
    .join("");

interface Language {
  name: string;
  from: string;
  sent: string;
  to: string;
  subject: string;
  forward: string;
  reply: string;
}

// Outlook writes localized labels and subject prefixes. PL is not in the text
// parser's vocabulary, so it proves the HTML markers work without it.
const languages: Language[] = [
  {
    forward: "FW",
    from: "From",
    name: "en",
    reply: "RE",
    sent: "Sent",
    subject: "Subject",
    to: "To",
  },
  {
    forward: "WG",
    from: "Von",
    name: "de",
    reply: "AW",
    sent: "Gesendet",
    subject: "Betreff",
    to: "An",
  },
  {
    forward: "TR",
    from: "De",
    name: "fr",
    reply: "RE",
    sent: "Envoyé",
    subject: "Objet",
    to: "À",
  },
  {
    forward: "Doorst",
    from: "Van",
    name: "nl",
    reply: "Antw",
    sent: "Verzonden",
    subject: "Onderwerp",
    to: "Aan",
  },
  {
    forward: "RV",
    from: "De",
    name: "es",
    reply: "RE",
    sent: "Enviado",
    subject: "Asunto",
    to: "Para",
  },
  {
    forward: "I",
    from: "Da",
    name: "it",
    reply: "R",
    sent: "Inviato",
    subject: "Oggetto",
    to: "A",
  },
  {
    forward: "ENC",
    from: "De",
    name: "pt",
    reply: "RES",
    sent: "Enviado",
    subject: "Assunto",
    to: "Para",
  },
  {
    forward: "PD",
    from: "Od",
    name: "pl",
    reply: "Odp",
    sent: "Wysłane",
    subject: "Temat",
    to: "Do",
  },
];

// The text parser knows these header labels and forward prefixes, so stored
// text keeps the forward visible as well. The HTML entry point needs neither.
const textVocabulary = new Set(["en", "de", "fr", "es"]);

const headerRows = (language: Language, prefix: string) =>
  [
    `<b>${language.from}:</b> Wren Holt &lt;wren@example.test&gt;`,
    `<b>${language.sent}:</b> 3.03.2025 10:00`,
    `<b>${language.to}:</b> Kiln Desk`,
    `<b>${language.subject}:</b> ${prefix}: Jar order`,
  ].join("<br>");

const outlookWeb = (language: Language, prefix: string) =>
  [
    "<div>Please handle the request below.</div>",
    '<div id="appendonsend"></div><hr style="display:inline-block;width:98%" tabindex="-1">',
    `<div id="divRplyFwdMsg" dir="ltr"><font face="Calibri">${headerRows(language, prefix)}</font><div>&nbsp;</div></div>`,
    `<div>${request}</div>`,
  ].join("");

const outlookDesktop = (language: Language, prefix: string, style: string) =>
  [
    '<div class="WordSection1"><p class="MsoNormal">Please handle the request below.</p>',
    `<div><div style="${style}"><p class="MsoNormal">${headerRows(language, prefix)}</p></div></div>`,
    `<p class="MsoNormal">&nbsp;</p><p class="MsoNormal">${request}</p></div>`,
  ].join("");

const desktopStyles = [
  "border:none;border-top:solid #E1E1E1 1.0pt;padding:3.0pt 0cm 0cm 0cm",
  "border:none;border-top:solid #B5C4DF 1.0pt;padding:3.0pt 0in 0in 0in",
  "mso-element:para-border-div;border:none;border-top:solid #E1E1E1 1.0pt;padding:3.0pt 0in 0in 0in",
];

describe("Outlook header blocks", () => {
  test.each(languages)(
    "a forwarded message in Outlook on the web stays visible ($name)",
    (language) => {
      const html = outlookWeb(language, language.forward);

      expect(types(html)).toEqual(["message"]);
      expect(visible(html)).toContain(request);
      expect(richHistory(html)).toBe("");

      if (textVocabulary.has(language.name)) {
        expect(storedTypes(html)).toEqual(["message"]);
      }
    }
  );

  test.each(languages)(
    "a reply header in Outlook on the web starts history ($name)",
    (language) => {
      const html = outlookWeb(language, language.reply);

      expect(types(html)).toEqual(["message", "quote"]);
      expect(visible(html)).not.toContain(request);
      expect(richHistory(html)).toContain(request);
    }
  );

  test.each(
    languages.flatMap((language) =>
      desktopStyles.map((style) => ({ language, name: language.name, style }))
    )
  )(
    "a Word-based Outlook header starts history in any language ($name)",
    ({ language, style }) => {
      const html = outlookDesktop(language, language.reply, style);

      expect(sections(html)).toEqual([
        ["message", "Please handle the request below."],
        ["quote", expect.stringContaining(`> ${request}`)],
      ]);
      expect(richHistory(html)).toContain(request);
      expect(richHistory(html)).not.toContain("Please handle");
    }
  );

  test.each(languages)(
    "a forwarded message under a Word-based Outlook header stays visible ($name)",
    (language) => {
      const html = outlookDesktop(language, language.forward, desktopStyles[0]);

      expect(types(html)).toEqual(["message"]);
      expect(visible(html)).toContain(request);
      expect(richHistory(html)).toBe("");

      if (textVocabulary.has(language.name)) {
        expect(storedTypes(html)).toEqual(["message"]);
      }
    }
  );

  test("an authored box with the same border but no header fields stays visible", () => {
    const html = `<p>Note:</p><div style="${desktopStyles[0]}"><p>${request}</p></div><p>Thanks.</p>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });
});

interface Forward {
  name: string;
  gmail: string;
  apple: string;
  labels: [string, string, string, string];
}

const forwards: Forward[] = [
  {
    apple: "Begin forwarded message:",
    gmail: "Forwarded message",
    labels: ["From", "Subject", "Date", "To"],
    name: "en",
  },
  {
    apple: "Anfang der weitergeleiteten Nachricht:",
    gmail: "Weitergeleitete Nachricht",
    labels: ["Von", "Betreff", "Datum", "An"],
    name: "de",
  },
  {
    apple: "Début du message réexpédié :",
    gmail: "Message transféré",
    labels: ["De", "Objet", "Date", "À"],
    name: "fr",
  },
  {
    apple: "Begin doorgestuurd bericht:",
    gmail: "Doorgestuurd bericht",
    labels: ["Van", "Onderwerp", "Datum", "Aan"],
    name: "nl",
  },
  {
    apple: "Comienzo del mensaje reenviado:",
    gmail: "Mensaje reenviado",
    labels: ["De", "Asunto", "Fecha", "Para"],
    name: "es",
  },
  {
    apple: "Inizio messaggio inoltrato:",
    gmail: "Messaggio inoltrato",
    labels: ["Da", "Oggetto", "Data", "A"],
    name: "it",
  },
  {
    apple: "Início da mensagem reencaminhada:",
    gmail: "Mensagem encaminhada",
    labels: ["De", "Assunto", "Data", "Para"],
    name: "pt",
  },
  {
    apple: "Początek przekazywanej wiadomości:",
    gmail: "Przekazana wiadomość",
    labels: ["Od", "Temat", "Data", "Do"],
    name: "pl",
  },
  {
    // Not in the forward vocabulary: the header structure alone decides.
    apple: "Yönlendirilen ileti başlangıcı:",
    gmail: "Yönlendirilen ileti",
    labels: ["Kimden", "Konu", "Tarih", "Kime"],
    name: "tr",
  },
];

// Stored text relies on the text parser's forward vocabulary when the header
// below the introduction carries a date label it knows.
const storedForwardVocabulary = new Set(["en", "de"]);

const storedGmailForwards = new Set([
  "en",
  "de",
  "fr",
  "es",
  "it",
  "pt",
  "pl",
  "tr",
]);

const gmailForward = ({ gmail, labels }: Forward) =>
  [
    '<div dir="ltr">Please handle the request below.<br><br>',
    `<div class="gmail_quote"><div dir="ltr" class="gmail_attr">---------- ${gmail} ---------<br>`,
    `${labels[0]}: <strong class="gmail_sendername" dir="auto">Wren Holt</strong> <span dir="auto">&lt;<a href="mailto:wren@example.test">wren@example.test</a>&gt;</span><br>`,
    `${labels[2]}: 3.03.2025 10:00<br>${labels[1]}: Jar order<br>${labels[3]}: &lt;desk@example.test&gt;<br></div><br><br>`,
    `<div dir="ltr">${request}</div></div></div>`,
  ].join("");

const appleForward = ({ apple, labels }: Forward) =>
  [
    "<div>Please handle the request below.</div>",
    '<div><br><blockquote type="cite"><div>',
    apple,
    '</div><br class="Apple-interchange-newline">',
    `<div style="margin-top:0px"><span><b>${labels[0]}: </b></span><span>Wren Holt &lt;<a href="mailto:wren@example.test">wren@example.test</a>&gt;<br></span></div>`,
    `<div style="margin-top:0px"><span><b>${labels[1]}: </b></span><span><b>Jar order</b><br></span></div>`,
    `<div style="margin-top:0px"><span><b>${labels[2]}: </b></span><span>3.03.2025 10:00:00 CET<br></span></div>`,
    `<div style="margin-top:0px"><span><b>${labels[3]}: </b></span><span>Kiln Desk &lt;<a href="mailto:desk@example.test">desk@example.test</a>&gt;<br></span></div>`,
    `<br><div>${request}</div></blockquote></div>`,
  ].join("");

describe("forwarded messages", () => {
  test.each(forwards)(
    "a Gmail forward stays visible and unmarked ($name)",
    (forward) => {
      const html = gmailForward(forward);

      expect(types(html)).toEqual(["message"]);
      expect(visible(html)).toContain(request);
      expect(richHistory(html)).toBe("");

      if (storedGmailForwards.has(forward.name)) {
        expect(storedTypes(html)).toEqual(["message"]);
      }
    }
  );

  test("a quotation inside a Gmail forward is not history of this message", () => {
    const html = `<p>Please handle.</p><div class="gmail_quote"><div class="gmail_attr">---------- Forwarded message ---------<br>From: Wren Holt &lt;wren@example.test&gt;</div><blockquote class="gmail_quote">${request}</blockquote></div>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });

  test("an older Gmail forward without an attribution block stays visible", () => {
    const html = `<p>Please handle.</p><div class="gmail_quote">---------- Forwarded message ----------<br>From: <b class="gmail_sendername">Wren Holt</b><br>Subject: Jar order<br><br><br><div dir="ltr">${request}</div></div>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });

  test("Gmail's compose container around the note and the forward is not history", () => {
    const html = `<div class="gmail_quote gmail_quote_container"><div dir="ltr">Please handle the request below.</div>${gmailForward(forwards[0])}</div>`;

    expect(types(html)).toEqual(["message"]);
    expect(htmlMailText(html)).toMatch(/^Please handle the request below\./u);
    expect(richHistory(html)).toBe("");
  });

  test.each(forwards)(
    "an Apple Mail forward stays visible and unmarked ($name)",
    (forward) => {
      const html = appleForward(forward);

      expect(types(html)).toEqual(["message"]);
      expect(visible(html)).toContain(request);
      expect(richHistory(html)).toBe("");
      expect(renderMailBody(parseBodyHtml(html))).toContain(
        "<blockquote><div>"
      );

      if (storedForwardVocabulary.has(forward.name)) {
        expect(storedTypes(html)).toEqual(["message"]);
      }
    }
  );

  test("an Apple Mail reply whose quote starts with labelled lines stays history", () => {
    const html = `<p>Done.</p><div>On Monday, Wren Holt wrote:</div><blockquote type="cite"><div>Agenda:</div><div>Room: Kiln 2</div><div>Time: 10:00</div><div>Host: Wren</div><div>${request}</div></blockquote>`;

    expect(types(html)).toEqual(["message", "quote"]);
    expect(richHistory(html)).toContain(request);
  });
});

describe("Gmail quotations", () => {
  const inline = [
    '<div dir="ltr">Please change this sentence:<br>',
    '<blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex;border-left:1px solid rgb(204,204,204);padding-left:1ex">Returns are accepted within thirty days.</blockquote>',
    "<div>to five days.</div></div>",
  ].join("");

  test("a quotation formatted in the composer stays the author's text", () => {
    expect(richHistory(inline)).toBe("");
    expect(renderMailBody(parseBodyHtml(inline))).toContain(
      "<blockquote>Returns are accepted"
    );
    expect(types(inline)).toEqual(["message"]);
    expect(storedTypes(inline)).toEqual(["message"]);
  });

  test("a Gmail quotation after Gmail's attribution block is history", () => {
    const html = `<p>Done.</p><div class="gmail_attr">pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):</div><blockquote class="gmail_quote">${request}</blockquote>`;

    expect(richHistory(html)).toContain(request);
  });

  const attributions = [
    ["en", "On Mon, 3 Mar 2025 at 10:00, Wren Holt <wren@example.test> wrote:"],
    [
      "de",
      "Am Mo., 3. März 2025 um 10:00 Uhr schrieb Wren Holt <wren@example.test>:",
    ],
    [
      "fr",
      "Le lun. 3 mars 2025 à 10:00, Wren Holt <wren@example.test> a écrit :",
    ],
    ["nl", "Op ma 3 mrt 2025 om 10:00 schreef Wren Holt <wren@example.test>:"],
    [
      "es",
      "El lun, 3 mar 2025 a las 10:00, Wren Holt (<wren@example.test>) escribió:",
    ],
    [
      "it",
      "Il giorno lun 3 mar 2025 alle ore 10:00 Wren Holt <wren@example.test> ha scritto:",
    ],
    [
      "pt",
      "Em seg., 3 de mar. de 2025 às 10:00, Wren Holt <wren@example.test> escreveu:",
    ],
    [
      "pl",
      "pon., 3 mar 2025 o 10:00 Wren Holt <wren@example.test> napisał(a):",
    ],
  ];

  test.each(attributions)(
    "Gmail's attribution block marks history in any language (%s)",
    (name, line) => {
      const escaped = line.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      const html = `<div dir="ltr">Thanks, done.</div><br><div class="gmail_quote"><div dir="ltr" class="gmail_attr">${escaped}<br></div><blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex">${request}</blockquote></div>`;

      expect(sections(html)).toEqual([
        ["message", "Thanks, done."],
        ["quote", `> ${line}\n\n> ${request}`],
      ]);
      expect(richHistory(html)).toContain(escaped);

      // Stored text needs an attribution the text parser knows; PL stays visible there.
      expect(storedTypes(html)).toEqual(
        name === "pl" ? ["message"] : ["message", "quote"]
      );
    }
  );

  test("an answer typed between two quoted parts in Gmail's wrapper stays visible", () => {
    const answer = "Twelve, and please add lids.";

    const html = [
      '<div dir="ltr">See my answer below.</div><br>',
      '<div class="gmail_quote"><div dir="ltr" class="gmail_attr">pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):<br></div>',
      '<blockquote class="gmail_quote">How many jars do you need?</blockquote>',
      `<div>${answer}</div>`,
      '<blockquote class="gmail_quote">Kind regards, Wren</blockquote></div>',
    ].join("");

    expect(visible(html)).toContain(answer);
    expect(visible(html)).not.toContain("How many jars");
    expect(richHistory(html)).not.toContain(answer);
    expect(richHistory(html)).toContain("How many jars");
    expect(richHistory(html)).toContain("napisał(a)");
  });

  test("the same attribution outside Gmail's markup stays visible", () => {
    const html = `<div>Thanks, done.</div><div>pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):</div><blockquote>${request}</blockquote>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });
});

describe("Thunderbird and Yahoo wrappers", () => {
  const prefixes = [
    ["en", "On 03.03.2025 10:00, Wren Holt wrote:"],
    ["de", "Am 03.03.25 um 10:00 schrieb Wren Holt:"],
    ["pl", "W dniu 3.03.2025 o 10:00, Wren Holt pisze:"],
  ];

  test.each(prefixes)(
    "Thunderbird's attribution block belongs to its cited reply (%s)",
    (_name, line) => {
      const html = `<p>Thanks, done.</p><div class="moz-cite-prefix">${line}<br></div><blockquote type="cite" cite="mid:jar-1@example.test"><p>${request}</p></blockquote>`;

      expect(sections(html)).toEqual([
        ["message", "Thanks, done."],
        ["quote", `> ${line}\n\n> ${request}`],
      ]);
      expect(richHistory(html)).toContain(line);
    }
  );

  test("a hidden Thunderbird prefix cannot pull authored text into history", () => {
    const html = `<div>Thanks, done.</div><div class="moz-cite-prefix" style="display:none">W dniu 3.03.2025 Wren Holt pisze:</div><blockquote type="cite"><p>${request}</p></blockquote>`;

    expect(richHistory(html)).not.toContain("Thanks, done.");
    expect(visible(html)).toContain("Thanks, done.");
  });

  test("a Thunderbird prefix class before an authored quotation stays visible", () => {
    const html = `<p>Thanks.</p><div class="moz-cite-prefix">W dniu 3.03.2025 Wren Holt pisze:</div><blockquote><p>${request}</p></blockquote>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });

  test.each(["yahoo_quoted", "ydp9b1f0a55yahoo_quoted"])(
    "a Yahoo reply wrapper is history in any language (%s)",
    (name) => {
      const html = `<div>Thanks, done.</div><div class="${name}" id="${name}_1"><div><div>W poniedziałek, 3 marca 2025 10:00 Wren Holt napisał(a):</div><div><br></div><div>${request}</div></div></div>`;

      expect(types(html)).toEqual(["message", "quote"]);
      expect(visible(html)).not.toContain(request);
      expect(richHistory(html)).toContain(request);
    }
  );

  test("a Yahoo wrapper around a forwarded message stays visible", () => {
    const html = `<div>Please handle.</div><div class="yahoo_quoted"><div>----- Forwarded Message -----</div><div>From: Wren Holt</div><div>${request}</div></div>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });

  test("a class that only contains the Yahoo name is no wrapper", () => {
    const html = `<div>Thanks.</div><div class="not_yahoo_quoted">${request}</div>`;

    expect(types(html)).toEqual(["message"]);
    expect(richHistory(html)).toBe("");
  });
});

describe("Proton Mail signature block", () => {
  const block =
    '<div class="protonmail_signature_block"><div class="protonmail_signature_block-user">Wren Holt<br>Kiln Desk</div><div class="protonmail_signature_block-proton">Sent with <a href="https://proton.me/">Proton Mail</a> secure email.</div></div>';

  test("the signature block and its footer are a signature", () => {
    const html = `<div>${request}</div><div><br></div>${block}`;

    expect(sections(html)).toEqual([
      ["message", request],
      [
        "signature",
        "-- \nWren Holt\nKiln Desk\nSent with Proton Mail secure email.",
      ],
    ]);
    expect(
      plainMailText(
        `${request}\n\nWren Holt\nKiln Desk\nSent with Proton Mail secure email.`,
        html
      )
    ).toBe(
      `${request}\n\n-- \nWren Holt\nKiln Desk\nSent with Proton Mail secure email.`
    );
    expect(renderMailBody(parseBodyHtml(html))).toContain(
      '<div class="moz-signature">'
    );
  });

  test("authored text after the signature block stays visible", () => {
    const html = `${block}<div>${request}</div>`;

    expect(sections(html).at(-1)).toEqual(["message", request]);
  });
});
