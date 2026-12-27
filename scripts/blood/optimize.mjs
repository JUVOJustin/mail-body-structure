/* oxlint-disable no-await-in-loop -- Keep each compilation and timed batch isolated. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { corpus, parser, repeats } from "./cases.mjs";

for (const [name, cases] of Object.entries(await corpus())) {
  const reference = await parser(name, "js");
  const variants = [];

  for (const suffix of ["raw", "O3", "Oz", "z", "compact"]) {
    const target = `${name}-${suffix}`;
    const parse = await parser(name, target, true);
    const binary = readFileSync(`dist/${target}.wasm`);

    for (const args of cases) {
      assert.deepEqual(JSON.parse(parse(...args)), reference(...args));
    }

    variants.push({
      target,
      parse,
      bytes: binary.length,
      gzip: gzipSync(binary).length,
      samples: [],
    });
  }

  const rounds = variants.length * 3;

  for (let i = 0; i <= rounds; i += 1) {
    for (const { parse, samples } of variants) {
      const n = repeats[name] * 3;
      const start = performance.now();
      let length = 0;

      for (let j = 0; j < n; j += 1) {
        for (const args of cases) {
          length += parse(...args).length;
        }
      }

      if (i) {
        samples.push(((performance.now() - start) * 1000) / n / cases.length);
      }

      assert.ok(length > 0);
    }

    variants.push(variants.shift());
  }

  for (const { target, bytes, gzip, samples } of variants) {
    const median = samples.toSorted((a, b) => a - b)[Math.floor(rounds / 2)];
    process.stdout.write(`${target},${bytes},${gzip},${median.toFixed(2)}\n`);
  }
}
