// Text that a person typed is never hidden. A short line above or below a card looks like a
// row of it, and typing it again makes it recur like one, so only the core of a card is ever
// hidden: from its sign-off or the sender's name down to its last contact, address, notice
// or logo.
import { describe, expect, test } from "vitest";

import { parseMailBody } from "../src/body.ts";
import { htmlMailStructure, parseHtmlEmailBody } from "../src/html.ts";
import { createMailThreads, parseEmailBody } from "../src/index.ts";
import type { ThreadMessage } from "../src/index.ts";
import { hiddenText, shown } from "./authored.ts";

type Mail = Partial<ThreadMessage> & { body: string };

const ada = { author: "Ada Lind", from: "ada.lind@quarry.example" };

const tom = (body = "Thanks, noted.") => ({
  author: "Tom Reed",
  body,
  from: "tom@lathe.example",
});

const texts = [
  "I checked page one.",
  "Page two is fine too.",
  "Page three has a typo.",
  "Page four is empty.",
];

// Mails of Ada with a reply of Tom between them. Ada's mails stand at 0, 2, 4 and 6.
const mailsOf = (body: (text: string, at: number) => string, count = 3) =>
  texts
    .slice(0, count)
    .flatMap((text, at) => [
      ...(at ? [tom()] : []),
      { ...ada, body: body(text, at) },
    ]);

const threadsOf = (mails: readonly Mail[]) =>
  createMailThreads(mails.map((mail, at) => ({ id: String(at), ...mail })));

const sectionsOf = (mails: readonly Mail[], at: number) =>
  parseEmailBody(mails[at].body, {
    thread: threadsOf(mails).get(String(at)),
  }).children;

// Whether the first or the last copy of a line in a mail stays in view.
const staysShown = (
  mails: readonly Mail[],
  at: number,
  line: string,
  copy: string
) => {
  const { body } = mails[at];
  const offset = copy === "first" ? body.indexOf(line) : body.lastIndexOf(line);

  const section = sectionsOf(mails, at).find(
    ({ start, end }) => start <= offset && offset < end
  );

  return offset !== -1 && section !== undefined && shown(section);
};

const hiddenRows = (mails: readonly Mail[], at: number) =>
  hiddenText(mails[at].body, { thread: threadsOf(mails).get(String(at)) })
    .flatMap((section) => section[1].split("\n"))
    .filter((row) => row.trim());

const bare =
  "Ada Lind\nQuarry Tools\n40210 Northport\nTel 0211 5550147\nwww.quarry.example";

const signed = `Kind regards\n${bare}`;
const ours = [0, 2, 4];

describe("a short line next to a card without a sign-off", () => {
  test.each(
    ["Will do", "Nein", "Call me"].flatMap((line) => [
      [line, "directly above", `${line}\n${bare}`, "first"],
      [line, "in a paragraph above", `${line}\n\n${bare}`, "first"],
      [line, "in a paragraph below", `${bare}\n\n${line}`, "last"],
      [line, "directly below", `${bare}\n${line}`, "last"],
    ])
  )("%s %s it stays in view in every mail", (line, _, block, copy) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`);

    for (const at of ours) {
      expect(staysShown(mails, at, line, copy)).toBe(true);
    }
  });

  test.each(["Will do", "Nein", "Call me"])(
    "%s typed only in the later mails stays in view",
    (line) => {
      for (const block of [`${bare}\n\n${line}`, `${line}\n${bare}`]) {
        const mails = mailsOf(
          (text, at) => `Hello Tom,\n\n${text}\n\n${at ? block : bare}`,
          4
        );

        for (const at of [2, 4, 6]) {
          expect(hiddenRows(mails, at)).not.toContain(line);
        }
      }
    }
  );
});

describe("a short line below a card with a sign-off", () => {
  test.each(
    ["Danke", "Thanks", "Call me", "Tom?"].flatMap((line) => [
      [line, "in a paragraph below the card", `${signed}\n\n${line}`],
      [line, "directly below the card", `${signed}\n${line}`],
      [line, "below a sign-off and a name", `Kind regards\nAda\n\n${line}`],
    ])
  )("%s %s stays in view in every mail", (line, _, block) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`);

    for (const at of ours) {
      expect(staysShown(mails, at, line, "last")).toBe(true);
    }
  });

  // The register row ends the card, and what follows it was hidden as its tail.
  test.each(["Danke", "Thanks", "Na gut", "Call me"])(
    "%s below the register row of a card stays in view",
    (line) => {
      const legal = "Quarry Tools GmbH · HRB 4711 · Amtsgericht Northport";

      const card = `Kind regards\nAda Lind\nHead of Tooling\nMill Lane 12\nTel 0211 5550147\nwww.quarry.example\n${legal}`;

      for (const gap of ["\n", "\n\n"]) {
        const mails = mailsOf(
          (text) => `Hello Tom,\n\n${text}\n\n${card}${gap}${line}`
        );

        for (const at of ours) {
          expect(staysShown(mails, at, line, "last")).toBe(true);
          expect(hiddenRows(mails, at)).not.toContain(line);
        }
      }
    }
  );
});

