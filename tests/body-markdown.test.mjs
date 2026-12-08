import { expect, test } from "vitest";

import { parseBodyMarkdown } from "../src/body-markdown.ts";
import { renderMailBody } from "../src/body-render.ts";

const elements = (node, tag) =>
  (node.children ?? []).flatMap((child) =>
    child.tag === tag ? [child, ...elements(child, tag)] : elements(child, tag)
  );

const textOf = (node) => node.value ?? node.children.map(textOf).join("");

test("GFM tables retain column alignment, escaped pipes and formatted cells in the body tree", () => {
  const document = parseBodyMarkdown(
    "| Material | Units |\n| :--- | ---: |\n| *Pine* \\| oak | **7** |\n| Willow |"
  );

  const [table] = elements(document, "table");
  const headers = elements(table, "th");
  const cells = elements(table, "td");
  expect(headers.map((cell) => cell.attributes.scope)).toEqual(["col", "col"]);
  expect(headers.map(textOf)).toEqual(["Material", "Units"]);
  expect(headers.map((cell) => cell.attributes.align)).toEqual([
    "left",
    "right",
  ]);
  expect(cells.map(textOf)).toEqual(["Pine | oak", "7", "Willow", ""]);
  expect(elements(cells[0], "em").map(textOf)).toEqual(["Pine"]);
  expect(elements(cells[1], "strong").map(textOf)).toEqual(["7"]);
  expect(renderMailBody(document)).toContain("<table");
  const plain = renderMailBody(document, { format: "text" });
  expect(plain).toMatch(
    /Material[\s\S]*Units[\s\S]*Pine \| oak[\s\S]*7[\s\S]*Willow/u
  );
  expect(plain).not.toContain("<table");
});

test("nested reply history owns the referenced image and the linked mention", () => {
  const document = parseBodyMarkdown(
    "Latest.\n\n> Review from [@Robin](mailto:robin@example.test)\n>\n> > The *earlier* plan\n> >\n> > ![East path][map]\n\n[map]: cid:map@example.test"
  );

  const [outer, inner] = elements(document, "blockquote");
  expect(elements(outer, "a")[0].attributes.mention).toEqual({
    address: "robin@example.test",
    kind: "mailbox",
  });
  expect(elements(inner, "img")[0].attributes).toMatchObject({
    alt: "East path",
    src: "cid:map@example.test",
  });
  expect(elements(inner, "em").map(textOf)).toEqual(["earlier"]);
});

test("literal HTML, inline code and fenced table examples stay inert", () => {
  const document = parseBodyMarkdown(
    'Keep <b>literal</b> and `<em>*example*</em>`.\n\n~~~md\n| H |\n| - |\n| V |\n-- \n~~~\n\n<img src="cid:ignored@example.test">'
  );

  expect(elements(document, "table")).toHaveLength(0);
  expect(elements(document, "signature")).toHaveLength(0);
  expect(elements(document, "img")).toHaveLength(0);
  expect(elements(document, "em")).toHaveLength(0);
  expect(textOf(document)).toContain("<b>literal</b>");
  expect(textOf(document)).toContain("<em>*example*</em>");
  expect(textOf(document)).toContain("| H |\n| - |\n| V |");
  expect(renderMailBody(document)).toContain("&lt;img");
});

test("a signature starts at a standalone mail delimiter and ends before the quoted reply", () => {
  const document = parseBodyMarkdown(
    "Next\n--\n\nConfirmed.\n\n-- \n[Archive desk][address]\n\n> Before.\n\n[address]: mailto:archive@example.test"
  );

  expect(elements(document, "h2").map(textOf)).toEqual(["Next"]);
  const [signature] = elements(document, "signature");
  expect(textOf(signature)).toContain("--");
  expect(renderMailBody(document, { format: "text" })).toContain(
    "Confirmed.\n\n-- \nArchive desk <archive@example.test>\n\n> Before."
  );
  expect(elements(signature, "a")[0].attributes.href).toBe(
    "mailto:archive@example.test"
  );
  expect(elements(signature, "blockquote")).toHaveLength(0);
  expect(
    elements(document, "blockquote").map((node) => textOf(node).trim())
  ).toEqual(["Before."]);
});

test("task lists keep their check state in email and unrelated pipe prose stays prose", () => {
  const document = parseBodyMarkdown(
    "What | when?\n\n- [x] Book room\n- [ ] Send reminder"
  );

  expect(elements(document, "table")).toHaveLength(0);
  expect(elements(document, "li").map((node) => textOf(node).trim())).toEqual([
    "[x] Book room",
    "[ ] Send reminder",
  ]);
});

test("links with unsupported schemes keep their readable labels without a destination", () => {
  const document = parseBodyMarkdown(
    "[Agenda](file:///agenda.txt) and ![Floor plan](file:///plan.png)."
  );

  expect(textOf(document)).toContain("Agenda");
  expect(renderMailBody(document)).not.toContain("file:");
});

test("recognizes an unmarked Markdown footer and retains its inline formatting and link targets", () => {
  const source =
    "The sample is ready for inspection.\n\nBest regards,  \n**River Linden**  \nGrove Supply Ltd  \n[Email](mailto:river@grove.example)  \n[Call](tel:+12025550134)";

  const document = parseBodyMarkdown(source);
  const [signature] = elements(document, "signature");
  expect(signature).toBeDefined();
  expect(textOf(signature)).toContain("Best regards,");
  expect(textOf(signature)).not.toContain("inspection");
  expect(elements(signature, "strong")[0].children[0].value).toBe(
    "River Linden"
  );
  expect(elements(signature, "a")[1].attributes.href).toBe("tel:+12025550134");
});

test("maps a Markdown rule and inline contact icons to a signature without changing the links or quoted example", () => {
  const card =
    "---\n\n**Avery Finch** | Studio engineer  \n[✉](mailto:avery@lumen.example) · [☎](tel:+12025550129)";

  const sender = "avery@lumen.example";
  const source = `The final print is ready.\n\n${card}`;
  const document = parseBodyMarkdown(source, { from: sender });
  const [signature] = elements(document, "signature");
  expect(signature?.attributes?.signatureEvidence).toBe("sender");
  expect(elements(signature, "hr")).toHaveLength(1);
  expect(elements(signature, "a").map((link) => link.attributes.href)).toEqual([
    "mailto:avery@lumen.example",
    "tel:+12025550129",
  ]);

  for (const absentOrOther of [undefined, "support@other.example"]) {
    expect(
      elements(parseBodyMarkdown(source, { from: absentOrOther }), "signature")
    ).toHaveLength(0);
  }

  const example = card
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

  expect(
    elements(
      parseBodyMarkdown(`The sender used this layout:\n\n${example}`, {
        from: sender,
      }),
      "signature"
    )
  ).toHaveLength(0);
});
