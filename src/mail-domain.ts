// Organizations by mail and web domain. A registry may sell names below a generic second
// level, as in `quarry.co.uk`; the organization is then the label below it, not `co`.

// Second-level labels below a country code that registries use as public suffixes.
const publicSecondLevel = new Set([
  "ac",
  "asso",
  "co",
  "com",
  "edu",
  "gen",
  "go",
  "gob",
  "gov",
  "gv",
  "ltd",
  "ne",
  "net",
  "nhs",
  "nom",
  "or",
  "org",
  "plc",
  "sch",
]);

/** The registrable domain of a host, such as `quarry.example` or `quarry.co.uk`. */
export const registrableDomain = (host: string) => {
  const labels = host.toLowerCase().split(".").filter(Boolean);

  if (labels.length < 2) {
    return;
  }

  const [second, top] = labels.slice(-2);

  const suffix =
    labels.length >= 3 && top.length === 2 && publicSecondLevel.has(second)
      ? 3
      : 2;

  return labels.slice(-suffix).join(".");
};

/** Whether a host or a mailbox lies on a registrable domain, compared by whole labels. */
export const onDomain = (value: string, domain: string) => {
  const host = value.slice(value.lastIndexOf("@") + 1).toLowerCase();

  return host === domain || host.endsWith(`.${domain}`);
};

const publicProviders =
  /^(?:gmail|googlemail|gmx|web|outlook|hotmail|live|yahoo|icloud|me|mac|aol|t-online|freenet|posteo|mailbox|proton|protonmail|msn|orange|wanadoo|free|laposte|libero|virgilio|seznam|wp|o2|interia|onet|telia|mail|ymail|arcor|online|bluewin|hey|pm|tutanota|tuta|zoho|fastmail)$/u;

/**
 * The registrable domain of a host or mailbox that names an organization: not a public mail
 * provider, whose users share nothing but the provider.
 */
export const organizationDomain = (value?: string) => {
  const domain =
    value && registrableDomain(value.slice(value.lastIndexOf("@") + 1));

  return domain && !publicProviders.test(domain.split(".")[0])
    ? domain
    : undefined;
};

/** Local parts that name a function or team rather than a specific person. */
export const roleMailbox =
  /^(?:info|office|kontakt|contact|mail|hello|hallo|service|support|team|post|welcome|sales|vertrieb|buero|büro|admin|noreply|no-reply|bestellung|bestellungen|orders?|rechnung|rechnungen|billing|invoices?|buchhaltung|accounting|einkauf|purchasing|marketing|presse|press|jobs|hr|newsletter|website|wordpress|datenschutz|privacy)$/u;

/** The host of a network where people and organizations keep a profile. */
export const profileHost =
  /(?:^|\.)(?:bsky|facebook|github|instagram|linkedin|mastodon|threads|tiktok|twitter|x|xing|youtube)\.[a-z]{2,}$/iu;
