# Parser reference

## Source ranges

`parseEmailBody(text)` returns ordered `message`, `quote` and `signature` sections. Each has a `value` and half-open UTF-16 offsets. Use `text.slice(start, end)` to read that exact value. Joining all values restores the original string, including line endings.

Reply history starts at a quoted block introduced by an attribution line, at an Outlook header block, or at an unquoted attribution line that follows authored text and carries a time together with the quoted sender's mailbox. Lead-ins such as `Am Montag hat Team 2 geschrieben:` or `Am 12.03.2025 um 14:30 schrieb mir Ihr Kollege:` stay authored. Attributions cover English, French, Dutch, Spanish, Italian and Portuguese wordings and the German forms `Am … schrieb …`, `… schrieb am …`, `Am … hat … geschrieben` and `… hat am … geschrieben`. An attribution wrapped onto two lines needs a digit or a mailbox on the first line, and that line must not end a sentence, so `On another note, we need the fix by Friday.` above `Here is what the client wrote:` stays authored. Header labels cover German, English, French, Dutch, Spanish (`Enviado el`, `Fecha`, `Asunto`), Italian, Portuguese including Brazilian Outlook (`Enviada em`, `Assunto`), Polish, Czech, Swedish and Danish, and the German labels `Absender`, `Gesendet am`, `Empfänger` and `Bis`. A header block must follow a separator, name a mailbox in its sender field or contain a subject field, so a filled-in form such as `Von: Lager Hamburg / An: Lager Berlin / Datum: 12.05.2026` stays authored; a block that uses `Absender` or `Gesendet am` also needs a digit in its date. A forward subject (`WG:`, `FW:`, `TR:`, `RV:`, `Reenv:`, `I:`, `ENC:`, `Doorst:`, `PD:`, `VB:`, `VS:`) or a forwarded-message heading keeps the header and the forwarded mail visible. With a `thread`, unmatched lines after an Outlook header stay visible as inline answers. A flattened preview stays in the history when the quoted lines below repeat all of its words, apart from at most two short ones such as a field label, and so does a standalone image unless it directly follows an answer.

Explicit client markers and text separators take priority. The RFC 3676 delimiter `-- ` with its trailing space always starts a signature. Converters often drop that space, so a bare `--` starts one only when no question and no more than 30 nonempty lines follow it; two hyphens typed as a divider between questions stay authored. Fixed mobile client lines such as `Sent from my iPhone`, `Get Outlook for Android`, `Envoyé de mon iPhone`, `Verstuurd vanaf mijn iPhone`, `Enviado desde mi iPhone`, `Inviato da iPhone` and `Enviado do meu iPhone` are signatures. A card row that asks for something (`Bitte Rückruf heute noch`, `Please call back`, `Graag terugbellen`, `Per favore richiamare`, `Dringend`) keeps the card visible. A legal field such as `Geschäftsführer` or `Registered office` needs a colon or must not continue as a sentence, so `Geschäftsführer Meier möchte den Vertrag kündigen.` stays authored. For an unmarked signature the parser checks up to 60 trailing lines of an authored section for a closing, name and at least two contact channels (email, phone, web). Repeating a link supplies only one channel. The vocabulary includes closings and legal headings in 30 languages. The parser also recognizes local digits, full-width contact details and icon-labelled fields.

Pass the sender’s mailbox from the From header, for example `parseMailBody({ format: "html", value }, { from: "robin@example.org" })`. A mailbox-only match carries `signatureEvidence: "sender"` on a source section or in the rich node’s attributes. Treat it as visible when extracting authored text. The same context argument works with `parseEmailBody` and `parseHtmlEmailBody`. A card introduced by a logo, divider or name alone needs a matching mailbox. A conflicting mailbox keeps the card visible. Contact cards with no way to establish ownership can therefore stay in the message. Matching uses the real mail link destination and preserves visible labels and source offsets.

