// What the mailbox and the author label say about who sends a message: the words of the
// sender's name and of the organization's domain. The rules that ask whose block a signature
// is read rows against them.
import { lineFeatures } from "./layout-features.ts";
import { onDomain, organizationDomain } from "./mail-domain.ts";
import { plainLine } from "./thread.ts";

export const lettersOf = (value: string) =>
  value
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .match(/\p{L}+/gu) ?? [];

// Words that stand next to a name without being one: legal forms and particles. A short word
// is none: "Will do" and "Am Freitag" are answers.
export const fillers =
  /^(?:gmbh|mbh|ltd|inc|llc|plc|sarl|sas|spa|srl|corp|gbr|ohg|von|van|der)$/u;

// Local parts that name a function, not a person.
export const roleMailbox =
  /^(?:info|office|kontakt|contact|mail|hello|hallo|service|support|team|post|welcome|sales|vertrieb|buero|büro|admin|noreply|no-reply|bestellung|bestellungen|orders?|rechnung|rechnungen|billing|invoices?|buchhaltung|accounting|einkauf|purchasing|marketing|presse|press|jobs|hr|newsletter|website|wordpress|datenschutz|privacy)$/u;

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

// A word of one letter is an initial, and a word that names a function is no name: the label
// "Quarry Support Team" names nobody.
const namesIn = (value: string) =>
  lettersOf(value).filter(
    (word) => word.length > 1 && !(fillers.test(word) || roleMailbox.test(word))
  );

export const ownerOf = (address?: string, label?: string): Owner => {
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

// Whether a row holds a mailbox that is neither the sender's nor a shared one of the
// organization.
export const foreignMailbox = (row: string, owner: Owner) =>
  row.includes("@") &&
  lineFeatures(row, 0).mailboxes.some(
    (mailbox) => mailbox !== owner.mailbox && !sharedMailbox(mailbox, owner)
  );

// Without its mailboxes: a word that holds an at sign between two other characters. Split by
// word, since a search for the at sign from every start is quadratic in a row without one.
const withoutMailboxes = (row: string) =>
  row.includes("@")
    ? row
        .split(/\s+/u)
        .filter((word) => !word.slice(1, -1).includes("@"))
        .join(" ")
    : row;

// A row that holds two of the sender's names, as in "Ada Lind // Tooling". A mailbox spells
// names as well and says nothing about whose it is.
export const fullName = (row: string, owner: Owner) =>
  new Set(
    lettersOf(withoutMailboxes(plainLine(row))).filter(
      (word) => owner.person.has(word) && !owner.organization.has(word)
    )
  ).size > 1;
