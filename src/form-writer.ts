import { anyOf } from "./lexicon/catalog.ts";
import {
  formMailLabel,
  formNameLabel,
  relayMailbox,
} from "./lexicon/contact.ts";
import { roleMailbox } from "./mail-domain.ts";
import { Pattern } from "./pattern.ts";

const fieldRows = 12;

const nameField = new Pattern(
  () =>
    `^${anyOf(formNameLabel)}\\s*:\\s*(?<name>\\p{Lu}[\\p{L}\\p{M}'’.-]*(?:\\s+\\p{Lu}[\\p{L}\\p{M}'’.-]*){1,3})$`,
  "iu"
);

const mailField = new Pattern(
  () =>
    `^${anyOf(formMailLabel)}\\s*:\\s*(?:\\[[^\\]\\n]*\\]\\()?<?(?:mailto:)?(?<mailbox>[\\p{L}\\p{N}._%+'-]+@[\\p{L}\\p{N}.-]+\\.\\p{L}{2,})>?\\)?$`,
  "iu"
);

const relay = new Pattern(() => `^${anyOf(relayMailbox)}$`, "u");

const plain = (line: string) => line.replaceAll(/[*_\\]/gu, "").trim();

/**
 * The writer that a web form names in its fields at the top, when a role mailbox such as
 * `website@` relays the form: the mail is then the writer's, and so is the signature below it.
 */
export const formWriter = (lines: readonly string[], from?: string) => {
  const local = from?.toLowerCase().split("@")[0] ?? "";

  if (!from?.includes("@") || !(relay.test(local) || roleMailbox.test(local))) {
    return;
  }

  let name: string | undefined;
  let mailbox: string | undefined;
  let rows = 0;

  for (let i = 0; i < lines.length && rows < fieldRows; i += 1) {
    const row = plain(lines[i]);

    if (!row) {
      continue;
    }

    rows += 1;
    name ??= nameField.exec(row)?.groups?.name;
    mailbox ??= mailField.exec(row)?.groups?.mailbox;

    if (name && mailbox) {
      return mailbox.toLowerCase() === from.toLowerCase()
        ? undefined
        : { mailbox: mailbox.toLowerCase(), name };
    }
  }
};
