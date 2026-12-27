import { readFileSync } from "node:fs";

import { genericTokens } from "../../dist/layout-signature.js";

const domains = readFileSync(
  new URL("../../src/mail-domain.ts", import.meta.url),
  "utf-8"
);

const suffixes = /const publicSecondLevel = new Set\(\[(?<list>[^\]]+)\]/u.exec(
  domains
);

const providers =
  /const publicProviders =\s*\/\^\(\?:(?<list>[\w|-]+)\)\$\/u/u.exec(domains);

if (!suffixes || !providers) {
  throw new Error("Missing mail domain tables");
}

const words = (all) => ({ terms: { all } });

const layoutFeatures = readFileSync(
  new URL("../../src/layout-features.ts", import.meta.url),
  "utf-8"
);

const layoutParticles = layoutFeatures.match(
  /const particles =\s*\/\^\(\?:(?<terms>[\p{L}|&]+)\)\$/u
);

const dottedForms = layoutFeatures.match(
  /const dottedLegalForms = new Set\(\[(?<forms>[^\]]+)\]/u
);

const multiForms = layoutFeatures.match(
  /const multiWordLegalForm =\s*\/[^\n]*?\]\)\(\?:(?<forms>[^)]+)\)/u
);

if (!(layoutParticles && dottedForms && multiForms)) {
  throw new Error("Missing layout word grammar");
}

const dotted = [...dottedForms.groups.forms.matchAll(/"(?<term>[^"]+)"/gu)].map(
  ({ groups }) => groups.term
);

const networks = domains.match(
  /const profileHost =\s*\/[^\n]*?\)\(\?:(?<hosts>[a-z|]+)\)\\\./u
);

if (!networks) {
  throw new Error("Missing social profile domain grammar");
}

export const layoutTables = {
  layoutParticles: words(layoutParticles.groups.terms.split("|")),
  layoutProfiles: words(networks.groups.hosts.split("|")),
  layoutForms: words([
    ...dotted.map((term) => term.replaceAll(".", "\\.")),
    ...multiForms.groups.forms.replaceAll("\\s*", "").split("|"),
  ]),
  genericTokens: words([...genericTokens]),
  publicSecondLevel: words(
    [...suffixes.groups.list.matchAll(/"(?<label>[a-z]+)"/gu)].map(
      ({ groups }) => groups.label
    )
  ),
  publicProviders: words(providers.groups.list.split("|")),
};
