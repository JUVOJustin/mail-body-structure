import { describe, expect, test } from "vitest";

import { parseMailBody, quoteMailBody, renderMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import {
  cardObjection,
  createMailThreads,
  isMeetingLink,
  parseEmailBody,
  rowObjection,
} from "../src/index.ts";
import type { ParseOptions } from "../src/index.ts";
import { lineFeatures } from "../src/layout-features.ts";
import { senderIdentity, splitSignature } from "../src/layout-signature.ts";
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

test.each([
  "https://teams.microsoft.com/meet/38412345678?p=Ab1cD2",
  "https://teams.live.com/meet/9387654321?p=Ab1cD2",
  "https://zoom.us/my/quarry.desk",
  "https://us02web.zoom.us/w/85512345678?tk=abc",
  "https://meet.jit.si/QuarryValveReview",
])("%s is a meeting link", (link) => {
  expect(isMeetingLink(link)).toBe(true);
});

const signedWithMailbox = `Kind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\n${from}`;
const rule = "_".repeat(60);

test.each([
  [
    "a bare join link",
    "https://teams.microsoft.com/meet/38412345678?p=Ab1cD2\n",
  ],
  ["a Jitsi line", "\nJoin the call: https://meet.jit.si/QuarryValveReview\n"],
  [
    "a ruled Teams block",
    `\n${rule}\nMicrosoft Teams meeting\nClick here to join the meeting <https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0>\nMeeting ID: 123 456 789 0\nPasscode: Ab1cD2\n${rule}\n`,
  ],
])(
  "%s below a card that the existing rules find stays message",
  (_, meeting) => {
    const source = `Please ship the replacement valve.\n\n${signedWithMailbox}\n${meeting}`;

    for (const layout of [true, false]) {
      const { children } = parseEmailBody(source, { from, layout });

      expect(children.map(({ type }) => type)).toEqual([
        "message",
        "signature",
        "message",
      ]);
      expect(children[1].value).toMatch(
        /^Kind regards\n[^]*@quarry\.example\n/u
      );
      expect(children[1].signatureEvidence).toBeUndefined();
      expect(children[2].value.trim()).toBe(meeting.trim());
    }
  }
);

const lastSection = (body: string) =>
  parseEmailBody(body, { from, layout: false }).children.at(-1);

test("a signature below a meeting block keeps the evidence it had", () => {
  const meeting = `${rule}\nMicrosoft Teams meeting\nClick here to join the meeting <https://teams.microsoft.com/l/meetup-join/19%3ameeting%40thread.v2/0>\n${rule}`;

  const notice =
    "This email is confidential and intended only for the addressee.";

  const source = `Please ship the replacement valve.\n\n${signedWithMailbox}\n\n${meeting}\n${notice}\n`;
  const withoutMeeting = `Please ship the replacement valve.\n\n${signedWithMailbox}\n\n${notice}\n`;

  expect(lastSection(withoutMeeting)?.signatureEvidence).toBe("position");
  expect(lastSection(source)).toMatchObject({
    signatureEvidence: "position",
    type: "signature",
    value: `${notice}\n`,
  });
});

test("a link into another organization's site below a card stays message", () => {
  const card =
    "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147";

  const opening = "Please ship the replacement valve.\n\n";

  const portal = `${opening}${card}\nhttps://portal.supplier.example/orders/4711\n`;

  expect(sections(portal, { from })).toEqual([
    ["message", opening, undefined],
    ["signature", `${card}\n`, "likely"],
    ["message", "https://portal.supplier.example/orders/4711\n", undefined],
  ]);

  for (const own of [
    "https://www.quarry.example/contact",
    "https://www.linkedin.com/in/ada-lind",
  ]) {
    const source = `${opening}${card}\n${own}\n`;

    expect(sections(source, { from })).toEqual([
      ["message", opening, undefined],
      ["signature", `${card}\n${own}\n`, "likely"],
    ]);
  }
});

test.each([
  "> Where should we ship it, and how do we reach you?",
  "Where should we ship it, and how do we reach you?",
])("contact details directly below %s answer it", (lead) => {
  const source = `Answers below.\n\n> Which valve do you need?\nThe 40 mm one.\n${lead}\nAda Lind\nMill Lane 12\n40210 Northport\n+49 211 555 0147\n${from}\n`;

  expect(hiddenText(source, { from })).toEqual([]);
  expect(cardObjection(["Ada Lind", from], [lead])).toBe("introduced");
});

test("a sign-off below a question still opens the signature", () => {
  expect(
    cardObjection(
      ["Kind regards", "Ada Lind", from],
      ["Can you call me back today?"]
    )
  ).toBeUndefined();
});

test("a quoted closing is never the signature's closing", () => {
  const rows = [
    "Tom confirmed it.",
    "> Best",
    "Ada Lind",
    "Quarry Tools",
    "+49 211 555 0147",
    from,
  ];

  const split = splitSignature(
    rows.map((row, index) => lineFeatures(row, index)),
    {
      protectedLine: (index) => rows[index].startsWith(">"),
      sender: senderIdentity(from),
    }
  );

  expect(split?.start).toBe(2);
});

const officeCard =
  "Ada Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example";

test.each([
  ["without a size", "![image.png](https://files.example/att/1/image.png)"],
  [
    "larger than a logo",
    '![image.png](https://files.example/att/1/image.png "size=1280x720")',
  ],
])("a pasted image %s above the card stays message", (_, screenshot) => {
  const logo =
    '![logo.png](https://files.example/att/2/logo.png "size=180x60")';

  const source = `Please look at the error below.\n\nThanks\nAda\n\n${screenshot}\n\n${logo}\n\n${officeCard}\n`;

  const hidden = hiddenText(source, { from }).map(([, value]) => value);

  expect(hidden.join("")).not.toContain("image.png");
  expect(hidden.join("")).toContain("Mill Lane 12");
});

test.each([
  ["without a size", ""],
  ["larger than a logo", ' width="1280" height="720"'],
])("a pasted HTML image %s stays out of the signature", (_, size) => {
  const html = `<p>Please look at the error below.</p><p>Thanks<br>Ada</p><p><img src="https://files.example/1.png"${size}></p><p>${officeCard.replaceAll("\n", "<br>")}</p>`;
  const body = parseMailBody({ format: "html", value: html }, { from });
  const signature = body.children.find(({ tag }) => tag === "signature");

  expect(
    renderMailBody({ ...body, children: signature ? [signature] : [] })
  ).not.toContain("<img");
});

test("an office row with a postal code and a phone is a contact row", () => {
  expect(
    rowObjection(
      "NORTH: Mill Lane 12 l 40210 Northport l Germany l T: +49 211 555 0147"
    )
  ).toBeUndefined();
  expect(
    rowObjection(
      "WEST: 99 Quarry Plaza, Suite 500 l Northport, NY 10001 l USA l T: +1 212 555 0100"
    )
  ).toBeUndefined();
  expect(rowObjection("NORTH: Mill Lane 12 l 40210 Northport")).toBe("label");
  expect(rowObjection("Order: 40210 Northport, 0211 555 0147")).toBe("label");
});

test("a card with one row per office is a signature", () => {
  const card = [
    "Kind regards",
    "Ada Lind",
    "Quarry Tools",
    "NORTH: Mill Lane 12 l 40210 Northport l Germany l T: +49 211 555 0147",
    "SOUTH: Quarry Road 3 l 80331 Southport l Germany l T: +49 89 555 0100",
    "www.quarry.example",
  ].join("\n");

  const opening = "The valve ships on Friday.\n\n";

  expect(sections(`${opening}${card}\n`, { from })).toEqual([
    ["message", opening, undefined],
    ["signature", `${card}\n`, "likely"],
  ]);
});

describe("a promotion row that the organization sent before", () => {
  const card =
    "Quarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example";

  const promotion =
    "**NEW: Offers in our [WhatsApp News](https://www.quarry.example/news)**";

  const sign = (row: string, name: string) =>
    `Kind regards\n${name}\n${card}\n${row}\n`;

  const parse = (row: string, earlier = row) => {
    const body = `The valve ships on Friday.\n\n${sign(row, "Ada Lind")}`;

    const thread = createMailThreads([
      {
        author: "Ben Ward",
        body: `Done.\n\n${sign(earlier, "Ben Ward")}`,
        from: "ben.ward@quarry.example",
        id: "1",
      },
      { author: "Ada Lind", body, from, id: "2" },
    ]).get("2");

    return sections(body, { thread });
  };

  test("joins the footer", () => {
    expect(parse(promotion)).toEqual([
      ["message", "The valve ships on Friday.\n\n", undefined],
      ["signature", sign(promotion, "Ada Lind"), undefined],
    ]);
  });

  // The row ends the card above it; it never joins the card.
  const ended = (row: string) => [
    ["message", "The valve ships on Friday.\n\n", undefined],
    ["signature", sign("", "Ada Lind").slice(0, -1), undefined],
    ["message", `${row}\n`, undefined],
  ];

  test("ends the card when it links to another site", () => {
    const row =
      "**NEW: Offers in our [WhatsApp News](https://news.other.example/quarry)**";

    expect(parse(row)).toEqual(ended(row));
  });

  test.each([
    [
      "a reference number",
      "**NEW: Offers in our [WhatsApp News](https://www.quarry.example/news/4711)**",
    ],
    [
      "a credential label",
      "Login: [customer portal](https://www.quarry.example/portal)",
    ],
  ])("still objects with %s", (_, row) => {
    expect(parse(row).every(([type]) => type === "message")).toBe(true);
  });

  test("ends the card when it is new to the conversation", () => {
    expect(parse(promotion, "www.quarry.example")).toEqual(ended(promotion));
  });
});

describe("the sender's card directly above a forward", () => {
  const forward = [
    "---------- Forwarded message ---------",
    "From: Tom Reed <tom@lathe.example>",
    "Date: 14.07.2026 08:13",
    "Subject: Valve",
    `To: Ada Lind <${from}>`,
    "",
    "The valve leaks again.",
  ].join("\n");

  const card =
    "Ada Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147";

  test.each(["", "Kind regards\n"])(
    "signs it when the card holds the sender's mailbox (%j above)",
    (closing) => {
      const signed = `${closing}${card}\n${from}\n`;

      const { children } = parseEmailBody(`${signed}\n${forward}`, { from });
      const signature = children.find(({ type }) => type === "signature");

      expect(signature?.value).toMatch(/Ada Lind\n[^]*@quarry\.example\n$/u);
      expect(signature?.signatureEvidence).toBeUndefined();
      expect(children.at(-1)?.value).toContain("The valve leaks again.");
      expect(children.at(-1)?.type).toBe("message");
    }
  );

  test.each([
    [
      "without the sender's mailbox",
      `${card}\nwww.quarry.example\n\n${forward}`,
    ],
    [
      "below a note of the author's",
      `Please take care of this.\n\n${card}\n${from}\n\n${forward}`,
    ],
  ])("stays message %s", (_, source) => {
    expect(hiddenText(source, { from })).toEqual(
      hiddenText(source, { from, layout: false })
    );
    expect(sections(source, { from }).at(-1)?.[1]).toContain(
      "The valve leaks again."
    );
  });
});

test("a question that ends a paragraph above the card does not introduce it", () => {
  expect(
    cardObjection(["Ada Lind", from], ["Can you confirm the date?", ""])
  ).toBeUndefined();
  expect(
    cardObjection(["Ada Lind", from], ["> Can you confirm the date?", ""])
  ).toBeUndefined();

  const source = `The valve is fixed. Can you confirm the date?\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n`;

  expect(sections(source, { from }).at(-1)?.[0]).toBe("signature");
});

test("a sentence below the footer ends it without doubting the card", () => {
  const card =
    "Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example";

  const tail =
    "\nVAT ID: DE123456789\n\nRead about the ten best valves of the year on our website.\n";

  const body = `Thanks, that works.\n\n${card}\n${tail}`;

  const thread = createMailThreads([
    {
      author: "Ada Lind",
      body: `The offer is attached.\n\n${card}\n${tail}`,
      from,
      id: "1",
    },
    { author: "Ada Lind", body, from, id: "2" },
  ]).get("2");

  expect(sections(body, { thread })).toEqual([
    ["message", "Thanks, that works.\n\n", undefined],
    ["signature", `${card}\n`, undefined],
    ["signature", "\nVAT ID: DE123456789\n", "layout"],
    [
      "message",
      "\nRead about the ten best valves of the year on our website.\n",
      undefined,
    ],
  ]);
});

const imageUrl = "/api/attachments/12345678-9012-4345-8678-901234567890";

const withImage = (text: string, image: string) =>
  `${text}\n\nKind regards\n\n${image}\n\n${officeCard}\n\nVAT ID: DE123456789\n`;

// A caller that names an image by its stored bytes.
const imageBytes = (line: string) =>
  line.replaceAll(/!\[[^\]]*\]\([^)]*\)/gu, "\u0000image:1\u0000");