describe("a link or the sender's own mailbox alone above a sign-off", () => {
  test.each(
    [
      "www.quarry.example",
      "ada.lind@quarry.example",
      "https://quarry.example/upload",
    ].flatMap((line) =>
      ["Kind regards", "LG"].flatMap((signOff) => [
        [
          line,
          `in a paragraph above ${signOff}`,
          `${line}\n\n${signOff}\n${bare}`,
        ],
        [line, `directly above ${signOff}`, `${line}\n${signOff}\n${bare}`],
      ])
    )
  )("%s %s stays in view in every mail", (line, _, block) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`, 4);

    for (const at of [0, 2, 4, 6]) {
      expect(staysShown(mails, at, line, "first")).toBe(true);
    }
  });
});

describe("the sender's card below a heading is sent as content", () => {
  const headings = [
    "Billing address",
    "Invoice to",
    "Rechnung an",
    "Rechnungsadresse",
    "Kontakt",
    "Meine Daten",
    "送付先",
    "Ship it to:",
  ];

  test.each(headings)("%s, after two mails that the card signed", (heading) => {
    const mails = [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${bare}` },
      tom(),
      { ...ada, body: `Hello Tom,\n\nonce more.\n\n${bare}` },
      tom("Where do we send the invoice?"),
      { ...ada, body: `Hello Tom,\n\n${heading}\n${bare}` },
      tom("And the delivery?"),
      { ...ada, body: `The same.\n\n${heading}\n\n${bare}` },
    ];

    // The card signed the second mail, and the reader saw it in the first one.
    expect(hiddenRows(mails, 2)).toContain("Ada Lind");
    expect(hiddenRows(mails, 4)).toEqual([]);
    expect(hiddenRows(mails, 6)).toEqual([]);
  });

  test.each(headings)("%s in every mail", (heading) => {
    for (const gap of ["\n", "\n\n"]) {
      const mails = mailsOf(
        (text) => `Hello Tom,\n\n${text}\n\n${heading}${gap}${bare}`
      );

      for (const at of ours) {
        expect(hiddenRows(mails, at)).toEqual([]);
      }
    }
  });
});

describe("a number that the sender types below the card that holds it", () => {
  const phone = "Tel 0211 5550147";

  test("below a card without a sign-off", () => {
    const mails = [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${bare}` },
      tom(),
      { ...ada, body: `Please call.\n\n${bare}\n\n${phone}` },
      tom(),
      { ...ada, body: `Again, call\n\n${phone}` },
      tom(),
      { ...ada, body: `Call:\n${phone}\n\n${bare}` },
    ];

    expect(staysShown(mails, 2, phone, "last")).toBe(true);
    expect(staysShown(mails, 4, phone, "last")).toBe(true);
    expect(staysShown(mails, 6, phone, "first")).toBe(true);
  });

  test("in a paragraph below a card with a sign-off", () => {
    const mails = [
      { ...ada, body: `Hello Tom,\n\noffer attached.\n\n${signed}` },
      tom(),
      { ...ada, body: `Please call.\n\n${signed}\n\n${phone}` },
      tom(),
      { ...ada, body: `Again, please call.\n\n${signed}\n\n${phone}` },
    ];

    expect(staysShown(mails, 2, phone, "last")).toBe(true);
    expect(staysShown(mails, 4, phone, "last")).toBe(true);
  });
});

describe("a row that the layout pass folded into a card is not hidden later", () => {
  test.each(
    ["1000 EUR", "Zimmer 204"].flatMap((line) => [
      [line, "directly above the card", `${line}\n${bare}`, "first"],
      [line, "directly below the card", `${bare}\n${line}`, "last"],
    ])
  )("%s %s", (line, _, block, copy) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`, 4);

    for (const at of [0, 2, 4, 6]) {
      expect(staysShown(mails, at, line, copy)).toBe(true);
    }
  });
});

