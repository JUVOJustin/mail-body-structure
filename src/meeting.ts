import { isClosing } from "./signature-evidence.ts";
import { plainLine } from "./thread.ts";

const joinLink =
  /(?:teams\.microsoft\.com\/(?:l\/meetup-join|meet\/)|teams\.live\.com\/meet\/|aka\.ms\/JoinTeamsMeeting|(?:^|[/.@])zoom\.us\/(?:j|my|w)\/|\.webex\.com\/(?:[^\s/]+\/){0,4}(?:j\.php|meet\/)|meet\.google\.com\/|(?:^|[/.@])meet\.jit\.si\/)/iu;

const maxMeetingLine = 4096;

const rule = /^[\s>]*(?:[-_=*─━═]\s*){3,}$/u;

/** Whether a source line holds an online-meeting join link. */
export const isMeetingLink = (line: string) =>
  line.length <= maxMeetingLine && joinLink.test(line);

const contactRow = /@|https?:\/\/|www\.|\+?\d[\d\s()./-]{6,}\d/u;

const heading =
  /meeting|besprechung|konferenz|webinar|\bcall\b|anruf|join|beitreten|teilnehmen|nehmen sie|zoom|teams|webex|google meet|jitsi|computer|\bapp\b|r[ée]union|rejoindre|reuni[óo]n|unirse|riunione|partecipa|vergadering|deelnemen|click|klicken/iu;

const quoteLine = /^\s*>/u;
const delimiter = /^\s*--\s*$/u;

const invitationField =
  /^(?:topic|subject|agenda|thema|betreff|tagesordnung|sujet|objet|ordre du jour|asunto|tema|orden del d[ií]a|oggetto|ordine del giorno|onderwerp)\s*[:：]|\b\d{1,2}:\d{2}\b|\b\d{1,2}\.\d{2} ?(?:uhr|h)\b/iu;

const dialIn = /\d\s*(?:,,|#)/u;

const detail =
  /meeting|besprechung|konferenz|passcode|kenncode|password|passwort|kennwort|\bcode\b|\bpin\b|\bid\b|dial|einwahl|w[äa]hlen|\btap\b|phone|telefon|audio|\bcall\b|anruf|join|beitreten|teilnehmen|download|learn more|weitere|option|local number|ortsnummer|zoom|teams|webex|jitsi|https?:|www\.|^[\d\s()+,.#*/-]+$/iu;

const meetingSection = (line: string) =>
  dialIn.test(line) ||
  /dial|einwahl|konferenz|conference|meeting|besprechung|passcode|kenncode|\bpin\b|\bid\b/iu.test(
    line
  );

const isDetail = (line: string) =>
  detail.test(line) || dialIn.test(line) || invitationField.test(line);

const blockReach = 40;

const headingRows = 3;
const leadRows = 6;

const invitationRow = (line: string, below: string) => {
  if (
    quoteLine.test(line) ||
    delimiter.test(line) ||
    isClosing(plainLine(line))
  ) {
    return false;
  }

  if (invitationField.test(line)) {
    return true;
  }

  const topic =
    invitationField.test(below) &&
    line.split(/\s+/u).length <= 8 &&
    !/[.!?:：]$/u.test(line);

  return (heading.test(line) || topic) && !contactRow.test(line);
};

const blockStart = (
  lines: readonly string[],
  start: number,
  link: number,
  stop?: (line: number) => boolean
) => {
  let from = link;
  let rows = 0;
  let paragraph = 0;

  for (let k = link - 1; k >= start && rows < leadRows; k -= 1) {
    const line = lines[k].trim();

    if (rule.test(line)) {
      return k;
    }

    if (!line) {
      if (k - 1 < start || !lines[k - 1].trim() || k + 1 !== from) {
        break;
      }

      paragraph = 0;
      continue;
    }

    if (
      paragraph >= headingRows ||
      !invitationRow(line, paragraph > 0 ? lines[k + 1] : "")
    ) {
      break;
    }

    from = k;
    rows += 1;
    paragraph += 1;

    if (stop?.(k)) {
      break;
    }
  }

  return from;
};

const nextRow = (lines: readonly string[], k: number, reach: number) => {
  for (let i = k + 1; i < reach; i += 1) {
    if (lines[i].trim()) {
      return lines[i].trim();
    }
  }

  return "";
};

const blockEnd = (
  lines: readonly string[],
  link: number,
  end: number,
  ruled: boolean
) => {
  const reach = Math.min(end, link + 1 + blockReach);

  if (ruled) {
    for (let k = link + 1; k < reach; k += 1) {
      if (rule.test(lines[k]) && !meetingSection(nextRow(lines, k, reach))) {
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
      if (isClosing(plainLine(line)) || !isDetail(line)) {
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
