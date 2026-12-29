import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const dir = mkdtempSync(path.resolve(".worker-smoke-"));

try {
  writeFileSync(
    path.join(dir, "wrangler.jsonc"),
    JSON.stringify({
      compatibility_date: "2026-12-01",
      main: "index.mjs",
      name: "mail-body-structure-smoke",
    })
  );

  writeFileSync(
    path.join(dir, "index.mjs"),
    `import { parseEmailBody } from "../dist/index.js";
import { parseHtmlEmailBody } from "../dist/html.js";
import { parseMailBody, renderMailBody } from "../dist/body.js";

export default {
  fetch() {
    const text = parseEmailBody("Ready.\\n-- \\nJuniper desk");
    const html = parseHtmlEmailBody('<p>Booked.</p><div class="moz-signature">Desk</div>');
    const md = renderMailBody(parseMailBody('<p><b>Booked.</b></p>', { format: "html" }), { format: "markdown" });
    return Response.json({
      textKinds: text.children.map((s) => s.type),
      htmlKinds: html.document.children.map((s) => s.type),
      md,
    });
  },
};
`
  );

  const output = execFileSync(
    "wrangler",
    ["deploy", "--dry-run", "--config", path.join(dir, "wrangler.jsonc")],
    { encoding: "utf-8" }
  );

  assert.match(output, /Total Upload:/u);
  process.stdout.write(output);
} finally {
  rmSync(dir, { force: true, recursive: true });
}
