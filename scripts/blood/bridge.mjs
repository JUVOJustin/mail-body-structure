const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const transport = (invoke, kind) => (source, options) => {
  const args = kind === 3 ? options : JSON.stringify(options ?? {});

  return decoder.decode(invoke(kind, source, args));
};

export const wasm = (module) => {
  if (WebAssembly.Module.imports(module).length) {
    throw new Error("Unexpected host imports in the Blood module");
  }

  const api = new WebAssembly.Instance(module).exports;
  api.__wasm_call_ctors?.();
  let pointer = 0;
  let capacity = 0;

  const ensure = (required) => {
    if (required > 32 * 1024 * 1024) {
      throw new RangeError("Benchmark scratch limit exceeded");
    }

    if (required > capacity) {
      if (pointer) {
        api.blood_free(pointer, capacity);
      }

      capacity = 2 ** Math.ceil(Math.log2(required));
      pointer = api.blood_alloc(capacity, 16);

      if (!pointer) {
        capacity = 0;
        throw new Error("Blood scratch allocation failed");
      }
    }
  };

  return (kind, source, options) => {
    const input = 3 * (source.length + options.length);
    let required = input + 4096 + 4 * source.length;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      ensure(required);
      const bytes = new Uint8Array(api.memory.buffer, pointer, capacity);
      const a = encoder.encodeInto(source, bytes).written;
      const b = encoder.encodeInto(options, bytes.subarray(a)).written;
      const out = pointer + a + b;

      const size = api.mail_parse(
        kind,
        pointer,
        a,
        pointer + a,
        b,
        out,
        capacity - a - b
      );

      if (!size) {
        throw new Error("Blood rejected the call");
      }

      if (size <= capacity - a - b) {
        return new Uint8Array(api.memory.buffer, out, size);
      }

      required = input + size;
    }

    throw new Error("Inconsistent output length");
  };
};
