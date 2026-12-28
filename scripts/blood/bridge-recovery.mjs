import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { wasm } from "./bridge.mjs";

const binary = new WebAssembly.Module(
  readFileSync("dist/balanced-compact.wasm")
);

const threadOption = (tag) => ({
  thread: {
    at: 1,
    index: {
      messages: [
        {
          author: `Author ${tag}`,
          body: `Earlier note ${tag}\nLine 2 ${tag}\nLine 3 ${tag}`,
          from: `sender-${tag}@example.test`,
        },
        {
          author: `Author ${tag}`,
          body: `Current ${tag}`,
          from: `sender-${tag}@example.test`,
        },
      ],
    },
  },
});

const withInjectedFailure = (failNext) => {
  const OriginalInstance = WebAssembly.Instance;
  let instances = 0;

  class PatchedInstance extends OriginalInstance {
    constructor(mod, imports) {
      super(mod, imports);
      instances += 1;
      const real = super.exports;

      const wrap =
        (name) =>
        (...args) => {
          const err = failNext(name, args);

          if (err) {
            throw err;
          }

          return real[name](...args);
        };

      const wrapped = {
        ...real,
        blood_alloc: wrap("blood_alloc"),
        blood_free: wrap("blood_free"),
        mail_parse: wrap("mail_parse"),
      };

      Object.defineProperty(this, "exports", { value: wrapped });
    }
  }

  WebAssembly.Instance = PatchedInstance;

  return {
    count: () => instances,
    restore: () => {
      WebAssembly.Instance = OriginalInstance;
    },
  };
};

let queuedError;
let queuedTarget = "mail_parse";
let observeCount = 0;

const patch = withInjectedFailure((name) => {
  if (!queuedError || name !== queuedTarget) {
    return;
  }

  const next = queuedError;
  queuedError = undefined;
  queuedTarget = "mail_parse";

  return next;
});

try {
  const instance = wasm(binary, () => {
    observeCount += 1;
  });

  assert.equal(patch.count(), 1);
  assert.equal(observeCount, 1);

  const handleA = instance.prepare(threadOption("alpha"));
  const beforeReset = JSON.parse(handleA.parse("Hello\nEarlier note alpha"));
  assert.equal(beforeReset.type, "document");

  queuedError = new WebAssembly.RuntimeError("unreachable");
  assert.throws(() => instance(1, "Body", "{}"), WebAssembly.RuntimeError);

  assert.equal(
    patch.count(),
    1,
    "Re-instantiation must be deferred until the next call"
  );

  const handleB = instance.prepare(threadOption("bravo"));
  assert.equal(patch.count(), 2);
  assert.equal(observeCount, 2);

  assert.throws(
    () => handleA.parse("Hello\nEarlier note alpha"),
    /invalidated by Wasm reset/u
  );

  handleA.dispose();

  for (let i = 0; i < 10; i += 1) {
    assert.equal(JSON.parse(instance(1, `Warm ${i}`, "{}")).type, "document");
  }

  const parsedB = JSON.parse(handleB.parse("Hello\nEarlier note bravo"));
  assert.equal(parsedB.type, "document");
  handleB.dispose();

  queuedError = new RangeError("Maximum call stack size exceeded");
  assert.throws(() => instance(1, "Deep", "{}"), RangeError);
  assert.equal(patch.count(), 2);
  assert.equal(JSON.parse(instance(1, "Recovered", "{}")).type, "document");
  assert.equal(patch.count(), 3);

  queuedError = new WebAssembly.RuntimeError("prepare trap");
  assert.throws(
    () => instance.prepare(threadOption("charlie")),
    /prepare trap/u
  );
  assert.equal(patch.count(), 3);

  const handleC = instance.prepare(threadOption("delta"));
  assert.equal(patch.count(), 4);
  assert.equal(JSON.parse(handleC.parse("Reply")).type, "document");

  queuedTarget = "blood_free";
  queuedError = new WebAssembly.RuntimeError("free trap");
  assert.throws(() => handleC.dispose(), /free trap/u);
  assert.equal(patch.count(), 4);

  queuedTarget = "blood_alloc";
  queuedError = new WebAssembly.RuntimeError("alloc trap");
  assert.throws(() => instance(1, "After free", "{}"), /alloc trap/u);
  assert.equal(patch.count(), 5);
  assert.equal(JSON.parse(instance(1, "Recovered", "{}")).type, "document");
  assert.equal(patch.count(), 6);

  process.stdout.write(
    "Bridge trap recovery verified across 6 instance generations.\n"
  );
} finally {
  patch.restore();
}
