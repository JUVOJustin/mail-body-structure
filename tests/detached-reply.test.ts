import { expect, test } from "vitest";

import { parseEmailBody } from "../src/index.ts";

const from = "ines.pike@wren.example";

const card = [
  "Ines Pike",
  "Field sales | Wren Ltd",
  "Tel: +44 20 555 0141",
  from,
  "https://wren.example",
].join("\n");

const message = "I received your samples.";
const compact = `${message}\nBR\n${card}`;

test.each([
  [compact, "Agreed"],
  [compact, "Tel: +44 20 555 0990"],
  [`${message}\n\nBest regards,\n${card}`, "了解"],
  [`${message}\n\n${card}`, "Can do"],
])("a detached answer below %s stays in the message (%s)", (prefix, reply) => {
  const { children } = parseEmailBody(`${prefix}\n\n${reply}`, { from });

  expect(children.at(-1)).toMatchObject({
    type: "message",
    value: expect.stringContaining(reply),
  });
  expect(children.at(-2)).toMatchObject({
    type: "signature",
    value: expect.stringContaining(card),
  });
});

test.each([
  "\nTel: +44 20 555 0990",
  "\n\nMobile: +44 20 555 0990",
  "\n\nFax: +44 20 555 0990",
])("an additional card field stays with its card (%s)", (field) => {
  const { children } = parseEmailBody(compact + field, { from });

  expect(children.at(-1)).toMatchObject({
    type: "signature",
    value: expect.stringContaining(card + field),
  });
});
