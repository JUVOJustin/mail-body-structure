import { callJson } from "./bridge.ts";
import type { MailMention, MentionTarget } from "./types.ts";

export type { MailMention, MentionTarget } from "./types.ts";

/** Interpret an already-decoded anchor label and target without following the link. */
export const mentionFromLink = (
  label: string,
  href: string,
  attributes?: { zammadUserId?: string }
) =>
  callJson<MentionTarget | null>(16, label, { ...attributes, href }) ??
  undefined;

export const mentionsInText = (text: string) =>
  callJson<MailMention[]>(16, text);
