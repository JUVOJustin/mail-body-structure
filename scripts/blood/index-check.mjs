import * as helpers from "./helpers-check.mjs";
import { parseWithCallbacks } from "./text-bindings.mjs";

export * from "./helpers-check.mjs";

export { annotateMailBody, stripMailAnnotations } from "./annotation-check.mjs";

export { readMailDirectives, writeMailDirectives } from "./reader-check.mjs";

export const parseEmailBody = (source, options) =>
  options?.canSplit ||
  options?.refineQuotedFooter ||
  options?.isFooterImage ||
  options?.contactExtensionEnd
    ? parseWithCallbacks(source, options)
    : helpers.parseEmailBody(source, options);