describe("a typed line below a delimited signature", () => {
  test.each(["Will do", "Am Freitag", "Call me"])(
    "%s below the last contact stays in view",
    (line) => {
      for (const gap of ["\n", "\n\n"]) {
        const mails = mailsOf(
          (text) => `Hello Tom,\n\n${text}\n\n-- \n${bare}${gap}${line}`
        );

        for (const at of ours) {
          expect(staysShown(mails, at, line, "last")).toBe(true);
          expect(hiddenRows(mails, at)).toContain("Tel 0211 5550147");
        }
      }
    }
  );
});

describe("a paragraph that the sender sent before below a card", () => {
  test("stays in view, and the card is hidden", () => {
    const note = "Our new office opens in May.";

    const mails = mailsOf(
      (text) => `Hello Tom,\n\n${text}\n\n${signed}\n\n${note}`
    );

    for (const at of ours) {
      expect(staysShown(mails, at, note, "last")).toBe(true);
    }
  });
});

describe("real signatures are still hidden", () => {
  const cardRows = bare.split("\n");

  test("a card without a sign-off, once the reader saw it", () => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${bare}`, 4);

    expect(hiddenRows(mails, 0)).toEqual([]);

    for (const at of [2, 4, 6]) {
      expect(hiddenRows(mails, at)).toEqual(cardRows);
    }
  });

  test("a card with a sign-off, once the reader saw it", () => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${signed}`, 4);

    for (const at of [2, 4, 6]) {
      expect(hiddenRows(mails, at)).toEqual(["Kind regards", ...cardRows]);
    }
  });

  test("a card with a title, and the slogan below its last contact stays in view", () => {
    const titled = bare.replace("Ada Lind\n", "Ada Lind\nHead of Tooling\n");
    const slogan = "We build pumps";

    const mails = mailsOf(
      (text) => `Hello Tom,\n\n${text}\n\n${titled}\n${slogan}`,
      4
    );

    for (const at of [2, 4, 6]) {
      expect(hiddenRows(mails, at)).toEqual(titled.split("\n"));
      expect(staysShown(mails, at, slogan, "last")).toBe(true);
    }
  });

  test("a card with a sign-off, a first name, a title and a register row", () => {
    const legal = "Quarry Tools GmbH · HRB 4711 · Amtsgericht Northport";

    const card = `Kind regards\nAda\nHead of Tooling\n\nQuarry Tools GmbH\nMill Lane 12\n40210 Northport\nTel 0211 5550147\nwww.quarry.example\n${legal}`;

    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${card}`, 4);

    for (const at of [2, 4, 6]) {
      expect(hiddenRows(mails, at)).toContain("Mill Lane 12");
      expect(hiddenRows(mails, at)).toContain(legal);
    }
  });

  test("a sign-off and a first name, once the sender sent both before", () => {
    const mails = mailsOf(
      (text) => `Hello Tom,\n\n${text}\n\nKind regards\nAda`
    );

    expect(hiddenRows(mails, 4)).toEqual(["Kind regards", "Ada"]);
  });

  test("a delimited signature with its legal notice and a rule", () => {
    const notice =
      "This e-mail may contain confidential and/or privileged information. If you are not the intended recipient, please notify the sender immediately and destroy this e-mail.";

    const body = `Hello Tom,\n\nthe offer is attached.\n\n-- \n${bare}\n\n----------\n\n${notice}`;

    expect(
      hiddenText(body, { from: ada.from }).flatMap((section) =>
        section[1].split("\n").filter((row) => row.trim())
      )
    ).toEqual(["-- ", ...cardRows, "----------", notice]);
  });
});

const confidential =
  "This e-mail may contain confidential and/or privileged information. If you are not the intended recipient, please notify the sender immediately and destroy this e-mail.";

const legal =
  "Quarry Tools GmbH · Sitz Northport · HRB 4711\nGeschäftsführer: Jonas Roth";

describe("a short line directly below the legal rows or the notice under a card", () => {
  test.each(
    ["Will do", "Nein", "Ok", "1000 EUR", "Zimmer 204"].flatMap((line) => [
      [line, "legal rows", `${signed}\n\n${legal}\n${line}`],
      [
        line,
        "legal rows of a card without a sign-off",
        `${bare}\n\n${legal}\n${line}`,
      ],
      [line, "a notice", `${signed}\n\n${confidential}\n${line}`],
    ])
  )("%s below %s stays in view in every mail", (line, _, block) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`);

    for (const at of ours) {
      expect(staysShown(mails, at, line, "last")).toBe(true);
    }

    expect(hiddenRows(mails, 4)).toContain("Tel 0211 5550147");
    expect(hiddenRows(mails, 4)).not.toContain(line);
  });

  test("a paragraph after the notice paragraph of an HTML mail stays in view", () => {
    const card = signed.split("\n").join("<br>");

    const mails = texts.slice(0, 3).flatMap((text, at) => [
      ...(at ? [{ ...tom(), html: "<p>Thanks, noted.</p>" }] : []),
      {
        ...ada,
        html: `<p>Hello Tom,</p><p>${text}</p><p>${card}</p><p>${confidential}</p><p>Will do</p>`,
      },
    ]);

    const threads = createMailThreads(
      mails.map(({ html, ...mail }, at) => {
        const { structure, text } = htmlMailStructure(html);

        return { ...mail, body: text, id: String(at), structure };
      })
    );

    for (const at of ours) {
      const { document, text } = parseHtmlEmailBody(mails[at].html, {
        thread: threads.get(String(at)),
      });

      const offset = text.lastIndexOf("Will do");

      const section = document.children.find(
        ({ start, end }) => start <= offset && offset < end
      );

      expect(section !== undefined && shown(section)).toBe(true);
    }
  });
});

