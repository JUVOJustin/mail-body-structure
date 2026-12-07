# Parser reference

## Source ranges

`parseEmailBody(text)` returns ordered `message`, `quote` and `signature` sections. Each has a `value` and half-open UTF-16 offsets. Use `text.slice(start, end)` to read that exact value. Joining all values restores the original string, including line endings.

`parseHtmlEmailBody(html)` from `mail-body-structure/html` returns `{ text, document, mentions }`. Use the offsets with the returned text. For inline replies, build a conversation index with `createMailThreads(messages)` and pass the matching entry as the `thread` option to `parseEmailBody`.

## Quoting and rendering

`parseMailBody({ format, value })` accepts decoded text, HTML or GitHub Flavored Markdown. Markdown supports pipe tables and treats raw HTML as literal text. The result is a JSON-compatible tree of text and elements.

`quoteMailBody(document)` copies the selected content into a new quotation. By default it keeps nested quotes and omits recognized signatures. Use `includeQuotes: false` for a short reply or `includeSignatures: true` to quote a signature. Rendering and quoting allow up to 256 element levels.

`renderMailBody(document)` returns a portable HTML fragment. Pass `{ flavor: "gmail" }` or `{ flavor: "microsoft" }` for client markers. Pass `{ format: "text" }` for a plain-text alternative. Your transport supplies the MIME envelope, reply headers and attachment bytes for `cid:` images. [MIME alternatives](https://datatracker.ietf.org/doc/html/rfc2046#section-5.1.4) · [Content-ID URLs](https://www.rfc-editor.org/rfc/rfc2392)

## Email client features

Gmail, Outlook, Apple Mail and Thunderbird all document **bold and italic text** in formatted messages. The renderer uses `<strong>` and `<em>` for those features. Client-specific markers below describe incoming messages the library can recognize. [Gmail formatting](https://support.google.com/mail/answer/90559?hl=en) · [Outlook formats](https://support.microsoft.com/en-us/outlook/change-the-message-format-to-html-rich-text-format-or-plain-text-in-outlook) · [Apple Mail formats](https://support.apple.com/guide/mail/mlhlp1009/mac) · [Thunderbird formatting](https://support.mozilla.org/en-US/kb/keyboard-shortcuts-thunderbird)

| Client | Documented capabilities | Incoming markers recognized by the library | HTML output |
| --- | --- | --- | --- |
| Gmail | Formatted text, links, plain-text mode and HTML signatures. [Compose](https://support.google.com/mail/answer/8260?hl=en) · [Signature API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.settings.sendAs) | `gmail_quote` history, including an attribution wrapper, `gmail_signature` or its `data-smartmail` marker, and explicit mailbox mentions. [Archived reply](https://mail.python.org/pipermail/pandas-dev/attachments/20210716/e729c78c/attachment.html) | `gmail` marks known reply history with `gmail_quote` and signatures with both Gmail markers. Authored quotations use a plain `<blockquote>`. |
| Outlook | New and classic Outlook document HTML and plain text, emphasis, lists and inline pictures. Classic Outlook’s Word editor can rewrite CSS. [Message formats](https://support.microsoft.com/en-us/outlook/change-the-message-format-to-html-rich-text-format-or-plain-text-in-outlook) · [Classic editor](https://learn.microsoft.com/en-us/troubleshoot/outlook/user-interface/formatting-lost-when-editing-the-htmlbody-property) | `divRplyFwdMsg` and subsequent siblings as history, `id="Signature"`, and explicit mailbox mentions. [Archived reply](https://mail.python.org/pipermail/python-dev/attachments/20180605/aa54d2f5/attachment.html) · [Graph mention example](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-beta#example-2-get-all-mentions-in-a-specific-message) | `microsoft` writes history as a blockquote and assigns `id="Signature"` to the first signature outside a quote. |
| Apple Mail | Mail on Mac documents plain text and HTML with formatting, tables and images. [Apple Mail formats](https://support.apple.com/guide/mail/mlhlp1009/mac) | Standard HTML quotations and the iOS `id="AppleMailSignature"` signature marker. | `portable` (default). |
| Thunderbird | HTML signatures can contain formatting, links and images. Users can position a signature above or below the quoted reply. [Signature settings](https://support.mozilla.org/en-US/kb/signatures) | `moz-signature` and mail-client `<blockquote type="cite">` history. [Thunderbird compose source](https://github.com/mozilla/releases-comm-central/blob/master/mailnews/compose/src/nsMsgCompose.cpp) | `portable` writes a standard blockquote and uses `moz-signature` for a signature. |

For Zammad article imports, the [mention adapter](#person-mentions) also recognizes instance-scoped user links. For plain-text output, every client uses the same renderer. It prefixes quotations with `>` and introduces a signature with two hyphens and a space. [RFC 3676 §§4.3–4.5](https://datatracker.ietf.org/doc/html/rfc3676#section-4.3)

## Supported HTML syntax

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
