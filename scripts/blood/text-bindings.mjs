import { transport } from "./bridge.mjs";
import { load } from "./native.mjs";

const call = transport(
  load(process.env.BLOOD_TARGET === "native" ? "native" : "stand"),
  17
);

export const parseWithCallbacks = (source, options) => {
  const { canSplit, isFooterImage, contactExtensionEnd, refineQuotedFooter } =
    options;

  const state = {
    ...options,
    refine: Boolean(refineQuotedFooter),
    split: Boolean(canSplit),
    images: Boolean(isFooterImage),
    extend: Boolean(contactExtensionEnd),
    extensions: [],
  };

  for (;;) {
    const value = JSON.parse(call(source, state));
    const { lines, kinds, start } = value;

    switch (value.request) {
      case "isFooterImage": {
        state.footerImages = lines.map((line) => isFooterImage(line));
        state.images = false;
        break;
      }

      case "refineQuotedFooter": {
        refineQuotedFooter(lines, kinds, start, options.thread);
        state.refined = kinds;
        break;
      }

      case "canSplit": {
        state[value.slot] = canSplit(lines, kinds);
        break;
      }

      case "contactExtensionEnd": {
        state.extensions.push({
          start,
          end: contactExtensionEnd(lines, start, kinds),
        });
        state.after = start + 1;
        break;
      }

      default: {
        return value;
      }
    }
  }
};
