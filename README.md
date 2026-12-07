# mail-body-structure

Parse a decoded email body into an ordered document of authored text, reply history and signature sections. The ESM core runs in Node.js and browsers with no runtime imports outside the package. The source-addressable HTML entry point uses parse5. The optional rich-body API uses parse5 and Marked to read, quote and render replies.

## Install

Install the published package from npm:

```sh
npm install mail-body-structure
```

GitHub [Releases](https://github.com/JUVOJustin/mail-body-structure/releases) also provide installable tarballs for individual versions.

## Which API should I use?

| Goal | Entry point and call | Result |
| --- | --- | --- |
| Identify authored text, reply history and signatures in an existing decoded string | `mail-body-structure` · `parseEmailBody(text, options?)` | Ordered source slices with UTF-16 offsets. Joining their values restores the exact input. `createMailThreads(messages)` can supply conversation evidence. |
| Analyze incoming HTML in the same source-slice model | `mail-body-structure/html` · `parseHtmlEmailBody(html)` | Normalized text, a section document with offsets into that text, and mention ranges. `htmlMailBody(html)` returns just text and mentions. |
| Read or compose an editable body | `mail-body-structure/body` · `parseMailBody({ format, value })` | A rich tree from decoded text, HTML or Markdown. An editor can also create this tree directly. |
| Select content for a reply | `mail-body-structure/body` · `quoteMailBody(document, options?)` | An independently editable document wrapped in one reply quotation. |
| Produce content for an outgoing email | `mail-body-structure/body` · `renderMailBody(document, options?)` | An HTML fragment by default, or a plain string with `{ format: "text" }`. |
| Recognize an explicit person reference | `mail-body-structure/mentions` · `mentionsInText(text)` or `mentionFromLink(label, href, attributes?)` | Text ranges or a mailbox/instance-scoped user target. |

Use the source-slice parser when exact offsets or reconstructing the input matter. Use the rich tree for editing and rendering. Choose one API at the call site; a caller can render a tree directly without first running the source-slice parser.

## Compose and render replies

Use the `mail-body-structure/body` entry point to read a decoded body as rich content. Choose `text`, `html` or `markdown` explicitly. The same document can be rendered multiple times. HTML is the default output.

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

### Reply, quotation and signature conventions

| Representation | What the library writes and recognizes |
| --- | --- |
| Plain text | Leading `>` characters show quotation depth. A recognized signature starts with the conventional line `-- ` (two hyphens and a space). The renderer returns decoded text; MIME encoding, line folding and declaring `format=flowed` belong to the sender. [RFC 3676 §§4.3–4.5](https://datatracker.ietf.org/doc/html/rfc3676#section-4.3) |
| Portable HTML | `<blockquote>` denotes a quotation. A supplied safe HTTP(S) or `mid:` source is retained in `cite`. Ordinary quotations can be excerpts from within an authored message. The portable signature wrapper uses the Thunderbird convention `moz-signature`. [HTML quotation semantics](https://html.spec.whatwg.org/multipage/grouping-content.html#the-blockquote-element) · [Message-ID URLs](https://datatracker.ietf.org/doc/html/rfc2392) · [Thunderbird compose source](https://github.com/mozilla/releases-comm-central/blob/master/mailnews/compose/src/nsMsgCompose.cpp) |
| Gmail HTML | Explicit reply history carries `class="gmail_quote"`; an authored Markdown blockquote stays ordinary. Signatures use `class="gmail_signature" data-smartmail="gmail_signature"`. Archived Gmail replies also show `gmail_attr` around a visible attribution. The renderer does not invent an author or date. These markers are observed client conventions. [Archived Gmail reply](https://mail.python.org/pipermail/pandas-dev/attachments/20210716/e729c78c/attachment.html) · [Gmail signature example](https://support.google.com/mail/thread/166443248/how-to-fix-file-attachments-problem-looking-like-this?hl=en) |
| Microsoft HTML | The first signature outside quotations receives `id="Signature"`. Other signatures use the portable wrapper to keep IDs unique. The importer recognizes Outlook’s observed `divRplyFwdMsg` reply/forward divider and subsequent siblings as history. Outgoing history uses a blockquote enclosing exactly the selected content, so an inline reply after a quote stays outside it. Native Outlook add-ins can use the documented signature API. [Archived Outlook message](https://mail.python.org/pipermail/python-dev/attachments/20180605/aa54d2f5/attachment.html) · [Outlook signature API](https://learn.microsoft.com/en-us/samples/officedev/office-add-in-samples/outlook-add-in-set-signature/) |

A `blockquote` node can carry `attributes.replyHistory: true` when its origin is known. `quoteMailBody` sets that hint. The HTML importer recognizes explicit mail-client evidence such as a Gmail wrapper, a mail-client `type="cite"` blockquote or an Outlook reply divider. A bare HTML blockquote carries no such evidence. Portable markup can therefore lose this distinction when it is reimported without a client marker or message source. Keep the tree when editing. [Archived mail-client citation](https://lists.llvm.org/pipermail/llvm-dev/attachments/20190731/c490a75e/attachment.html)

The visible quotation and the reply relationship serve different purposes. Set `In-Reply-To` and `References` when building the outgoing message. Gmail also documents subject matching and a thread ID for inserting a message into a specific API thread. Microsoft Graph provides `createReply` for opening a draft against a known message. [RFC 5322 §3.6.4](https://datatracker.ietf.org/doc/html/rfc5322#section-3.6.4) · [Gmail threads](https://developers.google.com/workspace/gmail/api/guides/threads) · [Graph createReply](https://learn.microsoft.com/en-us/graph/api/message-createreply?view=graph-rest-1.0)

### Data tables and newsletter layouts

```ts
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
