import { readFileSync } from "node:fs";

let compiled: WebAssembly.Module | undefined;

export const mailModule = () => {
  compiled ??= new WebAssembly.Module(
    readFileSync(new URL("mail.wasm", import.meta.url))
  );

  return compiled;
};
