import type { MailStructureKind, MailStructureSource } from "../src/index.ts";

/** A section type of the parsed document. */
export type Kind = "message" | "quote" | "signature";

/** A section by its type alone, or by type and trimmed value (exact text or a pattern). */
export type SectionExpectation =
  | readonly [Kind]
  | readonly [Kind, string | RegExp];

/** Texts that must be part of a view, and texts that must not. */
export interface Texts {
  has?: readonly string[];
  lacks?: readonly string[];
}

/**
 * What `htmlMailStructure` stores for the mail, read back with `parseEmailBody(text,
 * { structure })`: the range kinds (or kind and source), the sections, the authored text
 * (exact as `authoredIs`, or texts it has and lacks) and texts the stored text holds.
 */
export interface StructuredExpectation {
  ranges?: readonly (
    | readonly [MailStructureKind]
    | readonly [MailStructureKind, MailStructureSource]
  )[];
  parts?: readonly SectionExpectation[];
  authoredIs?: string;
  authored?: Texts;
  text?: readonly string[];
}

/**
 * One client body and what each view of it shows:
 * - `sections`: `parseHtmlEmailBody(html)`; every case also checks that the section values join
 *   to the normalized text at their offsets.
 * - `visible`: the joined message sections; `rich`: the rendered reply history of the body tree
 *   (`"none"` when there is none); `rendered`: a fragment of the rendered body tree.
 * - `stored`: the section types of `parseEmailBody(htmlMailText(html))`; `storedText`: a pattern
 *   that the stored text matches; `structured`: the stored text with its structure.
 * - `plain`: `plainMailText(plain.text, html)` gives `plain.expected`.
 * - `mentions`: the text of every mention, in order.
 * - `gap`: the stored view is a known gap; `stored` records today's types.
 */
export interface ClientCase {
  id: string;
  client: string;
  lang: string;
  scenario: string;
  html: string;
  subject?: string;
  sections?: readonly SectionExpectation[];
  visible?: Texts;
  rich?: "none" | Texts;
  rendered?: string;
  stored?: readonly Kind[];
  storedText?: RegExp;
  structured?: StructuredExpectation;
  plain?: { text: string; expected: string };
  mentions?: readonly string[];
  gap?: { wanted: readonly Kind[]; note: string };
}

/** The request that every quoted or forwarded mail of this fixture holds. */
export const request = "Can you send twelve blue jars by Friday?";

/** A Gmail reply with its attribution block and quotation. */
export const gmailReply = `<div dir="ltr">${request}</div><br><div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Mar 2025 at 10:00, Wren Holt &lt;wren@example.test&gt; wrote:</div><blockquote class="gmail_quote">Our kiln opens at eight.</blockquote></div>`;

/** A request above a Gmail signature container. */
export const signed = `<div>${request}</div><div><br></div><div class="gmail_signature">Wren Holt<br>Kiln Desk<br>+44 20 7946 0000</div>`;

/** An Outlook reply header block with a subject. */
export const outlookHeader = (subject: string) =>
  `<div id="divRplyFwdMsg"><b>From:</b> Wren Holt &lt;wren@example.test&gt;<br><b>Sent:</b> Monday, 3 March 2025 10:00<br><b>To:</b> Kiln Desk<br><b>Subject:</b> ${subject}</div>`;

const quotation = (text: string) =>
  `<blockquote style="margin:0px 0px 0px 0.8ex;border-left:1px solid rgb(204,204,204);padding-left:1ex">${text}</blockquote>`;

interface Language {
  name: string;
  from: string;
  sent: string;
  to: string;
  subject: string;
  forward: string;
  reply: string;
}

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

const polishLabels =
  "Stored text knows no Polish Outlook header labels; the HTML markup is read in any language.";

const storedReply = (language: Language) =>
  language.name === "pl"
    ? {
        gap: { note: polishLabels, wanted: ["message", "quote"] as const },
        stored: ["message"] as const,
      }
    : { stored: ["message", "quote"] as const };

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

