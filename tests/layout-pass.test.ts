import { expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import {
  cardObjection,
  createMailThreads,
  isMeetingLink,
  keepsAuthoredText,
  parseEmailBody,
  rowObjection,
} from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { shown } from "./authored.ts";

const from = "ada.lind@quarry.example";

// A card without the sender's mailbox, which the existing card rules leave as message.
const card = [
  "Ada Lind",
  "Quarry Tools",
  "Mill Lane 12",
  "40210 Northport",
  "+49 211 555 0147",
  "www.quarry.example",
].join("\n");

const signed = `Kind regards\n\n${card}`;
const opening = "The valve is fixed.\n\n";

const sections = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options).children.map(
    ({ type, value, signatureEvidence }) => [type, value, signatureEvidence]
  );

const hidden = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter((section) => !shown(section))
    .map(({ value }) => value)
    .join("");

const authored = (source: string, options?: ParseOptions) =>
  expect(sections(source, options)).toEqual([["message", source, undefined]]);

test("a card in a first mail is a possible signature, which stays authored", () => {
  for (const options of [{ from }, {}]) {
    expect(sections(opening + signed, options)).toEqual([
      ["message", opening, undefined],
      ["signature", signed, "layout"],
    ]);
    expect(hidden(opening + signed, options)).toBe("");
  }
});

test("the sender's earlier mail confirms a card that the layout found", () => {
  const thread = createMailThreads([
    {
      author: "Ada Lind",
      body: `The pump is ready.\n\n${signed}`,
      from,
      id: "1",
    },
    { author: "Ada Lind", body: opening + signed, from, id: "2" },
  ]).get("2");

  expect(sections(opening + signed, { thread })).toEqual([
    ["message", opening, undefined],
    ["signature", signed, undefined],
  ]);
});

test("layout: false leaves the existing rules alone", () => {
  authored(opening + signed, { from, layout: false });
  authored(opening + signed, { layout: false });
});

test("a card that names someone else stays authored", () => {
  authored(opening + signed, { from: "tom.reed@lathe.example" });
});

test("the layout pass never takes lines from history or from existing signatures", () => {
  const history =
    "On Monday, Tom wrote:\n> Is the valve fixed?\n>\n> Tom Reed\n> +49 30 555 0111";

  const source = `${opening}${signed}\n\n${history}`;
  const [message, signature, quote] = sections(source, { from });

  expect(message).toEqual(["message", opening, undefined]);
  expect(signature[0]).toBe("signature");
  expect(quote).toEqual(["quote", history, undefined]);
  expect(sections(`Fine.\n\nSent from my iPhone\n\n${history}`)).toEqual(
    sections(`Fine.\n\nSent from my iPhone\n\n${history}`, { layout: false })
  );
});

test.each([
  [
    "Teams",
    "https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0",
  ],
  ["Teams short link", "https://aka.ms/JoinTeamsMeeting?omkt=en-US"],
  ["Zoom", "https://us02web.zoom.us/j/85512345678?pwd=abc"],
  ["Webex", "https://quarry.webex.com/quarry/j.php?MTID=m123"],
  ["Webex room", "https://quarry.webex.com/meet/ada.lind"],
  ["Meet", "https://meet.google.com/abc-defg-hij"],
])("a %s invitation below the card is never signature", (_, link) => {
  expect(isMeetingLink(link)).toBe(true);

  const rule = "_".repeat(60);

  const meeting = [
    rule,
    "Online meeting",
    "Join on your computer or mobile app",
    `Click here to join the meeting <${link}>`,
    "Meeting ID: 123 456 789 0",
    "Passcode: Ab1cD2",
    rule,
  ].join("\n");

  const source = `${opening}${signed}\n\n${meeting}`;
  const result = parseEmailBody(source, { from }).children;

  expect(result.at(-1)?.type).toBe("message");
  expect(result.at(-1)?.value).toContain(meeting);
  expect(hidden(source, { from })).not.toContain("Meeting ID");
});

test("a meeting invitation that the card follows keeps its rows authored", () => {
  const meeting = [
    "Join Zoom Meeting",
    "https://quarry.zoom.us/j/85512345678",
    "Meeting ID: 855 1234 5678",
  ].join("\n");

  const source = `Agenda for Friday.\n\n${meeting}\n\n${signed}`;
  const result = parseEmailBody(source, { from }).children;

  expect(result[0]).toMatchObject({ type: "message" });
  expect(result[0].value).toContain(meeting);
  expect(isMeetingLink("https://quarry.example/j/855")).toBe(false);
});

// Each case once hid authored text in a prototype; every one stays message now.
test.each([
  [
    "an operational block under a sign-off",
    "Viele Grüße\nAda\n\nZugang Staging\nhttps://staging.quarry.example\nLogin: ada.lind@quarry.example",
  ],
  ["an order row at the end of a card", `${card}\nOrder: 123456789012`],
  [
    "a link whose text and target differ",
    `Ada Lind\nQuarry Tools\n[${from}](mailto:orders@quarry.example)\n+49 211 555 0147`,
  ],
  [
    "a referral sentence above a card",
    `Their contact details are below.\n\nBen Ward\nQuarry Tools\n+49 211 555 0199\nwww.quarry.example`,
  ],
  [
    "a request below a sign-off",
    "Cordialement,\nAda Lind\n\nVeuillez confirmer le lieu de livraison.",
  ],
  [
    "a postscript inside the card",
    `Ada Lind\nQuarry Tools\nP.S. Please bring the drawings\n+49 211 555 0147`,
  ],
])("%s stays message", (_, tail) => {
  const source = `${opening}${tail}`;

  for (const options of [{ from }, {}]) {
    expect(hidden(source, options)).toBe("");
    expect(
      parseEmailBody(source, options).children.filter(
        ({ signatureEvidence }) => signatureEvidence === "layout"
      )
    ).toEqual([]);
  }
});

