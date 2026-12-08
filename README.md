# mail-body-structure

Find what someone wrote in an email. Quote it in a reply, with the old signature left out.

- **Split a message** into new text, earlier replies and signatures.
- **Recognize unmarked signatures** from a closing, name and contact details. Pass the sender’s email to recognize a card without a closing.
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

Use the `/body` entry point to parse a message, select the text to quote and render a reply.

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

renderMailBody(quote); // <blockquote type="cite"><p>Approved.</p></blockquote>
renderMailBody(quote, { format: "text" }); // "> Approved."
```

## Email client features

The parser reads the markers left by the app that wrote the message.

| Incoming mail | What the parser recognizes |
| --- | --- |
| Gmail | Reply history, signatures and linked @mentions |
| Outlook | Reply and forward dividers, signatures and linked @mentions |
| Apple Mail | Cited replies, recognized attribution lines and the iPhone signature marker |
| Thunderbird | Cited replies and signatures in HTML mail |
| iCloud.com | Standard HTML quotations and recognizable text signatures |
| Zammad | User mentions in ticket messages |

One reply body serves all recipients. Choose HTML or plain text when rendering.

| Feature | HTML output | Plain-text output |
| --- | --- | --- |
| Earlier email | `<blockquote type="cite">` | Lines prefixed with `>` |
| Authored quotation | `<blockquote>` | Lines prefixed with `>` |
| Signature | `<div class="moz-signature">` | Two hyphens and a space on their own line |
| Mailbox mention | A linked name | Name and email address |
| Tables and inline images | Table cells and sized images | Readable rows and image descriptions |

Clients decide what to collapse when displaying a message or composing a reply. Native mention notifications depend on the sending service. [Client evidence and limits](docs/reference.md#tested-client-cases) · [Supported HTML](docs/reference.md#supported-html-syntax)
