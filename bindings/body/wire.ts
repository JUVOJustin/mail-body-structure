import type {
  BodyAttributes,
  BodyNode,
  MailBodyDocument,
  SignatureEvidence,
} from "../types.ts";

const decoder = new TextDecoder();

export const BODY_TAGS = [
  "",
  "p",
  "div",
  "br",
  "hr",
  "blockquote",
  "signature",
  "history",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "em",
  "s",
  "u",
  "ul",
  "ol",
  "li",
  "pre",
  "code",
  "a",
  "img",
  "table",
  "caption",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "sub",
  "sup",
  "meeting",
  "invitation",
  "rsvp",
  "reaction",
] as const;

const ALIGNS = ["left", "center", "right"] as const;

const EVIDENCES: readonly SignatureEvidence[] = [
  "layout",
  "position",
  "recurring",
  "sender",
];

const WIRE_STATUS_DOC = 0;
const WIRE_STATUS_NULL = 1;
const WIRE_STATUS_ERR = 2;

const WIRE_END = 0;
const WIRE_TEXT = 1;
const WIRE_ELEM_PLAIN = 2;
const WIRE_ELEM_JSON = 3;
const WIRE_ELEM_HREF = 4;
const WIRE_ELEM_HREF_AUTO = 5;
const WIRE_ELEM_ALIGN = 6;
const WIRE_ELEM_SIG_EV = 7;

export type BodyWireResult =
  | { kind: "doc"; value: MailBodyDocument }
  | { kind: "null" }
  | { kind: "error"; message: string };

const readVarint = (ops: Uint8Array, state: { pos: number }) => {
  let { pos } = state;
  let value = ops[pos];
  pos += 1;

  if (value >= 128) {
    value -= 128;
    let factor = 128;

    for (;;) {
      const byte = ops[pos];
      pos += 1;

      if (byte < 128) {
        value += byte * factor;
        break;
      }

      value += (byte - 128) * factor;
      factor *= 128;
    }
  }

  state.pos = pos;

  return value;
};

const readBodyDoc = (ops: Uint8Array, pool: Uint8Array) => {
  const text = pool.length ? decoder.decode(pool) : "";
  const state = { pos: 0 };
  let sp = 0;
  const end = ops.length;
  const rootChildren: BodyNode[] = [];
  const stack: BodyNode[][] = [rootChildren];
  let current = rootChildren;

  while (state.pos < end) {
    const op = ops[state.pos];
    state.pos += 1;

    if (op === WIRE_TEXT) {
      const len = readVarint(ops, state);
      const value = text.slice(sp, sp + len);
      sp += len;
      current.push({ type: "text", value });
      continue;
    }

    if (op === WIRE_END) {
      stack.pop();
      current = stack.at(-1) ?? rootChildren;
      continue;
    }

    const tagId = ops[state.pos];
    state.pos += 1;
    let tag: string;

    if (tagId === 0) {
      const len = readVarint(ops, state);
      tag = text.slice(sp, sp + len);
      sp += len;
    } else {
      tag = BODY_TAGS[tagId];
    }

    const children: BodyNode[] = [];

    if (op === WIRE_ELEM_PLAIN) {
      current.push({ type: "element", tag, children });
    } else if (op === WIRE_ELEM_HREF) {
      const len = readVarint(ops, state);
      const href = text.slice(sp, sp + len);
      sp += len;
      current.push({ type: "element", tag, attributes: { href }, children });
    } else if (op === WIRE_ELEM_HREF_AUTO) {
      const len = readVarint(ops, state);
      const href = text.slice(sp, sp + len);
      sp += len;
      current.push({
        type: "element",
        tag,
        attributes: { href, autoLink: true },
        children,
      });
    } else if (op === WIRE_ELEM_ALIGN) {
      const align = ALIGNS[ops[state.pos]];
      state.pos += 1;
      current.push({ type: "element", tag, attributes: { align }, children });
    } else if (op === WIRE_ELEM_SIG_EV) {
      const signatureEvidence = EVIDENCES[ops[state.pos]];
      state.pos += 1;
      current.push({
        type: "element",
        tag,
        attributes: { signatureEvidence },
        children,
      });
    } else if (op === WIRE_ELEM_JSON) {
      const len = readVarint(ops, state);
      const raw = text.slice(sp, sp + len);
      sp += len;
      // SAFETY: Blood emits a valid JSON object string for element attributes.
      const attributes = JSON.parse(raw) as BodyAttributes;
      current.push({ type: "element", tag, attributes, children });
    } else {
      throw new Error(`Unexpected body wire opcode: ${op}`);
    }

    stack.push(children);
    current = children;
  }

  return {
    type: "document",
    children: rootChildren,
  } satisfies MailBodyDocument;
};

export const decodeBodyWire = (view: Uint8Array) => {
  if (view.length === 0) {
    throw new Error("Blood returned an empty body payload");
  }

  const [status] = view;

  if (status === WIRE_STATUS_NULL) {
    return { kind: "null" } satisfies BodyWireResult;
  }

  if (status === WIRE_STATUS_ERR) {
    return {
      kind: "error",
      message: decoder.decode(view.subarray(1)),
    } satisfies BodyWireResult;
  }

  if (status !== WIRE_STATUS_DOC || view.length < 5) {
    throw new Error(`Unexpected body wire status: ${status}`);
  }

  const opsLen =
    view[1] + view[2] * 256 + view[3] * 65_536 + view[4] * 16_777_216;

  const ops = view.subarray(5, 5 + opsLen);
  const pool = view.subarray(5 + opsLen);

  return {
    kind: "doc",
    value: readBodyDoc(ops, pool),
  } satisfies BodyWireResult;
};
