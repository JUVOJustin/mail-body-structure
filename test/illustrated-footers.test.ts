import { expect, test } from "vitest";

import {
  createMailThreads,
  keepsAuthoredText,
  parseEmailBody,
  rowObjection,
} from "../src/index.ts";
import type { MailStructure, ThreadMessage } from "../src/index.ts";
import { tailKey } from "../src/layout-recurrence.ts";
import { textChecksum } from "../src/structure.ts";

const site = "[www.solara.example](https://www.solara.example/)";
const rule = "-".repeat(98);

const privacy =
  "Diese Nachricht ist vertraulich und ausschließlich für die bezeichneten Empfänger bestimmt. Informationen zur Verarbeitung personenbezogener Daten finden Sie unter [Datenschutz](https://solara.example/privacy), [Impressum](https://solara.example/legal) und [Kontakt](https://solara.example/contact).";

const notice =
  "This email and any attachments are confidential and intended solely for the use of the addressee. Please refer to our [privacy policy](https://solara.example/privacy), [legal notice](https://solara.example/legal) or [contact page](https://solara.example/contact).";

const register = [
  rule,
  "**Solara Werk GmbH**",
  "Mondweg 23",
  "12345 Nordstadt",
  "Geschäftsführung: Lea Mond",
  "Amtsgericht Nordstadt HRB 123456",
  "USt-IdNr.: DE 123456789",
  rule,
  privacy,
  "",
  notice,
].join("\n");

const icons = (id: number, nested: boolean, path = "") =>
  Array.from({ length: 5 }, (_, i) => {
    const uuid = `00000000-0000-4000-8000-${String(100 * id + i).padStart(12, "0")}`;
    const image = `![Symbol ${i}](/files/downloads/${uuid} "size=${i ? "24x24" : "160x45"}")`;

    const url = i
      ? `https://channel${i}.example/company/solara-werk${path}`
      : "https://solara.example/";

    return nested ? `[${image}](${url})` : `${image} [${url}](${url})`;
  }).join(" ");

const normalizeLine = (line: string) =>
  line.replaceAll(
    /!\[[^\]]*\]\(\/files\/downloads\/[a-f\d-]+(?<hash>\d) "size=\d+x\d+"\)/gu,
    "\u0000image:$<hash>\u0000"
  );

const customer = (id: number, nested: boolean) =>
  [
    site,
    icons(
      id,
      nested,
      nested ? "" : "/company/communication/social-media/profiles"
    ),
    register,
  ].join("\n");

const staff = "-- \nAri Teich\nari@marsh.example\nTel: +49 30 555 0123";
const reply = "Hallo Mira!\nPasst jetzt.\n";

const mail = (
  i: number,
  text: string,
  footer: string,
  marked = false,
  outgoing = false
) => {
  const top = text + footer;

  const history =
    i >= 3 ? `\n\nOn Monday, Tara wrote:\n> Is order ${i} ready?` : "";

  const body = top + history;

  const structure: MailStructure = {
    checksum: textChecksum(body),
    ranges: [],
    version: 1,
  };

  const end = top.split("\n").length;

  if (marked) {
    structure.ranges.push({
      end,
      kind: "signature",
      source: "signature-container",
      start: text.split("\n").length - 1,
    });
  }

  if (history) {
    structure.ranges.push({
      end: end + 3,
      kind: "history",
      source: "gmail-quote",
      start: end + 1,
    });
  }

  const message: ThreadMessage = {
    author: outgoing ? "Ari Teich" : "Mira Stern",
    body,
    from: outgoing ? "ari@marsh.example" : "mira@solara.example",
    id: String(i),
    normalizeLine,
    structure,
  };

  return { footer, history, message, text };
};

const read = (series: ReturnType<typeof mail>[]) => {
  const threads = createMailThreads(series.map(({ message }) => message));

  return series.map(
    ({ message }) =>
      parseEmailBody(message.body, {
        structure: message.structure,
        thread: threads.get(message.id),
      }).children
  );
};

