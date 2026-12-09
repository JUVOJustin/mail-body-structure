import { describe, expect, test } from "vitest";

import { htmlMailStructure, parseHtmlEmailBody } from "../src/html.ts";
import { alignMailStructure, parseEmailBody } from "../src/index.ts";
import type { MailStructure } from "../src/index.ts";

// All names, companies and addresses below are invented.
const request = "Can you send twelve blue jars by Friday?";

const gmailReply = `<div dir="ltr">${request}</div><br><div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Mar 2025 at 10:00, Wren Holt &lt;wren@example.test&gt; wrote:</div><blockquote class="gmail_quote">Our kiln opens at eight.</blockquote></div>`;

const signed = `<div>${request}</div><div><br></div><div class="gmail_signature">Wren Holt<br>Kiln Desk<br>+44 20 7946 0000</div>`;

const outlookHeader = (subject: string) =>
  `<div id="divRplyFwdMsg"><b>From:</b> Wren Holt &lt;wren@example.test&gt;<br><b>Sent:</b> Monday, 3 March 2025 10:00<br><b>To:</b> Kiln Desk<br><b>Subject:</b> ${subject}</div>`;

const parts = (text: string, structure?: MailStructure) =>
  parseEmailBody(text, { structure }).children.map(({ type, value }) => [
    type,
    value.trim(),
  ]);

const authored = (text: string, structure?: MailStructure) =>
  parseEmailBody(text, { structure })
    .children.filter(({ type }) => type === "message")
    .map(({ value }) => value.trim())
    .join("\n");

describe("htmlMailStructure", () => {
  test("names the client markup behind every range", () => {
    expect(htmlMailStructure(gmailReply).structure.ranges).toEqual([
      expect.objectContaining({
        kind: "history",
        source: "attribution-marker",
      }),
      expect.objectContaining({ kind: "history", source: "gmail-quote" }),
    ]);
    expect(htmlMailStructure(signed).structure.ranges).toEqual([
      expect.objectContaining({
        kind: "signature",
        source: "signature-container",
      }),
    ]);
  });

  test("the stored text parses like the HTML it came from", () => {
    for (const html of [gmailReply, signed]) {
      const { text, structure } = htmlMailStructure(html);

      expect(parseEmailBody(text, { structure }).children).toEqual(
        parseHtmlEmailBody(html).document.children
      );
    }
  });

  test("survives JSON storage", () => {
    const { text, structure } = htmlMailStructure(gmailReply);
    const json = JSON.stringify(structure);
    const stored: MailStructure = JSON.parse(json);

    expect(parts(text, stored)).toEqual(parts(text, structure));
  });

  test("another text ignores the structure", () => {
    const { text, structure } = htmlMailStructure(gmailReply);
    const edited = text.replace("twelve", "eleven");

    expect(parts(edited, structure)).toEqual(parts(edited));
  });
});

describe("alignMailStructure", () => {
  test("transfers history to a Markdown rendering of the same mail", () => {
    const { text, structure } = htmlMailStructure(gmailReply);

    const markdown = [
      `**${request}**`,
      "",
      "On Mon, 3 Mar 2025 at 10:00, Wren Holt \\<[wren@example.test](<mailto:wren@example.test>)\\> wrote:",
      "",
      "> Our kiln opens at eight.",
    ].join("\n");

    const aligned = alignMailStructure(structure, text, markdown);

    expect(aligned?.ranges.length).toBeGreaterThan(0);
    expect(aligned?.ranges.every(({ kind }) => kind === "history")).toBe(true);
    expect(authored(markdown, aligned)).toBe(`**${request}**`);
  });

  test("transfers a signature to the plain-text alternative", () => {
    const { text, structure } = htmlMailStructure(signed);

    const plain = `${request}\n\nWren Holt\nKiln Desk\n+44 20 7946 0000`;
    const aligned = alignMailStructure(structure, text, plain);

    expect(parts(plain, aligned)).toEqual([
      ["message", request],
      ["signature", "Wren Holt\nKiln Desk\n+44 20 7946 0000"],
    ]);
  });

  test("a line whose words come from two ranges stays authored", () => {
    const { text, structure } = htmlMailStructure(signed);

    const joined = `${request} Wren Holt\nKiln Desk\n+44 20 7946 0000`;
    const aligned = alignMailStructure(structure, text, joined);

    expect(authored(joined, aligned)).toContain(request);
  });

  test("refuses a structure that belongs to another text", () => {
    const { structure } = htmlMailStructure(signed);

    expect(alignMailStructure(structure, "Other text", request)).toBe(
      undefined
    );
  });
});

