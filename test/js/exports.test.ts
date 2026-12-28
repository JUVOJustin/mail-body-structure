import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  parseHtmlMailBody,
  parseMailBody,
  parseMarkdownMailBody,
  parseTextMailBody,
  quoteMailBody,
  renderMailBody,
} from "../../dist/body.js";
import { parseHtmlMailBody as parseHtmlDirect } from "../../dist/body/html.js";
import { parseMarkdownMailBody as parseMarkdownDirect } from "../../dist/body/markdown.js";
import { parseTextMailBody as parseTextDirect } from "../../dist/body/text.js";
import {
  htmlMailBody,
  htmlMailStructure,
  htmlMailText,
  htmlToText,
  isSignatureElement,
  isTrailingSignature,
  parseHtmlEmailBody,
  plainMailText,
} from "../../dist/html.js";
import {
  alignMailStructure,
  annotateMailBody,
  authoredSections,
  cardObjection,
  compactMailText,
  comparable,
  createMailThreads,
  extendsEarlierLine,
  inspectMailLink,
  isForwardHeader,
  isMeetingLink,
  isMobileClientLine,
  keepsAuthoredText,
  markQuotedLegalFooter,
  markTextSignature,
  parseEmailBody,
  plainLine,
  quotedContentLines,
  readMailDirectives,
  rowObjection,
  signatureDelimiter,
  singleSignatureSeparator,
  startsWithHistory,
  stripMailAnnotations,
  withoutClosing,
  writeMailDirectives,
} from "../../dist/index.js";
import { mentionFromLink, mentionsInText } from "../../dist/mentions.js";

