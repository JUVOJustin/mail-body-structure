import { mailModule } from "#mail-module";

import type { MailDocument, MailSection, MailThread } from "./types.ts";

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
    indexPtr: number,
    indexLen: number
  ) => number;
  __wasm_call_ctors?: () => void;
}

/**
 * The decoded correspondence of one thread. Wasm holds copies of the last few, oldest first; the
 * host keeps the bytes, so eviction or a reset only costs another copy.
 */
interface PackedIndex {
  readonly id: symbol;
  readonly bytes: Uint8Array;
}

interface LentIndex {
  readonly pointer: number;
  readonly size: number;
}

export interface MailWasmTransport {
  (kind: number, source: string, options: string, index?: PackedIndex): string;
  /** Decode a serialized thread once, for any number of later calls. */
  pack: (thread: string) => PackedIndex;
  /** Invoke Wasm and decode the response bytes directly from linear memory. */
  decode: <T>(
    kind: number,
    source: string,
    options: string,
    read: (view: Uint8Array) => T,
    index?: PackedIndex
  ) => T;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const maxLentBytes = 8 * 1024 * 1024;
const maxLentIndexes = 4;
const OP_THREAD_INDEX = 65_537;
const OP_OBJECT_DOCUMENT = 65_539;
const OP_OBJECT_DOCUMENT_LEAN = 65_540;
export const OP_HTML_PARSE_LEAN = 65_541;
export const OP_PARSE_BODY_BIN = 65_542;

const extractExports = (exports: WebAssembly.Exports) =>
  // SAFETY: Blood's Wasm cdylib always exports memory, blood_alloc, blood_free, and mail_parse.
  exports as WasmExports & WebAssembly.Exports;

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

  let receiver: ((view: Uint8Array) => void) | undefined;
  let response: string | undefined;
  let pointer = 0;
  let capacity = 0;
  let bytes: Uint8Array | undefined;

  const lent = new Map<symbol, LentIndex>();
  let lentBytes = 0;