// The sections of a first and of a second mail with the same image above the card.
const imageSections = (
  alt: string,
  size: string,
  normalizeLine?: (line: string) => string
) => {
  const image = `![${alt}](${imageUrl}${size})`;
  const body = withImage("The valve is fixed.", image);
  const mail = { author: "Ada Lind", from, normalizeLine };

  const thread = createMailThreads([
    { ...mail, body: withImage("Done.", image), id: "1" },
    { ...mail, body, id: "2" },
  ]).get("2");

  return [sections(body, { from }), sections(body, { thread })].map((found) =>
    found.map(([type, value, evidence]) => [
      type,
      value?.replace("logo.png", ""),
      evidence,
    ])
  );
};

describe("an image without an alternative text", () => {
  test.each(["", ' "size=180x60"', ' "size=1280x720"'])(
    "is read like the same image with a file name (%j)",
    (size) => {
      const [first, repeated] = imageSections("", size, imageBytes);

      expect([first, repeated]).toEqual(
        imageSections("logo.png", size, imageBytes)
      );
      expect(repeated[1][0]).toBe("signature");
      expect(repeated[1][1]).toContain(imageUrl);
    }
  );

  test.each(["", ' "size=1280x720"'])(
    "stays content when it is new and large or without a size (%j)",
    (size) => {
      const [[message]] = imageSections("", size);

      expect(message[0]).toBe("message");
      expect(message[1]).toContain(imageUrl);
    }
  );
});
