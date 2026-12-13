import type { BodyElement, BodyNode } from "../src/body.ts";
import { keepsAuthoredText, parseEmailBody } from "../src/index.ts";
import type { MailSection, ParseOptions } from "../src/index.ts";

/** Whether agents still see a section as text that the author wrote. */
export const shown = (section: MailSection) =>
  section.type === "message" ||
  (section.type === "signature" &&
    keepsAuthoredText(section.signatureEvidence));

/** The text of the sections that agents do not see as authored. */
export const hiddenText = (source: string, options?: ParseOptions) =>
  parseEmailBody(source, options)
    .children.filter((section) => !shown(section))
    .map(({ type, value }) => [type, value]);

/**
 * The layout pass may only add signatures that keep their text shown: what the heuristic alone
 * hides is all that the full parse hides.
 */
export const layoutHidesNothing = (source: string, options?: ParseOptions) =>
  JSON.stringify(hiddenText(source, options)) ===
  JSON.stringify(hiddenText(source, { ...options, layout: false }));

export const isSignature = (
  node: BodyNode
): node is BodyElement & { tag: "signature" } =>
  node.type === "element" && node.tag === "signature";
