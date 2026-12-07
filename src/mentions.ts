/** References found in message content. A Zammad user ID belongs to one instance. */
export type MentionTarget =
  | { kind: "mailbox"; address: string }
  | { kind: "zammad-user"; userId: string; origin: string | null };

export interface MailMention {
  /** Half-open UTF-16 offsets of the visible label in the returned text. */
  start: number;
  end: number;
  label: string;
  target: MentionTarget;
}

const positiveId = /^[1-9]\d*$/u;
const prefixedName = /^[@+][\p{L}\p{N}]/u;

const mailbox =
  /^(?<local>[\p{L}\p{M}\d!$%&'*+\-./=^_`{|}~]+)@(?<domain>[\p{L}\d-]+(?:\.[\p{L}\d-]+)+)$/u;

const profilePath = /^\/?#user\/profile\/(?<id>[1-9]\d*)$/u;
const httpLink = /^https?:\/\//iu;
const unsafeUrl = /[\s\\\p{Cc}]/u;

const mailboxTarget = (
  name: string,
  href: string
): MentionTarget | undefined => {
  if (!prefixedName.test(name) || /[?#]/u.test(href)) {
    return;
  }

  let address: string;

  try {
    address = decodeURIComponent(href.slice(7));
  } catch {
    return;
  }

  const fields = mailbox.exec(address)?.groups;

  if (
    !fields ||
    address.length > 254 ||
    fields.local.length > 64 ||
    fields.local.split(".").includes("")
  ) {
    return;
  }

  const invalidDomain = fields.domain
    .split(".")
    .some(
      (part) => part.length > 63 || part.startsWith("-") || part.endsWith("-")
    );

  const visible = name.slice(1);

  if (
    invalidDomain ||
    (visible.includes("@") && visible.toLowerCase() !== address.toLowerCase())
  ) {
    return;
  }

  return { address, kind: "mailbox" };
};

const profileTarget = (
  href: string,
  markedId: string | undefined
): MentionTarget | undefined => {
  if (markedId !== undefined && !positiveId.test(markedId)) {
    return;
  }

  if (!href && markedId) {
    return { kind: "zammad-user", origin: null, userId: markedId };
  }

  let path = href;
  let origin = null;

  if (httpLink.test(href)) {
    let url: URL;

    try {
      url = new URL(href);
    } catch {
      return;
    }

    if (url.username || url.password || url.search || url.pathname !== "/") {
      return;
    }

    ({ hash: path, origin } = url);
  }

  const userId = profilePath.exec(path)?.groups?.id;

  if (userId && (!markedId || userId === markedId)) {
    return { kind: "zammad-user", origin, userId };
  }
};

/** Interpret an already-decoded anchor label and target without following the link. */
export const mentionFromLink = (
  label: string,
  href: string,
  attributes?: { zammadUserId?: string }
): MentionTarget | undefined => {
  const name = label.trim();

  if (!name || /[\r\n]/u.test(name) || unsafeUrl.test(href)) {
    return;
  }

  const markedId = attributes?.zammadUserId;

  if (/^mailto:/iu.test(href)) {
    return markedId === undefined ? mailboxTarget(name, href) : undefined;
  }

  if (markedId !== undefined || prefixedName.test(name)) {
    return profileTarget(href, markedId);
  }
};

// Microsoft Graph documents this spelling in the message's plain body preview.
const previewMention =
  /(?<![\p{L}\p{N}\p{M}_@.+-])(?<label>@[\p{L}\p{N}][\p{L}\p{N}\p{M} .'’-]{0,127})<(?<href>mailto:[^<>\s]+)>/giu;

export const mentionsInText = (text: string): MailMention[] => {
  const mentions: MailMention[] = [];

  if (!/<mailto:/iu.test(text)) {
    return mentions;
  }

  for (const match of text.matchAll(previewMention)) {
    if (!match.groups) {
      continue;
    }

    const { label, href } = match.groups;
    const target = mentionFromLink(label, href);

    if (target) {
      const visibleLabel = label.trimEnd();
      mentions.push({
        end: match.index + visibleLabel.length,
        label: visibleLabel,
        start: match.index,
        target,
      });
    }
  }

  return mentions;
};