describe("a sentence with a register word is no register row", () => {
  test.each([
    "VAT is included",
    "zzgl. USt",
    "Geschäftsführung ist informiert",
    "HRB Auszug anbei",
    "zzgl. MwSt. 190 EUR",
    "Plus VAT of 250 EUR",
    "VAT 1200 USD",
    "USt in 2024 gezahlt",
    "UID 12345",
    "HR B2B 2024",
    "Amtsgericht Northport hat angerufen",
    "Handelsregister Auszug anbei",
    "Geschäftsführung: Freigabe erteilt",
    "Registered in Germany since 2020",
    "Registered office: see attachment",
    "Company no. is 0815",
  ])("%s in a paragraph below the card stays in view", (line) => {
    const mails = mailsOf(
      (text) => `Hello Tom,\n\n${text}\n\n${signed}\n\n${line}`,
      4
    );

    for (const at of [0, 2, 4, 6]) {
      expect(staysShown(mails, at, line, "last")).toBe(true);
    }
  });

  test.each([
    "Quarry Tools GmbH · HRB 4711 · Amtsgericht Northport",
    "USt-IdNr. DE123456789",
    "Geschäftsführerin: Ada Lind",
    "Registered in England and Wales",
    "Company No. 1234567",
  ])("%s below the card is hidden with it", (row) => {
    const mails = mailsOf(
      (text) => `Hello Tom,\n\n${text}\n\n${signed}\n\n${row}`,
      4
    );

    for (const at of [4, 6]) {
      expect(hiddenRows(mails, at)).toContain(row);
    }
  });
});

