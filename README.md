# mail-body-structure

Find what someone wrote in an email. Quote it in a reply, with the old signature left out.

- **Split a message** into new text, earlier replies and signatures.
- **Recognize unmarked signatures** from a closing, name and contact details. Pass the sender’s email to recognize a card without a closing.
- **Read the layout** of what the other rules leave as new text, to find the remaining contact cards and company footers. It hides a row only when the same mailbox already showed it in the signature of an earlier message, and only between the sign-off or the sender's name and the last contact, address, notice, logo or rule. A line that someone typed above or below a card stays visible, unless it is itself a contact, an address or a notice directly below the card; the [known limits](docs/reference.md#known-limits) list the cases.
- **Keep formatting** such as bold, italic, lists, links, inline images and tables.
- **Flag misleading links** when a visible web address points to another host. Keep the link by default or remove its target.
- **Find @mentions** in Gmail, Outlook and Zammad messages.
- **Convert a body** from plain text, HTML or Markdown to HTML or plain text.
- **Store received mail as Markdown**, without layout tables, tracking pixels or broken inline images.
- **Mark the sections in the text** for a display or a model prompt, and strip the marks again.

```sh
npm install mail-body-structure
```

## Check links

```ts
import { inspectMailLink } from "mail-body-structure";
import { parseMailBody } from "mail-body-structure/body";

inspectMailLink("shop.example", "https://other.example/");
// { reason: "host-mismatch", displayedHost: "shop.example", targetHost: "other.example" }

const input = {
  format: "html",
  value: '<a href="https://other.example/">shop.example</a>',
} as const;
parseMailBody(input); // The link keeps href and gains attributes.linkWarning.
parseMailBody(input, { suspiciousLinks: "remove" }); // Keep the label without href.
```

