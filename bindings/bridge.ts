import { mailModule } from "#mail-module";

import type { MailThread, PreparedMailContext } from "./types.ts";

interface WasmExports {
  memory: WebAssembly.Memory;
  blood_alloc: (size: number, align: number) => number;
  blood_free: (ptr: number, size: number) => void;
  mail_parse: (
    kind: number,
    srcPtr: number,
    srcLen: number,
    optPtr: number,
    optLen: number,
    dstPtr: number,
    dstLen: number
  ) => number;
  __wasm_call_ctors?: () => void;
}

interface AllocatedBlock {
  size: number;
  free: () => void;
  parse: (source: string) => string;
}

export interface MailWasmTransport {
  (kind: number, source: string, options: string): string;
  prepare: <T>(options: T) => PreparedMailContext;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const maxContextBytes = 8 * 1024 * 1024;
const OP_PREPARE = 65_537;
const OP_PREPARED = 65_538;
const OP_OBJECT_DOCUMENT = 65_539;

const extractExports = (exports: WebAssembly.Exports) =>
  // SAFETY: Blood's Wasm cdylib always exports memory, blood_alloc, blood_free, and mail_parse.
  exports as WasmExports & WebAssembly.Exports;

const withContexts = (
  invoke: (kind: number, source: string, options: string) => string,
  allocate: (input: Uint8Array, allocated: number) => AllocatedBlock
) => {
  let live = 0;
  let bytes = 0;

  const keep = (snapshot: AllocatedBlock, capacity: number) => {
    let block: AllocatedBlock | undefined = snapshot;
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

    const handle: PreparedMailContext = Object.freeze({
      byteLength: capacity,
      parse(source: string) {
        if (!block) {
          throw new Error("Thread context already disposed");
        }

        return block.parse(source);
      },
      dispose,
      [Symbol.dispose]: dispose,
    });

    return handle;
  };

  // SAFETY: attaching `.prepare` directly on the invoke function preserves the transport interface.
  const callable = invoke as MailWasmTransport;

  callable.prepare = <T>(options: T) => {
    const json = JSON.stringify(options);

    if (!json || json.length > maxContextBytes || live >= 32) {
      throw new RangeError("Invalid or oversized thread context");
    }

    const input = encoder.encode(json);
    let extra = Math.max(256, Math.ceil(input.length / 64));

    for (let pass = 0; pass < 2; pass += 1) {
      const capacity = input.length + extra;

      if (capacity + bytes > maxContextBytes) {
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

  return callable;
};

export const createWasmTransport = (
  module: WebAssembly.Module,
  observeMemory?: (memory: WebAssembly.Memory) => void
) => {
  const imports = WebAssembly.Module.imports(module);

  if (
    imports.length !== 1 ||
    imports[0].module !== "env" ||
    imports[0].name !== "mail_result"
  ) {
    throw new Error("Unexpected Blood module imports");
  }

  let response: string | undefined;
  let pointer = 0;
  let capacity = 0;
  let bytes: Uint8Array | undefined;
  let generation = 0;

  const instantiate = () => {
    const instance = new WebAssembly.Instance(module, {
      env: {
        mail_result(offset: number, size: number) {
          const exports = extractExports(instance.exports);

          response = decoder.decode(
            new Uint8Array(exports.memory.buffer, offset, size)
          );
        },
      },
    });

    const exports = extractExports(instance.exports);
    exports.__wasm_call_ctors?.();
    observeMemory?.(exports.memory);

    return exports;
  };

  let api: WasmExports | undefined = instantiate();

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

  const ensureScratch = (current: WasmExports, size: number) => {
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
      if (!(
        error instanceof Error &&
        error.message === "Blood scratch allocation failed"
      )) {
        markDead();
      }

      throw error;
    }
  };

  const call = (
    kind: number,
    source: string,
    options: string,
    snapshot = 0,
    countBytes = 0,
    expectedGen: number | null = null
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

      let count: number;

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
          OP_PREPARE,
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
          parse: (source: string) =>
            call(OP_PREPARED, source, "", ptr, length + size, handleGen),
        };
      } catch (error) {
        markDead();
        throw error;
      }
    }
  );
};

