import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseHtmlMailBody, renderMailBody } from "../../dist/body.js";
import { isSignatureElement } from "../../dist/html.js";
import {
  comparable,
  createMailThreads,
  parseEmailBody,
} from "../../dist/index.js";

const normalizeLine = (line: string) =>
  line.replaceAll(/!\[[^\]]*\]\([^)]*\)/gu, "#picture");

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

  test("a footer image keeps its answer when canSplit is asked in the same call", () => {
    const source =
      "Please review.\n\nKind regards\nAda Lind\nQuarry Tools\n![logo](https://files.example/logo.png)";

    const kindsFor = (image: boolean) =>
      parseEmailBody(source, {
        canSplit: (lines, kinds) => {
          assert.equal(lines.length, 6);
          assert.equal(kinds.length, 6);

          return true;
        },
        isFooterImage: (line) => image && line.startsWith("![logo]"),
      });

    for (const { children } of [kindsFor(true), kindsFor(false)]) {
      assert.equal(children.map(({ value }) => value).join(""), source);
    }

    assert.deepEqual(kindsFor(false).children, parseEmailBody(source).children);
  });

  test("normalizeLine reaches the comparison of a quoted copy and keeps offsets", () => {
    const reply = [
      "Fine.",
      "From: Ada <ada@quarry.example>",
      "Sent: Friday",
      "The first draft: ![image001.png](/files/2)",
      "Labels follow.",
      "Approval is open.",
    ].join("\r\n");

    const messages = [
      {
        author: "Ada",
        body: "The first draft: ![image1.png](/files/1)\nLabels follow.\nApproval is open.",
        from: "ada@quarry.example",
        id: "sent",
      },
      { author: "Pip", body: reply, from: "pip@harbor.example", id: "reply" },
    ];

    const parsed = parseEmailBody(reply, {
      thread: createMailThreads(
        messages.map((message) => ({ ...message, normalizeLine }))
      ).get("reply"),
    });

    assert.deepEqual(
      parsed.children.map(({ type }) => type),
      ["message", "quote"]
    );
    assert.equal(parsed.children[1].value, reply.slice(7));

    const distinct = parseEmailBody(reply, {
      thread: createMailThreads(messages).get("reply"),
    });

    assert.ok(
      distinct.children.some(
        ({ type, value }) => type === "message" && value.includes("image001")
      )
    );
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
