import { lineFeatures } from "./layout-features.ts";
import { termsOf } from "./lexicon/catalog.ts";
import { legalForm } from "./lexicon/company.ts";
import { lettersIn, shortLetters } from "./lexicon/spelling.ts";
import { onDomain, organizationDomain, roleMailbox } from "./mail-domain.ts";
import { Pattern } from "./pattern.ts";
import { plainLine } from "./thread.ts";

export const lettersOf = (value: string) =>
  value
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .match(/\p{L}+/gu) ?? [];

const formWords = () =>
  termsOf(legalForm)
    .filter((term) => lettersIn(term) >= shortLetters)
    .map((term) => term.toLowerCase());

/**
 * Lower-case words that name no one: a legal form of three letters or more, as "gmbh" is, or a
 * particle of a name, as "von" is.
 */
export const fillers = new Pattern(
  () => `^(?:${formWords().join("|")}|von|van|der)$`,
  "u"
);

export { roleMailbox } from "./mail-domain.ts";

/** Who sends the message, as far as the mailbox and the author label say. */
export interface Owner {
  mailbox?: string;
  /** The registrable domain of an organization; a public mail provider has none. */
  site?: string;
  /** The words of the author label and of a personal local part. */
  person: ReadonlySet<string>;
  /** The first letters of those words: "i. A. AL" signs for Ada Lind. */
  initials: ReadonlySet<string>;
  /** The words of the organization's domain. */
  organization: ReadonlySet<string>;
}

const namesIn = (value: string) =>
  lettersOf(value).filter(
    (word) => word.length > 1 && !(fillers.test(word) || roleMailbox.test(word))
  );

export const ownerOf: (address?: string, label?: string) => Owner = (
  address,
  label
) => {
  const mailbox = address?.trim().toLowerCase();
  const [local = "", host = ""] = mailbox?.split("@") ?? [];
  const site = organizationDomain(host);

  const organization = new Set(namesIn(site?.split(".")[0] ?? ""));

  const person = new Set(
    [
      ...namesIn(label ?? ""),
      ...(roleMailbox.test(local) ? [] : namesIn(local)),
    ].filter((word) => !organization.has(word))
  );

  return {
    initials: new Set([...person].map((word) => word[0])),
    mailbox,
    organization,
    person,
    site,
  };
};

export const sharedMailbox = (mailbox: string, owner: Owner) =>
  Boolean(owner.site) &&
  onDomain(mailbox, owner.site ?? "") &&
  roleMailbox.test(mailbox.split("@")[0]);

export const foreignMailbox = (row: string, owner: Owner) =>
  row.includes("@") &&
  lineFeatures(row, 0).mailboxes.some(
    (mailbox) => mailbox !== owner.mailbox && !sharedMailbox(mailbox, owner)
  );

const withoutMailboxes = (row: string) =>
  row.includes("@")
    ? row
        .split(/\s+/u)
        .filter((word) => !word.slice(1, -1).includes("@"))
        .join(" ")
    : row;

export const fullName = (row: string, owner: Owner) =>
  new Set(
    lettersOf(withoutMailboxes(plainLine(row))).filter(
      (word) => owner.person.has(word) && !owner.organization.has(word)
    )
  ).size > 1;
