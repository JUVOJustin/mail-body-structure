import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { deflateRawSync } from "node:zlib";

const { default: binaryen } = await import(
  createRequire(import.meta.url).resolve("binaryen")
);

const features =
  binaryen.Features.SIMD128 +
  binaryen.Features.BulkMemory +
  binaryen.Features.BulkMemoryOpt +
  binaryen.Features.NontrappingFPToInt +
  binaryen.Features.SignExt;

const deadMdCtor =
  /^blood\$md_md\.(?:Renderer\.(?:ansi|html)|HtmlStream\.|to_ansi|to_html)/u;

const deadMdRenderer =
  /^(?:blood\$ansi_|blood\$md_md\.(?:ans_|feed_ansi_line|replay_ansi_|emit_top_para_ansi|htm_|html_raw|html_url|html_title|html_auto|rh_|code_language|emit_alt_token|emit_plain_bytes))/u;

const compactTraps = (module) => {
  const recorder = module.getFunction(".L__blood_wasm_record_trap_id");
  assert.ok(recorder, "Check the trap ABI after updating Blood");
  const { params, results } = binaryen.getFunctionInfo(recorder);
  const { i32, none } = binaryen.Type;
  assert.deepEqual(binaryen.expandType(params), [i32, i32, i32]);
  assert.equal(results, none);
  binaryen.Function.setBody(recorder, module.unreachable());

  const count = module.getNumFunctions();

  for (let i = 0; i < count; i += 1) {
    const fn = module.getFunctionByIndex(i);
    const { name } = binaryen.getFunctionInfo(fn);

    if (name.startsWith("__blood_trap_")) {
      binaryen.Function.setBody(fn, module.unreachable());
    }
  }
};

const pruneUnreachableMdRenderers = (module) => {
  const count = module.getNumFunctions();
  let hasDrainBlocks = false;
  const targets = [];

  for (let i = 0; i < count; i += 1) {
    const fn = module.getFunctionByIndex(i);
    const { name } = binaryen.getFunctionInfo(fn);

    if (name.startsWith("blood$md_md.drain_blocks$")) {
      hasDrainBlocks = true;
    }

    assert.ok(
      !deadMdCtor.test(name),
      `Unexpected md HTML/ANSI constructor reachable: ${name}`
    );

    if (deadMdRenderer.test(name)) {
      targets.push({ fn, name });
    }
  }

  if (!hasDrainBlocks) {
    assert.equal(
      targets.length,
      0,
      "Found md renderer functions without md.drain_blocks"
    );

    return;
  }

  assert.ok(
    targets.length > 0,
    "Expected unreachable md ANSI/HTML renderer functions when md is linked"
  );

  for (const { fn } of targets) {
    binaryen.Function.setBody(fn, module.unreachable());
  }
};

const mergeDataSegments = (module) => {
  const count = module.getNumDataSegments();

  if (count <= 1) {
    return;
  }

  const memory = module.getMemoryInfo();

  if (memory.is64 || memory.shared || memory.module) {
    return;
  }

  const active = [];
  const passive = [];
  let minOffset = Infinity;
  let maxEnd = 0;

  for (let i = 0; i < count; i += 1) {
    const info = module.getDataSegmentInfo(module.getDataSegmentByIndex(i));
    const bytes = new Uint8Array(info.data);

    if (info.passive || info.offset === null) {
      passive.push({ data: bytes, name: info.name, passive: true });
      continue;
    }

    active.push({ bytes, offset: info.offset });
    minOffset = Math.min(minOffset, info.offset);
    maxEnd = Math.max(maxEnd, info.offset + bytes.length);
  }

  if (active.length <= 1) {
    return;
  }

  const merged = new Uint8Array(maxEnd - minOffset);

  for (const { bytes, offset } of active) {
    merged.set(bytes, offset - minOffset);
  }

  module.setMemory(memory.initial, memory.max ?? -1, null, [
    { data: merged, offset: module.i32.const(minOffset) },
    ...passive,
  ]);
};

const delta = (bytes, start, end) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  for (let at = end - 2; at > start; at -= 2) {
    view.setUint16(
      at,
      view.getUint16(at, true) - view.getUint16(at - 2, true),
      true
    );
  }
};

const ranges = (bytes) => {
  const block = 512;
  const found = [];

  for (let at = 0; at + block <= bytes.length; at += block) {
    const source = bytes.subarray(at, at + block);
    const trial = new Uint8Array(source);
    delta(trial, 0, block);

    if (deflateRawSync(source).length - deflateRawSync(trial).length < 85) {
      continue;
    }

    const last = found.at(-1);

    if (last?.end === at) {
      last.end += block;
    } else {
      found.push({ end: at + block, start: at });
    }
  }

  return found;
};

