import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { createWasmTransport } from "../../dist/bridge.js";

const module = new WebAssembly.Module(
  readFileSync(new URL("../../dist/mail.wasm", import.meta.url))
);

const OriginalInstance = WebAssembly.Instance;

interface FaultMode {
  alloc: string | null;
  free: string | null;
  parse: string | null;
}

interface ParsedDoc {
  children: { value: string }[];
}

const parseDoc = (raw: string) =>
  // SAFETY: op 1 returns MailDocument JSON with children[].value.
  JSON.parse(raw) as ParsedDoc;

const makeFaultyInstance = (mode: FaultMode, onCreate: () => void) =>
  class FaultyInstance extends OriginalInstance {
    readonly #wrappedExports: WebAssembly.Exports;

    constructor(wasmModule: WebAssembly.Module, imports?: WebAssembly.Imports) {
      super(wasmModule, imports);
      onCreate();
      const raw = super.exports;
      // SAFETY: Blood's Wasm cdylib exports mail_parse, blood_alloc, and blood_free.
      const origParse = raw.mail_parse as (...args: number[]) => number;
      // SAFETY: blood_alloc takes (size, align) and returns pointer.
      const origAlloc = raw.blood_alloc as (...args: number[]) => number;
      // SAFETY: blood_free takes (ptr, size).
      const origFree = raw.blood_free as (...args: number[]) => void;

      this.#wrappedExports = {
        ...raw,
        mail_parse(...args: number[]) {
          if (mode.parse === "runtime") {
            mode.parse = null;
            throw new WebAssembly.RuntimeError("injected trap");
          }

          if (mode.parse === "range") {
            mode.parse = null;
            throw new RangeError("Maximum call stack size exceeded");
          }

          if (mode.parse === "trap") {
            mode.parse = null;

            try {
              return origParse(1, 0xff_ff_00_00, 64, 0, 0, 0, 0);
            } finally {
              assert.throws(() => origAlloc(16, 16), WebAssembly.RuntimeError);
            }
          }

          return origParse.apply(raw, args);
        },
        blood_alloc(...args: number[]) {
          if (mode.alloc === "trap") {
            mode.alloc = null;
            throw new WebAssembly.RuntimeError("injected alloc trap");
          }

          return origAlloc.apply(raw, args);
        },
        blood_free(...args: number[]) {
          if (mode.free === "trap") {
            mode.free = null;
            throw new WebAssembly.RuntimeError("injected free trap");
          }

          return origFree.apply(raw, args);
        },
      };
    }

    override get exports() {
      return this.#wrappedExports;
    }
  };

const thread = (from: string, priorBody: string) =>
  JSON.stringify({
    index: {
      authors: ["Sender", "Sender"],
      lines: [[priorBody.toLowerCase()], ["hello."]],
      messages: [
        { author: "Sender", body: priorBody, from, id: "1" },
        { author: "Sender", body: "Hello.", from, id: "2" },
      ],
    },
  });

const own = (from: string) => JSON.stringify({ from, thread: { at: 1, from } });

describe("Wasm bridge trap recovery and lent thread indexes", () => {
  test("recovers across traps, stack overflows and alloc/free faults without losing an index", () => {
    const mode: FaultMode = { alloc: null, free: null, parse: null };
    let instances = 0;

    WebAssembly.Instance = makeFaultyInstance(mode, () => {
      instances += 1;
    });

    try {
      const api = createWasmTransport(module);
      assert.equal(instances, 1);

      const alpha = api.pack(thread("alpha@example.test", "Earlier alpha."));

      const parseAlpha = () =>
        parseDoc(api(1, "Hello.", own("alpha@example.test"), alpha)).children[0]
          ?.value;

      assert.equal(parseAlpha(), "Hello.");

      mode.parse = "runtime";
      assert.throws(parseAlpha, WebAssembly.RuntimeError);
      assert.equal(instances, 1);
      assert.equal(parseAlpha(), "Hello.");
      assert.equal(instances, 2);

      mode.parse = "trap";
      assert.throws(parseAlpha, WebAssembly.RuntimeError);
      assert.equal(parseAlpha(), "Hello.");
      assert.equal(instances, 3);

      mode.parse = "range";
      assert.throws(parseAlpha, RangeError);
      assert.equal(parseAlpha(), "Hello.");
      assert.equal(instances, 4);

      mode.parse = "runtime";
      assert.throws(
        () => api.pack(thread("beta@example.test", "Earlier beta.")),
        WebAssembly.RuntimeError
      );

      const plain = parseDoc(api(1, "Recovered.", "{}"));
      assert.equal(plain.children[0]?.value, "Recovered.");
      assert.equal(instances, 5);

      mode.alloc = "trap";
      assert.throws(parseAlpha, WebAssembly.RuntimeError);
      assert.equal(parseAlpha(), "Hello.");
      assert.equal(instances, 6);

      const others = ["b", "c", "d", "e"].map((name) =>
        api.pack(thread(`${name}@example.test`, `Earlier ${name}.`))
      );

      for (const index of others.slice(0, 3)) {
        api(1, "Hello.", own("x@example.test"), index);
      }

      mode.free = "trap";
      assert.throws(
        () => api(1, "Hello.", own("x@example.test"), others[3]),
        WebAssembly.RuntimeError
      );
      assert.equal(parseAlpha(), "Hello.");
      assert.equal(instances, 7);
    } finally {
      WebAssembly.Instance = OriginalInstance;
    }
  });

  test("many threads reuse the same Wasm memory", () => {
    let memory: WebAssembly.Memory | undefined;

    const api = createWasmTransport(module, (value) => {
      memory = value;
    });

    const body = "An earlier line of this conversation.\n".repeat(2000);
    let settled = 0;

    for (let i = 0; i < 120; i += 1) {
      const index = api.pack(thread(`t${i}@example.test`, `${i} ${body}`));
      api(1, "Hello.", own(`t${i}@example.test`), index);

      if (i === 40) {
        settled = memory?.buffer.byteLength ?? 0;
      }
    }

    assert.ok(settled > 0);
    assert.equal(memory?.buffer.byteLength, settled);
  });
});