describe("the ways a sender signs above the card do not make it content", () => {
  const cardRows = bare.split("\n");
  const logo = "![logo](https://quarry.example/logo.png)";

  const profiles =
    "[LinkedIn](<https://www.linkedin.com/company/quarry>) \\| [Instagram](<https://www.instagram.com/quarry>)";

  test.each([
    ["the first name alone", `Ada\n\n${bare}`, ["Ada", ...cardRows]],
    [
      "the first name below a short closing",
      `Bis Montag,\n\nAda\n\n${bare}`,
      ["Ada", ...cardRows],
    ],
    [
      "a closing the list does not hold and the first name",
      `Danke dir und viele Grüße\n\nAda\n\n${bare}`,
      ["Ada", ...cardRows],
    ],
    [
      "a short closing and the first name",
      `BG\n\nAda\n\n${bare}`,
      ["BG", "Ada", ...cardRows],
    ],
    [
      "a sign-off with the name on its line",
      `Viele Grüße, Ada\n\n${bare}`,
      ["Viele Grüße, Ada", ...cardRows],
    ],
    [
      "a short sign-off with the name",
      `LG Ada\n\n${bare}`,
      ["LG Ada", ...cardRows],
    ],
    [
      "a sign-off that goes on",
      `Viele Grüße und einen guten Wochenstart\n${bare}`,
      cardRows,
    ],
    [
      "a rule on top of the card",
      `----------\n${bare}`,
      ["----------", ...cardRows],
    ],
    [
      "the first name above a logo",
      `Ada\n\n${logo}\n\n${bare}`,
      ["Ada", logo, ...cardRows],
    ],
    [
      "profile links with escaped pipes",
      `${bare}\n${profiles}`,
      [...cardRows, profiles],
    ],
  ])("%s: the card is hidden once the reader saw it", (_, block, hidden) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`, 4);

    for (const at of [4, 6]) {
      expect(hiddenRows(mails, at)).toEqual(hidden);
    }
  });

  test("a card that starts with a company of many words", () => {
    const company =
      "Quarry Tools GmbH & Co. KG\nMill Lane 12\n40210 Northport\nTel 0211 5550147\nwww.quarry.example";

    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${company}`, 4);

    for (const at of [2, 4, 6]) {
      expect(hiddenRows(mails, at)).toEqual(company.split("\n"));
    }
  });

  test("an HTML card directly below the text, without an empty paragraph", () => {
    const rows = cardRows.map((row) => `<div>${row}</div>`).join("");

    const mails = texts.flatMap((text, at) => [
      ...(at ? [{ ...tom(), html: "<p>Thanks, noted.</p>" }] : []),
      { ...ada, html: `<p>Hello Tom,</p><p>${text}</p>${rows}` },
    ]);

    const threads = createMailThreads(
      mails.map(({ html, ...mail }, at) => {
        const { structure, text } = htmlMailStructure(html);

        return { ...mail, body: text, id: String(at), structure };
      })
    );

    for (const at of [2, 4, 6]) {
      const { document } = parseHtmlEmailBody(mails[at].html, {
        thread: threads.get(String(at)),
      });

      expect(
        document.children
          .filter((section) => !shown(section))
          .flatMap(({ value }) => value.split("\n"))
          .filter((row) => row.trim())
      ).toEqual(cardRows);
    }
  });
});

const hiddenRowsOf = (body: string, from?: string) =>
  hiddenText(body, { from })
    .flatMap((section) => section[1].split("\n"))
    .filter((row) => row.trim());

