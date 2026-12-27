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
  let bytes;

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
      bytes = undefined;

      if (!pointer) {
        capacity = 0;
        throw new Error("Blood scratch allocation failed");
      }
    }

    if (bytes?.buffer !== api.memory.buffer) {
      bytes = new Uint8Array(api.memory.buffer, pointer, capacity);
    }
  };

  return (kind, source, options) => {
    const input = source.length + options.length;
    let required = 4096 + 2 * input;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      ensure(required);
      const { read, written: a } = encoder.encodeInto(source, bytes);

      const { read: optionUnits, written: b } = encoder.encodeInto(
        options,
        bytes.subarray(a)
      );

      if (read !== source.length || optionUnits !== options.length) {
        required = 3 * input;
        continue;
      }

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

      required = a + b + size;
    }

    throw new Error("Inconsistent output length");
  };
};
