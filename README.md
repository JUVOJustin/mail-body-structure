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

| Client | What the parser recognizes | HTML output flavor |
| --- | --- | --- |
| Gmail | Quoted replies, signatures, linked @mentions | `gmail` |
| Outlook | Reply and forward dividers, signatures, @mentions | `microsoft` |
| Apple Mail | HTML quotes, iOS Mail signatures | `portable` (default) |
| Thunderbird | Quoted replies and signatures | `portable` (default) |
| Zammad | User mentions in ticket messages | `portable` (default) |

All HTML flavors use the same tags for content, including `<strong>`, `<em>`, `<a>`, `<img>` and `<table>`. The flavor controls how replies and signatures are marked. [Supported HTML](docs/reference.md#supported-html-syntax) · [Client sources](docs/reference.md#email-client-features) · [API reference](docs/reference.md)
