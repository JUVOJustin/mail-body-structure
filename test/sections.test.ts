import { describe, expect, test } from "vitest";

import { cases as cards } from "./cards.fixture.ts";
import { cases as closings } from "./closings.fixture.ts";
import { cases as quotes } from "./quotes.fixture.ts";
import {
  caseProblems,
  codesOf,
  headingAnchors,
  limitRows,
  unsafeGapRows,
} from "./sections.test-utils.ts";
import { cases as threads } from "./threads.fixture.ts";
import { cases as typedText } from "./typed-text.fixture.ts";

const all = [...closings, ...cards, ...typedText, ...threads, ...quotes];

const gaps = all.filter(({ gap }) => gap);

const reference = new URL("../docs/reference.md", import.meta.url);

describe("section fixtures", () => {
  test("every case is well formed and has its own id", () => {
    expect(caseProblems(all)).toStrictEqual([]);
  });

  test.each(gaps.map((item) => [item.id, item] as const))(
    "known gap %s records a safe reading and wants another one",
    (_, item) => {
      expect(unsafeGapRows(item)).toStrictEqual([]);
      expect(item.gap?.wanted).not.toStrictEqual(codesOf(item));
    }
  );

  test("every limit points at a documented known limit", () => {
    const anchors = new Set(
      headingAnchors(reference).filter((anchor) =>
        anchor.startsWith("known-limits")
      )
    );

    const undocumented = limitRows(all).filter(
      ({ limit }) => !anchors.has(limit)
    );

    expect(undocumented).toStrictEqual([]);
  });

  test("a row with a limit is hidden by design, not typed", () => {
    const typed = limitRows(all).filter(({ code }) => /^[MT*]$/u.test(code));

    expect(typed).toStrictEqual([]);
  });
});