const outlook: ClientCase[] = [
  ...languages.map(
    (language) =>
      ({
        client: "outlook-web",
        html: outlookWeb(language, language.forward),
        id: `outlook-web-forward-${language.name}`,
        lang: language.name,
        rich: "none",
        scenario: "a forwarded message in Outlook on the web stays visible",
        sections: [["message"]],
        stored: ["message"],
        visible: { has: [request] },
      }) satisfies ClientCase
  ),
  ...languages.map(
    (language) =>
      ({
        client: "outlook-web",
        html: outlookWeb(language, language.reply),
        id: `outlook-web-reply-${language.name}`,
        lang: language.name,
        rich: { has: [request] },
        scenario: "a reply header in Outlook on the web starts history",
        sections: [["message"], ["quote"]],
        visible: { lacks: [request] },
        ...storedReply(language),
      }) satisfies ClientCase
  ),
  ...languages.flatMap((language) =>
    desktopStyles.map(
      (style, at) =>
        ({
          client: "outlook-word",
          html: outlookDesktop(language, language.reply, style),
          id: `outlook-word-reply-${language.name}-${at}`,
          lang: language.name,
          rich: { has: [request], lacks: ["Please handle"] },
          scenario:
            "a Word-based Outlook header starts history in any language",
          sections: [
            ["message", "Please handle the request below."],
            ["quote", new RegExp(`> ${request.replace("?", "\\?")}`, "u")],
          ],
          ...storedReply(language),
        }) satisfies ClientCase
    )
  ),
  ...languages.map(
    (language) =>
      ({
        client: "outlook-word",
        html: outlookDesktop(language, language.forward, desktopStyles[0]),
        id: `outlook-word-forward-${language.name}`,
        lang: language.name,
        rich: "none",
        scenario:
          "a forwarded message under a Word-based Outlook header stays visible",
        sections: [["message"]],
        stored: ["message"],
        visible: { has: [request] },
      }) satisfies ClientCase
  ),
  {
    client: "outlook-word",
    html: `<p>Note:</p><div style="${desktopStyles[0]}"><p>${request}</p></div><p>Thanks.</p>`,
    id: "outlook-word-border-without-header",
    lang: "en",
    rich: "none",
    scenario:
      "an authored box with the same border but no header fields stays visible",
    sections: [["message"]],
  },
];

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
    apple: "Yönlendirilen ileti başlangıcı:",
    gmail: "Yönlendirilen ileti",
    labels: ["Kimden", "Konu", "Tarih", "Kime"],
    name: "tr",
  },
];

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

const forwarded: ClientCase[] = [
  ...forwards.map(
    (forward) =>
      ({
        client: "gmail",
        html: gmailForward(forward),
        id: `gmail-forward-${forward.name}`,
        lang: forward.name,
        rich: "none",
        scenario: "a Gmail forward stays visible and unmarked",
        sections: [["message"]],
        stored: ["message"],
        visible: { has: [request] },
      }) satisfies ClientCase
  ),
  {
    client: "gmail",
    html: `<p>Please handle.</p><div class="gmail_quote"><div class="gmail_attr">---------- Forwarded message ---------<br>From: Wren Holt &lt;wren@example.test&gt;</div><blockquote class="gmail_quote">${request}</blockquote></div>`,
    id: "gmail-forward-with-quotation",
    lang: "en",
    rich: "none",
    scenario:
      "a quotation inside a Gmail forward is not history of this message",
    sections: [["message"]],
  },
  {
    client: "gmail",
    html: `<p>Please handle.</p><div class="gmail_quote">---------- Forwarded message ----------<br>From: <b class="gmail_sendername">Wren Holt</b><br>Subject: Jar order<br><br><br><div dir="ltr">${request}</div></div>`,
    id: "gmail-forward-without-attribution-block",
    lang: "en",
    rich: "none",
    scenario:
      "an older Gmail forward without an attribution block stays visible",
    sections: [["message"]],
  },
  {
    client: "gmail",
    html: `<div class="gmail_quote gmail_quote_container"><div dir="ltr">Please handle the request below.</div>${gmailForward(forwards[0])}</div>`,
    id: "gmail-compose-container",
    lang: "en",
    rich: "none",
    scenario:
      "Gmail's compose container around the note and the forward is not history",
    sections: [["message"]],
    storedText: /^Please handle the request below\./u,
  },
  ...forwards.map(
    (forward) =>
      ({
        client: "apple",
        html: appleForward(forward),
        id: `apple-forward-${forward.name}`,
        lang: forward.name,
        rendered: "<blockquote><div>",
        rich: "none",
        scenario: "an Apple Mail forward stays visible and unmarked",
        sections: [["message"]],
        stored: ["message"],
        visible: { has: [request] },
      }) satisfies ClientCase
  ),
  {
    client: "apple",
    html: `<p>Done.</p><div>On Monday, Wren Holt wrote:</div><blockquote type="cite"><div>Agenda:</div><div>Room: Kiln 2</div><div>Time: 10:00</div><div>Host: Wren</div><div>${request}</div></blockquote>`,
    id: "apple-reply-labelled-lines",
    lang: "en",
    rich: { has: [request] },
    scenario:
      "an Apple Mail reply whose quote starts with labelled lines stays history",
    sections: [["message"], ["quote"]],
  },
];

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
  ["pl", "pon., 3 mar 2025 o 10:00 Wren Holt <wren@example.test> napisał(a):"],
] as const;

