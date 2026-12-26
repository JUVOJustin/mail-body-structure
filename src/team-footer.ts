import { anyOf } from "./lexicon/catalog.ts";
import { legalForm } from "./lexicon/company.ts";
import { onDomain, organizationDomain, profileHost } from "./mail-domain.ts";
import { Pattern } from "./pattern.ts";

const icon =
  /^\[!\[(?<label>[\w-]{1,24})\]\((?<src>https?:\/\/[^\s()]+)(?: "size=\d+x\d+")?\)\]\((?<target>https?:\/\/[^\s()]+)(?: "\k<label>")?\)$/iu;

const profile = (line: string, site: string, accounts: Set<string>) => {
  const match = icon.exec(line)?.groups;
  const target = match && URL.parse(match.target);
  const image = match && URL.parse(match.src);

  if (
    !target ||
    !image ||
    target.search ||
    target.hash ||
    !onDomain(image.hostname, site) ||
    !profileHost.test(target.hostname) ||
    target.hostname.replace(/^www\./u, "").split(".").length !== 2
  ) {
    return;
  }

  const network = target.hostname.split(".").at(-2);
  const label = match.label.toLowerCase();
  const account = target.pathname.toLowerCase().split("/").filter(Boolean);

  if (
    (label === network || (label === "x" && network === "twitter")) &&
    accounts.has(account.at(-1) ?? "") &&
    (account.length === 1 || (account.length === 2 && account[0] === "company"))
  ) {
    return network;
  }
};

const ownProfiles = (
  rows: string[],
  site: string,
  brand: string,
  form?: string
) => {
  const accounts = new Set([brand]);

  if (form) {
    const legal = `${brand}-${form.toLowerCase()}`;
    accounts.add(legal);
    accounts.add(`${legal}-`);
  }

  const networks = new Set<string>();

  for (const row of rows) {
    const network = profile(row, site, accounts);

    if (!network || networks.has(network)) {
      return false;
    }

    networks.add(network);
  }

  return true;
};

const siteLink =
  /^\[(?<label>[\p{L}\d.-]{1,64})\]\((?<href>https?:\/\/[^\s()]+)\)$/iu;

const siteLinks = (line: string, site: string) => {
  const links = line.split(/[|·•]/u);
  let named = false;

  if (links.length > 4) {
    return false;
  }

  for (const link of links) {
    const match = siteLink.exec(link.trim())?.groups;
    const url = match && URL.parse(match.href);

    if (
      !url ||
      !onDomain(url.hostname, site) ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return false;
    }

    const label = match.label.toLowerCase();

    if (label !== url.hostname && url.hostname !== `${label}.${site}`) {
      return false;
    }

    named ||= label === url.hostname;
  }

  return named;
};

const copyright = new Pattern(
  () =>
    `^(?:copyright\\s+)?©\\s*\\d{4}\\s+(?<brand>[\\p{L}\\d-]+)(?:,?\\s+(?<form>${anyOf(legalForm)})\\.?)?$`,
  "iu"
);

const address =
  /^\d{1,6}\s+[\p{L} .'-]{2,50},\s*[\p{L} .'-]{2,40},\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?$/u;

const team = /^(?:the |das )?(?<brand>[\p{L}\d-]+)[ -]team$/iu;

/** A signed company footer with its own website and distinct social profiles. */
export const teamFooterStart = (
  lines: readonly string[],
  lower: number,
  end: number,
  owner: string
) => {
  if (!lines[end - 1].trimStart().startsWith("[![")) {
    return;
  }

  const site = organizationDomain(owner);

  if (!site) {
    return;
  }

  const [brand] = site.split(".");
  const icons: string[] = [];
  let i = end;

  const previous = () => {
    while (i > lower) {
      i -= 1;
      const row = lines[i].trim();

      if (row) {
        return row.length > 2048 ? "" : row;
      }
    }

    return "";
  };

  let row = previous();

  while (row.startsWith("[![")) {
    icons.push(row);
    row = previous();
  }

  if (icons.length < 2 || !siteLinks(row, site)) {
    return;
  }

  row = previous();

  if (address.test(row)) {
    row = previous();
  }

  const company = copyright.exec(row)?.groups;

  if (
    company?.brand.toLowerCase() === brand &&
    team.exec(previous())?.groups?.brand.toLowerCase() === brand &&
    ownProfiles(icons, site, brand, company.form)
  ) {
    return i;
  }
};
