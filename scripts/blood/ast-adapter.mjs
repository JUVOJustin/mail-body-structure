import assert from "node:assert/strict";

import { defaultTreeAdapter as adapter, html } from "parse5";

export { html } from "parse5";

const inputs = new Map();

export const useTree = (source, tree) => {
  inputs.clear();
  inputs.set(source, tree);
};

const populate = (source, root) => {
  const { nodes } = inputs.get(source);
  const stack = [{ parent: root, end: nodes.length }];

  for (const [i, node] of nodes.entries()) {
    while (stack.at(-1).end === i) {
      stack.pop();
    }

    const { parent, end } = stack.at(-1);

    if (node.type === "text") {
      adapter.insertText(parent, node.value);
      continue;
    }

    assert.equal(node.type, "element");
    assert.ok(node.end > i && node.end <= end);

    const element = adapter.createElement(
      node.tag,
      html.NS.HTML,
      (node.attributes ?? []).map(({ key, value }) => ({ name: key, value }))
    );

    adapter.appendChild(parent, element);
    stack.push({ parent: element, end: node.end });
  }

  return root;
};

export const parse = (source) => populate(source, adapter.createDocument());

export const parseFragment = (source) =>
  populate(source, adapter.createDocumentFragment());