describe("public npm entry points and JS ABI contracts", () => {
  test("all seven entry points return expected values and JS types", () => {
    const doc = parseEmailBody("Ready.\n-- \nJuniper desk");
    assert.equal(doc.type, "document");
    assert.deepEqual(
      doc.children.map((section) => section.type),
      ["message", "signature"]
    );
    assert.equal(
      compactMailText("Ready.\n-- \nJuniper desk", doc.children),
      "Ready."
    );
    assert.equal(
      authoredSections("Ready.", parseEmailBody("Ready.").children).length,
      1
    );

    const annotated = annotateMailBody(
      "Ready.\n-- \nJuniper desk",
      doc.children
    );

    assert.equal(stripMailAnnotations(annotated), "Ready.\n-- \nJuniper desk");

    const directives = writeMailDirectives(
      "Ready.\n-- \nJuniper desk",
      doc.children
    );

    const restored = readMailDirectives(
      "Ready.\n-- \nJuniper desk",
      directives
    );

    assert.ok(restored);
    assert.equal(
      writeMailDirectives("Ready.\n-- \nJuniper desk", restored),
      directives
    );
    assert.equal(readMailDirectives("Ready.", "bad"), undefined);

    assert.equal(isMobileClientLine("Sent from my iPhone"), true);
    assert.equal(isMeetingLink("https://us02web.zoom.us/j/8551234"), true);
    assert.equal(keepsAuthoredText("layout"), true);
    assert.equal(keepsAuthoredText("position"), false);
    assert.equal(signatureDelimiter.test("-- "), true);
    assert.equal(signatureDelimiter.test("Hello"), false);
    assert.equal(singleSignatureSeparator("-- \n-- \nAda"), "-- \nAda");
    assert.equal(
      startsWithHistory("On Tue, 4 Mar 2025, Ada wrote:\n> Hi"),
      true
    );
    assert.equal(plainLine("> **Hello**"), "Hello");
    assert.equal(comparable("  Hello  "), "hello");
    assert.deepEqual(quotedContentLines("> One\n> Two"), ["One", "Two"]);
    assert.equal(withoutClosing("Thanks.\n\nKind regards\nAda"), "Thanks.");
    assert.equal(markTextSignature("Hi.\nAda", "Ada"), "Hi.\n-- \nAda");
    assert.equal(rowObjection("Can you reply?"), "question");
    assert.equal(cardObjection(["Can you reply?"], [], false), "question");
    assert.equal(
      inspectMailLink("portal.example", "https://other.test/")?.reason,
      "host-mismatch"
    );
    assert.equal(
      inspectMailLink("bücher.example", "https://xn--bcher-kva.example"),
      undefined
    );
  });

  test("mentions and HTML entry points preserve reference identity and offsets", () => {
    assert.deepEqual(mentionFromLink("@Robin", "mailto:robin@example.test"), {
      address: "robin@example.test",
      kind: "mailbox",
    });
    assert.equal(mentionsInText("@Jo<mailto:jo@example.test>").length, 1);

    const html =
      '<p>Hello <a href="mailto:sam@example.test">@Sam</a></p><div class="moz-signature">Desk</div>';

    const parsed = parseHtmlEmailBody(html);
    assert.deepEqual(
      parsed.document.children.map((section) => section.type),
      ["message", "signature"]
    );
    assert.equal(parsed.document.mentions, parsed.mentions);
    assert.equal(htmlToText("<p>A</p><p>B</p>"), "A\nB");
    assert.ok(htmlMailText(html).includes("-- \nDesk"));
    assert.equal(htmlMailBody(html).mentions.length, 1);
    assert.equal(plainMailText("Hello\nDesk", html), "Hello\n-- \nDesk");

    const structured = htmlMailStructure(html);
    assert.equal(structured.structure.version, 1);
    assert.ok(
      alignMailStructure(structured.structure, structured.text, structured.text)
    );
    assert.equal(isTrailingSignature("   "), true);
    assert.equal(
      isSignatureElement((name) =>
        name === "class" ? "gmail_signature" : null
      ),
      true
    );
  });

  test("body entry points and error classes match contract", () => {
    const textDoc = parseTextMailBody("Ready.\n-- \nDesk");
    const htmlDoc = parseHtmlMailBody("<p><b>Ready</b></p>");
    const mdDoc = parseMarkdownMailBody("**Ready**");

    assert.deepEqual(textDoc, parseTextDirect("Ready.\n-- \nDesk"));
    assert.deepEqual(htmlDoc, parseHtmlDirect("<p><b>Ready</b></p>"));
    assert.deepEqual(mdDoc, parseMarkdownDirect("**Ready**"));
    assert.deepEqual(
      parseMailBody({ format: "markdown", value: "**Ready**" }),
      mdDoc
    );
    assert.equal(renderMailBody(htmlDoc, { format: "markdown" }), "**Ready**");
    assert.match(
      renderMailBody(quoteMailBody(mdDoc), { format: "text" }),
      /^> Ready/u
    );

    assert.throws(
      () =>
        parseMailBody(
          // SAFETY: exercising runtime rejection of an unsupported input format.
          JSON.parse('{"format":"rtf","value":"hi"}')
        ),
      TypeError
    );

    assert.throws(
      () =>
        writeMailDirectives("Ready.", [
          { end: 2, start: 0, type: "message", value: "Re" },
        ]),
      RangeError
    );

    assert.throws(
      () =>
        annotateMailBody("Ready.", [
          { end: 2, start: 0, type: "message", value: "Re" },
        ]),
      RangeError
    );
  });

  test("createMailThreads returns Map/Set structures and supports forward/footer helpers", () => {
    const card =
      "Kind regards\nAda Lind\nQuarry Tools\n+49 211 555 0147\nada@quarry.example";

    const threads = createMailThreads([
      {
        author: "Ada Lind",
        body: `First.\n\n-- \n${card}`,
        from: "ada@quarry.example",
        id: "m1",
      },
      {
        author: "Ada Lind",
        body: `Second.\n\n${card}`,
        from: "ada@quarry.example",
        id: "m2",
      },
    ]);

    assert.ok(threads instanceof Map);
    const second = threads.get("m2");
    assert.ok(second);
    assert.ok(second.index.lengths instanceof Set);
    assert.ok(second.index.occurrences instanceof Map);
    assert.ok(second.confirmedFooters instanceof Map);
    assert.equal(extendsEarlierLine(second, "First."), false);

    const kinds: ("message" | "quote" | "signature")[] = ["message", "message"];
    markQuotedLegalFooter(["First.", "Second."], kinds, 0, second);
    assert.equal(kinds.length, 2);

    const forwarded =
      "Note.\n\nFrom: Pip <pip@harbor.example>\nDate: Tue, 4 Mar 2025 09:12\nSubject: Fwd: Crane\nTo: Ada <ada@quarry.example>\n\nHi.";

    const quoted = parseEmailBody(forwarded).children[0]?.quoted?.[0];
    assert.ok(quoted);
    assert.equal(isForwardHeader(forwarded, quoted), true);

    assert.throws(
      () =>
        createMailThreads([
          { author: "A", body: "1", id: "dup" },
          { author: "A", body: "2", id: "dup" },
        ]),
      RangeError
    );
  });
});
