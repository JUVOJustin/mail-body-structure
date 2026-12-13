import { expect, test } from "vitest";

import { lineFeatures } from "../src/layout-features.ts";
import { rowCache, withRows } from "../src/row-cache.ts";

test("identical rows keep their own position and a failed parse releases its cache", () => {
  const row = "[Ada](mailto:ada@quarry.example)";
  const failure = new Error("hook failed");

  expect(() =>
    withRows(() => {
      const first = lineFeatures(row, 2, 1);
      const repeated = withRows(() => lineFeatures(row, 9));

      expect(repeated).toEqual({ ...first, gap: 0, index: 9 });
      expect(first).toMatchObject({ gap: 1, index: 2 });
      throw failure;
    })
  ).toThrow(failure);
  expect(rowCache()).toBeUndefined();
});
