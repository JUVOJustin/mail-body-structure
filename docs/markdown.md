# Markdown from received mail

`mail-body-structure/markdown` converts a received body to Markdown for storage or display. It uses [mdream](https://github.com/harlan-zw/mdream) with a set of mail rules. Options control each conversion rule.

```ts
import {
  contentId,
  htmlMailMarkdown,
  textMailMarkdown,
} from "mail-body-structure/markdown";

// Content-ID of each inline MIME part → the URL your app serves it from.
const images = new Map([[contentId("<plan@example.test>"), "/files/7"]]);

htmlMailMarkdown(html, { contentImage: (id) => images.get(id) });
textMailMarkdown(text);
```

`textMailMarkdown(text, options?)` converts a plain-text body like an HTML mail of the same text. Blank lines separate paragraphs, other line breaks stay, lines starting with `>` become a quotation and Markdown punctuation stays text: it is escaped with a backslash, and `<` is written as `&lt;`. Runs of spaces and tabs collapse to one space, as in HTML, so indentation and the columns of a plain-text table are lost. Both functions take the same options and return trimmed Markdown.

## What the library guarantees

The library turns any received body into usable Markdown, and `parseMailBody({ format: "markdown" })` with `renderMailBody` turns that Markdown back into a usable mail. For any string, including invalid HTML:

- The conversion returns a string and does not throw. Markup is read the way a browser recovers from errors: an unterminated comment, `script` or `style` hides the rest, as it does on screen.
- Every word a reader sees in the mail reaches the Markdown, apart from what a rule leaves out on purpose: tracking pixels, hidden elements, preheader filler, images without a target and alt text, `head`, `style`, `script` and comments. The same words survive the way back to HTML and text.
- The Markdown holds no NUL or other invisible control characters and no lone surrogates, which UTF-8 storage cannot encode. Line breaks are `\n`.
- Lists and quotations nest at most `maxNesting` levels, so `parseMailBody` and `renderMailBody` read the Markdown back without reaching their nesting limit.
- Bodies of several megabytes, 10,000 nested elements, 1 MB lines and 50,000 images convert in linear time. The tests bound each case.

- Rendered by marked 18 with GFM on or off, the Markdown produces no script: no link or image target with the scheme `javascript:`, `vbscript:` or `data:`, no event-handler attribute and no element that Markdown and the rules' plain HTML do not write. Text from the mail stays text, also right after an address. The tests render generated hostile bodies with both settings to check this. The Markdown is written so that other CommonMark renderers, such as commonmark.js, markdown-it and micromark, read its links the same way: web addresses are explicit links and every `[` in text is escaped, so no link syntax depends on a renderer's autolink rules. The test suite does not run those renderers, so this is a design property for them, not a tested guarantee.

The library writes basic Markdown and GitHub Flavored Markdown (GFM) tables. What your interface makes of it belongs in your code, as a `plugins` entry or `tagOverrides` here, or in your Markdown renderer: link previews or pills, chips for phone numbers and mail addresses, mention cards, private attachment URLs and length limits for storage. `contentImage` is the one hook for your URLs; the library holds none.

Still sanitize the HTML your renderer makes, with an allowlist sanitizer such as DOMPurify or your framework's, and serve it under a Content Security Policy. This module controls the Markdown it writes, not your renderer's options, extensions or later versions, and stored Markdown can come from elsewhere.

If mdream throws, including in a plugin you pass, or the Markdown fails the final check described under Rules, the result is the body's text from `htmlToText` in `mail-body-structure/html`, escaped so that Markdown shows it as written. It keeps the words and line breaks, but not links, images, quotations or code. The conversion is synchronous; the tests found no input that hangs it, and a caller that needs a hard limit runs it in a worker.

## Tables

```ts
htmlMailMarkdown(html); // Auto-detect data tables.
htmlMailMarkdown(html, { tables: "flatten" }); // Paragraphs for every table.
htmlMailMarkdown(html, { tables: "preserve" }); // Native mdream handling for every table.
```

Auto mode evaluates each table separately, including reports inside newsletter layouts. It looks for a rectangular grid with column headers backed by column scope, a header section, repeated records or numeric values. A two-column bill with at least three plain item labels and amounts in the same currency gets an empty header so the first item stays a data row.

In Word HTML, fully bold labels in a single `thead` row can introduce a grid of repeated records even when Word uses `td`. Empty `o:p` elements are harmless and their visible text survives. Auto mode also recognizes adjacent Office report sections. Each needs a bold title ending in a private-use symbol, at least four bold field labels and plain values for at least three quarters of them. A label directly followed by another label keeps an empty value. Short lists, links and ordinary paragraphs stay outside these grids.

Empty cells keep their positions. A column containing only empty decorative spans or whitespace can disappear. Line breaks become spaces in column names and middle dots in values. Links and images use the usual conversion rules.

Presentation tables, irregular spans, complex cells, ambiguous headers and unsupported markup stay in reading order as paragraphs. Auto detection skips messages over 1,000,000 UTF-16 code units or 20,000 apparent opening tags to bound DOM work. It also defers to custom table tag overrides. Without an explicit `tables` option, `layoutBlocks: false` retains the previous behavior of passing all tables to mdream.

Multiline text in a plain `div` or `p` with inline `white-space: pre` can become a fenced code block. For `pre-wrap`, spacing must carry information. A monospace font alone needs both indentation and technical syntax. Links and rich content retain their normal handling. Set `preformattedLines: false` to skip this inference.

## Rules

| Option | Default | Export | What it does |
| --- | --- | --- | --- |
| `tables` | `"auto"` |  | Detect data tables, flatten all tables, or preserve all tables. |
| `layoutBlocks` | on | `layoutBlockOverrides` | Definition lists, addresses, details and summaries become paragraphs. The exported overrides also flatten all tables. |
| `inlineSpans` | on | `inlineSpanOverrides` | `u`, `ins`, `mark`, `sub` and `sup` keep their text without markup, which a Markdown renderer would print literally. |
| `trackingPixels` | on | `trackingPixelPlugin`, `isTrackingPixel` | Leaves out images that are 0 or 1 pixel wide or high, by attribute (`1`, `1px`) or inline style, and images hidden with inline `display:none` or `visibility:hidden`. |
| `imageAlt` | on | `imageAltPlugin` | Collapses whitespace in alt text. Outlook's generated descriptions contain a blank line, which ends a Markdown image. |
| `contentImage` | none | `contentImagePlugin`, `contentId` | Points each `cid:` image at the URL your callback returns for its Content-ID, decoded and without angle brackets. Without a URL the alt text stays as text; see Images without a target below. |
| `textAddresses` | on | `textAddresses` | Writes web addresses in text as explicit links, `<https://example.test/a_b>`, and keeps mail addresses unescaped, so a GFM renderer still links `ada_x@example.test`. Link text and code keep their form. Off, addresses are ordinary text that mdream escapes. |
| `preformattedLines` | on | `joinPreformattedLines` | Joins adjacent code blocks into one and collapses blank lines outside code. Outlook writes each line of a plain-text mail as its own `pre`. |
| `hiddenContent` | on | `hiddenContentPlugin`, `isHiddenElement` | Leaves out what a browser hides by inline style or attribute, such as a newsletter preheader: `display:none` and the `hidden` attribute hide all an element holds, unless an inline `display` shows a `hidden` element after all; `visibility:hidden` hides its text and images except in a descendant with `visibility:visible`. Content that only a stylesheet shows, such as a mobile-only block, is left out as well. |
| `fillerRuns` | on | `fillerRunPlugin`, `removeFillerRuns` | Leaves out runs of three or more invisible filler characters with only spaces between them, such as `&zwnj;&nbsp;&#847; &shy;` repeated in a preheader, from the text before mdream writes it, so Markdown escaping follows the text that remains. A run with a space becomes one space, unless a space stands beside it. Code, link targets and other attributes keep their characters. A single one, such as a zero-width non-joiner in a Persian word, a soft hyphen or a zero-width joiner in an emoji, stays. |
| `maxNesting` | `32` | `nestingLimitPlugin` | Lists and quotations nested deeper continue at that level; their text joins the deepest item. Deeper Markdown costs a parser more than linear time. |
| `clean` | `{ emptyLinks: true, emptyLinkText: true }` |  | mdream's cleanup rules, merged over the default: `{ urls: true }` keeps the other two rules. The default turns `#` links into their text and drops links without text or image, such as the link around a tracking pixel. |
| `plugins` | `[]` |  | More mdream plugins, run after the rules and before `unsafeTargetPlugin`. |
| `tagOverrides` | `{}` |  | More mdream tag overrides, applied after the rules' overrides, so `{ td: "span" }` or `{ u: { enter: "_", exit: "_" } }` replaces them. |

`imageAlt` also writes an image's alt text in `pre` and `code`, where Markdown cannot show an image.

### Images without a target

An image whose target is empty after the rules, such as a `cid:` image without a URL from `contentImage`, a `data:` image, an image with a script target or an `img` without `src`, becomes its alt text as text, escaped so that Markdown shows it as written, also at the start of a line, and with web addresses as text rather than links. An image in a link leaves the link with the alt text, so `<a href="https://x.example/"><img src="cid:logo" alt="Logo"></a>` becomes `[Logo](https://x.example/)`. Without alt text the image is left out, like a spacer GIF. `imageCaptions(source)` does this; the conversion always runs its `plugin` after `unsafeTargetPlugin` and its `restore` on the Markdown. An element that a tag override turns into an image keeps mdream's output.

Link and image targets with the scheme `javascript:`, `vbscript:` or `data:` are left out, whatever `clean` sets and also when a plugin, a tag override or `contentImage` writes one. `unsafeTargetPlugin` runs last and checks the `href` and `src` of every element, so a tag override such as `{ span: "img" }` cannot bring one in. It removes such a link target and keeps the link text, and empties such an image target and keeps the alt text. Every other target loses tab, CR and LF, which a browser removes from URLs as well, and has any other whitespace, control character, `<` and `>` percent-encoded, so a line break or `)` in a target cannot end the link and start Markdown of its own; `destinationTarget(target)` does this, also for the URL `contentImage` returns. `isUnsafeTarget(target)` reads the scheme as a browser does: it ignores whitespace and control characters, so `java\tscript:` counts, and it decodes character references up to four times, because mdream 2.2.1 leaves named references such as `&colon;` and `&Tab;` undecoded and `&amp;colon;` writes one. A target that a Markdown renderer would read differently is written with each `&` that starts a character reference escaped as `&amp;`, so `?a=1&amp;colon;b` renders as the link it was; `?a=1&b=2` stays as it is. `<` in text is written as `&lt;` by `textAngleBrackets`, so text after an address cannot become HTML when a GFM renderer links the address and takes its escaping backslash; code keeps `<` as typed.

Web addresses in text are written as explicit links by `textAddresses`, so the link and its end do not depend on a renderer's autolink rules and an address cannot hide link syntax such as `][x](javascript:…)` behind it. `https:`, `http:` and `ftp:` addresses become autolinks, `<https://example.test/x>`; a `www.` address becomes `[www.example.test](http://www.example.test)`, the target GFM gives it. An address ends where GFM ends it, before trailing `?!.,:;*_~'"`, an unmatched `)` and a trailing character reference, and also before `<`, `>`, `"`, an unmatched `]` and any punctuation outside ASCII, such as typographic quotes, guillemets, dashes and CJK and full-width punctuation like `。`, `，`, `、`, `）` and `】`. An address with such a character in its path, rather than percent-encoded, links only up to it. So Outlook's plain-text `Text <https://example.test/x>` becomes `Text &lt;<https://example.test/x>>`, a link with the brackets as visible text, and `„https://example.test/x“` links without the closing quote. Mail addresses stay as written, because GFM ends them before `&lt;` and `>` and they hold no Markdown syntax.

