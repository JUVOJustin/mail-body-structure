import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

type HtmlElement = DefaultTreeAdapterTypes.Element;

type HtmlNode = DefaultTreeAdapterTypes.ChildNode;

const ignored = new Set(["script", "style", "head", "title", "template"]);

const blocks = new Set([
  "p",
  "div",
  "li",
  "tr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
]);

export interface HtmlWalkHooks<State> {
  onOpen?: (node: HtmlElement, length: number) => State | undefined;
  onClose?: (state: State, length: number) => void;
  onText?: (value: string, length: number) => void;
}

interface CloseMarker<State> {
  block: boolean;
  endsLine: boolean;
  state: State | undefined;
}

const atLineEnd = (chunks: readonly string[]) => {
  for (let i = chunks.length - 1; i >= 0; i -= 1) {
    if (chunks[i]) {
      return chunks[i].endsWith("\n");
    }
  }

  return true;
};

export const walkHtmlText = <State = undefined>(
  fragment: DefaultTreeAdapterTypes.DocumentFragment,
  hooks?: HtmlWalkHooks<State>
) => {
  const chunks: string[] = [];
  let length = 0;
  let preBreak = -1;
  let preDepth = 0;

  const append = (text: string) => {
    chunks.push(text);
    length += text.length;
  };

  const afterPreBreak = (value: string) => {
    if (length !== preBreak || preDepth) {
      return value;
    }

    const rest = value.replace(/^[ \t]+/u, "");
    const lineBreak = /^(?:\r\n|\r|\n)/u.exec(rest);

    if (!lineBreak) {
      return rest;
    }

    preBreak = -1;

    return rest.slice(lineBreak[0].length);
  };

  const takesPreBreak = () => {
    const taken = length === preBreak;
    preBreak = -1;

    return taken;
  };

  const closeMarker = (node: CloseMarker<State>) => {
    if (node.state !== undefined) {
      hooks?.onClose?.(node.state, length);
    }

    if (node.endsLine) {
      preDepth -= 1;
    }

    if (node.endsLine && !atLineEnd(chunks)) {
      append("\n");
      preBreak = length;
    } else if (node.block && !takesPreBreak()) {
      append("\n");
    }
  };

  const pending: (HtmlNode | CloseMarker<State>)[] =
    fragment.childNodes.toReversed();

  const openElement = (node: HtmlElement) => {
    const tag = node.tagName;

    if (tag === "pre") {
      preDepth += 1;
    }

    if (tag === "br") {
      if (!takesPreBreak()) {
        append("\n");
      }

      return;
    }

    const state = hooks?.onOpen?.(node, length);
    const block = blocks.has(tag);
    const endsLine = tag === "pre";

    if (block || endsLine || state !== undefined) {
      pending.push({ block, endsLine, state });
    }

    for (let i = node.childNodes.length - 1; i >= 0; i -= 1) {
      pending.push(node.childNodes[i]);
    }
  };

  while (pending.length) {
    const node = pending.pop();

    if (!node) {
      continue;
    }

    if ("block" in node) {
      closeMarker(node);
    } else if ("value" in node && node.nodeName === "#text") {
      const value = afterPreBreak(node.value.replaceAll("\u00A0", " "));
      hooks?.onText?.(value, length);
      append(value);
    } else if ("tagName" in node && !ignored.has(node.tagName)) {
      openElement(node);
    }
  }

  return chunks.join("");
};

export const htmlToText = (html: string) =>
  walkHtmlText(parseFragment(html))
    .replaceAll(/(?<![ \t])[ \t]+(?=\n)/gu, "")
    .replaceAll(/\n{3,}/gu, "\n\n")
    .trim();
