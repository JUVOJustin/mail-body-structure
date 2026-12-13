// The quoted mails of one body as a conversation of their own. A mail that exists only in a
// history was shown to its reader after the mails that it quotes: the mails below it in the
// same chain are its earlier messages, oldest at the bottom. They are indexed here on their
// own, apart from the conversation that the message belongs to, so no rule of that
// conversation sees them.
import { textChecksum } from "./structure.ts";
import type { MailStructure } from "./structure.ts";
import { createMailThreads } from "./thread.ts";
import type { MailThread, ThreadMessage } from "./thread.ts";

/** One quoted mail as it is read on its own. */
export interface ChainMail {
  /** The sender's mailbox, from the header or resolved from its name. */
  mailbox?: string;
  name?: string;
  /** The mail's own lines without quote markers, with opaque lines for what it quotes. */
  text: readonly string[];
  /** Line ranges of `text` that stand for quoted history. */
  history: readonly (readonly [number, number])[];
}

const structureOf = (
  body: string,
  history: ChainMail["history"]
): MailStructure | undefined =>
  history.length
    ? {
        checksum: textChecksum(body),
        ranges: history.map(([start, end]) => ({
          end,
          kind: "history",
          source: "cite-blockquote",
          start,
        })),
        version: 1,
      }
    : undefined;

/**
 * A thread for each quoted mail of a body, oldest mail first, or none for a mail that no
 * other mail of the body shares its mailbox with: nothing there could confirm or have shown
 * its signature. Senders are told apart by mailbox only.
 */
export const chainThreads = (
  mails: readonly ChainMail[]
): (MailThread | undefined)[] => {
  const counts = new Map<string, number>();

  for (const { mailbox, text } of mails) {
    if (mailbox && text.length) {
      counts.set(mailbox, (counts.get(mailbox) ?? 0) + 1);
    }
  }

  const shared = (mailbox?: string) =>
    mailbox !== undefined && (counts.get(mailbox) ?? 0) > 1;

  if (!mails.some(({ mailbox }) => shared(mailbox))) {
    return Array.from<MailThread | undefined>({ length: mails.length });
  }

  const threads = createMailThreads(
    mails.map(({ history, mailbox, name, text }, at): ThreadMessage => {
      const body = text.join("\n");

      return {
        // Control characters keep the labels apart: a name alone identifies nobody.
        author: `${name ?? ""}${"\u0001".repeat(at + 1)}`,
        body,
        from: mailbox,
        id: String(at),
        structure: structureOf(body, history),
      };
    })
  );

  return mails.map(({ mailbox, text }, at) =>
    shared(mailbox) && text.length ? threads.get(String(at)) : undefined
  );
};