const restore = (module, start, end) => {
  const { i32, local } = module;
  const get = (index) => local.get(index, binaryen.Type.i32);
  const label = `table${start}`;

  return [
    local.set(0, i32.const(start)),
    local.set(1, i32.const(0)),
    module.loop(
      label,
      module.block(null, [
        local.set(1, i32.add(get(1), i32.load16_u(0, 2, get(0)))),
        i32.store16(0, 2, get(0), get(1)),
        local.set(0, i32.add(get(0), i32.const(2))),
        module.br(label, i32.lt_u(get(0), i32.const(end))),
      ])
    ),
  ];
};

const packTables = (module) => {
  const memory = module.getMemoryInfo();

  if (
    module.getStart() ||
    module.getNumDataSegments() !== 1 ||
    memory.is64 ||
    memory.shared ||
    memory.module
  ) {
    return;
  }

  const { data, offset, passive, name } = module.getDataSegmentInfo(
    module.getDataSegmentByIndex(0)
  );

  if (passive || offset === null) {
    return;
  }

  const bytes = new Uint8Array(data);
  const body = [];

  for (const { start, end } of ranges(bytes)) {
    delta(bytes, start, end);
    body.push(...restore(module, offset + start, offset + end));
  }

  if (body.length === 0) {
    return;
  }

  module.setMemory(memory.initial, memory.max ?? -1, null, [
    { data: bytes, name, offset: module.i32.const(offset) },
  ]);
  const { i32, none } = binaryen.Type;
  module.setStart(
    module.addFunction(
      "restore_tables",
      none,
      none,
      [i32, i32],
      module.block(null, body)
    )
  );
};

const encodeLeb = (value) => {
  const out = [];
  let n = value;

  do {
    const byte = n % 128;
    n = Math.floor(n / 128);
    out.push(n ? byte + 128 : byte);
  } while (n);

  return out;
};

const encodeStr = (text) => {
  const bytes = Buffer.from(text, "utf-8");

  return [...encodeLeb(bytes.length), ...bytes];
};

const readLebAt = (binary, state) => {
  let value = 0;
  let factor = 1;
  let byte;

  do {
    byte = binary[state.pos];
    state.pos += 1;
    value += (byte % 128) * factor;
    factor *= 128;
  } while (byte >= 128);

  return value;
};

const skipLimits = (binary, state) => {
  const flags = binary[state.pos];
  state.pos += 1;
  readLebAt(binary, state);

  if (flags % 2 === 1) {
    readLebAt(binary, state);
  }
};

const skipImportDescriptor = (binary, state, kind) => {
  if (kind === 0) {
    readLebAt(binary, state);

    return 1;
  }

  if (kind === 1) {
    state.pos += 1;
    skipLimits(binary, state);
  } else if (kind === 2) {
    skipLimits(binary, state);
  } else if (kind === 3) {
    state.pos += 2;
  } else {
    throw new Error(`Unsupported Wasm import kind: ${kind}`);
  }

  return 0;
};

const extractFunctionBodies = (binary) => {
  const state = { pos: 8 };
  let importedFunctions = 0;
  const bodies = [];

  while (state.pos < binary.length) {
    const id = binary[state.pos];
    state.pos += 1;
    const sectionSize = readLebAt(binary, state);
    const end = state.pos + sectionSize;

    if (id === 2) {
      const imports = readLebAt(binary, state);

      for (let i = 0; i < imports; i += 1) {
        const moduleLen = readLebAt(binary, state);
        state.pos += moduleLen;
        const fieldLen = readLebAt(binary, state);
        state.pos += fieldLen;
        const kind = binary[state.pos];
        state.pos += 1;
        importedFunctions += skipImportDescriptor(binary, state, kind);
      }
    } else if (id === 10) {
      const count = readLebAt(binary, state);

      for (let i = 0; i < count; i += 1) {
        const size = readLebAt(binary, state);
        bodies.push(binary.subarray(state.pos, state.pos + size));
        state.pos += size;
      }
    }

    state.pos = end;
  }

  return { bodies, importedFunctions };
};

const uint32Mod = 2 ** 32;

const sketchBody = (body) => {
  const hashes = new Set();

  for (let i = 0; i + 6 <= body.length; i += 1) {
    let hash = 0;

    for (let j = 0; j < 6; j += 1) {
      hash = (hash * 31 + body[i + j]) % uint32Mod;
    }

    const mixed = (Math.imul(hash, 2_654_435_761) + uint32Mod) % uint32Mod;

    if (mixed < 0x20_00_00_00) {
      hashes.add(mixed);
    }
  }

  return hashes;
};

