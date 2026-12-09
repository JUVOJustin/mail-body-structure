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

// A heading of an invitation, as calendar clients write it: "Join Zoom Meeting", "Microsoft
// Teams-Besprechung", "Join on your computer, mobile app or room device".
const heading =
  /meeting|besprechung|konferenz|webinar|\bcall\b|anruf|join|beitreten|teilnehmen|nehmen sie|zoom|teams|webex|google meet|jitsi|computer|\bapp\b|r[ée]union|rejoindre|reuni[óo]n|unirse|riunione|partecipa|vergadering|deelnemen|click|klicken/iu;

const quoteLine = /^\s*>/u;
const delimiter = /^\s*--\s*$/u;

// The rows below a join link: meeting ID, passcode, dial-in numbers and the client's links.
const detail =
  /meeting|besprechung|konferenz|passcode|kenncode|password|passwort|kennwort|\bcode\b|\bpin\b|\bid\b|dial|einwahl|w[äa]hlen|\btap\b|phone|telefon|audio|\bcall\b|anruf|join|beitreten|teilnehmen|download|learn more|weitere|option|local number|ortsnummer|zoom|teams|webex|jitsi|https?:|www\.|^[\d\s()+,.#*/-]+$/iu;

// A block runs on for at most this many lines below its link.
const blockReach = 40;

// Up to three heading rows directly above the link, or the rule that opens the block.
const blockStart = (
  lines: readonly string[],
  start: number,
  link: number,
  stop?: (line: number) => boolean
) => {
  let from = link;

  for (let k = link - 1; k >= start && link - k <= 3; k -= 1) {
    const line = lines[k].trim();

    if (rule.test(line)) {
      return k;
    }

    if (
      !line ||
      quoteLine.test(line) ||
      delimiter.test(line) ||
      contactRow.test(line) ||
      !heading.test(line)
    ) {
      break;
    }

    from = k;

    if (stop?.(k)) {
      break;
    }
  }

  return from;
};

// A ruled block ends at the rule that closes it. Without one, the block holds the meeting
// rows below the link and ends above the first other row or a sign-off.
const blockEnd = (
  lines: readonly string[],
  link: number,
  end: number,
  ruled: boolean
) => {
  const reach = Math.min(end, link + 1 + blockReach);

  if (ruled) {
    for (let k = link + 1; k < reach; k += 1) {
      if (rule.test(lines[k])) {
        return k + 1;
      }

      if (isClosing(plainLine(lines[k]))) {
        break;
      }
    }
  }

  let to = link + 1;

  for (let k = link + 1; k < reach; k += 1) {
    const line = lines[k].trim();

    if (rule.test(line)) {
      return k + 1;
    }

    if (line) {
      if (isClosing(plainLine(line)) || !detail.test(line)) {
        break;
      }

      to = k + 1;
    }
  }

  return to;
};

/**
 * The meeting blocks among lines `start` to `end`, as half-open line ranges. A block reaches
 * from the rule or the heading rows directly above its join link to the rule that closes it,
 * or else over the meeting rows below the link. The headings stop at a blank line, a quote, a
 * signature delimiter, and at a line for which `stop` holds, such as the first line of the
 * signature the block stands in.
 */
export const meetingBlocks = (
  lines: readonly string[],
  start: number,
  end: number,
  stop?: (line: number) => boolean
) => {
  const blocks: [number, number][] = [];

  for (let i = start; i < end; i += 1) {
    if (isMeetingLink(lines[i])) {
      const from = blockStart(lines, start, i, stop);
      const to = blockEnd(lines, i, end, rule.test(lines[from]));

      blocks.push([from, to]);
      i = to - 1;
    }
  }

  return blocks;
};
