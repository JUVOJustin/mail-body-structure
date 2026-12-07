# mail-body-structure

Parse a decoded email body into an ordered document of authored text, reply history and signature sections. The ESM core runs in Node.js and browsers with no runtime imports outside the package. A separate HTML entry point uses parse5.

## Install

Download the built package from [Releases](https://github.com/JUVOJustin/mail-body-structure/releases) or install its URL:

```sh
npm install https://github.com/JUVOJustin/mail-body-structure/releases/download/v0.1.0/mail-body-structure-0.1.0.tgz
```

## Plain text

```ts
import { parseEmailBody } from "mail-body-structure";

const body = "The glaze is dry.\r\n-- \r\nJuniper Workshop";
const document = parseEmailBody(body);
for (const { type, start, end, value } of document.children) {
  console.log(type, start, end, value);
}
```

The root has type `document`. Each child has type `message`, `quote` or `signature`. Half-open offsets are UTF-16 indices, so `body.slice(start, end) === value`. Joining every value restores the input, including its original line endings.

For replies with inline answers, pass messages to `createMailThreads` in chronological order with unique `id`, `author` and `body` fields. Pass the entry returned by `threads.get(id)` as the `thread` option to `parseEmailBody`. Reuse the index for the conversation. Additional options allow callers to protect line ranges, normalize local references, or extend footer detection.

## HTML

```ts
import { parseHtmlEmailBody } from "mail-body-structure/html";

const { text, document } = parseHtmlEmailBody(
  "<p>The sample is ready.</p><div class='moz-signature'>Workshop desk</div>"
);
```

Offsets in an HTML result refer to the returned normalized text. The adapter recognizes commonly used mail-client signature and quotation containers. For multipart alternatives, `plainMailText(plain, html)` retains the plain text and can mark the signature identified by the HTML. Decode RFC 822/MIME and character encodings before passing a body to this library. Keep the original HTML for rich-text conversion, image sizes, links and attachment resolution.

Detection uses mail conventions and optional conversation evidence. Unattributed quotations and ambiguous prose can remain authored content. The AST retains every section so consumers can display the full message.

## Development

The library runs on Node.js 22.18 or newer. For development, use Node.js 24 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm test
pnpm run test:changed origin/main
pnpm run build
```

Ultracite checks formatting and lint rules, and TypeScript checks the source types. The pre-push hook uses Vitest's Git comparison against the previous remote commit. For a new branch or an unavailable comparison it runs the full suite. CI and releases always run the full suite.

## npm releases

Publish a GitHub Release from a tag matching the version in `package.json`, such as `v0.1.1`. Mark a prerelease as such to publish it under the npm `next` tag. Stable releases use `latest`. The workflow packs the library, installs the tarball into an empty consumer project, tests both public entry points and publishes that same tarball with provenance.

The npm package owner configures the GitHub Actions trusted publisher for `JUVOJustin/mail-body-structure`, workflow `release.yml`, with direct publishing enabled. For a new package, first register it from the maintainer's authenticated npm account. [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