A plugin or tag override that writes Markdown text itself, rather than attributes, can still write anything, so the finished Markdown goes through `isSafeMarkdown(markdown)` last. It reads the Markdown with marked, with GFM on and off, and accepts only safe link and image targets and raw HTML from a short allowlist of elements and attributes without unsafe targets. It rejects `html`, `head` and `body` tags, which an HTML fragment parser drops with their attributes, and Markdown that marked cannot read, such as thousands of nested quotation markers. Markdown that fails it is replaced by the plain-text fallback. The check takes about half the conversion time.

The rules mark their text with two private-use characters, U+E000 to U+F8FF, that the body does not hold, as characters or as numeric character references. A body that holds every pair falls back to plain text.

The input and the Markdown lose NUL and the other C0 and DEL control characters except tab and line feed, also when a character reference such as `&#1;` writes one. Lone surrogates become U+FFFD, and CRLF and CR become LF, as an HTML parser does.

`plugins`, `tagOverrides` and `clean` use mdream's plugin API at the version this package pins, `@mdream/js` 2.2.1. It brings `cac` and `pathe` as runtime dependencies, for its command-line tool; the conversion does not use them. A plugin written against it can break when this package moves to a new mdream major version, and such a move is a breaking change of this package.

`mso-hide:all` is not treated as hidden: it hides content from Outlook only, and Outlook's own copy sits in a conditional comment that the conversion drops. Conditional comments, `head`, `style`, `script` and `title` never reach the Markdown.