const escapeHtml = (line: string) =>
  line.replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const inline = [
  '<div dir="ltr">Please change this sentence:<br>',
  '<blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex;border-left:1px solid rgb(204,204,204);padding-left:1ex">Returns are accepted within thirty days.</blockquote>',
  "<div>to five days.</div></div>",
].join("");

const gmail: ClientCase[] = [
  {
    client: "gmail",
    html: inline,
    id: "gmail-composer-quotation",
    lang: "en",
    rendered: "<blockquote>Returns are accepted",
    rich: "none",
    scenario: "a quotation formatted in the composer stays the author's text",
    sections: [["message"]],
    stored: ["message"],
  },
  {
    client: "gmail",
    html: [
      "<div>Two clauses need a change.</div>",
      quotation("Returns are accepted within thirty days."),
      "<div>Please make that fourteen days.</div>",
      quotation("Shipping is free above 50 euros."),
      "<div>That should be 80 euros.</div>",
    ].join(""),
    id: "gmail-composer-quotations-between-comments",
    lang: "en",
    scenario:
      "quotations the author formats between comments stay the author's text",
    sections: [["message"]],
    structured: { parts: [["message"]], text: ["> Returns are accepted"] },
  },
  {
    client: "gmail",
    html: `<p>Done.</p><div class="gmail_attr">pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):</div><blockquote class="gmail_quote">${request}</blockquote>`,
    id: "gmail-attribution-block-without-wrapper",
    lang: "pl",
    rich: { has: [request] },
    scenario: "a Gmail quotation after Gmail's attribution block is history",
  },
  ...attributions.map(
    ([name, line]) =>
      ({
        client: "gmail",
        html: `<div dir="ltr">Thanks, done.</div><br><div class="gmail_quote"><div dir="ltr" class="gmail_attr">${escapeHtml(line)}<br></div><blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex">${request}</blockquote></div>`,
        id: `gmail-attribution-${name}`,
        lang: name,
        rich: { has: [escapeHtml(line)] },
        scenario: "Gmail's attribution block marks history in any language",
        sections: [
          ["message", "Thanks, done."],
          ["quote", `> ${line}\n\n> ${request}`],
        ],
        ...(name === "pl"
          ? {
              gap: {
                note: "Stored text knows no Polish attribution wording; the HTML markup is read in any language.",
                wanted: ["message", "quote"] as const,
              },
              stored: ["message"] as const,
            }
          : { stored: ["message", "quote"] as const }),
      }) satisfies ClientCase
  ),
  {
    client: "gmail",
    html: [
      '<div dir="ltr">See my answer below.</div><br>',
      '<div class="gmail_quote"><div dir="ltr" class="gmail_attr">pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):<br></div>',
      '<blockquote class="gmail_quote">How many jars do you need?</blockquote>',
      "<div>Twelve, and please add lids.</div>",
      '<blockquote class="gmail_quote">Kind regards, Wren</blockquote></div>',
    ].join(""),
    id: "gmail-answer-between-quoted-parts",
    lang: "pl",
    rich: {
      has: ["How many jars", "napisał(a)"],
      lacks: ["Twelve, and please add lids."],
    },
    scenario:
      "an answer typed between two quoted parts in Gmail's wrapper stays visible",
    visible: {
      has: ["Twelve, and please add lids."],
      lacks: ["How many jars"],
    },
  },
  {
    client: "gmail",
    html: `<div>Thanks, done.</div><div>pon., 3 mar 2025 o 10:00 Wren Holt napisał(a):</div><blockquote>${request}</blockquote>`,
    id: "gmail-attribution-outside-markup",
    lang: "pl",
    rich: "none",
    scenario: "the same attribution outside Gmail's markup stays visible",
    sections: [["message"]],
  },
];

