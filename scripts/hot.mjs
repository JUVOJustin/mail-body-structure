import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { functionName } from "./clang.mjs";
import { compileForProfile, hotFile } from "./compile.mjs";
import { createWorkloads } from "./workloads.mjs";

const leastShare = 0.001;
const compiled = /^(?:blood\$|__blood_)/u;
const staging = mkdtempSync(path.resolve(".build-"));
const session = new Session();
const shares = new Map();

const repeat = (work, milliseconds) => {
  const end = performance.now() + milliseconds;

  while (performance.now() < end) {
    work();
  }
};

const record = ({ nodes, samples }) => {
  const names = new Map(
    nodes.map(({ callFrame, id }) => [id, callFrame.functionName])
  );

  const counts = new Map();

  for (const id of samples) {
    const name = names.get(id);

    if (compiled.test(name)) {
      const key = functionName(name);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  for (const [name, count] of counts) {
    shares.set(name, Math.max(shares.get(name) ?? 0, count / samples.length));
  }
};

const prepareLibrary = (level) => {
  const directory = path.join(staging, level);
  mkdirSync(directory);
  cpSync(path.resolve("package.json"), path.join(directory, "package.json"));
  cpSync(path.resolve("dist"), path.join(directory, "dist"), {
    recursive: true,
  });
  compileForProfile(path.join(directory, "dist/mail.wasm"), level);

  return import(pathToFileURL(path.join(directory, "dist/index.js")).href);
};

const profile = (library) =>
  Object.values(createWorkloads(library)).map((prepare) => {
    const work = prepare(library);
    repeat(work, 500);
    const started = session.post("Profiler.start");
    repeat(work, 1500);

    return Promise.all([started, session.post("Profiler.stop")]);
  });

try {
  session.connect();
  await session.post("Profiler.enable");
  await session.post("Profiler.setSamplingInterval", { interval: 200 });

  const inlined = await prepareLibrary("2");
  const separate = await prepareLibrary("z");

  const profiles = await Promise.all([
    ...profile(inlined),
    ...profile(separate),
  ]);

  for (const [, stopped] of profiles) {
    record(stopped.profile);
  }
} finally {
  session.disconnect();
  rmSync(staging, { force: true, recursive: true });
}

const hot = [...shares.keys()]
  .filter((name) => shares.get(name) >= leastShare)
  .toSorted();

if (hot.length === 0) {
  throw new Error("The profile names no compiled function.");
}

writeFileSync(hotFile, `${JSON.stringify(hot, null, 2)}\n`);

process.stdout.write(`${hot.length} hot functions\n`);