To build your own conversion, pass the exports to mdream's `htmlToMarkdown`, restore the text addresses and angle brackets afterwards and check the result:

```ts
import { htmlToMarkdown } from "@mdream/js";
import {
  hiddenContentPlugin,
  fillerRunPlugin,
  imageCaptions,
  joinPreformattedLines,
  layoutBlockOverrides,
  isSafeMarkdown,
  nestingLimitPlugin,
  textAddresses,
  textAngleBrackets,
  trackingPixelPlugin,
  unsafeTargetPlugin,
} from "mail-body-structure/markdown";

const addresses = textAddresses(html); // one per conversion
const angles = textAngleBrackets(html); // one per conversion
const captions = imageCaptions(html); // one per conversion
const markdown = joinPreformattedLines(
  angles.restore(
    captions.restore(
      addresses.restore(
        htmlToMarkdown(html, {
          plugins: [
            nestingLimitPlugin(32),
            hiddenContentPlugin(html),
            trackingPixelPlugin(),
            addresses.plugin, // before other plugins that change text
            fillerRunPlugin(),
            unsafeTargetPlugin(),
            captions.plugin,
            angles.plugin,
          ],
          tagOverrides: layoutBlockOverrides,
        })
      )
    )
  )
);

if (!isSafeMarkdown(markdown)) {
  // Store escaped plain text instead.
}
```

