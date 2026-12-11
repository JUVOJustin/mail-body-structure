// Register rows are told from sentences by what follows the label, and every check reads a
// bounded stretch of the row, so that no row makes it try its splits.
import { expect, test } from "vitest";

import { registerRow } from "../src/register-row.ts";

test.each([
  "Quarry Tools GmbH · HRB 4711 · Amtsgericht Northport",
  "Quarry Tools GmbH · Sitz Northport · HRB 4711",
  "HRB 4711",
  "HR B 4711",
  "HRB 123456 B",
  "HRB 4711 beim Amtsgericht Northport",
  "Handelsregister: Amtsgericht Northport, HRB 4711",
  "Amtsgericht Northport",
  "Amtsgericht Frankfurt am Main",
  "Registergericht: Amtsgericht Northport",
  "USt-IdNr. DE123456789",
  "USt-IdNr.: DE 123456789",
  "Ust.-Id.-Nr. DE123456789",
  "Umsatzsteuer-ID: DE123456789",
  "VAT ID: GB123456789",
  "VAT No. 123456789",
  "VAT Reg. No.: GB 123 4567 89",
  "UID: ATU12345678",
  "UID-Nr.: CHE-123.456.789",
  "BTW-nr. NL123456789B01",
  "N° TVA : FR12345678901",
  "P.IVA 01234567890",
  "Partita IVA: IT01234567890",
  "CIF: B12345678",
  "NIP 1234567890",
  "Steuernummer: 12/345/67890",
  "St.-Nr. 123/456/78901",
  "KvK 12345678",
  "SIRET 123 456 789 00012",
  "SIREN 123456789",
  "RCS Paris B 123 456 789",
  "Company No. 1234567",
  "Company number: 1234567",
  "Company Reg. No. 01234567",
  "Company registration number 1234567",
  "Registered in England and Wales",
  "Registered in England No. 1234567",
  "Registered office: 5 Mill Lane",
  "Sede legale: via Roma 1, 00100 Roma",
  "Siège social : 12 rue de la Paix, 75002 Paris",
  "Sitz: Northport",
  "Sitz der Gesellschaft: Frankfurt am Main",
  "Geschäftsführer: Jonas Roth",
  "Geschäftsführerin: Ada Lind",
  "Geschäftsführung: Jonas Roth, Ada Lind",
  "Geschäftsführer: Jonas Roth und Ada Lind",
  "Geschäftsführer: Dr. med. Jonas Roth",
  "Geschäftsführer: Prof. Dr. Dr. h.c. Ada Lind",
  "Geschäftsführer: Dipl.-Ing. Jonas Roth (FH), Ada Lind",
  "Geschäftsführer: Jonas Roth und Ada Lind, beide einzelvertretungsberechtigt",
  "Geschäftsführer: Jonas Roth, geschäftsführender Gesellschafter",
  "Geschäftsführer: Jonas Roth · Sitz: Northport",
  "**Geschäftsführer:** Jonas Roth",
  "Managing Directors: Jonas Roth, Ada Lind",
  "Vorstand: Jonas Roth, Ada Lind",
  "Aufsichtsratsvorsitzender: Jonas Roth",
  "Inhaber: Jonas Roth",
])("%s is a register row", (row) => {
  expect(registerRow.test(row)).toBe(true);
});

test.each([
  "VAT is included",
  "zzgl. USt",
  "zzgl. MwSt. 190 EUR",
  "MwSt 19 % = 1900,00 EUR",
  "Plus VAT of 250 EUR",
  "VAT 1200 USD",
  "VAT 12345678 units",
  "USt in 2024 gezahlt",
  "UID 12345",
  "UID 2024-11-05",
  "BTW is inbegrepen",
  "TVA incluse",
  "NIF pendiente",
  "HRB Auszug anbei",
  "HR B2B 2024",
  "HRB 4711 ist falsch",
  "Steuer-Nr. 5 fehlt",
  "Steuernummer: 12/345 stimmt nicht",
  "KvK uittreksel volgt",
  "SIRET manquant",
  "RCS läuft",
  "NIP 1234567890 jest błędny",
  "CIF B12345678 es incorrecto",
  "nip 1234567 tak",
  "RCS Business 2025 startet",
  "RCS Chat 300 Zeichen",
  "Company no. is 0815",
  "Company number 0815 is wrong",
  "Bitte beim Amtsgericht nachfragen",
  "Amtsgericht Northport hat angerufen",
  "Handelsregister Auszug anbei",
  "Handelsregister: 3 Auszüge",
  "Geschäftsführung ist informiert",
  "Geschäftsführung: Freigabe",
  "Geschäftsführung: Freigabe erteilt",
  "Geschäftsführer: Herr Roth kommt um 10",
  "Managing Director: Approved",
  "Vorstand: tagt am Montag",
  "Inhaber: unbekannt",
  "Sitz: bitte prüfen",
  "Registered in March",
  "Registered in Germany since 2020",
  "Registered office: TBD",
  "Registered office: see attachment",
])("%s is a sentence", (row) => {
  expect(registerRow.test(row)).toBe(false);
});

const width = 40_000;

// Rows that made a pattern try every split of the same characters, or that could.
const adversarial = {
  "a company number before spaces": `Company number 1234${" ".repeat(width)}x`,
  "a court and capital words": `Amtsgericht ${"Ab ".repeat(width / 3)}x`,
  "a court before spaces": `Amtsgericht N${" ".repeat(width)}x`,
  "a court's place with fillers": `Sitz der Gesellschaft: A ${"am ".repeat(width / 3)}`,
  "a registered country": `Registered in A ${"and ".repeat(width / 4)}`,
  "a section before spaces": `HRB${" ".repeat(width)}1`,
  "a tax label and its words": `VAT${" No.".repeat(width / 4)}x`,
  "a tax label before dots": `USt${" .".repeat(width / 2)}x`,
  "a tax number before spaces": `Steuernummer 1${" ".repeat(width)}x`,
  "a tax number of digits and spaces": `VAT ${"1 ".repeat(width / 2)}x`,
  "digits of a company number": `Company no ${"1".repeat(width / 2)}${" ".repeat(width / 2)}x`,
  "labels of a court": "Amtsgericht Ab Cd Ef ".repeat(width / 21),
  "labels of a tax number": "Steuernummer 1 2 3 4 5 ".repeat(width / 23),
  "labels of the management": "Geschäftsführer: Ab ".repeat(width / 20),
  "names and connectors": `Geschäftsführer: A ${"von ".repeat(width / 4)}x`,
  "names with commas": `Geschäftsführer: ${"A, ".repeat(width / 3)}x`,
  "names with titles and a clause": `Geschäftsführer: ${"Dr. Hans Roth, ".repeat(28)}alle einzelvertretungsberechtigt`,
  "tax labels": "VAT ".repeat(width / 4),
  "titles after a connector": `Managing Directors: A ${"von Dr. ".repeat(40)}x`,
  "titles before a word in lower case": `Geschäftsführer: ${"Dr. ".repeat(40)}klein`,
  "titles of a professor": `Managing Directors: ${"Prof. ".repeat(40)}x`,
};

test.each(Object.entries(adversarial))(
  "%s are read in linear time",
  (_, row) => {
    const started = performance.now();

    registerRow.test(row);

    expect(performance.now() - started).toBeLessThan(200);
  }
);
