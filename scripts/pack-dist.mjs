import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const distDir = path.resolve("dist");
const lexiconDir = path.join(distDir, "lexicon");
const skipLexicon = new Set(["catalog.js", "spelling.js"]);

const tokenAlphabet =
  "!\"#&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz|}~";

const tokens = [
  ...[...tokenAlphabet].map((char) => `$${char}`),
  ...[...tokenAlphabet].map((char) => `%${char}`),
];

const forbidden = /[;>#~$%`\n\r]/u;

const minSaving = 8;
const minCandidateLength = 4;
const maxCandidateLength = 256;

const isTokenPrefix = (text, at) => text[at] === "$" || text[at] === "%";

const collectBuckets = (text) => {
  const buckets = new Map();
  const limitEnd = text.length - minCandidateLength;

  for (let at = 0; at <= limitEnd; at += 1) {
    const gram = text.slice(at, at + minCandidateLength);
    const list = buckets.get(gram);

    if (list) {
      list.push(at);
    } else {
      buckets.set(gram, [at]);
    }

    if (isTokenPrefix(text, at)) {
      at += 1;
    }
  }

  return buckets;
};

const sharedLength = (text, left, right) => {
  const limit = Math.min(maxCandidateLength, right - left, text.length - right);
  let shared = minCandidateLength;

  while (
    shared < limit &&
    text.codePointAt(left + shared) === text.codePointAt(right + shared)
  ) {
    shared += 1;
  }

  return shared;
};

const candidateLengths = (shared) => {
  if (shared > 16) {
    return [shared, Math.floor(shared / 2), 12, 8];
  }

  if (shared > 8) {
    return [shared, 8];
  }

  return [shared];
};

const savingFor = (text, positions, sub) => {
  let count = 0;
  let nextAllowed = 0;

  for (const pos of positions) {
    if (pos >= nextAllowed && text.startsWith(sub, pos)) {
      count += 1;
      nextAllowed = pos + sub.length;
    }
  }

  if (count < 2) {
    return 0;
  }

  const bytes = Buffer.byteLength(sub);

  return count * (bytes - 2) - (bytes + 1);
};

const bestReplacement = (text) => {
  const buckets = collectBuckets(text);
  let bestSub = "";
  let bestSave = 0;
  const seen = new Set();

  for (const positions of buckets.values()) {
    if (positions.length < 2) {
      continue;
    }

    const maxLen = Math.min(maxCandidateLength, text.length - positions[0]);

    if (positions.length * (maxLen - 2) - (maxLen + 1) <= bestSave) {
      continue;
    }

    for (let index = 1; index < positions.length; index += 1) {
      const left = positions[index - 1];
      const shared = sharedLength(text, left, positions[index]);

      for (const rawLength of candidateLengths(shared)) {
        const length =
          rawLength >= minCandidateLength &&
          isTokenPrefix(text, left + rawLength - 1)
            ? rawLength - 1
            : rawLength;

        if (length < minCandidateLength) {
          continue;
        }

        const sub = text.slice(left, left + length);

        if (seen.has(sub) || sub.includes("\n") || sub.includes("\r")) {
          continue;
        }

        seen.add(sub);

        const save = savingFor(text, positions, sub);

        if (save > bestSave) {
          bestSave = save;
          bestSub = sub;
        }
      }
    }
  }

  return { save: bestSave, sub: bestSub };
};

const replaceTokens = (text, sub, token) => {
  let out = "";
  let at = 0;

  while (true) {
    const found = text.indexOf(sub, at);

    if (found === -1) {
      return out + text.slice(at);
    }

    if (found > 0 && isTokenPrefix(text, found - 1)) {
      out += text.slice(at, found + 1);
      at = found + 1;
      continue;
    }

    out += `${text.slice(at, found)}${token}`;
    at = found + sub.length;
  }
};

const compress = (raw) => {
  let current = raw;
  const dict = [];

  for (const token of tokens) {
    const { save, sub } = bestReplacement(current);

    if (save < minSaving) {
      break;
    }

    dict.push(sub);
    current = replaceTokens(current, sub, token);
  }

  return { body: current, dict: dict.join("\n") };
};

const rawString = (text) => {
  if (text.includes("`") || text.includes("${") || text.endsWith("\\")) {
    return JSON.stringify(text);
  }

  return `String.raw\`${text}\``;
};

const collectFileData = (file, originalSource, mod, Concept) => {
  const concepts = [];
  const extraExports = [];

  for (const [exportName, value] of Object.entries(mod)) {
    if (value instanceof Concept) {
      const langs = {};

      for (const [language, terms] of Object.entries(value.terms)) {
        if (Array.isArray(terms)) {
          if (forbidden.test(language)) {
            throw new Error(
              `Unsupported character in language ${language} (${file})`
            );
          }

          for (const term of terms) {
            if (forbidden.test(term)) {
              throw new Error(
                `Unsupported character in term ${JSON.stringify(term)} (${file}:${exportName}:${language})`
              );
            }
          }

          langs[language] = terms;
        }
      }

      concepts.push({ exportName, langs, name: value.name });
    } else {
      const reExport = new RegExp(
        `^export\\s*\\{[^}]*\\b${exportName}\\b[^}]*\\}\\s*from\\s*["'][^"']+["'];?`,
        "mu"
      ).exec(originalSource);

      if (!reExport) {
        throw new Error(
          `Unexpected non-Concept export ${exportName} in ${file}`
        );
      }

      extraExports.push(reExport[0]);
    }
  }

  return { concepts, extraExports };
};

const packLexicon = async () => {
  const catalog = await import(
    pathToFileURL(path.join(lexiconDir, "catalog.js")).href
  );

  const { Concept, unpackLexicon } = catalog;

  const files = readdirSync(lexiconDir)
    .filter((name) => name.endsWith(".js") && !skipLexicon.has(name))
    .toSorted();

  const loaded = await Promise.all(
    files.map(async (file) => {
      const fullPath = path.join(lexiconDir, file);
      const originalSource = readFileSync(fullPath, "utf-8");
      const mod = await import(`${pathToFileURL(fullPath).href}?pack=1`);

      return { file, fullPath, mod, originalSource };
    })
  );

  for (const { file, fullPath, mod, originalSource } of loaded) {
    const { concepts, extraExports } = collectFileData(
      file,
      originalSource,
      mod,
      Concept
    );

    const serialized = concepts
      .map(({ langs }) =>
        Object.entries(langs)
          .map(([language, terms]) => `${language}>${terms.join(";")}`)
          .join("#")
      )
      .join("~");

    const { dict, body } = compress(serialized);
    const loader = unpackLexicon(dict, body);

    for (let at = 0; at < concepts.length; at += 1) {
      const expected = JSON.stringify(concepts[at].langs);
      const actual = JSON.stringify(loader(at));

      if (actual !== expected) {
        throw new Error(
          `Roundtrip mismatch for ${file}:${concepts[at].exportName}`
        );
      }
    }

    const lines = [
      'import { packedConcept, unpackLexicon } from "./catalog.js";',
      ...extraExports,
      `const _l = /* @__PURE__ */ unpackLexicon(${rawString(dict)}, ${rawString(body)});`,
      ...concepts.map(
        ({ exportName, name }, index) =>
          `export const ${exportName} = /* @__PURE__ */ packedConcept(${JSON.stringify(name)}, _l, ${index});`
      ),
      "",
    ];

    writeFileSync(fullPath, lines.join("\n"));
  }
};

const pureInitializer =
  /^(?<decl>(?:export )?const \w+ = )(?<call>new (?:Pattern|Marked|Set|Map|WeakSet|WeakMap)|(?:word|stem|part|line|start)Pattern|perRow|Object\.fromEntries|concept)\(/gmu;

const annotatePure = (directory) => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      annotatePure(fullPath);
    } else if (
      entry.name.endsWith(".js") &&
      (directory !== lexiconDir || skipLexicon.has(entry.name))
    ) {
      const source = readFileSync(fullPath, "utf-8");

      const annotated = source.replaceAll(
        pureInitializer,
        "$<decl>/* @__PURE__ */ $<call>("
      );

      if (annotated !== source) {
        writeFileSync(fullPath, annotated);
      }
    }
  }
};

await packLexicon();

annotatePure(distDir);
