const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const transport = (invoke, kind) => (source, options) => {
  const args = kind === 3 ? options : JSON.stringify(options ?? {});

  return invoke(kind, source, args);
};

export const objectTransport = (invoke) => {
  const request = transport(invoke, 65_539);

  return (source, options) => {
    const [value, ...missing] = JSON.parse(request(source, options));

    for (const path of missing) {
      const field = path.pop();
      let parent = value;

      for (const key of path) {
        parent = parent[key];
      }

      parent[field] = undefined;
    }

    return value;
  };
};

export const wasm = (module, observeMemory) => {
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
  observeMemory?.(api.memory);
  let pointer = 0;
  let capacity = 0;
  let bytes;

  const call = (kind, source, options, snapshot = 0, countBytes = 0) => {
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

      const count = api.mail_parse(
        kind,
        pointer,
        a,
        snapshot || pointer + a,
        countBytes || b,
        0,
        0
      );

      if (!count || response === undefined) {
        throw new Error("Blood rejected the call");
      }

      const result = response;
      response = undefined;

      return result;
    }

    throw new Error("Blood input does not fit");
  };

  return withContexts(
    (kind, source, options) => call(kind, source, options),
    (input, allocated) => {
      const ptr = api.blood_alloc(allocated, 16);

      if (!ptr) {
        throw new Error("Blood thread allocation failed");
      }

      const free = () => api.blood_free(ptr, allocated);

      try {
        new Uint8Array(api.memory.buffer, ptr, allocated).set(input);
        const { length } = input;

        const size = api.mail_parse(
          PREPARE,
          0,
          0,
          ptr,
          length,
          ptr + length,
          allocated - length
        );

        return {
          size,
          free,
          parse: (source) => call(PREPARED, source, "", ptr, length + size),
        };
      } catch (error) {
        free();
        throw error;
      }
    }
  );
};

const maxBytes = 8 * 1024 * 1024;

export const PREPARE = 65_537;
export const PREPARED = 65_538;

/** Attach explicitly disposable caller-owned snapshots to a transport. */
export const withContexts = (invoke, allocate) => {
  let live = 0;
  let bytes = 0;

  const keep = (snapshot, capacity) => {
    let block = snapshot;
    bytes += capacity;
    live += 1;

    const dispose = () => {
      if (block) {
        block.free();
        block = undefined;
        bytes -= capacity;
        live -= 1;
      }
    };

    return Object.freeze({
      byteLength: capacity,
      parse(source) {
        if (!block) {
          throw new Error("Thread context already disposed");
        }

        return block.parse(source);
      },
      dispose,
      [Symbol.dispose]: dispose,
    });
  };

  invoke.prepare = (options) => {
    const json = JSON.stringify(options);

    if (!json || json.length > maxBytes || live >= 32) {
      throw new RangeError("Invalid or oversized thread context");
    }

    const input = encoder.encode(json);
    let extra = Math.max(256, Math.ceil(input.length / 64));

    for (let pass = 0; pass < 2; pass += 1) {
      const capacity = input.length + extra;

      if (capacity + bytes > maxBytes) {
        throw new RangeError("Thread context storage exhausted");
      }

      const block = allocate(input, capacity);

      if (!block.size || block.size > extra) {
        block.free();

        if (!block.size) {
          throw new TypeError("Blood rejected the thread context");
        }

        extra = block.size;
        continue;
      }

      return keep(block, capacity);
    }

    throw new Error("Invalid Blood context length");
  };

  return invoke;
};
