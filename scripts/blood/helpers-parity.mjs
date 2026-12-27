import { describe, expect, test } from "vitest";

import * as reference from "../../src/index.ts";
import { textChecksum } from "../../src/structure.ts";
import * as blood from "./helpers-check.mjs";

describe("Blood helpers", () => {
  test.each([
    ["original", "> **A**   B", "A B"],
    ["invariant", "   >> ![A](cid:logo)\t[B](https://b.test)", "A B"],
    ["counterexample", "    > **A**   B", "> A B"],
  ])("plainLine %s", (_, input, expected) => {
    expect(blood.plainLine(input)).toBe(expected);
    expect(blood.comparable(input)).toBe(reference.comparable(input));
  });

  test.each([
    ["original", "-- ", true],
    ["invariant", "\\-\\-\t", true],
    ["counterexample", " -- ", false],
  ])("signature delimiter %s", (_, input, expected) => {
    expect(blood.signatureDelimiter.test(input)).toBe(expected);
  });

  test.each([
    ["original", "sender", "Main 🌻\nDesk"],
    ["invariant", "recurring", "Main 🌻\nDesk"],
    ["counterexample", "position", "Main 🌻"],
  ])("authored sections and compact text %s", (_, evidence, expected) => {
    const body = "Main 🌻\nDesk\n> Prior";

    const sections = [
      { type: "message", value: body.slice(0, 8), start: 0, end: 8 },
      {
        type: "signature",
        value: body.slice(8, 13),
        start: 8,
        end: 13,
        signatureEvidence: evidence,
      },
      {
        type: "quote",
        value: body.slice(13),
        start: 13,
        end: body.length,
        quoted: [],
      },
    ];

    const saved = structuredClone(sections);
    const visible = blood.authoredSections(body, sections);
    expect(visible).toStrictEqual(reference.authoredSections(body, sections));
    expect(
      visible.map(({ start, end }) => body.slice(start, end)).join("")
    ).toBe(body);
    expect(blood.compactMailText(body, sections)).toBe(expected);
    expect(sections).toStrictEqual(saved);

    if (evidence === "position") {
      expect(visible).toBe(sections);
    }
  });

  test.each([
    ["original", "\n", false],
    ["invariant", "\r\n", true],
    ["counterexample", "\r", false],
  ])(
    "createMailThreads and extendsEarlierLine %s",
    (_, ending, useNormalizer) => {
      const raw = [
        "Please check stock.",
        "",
        "-- ",
        "Iris Lee",
        "IRIS@MAIL.TEST",
        "HTTPS://MAIL.TEST/About",
      ];

      const messages = [
        {
          id: "a",
          author: "Iris",
          from: "Iris <IRIS@mail.test>",
          body: raw.join(ending),
        },
        {
          id: "b",
          author: "Ray",
          body: ["> Please check stock.", ">", "Ready", ""].join(ending),
        },
        {
          id: "c",
          author: "Iris",
          from: "iris@mail.test",
          body: "Follow-up.",
          normalizeLine: useNormalizer ? (s) => s.toUpperCase() : undefined,
        },
      ];

      const actual = blood.createMailThreads(messages);
      const oracle = reference.createMailThreads(messages);
      expect(actual).toStrictEqual(oracle);
      const first = actual.get("a");
      const last = actual.get("c");
      expect(last.index).toBe(first.index);
      expect(last.confirmedFooters).toBe(first.confirmedFooters);
      expect(blood.extendsEarlierLine(last, "please check stock. today")).toBe(
        true
      );
      expect(blood.extendsEarlierLine(first, "please check stock. today")).toBe(
        false
      );
      expect(blood.extendsEarlierLine(last, "please check prices today")).toBe(
        false
      );
    }
  );

  test("duplicate thread IDs throw even for different senders", () => {
    expect(() =>
      blood.createMailThreads([
        { id: "a", body: "X", author: "A" },
        { id: "a", body: "Y", author: "B" },
      ])
    ).toThrow(RangeError);
  });

  test.each([
    ["original", "Reply.\n\n**Lee**\nDesk\n"],
    ["invariant", "Reply.\r\nLee Desk"],
    ["counterexample", "Reply. Lee\nDesk"],
    ["extra rows", "Reply.\nLee\n+123\nDesk\nMore"],
    ["empty", ""],
  ])("structure votes %s", (_, target) => {
    const source = "Reply.\nLee\nDesk";

    const structure = {
      version: 1,
      checksum: textChecksum(source),
      ranges: [
        { start: 1, end: 3, kind: "signature", source: "signature-container" },
      ],
    };

    expect(blood.alignMailStructure(structure, source, target)).toStrictEqual(
      reference.alignMailStructure(structure, source, target)
    );
  });
});

describe("Blood helpers Unicode header labels", () => {
  test.each([
    ["original", "BİLGİ: Ayşe Demir", "label"],
    ["invariant", "İLK: İrem", "label"],
    ["counterexample", "Telefon: +49 123456789", undefined],
  ])("%s", (_, input, expected) => {
    expect(blood.rowObjection(input)).toBe(expected);
    expect(blood.comparable(input)).toBe(reference.comparable(input));
    const message = `Reply.\n\n${input}`;
    const { children } = blood.parseEmailBody(message);
    expect(children.map(({ value }) => value).join("")).toBe(message);
    expect(children.every(({ type }) => type === "message")).toBe(true);
  });
});
