import type { MailSection } from "./parse-sections.ts";
import { keepsAuthoredText } from "./signature-evidence.ts";

/** Reclassify uncertain signatures as message text without mutating the parsed document. */
export const authoredSections = (
  body: string,
  children: readonly MailSection[]
) => {
  if (
    !children.some(({ signatureEvidence }) =>
      keepsAuthoredText(signatureEvidence)
    )
  ) {
    return children;
  }

  const visible: MailSection[] = [];

  for (const section of children) {
    const type = keepsAuthoredText(section.signatureEvidence)
      ? "message"
      : section.type;

    const previous = visible.at(-1);

    if (type === "message" && previous?.type === "message") {
      previous.end = section.end;
      previous.value = body.slice(previous.start, previous.end);
    } else {
      visible.push({ ...section, type });
    }
  }

  return visible;
};

/** Return undefined when the entire source is authored, or a reduced body (possibly empty). */
export const compactMailText = (
  body: string,
  sections: readonly MailSection[]
) => {
  const visible = authoredSections(body, sections);

  if (visible.every(({ type }) => type === "message")) {
    return;
  }

  const parts: string[] = [];

  for (const section of visible) {
    if (section.type !== "message") {
      continue;
    }

    const value = section.value.replace(/^(?:[ \t]*\r?\n)+/u, "").trimEnd();

    if (value) {
      parts.push(value);
    }
  }

  return parts.join("\n\n");
};
