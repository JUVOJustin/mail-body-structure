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
  let pointer = 0;
  let capacity = 0;
  let bytes;
  let generation = 0;

  const instantiate = () => {
    const { exports } = new WebAssembly.Instance(module, {
      env: {
        mail_result(offset, size) {
          response = decoder.decode(
            new Uint8Array(exports.memory.buffer, offset, size)
          );
        },
      },
    });

    exports.__wasm_call_ctors?.();
    observeMemory?.(exports.memory);

    return exports;
  };

  let api = instantiate();

  const markDead = () => {
    api = undefined;
    response = undefined;
    pointer = 0;
    capacity = 0;
    bytes = undefined;
    generation += 1;
  };

  const liveApi = () => {
    api ??= instantiate();

    return api;
  };

  const ensureScratch = (current, size) => {
    if (size <= capacity && !(capacity > 262_144 && size <= 65_536)) {
      return;
    }

    try {
      if (pointer) {
        current.blood_free(pointer, capacity);
        pointer = 0;
        capacity = 0;
        bytes = undefined;
      }

      const nextCapacity = 2 ** Math.ceil(Math.log2(size));
      const nextPointer = current.blood_alloc(nextCapacity, 16);

      if (!nextPointer) {
        throw new Error("Blood scratch allocation failed");
      }

      capacity = nextCapacity;
      pointer = nextPointer;
      bytes = undefined;
    } catch (error) {
      if (error.message !== "Blood scratch allocation failed") {
        markDead();
      }

      throw error;
    }
  };

  const call = (
    kind,
    source,
    options,
    snapshot = 0,
    countBytes = 0,
    expectedGen = null
  ) => {
    if (expectedGen !== null && expectedGen !== generation) {
      throw new Error("Blood thread context invalidated by Wasm reset");
    }

    const current = liveApi();
    const length = source.length + options.length;
    const required = Math.max(256, Math.floor(length * 1.25));

    for (let pass = 0; pass < 2; pass += 1) {
      ensureScratch(current, pass ? 3 * length : required);

      if (bytes?.buffer !== current.memory.buffer) {
        bytes = new Uint8Array(current.memory.buffer, pointer, capacity);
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

      let count;

      try {
        count = current.mail_parse(
          kind,
          pointer,
          a,
          snapshot || pointer + a,
          countBytes || b,
          0,
          0
        );
      } catch (error) {
        markDead();
        throw error;
      }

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
      const current = liveApi();
      const handleGen = generation;
      let ptr = 0;

      try {
        ptr = current.blood_alloc(allocated, 16);
      } catch (error) {
        markDead();
        throw error;
      }

      if (!ptr) {
        throw new Error("Blood thread allocation failed");
      }

      const free = () => {
        if (handleGen !== generation || !api) {
          return;
        }

        try {
          api.blood_free(ptr, allocated);
        } catch (error) {
          markDead();
          throw error;
        }
      };

      try {
        new Uint8Array(current.memory.buffer, ptr, allocated).set(input);
        const { length } = input;

        const size = current.mail_parse(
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
          parse: (source) =>
            call(PREPARED, source, "", ptr, length + size, handleGen),
        };
      } catch (error) {
        markDead();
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
        const current = block;
        block = undefined;
        bytes -= capacity;
        live -= 1;
        current.free();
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
