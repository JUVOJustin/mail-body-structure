import { expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { parseHtmlEmailBody } from "../src/html.ts";
import { inspectMailLink } from "../src/index.ts";
import { htmlMailMarkdown } from "../src/markdown.ts";

const target = "https://portal.example.other.test/open?token=private";
const html = `<a href="${target}"><strong>portal</strong>.example</a>`;

const warning = {
  displayedHost: "portal.example",
  reason: "host-mismatch",
  targetHost: "portal.example.other.test",
};

test("a link retains the warning and formatting with or without the target", () => {
  const marked = htmlMailMarkdown(html, { suspiciousLinks: "mark" });
  expect(marked).toContain('"mail:host-mismatch"');
  expect(htmlMailMarkdown(html)).not.toContain("mail:host-mismatch");
  expect(parseHtmlEmailBody(html).linkWarnings).toEqual([warning]);

  for (const input of [
    { format: "html", value: html },
    { format: "markdown", value: marked },
    {
      format: "markdown",
      value: `[**portal**.example][id]\n\n[id]: ${target}`,
    },
  ] as const) {
    const doc = parseMailBody(input);

    const nodes = doc.children.flatMap((node) =>
      node.type === "element" && node.tag === "p" ? node.children : [node]
    );

    expect(nodes).toContainEqual(
      expect.objectContaining({
        attributes: expect.objectContaining({
          href: target,
          linkWarning: warning,
        }),
        tag: "a",
      })
    );
    expect(renderMailBody(doc)).toContain(target);
    const removed = parseMailBody(input, { suspiciousLinks: "remove" });
    expect(renderMailBody(removed)).toContain(
      "<strong>portal</strong>.example"
    );
    expect(renderMailBody(removed)).not.toContain("href=");
    expect(renderMailBody(removed, { format: "text" })).not.toContain(
      "private"
    );
  }

  expect(htmlMailMarkdown(html, { suspiciousLinks: "remove" })).toContain(
    "**portal**"
  );
  expect(htmlMailMarkdown(html, { suspiciousLinks: "remove" })).not.toContain(
    "other.test"
  );
});

test("a title cannot grant trust or create a warning, and removal leaves ordinary links alone", () => {
  const input =
    '<a title="mail:host-mismatch" href="https://portal.example/">portal.example</a>';

  const doc = parseMailBody(
    { format: "html", value: input },
    { suspiciousLinks: "remove" }
  );

  expect(JSON.stringify(doc)).not.toContain("linkWarning");
  expect(renderMailBody(doc)).toContain("https://portal.example/");
  expect(htmlMailMarkdown(input, { suspiciousLinks: "remove" })).toContain(
    "https://portal.example/"
  );
});

test.each([
  ["HTTPS://WWW.Portal.Example./account", "https://portal.example/login"],
  ["bücher.example", "https://xn--bcher-kva.example"],
  ["invoice.pdf", target],
  ["Version 2.1", target],
  ["Download", target],
  ["one@portal.example", target],
  ["portal.example", "mailto:hello@other.test"],
  ["portal.example", "https://portal.example/?next=/local"],
])("does not treat %s as a conflicting host", (label, href) => {
  expect(inspectMailLink(label, href)).toBeUndefined();
});

test("compares whole hosts, ignores invisible separators and distinguishes redirect hints", () => {
  expect(inspectMailLink("por\u200Btal.example", target)).toEqual(warning);
  expect(
    inspectMailLink("portal.example", "https://portal.example@other.test/")
      ?.targetHost
  ).toBe("other.test");
  expect(
    inspectMailLink(
      "portal.example",
      "https://portal.example/?url=https%3A%2F%2Fother.test%2Flogin"
    )
  ).toEqual({
    displayedHost: "portal.example",
    reason: "redirect-target",
    redirectHost: "other.test",
    targetHost: "portal.example",
  });
});

test("removal keeps a URL label inert even when Markdown normally autolinks it", () => {
  for (const label of ["https://portal.example/", "www.portal.example"]) {
    const source = `<a href="${target}">${label}</a>`;
    const value = htmlMailMarkdown(source, { suspiciousLinks: "remove" });
    const output = renderMailBody(parseMailBody({ format: "markdown", value }));
    expect(output).toContain(label);
    expect(output).not.toContain("href=");
  }
});
