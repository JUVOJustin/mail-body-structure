# mail-body-structure

Extract the authored part of an incoming email, or turn a Markdown draft into an HTML reply with a plain-text alternative. Start with a decoded body. Your mail transport handles MIME, character encodings, recipients and attachments.

## Install

Install the published package from npm:

```sh
npm install mail-body-structure
```

Version `0.2.0` exports the root, `/html` and `/mentions` entry points. The `/body` examples below use the rich-body API in this branch. [Package releases](https://github.com/JUVOJustin/mail-body-structure/releases)

## Which API should I use?

| Goal | Entry point | Calls and result |
| --- | --- | --- |
| Extract sections for search or classification | `mail-body-structure` | `parseEmailBody(text, options?)` → ordered `message`, `quote` and `signature` slices with exact UTF-16 offsets. Supply conversation evidence with `createMailThreads(messages)`. |
| Extract sections and mentions from HTML | `mail-body-structure/html` | `parseHtmlEmailBody(html)` → `{ text, document, mentions }`. Offsets refer to the returned text. |
| Compose or forward a reply | `mail-body-structure/body` | `parseMailBody({ format, value })` → editable tree. Optionally select history with `quoteMailBody(tree, options?)`. Pass the result to `renderMailBody(tree, options?)` for HTML or text. |
| Resolve an explicit mention in an existing parser | `mail-body-structure/mentions` | `mentionsInText(text)` returns ranges and targets. `mentionFromLink(label, href, attributes?)` returns the target of an individual link when recognized. |

**Read just the authored text.** The root parser works directly on a string and has no external runtime dependencies.

```ts
import { parseEmailBody } from "mail-body-structure";

const incoming = "Approved.\r\n-- \r\nHarbor desk";
const authored = parseEmailBody(incoming)
  .children.filter((section) => section.type === "message")
  .map((section) => section.value)
  .join("");
// authored === "Approved.\r\n"
```

For editing, start directly with the rich tree. The example below quotes an incoming HTML message in a Markdown reply and produces both outgoing bodies. See also [client features](#email-client-features) and [supported HTML syntax](#supported-html-syntax).

## Compose and render replies

```ts
import {
  parseMailBody,
  quoteMailBody,
  renderMailBody,
} from "mail-body-structure/body";

const incoming = parseMailBody({
  format: "html",
  value:
    '<p>The <em>blue</em> sail.</p><div class="moz-signature">Harbor desk</div>',
});
const reply = parseMailBody({ format: "markdown", value: "**Confirmed.**" });
reply.children.push(
  ...quoteMailBody(incoming, { includeQuotes: false }).children
);

const html = renderMailBody(reply);
const text = renderMailBody(reply, { format: "text" });
// HTML contains <blockquote><p>The <em>blue</em> sail.</p></blockquote>.
// The text alternative contains "> The blue sail.".
```

`MailBodyDocument` is a JSON-compatible tree. The root has `type: "document"` and ordered `children`. Text leaves hold a `value`. An element holds a `tag`, optional typed `attributes`, and its own children. A quotation can therefore contain paragraphs, emphasis, links, mentions, images, tables and further quotations. Images carry their source, alternative text and supported dimensions. The sender supplies the matching attachment bytes for each `cid:` reference. [Content-ID URLs in RFC 2392](https://www.rfc-editor.org/rfc/rfc2392)

`quoteMailBody` wraps a selection in one new quotation without editing the input. It omits recognized signatures by default. Existing quotations are included by default. Pass `includeQuotes: false` to omit nested blockquotes or `includeSignatures: true` to retain signatures. The result can be appended to an authored reply or rendered directly. Rendering and quoting support trees up to 256 element levels deep and report excessive nesting with a `RangeError`. These selections operate on the structure actually present in the tree. For a byte-faithful archive, keep the original message.

### Choosing the input

| Format | Interpretation |
| --- | --- |
| `text` | Keeps Markdown punctuation literal. Recognizes mail signatures, quote prefixes and explicit mailbox mentions. Normalizes line endings and paragraph spacing for display. The source-addressable plaintext API below retains the original line endings and ranges. |
| `html` | Reads supported semantic elements and common mail-client quotation and signature containers. Retains emphasis, links, image references, table structure and supported dimensions. Arbitrary CSS, hidden content and active elements are excluded from generated markup. |
| `markdown` | Uses GitHub Flavored Markdown, including pipe tables, inline formatting, link references, fenced code and nested blockquotes. Raw HTML is literal text in this mode. A standalone `-- ` line at a block boundary can introduce a signature. |

### Choosing the output

`renderMailBody(document, { format: "html", flavor: "portable" })` returns an HTML fragment. The optional flavors are `portable` (default), `gmail` and `microsoft`. All use the same semantic table markup and ordinary hyperlinks for mailbox mentions. A mention carries a reference in the body. The caller chooses recipients and controls delivery. [Microsoft Graph mention example](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-beta#example-2-get-all-mentions-in-a-specific-message)

`renderMailBody(document, { format: "text" })` returns readable prose with quote prefixes, list markers, link destinations, image descriptions and table rows. Text that literally contains angle brackets remains text. Supply this string as `text/plain` when constructing a MIME message. For a message containing both alternatives, RFC 2046 places the simpler representation first. MIME specifies how the alternatives are packaged. The HTML representation uses the registered `text/html` media type. HTML and CSS rendering also depend on the receiving client, including the Gmail sanitizer and the Word-based editor in classic Outlook. [RFC 2046 §5.1.4](https://datatracker.ietf.org/doc/html/rfc2046#section-5.1.4) · [RFC 2854](https://datatracker.ietf.org/doc/html/rfc2854) · [Gmail CSS support](https://developers.google.com/workspace/gmail/design/css) · [Microsoft's Outlook HTML guidance](https://learn.microsoft.com/en-us/troubleshoot/outlook/user-interface/formatting-lost-when-editing-the-htmlbody-property)

## Email client features

Gmail, Outlook, Apple Mail and Thunderbird all document **bold and italic text** in formatted messages. The portable renderer writes `<strong>` and `<em>` for those features. Client-specific markers below describe incoming messages the library can recognize. [Gmail formatting](https://support.google.com/mail/answer/90559?hl=en) · [Outlook formats](https://support.microsoft.com/en-us/outlook/change-the-message-format-to-html-rich-text-format-or-plain-text-in-outlook) · [Apple Mail formats](https://support.apple.com/guide/mail/mlhlp1009/mac) · [Thunderbird formatting](https://support.mozilla.org/en-US/kb/keyboard-shortcuts-thunderbird)

| Client | Documented capabilities | Incoming markers recognized by the library | HTML output |
| --- | --- | --- | --- |
| Gmail | Formatted text, links, plain-text mode and HTML signatures. [Compose](https://support.google.com/mail/answer/8260?hl=en) · [Signature API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.settings.sendAs) | `gmail_quote` history, including an attribution wrapper, `gmail_signature` or its `data-smartmail` marker, and explicit mailbox mentions. [Archived reply](https://mail.python.org/pipermail/pandas-dev/attachments/20210716/e729c78c/attachment.html) | `gmail` marks known reply history with `gmail_quote` and signatures with both Gmail markers. Authored quotations use a plain `<blockquote>`. |
| Outlook | New and classic Outlook document HTML and plain text, emphasis, lists and inline pictures. Classic Outlook’s Word editor can rewrite CSS. [Message formats](https://support.microsoft.com/en-us/outlook/change-the-message-format-to-html-rich-text-format-or-plain-text-in-outlook) · [Classic editor](https://learn.microsoft.com/en-us/troubleshoot/outlook/user-interface/formatting-lost-when-editing-the-htmlbody-property) | `divRplyFwdMsg` and subsequent siblings as history, `id="Signature"`, and explicit mailbox mentions. [Archived reply](https://mail.python.org/pipermail/python-dev/attachments/20180605/aa54d2f5/attachment.html) · [Graph mention example](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-beta#example-2-get-all-mentions-in-a-specific-message) | `microsoft` writes history as a blockquote and assigns `id="Signature"` to the first signature outside a quote. |
| Apple Mail | Mail on Mac documents plain text and HTML with formatting, tables and images. [Apple Mail formats](https://support.apple.com/guide/mail/mlhlp1009/mac) | Standard HTML quotations and the iOS `id="AppleMailSignature"` signature marker. | `portable` (default). |
| Thunderbird | HTML signatures can contain formatting, links and images. Users can position a signature above or below the quoted reply. [Signature settings](https://support.mozilla.org/en-US/kb/signatures) | `moz-signature` and mail-client `<blockquote type="cite">` history. [Thunderbird compose source](https://github.com/mozilla/releases-comm-central/blob/master/mailnews/compose/src/nsMsgCompose.cpp) | `portable` writes a standard blockquote and uses `moz-signature` for a signature. |

For Zammad article imports, the [mention adapter](#person-mentions) also recognizes instance-scoped user links. For plain-text output, every client uses the same renderer. It prefixes quotations with `>` and introduces a signature with two hyphens and a space. [RFC 3676 §§4.3–4.5](https://datatracker.ietf.org/doc/html/rfc3676#section-4.3)

## Supported HTML syntax

```ts
import { parseMailBody, renderMailBody } from "mail-body-structure/body";

const body = parseMailBody({
  format: "html",
  value: "<p>A <i>small</i> update.</p>",
});
renderMailBody(body); // "<p>A <em>small</em> update.</p>"
renderMailBody(body, { format: "text" }); // "A small update."
```

All three HTML flavors share these elements. This table describes the library’s input and output contract. The vendor guides above do not establish a common tag-by-tag rendering guarantee. For example, Can I Email records successful `<table>` tests for Gmail web, Outlook for Windows, Apple Mail and Thunderbird on macOS, with versions listed individually. Its `<blockquote>` tests track client-specific differences separately. [Table tests](https://www.caniemail.com/features/html-table/) · [Blockquote tests](https://www.caniemail.com/features/html-blockquote/)

| Content | HTML read and emitted | Plain-text result |
| --- | --- | --- |
| Paragraphs and headings | `p`, `div`, `br`, `hr`, `h1`–`h6` | Text with block or line breaks and horizontal separators. |
| Inline formatting and code | `strong`, `em`, `s`, `u`, `sub`, `sup`, `pre`, `code`. Input aliases such as `b`, `i` and `del` normalize to their canonical tags. | Readable text with preformatted whitespace retained. |
| Lists and quotations | `ul`, `ol`, `li`, `blockquote`. Supports ordered-list `start` and a safe HTTP(S) or `mid:` quotation source in `cite`. | List markers, numbering and nested `>` quote prefixes. |
| Links and images | `a[href]` for HTTP(S), `mailto:` and `tel:`. `img` supports HTTP(S) or `cid:` sources, alt text and pixel or percentage dimensions. | Link text and destination, image alt text or an image placeholder. |
| Data and layout tables | `table`, `caption`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`. Preserves nested tables, supported `scope`, `rowspan`, `colspan` and presentation roles. | Data rows use cell separators. Presentation cells read in source order. |

Selected inline styles become semantic emphasis, alignment or dimensions. Stylesheets, scripts and arbitrary CSS are omitted. For newsletter columns and merged data cells, see the [table example](#data-tables-and-newsletter-layouts). [HTML standard](https://html.spec.whatwg.org/multipage/) · [Gmail CSS support](https://developers.google.com/workspace/gmail/design/css)

### Reply history and threading

A `blockquote` node can carry `attributes.replyHistory: true` when its origin is known. `quoteMailBody` sets that hint. The HTML importer recognizes explicit mail-client evidence such as a Gmail wrapper, a mail-client `type="cite"` blockquote or an Outlook reply divider. A bare HTML blockquote carries no such evidence. Portable markup can therefore lose this distinction when it is reimported without a client marker or message source. Keep the tree when editing. [Archived mail-client citation](https://lists.llvm.org/pipermail/llvm-dev/attachments/20190731/c490a75e/attachment.html)

The visible quotation and the reply relationship serve different purposes. Set `In-Reply-To` and `References` when building the outgoing message. Gmail also documents subject matching and a thread ID for inserting a message into a specific API thread. Microsoft Graph provides `createReply` for opening a draft against a known message. [RFC 5322 §3.6.4](https://datatracker.ietf.org/doc/html/rfc5322#section-3.6.4) · [Gmail threads](https://developers.google.com/workspace/gmail/api/guides/threads) · [Graph createReply](https://learn.microsoft.com/en-us/graph/api/message-createreply?view=graph-rest-1.0)

### Data tables and newsletter layouts

```ts
import { parseMailBody, renderMailBody } from "mail-body-structure/body";

const document = parseMailBody({
  format: "markdown",
  value: "| Bay | Tide |\n| --- | --- |\n| West | High |",
});
renderMailBody(document, { format: "text" });
// Bay | Tide
// West | High
```

GFM table headers become HTML header cells with column scope, column alignment survives, and inline content stays inside its cell. HTML input also supports captions, table sections, row and column headers, nested tables and merged cells. Width, cell padding, cell spacing, border width and vertical cell alignment can be retained as HTML attributes. Plaintext renders data rows with a cell separator and identifies merged cells. Presentation tables retain their structure in HTML. In plaintext, each layout cell is read in source order, so a two-column newsletter reads one column at a time. A data table inside a layout cell keeps its rows. Explicit presentation roles and recognizable legacy newsletter layout attributes guide classification; ambiguous tables keep data-table semantics. The regression fixtures include an original two-column newsletter modeled on the nested tables in Mailchimp’s guide. [GFM tables](https://github.github.com/gfm/#tables-extension-) · [Mailchimp column layouts](https://templates.mailchimp.com/development/html/column-layouts/)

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

## Person mentions

`parseHtmlEmailBody(html)` returns `text`, `document` and an ordered `mentions` array. Use `htmlMailBody(html)` from `mail-body-structure/html` when only the normalized text and mentions are needed. Each mention has a visible `label`, half-open UTF-16 offsets `start` and `end`, and a `target`. `text.slice(start, end)` reproduces the label, including in quotations and signatures. When spans exist, `document.mentions` exposes them alongside the sections. Plain documents with no recognized mentions keep their original shape.

```ts
import { htmlMailBody } from "mail-body-structure/html";

const { text, mentions } = htmlMailBody(
  '<p>Ask <a href="mailto:robin@example.test">@Robin</a>.</p>'
);
// text is "Ask @Robin.". The label occupies [4, 10).
// mentions[0].target is { kind: "mailbox", address: "robin@example.test" }.
```

| Source | Documented behavior | Recognition in this library |
| --- | --- | --- |
| Gmail | Selecting a person with `+` or `@` in the composer can add a recipient. Google documents the interaction without specifying a stable wire format. [Gmail Help](https://support.google.com/mail/answer/9259768?hl=en) | An `@Name` or `+Name` label linked to a single `mailto:` address supplies a mailbox target. An activator immediately before the anchor also counts at a word boundary. |
| Microsoft Outlook | Outlook permits a shortened display name. Microsoft's Graph example shows `@Name` mailto anchors and a plain `@Name<mailto:address>` in the body preview. [Outlook Support](https://support.microsoft.com/en-us/outlook/mail/use-mentions-to-get-someone-s-attention-in-outlook) · [Graph example](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-beta#example-2-get-all-mentions-in-a-specific-message) | HTML links use the target address even when two people have the same shown name. `parseEmailBody()` and `mentionsInText()` recognize the explicit Graph preview notation in decoded text. Its range covers the label. |
| Zammad | `@@` opens the person picker. The editor writes an anchor with `data-mention-user-id`, an instance profile URL and the person's name or email as its visible label. [Editor source](https://github.com/zammad/zammad/blob/013ac59b26ac9d4021dadaf69d35f4fedacd1090/app/frontend/shared/components/Form/fields/FieldEditor/extensions/UserMention.ts#L61-L79) · [Article reader](https://github.com/zammad/zammad/blob/013ac59b26ac9d4021dadaf69d35f4fedacd1090/app/models/ticket/article.rb#L395-L400) | Returns `{ kind: "zammad-user", userId, origin }`. An absolute profile link retains its origin. A relative or missing link requires trusted instance context at resolution time. A present link must agree with the marked ID. |

For structured Markdown or another rich-text format, call `mentionFromLink(label, href, { zammadUserId })` from `mail-body-structure/mentions` on a parsed link. The attributes argument is optional. When markup has lost its Zammad marker, an explicitly `@`- or `+`-prefixed profile link can still carry a candidate. Bare names, standalone `@@handles`, unmarked name-only profile links and ordinary contact addresses are ambiguous. The parser leaves them as text. Code examples, explicitly hidden HTML elements and mailto links with recipient lists or header parameters likewise yield no target.

A target is a claim in a message. Callers resolve it against their authorized contacts and the trusted origin of the article. The same numeric Zammad ID can identify different users on different installations. Recipients, permissions and notification delivery remain the caller's responsibility. When displaying a different MIME alternative, use that alternative's own offsets.

## Development

The library runs on Node.js 22.18 or newer. For development, use Node.js 24 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm test
pnpm run test:changed origin/main
pnpm run build
```

Ultracite checks formatting and lint rules, and TypeScript checks the source types. PR CI checks the proposed merge against the PR base commit. Push CI compares against the previous tip of `main`. Vitest runs changed test files and suites that import changed code. Documentation-only changes can select zero tests. Shared test configuration, dependency changes, deleted source files and unavailable comparison history trigger the full suite in CI. A manual CI run and release verification also run the full suite. The pre-push hook compares against the previous remote commit when available.

## npm releases

Publish a GitHub Release from a tag matching the version in `package.json`, such as `v0.1.1`. Mark a prerelease as such to publish it under the npm `next` tag. Stable releases use `latest`. The workflow packs the library, installs the tarball into an empty consumer project, tests the public entry points and publishes that same tarball with provenance.

The npm package owner configures the GitHub Actions trusted publisher for `JUVOJustin/mail-body-structure`, workflow `release.yml`, with direct publishing enabled. For a new package, first register it from the maintainer's authenticated npm account. [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
