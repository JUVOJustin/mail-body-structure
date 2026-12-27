import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { wasm } from "./bridge.mjs";

export const load = (target, name) => {
  const base = `${import.meta.dirname}/dist/mail`;

  if (target === "wasm") {
    return wasm(
      new WebAssembly.Module(readFileSync(`${base}.wasm`)),
      `mail_${name}`
    );
  }

  const library = createRequire(import.meta.url)("koffi").load(`${base}.so`);

  const call = library.func(
    `uint32_t mail_${name}(void *, size_t, void *, size_t, void *, size_t)`
  );

  let text = new Uint16Array();
  let out = new Uint32Array();

  return (source, data, words) => {
    if (text.length < source.length) {
      text = new Uint16Array(source.length);
    }

    if (out.length < words) {
      out = new Uint32Array(words);
    }

    for (let i = 0; i < source.length; i += 1) {
      // oxlint-disable-next-line unicorn/prefer-code-point -- offsets count UTF-16 code units
      text[i] = source.charCodeAt(i);
    }

    return {
      count: call(text, source.length, data, data.length, out, words),
      out,
    };
  };
};
