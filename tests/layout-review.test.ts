import { expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import {
  createMailThreads,
  parseEmailBody,
  rowObjection,
} from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { senderIdentity } from "../src/layout-signature.ts";
import { organizationRepeats } from "../src/layout-thread.ts";
import {
  onDomain,
  organizationDomain,
  registrableDomain,
} from "../src/mail-domain.ts";
import { hiddenText } from "./authored.ts";

const from = "ada.lind@quarry.example";

const sections = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(
    ({ type, value, signatureEvidence }) => [type, value, signatureEvidence]
  );

test.each([
  "Customer no. 4711 2233",
  "Order 4711-2233-99",
  "Guest-WLAN 4711 2233 9",
])("a reference number such as %s is no phone channel", (row) => {
  expect(rowObjection(row)).toBe("label");

  const source = `Please ship the replacement valve.\n\nKind regards\nAda Lind\n${row}\n${from}\n`;

  expect(hiddenText(source, { from })).toEqual([]);
});

test.each([
  "Tel. 0211 555 0147",
  "Mobile 0172 555 0000",
  "T 0211 555 0147",
  "+49 211 555 0147",
  "0211 555 0147",
  "Postfach 10 20 30",
  "Amtsgericht Northport HRB 12345",
])("%s stays a card row", (row) => {
  expect(rowObjection(row)).toBeUndefined();
});

test.each(["text", "markdown", "html"] as const)(
  "a footer that the layout found keeps its evidence in %s",
  (format) => {
    const rows = [
      "Please ship the replacement valve.",
      "Ada Lind",
      "www.quarry.example",
      "",
      "VAT ID: DE123456789",
      "Follow Us On Social Media For News And Offers Every Week",
      "This email is confidential and intended only for the addressee.",
    ];

    const value = {
      html: `<p>${rows.slice(0, 3).join("<br>")}</p><p>${rows.slice(4).join("<br>")}</p>`,
      markdown: rows.join("  \n"),
      text: rows.join("\n"),
    }[format];

    const quoted = renderMailBody(
      quoteMailBody(parseMailBody({ format, value }, { from }))
    );

    for (const row of rows.slice(4)) {
      expect(quoted).toContain(row);
    }
  }
);

// A caller that keeps a body whole once it holds a signature.
const withoutSignature = (_: string[], kinds: string[]) =>
  !kinds.includes("signature");

test("a caller's veto on the layout sections keeps the earlier sections", () => {
  const source = [
    "The delivery is still missing.",
    "",
    "Kind regards",
    "",
    "Ada Lind",
    "Quarry Tools",
    "Mill Lane 12",
    "40210 Northport",
    "+49 211 555 0147",
    "www.quarry.example",
    "",
    "On Monday, Tom wrote:",
    "> Is the delivery there?",
    "",
  ].join("\n");

  const types = (options: ParseOptions) =>
    parseEmailBody(source, options).children.map(({ type }) => type);

  expect(types({ from })).toEqual(["message", "signature", "quote"]);
  expect(types({ canSplit: withoutSignature, from })).toEqual([
    "message",
    "quote",
  ]);
  expect(parseEmailBody(source, { canSplit: withoutSignature, from })).toEqual(
    parseEmailBody(source, { canSplit: withoutSignature, from, layout: false })
  );
});

test.each([
  ["quarry.example", "quarry.example"],
  ["mail.quarry.example", "quarry.example"],
  ["quarry.co.uk", "quarry.co.uk"],
  ["mail.quarry.co.uk", "quarry.co.uk"],
  ["lathe.com.au", "lathe.com.au"],
  ["mill.co.at", "mill.co.at"],
  ["co.uk", "co.uk"],
])("the registrable domain of %s is %s", (host, domain) => {
  expect(registrableDomain(host)).toBe(domain);
});

test("domains match on whole labels", () => {
  expect(onDomain("www.quarry.example", "quarry.example")).toBe(true);
  expect(onDomain("ada@quarry.example", "quarry.example")).toBe(true);
  expect(onDomain("othercorp.example", "corp.example")).toBe(false);
  expect(onDomain("corp.example.test", "corp.example")).toBe(false);
  expect(organizationDomain("ada@gmail.co.uk")).toBeUndefined();
  expect(organizationDomain("ada@quarry.co.uk")).toBe("quarry.co.uk");
});

test("a sender on a second-level country domain is named by the organization", () => {
  expect(senderIdentity("ada.lind@quarry.co.uk")).toMatchObject({
    domain: "quarry",
    site: "quarry.co.uk",
  });

  const source =
    "The parts come from our supplier.\n\nTom Reed\nLathe Works\n+1 555 0100 2000\nwww.othercorp.example\n";

  for (const sender of ["ada.lind@quarry.co.uk", "ada.lind@corp.example"]) {
    expect(sections(source, { from: sender })).toEqual([
      ["message", source, undefined],
    ]);
  }
});

test("senders under the same public suffix are no organization", () => {
  const card = "Lathe Works Ltd, Mill Lane 12, Northport";

  const thread = createMailThreads([
    { body: `Done.\n\n${card}`, from: "tom.reed@lathe.co.uk", id: "1" },
    { body: `Thanks.\n\n${card}`, from: "ada.lind@quarry.co.uk", id: "2" },
    { body: `Fine.\n\n${card}`, from: "eve.hart@lathe.co.uk", id: "3" },
  ]);

  const quarry = thread.get("2");
  const lathe = thread.get("3");

  expect(quarry && organizationRepeats(quarry)(card)).toBe(false);
  expect(lathe && organizationRepeats(lathe)(card)).toBe(true);
});

test.each([
  [
    "numbered rows",
    "<div>1. Delivery date?</div><div>2. Price with shipping?</div>",
  ],
  ["a list", "<ol><li>Delivery date?</li><li>Price with shipping?</li></ol>"],
])(
  "questions typed as %s into the client's signature block stay visible",
  (_, questions) => {
    const authored = [
      "I will be out of the office next week",
      "Please call me back on Monday",
    ];

    const html = `<div>Hello Tom,</div><div>thanks for the offer, some questions:</div><div id="Signature"><div><br></div>${questions}${authored.map((row) => `<div>${row}</div>`).join("")}<div><br></div><div>Kind regards</div><div>Ada Lind</div><div>Quarry Tools</div><div>+49 211 555 0147</div><div>${from}</div></div>`;

    for (const layout of [true, false]) {
      const { document } = parseHtmlEmailBody(html, { from, layout });
      const [message, signature] = document.children;

      for (const row of [
        "Delivery date?",
        "Price with shipping?",
        ...authored,
      ]) {
        expect(message.value).toContain(row);
      }

      expect(signature.type).toBe("signature");
      expect(signature.value).toMatch(/^Kind regards\nAda Lind/u);
    }
  }
);