describe("structure takes precedence over the text heuristic", () => {
  test("a pasted header above client history stays authored", () => {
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

    const html = `<div>${pasted}</div><div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Mar 2025 at 10:00, Wren Holt &lt;wren@example.test&gt; wrote:</div><blockquote class="gmail_quote">Our kiln opens at eight.</blockquote></div>`;

    const { text, structure } = htmlMailStructure(html);
    const visible = authored(text, structure);

    expect(visible).toContain("Subject: Invoice");
    expect(visible).toContain(request);
    expect(visible).not.toContain("Our kiln opens at eight.");
  });
});

describe("signature containers", () => {
  test("a container holding every line the sender typed is no signature", () => {
    const html = [
      "Hi Robin,",
      "",
      "the trainers sent their feedback on the survey.",
      request,
    ]
      .map((line) => `<div class="moz-signature">${line || "<br>"}</div>`)
      .join("");

    const { text, structure } = htmlMailStructure(
      `${html}<div>Wren Holt</div>`
    );

    expect(structure.ranges).toEqual([]);
    expect(authored(text, structure)).toContain(request);
  });

  test("a sentence typed at the top of the container stays authored", () => {
    const html = `<div>See the attached plan.</div><div id="Signature"><div>Thank you for updating the order system so quickly.</div><div><br></div><div>Kind regards</div><div>Wren Holt</div><div>Kiln Desk</div></div>`;

    const { text, structure } = htmlMailStructure(html);

    expect(parts(text, structure)).toEqual([
      [
        "message",
        "See the attached plan.\n\n-- \nThank you for updating the order system so quickly.",
      ],
      ["signature", "Kind regards\nWren Holt\nKiln Desk"],
    ]);
  });

  test("a legal footer at the top of the container stays in the signature", () => {
    const html = `<div>Approved.</div><div class="gmail_signature"><div>This email is confidential and intended solely for the addressee. If you have received it in error, please delete it.</div><div>Wren Holt</div></div>`;

    const { text, structure } = htmlMailStructure(html);

    expect(authored(text, structure)).toBe("Approved.");
  });
});

describe("Outlook headers and the message subject", () => {
  const html = `<div>${request}</div>${outlookHeader("FW: Kiln schedule")}<div>Our kiln opens at eight.</div>`;

  test("without a subject, the header's forward subject keeps it visible", () => {
    const { text, structure } = htmlMailStructure(html);

    expect(authored(text, structure)).toContain("Our kiln opens at eight.");
  });

  test("a reply to a forwarded message quotes it as history", () => {
    for (const subject of [
      "RE: FW: Kiln schedule",
      "AW: WG: Kiln",
      "SV: Kiln",
    ]) {
      const { text, structure } = htmlMailStructure(html, { subject });

      expect(structure.ranges.map(({ kind }) => kind)).toEqual(["history"]);
      expect(authored(text, structure)).not.toContain("eight");
    }
  });

  test("a forward keeps the first forwarded message visible", () => {
    const forwarded = `<div>Please handle this.</div>${outlookHeader("Kiln schedule")}<div>Our kiln opens at eight.</div>`;

    for (const subject of ["FW: Kiln schedule", "WG: Kiln", "TR: Kiln"]) {
      const { text, structure } = htmlMailStructure(forwarded, { subject });

      expect(structure.ranges.map(({ kind }) => kind)).toEqual(["forward"]);
      expect(authored(text, structure)).toContain("eight");
    }

    const reply = htmlMailStructure(forwarded, { subject: "RE: Kiln" });

    expect(authored(reply.text, reply.structure)).not.toContain("eight");
  });

  test("the longhand rule of Outlook on mobile and Mac starts history", () => {
    const mobile = `<div>${request}</div><div style="padding: 3pt 0in 0in; border-width: 1pt medium medium; border-style: solid none none; border-color: rgb(181, 196, 223) currentcolor currentcolor;"><div><b>Von: </b>Wren Holt &lt;wren@example.test&gt;<br><b>Datum: </b>Montag, 3. März 2025 um 10:00<br><b>An: </b>Kiln Desk<br><b>Betreff: </b>Brennplan</div></div><div id="mail-editor-reference-message-body"><div>Der Ofen öffnet um acht.</div></div>`;

    const { text, structure } = htmlMailStructure(mobile);

    expect(structure.ranges).toEqual([
      expect.objectContaining({ kind: "history", source: "outlook-header" }),
    ]);
    expect(authored(text, structure)).toBe(request);
  });
});
