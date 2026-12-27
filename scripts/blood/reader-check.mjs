import { parser } from "./cases.mjs";

export * from "../../dist/index.js";

export const writeMailDirectives = await parser(
  "write",
  process.env.BLOOD_TARGET === "native" ? "native" : "stand"
);

export const readMailDirectives = await parser(
  "stored",
  process.env.BLOOD_TARGET ?? "wasm"
);
