import { expect, test } from "vitest";

import { parseMailBody, renderMailBody } from "../src/body.ts";
import { describeSections, isSignature } from "./sections.test-utils.ts";
import { cases } from "./typed-text.fixture.ts";

describeSections("typed-text", cases);

const pastedImages = cases.filter(({ id }) =>
  id.startsWith("pasted-html-image-")
);

test("the pasted HTML image cases are present", () => {
  expect(pastedImages).toHaveLength(2);
});

test.each(pastedImages)(
  "the signature below $id renders without the image",
  ({ from, input }) => {
    const body = parseMailBody(
      { format: "html", value: input?.html ?? "" },
      { from }
    );

    const signature = body.children.find(isSignature);

    expect(signature).toBeDefined();
    expect(
      renderMailBody({ ...body, children: signature ? [signature] : [] })
    ).not.toContain("<img");
  }
);
