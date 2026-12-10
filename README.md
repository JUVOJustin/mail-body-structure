# mail-body-structure

Find what someone wrote in an email. Quote it in a reply, with the old signature left out.

- **Split a message** into new text, earlier replies and signatures.
- **Recognize unmarked signatures** from a closing, name and contact details. Pass the sender’s email to recognize a card without a closing.
- **Read the layout** of what the other rules leave as new text, to find the remaining contact cards and company footers. It hides a row only when the same mailbox already showed it in the signature of an earlier message.
- **Keep formatting** such as bold, italic, lists, links, inline images and tables.
- **Find @mentions** in Gmail, Outlook and Zammad messages.
- **Convert a body** from plain text, HTML or Markdown to HTML or plain text.

```sh
npm install mail-body-structure
```

## Read the new text

```ts
import { keepsAuthoredText, parseEmailBody } from "mail-body-structure";

const { children } = parseEmailBody("Approved.\n-- \nHarbor desk");
const newText = children
  .filter(
    (part) =>
      part.type === "message" ||
      (part.type === "signature" && keepsAuthoredText(part.signatureEvidence))
  )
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

Both parsers accept an optional context as their second argument:

```ts
const context = { from: "robin@example.org", thread: threads.get(messageId) };
const document = parseMailBody({ format: "html", value: html }, context);
```

Use `from` on its own for a single message. For a conversation, build `threads` once with `createMailThreads(messages)`, in chronological order and with the `from` mailbox of each message. If you pass a `structure` when you parse a message, also pass it on that message to `createMailThreads`. Otherwise a row that client markup hid in an earlier message can count as shown, and the layout pass hides it. Without a thread, the layout pass hides nothing. A card matched only by mailbox carries `signatureEvidence: "sender"` and stays in the default reply quote.

`signatureEvidence` says how certain a signature is:

| Value | Meaning | Authored text |
| --- | --- | --- |
| none | A delimiter, client markup, the card's own contact details or the conversation confirms the signature. | Hidden |
| `"position"` | Template paragraphs between a card and the history, which only their position attributes to the card. | Hidden |
| `"sender"` | Only a matching mailbox identifies the card. | Shown |
| `"layout"` | The layout suggests a signature. Its rows were not shown before, or the sender may be sending known details as an answer. A display can fold them. | Shown |

`keepsAuthoredText(evidence)` returns `true` for `sender` and `layout`. If your code checks `signatureEvidence === "sender"` to keep a signature visible, replace the check with `keepsAuthoredText`; otherwise it drops `layout` rows that nobody has seen yet. Pass `layout: false` in the context to switch the layout pass off.

## Keep the client markup with stored text

HTML marks history, forwards and signatures independently of language. If you store text instead of HTML, store that evidence with it:

```ts
import { alignMailStructure, parseEmailBody } from "mail-body-structure";
import { htmlMailStructure } from "mail-body-structure/html";

const { text, structure } = htmlMailStructure(html, { subject });
// Store `text` and `structure`, or transfer it to the text you store:
const stored = alignMailStructure(structure, text, plainAlternative);

parseEmailBody(plainAlternative, { structure: stored });
```

The structure is a small JSON value with line ranges and the client marker behind each one. It applies only to the exact text it was made for. See [client markup evidence](docs/reference.md#client-markup-evidence).

## Email client features

The parser reads the markers left by the app that wrote the message. Client markup identifies history in any language, and forwarded messages stay visible.

| Incoming mail | What the parser recognizes |
| --- | --- |
| Gmail | Reply history and its attribution block, forwards, signatures and linked @mentions |
| Outlook | Reply and forward headers from Outlook on the web and classic Outlook, signatures and linked @mentions |
| Apple Mail | Cited replies, forwards, recognized attribution lines and the iPhone signature marker |
| Thunderbird | Cited replies with their attribution block and signatures in HTML mail |
| Yahoo Mail and Proton Mail | Yahoo reply wrappers and Proton signature blocks |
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