const prefixes = [
  ["en", "On 03.03.2025 10:00, Wren Holt wrote:"],
  ["de", "Am 03.03.25 um 10:00 schrieb Wren Holt:"],
  ["pl", "W dniu 3.03.2025 o 10:00, Wren Holt pisze:"],
] as const;

const wrappers: ClientCase[] = [
  ...prefixes.map(
    ([name, line]) =>
      ({
        client: "thunderbird",
        html: `<p>Thanks, done.</p><div class="moz-cite-prefix">${line}<br></div><blockquote type="cite" cite="mid:jar-1@example.test"><p>${request}</p></blockquote>`,
        id: `thunderbird-cite-prefix-${name}`,
        lang: name,
        rich: { has: [line] },
        scenario: "Thunderbird's attribution block belongs to its cited reply",
        sections: [
          ["message", "Thanks, done."],
          ["quote", `> ${line}\n\n> ${request}`],
        ],
      }) satisfies ClientCase
  ),
  {
    client: "thunderbird",
    html: `<div>Thanks, done.</div><div class="moz-cite-prefix" style="display:none">W dniu 3.03.2025 Wren Holt pisze:</div><blockquote type="cite"><p>${request}</p></blockquote>`,
    id: "thunderbird-hidden-cite-prefix",
    lang: "pl",
    rich: { lacks: ["Thanks, done."] },
    scenario:
      "a hidden Thunderbird prefix cannot pull authored text into history",
    visible: { has: ["Thanks, done."] },
  },
  {
    client: "thunderbird",
    html: `<p>Thanks.</p><div class="moz-cite-prefix">W dniu 3.03.2025 Wren Holt pisze:</div><blockquote><p>${request}</p></blockquote>`,
    id: "thunderbird-cite-prefix-above-authored-quotation",
    lang: "pl",
    rich: "none",
    scenario:
      "a Thunderbird prefix class before an authored quotation stays visible",
    sections: [["message"]],
  },
  ...["yahoo_quoted", "ydp9b1f0a55yahoo_quoted"].map(
    (name) =>
      ({
        client: "yahoo",
        html: `<div>Thanks, done.</div><div class="${name}" id="${name}_1"><div><div>W poniedziałek, 3 marca 2025 10:00 Wren Holt napisał(a):</div><div><br></div><div>${request}</div></div></div>`,
        id: `yahoo-reply-${name}`,
        lang: "pl",
        rich: { has: [request] },
        scenario: "a Yahoo reply wrapper is history in any language",
        sections: [["message"], ["quote"]],
        visible: { lacks: [request] },
      }) satisfies ClientCase
  ),
  {
    client: "yahoo",
    html: `<div>Please handle.</div><div class="yahoo_quoted"><div>----- Forwarded Message -----</div><div>From: Wren Holt</div><div>${request}</div></div>`,
    id: "yahoo-forward",
    lang: "en",
    rich: "none",
    scenario: "a Yahoo wrapper around a forwarded message stays visible",
    sections: [["message"]],
  },
  {
    client: "yahoo",
    html: `<div>Thanks.</div><div class="not_yahoo_quoted">${request}</div>`,
    id: "yahoo-lookalike-class",
    lang: "en",
    rich: "none",
    scenario: "a class that only contains the Yahoo name is no wrapper",
    sections: [["message"]],
  },
];

const protonBlock =
  '<div class="protonmail_signature_block"><div class="protonmail_signature_block-user">Wren Holt<br>Kiln Desk</div><div class="protonmail_signature_block-proton">Sent with <a href="https://proton.me/">Proton Mail</a> secure email.</div></div>';