test("a linked icon and an icon beside its address compare alike without losing the destination", () => {
  const key = tailKey(icons(1, true), normalizeLine);
  expect(key).toBe(tailKey(icons(2, false), normalizeLine));
  expect(key).not.toBe(
    tailKey(icons(1, true).replace("channel1.", "different."), normalizeLine)
  );
});

test.each(["unmarked", "container", "delimiter"])(
  "illustrated company footer, %s, alone and in a conversation",
  (marker) => {
    const series = Array.from({ length: 7 }, (_, i) => {
      if (i === 1 || i === 3) {
        return mail(
          i,
          i === 3 ? reply : "We are checking.\n\n",
          staff,
          true,
          true
        );
      }

      const footer = customer(i, i % 2 === 0);

      return mail(
        i,
        `Shipment ${i} arrived.\n\n`,
        marker === "delimiter" ? `-- \n${footer}` : footer,
        marker === "container"
      );
    });

    const [first] = read(series.slice(0, 1));
    expect(first[1]?.type).toBe("signature");

    if (marker === "unmarked") {
      expect(first[1]?.signatureEvidence).toBe("layout");
      expect(read(series)[0][1]?.signatureEvidence).toBe("recurring");
      expect(
        first.every(
          (p) => p.type === "message" || keepsAuthoredText(p.signatureEvidence)
        )
      ).toBe(true);
    }

    for (const [i, parts] of read(series).entries()) {
      const { message, footer, history, text } = series[i];

      const section = (kind: string) =>
        parts
          .filter((p) => p.type === kind)
          .map((p) => p.value)
          .join("")
          .trim();

      expect(parts.map((p) => p.value).join("")).toBe(message.body);
      expect(section("message")).toBe(text.trim());
      expect(section("signature")).toBe(footer);
      expect(section("quote")).toBe(history.trim());

      if (i === 3) {
        expect(parts.map((p) => p.type)).toEqual([
          "message",
          "signature",
          "quote",
        ]);
      }
    }
  }
);

test.each([
  ["gallery", `${site}\n${icons(0, true)}`],
  [
    "link list",
    `${site}\n[shop](https://solara.example/shop)\n[faq](https://solara.example/faq)`,
  ],
  ["review", `Können Sie diesen Text bitte prüfen?\n\n${customer(0, true)}`],
  ["legal copy", `${privacy}\n${notice}`],
  [
    "third party card",
    customer(0, true).replaceAll("solara.example", "supplier.example"),
  ],
])("a repeated %s stays in the message", (_, content) => {
  for (const parts of read(
    [0, 1, 2].map((i) => mail(i, `Revision ${i} is attached.\n\n`, content))
  )) {
    expect(parts.map((p) => p.type)).toEqual(["message"]);
  }
});

test("a request in a disclaimer still vetoes folding the row", () => {
  expect(rowObjection(notice)).toBeUndefined();
  expect(
    rowObjection(
      notice.replace("contact).", "contact) and approve the changes.")
    )
  ).toBe("request");
});

test("inline answers, postscripts and real requests after a policy link stay authored", () => {
  for (const ending of [
    "PS: Please call after lunch.",
    "Please refer to our privacy policy and approve the changes.",
  ]) {
    const series = [0, 1].map((i) =>
      mail(
        i,
        `On Monday, Tara wrote:\n> Which size?\nSmall ${i}.\n> Which shape?\nRound.\n\n`,
        `${customer(i, true)}\n\n${ending}`
      )
    );

    for (const [i, parts] of read(series).entries()) {
      const authored = parts
        .filter((p) => p.type === "message")
        .map((p) => p.value)
        .join("");

      expect(authored).toContain(`Small ${i}.`);
      expect(authored).toContain("Round.");
      expect(authored).toContain(ending);
    }
  }
});
