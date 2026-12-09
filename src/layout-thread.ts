import { organizationDomain } from "./mail-domain.ts";
import { comparable } from "./thread.ts";
import type { MailThread } from "./thread.ts";

const sameSender = (thread: MailThread, peer: number) =>
  thread.from
    ? thread.index.mailboxes?.[peer] === thread.from
    : thread.index.authors[peer] === thread.index.authors[thread.at];

const cardReach = 12;
const channel = /@|\+?\d[\d\s()./-]{6,}\d|www\.|https?:\/\//u;

// The earlier copy stood below a card: a row with a contact channel is among the rows above it.
const underCard = (lines: readonly string[] | undefined, at: number) =>
  lines !== undefined &&
  lines
    .slice(Math.max(0, at - cardReach), at)
    .some((line) => channel.test(line));

/**
 * Whether the sender's organization wrote a line first, in an earlier message: the same
 * mailbox, or the same domain unless that is a public mail provider, so colleagues share a
 * footer. The first message that contains a line wrote it; later copies are quotations, so
 * a reply that quotes the sender's card does not make that card someone else's. With
 * `belowCard`, the first copy must also have stood below a card, as a footer row does.
 */
export const organizationRepeats = (thread: MailThread, belowCard = false) => {
  const own = organizationDomain(thread.from);

  return (line: string) => {
    const key = comparable(line, thread.normalizeLine);

    const first =
      key.length >= 4 ? thread.index.occurrences.get(key)?.[0] : undefined;

    if (!first || first[0] >= thread.at) {
      return false;
    }

    return (
      (sameSender(thread, first[0]) ||
        (own !== undefined &&
          organizationDomain(thread.index.mailboxes?.[first[0]]) === own)) &&
      (!belowCard || underCard(thread.index.lines[first[0]], first[1]))
    );
  };
};

/** The sender's display name from the thread's author label, without direction markers. */
export const threadAuthorName = (thread?: MailThread) =>
  thread?.index.authors[thread.at]
    ?.split(/[\p{Cc}<>]/u)
    .filter((part) => part.trim() && !/^(?:incoming|outgoing)$/u.test(part))
    .join(" ");