const proton: ClientCase[] = [
  {
    client: "proton",
    html: `<div>${request}</div><div><br></div>${protonBlock}`,
    id: "proton-signature-block",
    lang: "en",
    plain: {
      expected: `${request}\n\n-- \nWren Holt\nKiln Desk\nSent with Proton Mail secure email.`,
      text: `${request}\n\nWren Holt\nKiln Desk\nSent with Proton Mail secure email.`,
    },
    rendered: '<div class="moz-signature">',
    scenario: "the signature block and its footer are a signature",
    sections: [
      ["message", request],
      [
        "signature",
        "-- \nWren Holt\nKiln Desk\nSent with Proton Mail secure email.",
      ],
    ],
  },
  {
    client: "proton",
    html: `<div>Thanks.</div>${protonBlock}<div>${request}</div>`,
    id: "proton-text-below-signature-block",
    lang: "en",
    scenario: "authored text after the signature block stays visible",
    sections: [["message"], ["signature"], ["message", request]],
  },
  {
    client: "proton",
    html: `${protonBlock}<div>${request}</div>`,
    id: "proton-signature-block-alone",
    lang: "en",
    scenario: "a signature block without authored text above it is no evidence",
    sections: [["message", new RegExp(request.replace("?", "\\?"), "u")]],
  },
];

const exampleCard =
  "Best regards,<br>River Linden<br>Grove Supply Ltd<br>river@grove.example<br>Tel: +1 (202) 555-0134";

const examples = [
  ["pre", `<pre>${exampleCard}</pre>`],
  [
    "table",
    `<table><tr><th>Example</th></tr><tr><td>${exampleCard}</td></tr></table>`,
  ],
] as const;

const archived =
  "Ready.<br>-- <br>Archive desk<br>On Friday, Pip wrote:<br>&gt; Earlier";

const outlookReply = (prefix: string, labels: readonly string[]) =>
  [
    "<div>Please use the blue jars.</div>",
    `<div id="${prefix}appendonsend"></div>`,
    '<hr style="display:inline-block;width:98%" tabindex="-1">',
    `<div id="${prefix}divRplyFwdMsg" dir="ltr"><font>`,
    labels
      .map(
        (label, at) =>
          `<b>${label}</b> ${["Wren", "Tuesday", "Ash", "Jars"][at]}`
      )
      .join("<br>"),
    "</font><div>&nbsp;</div></div>",
    "<div>Which jars should we use?</div>",
  ].join("");

const replyLabels = [
  ["pl", "", ["Od:", "Wysłane:", "Do:", "Temat:"]],
  ["ja", "x_", ["差出人:", "送信日時:", "宛先:", "件名:"]],
  ["de", "x_x_", ["Von:", "An:", "Cc:", "Betreff:"]],
] as const;