describe("a card that the card rules hide at once, in a single message", () => {
  const mailed = `Kind regards\nAda Lind\nQuarry Tools\nTel 0211 5550147\nada.lind@quarry.example`;

  test.each(
    [
      "Will do",
      "Nein",
      "Ok",
      "1000 EUR",
      "Zimmer 204",
      "Will do\nDanke",
      "Nein\nOk\nPasst",
      "1000 EUR\nZimmer 204",
    ].flatMap((typed) => [
      [typed, "a notice", confidential],
      [typed, "legal rows", legal],
    ])
  )("%s directly below %s stays in view", (typed, _, notice) => {
    const body = `Hello Tom,\n\nthe offer is attached.\n\n${mailed}\n\n${notice}\n${typed}\n`;

    for (const from of [ada.from, undefined]) {
      const hidden = hiddenRowsOf(body, from);

      expect(hidden).toContain("Tel 0211 5550147");
      expect(hidden).toContain(notice.split("\n")[0]);

      for (const row of typed.split("\n")) {
        expect(hidden).not.toContain(row);
      }
    }
  });

  test("a row in the notice paragraph of an HTML mail keeps the rich signature in view", () => {
    const html = `<p>Hello Tom,</p><p>the offer is attached.</p><p>${mailed.split("\n").join("<br>")}</p><p>${confidential}<br>Will do</p>`;

    const { document } = parseHtmlEmailBody(html, { from: ada.from });

    const section = document.children.find(({ value }) =>
      value.includes("Will do")
    );

    expect(section !== undefined && shown(section)).toBe(true);

    const rich = JSON.stringify(
      parseMailBody({ format: "html", from: ada.from, value: html })
    );

    expect(rich).toContain('"signatureEvidence":"layout"');
    expect(rich).not.toContain('"signatureEvidence":"position"');
  });
});

describe("marks that say something are no rule", () => {
  test.each(
    [":)", ":-)", ";)", "^^", ":/", "->", "=>"].flatMap((marks) => [
      [marks, "below", `${signed}\n\n${marks}`, "last"],
      [marks, "directly below", `${signed}\n${marks}`, "last"],
      [marks, "above", `${marks}\n\n${bare}`, "first"],
    ])
  )("%s %s a card stays in view in every mail", (marks, _, block, copy) => {
    const mails = mailsOf((text) => `Hello Tom,\n\n${text}\n\n${block}`, 4);

    for (const at of [0, 2, 4, 6]) {
      expect(staysShown(mails, at, marks, copy)).toBe(true);
    }
  });
});

test("rows far below a delimited card are not hidden for being far away", () => {
  const typed = Array.from({ length: 500 }, (_, at) => `Item ${at} is done`);
  const body = `Hello Tom,\n\n-- \n${bare}\n${typed.join("\n")}\n`;

  const hidden = hiddenText(body, { from: ada.from })
    .flatMap((section) => section[1].split("\n"))
    .filter((row) => row.trim());

  expect(hidden).toEqual(["-- ", ...bare.split("\n")]);
});

describe("rows that the sender typed between a card and a rule below it", () => {
  test.each([
    ["MwSt. 19 %\nzzgl. MwSt. 190 EUR"],
    ["Will do"],
    [":)"],
    ["Das passt so."],
  ])("%s stays in view when the first mail is sent again", (typed) => {
    const first = `Hello Tom,\n\nWe will get back to you tomorrow.\n\n${bare}\n${typed}\n\n----------`;
    const second = `Looks fine to me.\n\n${bare}\n\n${typed}\n\n----------`;

    for (const between of [[], [tom()]]) {
      const mails = [
        { ...ada, body: first },
        { ...ada, body: second },
        ...between,
        { ...ada, body: first },
      ];

      const hidden = hiddenRows(mails, mails.length - 1);

      for (const row of typed.split("\n")) {
        expect(hidden).not.toContain(row);
      }
    }
  });
});

