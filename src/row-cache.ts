import type { LineFeatures } from "./layout-features.ts";

interface RowCache {
  plain: Map<string, string>;
  features: Map<string, LineFeatures>;
}

export const maxCachedRows = 256;
let rows: RowCache | undefined;
export const rowCache = () => rows;

// Nested synchronous parses share only context-free features. Drop them even if a hook throws.
export const withRows = <T>(read: () => T) => {
  if (rows) {
    return read();
  }

  rows = { features: new Map(), plain: new Map() };

  try {
    return read();
  } finally {
    rows = undefined;
  }
};