mdream's `clean.url` hook does not see every target, so `htmlMailMarkdown` also applies `destinationTarget` there and escapes `&` before character references; a conversion of your own that writes `&` in targets needs the same.

## Mail clients

| Input | Result |
| --- | --- |
| Outlook `p.MsoNormal`, `<o:p>`, `&nbsp;` paragraphs | Plain paragraphs. Empty paragraphs disappear and never leave more than one blank line. |
| Outlook signature tables and nested newsletter tables | Paragraphs in source order. Links, emphasis, headings and images inside stay. |
| Outlook `<!--[if mso]>` VML buttons | Left out with the comment; the `<!--[if !mso]><!-->` HTML fallback appears once. |
| Outlook plain text as one `pre` per line | One code block that keeps the columns. |
| Outlook reply header | Bold labels with one line each. |
| Gmail `gmail_signature` and `gmail_quote` | The `-- ` prefix becomes an escaped `\--` line, the signature its own paragraphs and the quote a `>` quotation. The attribution line stays above it. |
| Apple Mail `blockquote type="cite"` | Nested `>` quotations. |
| `<br><br>` | A paragraph break; longer runs collapse. |
| Lists, headings, bold, italic, strike-through | Their Markdown, including nested lists and `ol start`. |
| `mailto:`, `tel:` and links that show their target | Markdown links. |
| `data:` images | The bytes are dropped; the alt text stays as text, and a spacer without alt text disappears. |
| A `blockquote` inside a layout table | A quotation. |

## Limits