  const instantiate = () => {
    const instance = new WebAssembly.Instance(module, {
      env: {
        mail_result(offset: number, size: number) {
          const exports = extractExports(instance.exports);

          const view = new Uint8Array(exports.memory.buffer, offset, size);

          if (receiver) {
            receiver(view);
          } else {
            response = decoder.decode(view);
          }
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
    receiver = undefined;
    pointer = 0;
    capacity = 0;
    bytes = undefined;
    lent.clear();
    lentBytes = 0;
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

  const takeBack = (current: WasmExports, id: symbol) => {
    const block = lent.get(id);

    if (!block) {
      return;
    }

    lent.delete(id);
    lentBytes -= block.size;

    try {
      current.blood_free(block.pointer, block.size);
    } catch (error) {
      markDead();
      throw error;
    }
  };

  const lend = (current: WasmExports, { bytes: source, id }: PackedIndex) => {
    const known = lent.get(id);

    if (known) {
      lent.delete(id);
      lent.set(id, known);

      return known;
    }

    for (const oldest of lent.keys()) {
      if (
        lent.size < maxLentIndexes &&
        lentBytes + source.length <= maxLentBytes
      ) {
        break;
      }

      takeBack(current, oldest);
    }

    let address: number;

    try {
      address = current.blood_alloc(source.length, 16);
    } catch (error) {
      markDead();
      throw error;
    }

    if (!address) {
      throw new Error("Blood thread allocation failed");
    }

    new Uint8Array(current.memory.buffer, address, source.length).set(source);
    const block = { pointer: address, size: source.length };
    lent.set(id, block);
    lentBytes += block.size;

    return block;
  };

  const run = (
    kind: number,
    source: string,
    options: string,
    index?: PackedIndex
  ) => {
    const current = liveApi();
    const block = index && lend(current, index);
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
          pointer + a,
          b,
          block?.pointer ?? 0,
          block?.size ?? 0
        );
      } catch (error) {
        markDead();
        throw error;
      }

      if (index && index.bytes.length > maxLentBytes) {
        takeBack(current, index.id);
      }

      if (!count) {
        throw new Error("Blood rejected the call");
      }

      return;
    }

    throw new Error("Blood input does not fit");
  };

  const invoke = (
    kind: number,
    source: string,
    options: string,
    index?: PackedIndex
  ) => {
    run(kind, source, options, index);
    const result = response;
    response = undefined;

    if (result === undefined) {
      throw new Error("Blood rejected the call");
    }

    return result;
  };

  const decode = <T>(
    kind: number,
    source: string,
    options: string,
    read: (view: Uint8Array) => T,
    index?: PackedIndex
  ) => {
    let received = false;
    let result: T | undefined;
    const previous = receiver;
    receiver = (view) => {
      result = read(view);
      received = true;
    };

    try {
      run(kind, source, options, index);
    } finally {
      receiver = previous;
    }

    if (!received) {
      throw new Error("Blood rejected the call");
    }

    // SAFETY: received guarantees result was assigned by read(view).
    return result as T;
  };

  const pack = (thread: string) => {
    let result: Uint8Array | undefined;
    const previous = receiver;
    receiver = (view) => {
      result = Uint8Array.from(view);
    };

    try {
      run(OP_THREAD_INDEX, "", thread);
    } finally {
      receiver = previous;
    }

    if (!result) {
      throw new Error("Blood rejected the thread");
    }

    return {
      bytes: result,
      id: Symbol("thread index"),
    } satisfies PackedIndex;
  };

  return Object.assign(invoke, { decode, pack }) satisfies MailWasmTransport;
};

let shared: MailWasmTransport | undefined;

export const sharedTransport = () => {
  shared ??= createWasmTransport(mailModule());

  return shared;
};

type RenamedRows = [raw: string, normalized: string][];

interface SerializedThread {
  from?: string;
  normalized?: [at: number, rows: RenamedRows][];
  at: number;
  confirmedFooters?: true;
}

type Messages = NonNullable<MailThread["index"]["messages"]>;

type Normalize = (line: string) => string;

interface KnownRows {
  normalize: Normalize;
  rows: RenamedRows;
}

const renamedRows = new WeakMap<Messages, Map<number, KnownRows>>();

export const rememberNormalizedRows = (
  messages: Messages,
  at: number,
  lines: readonly string[],
  normalize: Normalize
) => {
  const normalized = lines.map((line) => normalize(line));

  const rows: RenamedRows = lines.flatMap((line, i) =>
    line === normalized[i]
      ? []
      : [[line, normalized[i]] satisfies RenamedRows[number]]
  );

  const known = renamedRows.get(messages) ?? new Map<number, KnownRows>();
  known.set(at, { normalize, rows });
  renamedRows.set(messages, known);

  return { normalized, rows };
};

const rowsRenamedBy = (
  messages: Messages,
  at: number,
  normalize: Normalize | undefined
) => {
  if (!normalize || !messages[at]) {
    return [];
  }

  const known = renamedRows.get(messages)?.get(at);

  const { rows } =
    known?.normalize === normalize
      ? known
      : rememberNormalizedRows(
          messages,
          at,
          callHelper<string[]>("callbackLines", messages[at].body),
          normalize
        );

  return rows.length ? [[at, rows] satisfies [number, RenamedRows]] : [];
};

type Index = MailThread["index"];

interface KnownIndex {
  packed: PackedIndex;
  state: unknown[];
}

const packedIndexes = new WeakMap<Index, KnownIndex>();

const messageFields = 6;

const messageState = (message: Messages[number]) => [
  message.author,
  message.body,
  message.from,
  message.id,
  message.normalizeLine,
  message.structure,
];

const indexState = ({ authors = [], lines = [], messages = [] }: Index) => [
  authors.length,
  lines.length,
  messages.length,
  ...authors,
  ...lines.flatMap((rows) => [rows, rows.length]),
  ...messages.flatMap(messageState),
];

const sameState = (
  { authors = [], lines = [], messages = [] }: Index,
  state: readonly unknown[]
) => {
  const rowsAt = 3 + authors.length;
  const messagesAt = rowsAt + 2 * lines.length;

  return (
    state[0] === authors.length &&
    state[1] === lines.length &&
    state[2] === messages.length &&
    authors.every((author, i) => author === state[3 + i]) &&
    lines.every(
      (rows, i) =>
        rows === state[rowsAt + 2 * i] &&
        rows.length === state[rowsAt + 2 * i + 1]
    ) &&
    messages.every((message, i) => {
      const at = messagesAt + messageFields * i;

      return (
        message.author === state[at] &&
        message.body === state[at + 1] &&
        message.from === state[at + 2] &&
        message.id === state[at + 3] &&
        message.normalizeLine === state[at + 4] &&
        message.structure === state[at + 5]
      );
    })
  );
};

const packIndex = (index: Index) => {
  const { authors, lines, messages } = index;
  const known = packedIndexes.get(index);

  if (known && sameState(index, known.state)) {
    return known.packed;
  }

  const state = indexState(index);

  const normalized = (messages ?? []).flatMap(({ normalizeLine }, i) =>
    rowsRenamedBy(messages ?? [], i, normalizeLine)
  );

  const packed = sharedTransport().pack(
    JSON.stringify({
      index: { authors, lines, messages },
      normalized: normalized.length ? normalized : undefined,
    })
  );

  packedIndexes.set(index, { packed, state });

  return packed;
};

const serializeThread = ({
  at,
  confirmedFooters,
  from,
  index,
  normalizeLine,
}: MailThread) => {
  const own: SerializedThread = { at };

  if (from !== undefined) {
    own.from = from;
  }

  const normalized = rowsRenamedBy(index.messages ?? [], at, normalizeLine);

  if (normalized.length) {
    own.normalized = normalized;
  }

  if (confirmedFooters) {
    own.confirmedFooters = true;
  }

  return own;
};

export const callRaw = (kind: number, source: string, rawOptions: string) =>
  sharedTransport()(kind, source, rawOptions);

const prepareOptions = <O = object>(options?: O) => {
  let json = "{}";
  let index: PackedIndex | undefined;

  if (options instanceof Object && "thread" in options && options.thread) {
    // SAFETY: options.thread conforms to MailThread at public entry points.
    const thread = options.thread as MailThread;
    index = packIndex(thread.index);
    json = JSON.stringify({ ...options, thread: serializeThread(thread) });
  } else if (options) {
    json = JSON.stringify(options);
  }

  return { index, json };
};

export const callBinary = <T, O = object>(
  kind: number,
  source: string,
  read: (view: Uint8Array) => T,
  options?: O
) => {
  const { index, json } = prepareOptions(options);

  return sharedTransport().decode(kind, source, json, read, index);
};

export const callJson = <T, O = object>(
  kind: number,
  source: string,
  options?: O
) => {
  const { index, json } = prepareOptions(options);
  const raw = sharedTransport()(kind, source, json, index);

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

export const hydrateSections = (sections: MailSection[], text: string) => {
  for (const section of sections) {
    section.value = text.slice(section.start, section.end);

    if (section.quoted) {
      for (const mail of section.quoted) {
        mail.value = text.slice(mail.start, mail.end);
        hydrateSections(mail.children, text);
      }
    }
  }
};

const asMailDocument = <T>(node: JsonNode) =>
  // SAFETY: value is the root MailDocument emitted by OP_OBJECT_DOCUMENT(_LEAN).
  node as T;

export const callObjectDocument = <O = object>(source: string, options?: O) => {
  const lean = source.isWellFormed();

  const [value, ...missing] = callJson<[JsonNode, ...(string | number)[][]], O>(
    lean ? OP_OBJECT_DOCUMENT_LEAN : OP_OBJECT_DOCUMENT,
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

  const doc = asMailDocument<MailDocument>(value);

  if (lean) {
    hydrateSections(doc.children, source);
  }

  return doc;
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