const markup: ClientCase[] = [
  {
    client: "generic",
    html: [
      "<p>The archive has three blue jars.</p>",
      "<p>On Sunday, Wren wrote:</p>",
      "<blockquote><p>How many jars remain?</p></blockquote>",
      '<div class="moz-signature">-- <br>Clay workshop</div>',
    ].join(""),
    id: "sections-address-normalized-text",
    lang: "en",
    scenario: "HTML sections address the normalized body text",
    sections: [
      ["message", "The archive has three blue jars."],
      ["quote", /> How many jars remain\?/u],
      ["signature", /Clay workshop/u],
    ],
  },
  ...["", "-- <br>"].map(
    (separator, at) =>
      ({
        client: "gmail",
        html: `<p>Booked.</p><div class="gmail_signature">${separator}Pottery desk</div><p>Please confirm the appointment by Friday.</p><div class="gmail_quote">On Monday, Wren wrote:<blockquote>What time?</blockquote></div>`,
        id: `gmail-signature-end-${at}`,
        lang: "en",
        scenario:
          "the end of a Gmail signature preserves a request before quoted history",
        sections: [
          ["message", "Booked."],
          ["signature", "-- \nPottery desk"],
          ["message", "Please confirm the appointment by Friday."],
          ["quote", "On Monday, Wren wrote:\n\n> What time?"],
        ],
      }) satisfies ClientCase
  ),
  {
    client: "apple",
    html: '<div><p>Booked 🚲</p>-- <br><div id="AppleMailSignature">-- <br>Harbor desk</div><div><blockquote type="cite">Ask <a href="mailto:p@example.test">@Pip</a><blockquote type="cite">Earlier</blockquote></blockquote><blockquote type="cite">More history</blockquote></div><p>Answer <a href="mailto:r@example.test">@Robin</a></p><blockquote type="cite" class="selected Apple-paste-as-quotation">Excerpt</blockquote><blockquote>Another excerpt</blockquote></div>',
    id: "apple-cited-history-and-inline-answers",
    lang: "en",
    mentions: ["@Pip", "@Robin"],
    scenario:
      "keeps explicitly cited Apple history and its signature separate from inline answers",
    sections: [
      ["message"],
      ["signature", "-- \nHarbor desk"],
      ["quote", /Ask @Pip[\s\S]*Earlier[\s\S]*More history/u],
      ["message", /Answer @Robin[\s\S]*Excerpt[\s\S]*Another excerpt/u],
    ],
  },
  ...examples.flatMap(([name, example]) => [
    {
      client: "generic",
      html: `<p>Preview of the supplied record.</p>${example}`,
      id: `protected-${name}-example`,
      lang: "en",
      scenario: "a card in a protected example stays authored",
      sections: [["message"]],
    } satisfies ClientCase,
    {
      client: "thunderbird",
      html: `<p>Preview of the supplied record.</p>${example}<div class="moz-signature">-- <br>Signed by the workshop</div><blockquote type="cite">Earlier correspondence</blockquote>`,
      id: `protected-${name}-example-above-signature`,
      lang: "en",
      scenario:
        "a protected example keeps the declared signature and history below it",
      sections: [
        ["message", /river@grove\.example/u],
        ["signature", /Signed by the workshop/u],
        ["quote"],
      ],
    } satisfies ClientCase,
  ]),
  ...[
    ["pre", `<pre>${archived}</pre>`],
    [
      "table",
      `<table><tr><th>Transcription</th></tr><tr><td>${archived}</td></tr></table>`,
    ],
  ].map(
    ([name, html]) =>
      ({
        client: "generic",
        html,
        id: `protected-${name}-delimiter-and-attribution`,
        lang: "en",
        scenario:
          "data-table and preformatted protection keeps explicit delimiters and reply attributions",
        sections: [["message"], ["signature"], ["quote"]],
      }) satisfies ClientCase
  ),
  ...replyLabels.map(
    ([name, prefix, labels]) =>
      ({
        client: "outlook-web",
        html: outlookReply(prefix, labels),
        id: `outlook-reply-labels-${name}`,
        lang: name,
        scenario:
          "an Outlook reply header starts history in any language, without a date row and with received ID prefixes",
        sections: [
          ["message", "Please use the blue jars."],
          [
            "quote",
            [
              ...labels.map(
                (label, at) =>
                  `> ${label} ${["Wren", "Tuesday", "Ash", "Jars"][at]}`
              ),
              "> ",
              "> Which jars should we use?",
            ].join("\n"),
          ],
        ],
      }) satisfies ClientCase
  ),
  {
    client: "outlook-web",
    html: [
      '<div><div>Please use the blue jars.</div><hr><div id="divRplyFwdMsg"><b>Od:</b> Wren</div>',
      "<div>Which jars?</div></div>",
      "<p>Ash will collect them.</p>",
    ].join(""),
    id: "outlook-reply-header-own-container",
    lang: "pl",
    scenario:
      "an Outlook reply header folds only the rest of its own container",
    sections: [
      ["message", "Please use the blue jars."],
      ["quote", "> Od: Wren\n> Which jars?"],
      ["message", "Ash will collect them."],
    ],
  },
  {
    client: "outlook-web",
    html: '<div>Please use the blue jars.</div><div id="appendonsend"></div><hr><div>Ash will collect them.</div>',
    id: "outlook-send-anchor-without-header",
    lang: "en",
    scenario:
      "a rule or send anchor without an Outlook reply header stays authored",
    sections: [["message"]],
  },
];

const pasted = [
  "Please check this header I received:",
  "",
  "From: Unknown Sender <noreply@example.test>",
  "Sent: Monday, 3 March 2025 09:00",
  "To: Kiln Desk",
  "Subject: Invoice",
  "",
  request,
].join("<br>");

const forwardedSchedule = `<div>Please handle this.</div>${outlookHeader("Kiln schedule")}<div>Our kiln opens at eight.</div>`;

const replySchedule = `<div>${request}</div>${outlookHeader("FW: Kiln schedule")}<div>Our kiln opens at eight.</div>`;

