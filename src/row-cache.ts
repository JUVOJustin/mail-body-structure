import type { LineFeatures } from "./layout-features.ts";
import type { MailThread } from "./thread.ts";

type ThreadIndex = MailThread["index"];

interface RowCache {
  plain: Map<string, string>;
  features: Map<string, LineFeatures>;
  readings: (Map<string, unknown> | undefined)[];
}

export const maxCachedRows = 256;

const maxReadRows = 4096;

const maxReadLength = 2048;

let rows: RowCache | undefined;
let readings = 0;
const threadRows = new WeakMap<ThreadIndex, RowCache>();

export const rowCache = () => rows;

const release = (cache: RowCache) => {
  for (const known of cache.readings) {
    known?.clear();
  }

  cache.features.clear();
  cache.plain.clear();
};

/**
 * Runs one parse with row caches. The parses of the messages of one thread, given by its
 * shared `thread` index, keep them for as long as the caller keeps that object, which holds
 * their bodies anyway; any other parse releases its caches when it ends.
 */
export const withRows = <T>(read: () => T, thread?: ThreadIndex) => {
  if (rows) {
    return read();
  }

  const shared = thread && threadRows.get(thread);

  const cache = shared ?? {
    features: new Map(),
    plain: new Map(),
    readings: [],
  };

  if (thread && !shared) {
    threadRows.set(thread, cache);
  }

  rows = cache;

  try {
    return read();
  } finally {
    rows = undefined;

    if (!thread) {
      release(cache);
    }
  }
};

/**
 * A pure reading of one row that a parse computes once per distinct row. Nested mails, the
 * plain and the thread-informed readings and the other messages of a thread parse the same
 * rows again; outside a parse the row is read directly.
 */
export const perRow = <T>(read: (row: string) => T) => {
  const slot = readings;

  readings += 1;

  return (row: string) => {
    if (!rows || row.length > maxReadLength) {
      return read(row);
    }

    // SAFETY: only this reading stores rows in its slot, with values of type T.
    const known = (rows.readings[slot] ??= new Map()) as Map<string, T>;
    const cached = known.get(row);

    if (cached !== undefined || known.has(row)) {
      // SAFETY: the map holds a reading for this row, which may be undefined.
      return cached as T;
    }

    const value = read(row);

    if (known.size < maxReadRows) {
      known.set(row, value);
    }

    return value;
  };
};
