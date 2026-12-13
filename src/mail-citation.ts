import type { DefaultTreeAdapterTypes } from "parse5";

export const isMailCitation = (node: DefaultTreeAdapterTypes.Element) =>
  node.tagName === "blockquote" &&
  node.attrs.find(({ name }) => name === "type")?.value.toLowerCase() ===
    "cite" &&
  !node.attrs
    .find(({ name }) => name === "class")
    ?.value.split(/\s+/u)
    .includes("Apple-paste-as-quotation");
