import { expect, test } from "vitest";

import { htmlMailStructure } from "../src/html.ts";
import {
  alignMailStructure,
  createMailThreads,
  parseEmailBody,
  keepsAuthoredText,
} from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";

const link = (path: string, label: string) =>
  `<a href="https://studio.example/${path}" title="Open page"><i>${label}</i></a>`;

const rule = "-".repeat(72);
const opening = `<p>New Workshop Dates at : ${link("events", "Calendar")}</p>`;
const icons = `<p>${Array.from({ length: 4 }, (_, i) => `<a href="https://social${i}.example/channels/studio"><img width="24" height="24" src="cid:icon${i}"></a>`).join("&nbsp; ")}</p>`;
const directors = "Dr. Ada Winter · Prof. Leo Stein, Ph.D.";
const register = `<p>${rule}<br><b>Nimbus Valley Print GmbH &amp; Co. KG</b><br>Amtsgericht Westhafen HRB 567890<br>Geschäftsführung: Eva See · Paul West<br>${directors}<br>${rule}</p>`;

const notice = (lang: string) =>
  `<i>This email and its attachments are confidential and intended solely for the addressee. See our ${link(`${lang}/policy`, "privacy policy")}, ${link(`${lang}/terms`, "terms")} and ${link(`${lang}/contact`, "contacts")}.</i>`;

const notices = `<p>${notice("en")}<br><b>${notice("en-gb")}</b></p>`;
const footer = opening + icons + register + notices;

const history =
  '<div class="gmail_quote">On Monday, Lee wrote:<blockquote>Where is the proof?</blockquote></div>';

const from = "iva.west@nimbus-valley.example";

