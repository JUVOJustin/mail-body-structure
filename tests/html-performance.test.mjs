import { expect, test } from "vitest";

import { plainMailText } from "../src/html.ts";

test("a multipart reply recognizes an entity-encoded signature before quoted history", () => {
  const html =
    '<p>Both trays are ready.</p><div id="AppleMailS&#105;gnature">Garden desk</div><p>On Friday, Robin wrote:</p><blockquote>How many trays?</blockquote>';

  const plain =
    "Both trays are ready.\nGarden desk\nOn Friday, Robin wrote:\n> How many trays?";

  expect(plainMailText(plain, html)).toBe(
    "Both trays are ready.\n-- \nGarden desk\nOn Friday, Robin wrote:\n> How many trays?"
  );
});
