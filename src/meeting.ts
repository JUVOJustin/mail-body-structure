// Online-meeting invitations. Calendar clients append the join link with its meeting ID,
// passcode and dial-in numbers to the message, often directly below the sender's card. The
// block is content: an agent needs it to join, so it is never part of a signature.

import { isClosing } from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";

// Join links by host and path, independent of the interface language. Each alternative starts
// with a fixed host and the Webex path has at most four segments, so the test stays linear.
const joinLink =
  /(?:teams\.microsoft\.com\/(?:l\/meetup-join|meet\/)|teams\.live\.com\/meet\/|aka\.ms\/JoinTeamsMeeting|(?:^|[/.@])zoom\.us\/(?:j|my|w)\/|\.webex\.com\/(?:[^\s/]+\/){0,4}(?:j\.php|meet\/)|meet\.google\.com\/|(?:^|[/.@])meet\.jit\.si\/)/iu;

// Join links with their tracking parameters stay well below this; longer lines are prose.
const maxMeetingLine = 4096;

const rule = /^[\s>]*(?:[-_=*─━═]\s*){3,}$/u;

/** Whether a source line holds an online-meeting join link. */
export const isMeetingLink = (line: string) =>
  line.length <= maxMeetingLine && joinLink.test(line);

const contactRow = /@|https?:\/\/|www\.|\+?\d[\d\s()./-]{6,}\d/u;

/**
 * The meeting blocks among lines `start` to `end`, as half-open line ranges. A block reaches
 * from the rule or heading rows above its join link to the next rule or sign-off below it.
 */
export const meetingBlocks = (
  lines: readonly string[],
  start: number,
  end: number
) => {
  const blocks: [number, number][] = [];

  for (let i = start; i < end; i += 1) {
    if (!isMeetingLink(lines[i])) {
      continue;
    }

    let from = i;
    let rows = 0;

    // Up to three heading rows above the link, or the rule that opens the block.
    for (let k = i - 1; k >= start && rows < 3; k -= 1) {
      const line = lines[k].trim();

      if (!line) {
        continue;
      }

      if (rule.test(line)) {
        from = k;
        break;
      }

      if (contactRow.test(line)) {
        break;
      }

      from = k;
      rows += 1;
    }

    let to = i + 1;

    // The block ends at a rule or at a sign-off that follows it.
    while (
      to < end &&
      !rule.test(lines[to]) &&
      !isClosing(plainLine(lines[to]))
    ) {
      to += 1;
    }

    if (to < end && rule.test(lines[to])) {
      to += 1;
    }

    blocks.push([from, to]);
    i = to - 1;
  }

  return blocks;
};