const project = (html: string, id: string, subject?: string) => {
  const body = htmlMailMarkdown(html, {
    contentImage: (cid) => `/files/${id}/${cid}#size=24x24`,
  });

  const source = htmlMailStructure(html, { subject });

  return {
    author: "Iva West",
    body,
    from,
    id,
    normalizeLine: (line: string) =>
      line.replaceAll(
        /!\[\]\(\/files\/\d+\/(?<icon>icon\d+)#size=24x24\)/gu,
        "\u0000image:$<icon>\u0000"
      ),
    structure: alignMailStructure(source.structure, source.text, body),
  };
};

const read = (content: string, other = content) => {
  const series = [other, content].map((block, i) =>
    project(`<p>Proof ${i} is ready.</p>${block}${i ? history : ""}`, String(i))
  );

  const threads = createMailThreads(series);

  return series.map(({ body, id, structure }) => {
    const parts = parseEmailBody(body, {
      structure,
      thread: threads.get(id),
    }).children;

    expect(parts.map((p) => p.value).join("")).toBe(body);

    return parts;
  });
};

test("linked headings, small icons, a wrapped list of directors and both notices form one repeated company footer", () => {
  for (const [i, parts] of read(footer).entries()) {
    expect(parts.map((p) => p.type)).toEqual(
      i ? ["message", "signature", "quote"] : ["message", "signature"]
    );
    expect(parts[0].value.trim()).toBe(`Proof ${i} is ready.`);
    expect(parts[1].value.trim()).toBe(project(footer, String(i)).body);
    expect(keepsAuthoredText(parts[1].signatureEvidence)).toBe(false);
  }
});

test("a single unmarked template stays authored, an explicit container confirms it", () => {
  for (const marked of [false, true]) {
    const html = marked
      ? `<div class="gmail_signature">${footer}</div>`
      : footer;

    const { body, structure } = project(`<p>New proof.</p>${html}`, "1");
    const parts = parseEmailBody(body, { from, structure }).children;

    const hidden = parts.filter(
      (p) => p.type === "signature" && !keepsAuthoredText(p.signatureEvidence)
    );

    expect(hidden.map((p) => p.value.trim())).toEqual(
      marked ? [project(footer, "1").body] : []
    );
  }
});

test("a request above the template stays visible to the reader", () => {
  const [, parts] = read(`<p>Please respond by Friday</p>${footer}`, footer);
  expect(parts[0].value.trim()).toBe(
    "Proof 1 is ready.\n\nPlease respond by Friday"
  );
  expect(parts[1].type).toBe("signature");
});

test("a quoted template and an inline reply do not confirm a sender template", () => {
  const inline = `<blockquote type="cite">First question?</blockquote><p>Blue.</p><blockquote type="cite">${footer}</blockquote>`;
  const [a, b] = read(footer, inline);
  expect(a.some((p) => p.type === "message" && p.value.includes("Blue."))).toBe(
    true
  );
  expect(
    b.every(
      (p) => p.type !== "signature" || keepsAuthoredText(p.signatureEvidence)
    )
  ).toBe(true);
});

test("unidentified notices on the sender’s own site may fold but stay in authored text", () => {
  const local = footer
    .replaceAll("studio.example", "nimbus-valley.example")
    .replaceAll("Nimbus Valley", "West Village")
    .replaceAll(
      "This email and its attachments are confidential and intended solely for the addressee.",
      "We assemble our materials in small batches in a bright and airy workshop at the northern end of the waterfront."
    );

  for (const parts of read(local)) {
    expect(parts[1]?.signatureEvidence).toBe("recurring");
    expect(parts[1]?.value).toContain("waterfront");
  }
});

test.each([
  ["review", `<p>Please review this signature:</p>${footer}`],
  ["unpunctuated review", `<p>Please review this signature</p>${footer}`],
  ["short answer in a register", footer.replace(directors, "Approved")],
  ["gallery", opening + icons],
  [
    "request",
    footer.replace(directors, "Please send me the artwork by Friday."),
  ],
  ["foreign", footer.replace("Nimbus Valley", "Other Studio")],
  ["legal copy", notices],
  ["link list", opening.repeat(3)],
])("keeps a repeated %s in the answer", (_, html) => {
  for (const parts of read(html)) {
    expect(parts.some((p) => p.type === "signature")).toBe(false);
  }
});

test.each([
  ["link", footer.replace("/events", "/private")],
  ["image", footer.replace("cid:icon1", "cid:icon9")],
  ["company record", footer.replace("567890", "876543")],
])("a changed %s prevents confirmation", (_, changed) => {
  const [, parts] = read(changed, footer);
  expect(
    parts.every(
      (p) => p.type !== "signature" || keepsAuthoredText(p.signatureEvidence)
    )
  ).toBe(true);
});

test("keeps a postscript after a footer", () => {
  for (const parts of read(
    `${footer}<p>PS: Please call before delivery.</p>`
  )) {
    expect(
      parts.some((p) => p.type === "message" && p.value.includes("Please call"))
    ).toBe(true);
  }
});

const end = (name: string) =>
  `<p>Kind regards</p><p>${name}</p><p>-- <br>Studio Press<br>Iva West<br>Tel: +49 30 555 0111</p>`;

test("a repeated closing alone does not split a changed name from the sign-off", () => {
  const [, parts] = read(end("Iva West"), end("Iva West MSc"));
  expect(parts.map((p) => p.type)).toEqual([
    "message",
    "signature",
    "signature",
    "quote",
  ]);
  expect(parts[1].value.trim()).toBe(
    project("<p>Kind regards</p><p>Iva West</p>", "1").body
  );
  expect(keepsAuthoredText(parts[1].signatureEvidence)).toBe(true);
});

const signed = [
  "<p>Viele Grüße</p><p>Iva West</p><p>Project Manager</p>",
  "<p>Nimbus Valley Print GmbH &amp; Co. KG</p><p>Hafenstraße 4</p><p>12345 Westhafen</p>",
  "<p>Telefon: +49 30 555 0111</p><p>Mobil: +49 170 555 0111</p>",
  '<p><a href="mailto:i.west@studio.example">i.west@studio.example</a></p>',
].join("");

const forward =
  '<div id="divRplyFwdMsg"><b>Von:</b> Sam &lt;sam@paper.example&gt;<br><b>Gesendet:</b> Montag<br><b>Betreff:</b> Proof</div><p>When can we start?</p>';

const readSigned = (tail: string, after = "") => {
  const text =
    "<p>Bitte die Farben prüfen.</p><p>Vielen Dank für die Hilfe.</p>";

  const message = project(
    text + signed + tail + after,
    "7",
    after === forward ? "FW: Proof" : undefined
  );

  const thread = createMailThreads([message]).get(message.id);

  const parts = parseEmailBody(message.body, {
    thread,
    structure: message.structure,
  }).children;

  expect(parts.map((p) => p.value).join("")).toBe(message.body);
  expect(parts[0].value).toContain(project(text, "7").body);

  return parts;
};

test("a wrapped register stays in one visible card with or without icons, notices and history", () => {
  for (const tail of [register, register.replaceAll(rule, "══════"), footer]) {
    for (const after of ["", history, forward]) {
      const parts = readSigned(tail, after);
      const cards = parts.filter((p) => p.type === "signature");
      expect(cards).toHaveLength(1);
      const expected = project(signed + tail, "7").body;
      const sharedRule = after === forward && expected.endsWith(rule);

      expect(cards[0].value.trim()).toBe(
        sharedRule
          ? expected.slice(0, expected.lastIndexOf("\n")).trimEnd()
          : expected
      );
      expect(keepsAuthoredText(cards[0].signatureEvidence)).toBe(true);

      if (sharedRule) {
        expect(parts.at(-1)?.value.trimStart().startsWith(`\\${rule}`)).toBe(
          true
        );
      }

      if (after === forward) {
        expect(parts.at(-1)?.type).toBe("message");
        expect(parts.at(-1)?.quoted?.[0]?.kind).toBe("forward");
        expect(parts.at(-1)?.value).toContain("When can we start?");
      } else if (after) {
        expect(parts.at(-1)?.type).toBe("quote");
      }
    }
  }
});

test("a list of titles and names must continue a management field", () => {
  const attendees = "Dr. Tom Pine • Dr. Eva Clay";

  const list = register.replace(
    "Geschäftsführung:",
    `${attendees}<br>Geschäftsführung:`
  );

  expect(
    readSigned(list).some(
      (p) => p.type === "message" && p.value.includes(attendees)
    )
  ).toBe(true);
});

test("inserting prose or a short answer interrupts a register anywhere in the block", () => {
  for (const row of [
    "Oui",
    "Am Freitag",
    "明日",
    "We Can Ship",
    "Send Invoice · Confirm Shipment",
    "First Draft • Final Draft",
    "Dr. Ada Winter | Click Here",
    "Dr. Ada Winter · Please Call Tomorrow.",
    "موافق",
  ]) {
    for (const tail of [
      `<p>${row}</p>${register}`,
      register.replace(directors, row),
      register.replace("Geschäftsführung:", `${row}<br>Geschäftsführung:`),
      footer.replace(directors, `${directors}<br>${row}`),
      `${footer}<p>${row}</p>`,
    ]) {
      expect(
        readSigned(tail).some(
          (p) => p.type === "message" && p.value.includes(row)
        ),
        row
      ).toBe(true);
    }
  }
});
