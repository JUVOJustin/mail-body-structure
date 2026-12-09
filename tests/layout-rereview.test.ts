import { expect, test } from "vitest";

import { rowObjection } from "../src/index.ts";
import { hiddenText } from "./authored.ts";

const from = "ada.lind@quarry.example";

const card =
  "Kind regards\n\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nwww.quarry.example\n";

const hides = (source: string, row: string) =>
  hiddenText(source, { from }).some(([, value]) => value.includes(row));

test.each([
  "Delivery address: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  "Pickup: Dock 3, 40210 Northport, +49 211 555 0199",
  "Meeting point: Mill Lane 14, 40210 Northport, +49 211 555 0199",
  "Lieferadresse: Mill Lane 14, 40210 Northport, +49 211 555 0199",
])("an address the author gives, such as %s, is no office row", (row) => {
  expect(rowObjection(row)).toBe("label");
  expect(
    hides(`Please deliver the valve tomorrow.\n\n${card}${row}\n`, row)
  ).toBe(false);
  expect(
    hides(
      `Please deliver the valve tomorrow.\n\nKind regards\nAda Lind\n${from}\n${row}\n`,
      row
    )
  ).toBe(false);
});

test.each([
  "Office Berlin: Mill Lane 12, 10115 Berlin, +49 30 555 0100",
  "NORTH: Mill Lane 12 l 40210 Northport l Germany l T: +49 211 555 0147",
])("a region or an office, as in %s, still names an office row", (row) => {
  expect(rowObjection(row)).toBeUndefined();
});

test.each([
  "Telefonrechnung 4711 2233 99",
  "Mobilfunkvertrag 4711 2233 99",
  "Order | 4711 2233 99",
  "Customer no. – 4711 2233 99",
  "Customer no.: 4711 2233 99",
  "New order for Northport 4711 2233 99",
])("a number under %s is a reference, not a phone", (row) => {
  expect(rowObjection(row)).toBe("label");
  expect(
    hides(
      `Please check the order.\n\nKind regards\nAda Lind\n${row}\n${from}\n`,
      row
    )
  ).toBe(false);
});

test.each([
  "Telefon 0211 555 0147",
  "Mobil 0170 555 0000",
  "Durchwahl 0211 555 0147",
  "Fax | 0211 555 0148",
  "Telefon/Fax 0211 555 0147",
])("a dial word or its abbreviation, as in %s, still labels a phone", (row) => {
  expect(rowObjection(row)).toBeUndefined();
});