Source sections can end at the last confirmed field when ordinary prose resumes. Up to three template paragraphs between a confirmed card and the history or the end of the message, such as campaign notes, awards or relocation notices, form a separate section marked `signatureEvidence: "position"`. Treat it like a signature: display it as uncertain, but omit it from authored text. The request and first-person checks that stop a tail cover German, English, French, Dutch, Spanish, Italian and Portuguese; confidentiality disclaimers are recognized in the same languages when they also address misdelivery or restrict the mail to its addressee. A confidentiality sentence that also gives an instruction, such as `The attached offer is confidential. If you have received the old version, delete it.`, can still be taken for a disclaimer. A paragraph that ends like a sentence of five or more words reads like a message: it joins only when the `thread` shows that the same sender sent it before outside quotes. Without a thread such a sentence stays authored; labels, links and headings without a closing full stop still join. Paragraphs join only up to the first one with a question, request, obligation, first-person statement, postscript, single action link, reply header or second sign-off; that paragraph and everything after it stay in the message. A longer tail stays in the message, because the card probably started too early. Legal notices, confidentiality disclaimers that also address misdelivery or restrict the mail to its addressee and contain no question or first-person statement, and rows of logos or linked icons always join the tail and do not count toward that limit, nor does anything after the first of them. A rule belongs to the paragraph after it. When an extension stops a card early, the rest is treated as its tail. With a known sender, a card above a `-- ` delimiter is recognized too, so a delimited legal footer no longer hides the card above it. Postal lines such as `D-12345 Town/District` keep a card open. A card without the sender's mailbox needs template paragraphs all the way to the history. A rich document wraps the card and its tail as one element marked `position`, unless the card itself carries `sender`. Rich HTML and Markdown wrap complete trailing blocks and keep their original links, images and formatting. Markdown paragraphs and hard breaks supply layout. Use the rich HTML entry point when a card’s contact details exist only in link targets or its divider is an HTML element. To keep literal examples opaque when passing decoded text directly, use the existing `protectedLines` option.

`parseHtmlEmailBody(html)` from `mail-body-structure/html` returns `{ text, document, mentions }`. Use the offsets with the returned text. For inline replies, build a conversation index with `createMailThreads(messages)` and pass the matching entry as the `thread` option to `parseEmailBody`.

A company footer can contain a phone number and a website without the sender’s email. If you have original From headers, set `from` on each message passed to `createMailThreads` in chronological order. The section parser can then recognize the same complete contact card at the end of another message from that mailbox, also before quoted history. The earlier message must explicitly separate the card with a `-- ` line. Mailbox addresses, web hosts and telephone links are compared case-insensitively. Phone digits, URL paths and query values must still match. Source text and rendered link labels keep their original spelling. A thread’s optional `normalizeLine` can identify identical standalone images by their verified content hash. A logo and legal notice alone leave a first-time card visible.

## Quoting and rendering

`parseMailBody({ format, value })` accepts decoded text, HTML or GitHub Flavored Markdown. Markdown supports pipe tables and treats raw HTML as literal text. The result is a JSON-compatible tree of text and elements.

`quoteMailBody(document)` copies the selected content into a new quotation. By default it keeps nested quotes and omits recognized signatures. Use `includeQuotes: false` for a short reply or `includeSignatures: true` to quote a signature. Rendering and quoting allow up to 256 element levels.