- **Gmail writes one `div` per line.** Each becomes a paragraph, so consecutive lines get a blank line between them. Text and order stay; only the spacing differs.
- **Complex tables lose their grid.** GFM supports a single header row and no merged cells. Auto mode prefers paragraphs when the mapping is unclear.
- **Named filler references stay literal.** mdream 2.2.1 does not decode `&zwnj;`, `&zwj;` or `&ensp;`, so a single one appears as the reference, which a Markdown renderer decodes; numeric references such as `&#8204;` are decoded. `fillerRuns` removes runs of them in either form.
- **A left-out image between two words** leaves a space: `A<img width="1">B` becomes `A B`.
- **Filler split by tags stays.** `fillerRuns` reads one text node at a time, so a run broken up by inline elements, as in `&zwnj;<span>&zwnj;</span>&zwnj;`, keeps its characters.
- **A hidden block that shows part of itself keeps empty markers.** When an inline style in the mail shows an element again with `visibility:visible` or `initial`, a `visibility:hidden` element loses its text and images but its lists, headings and quotations still write their empty markers, such as `-`. Without such a style the hidden element is left out whole.
- **`<` in text is stored as `&lt;`.** `Name <ada@example.test>` becomes `Name &lt;ada@example.test>` and `Text <https://example.test/x>` becomes `Text &lt;<https://example.test/x>>`; a renderer shows the brackets and links the address. Tools that read the Markdown as plain text see the reference and the autolink brackets.
- **A `|` in an address splits a table cell.** With `tables: "preserve"`, a web address with `|` in a table cell is cut there, as GFM splits cells before it reads links.
- **Targets can change in their spelling.** A target with spaces, line breaks, `<` or `>` is stored percent-encoded or without its line breaks, as a browser would request it.
- **Error recovery follows the browser, not the author.** A quote that never closes swallows the markup up to the next quote, and an attribute value that never ends drops the rest of the body. Misnested inline tags such as `<b>a<i>b</b>c</i>` keep their words but can lose emphasis.
- **A `<base href>` resolves relative links and images** against it, as a mail client that honours it would.
- **Nesting past the limit flattens.** Below `maxNesting`, nested items and quotations keep their blocks; deeper ones join one line. Without `layoutBlocks`, tables nested more than about 250 levels lose their text in mdream.
- **Plain-text columns collapse.** `textMailMarkdown` reads spaces as HTML does, so a table aligned with spaces or tabs loses its columns and indented lines lose their indentation. The words and line breaks stay.
- **The fallback is plain text.** It keeps words and line breaks, not formatting; paragraph breaks can become line breaks. It is also used when a plugin or tag override writes Markdown that `isSafeMarkdown` rejects, such as an event-handler attribute.
- **Hand-written Markdown** with more than 255 element levels, such as deeply indented lists, continues at that level in `parseMailBody`, and its text joins the deepest item. Indentation alone costs marked more than linear time: a thousand indented list levels take seconds and a few thousand exhaust its memory, so parse untrusted hand-written Markdown in a worker with limits. Markdown from this module stays within `maxNesting`.
- **Signature delimiters** are escaped as `\--` followed by a hard break, so a renderer shows the two hyphens instead of a list or rule. The trailing space is lost, and `parseMailBody({ format: "markdown" })` does not read that line as a `-- ` delimiter. Parse the original HTML or text to find signatures.

## Proposed rules

These are not implemented. Each would be an option that is off by default.

| Option | Idea | Why not on by default |
| --- | --- | --- |
| `lineDivs` | Read Gmail's `div` per line as line breaks, with `<div><br></div>` as the paragraph break. | Other clients use `div` for paragraphs; it needs Gmail evidence such as `dir="ltr"` wrappers or a `gmail_*` class in the same body. |
| `decodeEntities` | Decode the HTML5 named entities mdream misses, and drop zero-width fillers. | Better fixed in mdream; dropping zero-width characters can join words in some scripts. |
| `signatureDelimiter` | Start a new paragraph at a `-- ` line and write it unescaped with its trailing space, which the Markdown parser reads as a delimiter. | It changes the stored Markdown of every signed mail; the alternative is to read `\--` with a hard break as a delimiter in the Markdown parser. |
| `redirectLinks` | Unwrap Outlook Safe Links and similar redirectors to their target. | It removes the recipient's protection and depends on vendor URL formats. |
| `trackingParameters` | Strip `utm_*` and similar parameters. | Available today as `clean: { urls: true }`; it changes link targets. |

## Link warnings

`inspectMailLink(label, href)` returns a warning or `undefined`. Pass the visible text after resolving inline formatting. The check compares a web address occupying the whole label with the target hostname. It normalizes case, international domain names, a trailing dot and one leading `www.`. Other subdomains remain distinct. It skips common filenames and labels like “Read more”.

- `host-mismatch` means the displayed host differs from the direct target.
- `redirect-target` means the hosts match but a query parameter such as `url`, `next` or `redirect` contains an absolute or protocol-relative URL on another host. The extra `redirectHost` is a hint. The check never contacts a server, follows redirects or establishes whether a site is safe.

`parseMailBody` marks HTML and Markdown anchors with `attributes.linkWarning`. Set `suspiciousLinks: "remove"` in the second argument to drop their `href` before rendering. `parseHtmlEmailBody` also lists detected warnings in `linkWarnings` alongside the text. Plain text has no separate link destination.

`htmlMailMarkdown` keeps the original Markdown convention by default. Pass `{ suspiciousLinks: "mark" }` to replace a flagged link's title with `"mail:host-mismatch"` or `"mail:redirect-target"`. For example, `[shop.example](https://other.example/ "mail:host-mismatch")`. Titles are untrusted hints. Recheck the label and target when displaying stored Markdown. With `"remove"`, the converter keeps the label and strips the conflicting target. It wraps URL labels in inline code where GFM would link them again.