const windowSketch = (order, bodies, sketches, windowBytes) => {
  const hashes = new Set();
  let windowSize = 0;

  for (let i = order.length - 1; i >= 0 && windowSize < windowBytes; i -= 1) {
    const fnIdx = order[i];
    windowSize += bodies[fnIdx].length;

    for (const hash of sketches[fnIdx]) {
      hashes.add(hash);
    }
  }

  return hashes;
};

const pickMostSimilar = (remaining, sketches, windowHashes) => {
  let best = -1;
  let bestScore = -1;

  for (const candidate of remaining) {
    let shared = 0;

    for (const hash of sketches[candidate]) {
      if (windowHashes.has(hash)) {
        shared += 1;
      }
    }

    const score = shared / (sketches[candidate].size + 8);

    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best;
};

const greedyOrder = (bodies, hotCount, windowBytes) => {
  const sketches = bodies.map(sketchBody);
  const keepHot = Math.min(hotCount, bodies.length);
  const order = [];
  const remaining = new Set();

  for (let i = 0; i < keepHot; i += 1) {
    order.push(i);
  }

  for (let i = keepHot; i < bodies.length; i += 1) {
    remaining.add(i);
  }

  let current = keepHot;

  for (const idx of remaining) {
    if (bodies[idx].length > bodies[current].length) {
      current = idx;
    }
  }

  while (remaining.size > 0) {
    order.push(current);
    remaining.delete(current);

    if (remaining.size === 0) {
      break;
    }

    const windowHashes = windowSketch(order, bodies, sketches, windowBytes);
    current = pickMostSimilar(remaining, sketches, windowHashes);
  }

  return order;
};

const reorderBySimilarity = (binary, hotCount = 64, windowBytes = 30_000) => {
  const { bodies, importedFunctions } = extractFunctionBodies(binary);

  if (bodies.length <= hotCount + 2) {
    return binary;
  }

  const order = greedyOrder(bodies, hotCount, windowBytes);
  const names = [];

  for (let i = 0; i < importedFunctions; i += 1) {
    names[i] = `imp${i}`;
  }

  for (const [rank, fnIdx] of order.entries()) {
    names[fnIdx + importedFunctions] = `f${String(rank).padStart(5, "0")}`;
  }

  const sub = [...encodeLeb(names.length)];

  for (const [index, name] of names.entries()) {
    sub.push(...encodeLeb(index), ...encodeStr(name));
  }

  const sectionBody = [
    ...encodeStr("name"),
    1,
    ...encodeLeb(sub.length),
    ...sub,
  ];

  const withNames = Buffer.concat([
    Buffer.from(binary),
    Buffer.from([0, ...encodeLeb(sectionBody.length), ...sectionBody]),
  ]);

  const module = binaryen.readBinary(withNames, features);
  module.setFeatures(features);

  try {
    module.runPasses([
      "reorder-functions-by-name",
      "strip-debug",
      "strip-producers",
      "strip-target-features",
    ]);
    assert.ok(module.validate());

    return module.emitBinary();
  } finally {
    module.dispose();
  }
};

export const prepareRelease = (input, output) => {
  const original = readFileSync(input);
  binaryen.setOptimizeLevel(2);
  binaryen.setShrinkLevel(2);
  binaryen.setLowMemoryUnused(true);
  binaryen.setOneCallerInlineMaxSize(128);
  binaryen.clearPassesToSkip();
  binaryen.addPassToSkip("memory-packing");

  const module = binaryen.readBinary(original, features);
  module.setFeatures(features);

  let optimized;

  try {
    compactTraps(module);
    pruneUnreachableMdRenderers(module);
    module.runPasses([
      "simplify-locals",
      "dae",
      "vacuum",
      "remove-unused-module-elements",
    ]);

    let previousSize = Infinity;

    for (let round = 0; round < 2; round += 1) {
      module.runPasses(["merge-similar-functions"]);
      module.optimize();
      const size = module.emitBinary().length;

      if (size >= previousSize) {
        break;
      }

      previousSize = size;
    }

    module.runPasses(["reorder-functions"]);
    mergeDataSegments(module);
    packTables(module);
    module.runPasses([
      "strip-debug",
      "strip-producers",
      "strip-target-features",
    ]);
    assert.ok(module.validate());
    optimized = module.emitBinary();
  } finally {
    module.dispose();
  }

  const finalBinary = reorderBySimilarity(optimized);
  writeFileSync(output, finalBinary);

  return (finalModule) => {
    const imports = {
      env: {
        mail_result() {
          throw new Error("Unexpected result during startup");
        },
      },
    };

    const before = new WebAssembly.Instance(
      new WebAssembly.Module(original),
      imports
    );

    const after = new WebAssembly.Instance(finalModule, imports);

    assert.ok(
      Buffer.from(before.exports.memory.buffer).equals(
        Buffer.from(after.exports.memory.buffer)
      ),
      "Release build changed initial Wasm memory"
    );

    return after.exports;
  };
};