[Link warnings and Markdown options](docs/markdown.md#link-warnings) work offline. A different host can also mean legitimate tracking or mail protection.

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
| `"position"` | Legal notices, address blocks, logos and rules between a card and the history, which only their position attributes to the card, together with a slogan or campaign line that stands above a later notice, logo or rule. | Hidden |
| `"sender"` | Only a matching mailbox identifies the card. | Shown |
| `"layout"` | The layout suggests a signature. Its rows were not shown before, they stand below the last contact of a card or of a delimited signature where a line can be typed, such as a slogan, a campaign line or a one-row address in a paragraph of its own, or the sender may be sending known details as an answer. A display can fold them. | Shown |
| `"recurring"` | Another mail of the same sender ends with the same block, it holds signature elements and it is tied to the sender, not to somebody whose card the sender passes on. It stays `recurring` in every mail unless an earlier mail showed the same rows in a signature that another rule found. More likely a signature than `layout`, but still inferred: a display can fold it. | Shown |

`keepsAuthoredText(evidence)` returns `true` for `sender`, `layout` and `recurring`. If your code checks `signatureEvidence === "sender"` to keep a signature visible, replace the check with `keepsAuthoredText`; otherwise it drops `layout` and `recurring` rows that nobody has seen yet. Pass `layout: false` in the context to switch the layout pass and the recurrence pass off.

## Read the mails in the history

Every `quote` section carries the mails that it quotes as `quoted`: one entry per mail with its header fields, its own message and signature sections, and the mails that it quotes in turn. The sections of the message stay as they are.

```ts
import { parseEmailBody } from "mail-body-structure";

const body = [
  "Thanks, Friday it is.",
  "",
  "On Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:",
  "> Is Friday fine?",
  ">",
  "> -- ",
  "> Pip Ward",
].join("\n");

const [, history] = parseEmailBody(body).children;
const [mail] = history.quoted ?? [];

mail.header?.from; // { name: "Pip Ward", mailbox: "pip@harbor.example" }
mail.header?.date; // "Tue, 4 Mar 2025 at 09:12"
mail.children.map((part) => part.type); // ["message", "signature"]
```

All offsets address the one source string. History is split down to 8 levels and into at most 32 mails; `history: { maxDepth }` sets another depth, and `history: { nested: false }` returns the sections without the tree, as 0.7.0 did. Every mail's `value` repeats the text of the mails inside it, so the tree is many times the size of a long history: do not store it, store the body or the offsets. A section without `quoted`, such as history beyond those caps, has no tree: read its `value` as before. [Nested history](docs/reference.md#nested-history)

A message that forwards a mail keeps it in its `message` section, visible, and carries it as a quoted mail of `kind: "forward"`. The text above the mail is the author's note, and the forwarded mail's signatures and the history that it quotes are sections inside it, for your display to fold. Fold a signature inside a forwarded mail, also one without `signatureEvidence`, and do not hide it: the author passes it on as content.

```ts
const passedOn = [
  "Can you take this one?",
  "",
  "---------- Forwarded message ---------",
  "From: Pip Ward <pip.ward@harbor.example>",
  "Date: Tue, 4 Mar 2025 at 09:12",
  "Subject: Crane booking",
  "To: Ada Lind <ada.lind@quarry.example>",
  "",
  "Friday works for us.",
  "",
  "Kind regards",
  "Pip Ward",
  "Harbor Valves Ltd",
  "+49 40 555 0199",
].join("\n");

const [note] = parseEmailBody(passedOn).children;
const [forwarded] = note.quoted ?? [];

note.type; // "message"
forwarded.kind; // "forward"
passedOn.slice(note.start, forwarded.start); // "Can you take this one?\n\n"
forwarded.children.map((part) => part.type); // ["message", "signature"]
```

Quoted mails also count as evidence. A block that ends the message and a mail that it quotes from its own sender is a `recurring` signature, also without a thread; it stays visible, because a quoted mail alone never hides a row of the message. Inside history, a quoted mail is read with the mails that were shown before it: the earlier messages of the thread when it copies one of them (`messageId` names it), and otherwise the older mails of the same body. A row is hidden there only when an older mail of the same mailbox showed it in a signature, by the same rules as between the messages of a thread. `history: { evidence: false }` reads the message as 0.7.0 does and every quoted mail on its own. [Quoted mails as evidence](docs/reference.md#quoted-mails-as-evidence)

## Mark the sections in the text

`annotateMailBody` writes parsed sections into the body as CommonMark directives. `stripMailAnnotations` returns the body exactly.

```ts
import {
  annotateMailBody,
  parseEmailBody,
  stripMailAnnotations,
} from "mail-body-structure";

const body = "Approved.\n-- \nHarbor desk";
const annotated = annotateMailBody(body, parseEmailBody(body).children);
// "Approved.\n:::signature\n-- \nHarbor desk\n:::"

stripMailAnnotations(annotated) === body; // true
```

Message text stays bare. History becomes a `history` block and a signature a `signature` block, with `{evidence="layout"}` when it carries evidence. Since 0.8.0 each quoted mail is a `mail{from="…"}` block inside its `history` block, with its own `signature` and `history` blocks inside, and a block inside another has one colon less than its parent; a forwarded mail is a `mail{from="…" kind="forward"}` block below the note that introduces it. `{ nested: false }` writes one flat `history` block and bare message text as before. The text inside is unchanged, and each fence is longer than any run of colons that starts a body line. `{ omitHidden: true }` leaves out history and hidden signatures and keeps forwarded mails whole; that text strips to the authored text only. The annotations are a snapshot of one parse for display or a prompt: store the body and its `structure`, not the annotated text. [Annotated text](docs/reference.md#annotated-text)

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

## Store received mail as Markdown

The `/markdown` entry point converts a received HTML or plain-text body to Markdown with [mdream](https://github.com/harlan-zw/mdream). Layout tables become paragraphs, tracking pixels disappear, `cid:` images point where your app serves the attachment, and addresses written as text stay links.

```ts
import {
  htmlMailMarkdown,
  textMailMarkdown,
} from "mail-body-structure/markdown";

htmlMailMarkdown(
  '<table><tr><td><b>Kit Moss</b><br>kit_moss@dock.example</td></tr></table><img src="cid:plan@example.test" alt="Plan">',
  { contentImage: (id) => attachmentUrls.get(id) }
);
// "**Kit Moss**  \nkit_moss@dock.example\n\n![Plan](/files/7)"

textMailMarkdown("Ready.\n> *quoted*"); // "Ready.\n\n> \\*quoted\\*"
```

Invalid HTML, megabyte bodies and deep nesting convert in linear time without throwing. Every rule is an exported mdream plugin or step and can be switched off, for example `{ layoutBlocks: false }`. Pass more mdream plugins as `plugins` and overrides as `tagOverrides`; link pills, mention cards and similar display belong there or in your renderer. Transfer stored client markup to the Markdown with `alignMailStructure`. [Rules, client results and limits](docs/markdown.md)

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
