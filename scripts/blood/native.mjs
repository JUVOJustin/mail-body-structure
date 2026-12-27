import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { wasm } from "./bridge.mjs";

const fit = (buffer, value) => {
  if (3 * value.length <= buffer.length) {
    return buffer;
  }

  const bytes = Buffer.byteLength(value);

  return bytes <= buffer.length
    ? buffer
    : Buffer.alloc(2 ** Math.ceil(Math.log2(bytes)));
};

export const load = (name) => {
  const target = name === "stand" ? (process.env.BLOOD_STAND ?? name) : name;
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

  let a = Buffer.alloc(4096);
  let b = Buffer.alloc(4096);
  let out = Buffer.alloc(4096);

  return (kind, source, options) => {
    a = fit(a, source);
    b = fit(b, options);

    const sourceBytes = a.write(source);
    const optionBytes = b.write(options);
    let n = call(kind, a, sourceBytes, b, optionBytes, out, out.length);

    if (n > out.length) {
      out = Buffer.alloc(n);
      n = call(kind, a, sourceBytes, b, optionBytes, out, out.length);
    }

    if (!n || n > out.length) {
      throw new Error("Invalid native output length");
    }

    return out.toString("utf-8", 0, n);
  };
};
