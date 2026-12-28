import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseHtmlMailBody, renderMailBody } from "../../dist/body.js";
import { isSignatureElement } from "../../dist/html.js";
import {
  comparable,
  createMailThreads,
  parseEmailBody,
} from "../../dist/index.js";

describe("JS callback boundaries across Wasm", () => {
  test("renderElement supports replacement, renderChildren, and renderDefault fallback", () => {
    const doc = parseHtmlMailBody(
      '<p><img src="https://files.example/a.png" alt="Logo" width="100"></p><div class="moz-signature"><p>Desk</p></div>'
    );

    const out = renderMailBody(doc, {
      format: "markdown",
      renderElement: (element, { renderChildren, renderDefault }) => {
        if (element.tag === "img") {
          return `![${element.attributes?.alt}](${element.attributes?.src} "w=${element.attributes?.width}")`;
        }

        if (element.tag === "signature") {
          return `[SIG:${renderChildren()}]`;
        }

        if (element.tag === "p") {
          return renderDefault();
        }
      },
    });

    assert.equal(
      out,
      '![Logo](https://files.example/a.png "w=100")\n\n[SIG:Desk]'
    );
  });

  test("parseEmailBody honors canSplit veto, isFooterImage, contactExtensionEnd, and refineQuotedFooter", () => {
    const seen: string[] = [];
    const logo = "![logo](https://files.example/logo.png)";

    const source = [
      "Please review.",
      "",
      "Kind regards",
      "Ada Lind",
      "Quarry Tools GmbH",
      "+49 211 555 0147",
      "ada@quarry.example",
      logo,
    ].join("\n");

    const vetoed = parseEmailBody(source, {
      canSplit: (lines, kinds) => {
        seen.push(`canSplit:${lines.length}:${kinds.length}`);

        return false;
      },
      isFooterImage: (line) => {
        seen.push(`img:${line === logo}`);

        return line === logo;
      },
    });

    assert.ok(seen.some((entry) => entry.startsWith("canSplit:")));
    assert.deepEqual(
      vetoed.children.map((section) => section.type),
      ["message"]
    );

    let extendedCalled = false;

    const extended = parseEmailBody(
      [
        "Thanks.",
        "",
        "Kind regards",
        "Ada Lind",
        "Quarry Tools GmbH",
        "+49 211 555 0147",
        "ada@quarry.example",
        "",
        "Extra footer line",
      ].join("\n"),
      {
        contactExtensionEnd: (lines, start) => {
          extendedCalled = true;

          return Math.min(lines.length, start + 1);
        },
      }
    );

    assert.equal(extendedCalled, true);
    assert.ok(
      extended.children.some((section) => section.type === "signature")
    );

    const replyBody = [
      "Reply.",
      "",
      "From: Pip <pip@harbor.example>",
      "Sent: Tuesday, March 4, 2025 9:12 AM",
      "To: Ada <ada@quarry.example>",
      "Subject: Crane",
      "",
      "Earlier text.",
      "",
      "Unmatched trailing notice line.",
    ].join("\n");

    const threads = createMailThreads([
      {
        author: "Pip",
        body: "Earlier text.",
        from: "pip@harbor.example",
        id: "1",
      },
      {
        author: "Ada",
        body: replyBody,
        from: "ada@quarry.example",
        id: "2",
      },
    ]);

    let refined = false;
    const thread = threads.get("2");
    assert.ok(thread);

    parseEmailBody(replyBody, {
      refineQuotedFooter: (_lines, _kinds, _start, passedThread) => {
        refined = passedThread === thread;
      },
      thread,
    });

    assert.equal(refined, true);
  });

  test("normalizeLine and isSignatureElement invoke caller callbacks", () => {
    assert.equal(
      comparable("IMG-123", (line) => line.replace(/\d+/u, "N")),
      "img-n"
    );

    const threads = createMailThreads([
      {
        author: "Ada",
        body: "Hi\n\nIMG-1",
        from: "ada@quarry.example",
        id: "a",
        normalizeLine: (line) => line.replace(/IMG-\d+/u, "normalized-token"),
      },
      {
        author: "Ada",
        body: "Second\n\nIMG-2",
        from: "ada@quarry.example",
        id: "b",
        normalizeLine: (line) => line.replace(/IMG-\d+/u, "normalized-token"),
      },
    ]);

    assert.equal(threads.get("a")?.index.lines[0]?.[1], "normalized-token");
    assert.equal(threads.get("b")?.index.lines[1]?.[1], "normalized-token");

    const queried: string[] = [];

    const hit = isSignatureElement((name) => {
      queried.push(name);

      return name === "id" ? "Signature" : null;
    });

    assert.equal(hit, true);
    assert.deepEqual(queried, ["class", "id", "data-smartmail"]);
  });
});