describe("rows that belong to the card's legal footer", () => {
  test.each([
    "Siège social : 12 rue de la Paix, 75002 Paris",
    "Domicilio social: calle Mayor 1, 28013 Madrid",
    "Siedziba: ulica Długa 5, 00-238 Warszawa",
    "Geschäftsführer: Dr. med. Jonas Roth",
    "Geschäftsführer: Jonas Roth und Eva Lind, beide einzelvertretungsberechtigt",
    "Company registration: England and Wales, number 01234567",
  ])("%s below the card is hidden with it", (row) => {
    for (const gap of ["\n", "\n\n"]) {
      const mails = mailsOf(
        (text) => `Hello Tom,\n\n${text}\n\n${signed}${gap}${row}`,
        4
      );

      for (const at of [4, 6]) {
        expect(hiddenRows(mails, at)).toEqual([...signed.split("\n"), row]);
      }
    }
  });

  test("the last sentence of a wrapped disclaimer is hidden with it", () => {
    const wrapped = [
      "This e-mail may contain confidential and/or privileged information. If",
      "you are not the intended recipient, please notify the sender at once.",
      "Any unauthorised copying, disclosure or distribution of the material",
      "in this e-mail is strictly forbidden.",
    ];

    const body = `Hello Tom,\n\nthe offer is attached.\n\n-- \n${bare}\n\n${wrapped.join("\n")}\n`;

    expect(hiddenRowsOf(body, ada.from)).toEqual([
      "-- ",
      ...bare.split("\n"),
      ...wrapped,
    ]);
  });

  test("a short line in lower case below a notice that ends its sentence stays in view", () => {
    const body = `Hello Tom,\n\nthe offer is attached.\n\n-- \n${bare}\n\n${confidential}\nok passt so\n`;

    expect(hiddenRowsOf(body, ada.from)).not.toContain("ok passt so");
  });

  test.each(["\\---", "\\----", "\\==="])(
    "the escaped rule %s below a card in a single message hides nothing more",
    (rule) => {
      const own = `Kind regards\nAda Lind\nQuarry Tools\n${ada.from}\nTel 0211 5550147`;
      const body = `Hello Tom,\n\nthe offer is attached.\n\n${own}\n${rule}\n`;

      expect(hiddenRowsOf(body, ada.from)).toEqual(own.split("\n"));
    }
  );

  test.each(["\\---", "\\----", "\\==="])(
    "a sentence between a card and the escaped rule %s stays in view",
    (rule) => {
      const own =
        "Kind regards,\nAda Lind\nFreelance Tooling\nMobil 0171 5550147\nwww.quarry.example";

      for (const sentence of [
        "Wir kommen am Montag.",
        "Wir kommen am Montag um zehn Uhr zu Ihnen ins Büro und bringen die Unterlagen mit.",
      ]) {
        for (const gap of ["\n", "\n\n"]) {
          const body = `Hello Tom,\n\nI checked the page.\n\n${own}${gap}${sentence}\n\n${rule}`;

          for (const from of [ada.from, undefined]) {
            expect(hiddenRowsOf(body, from)).not.toContain(sentence);
          }

          const mails = [{ ...ada, body }];

          expect(hiddenRows(mails, 0)).not.toContain(sentence);
        }
      }
    }
  );

  test.each(["\\--", "\\---", "\\-\\-\\-", "====="])(
    "the rule %s below the card is hidden with it",
    (rule) => {
      const mails = mailsOf(
        (text) => `Hello Tom,\n\n${text}\n\n${signed}\n${rule}`,
        4
      );

      expect(hiddenRows(mails, 6)).toEqual([...signed.split("\n"), rule]);
    }
  );
});

const itemsFrom = (from: number) =>
  Array.from({ length: 250 }, (_, at) => `Item ${from + at} is done`);

test("a delimited block whose only contact stands far from both ends stays in view", () => {
  const body = `Hello Tom,\n\n-- \nAda Lind\n${itemsFrom(0).join("\n")}\nTel 0211 5550147\n${itemsFrom(250).join("\n")}\n`;

  expect(hiddenRowsOf(body, ada.from)).toEqual(["-- "]);
});

test.each([
  ["Die Abholung organisiert unsere Werkstatt.", "Tel: +49 30 5550 0183"],
  ["受け取りの連絡先です。", "電話：+81 3 5550 0183"],
  [
    "Voici le contact pour la livraison.",
    "[quai@port.example](mailto:quai@port.example)",
  ],
])(
  "a contact introduced after a complete signature stays visible: %s",
  (intro, contact) => {
    const followup = `${intro}\n${contact}`;
    const body = `The batch is ready.\n\nKind regards\nAda Lind\nQuarry Works\nTel: +44 20 7946 0222\n${ada.from}\nhttps://quarry.example\n\n${followup}`;
    const { children } = parseEmailBody(body, { from: ada.from });

    expect(
      children.some(
        (part) => part.type === "signature" && part.value.includes(ada.from)
      )
    ).toBe(true);
    expect(
      children
        .filter(shown)
        .map((part) => part.value)
        .join("")
    ).toContain(followup);
  }
);
