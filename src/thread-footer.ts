import { standaloneImage } from "./signature-evidence.ts";

// Reference matching preserves link targets, letter case, digits and internal
// whitespace. A changed destination or telephone number means a different card.
export const footerKey = (
  lines: readonly string[],
  start: number,
  end: number,
  normalizeLine?: (line: string) => string
) => {
  if (end - start < 3 || end - start > 24) {
    return;
  }

  let length = 0;

  for (let i = start; i < end; i += 1) {
    length += lines[i].length + 1;

    if (length > 4096) {
      return;
    }
  }

  const rows = lines.slice(start, end);

  if (normalizeLine) {
    for (const [i, line] of rows.entries()) {
      if (standaloneImage.test(line)) {
        rows[i] = normalizeLine(line);
      }
    }
  }

  return rows.join("\n");
};

// Imported examples, forwarded copies and quotations cannot establish ownership.
export const copiedContext =
  /^(?:\s*>|\s*(?:`{3}|~{3})|\s*(?:[-_]+\s*)?(?:forwarded message|original message|begin forwarded message|weitergeleitete nachricht|anfang der weitergeleiteten|message transféré|転送メッセージ|الرسالة المعاد توجيهها)|\s*(?:from|von|de|da|van|od|差出人|من)\s*[:：])/iu;

export const delimitedFooterKey = (
  rows: string[],
  normalizeLine?: (line: string) => string
) => {
  const marker = rows.lastIndexOf("-- ");

  if (marker < 1 || rows.some((line) => copiedContext.test(line))) {
    return;
  }

  let before = marker - 1;

  while (before >= 0 && !rows[before].trim()) {
    before -= 1;
  }

  if (before < 0 || /[:：]$/u.test(rows[before].trimEnd())) {
    return;
  }

  let end = rows.length;

  while (end > marker + 1 && !rows[end - 1].trim()) {
    end -= 1;
  }

  let start = marker + 1;

  while (start < end && !rows[start].trim()) {
    start += 1;
  }

  return footerKey(rows, start, end, normalizeLine);
};
