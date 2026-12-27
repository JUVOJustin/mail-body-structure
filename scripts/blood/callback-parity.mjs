import { expect, test } from "vitest";

import * as reference from "../../dist/index.js";
import * as candidate from "./index-check.mjs";

const earlier = [
  "The meeting finishes tomorrow.",
  "The red chairs are reserved.",
  "Thanks.",
];

const compare = (copy, separator, calls) => {
  const body = [
    "Ready.",
    "From: Kim Lake <kim@dock.example>",
    "Sent: Friday",
    ...copy,
  ].join(separator);

  const parse = ({ createMailThreads, parseEmailBody }) => {
    const thread = createMailThreads([
      { id: "one", from: "kim@dock.example", body: earlier.join(separator) },
      { id: "two", from: "lee@bay.example", body },
    ]).get("two");

    const requests = [];

    const document = parseEmailBody(body, {
      thread,
      refineQuotedFooter(lines, kinds, start, context) {
        expect(context).toBe(thread);
        requests.push({ lines, kinds: [...kinds], start });
        kinds[start + 1] = "message";
      },
    });

    return { document, requests };
  };

  const expected = parse(reference);
  const result = parse(candidate);

  expect(result).toStrictEqual(expected);
  expect(result.requests).toHaveLength(calls);
  expect(result.document.children.map(({ value }) => value).join("")).toBe(
    body
  );
  expect(result.document.children.at(-1).type).toBe(
    calls ? "message" : "quote"
  );
};

test("a callback can release the last row in an incomplete copy", () => {
  compare([earlier[0], earlier[2]], "\n", 1);
});

test("CRLF and a new inline reply keep the same callback boundary", () => {
  compare([...earlier.slice(0, 2), "We will be attending."], "\r\n", 1);
});

test("a complete copy needs no unmatched-row callback", () => {
  compare(earlier, "\n", 0);
});
