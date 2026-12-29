import { callJson } from "../bridge.ts";
import type {
  BodyElement,
  BodyNode,
  MailBodyDocument,
  QuoteOptions,
  RenderMailOptions,
} from "../types.ts";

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

interface Placed {
  at: number;
  shown: BodyNode;
}

const placeNodes = (nodes: BodyNode[], copies: BodyNode[]) => {
  const places = new Map<BodyNode, Placed>();
  let at = 0;

  const visit = (children: BodyNode[], shown: BodyNode[]) => {
    for (const [i, node] of children.entries()) {
      at += 1;
      places.set(node, { at, shown: shown[i] });

      if (node.type !== "text") {
        // SAFETY: both trees are parsed from the same JSON.
        visit(node.children, (shown[i] as BodyElement).children);
      }
    }
  };

  visit(nodes, copies);

  return places;
};

const renderWithHook = (
  source: string,
  { format, renderElement }: RenderMailOptions
) => {
  unwrapResult(
    callJson<true | ErrorResponse>(12, source, { check: true, format })
  );

  // SAFETY: the check above accepts only a serialized MailBodyDocument.
  const { children } = JSON.parse(source) as MailBodyDocument;

  const places = placeNodes(
    children,
    // SAFETY: the same accepted document again, as a copy that the hook may change.
    (JSON.parse(source) as MailBodyDocument).children
  );

  const answers = new Map<BodyElement, string | undefined>();

  const replacementsIn: (
    nodes: BodyNode[],
    known?: boolean
  ) => [number, string][] = (nodes, known = false) =>
    nodes.flatMap((node) => {
      if (node.type === "text" || (known && !answers.has(node))) {
        return [];
      }

      if (!answers.has(node)) {
        answers.set(node, ask(node));
      }

      const answer = answers.get(node);

      return answer === undefined
        ? replacementsIn(node.children, known)
        : [
            [places.get(node)?.at ?? 0, answer],
            ...replacementsIn(node.children, true),
          ];
    });

  const renderNode = (
    node: BodyElement,
    onlyChildren: boolean,
    attributes = node.attributes
  ) => {
    const at = places.get(node)?.at ?? 0;

    return unwrapResult(
      callJson<string | ErrorResponse>(
        12,
        JSON.stringify({
          children: [{ ...node, attributes }],
          type: "document",
        }),
        {
          children: onlyChildren,
          format,
          replacements: replacementsIn(node.children).map(
            ([position, text]) => [position - at + 1, text]
          ),
          root: 1,
        }
      )
    );
  };

  const ask = (node: BodyElement) =>
    // SAFETY: every element is placed next to its own copy.
    renderElement?.(places.get(node)?.shown as BodyElement, {
      format: format ?? "html",
      renderChildren: () => renderNode(node, true),
      renderDefault: (attributes) => renderNode(node, false, attributes),
    });

  return unwrapResult(
    callJson<string | ErrorResponse>(12, source, {
      format,
      replacements: replacementsIn(children),
    })
  );
};

export const renderMailBody = (
  document: MailBodyDocument,
  options?: RenderMailOptions
) => {
  const source = JSON.stringify(document);

  return options?.renderElement
    ? renderWithHook(source, options)
    : unwrapResult(callJson<string | ErrorResponse>(12, source, options));
};
