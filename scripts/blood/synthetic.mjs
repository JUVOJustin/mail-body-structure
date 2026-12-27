import { test } from "vitest";

import { createMailThreads } from "../../dist/index.js";
import { textChecksum } from "../../dist/structure.js";
import { cases as nested } from "../../test/nested.fixture.ts";
import {
  bodyOf,
  formatsOf,
  optionsOf,
  storedHtmlMarkdown,
} from "../../test/sections.test-utils.ts";

const structureOf = (body, ranges) => ({
  version: 1,
  checksum: textChecksum(body),
  ranges,
});

export const synthetic = (compare) => {
  const suites = import.meta.glob(
    [
      "../../test/closings.fixture.ts",
      "../../test/cards.fixture.ts",
      "../../test/typed-text.fixture.ts",
      "../../test/quotes.fixture.ts",
      "../../test/threads.fixture.ts",
      "../../test/lexicon-*.fixture.ts",
    ],
    { eager: true }
  );

  for (const [file, { cases }] of Object.entries(suites)) {
    const [group] = file.split("/").at(-1).split(".");

    for (let i = 0; i < cases.length; i += 25) {
      test(`${group} ${i}`, () => {
        for (const item of cases.slice(i, i + 25)) {
          const opts = optionsOf(item);
          compare(
            group,
            item.id,
            bodyOf(item),
            opts,
            formatsOf(item).includes("text") ? item.rows : [],
            item
          );
        }
      });
    }
  }

  test("nested", () => {
    for (const item of nested) {
      const body =
        item.stored === undefined ? item.body : storedHtmlMarkdown(item.stored);

      const options = { ...item.options };

      if (item.structure) {
        options.structure = structureOf(body, item.structure);
      }

      if (item.thread) {
        const messages = item.thread.mails.map(({ structure, ...message }) => {
          const messageBody = message.body ?? body;

          return structure
            ? {
                ...message,
                body: messageBody,
                structure: structureOf(messageBody, structure),
              }
            : { ...message, body: messageBody };
        });

        options.thread = createMailThreads(messages).get(item.thread.at);
      }

      compare("nested", item.id, body, options);
    }
  });
};
