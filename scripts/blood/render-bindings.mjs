import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const run = load(
  process.env.BLOOD_RENDER ??
    (process.env.BLOOD_TARGET === "native" ? "native" : "stand")
);

const render = transport(run, 12);
const quote = transport(run, 13);

const result = (raw) => {
  const value = JSON.parse(raw);

  if (value?.error) {
    if (value.error.includes("nesting")) {
      throw new RangeError(value.error);
    }

    throw new TypeError(value.error);
  }

  return value;
};

export const quoteMailBody = (document, options) => {
  const value = result(quote(JSON.stringify(document), options));

  return value;
};

export const renderMailBody = (document, options) => {
  const source = JSON.stringify(document);
  const renderElement = options?.renderElement;
  const responses = [];

  const invoke = (root, children) => {
    for (;;) {
      const value = result(
        render(
          source,
          renderElement
            ? { format: options.format, root, children, responses }
            : options
        )
      );

      if (!value?.request) {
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
