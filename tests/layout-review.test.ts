import { expect, test } from "vitest";

import { rowObjection } from "../src/index.ts";
import { hiddenText } from "./authored.ts";

const from = "ada.lind@quarry.example";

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
