const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const transport = (invoke, kind) => (source, options) => {
  const args = kind === 3 ? options : JSON.stringify(options ?? {});

  return invoke(kind, source, args);
};

export const wasm = (module) => {
  const imports = WebAssembly.Module.imports(module);

  if (
    imports.length !== 1 ||
    imports[0].module !== "env" ||
    imports[0].name !== "mail_result"
  ) {
    throw new Error("Unexpected Blood module imports");
  }

  let response;

  const api = new WebAssembly.Instance(module, {
    env: {
      mail_result(pointer, size) {
        response = decoder.decode(
          new Uint8Array(api.memory.buffer, pointer, size)
        );
      },
    },
  }).exports;

  api.__wasm_call_ctors?.();
  let pointer = 0;
  let capacity = 0;
  let bytes;

  return (kind, source, options) => {
    const length = source.length + options.length;
    const required = Math.max(256, Math.floor(length * 1.25));

    for (let pass = 0; pass < 2; pass += 1) {
      const size = pass ? 3 * length : required;

      if (size > capacity || (capacity > 262_144 && size <= 65_536)) {
        if (pointer) {
          api.blood_free(pointer, capacity);
        }

        capacity = 2 ** Math.ceil(Math.log2(size));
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

      const { read, written: a } = encoder.encodeInto(source, bytes);

      if (read !== source.length) {
        continue;
      }

      const { read: optionUnits, written: b } = encoder.encodeInto(
        options,
        bytes.subarray(a)
      );

      if (optionUnits !== options.length) {
        continue;
      }

      const count = api.mail_parse(kind, pointer, a, pointer + a, b, 0, 0);

      if (!count || response === undefined) {
        throw new Error("Blood rejected the call");
      }

      const result = response;
      response = undefined;

      return result;
    }

    throw new Error("Blood input does not fit");
  };
};
