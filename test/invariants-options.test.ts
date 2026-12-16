import { expect, test } from "vitest";

import { testBodies } from "./bodies.test-utils.ts";
import { chunked, failures } from "./invariants.test-utils.ts";

test.each(chunked([...new Set(testBodies())], 100))(
  "literals %i to %i tile, nest and annotate with every option set",
  (_, _last, chunk) => {
    expect(failures(chunk)).toStrictEqual([]);
  }
);
