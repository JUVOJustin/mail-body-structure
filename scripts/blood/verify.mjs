import assert from "node:assert/strict";

import {
  compactMailText,
  readMailDirectives,
  writeMailDirectives,
} from "../../dist/index.js";
import { corpus, parser } from "./cases.mjs";

const inputs = await corpus();
const version = ":::mail-body{version=1}";

const nested = (n) =>
  `${
    version +
    "\n:::history{end=1}\n:::mail{start=0 end=1 quoteDepth=1}".repeat(n)
  }\n:::message{end=1}${"\n:::".repeat(n)}`;

const verify = async (target) => {
  const read = await parser("stored", target);
  const parse = await parser("text", target);

  const writer = await parser(
    "write",
    target === "wasm" || target === "compact" ? "stand" : target
  );

  const compactBlood = await parser(
    "compact",
    target === "wasm" || target === "compact" ? "stand" : target
  );

  const check = (body, directives) => {
    const expected = readMailDirectives(body, directives);
    const actual = read(body, directives);
    assert.deepEqual(actual, expected);

    if (expected) {
      assert.equal(actual.map((part) => part.value).join(""), body);
      assert.equal(
        compactMailText(body, actual),
        compactMailText(body, expected)
      );
    }

    return actual;
  };

  await Promise.all(
    Object.entries(inputs).map(async ([scenario, cases]) => {
      const baseline = await parser(scenario, "js");
      const candidate = await parser(scenario, target);

      for (const args of cases) {
        const expected = baseline(...args);
        const actual = candidate(...args);
        assert.deepEqual(actual, expected);

        if (scenario === "convert" || scenario === "full") {
          continue;
        }

        if (scenario === "stored") {
          for (let i = 0; i < args[1].length; i += 1) {
            check(args[0], args[1].slice(0, i));
            check(args[0], `${args[1].slice(0, i)}!${args[1].slice(i + 1)}`);
          }
        } else {
          const body = actual.text ?? args[0];
          const sections = (actual.document ?? actual).children;
          const serialized = writer(body, sections);
          assert.equal(serialized, writeMailDirectives(body, sections));

          if (scenario === "text") {
            assert.equal(
              compactBlood(...args),
              compactMailText(body, sections)
            );
          }

          const restored = check(body, serialized);
          assert.equal(
            compactMailText(body, restored),
            compactMailText(body, sections)
          );
        }
      }
    })
  );

  for (const [name, body, types, compact] of [
    [
      "original",
      "Ready.\n-- \nJuniper desk",
      ["message", "signature"],
      "Ready.",
    ],
    ["invariant", "Prêt 👋\r\n-- \r\nAda", ["message", "signature"], "Prêt 👋"],
    [
      "counterexample",
      "Keep this sample.\n```\n-- \n> literal\n```\nIs that clear?",
      ["message"],
      undefined,
    ],
    [
      "inline",
      "I agree 👋\rOn Tuesday, Sam wrote:\r> Is Friday fine?\rYes, after lunch.",
      ["message", "quote", "message"],
      "I agree 👋\n\nYes, after lunch.",
    ],
  ]) {
    const { children } = parse(body);

    assert.equal(compactBlood(body), compact, name);

    for (const parts of [
      children,
      check(body, writeMailDirectives(body, children)),
    ]) {
      assert.deepEqual(
        parts.map((part) => part.type),
        types,
        name
      );
      assert.equal(compactMailText(body, parts), compact, name);

      for (const part of parts) {
        assert.equal(part.value, body.slice(part.start, part.end), name);
      }
    }
  }

  check("👋", `${version}\n:::message{end=1}\n:::message{end=2}`);
  assert.ok(check("x", nested(32)));
  assert.equal(check("x", nested(33)), undefined);
  assert.deepEqual(check("", version), []);

  for (const bad of [
    ":::message{end=1}",
    ":::message{end=2 evidence=layout}",
    ":::message{end=1}\n:::signature{end=2}",
    `:::history{end=${"9".repeat(4096)}}`,
  ]) {
    assert.equal(check("\r\n", `${version}\n${bad}`), undefined);
  }

  for (const proof of ["layout", "sender", "recurring", "position"]) {
    const body = "Hi\nAda";

    const parts = check(
      body,
      `${version}\n:::message{end=3}\n:::signature{end=6 evidence=${proof}}`
    );

    assert.equal(
      compactMailText(body, parts),
      proof === "position" ? "Hi" : undefined
    );
  }

  assert.ok(
    check(
      "X\nA\nB",
      `${version}\n:::message{end=5}\n:::mail{start=2 end=5 quoteDepth=0 header=banner:2:4 continues=true}\n:::message{end=5}\n:::`
    )
  );
};

await Promise.all(["native", "wasm", "compact", "stand"].map(verify));
