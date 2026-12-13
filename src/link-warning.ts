export interface MailLinkWarning {
  reason: "host-mismatch" | "redirect-target";
  displayedHost: string;
  targetHost: string;
  /** A possible destination named in the query, never fetched. */
  redirectHost?: string;
}

const scheme = /^https?:\/\//iu;
const invisible = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu;

const fileName =
  /\.(?:csv|docx?|gif|jpe?g|pdf|png|pptx?|svg|txt|webp|xlsx?|zip)$/iu;

const redirectKey =
  /^(?:url|target|dest(?:ination)?|next|redirect(?:_?url)?)$/iu;

const host = (url: URL) => url.hostname.replace(/\.$/u, "");
const comparable = (name: string) => name.replace(/^www\./u, "");

const claimedHost = (label: string) => {
  const value = label.replaceAll(invisible, "").trim();
  const absolute = scheme.test(value);

  if (!value || /[\s\\]/u.test(value) || (!absolute && fileName.test(value))) {
    return;
  }

  const parsed = URL.parse(absolute ? value : `https://${value}`);

  if (!parsed || parsed.username || parsed.password) {
    return;
  }

  const name = host(parsed);

  if (absolute || /\.(?:[a-z]{2,63}|xn--[a-z\d-]+)$/u.test(name)) {
    return name;
  }
};

const redirectHost = (url: URL, displayed: string) => {
  for (const [key, value] of url.searchParams) {
    if (
      !redirectKey.test(key) ||
      !(scheme.test(value) || value.startsWith("//"))
    ) {
      continue;
    }

    const next = URL.parse(value, url);

    if (next && comparable(host(next)) !== comparable(displayed)) {
      return host(next);
    }
  }
};

/** Compare a visible web address with its actual target without following any links. */
export const inspectMailLink: (
  label: string,
  href: string
) => MailLinkWarning | undefined = (label, href) => {
  if (!scheme.test(href) || !/[.。．｡]/u.test(label)) {
    return;
  }

  const displayedHost = claimedHost(label);
  const target = displayedHost && URL.parse(href);

  if (!displayedHost || !target) {
    return;
  }

  const targetHost = host(target);

  if (comparable(displayedHost) !== comparable(targetHost)) {
    return { displayedHost, reason: "host-mismatch", targetHost };
  }

  const redirect = target.search && redirectHost(target, displayedHost);

  if (redirect) {
    return {
      displayedHost,
      reason: "redirect-target",
      redirectHost: redirect,
      targetHost,
    };
  }
};
