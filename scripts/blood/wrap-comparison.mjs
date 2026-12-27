import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { afterAll } from "vitest";

import { parseEmailBody } from "../../dist/index.js";
import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";
import { synthetic } from "./synthetic.mjs";

const parse = transport(load("stand"), 2);

const boundaries = ({ children }) =>
  children.map(({ type, start, end }) => [type, start, end]);

const results = [];

synthetic((group, id, body, options) => {
  const source = body
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  const expected = boundaries(parseEmailBody(body, options));

  for (const [wrapper, html] of [
    ["div", `<div>${source.replaceAll(/\r\n|\n|\r/gu, "<br>")}</div>`],
    ["pre", `<pre>${source}</pre>`],
  ]) {
    const value = JSON.parse(parse(html, options));
    results.push({
      group,
      id,
      wrapper,
      identical: value.text === body,
      sections: isDeepStrictEqual(boundaries(value.document), expected),
    });
  }
});

afterAll(() => {
  writeFileSync(
    "scripts/blood/dist/wrappers.json",
    JSON.stringify(results, null, 2)
  );

  for (const wrapper of ["pre", "div"]) {
    const rows = results.filter((item) => item.wrapper === wrapper);

    process.stdout.write(
      `${wrapper} rows=${rows.length} identical=${rows.filter((item) => item.identical).length} sections=${rows.filter((item) => item.sections).length}\n`
    );
  }
});