const structured: ClientCase[] = [
  {
    client: "gmail",
    html: `<div>${pasted}</div><div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Mar 2025 at 10:00, Wren Holt &lt;wren@example.test&gt; wrote:</div><blockquote class="gmail_quote">Our kiln opens at eight.</blockquote></div>`,
    id: "structure-pasted-header-above-history",
    lang: "en",
    scenario: "a pasted header above client history stays authored",
    structured: {
      authored: {
        has: ["Subject: Invoice", request],
        lacks: ["Our kiln opens at eight."],
      },
    },
  },
  {
    client: "thunderbird",
    html: `${[
      "Hi Robin,",
      "",
      "the trainers sent their feedback on the survey.",
      request,
    ]
      .map((line) => `<div class="moz-signature">${line || "<br>"}</div>`)
      .join("")}<div>Wren Holt</div>`,
    id: "structure-container-with-every-typed-line",
    lang: "en",
    scenario: "a container holding every line the sender typed is no signature",
    structured: { authored: { has: [request] }, ranges: [] },
  },
  {
    client: "outlook-web",
    html: `<div>See the attached plan.</div><div id="Signature"><div>Thank you for updating the order system so quickly.</div><div><br></div><div>Kind regards</div><div>Wren Holt</div><div>Kiln Desk</div></div>`,
    id: "structure-sentence-at-top-of-container",
    lang: "en",
    scenario: "a sentence typed at the top of the container stays authored",
    structured: {
      parts: [
        [
          "message",
          "See the attached plan.\n\n-- \nThank you for updating the order system so quickly.",
        ],
        ["signature", "Kind regards\nWren Holt\nKiln Desk"],
      ],
    },
  },
  {
    client: "gmail",
    html: `<div>Approved.</div><div class="gmail_signature"><div>This email is confidential and intended solely for the addressee. If you have received it in error, please delete it.</div><div>Wren Holt</div></div>`,
    id: "structure-legal-footer-at-top-of-container",
    lang: "en",
    scenario:
      "a legal footer at the top of the container stays in the signature",
    structured: { authoredIs: "Approved." },
  },
  {
    client: "outlook-web",
    html: replySchedule,
    id: "structure-forward-subject-without-message-subject",
    lang: "en",
    scenario:
      "without a subject, the header's forward subject keeps it visible",
    structured: { authored: { has: ["Our kiln opens at eight."] } },
  },
  ...["RE: FW: Kiln schedule", "AW: WG: Kiln", "SV: Kiln"].map(
    (subject) =>
      ({
        client: "outlook-web",
        html: replySchedule,
        id: `structure-reply-to-forward-${subject.slice(0, 2).toLowerCase()}`,
        lang: "en",
        scenario: "a reply to a forwarded message quotes it as history",
        structured: { authored: { lacks: ["eight"] }, ranges: [["history"]] },
        subject,
      }) satisfies ClientCase
  ),
  ...["FW: Kiln schedule", "WG: Kiln", "TR: Kiln"].map(
    (subject) =>
      ({
        client: "outlook-web",
        html: forwardedSchedule,
        id: `structure-forward-${subject.slice(0, 2).toLowerCase()}`,
        lang: "en",
        scenario: "a forward keeps the first forwarded message visible",
        structured: { authored: { has: ["eight"] }, ranges: [["forward"]] },
        subject,
      }) satisfies ClientCase
  ),
  {
    client: "outlook-web",
    html: forwardedSchedule,
    id: "structure-reply-to-unprefixed-subject",
    lang: "en",
    scenario: "a reply to a mail without a forward prefix quotes it as history",
    structured: { authored: { lacks: ["eight"] } },
    subject: "RE: Kiln",
  },
  {
    client: "outlook-mobile",
    html: `<div>${request}</div><div style="padding: 3pt 0in 0in; border-width: 1pt medium medium; border-style: solid none none; border-color: rgb(181, 196, 223) currentcolor currentcolor;"><div><b>Von: </b>Wren Holt &lt;wren@example.test&gt;<br><b>Datum: </b>Montag, 3. März 2025 um 10:00<br><b>An: </b>Kiln Desk<br><b>Betreff: </b>Brennplan</div></div><div id="mail-editor-reference-message-body"><div>Der Ofen öffnet um acht.</div></div>`,
    id: "structure-outlook-longhand-rule",
    lang: "de",
    scenario: "the longhand rule of Outlook on mobile and Mac starts history",
    structured: {
      authoredIs: request,
      ranges: [["history", "outlook-header"]],
    },
  },
];

/** Client markup cases, by client family. */
export const cases: readonly ClientCase[] = [
  ...outlook,
  ...forwarded,
  ...gmail,
  ...wrappers,
  ...proton,
  ...markup,
  ...structured,
];
