import type { MailSection } from "./parse-sections.ts";
import { isFooterParagraph, rowObjection } from "./signature-evidence.ts";
import {
  officerNamesStart,
  opensWithSeat,
  registerNumberRow,
} from "./signature-lexicon.ts";
import { plainLine } from "./thread.ts";

const rule = /^\\?-{5,}$/u;

const objections = new Set(["postscript", "question", "request"]);

export const registerCorrection = (line: string) =>
  registerNumberRow.test(line) &&
  line.split(/[.!;]\s+/u).some((part) => {
    const reason = rowObjection(part);

    return reason && objections.has(reason);
  });

const visibleTail = (value: string) => {
  const lastLine = value.trimEnd().lastIndexOf("\n") + 1;
  let offset = 0;
  let divider = -1;
  let leadership = false;
  let registered = false;
  let seat = false;

  for (const raw of value.split("\n")) {
    const line = raw.trim();

    if (rule.test(line)) {
      if (divider >= 0 && leadership && seat && !registered) {
        return divider;
      }

      divider = offset;
      leadership = false;
      registered = false;
      seat = false;
    } else if (line) {
      if (divider >= 0) {
        leadership ||= officerNamesStart(plainLine(line)) !== -1;
        seat ||= opensWithSeat.test(line);
        registered ||= registerNumberRow.test(line);
      }

      const reason = rowObjection(line);

      const standalone =
        offset === lastLine && /\n[ \t]*\r?\n$/u.test(value.slice(0, offset));

      if (
        registerCorrection(line) ||
        reason === "postscript" ||
        (standalone &&
          reason &&
          objections.has(reason) &&
          !isFooterParagraph([line]) &&
          !line.includes("]("))
      ) {
        return offset;
      }
    }

    offset += raw.length + 1;
  }
};

export const preserveAuthoredTail = (parts: MailSection[]) => {
  const last = parts.at(-1);

  if (
    last?.type !== "signature" ||
    !last.signatureEvidence ||
    last.signatureEvidence === "recurring" ||
    last.value.length > 12_000
  ) {
    return;
  }

  const boundary = visibleTail(last.value);

  if (boundary === undefined) {
    return;
  }

  const { value, start, end } = last;

  if (boundary === 0) {
    parts.pop();
  } else {
    last.end = start + boundary;
    last.value = value.slice(0, boundary);
  }

  parts.push({
    type: "message",
    start: start + boundary,
    end,
    value: value.slice(boundary),
  });
};