test("the sender's card above a forward banner stays authored with the forward", () => {
  const forwarded = [
    "---------- Forwarded message ---------",
    "From: Tom Reed <tom@lathe.example>",
    "Date: 14.07.2026 08:13",
    "Subject: Valve",
    `To: Ada Lind <${from}>`,
    "",
    "The valve leaks again.",
  ].join("\n");

  const source = `Can you take this?\n\n${signed}\n\n${forwarded}`;

  expect(hidden(source, { from })).toBe(
    hidden(source, { from, layout: false })
  );
  expect(sections(source, { from })).toEqual(
    sections(source, { from, layout: false })
  );
});

test("a card that differs from the sender's confirmed footer is not confirmed", () => {
  const footer = `Quarry Tools\n+49 211 555 0100\n[Site](https://quarry.example/contact)`;

  const thread = (current: string) =>
    createMailThreads([
      {
        author: "Ada",
        body: `The pump is ready.\n-- \n${footer}`,
        from,
        id: "1",
      },
      { author: "Ada", body: current, from, id: "2" },
    ]).get("2");

  const changed = `${opening}${footer.replace("0100", "0199")}`;

  expect(hidden(changed, { thread: thread(changed) })).toBe("");
});

test("objections say why a block is not the sender's card", () => {
  expect(cardObjection(card.split("\n"))).toBeUndefined();
  expect(cardObjection([...card.split("\n"), "Order: 123456789012"])).toBe(
    "label"
  );
  expect(
    cardObjection(card.split("\n"), ["Please write to our new colleague:"])
  ).toBe("introduced");
  expect(
    cardObjection(card.split("\n"), ["Their contact details are below."])
  ).toBe("introduced");
  expect(rowObjection("Can you call me back today?")).toBe("question");
  expect(rowObjection("Please confirm the delivery address")).toBe("request");
  expect(rowObjection("P.S. The drawings are attached")).toBe("postscript");
  expect(rowObjection("I will be on site from Monday onwards")).toBe(
    "first-person"
  );
  expect(
    rowObjection("the gasket is still on order and arrives on friday")
  ).toBe("sentence");
  expect(rowObjection("Login: ada.lind@quarry.example")).toBe("label");
  expect(rowObjection(`[${from}](mailto:orders@quarry.example)`)).toBe("link");
  expect(rowObjection("[+49 211 555 0147](tel:+492115550199)")).toBe("link");

  for (const row of [
    "Ada Lind",
    "Phone: +49 211 555 0147",
    "Direct: +49 211 555 0148",
    "LinkedIn: [Ada Lind](https://social.example/ada)",
    "Managing Directors: Ada Lind, Ben Ward",
    `[${from}](mailto:${from})`,
    "[Web](https://quarry.example) | [Social](https://social.example/quarry)",
    "Registered office: Northport",
  ]) {
    expect(rowObjection(row), row).toBeUndefined();
  }
});

test("a possible signature stays in the quote, the rendered body and the text", () => {
  const value = opening + signed;

  for (const [format, input] of [
    ["text", value],
    ["markdown", value.replaceAll("\n", "  \n")],
    [
      "html",
      `<p>The valve is fixed.</p><p>Kind regards</p><p>${card.replaceAll("\n", "<br>")}</p>`,
    ],
  ] as const) {
    const body = parseMailBody({ format, value: input });
    const mark = body.children.find(({ tag }) => tag === "signature");

    expect(mark?.attributes?.signatureEvidence, format).toBe("layout");
    expect(renderMailBody(quoteMailBody(body)), format).toMatch(/Ada Lind/u);

    for (const output of ["html", "text"] as const) {
      const rendered = renderMailBody(body, { format: output });

      expect(rendered, format).not.toMatch(/class="moz-signature"|^-- $/mu);
      expect(rendered, format).toMatch(/Ada Lind/u);
    }
  }
});

test("a card that the sender showed before leaves the quote like a certain one", () => {
  const value = opening + signed;
  const mail = { author: "Ada Lind", from };

  const thread = createMailThreads([
    { ...mail, body: `The pump is ready.\n\n${signed}`, id: "1" },
    { ...mail, body: value, id: "2" },
  ]).get("2");

  const body = parseMailBody({ format: "text", value }, { thread });
  const mark = body.children.find(({ tag }) => tag === "signature");

  expect(mark).toBeDefined();
  expect(mark?.attributes?.signatureEvidence).toBeUndefined();
  expect(renderMailBody(quoteMailBody(body))).not.toMatch(/Ada Lind/u);
  expect(keepsAuthoredText("position")).toBe(false);
  expect(keepsAuthoredText("layout")).toBe(true);
  expect(keepsAuthoredText("sender")).toBe(true);
  expect(keepsAuthoredText(undefined)).toBe(false);
});

test("layout: false reaches the body parsers", () => {
  const body = parseMailBody(
    { format: "text", value: opening + signed },
    { from, layout: false }
  );

  expect(body.children.some(({ tag }) => tag === "signature")).toBe(false);
});
