import { readdirSync, readFileSync } from "node:fs";

const directory = new URL(".", import.meta.url);

const quoted = /"(?:[^"\\\n]|\\.)*\\n(?:[^"\\\n]|\\.)*"/gu;
const template = /`(?:[^`$\\]|\\.)*\n(?:[^`$\\]|\\.)*`/gu;

// A literal that JSON cannot read, such as one with a `\x` escape, is skipped.
const decode = (literal: string) => {
  try {
    const value: unknown = JSON.parse(literal);

    return String(value);
  } catch {
    return "";
  }
};

// String literals with line breaks in the tests, which are mostly mail bodies.
export const testBodies = () => {
  const bodies = new Set<string>();

  for (const name of readdirSync(directory)) {
    if (!/\.test\.(?:ts|mjs)$/u.test(name)) {
      continue;
    }

    const source = readFileSync(new URL(name, directory), "utf-8");

    for (const [literal] of source.matchAll(quoted)) {
      const body = decode(literal);

      if (body) {
        bodies.add(body);
      }
    }

    for (const [literal] of source.matchAll(template)) {
      const body = decode(
        `"${literal
          .slice(1, -1)
          .replaceAll(/\\(?<char>[`$])/gu, "$<char>")
          .replaceAll('"', String.raw`\"`)
          .replaceAll("\n", String.raw`\n`)}"`
      );

      if (body) {
        bodies.add(body);
      }
    }
  }

  return [...bodies];
};