let shared: MailWasmTransport | undefined;

export const sharedTransport = () => {
  shared ??= createWasmTransport(mailModule());

  return shared;
};

interface SerializedThread {
  from?: string;
  at: number;
  confirmedFooters?: [string, number][];
  index: {
    lines: readonly (readonly string[])[];
    authors: readonly (string | undefined)[];
    mailboxes?: readonly (string | undefined)[];
    unquotedTailStarts?: readonly number[];
    messages?: MailThread["index"]["messages"];
  };
}

const serializeThread = (entry: MailThread) => {
  const index: SerializedThread["index"] = {
    lines: entry.index.lines,
    authors: entry.index.authors,
  };

  if (entry.index.mailboxes) {
    index.mailboxes = entry.index.mailboxes;
  }

  if (entry.index.unquotedTailStarts) {
    index.unquotedTailStarts = entry.index.unquotedTailStarts;
  }

  if (entry.index.messages) {
    index.messages = entry.index.messages;
  }

  const serialized: SerializedThread = {
    at: entry.at,
    index,
  };

  if (entry.from !== undefined) {
    serialized.from = entry.from;
  }

  if (entry.confirmedFooters) {
    serialized.confirmedFooters = [...entry.confirmedFooters.entries()];
  }

  return serialized;
};

const serializeOptions = <T>(options?: T) => {
  if (!options) {
    return "{}";
  }

  if (options instanceof Object && "thread" in options && options.thread) {
    return JSON.stringify({
      ...options,
      // SAFETY: options.thread conforms to MailThread at public entry points.
      thread: serializeThread(options.thread as MailThread),
    });
  }

  return JSON.stringify(options);
};

export const callRaw = (kind: number, source: string, rawOptions: string) =>
  sharedTransport()(kind, source, rawOptions);

export const callJson = <T, O = object>(
  kind: number,
  source: string,
  options?: O
) => {
  const raw = sharedTransport()(kind, source, serializeOptions(options));

  // SAFETY: Blood's Wasm dispatcher returns JSON matching the operation's schema.
  return JSON.parse(raw) as T;
};

interface JsonRecord {
  [key: string]: JsonNode | undefined;
  [key: number]: JsonNode | undefined;
}

type JsonNode = JsonRecord | JsonNode[];

const asJsonRecord = (node: JsonNode) =>
  // SAFETY: every non-leaf path segment in Blood's missing-fields list addresses an object or array.
  node as JsonRecord;

export const callObjectDocument = <T, O = object>(
  source: string,
  options?: O
) => {
  const [value, ...missing] = callJson<[JsonNode, ...(string | number)[][]], O>(
    OP_OBJECT_DOCUMENT,
    source,
    options
  );

  for (const path of missing) {
    const field = path.pop();

    if (field === undefined) {
      continue;
    }

    let parent: JsonNode = value;

    for (const key of path) {
      const next = asJsonRecord(parent)[key];

      if (next === undefined) {
        break;
      }

      parent = next;
    }

    asJsonRecord(parent)[field] = undefined;
  }

  // SAFETY: value is the root MailDocument emitted by OP_OBJECT_DOCUMENT.
  return value as T;
};

export const callHelper = <T, A = object>(
  name: string,
  source?: string,
  args?: A
) => {
  const value = callJson<T | null>(11, source ?? "", {
    helper: name,
    ...args,
  });

  // SAFETY: Blood returns null for absent optional helper values, mapped to undefined for JS callers.
  return (value ?? undefined) as T;
};

export const callHtmlHelper = <T, A = object>(
  name: string,
  source: string,
  args?: A
) => {
  const value = callJson<T | null>(15, source, {
    helper: name,
    ...args,
  });

  // SAFETY: Blood returns null for absent optional HTML helper values, mapped to undefined for JS callers.
  return (value ?? undefined) as T;
};
