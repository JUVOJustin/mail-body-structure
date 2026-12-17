import assert from "node:assert/strict";

import {
  compactMailText,
  readMailDirectives,
  writeMailDirectives,
} from "../src/index.ts";
import type { MailSection } from "../src/index.ts";

const assertSectionOffsets = (
  source: string,
  section: MailSection,
  bounded?: readonly [number, number]
) => {
  assert.ok(section.start >= 0);
  assert.ok(section.end >= section.start);
  assert.equal(
    source.slice(section.start, section.end),
    section.value,
    `section ${section.start}-${section.end} does not match its source`
  );

  if (bounded) {
    assert.ok(section.start >= bounded[0]);
    assert.ok(section.end <= bounded[1]);
  }

  for (const mail of section.quoted ?? []) {
    assert.equal(
      source.slice(mail.start, mail.end),
      mail.value,
      `quoted mail ${mail.start}-${mail.end} does not match its source`
    );

    for (const child of mail.children) {
      assertSectionOffsets(source, child, [mail.start, mail.end]);
    }
  }
};

export const assertLosslessSections = (
  source: string,
  sections: readonly MailSection[]
) => {
  let next = 0;

  for (const section of sections) {
    assert.equal(section.start, next);
    assertSectionOffsets(source, section);
    next = section.end;
  }

  assert.equal(next, source.length);
  const directives = writeMailDirectives(source, sections);
  const restored = readMailDirectives(source, directives);
  assert.ok(restored);
  assert.equal(writeMailDirectives(source, restored), directives);
  assert.equal(
    compactMailText(source, restored),
    compactMailText(source, sections)
  );
};
