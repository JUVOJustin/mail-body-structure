const evidence = [undefined, "layout", "position", "recurring", "sender"];
const types = [undefined, "message", "quote", "signature"];
const formats = [undefined, "attribution", "banner", "header"];

export const wasm = (module, name) => {
  const api = new WebAssembly.Instance(module).exports;
  api.__wasm_call_ctors?.();
  let pointer = 0;
  let capacity = 0;

  return (source, bytes, words) => {
    const size = Math.ceil((source.length * 2 + bytes.length) / 4) * 4;
    const required = size + words * 4;

    if (required > capacity) {
      if (pointer) {
        api.blood_free(pointer, capacity);
      }

      pointer = api.blood_alloc(required, 16);

      if (!pointer) {
        throw new Error("Blood scratch allocation failed");
      }

      capacity = required;
    }

    const text = new Uint16Array(api.memory.buffer, pointer, source.length);

    for (let i = 0; i < source.length; i += 1) {
      // oxlint-disable-next-line unicorn/prefer-code-point -- offsets count UTF-16 code units
      text[i] = source.charCodeAt(i);
    }

    const data = pointer + text.byteLength;
    new Uint8Array(api.memory.buffer, data, bytes.length).set(bytes);

    const count = api[name](
      pointer,
      text.length,
      data,
      bytes.length,
      pointer + size,
      words
    );

    return {
      count,
      out: new Uint32Array(api.memory.buffer, pointer + size, words),
    };
  };
};

const empty = new Uint8Array();

export const split = (invoke) => (source) => {
  const { count, out } = invoke(source, empty, source.length * 2);
  const lines = [];
  const offsets = [0];
  let at = 0;

  for (let i = 0; i < count; i += 2) {
    lines.push(source.slice(at, out[i]));
    at = out[i + 1];
    offsets.push(at);
  }

  lines.push(source.slice(at));

  return { lines, offsets };
};

export const group =
  (invoke, clean) => (source, offsets, kinds, inferred, breaks) => {
    const rows = new Uint8Array(kinds.length * 3);

    for (const [i, kind] of kinds.entries()) {
      rows[i * 3] = types.indexOf(kind);
      rows[i * 3 + 1] = evidence.indexOf(inferred?.get(i));
      rows[i * 3 + 2] = Number(breaks?.has(i) ?? false);
    }

    const { count, out } = invoke("", rows, rows.length);
    const children = [];

    for (let i = 0; i < count; i += 3) {
      const first = out[i];
      const start = offsets[first];
      const end = offsets[out[i + 1]] ?? source.length;
      const type = kinds[first];
      const part = { end, start, type, value: source.slice(start, end) };

      if (type === "signature" && out[i + 2]) {
        part.signatureEvidence = evidence[out[i + 2]];
      }

      children.push(part);
    }

    return clean(children);
  };

const encoder = new TextEncoder();

export const reader = (invoke) => (source, directives) => {
  const data = encoder.encode(directives);
  const { count, out } = invoke(source, data, data.length);

  if (!count) {
    return;
  }

  let i = 0;

  const read = (from, depth) => {
    const parts = [];
    let start = from;

    while (i < count - 1 && out[i] !== 5) {
      const type = types[out[i]];
      const end = out[i + 1];
      const part = { type, start, end, value: source.slice(start, end) };

      if (out[i + 2]) {
        part.signatureEvidence = evidence[out[i + 2]];
      }

      i += 3;

      while (i < count - 1 && out[i] === 4) {
        const begin = out[i + 1];
        const stop = out[i + 2];
        const quoteDepth = out[i + 3];
        const format = formats[out[i + 4]];
        const head = out[i + 5];
        const body = out[i + 6];
        const more = out[i + 7];
        i += 8;
        const children = read(body, depth + 1);
        i += 1;

        const mail = {
          type: "mail",
          kind: type === "quote" ? "history" : "forward",
          start: begin,
          end: stop,
          value: source.slice(begin, stop),
          children,
          depth: depth + 1,
          quoteDepth,
        };

        if (format) {
          mail.header = { format, start: head, end: body };
        }

        if (more) {
          mail.continues = true;
        }

        (part.quoted ??= []).push(mail);
      }

      parts.push(part);
      start = end;
    }

    return parts;
  };

  return read(0, 0);
};