`renderMailBody(document)` returns a portable HTML fragment. The same HTML can be sent to every recipient. Pass `{ format: "text" }` for a plain-text alternative. Your transport supplies the MIME envelope, reply headers and attachment bytes for `cid:` images. [MIME alternatives](https://datatracker.ietf.org/doc/html/rfc2046#section-5.1.4) · [Content-ID URLs](https://www.rfc-editor.org/rfc/rfc2392)

## Email client features

Gmail, Outlook, Apple Mail and Thunderbird all document **bold and italic text** in formatted messages. The renderer uses `<strong>` and `<em>` for those features. Client-specific markers below describe incoming messages the library can recognize. [Gmail formatting](https://support.google.com/mail/answer/90559?hl=en) · [Outlook formats](https://support.microsoft.com/en-us/outlook/change-the-message-format-to-html-rich-text-format-or-plain-text-in-outlook) · [Apple Mail formats](https://support.apple.com/guide/mail/mlhlp1009/mac) · [Thunderbird formatting](https://support.mozilla.org/en-US/kb/keyboard-shortcuts-thunderbird)

| Client | Documented capabilities | Incoming markers recognized by the library |
| --- | --- | --- |
| Gmail | Formatted text, links, plain-text mode and HTML signatures. [Compose](https://support.google.com/mail/answer/8260?hl=en) · [Signature API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.settings.sendAs) | `gmail_quote` history, including an attribution wrapper, `gmail_signature` or its `data-smartmail` marker, and explicit mailbox mentions. [Archived reply](https://mail.python.org/pipermail/pandas-dev/attachments/20210716/e729c78c/attachment.html) |
| Outlook | New and classic Outlook document HTML and plain text, emphasis, lists and inline pictures. Classic Outlook’s Word editor can rewrite CSS. [Message formats](https://support.microsoft.com/en-us/outlook/change-the-message-format-to-html-rich-text-format-or-plain-text-in-outlook) · [Classic editor](https://learn.microsoft.com/en-us/troubleshoot/outlook/user-interface/formatting-lost-when-editing-the-htmlbody-property) | `divRplyFwdMsg`, also with received `x_` prefixes, and its subsequent siblings as history in both HTML entry points, `id="Signature"`, and explicit mailbox mentions. [Archived reply](https://mail.python.org/pipermail/python-dev/attachments/20180605/aa54d2f5/attachment.html) · [Graph mention example](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-beta#example-2-get-all-mentions-in-a-specific-message) |
| Apple Mail | Mac Mail supports formatted signatures. On iPhone, users can set the indentation level of quoted replies. [Mac signatures](https://support.apple.com/en-ca/guide/mail/mail11943/mac) · [iPhone replies](https://support.apple.com/en-gb/guide/iphone/iph3caef30a/ios) | Mail-style `<blockquote type="cite">` and iOS `id="AppleMailSignature"`. |
| iCloud Mail on the web | The web composer supports formatted email and a plain-text signature setting. [Web composer](https://support.apple.com/en-ca/guide/icloud/mm6b1a5a47/1.0/icloud/1.0) · [Web signatures](https://support.apple.com/en-ie/guide/icloud/mm6b1a3290/icloud) | The usual HTML and text rules apply. |
| Thunderbird (desktop) | Users can put their signature above or below a reply. [Signature settings](https://support.mozilla.org/en-US/kb/signatures) | Cited replies and both HTML signature wrappers, `div.moz-signature` and `pre.moz-signature`. |

For Zammad article imports, the [mention adapter](#person-mentions) also recognizes instance-scoped user links. For plain-text output, every client uses the same renderer. It prefixes quotations with `>` and introduces a signature with two hyphens and a space. [RFC 3676 §§4.3–4.5](https://datatracker.ietf.org/doc/html/rfc3676#section-4.3)

### Tested client cases

**Thunderbird desktop.** Mozilla’s composer places the attribution in `div.moz-cite-prefix` and inserts the previous message as `<blockquote type="cite">`, optionally with a source in `cite`. Inline forwards have a separate `div.moz-forward-container`. A signature can be a `div` or a `pre` with class `moz-signature`. [Reply and forward code](https://github.com/mozilla/releases-comm-central/blob/920a057412417eb25be90c18bb4efd9e05248e97/mailnews/compose/src/nsMsgCompose.cpp#L558-L610) · [Quote attributes](https://github.com/mozilla/gecko-dev/blob/5836a062726f715fda621338a17b51aff30d0a8c/editor/libeditor/HTMLEditorDataTransfer.cpp#L3650-L3670) · [Signature templates](https://github.com/mozilla/releases-comm-central/blob/920a057412417eb25be90c18bb4efd9e05248e97/mailnews/compose/src/nsMsgCompose.cpp#L3772-L3778)

Both parsers recognized cited history and a signature in an archived reply. Three details matter when reusing the body: a localized attribution that the parser does not recognize can remain after removing the quote, an inline forward can remain in the new text, and rich HTML output can flatten line breaks in a `pre.moz-signature`. [Archived Thunderbird reply](https://lists.llvm.org/pipermail/cfe-dev/attachments/20200731/803c64a6/attachment.html)

| Other client | What we verified | What can remain in the new text |
| --- | --- | --- |
| Proton Mail (web) | Its composer wraps the attribution and a cited blockquote in `div.protonmail_quote`. The inner quote is recognized. | The rich parser can leave the attribution behind. Both parsers can keep the personal signature and Proton footer from `protonmail_signature_block`. [Reply template](https://github.com/ProtonMail/WebClients/blob/e8a4af2a8e7da0cb3851dfefc44111e589344cf8/packages/mail-message/src/helpers/message/draftContent/html.ts#L106-L114) · [Signature template](https://github.com/ProtonMail/WebClients/blob/e8a4af2a8e7da0cb3851dfefc44111e589344cf8/packages/mail-message/src/helpers/message/messageSignature.ts#L129-L146) |
| Yahoo Mail (web and Android) | Archived webmail uses `div.yahoo_quoted`. The Android example uses a blockquote and a separate signature ID. | The rich parser can keep an entire webmail reply wrapped only in a div. On Android it can remove the quote but keep `ymail_android_signature` and its link. [Webmail example](https://mail.python.org/pipermail/python-dev/attachments/20180509/674e4dc3/attachment.html) · [Android example](https://lists.afrinic.net/pipermail/community-discuss/attachments/20220215/e55fcfcd/attachment.html) |
| Fastmail | The plain-text parser recognizes Fastmail’s documented English attribution followed by `>` lines. | Users can customize that line. With unfamiliar wording and no other evidence, the parser can keep the quoted text. [Reply attribution settings](https://www.fastmail.help/hc/en-us/articles/360058753714-Reply-attribution) |

### Apple Mail and iCloud.com

- **Standard HTML.** A `blockquote` represents a quotation. Its optional `cite` attribute holds a source URL. The HTML standard defines no `type="cite"` reply flag or signature ID. Message threading uses the separate `In-Reply-To` and `References` mail headers. [HTML quotation semantics](https://html.spec.whatwg.org/multipage/grouping-content.html#the-blockquote-element) · [RFC 5322 §3.6.4](https://datatracker.ietf.org/doc/html/rfc5322#section-3.6.4)
- **Native Mail.** Archived iPhone messages contain a signature marked `AppleMailSignature`, an attribution line, and a `blockquote` marked `type="cite"`. The rich parser groups a recognized attribution directly before a cited reply with that reply. WebKit recognizes `type="cite"` as a mail quotation. Its paste command also adds the `Apple-paste-as-quotation` class. Pasted excerpts with only that evidence stay ordinary quotations. [Archived iPhone reply](https://lists.swift.org/pipermail/swift-evolution/attachments/20171221/dc3d1af4/attachment.html) · [Nested iPhone reply](https://lists.swift.org/pipermail/swift-dev/attachments/20171227/f077ff39/attachment.html) · [WebKit mail quotation recognition](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/editing/Editing.cpp#L806-L815) · [WebKit’s paste implementation](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/editing/Editor.cpp#L1582-L1590)
- **iCloud.com.** Apple's webmail guide describes formatted messages, replies and a plain-text signature setting. Those guides specify no webmail-only HTML marker. [Webmail replies](https://support.apple.com/en-me/guide/icloud/mm6b1a1e82/icloud) · [Webmail signatures](https://support.apple.com/en-ie/guide/icloud/mm6b1a3290/icloud)

## Supported HTML syntax

This table describes the library’s input and output contract. The vendor guides above do not establish a common tag-by-tag rendering guarantee. For example, Can I Email records successful `<table>` tests for Gmail web, Outlook for Windows, Apple Mail and Thunderbird on macOS, with versions listed individually. Its `<blockquote>` tests track client-specific differences separately. [Table tests](https://www.caniemail.com/features/html-table/) · [Blockquote tests](https://www.caniemail.com/features/html-blockquote/)

| Content | HTML read and emitted | Plain-text result |
| --- | --- | --- |
| Paragraphs and headings | `p`, `div`, `br`, `hr`, `h1`–`h6` | Text with block or line breaks and horizontal separators. |
| Inline formatting and code | `strong`, `em`, `s`, `u`, `sub`, `sup`, `pre`, `code`. Input aliases such as `b`, `i` and `del` normalize to their canonical tags. | Readable text with preformatted whitespace retained. |
| Lists and quotations | `ul`, `ol`, `li`, `blockquote`. Supports ordered-list `start` and a safe HTTP(S) or `mid:` quotation source in `cite`. | List markers, numbering and nested `>` quote prefixes. |
| Links and images | `a[href]` for HTTP(S), `mailto:` and `tel:`. `img` supports HTTP(S) or `cid:` sources, alt text and pixel or percentage dimensions. | Link text and destination, image alt text or an image placeholder. |
| Data and layout tables | `table`, `caption`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`. Preserves nested tables, supported `scope`, `rowspan`, `colspan` and presentation roles. | Data rows use cell separators. Presentation cells read in source order. |

Selected inline styles become semantic emphasis, alignment or dimensions. Stylesheets, scripts and arbitrary CSS are omitted. For newsletter columns and merged data cells, see the [table example](#data-tables-and-newsletter-layouts). [HTML standard](https://html.spec.whatwg.org/multipage/) · [Gmail CSS support](https://developers.google.com/workspace/gmail/design/css)

### Reply history and threading

A `blockquote` node can carry `attributes.replyHistory: true` when its origin is known. `quoteMailBody` sets that hint. The HTML importer recognizes explicit mail-client evidence such as a Gmail wrapper, a mail-client `type="cite"` blockquote or an Outlook reply divider. A bare HTML blockquote carries no such evidence. The renderer writes `<blockquote type="cite">` for known history and a plain `<blockquote>` for an authored quotation. This preserves the distinction on reimport. The marker is a mail convention. An HTML signature uses `div.moz-signature`. Receiving apps decide whether to hide a signature or collapse a quote. Automatic handling of foreign signatures in Apple Mail and Thunderbird has not been verified. [Archived mail-client citation](https://lists.llvm.org/pipermail/llvm-dev/attachments/20190731/c490a75e/attachment.html)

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

A target is a claim in a message. Callers resolve it against their authorized contacts and the trusted origin of the article. The same numeric Zammad ID can identify different users on different installations. The renderer emits mailbox mentions as links. For a native mention, Microsoft Graph’s beta draft API accepts a separate `mentions` collection. Recipients, permissions and notification delivery remain the caller's responsibility. [Graph draft mentions](https://learn.microsoft.com/en-us/graph/api/user-post-messages?view=graph-rest-beta) When displaying a different MIME alternative, use that alternative's own offsets.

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
