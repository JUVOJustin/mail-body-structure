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

const makeThreadContext = (from: string, priorBody: string) => ({
  from,
  thread: {
    at: 1,
    from,
    index: {
      authors: ["Sender", "Sender"],
      lines: [[priorBody.toLowerCase()], ["hello."]],
      messages: [
        { author: "Sender", body: priorBody, from, id: "1" },
        { author: "Sender", body: "Hello.", from, id: "2" },
      ],
    },
  },
});

describe("Wasm bridge trap recovery and prepared context safety", () => {
  test("recovers across traps, stack overflows, stale handles, alloc/free faults, and dispose budget", () => {
    const mode: FaultMode = { alloc: null, free: null, parse: null };
    let instances = 0;

    WebAssembly.Instance = makeFaultyInstance(mode, () => {
      instances += 1;
    });

    try {
      const api = createWasmTransport(module);
      assert.equal(instances, 1);

      const ctxA = api.prepare(
        makeThreadContext("alpha@example.test", "Earlier alpha message.")
      );

      mode.parse = "runtime";
      assert.throws(() => api(1, "Hello.", "{}"), WebAssembly.RuntimeError);
      assert.equal(instances, 1);

      const ctxB = api.prepare(
        makeThreadContext("beta@example.test", "Earlier beta message.")
      );

      assert.equal(instances, 2);

      assert.throws(() => ctxA.parse("Hello."), /invalidated by Wasm reset/u);
      ctxA.dispose();

      const resB = parseDoc(ctxB.parse("Hello."));
      assert.equal(resB.children[0]?.value, "Hello.");
      ctxB.dispose();

      mode.parse = "range";
      assert.throws(() => api(1, "Overflow.", "{}"), RangeError);
      assert.equal(instances, 2);

      const afterOverflow = parseDoc(api(1, "Recovered.", "{}"));
      assert.equal(instances, 3);
      assert.equal(afterOverflow.children[0]?.value, "Recovered.");

      mode.parse = "runtime";
      assert.throws(
        () =>
          api.prepare(
            makeThreadContext("gamma@example.test", "Earlier gamma message.")
          ),
        WebAssembly.RuntimeError
      );
      assert.equal(instances, 3);

      const ctxC = api.prepare(
        makeThreadContext("gamma@example.test", "Earlier gamma message.")
      );

      assert.equal(instances, 4);

      mode.free = "trap";
      assert.throws(() => ctxC.dispose(), WebAssembly.RuntimeError);
      assert.equal(instances, 4);

      mode.alloc = "trap";
      assert.throws(
        () =>
          api.prepare(
            makeThreadContext("delta@example.test", "Earlier delta message.")
          ),
        WebAssembly.RuntimeError
      );
      assert.equal(instances, 5);

      const afterAll = parseDoc(api(1, "Healthy again.", "{}"));
      assert.equal(instances, 6);
      assert.equal(afterAll.children[0]?.value, "Healthy again.");
    } finally {
      WebAssembly.Instance = OriginalInstance;
    }
  });
});
