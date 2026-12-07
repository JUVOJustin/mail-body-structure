# mail-body-structure

Find what someone wrote in an email. Quote it in a reply, with the old signature left out.

- **Split a message** into new text, earlier replies and signatures.
- **Keep formatting** such as bold, italic, lists, links, inline images and tables.
- **Find @mentions** in Gmail, Outlook and Zammad messages.
- **Convert a body** from plain text, HTML or Markdown to HTML or plain text.

```sh
npm install mail-body-structure
```

## Read the new text

```ts
import { parseEmailBody } from "mail-body-structure";

const { children } = parseEmailBody("Approved.\n-- \nHarbor desk");
const newText = children
  .filter((part) => part.type === "message")
  .map((part) => part.value)
  .join("");
// "Approved.\n"
```

## Quote a message

The `/body` API is available on this branch. The published `0.2.0` package includes the section and mention parsers.

```ts
import {
  parseMailBody,
  quoteMailBody,
  renderMailBody,
} from "mail-body-structure/body";

const mail = parseMailBody({
  format: "text",
  value: "Approved.\n-- \nHarbor desk",
});
const quote = quoteMailBody(mail);

renderMailBody(quote); // "<blockquote><p>Approved.</p></blockquote>"
renderMailBody(quote, { format: "text" }); // "> Approved."
```

## Email client features

Parsing is automatic. Pick a flavor when rendering a reply. For Apple Mail, the same quote gains a reply marker.

```ts
renderMailBody(quote, { flavor: "apple" });
// <blockquote type="cite"><p>Approved.</p></blockquote>
```

| Client | Incoming mail | Output flavor | Reply history in HTML | Current signature in HTML |
| --- | --- | --- | --- | --- |
| Gmail | Reply wrappers, signatures, linked @mentions | `gmail` | `<blockquote class="gmail_quote">` | `gmail_signature` class and `data-smartmail` marker |
| Outlook | Reply and forward dividers, signatures, @mentions | `microsoft` | `<blockquote>` | `id="Signature"` |
| Apple Mail (Mac, iPhone) | Cited replies and their attribution lines, iPhone signature marker | `apple` | `<blockquote type="cite">` | `id="AppleMailSignature"` (observed on iPhone) |
| iCloud Mail (web) | Standard HTML quotes and recognizable text signatures | `portable` | `<blockquote>` | `class="moz-signature"` |
| Thunderbird (desktop) | Cited replies, HTML and plain-text signatures in HTML mail | `portable` | `<blockquote>` | `class="moz-signature"` |
| Zammad | User mentions in ticket messages | `portable` | `<blockquote>` | `class="moz-signature"` |

Thunderbird itself adds `type="cite"` to reply quotes. Our portable output uses a regular blockquote. Proton Mail and Yahoo Mail also use their own wrappers. [Tested cases for Thunderbird, Proton, Yahoo and Fastmail](docs/reference.md#tested-client-cases)

Apple Mail and iCloud.com are different composers. Apple documents a plain-text signature setting for iCloud.com. Use portable HTML for webmail. An `@icloud.com` address alone doesn't identify the app that wrote the message. [Apple conventions and sources](docs/reference.md#apple-mail-and-icloudcom)

All flavors keep formatting, links, inline images and tables. Only known reply history gets a client-specific quote marker. For Apple and Outlook, the first signature outside a quote gets the ID. Plain-text output uses `>` for quoted lines and two hyphens plus a space for a signature. [Supported HTML](docs/reference.md#supported-html-syntax) · [API reference](docs/reference.md)
