import { callJson } from "../bridge.ts";
import type {
  BodyElement,
  MailBodyDocument,
  QuoteOptions,
  RenderMailOptions,
} from "../types.ts";

interface RenderCallbackPrompt {
  request: number;
  node: BodyElement;
  format: "html" | "markdown" | "text";
}

interface ErrorResponse {
  error: string;
}

const unwrapResult = <T>(value: T | ErrorResponse) => {
  if (value instanceof Object && "error" in value) {
    if (value.error.includes("nesting")) {
      throw new RangeError(value.error);
    }

    throw new TypeError(value.error);
  }

  return value;
};

/** Wrap selected body content for an outgoing reply, keeping the source document intact. */
export const quoteMailBody = (
  document: MailBodyDocument,
  options?: QuoteOptions
) =>
  unwrapResult(
    callJson<MailBodyDocument | ErrorResponse>(
      13,
      JSON.stringify(document),
      options
    )
  );

export const renderMailBody = (
  document: MailBodyDocument,
  options?: RenderMailOptions
) => {
  const source = JSON.stringify(document);
  const renderElement = options?.renderElement;

  if (!renderElement) {
    return unwrapResult(callJson<string | ErrorResponse>(12, source, options));
  }

  const responses: { request: number; replacement: string | undefined }[] = [];

  const invoke: (root: number, children: boolean) => string = (
    root,
    children
  ) => {
    for (;;) {
      const value = unwrapResult(
        callJson<string | RenderCallbackPrompt | ErrorResponse>(12, source, {
          format: options.format,
          root,
          children,
          responses,
        })
      );

      if (!(value instanceof Object && "request" in value)) {
        return value;
      }

      const { request, node, format } = value;

      const replacement = renderElement(node, {
        format,
        renderChildren: () => invoke(request, true),
        renderDefault: () => invoke(request, false),
      });

      responses.push({ request, replacement });
    }
  };

  return invoke(0, false);
};
