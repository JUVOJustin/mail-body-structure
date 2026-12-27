import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { wasm } from "./bridge.mjs";

export const load = (target) => {
  const dir = `${import.meta.dirname}/dist`;

  if (target !== "native") {
    return wasm(new WebAssembly.Module(readFileSync(`${dir}/${target}.wasm`)));
  }

  const library = createRequire(import.meta.url)("koffi").load(
    `${dir}/mail.so`
  );

  const call = library.func(
    "uint32_t mail_parse(uint32_t, void *, size_t, void *, size_t, void *, size_t)"
  );

  let out = Buffer.alloc(4096);

  return (kind, source, options) => {
    const a = Buffer.from(source);
    const b = Buffer.from(options);
    let n = call(kind, a, a.length, b, b.length, out, out.length);

    if (n > out.length) {
      out = Buffer.alloc(n);
      n = call(kind, a, a.length, b, b.length, out, out.length);
    }

    if (!n || n > out.length) {
      throw new Error("Invalid native output length");
    }

    return out.subarray(0, n);
  };
};
