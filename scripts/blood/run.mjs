/* oxlint-disable no-await-in-loop -- Keep each process and timed batch isolated. */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { corpus, parser, repeats } from "./cases.mjs";

const median = (rows) =>
  rows.toSorted((a, b) => a - b)[Math.floor(rows.length / 2)];

const port = 9898;

const flags = [
  "--name",
  "mail-body-structure",
  "--minify",
  "--compatibility-date",
  "2026-12-01",
];

const size = (entry) => {
  const log = execFileSync(
    "wrangler",
    ["deploy", entry, "--dry-run", ...flags],
    { encoding: "utf-8" }
  );

  const [, raw, gzip] =
    /Total Upload: (?<raw>[\d.]+) KiB \/ gzip: (?<gzip>[\d.]+) KiB/u.exec(log);

  return { raw: Number(raw), gzip: Number(gzip) };
};

const startup = (entry) => {
  const log = execFileSync(
    "wrangler",
    [
      "check",
      "startup",
      `--args=${[entry, ...flags].join(" ")}`,
      "--outfile",
      "dist/startup.cpuprofile",
    ],
    { encoding: "utf-8" }
  );

  const [, active] = /Active: (?<ms>[\d.]+) ms/u.exec(log);

  return Number(active);
};

const runtimes = (parent) => {
  const rows = execFileSync("ps", ["-eo", "pid=,ppid=,comm="], {
    encoding: "utf-8",
  })
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/u));

  const children = (pid) =>
    rows
      .filter(([, ppid]) => ppid === pid)
      .flatMap(([id, , name]) => (name === "workerd" ? [id] : children(id)));

  return children(String(parent));
};

const usage = (pid) => {
  const status = readFileSync(`/proc/${pid}/status`, "utf-8");
  const cpu = readFileSync(`/proc/${pid}/stat`, "utf-8").split(" ");

  return {
    ticks: Number(cpu[13]) + Number(cpu[14]),
    rss: Number(/VmRSS:\s+(?<kib>\d+)/u.exec(status)[1]) / 1024,
    peak: Number(/VmHWM:\s+(?<kib>\d+)/u.exec(status)[1]) / 1024,
  };
};

const post = async (cases, n) => {
  const body = JSON.stringify({ cases, repeats: n });
  const start = performance.now();

  const response = await fetch(`http://127.0.0.1:${port}/`, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(30_000),
  });

  const value = await response.text();
  const ms = performance.now() - start;
  assert.equal(response.status, 200, value.slice(0, 500));

  return { ms, value: JSON.parse(value) };
};

const timeProbes = async (probes) => {
  const measurements = {};

  for (const [label, { batch, reference }] of Object.entries(probes)) {
    const check = await post(batch);
    assert.deepEqual(check.value, reference, label);
    const times = [];
    const count = 10;

    const total = reference.reduce(
      (sum, item) => sum + JSON.stringify(item).length,
      0
    );

    for (let i = 0; i < 5; i += 1) {
      const result = await post(batch, count);
      assert.equal(result.value, total * count);
      times.push(result.ms / count);
    }

    measurements[label] = median(times);
  }

  return measurements;
};

const local = async (entry, cases, n, expected, probes) => {
  const start = performance.now();

  const child = spawn(
    "wrangler",
    [
      "dev",
      entry,
      "--local",
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--no-show-interactive-dev-session",
      ...flags,
    ],
    { detached: true, stdio: ["ignore", "pipe", "pipe"] }
  );

  const exit = once(child, "exit");

  try {
    let log = "";
    child.stderr.on("data", (chunk) => {
      log += chunk;
    });
    const ready = Promise.withResolvers();
    child.stdout.on("data", (chunk) => {
      log += chunk;

      if (log.includes("Ready on ")) {
        ready.resolve();
      }
    });
    const timer = setTimeout(() => ready.reject(new Error(log)), 30_000);

    try {
      await Promise.race([
        ready.promise,
        exit.then(() => {
          throw new Error(log);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }

    const load = performance.now() - start;
    const first = await post(cases.slice(0, 1), 1);
    const check = await post(cases);
    assert.deepEqual(check.value, expected);

    const lengths = expected.map((result) => JSON.stringify(result).length);

    assert.equal(first.value, lengths[0]);
    const sum = lengths.reduce((a, b) => a + b, 0) * n;
    const pids = runtimes(child.pid);
    const before = pids.map(usage);
    const times = [];

    for (let i = 0; i < 6; i += 1) {
      const result = await post(cases, n);
      assert.equal(result.value, sum);

      if (i > 0) {
        times.push((result.ms * 1000) / (n * cases.length));
      }
    }

    const [active, other] = pids
      .map((pid, i) => {
        const after = usage(pid);

        return { ...after, ticks: after.ticks - before[i].ticks };
      })
      .toSorted((a, b) => b.ticks - a.ticks);

    assert.ok(
      active.ticks > 2 * (other?.ticks ?? 0),
      "ambiguous workerd CPU usage"
    );

    return {
      load,
      first: first.ms,
      warm: median(times),
      rss: active.rss,
      peak: active.peak,
      ...(await timeProbes(probes)),
    };
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      process.kill(-child.pid, "SIGTERM");
    }

    await exit;
  }
};

const rounds = Number(process.argv[2] ?? 7);
const selected = process.argv.at(3);
const results = {};
const inputs = await corpus();
const release = selected === "release" || selected === "mixed";
const walker = selected === "walker" || release;
const probes = {};

if (selected === "mixed") {
  inputs.mixed = inputs.full;
} else if (walker) {
  const sources = [...inputs.html];

  const history = Array.from(
    { length: 120 },
    (_, i) => `<blockquote type="cite"><p>Earlier reply ${i} &amp; details.</p>`
  ).join("");

  sources.push([`<p>Ready?</p>${history}${"</blockquote>".repeat(120)}`]);

  inputs[selected] = sources.flatMap(([body, args]) => [
    [body, { id: 2, module: "html", method: "parseHtmlEmailBody", args }],
    [
      body,
      {
        id: 18,
        module: "convert",
        args: { ...args, input: "html", output: "markdown" },
      },
    ],
  ]);

  if (release) {
    const full = await parser("full", "js");

    const styled =
      '<span style="display:inline;visibility:visible;font-weight:bold;font-style:italic;text-decoration:underline;color:#123">Update</span>';

    const table = "<table><tr><td>Sent</td><td>Friday</td></tr></table>";

    for (const [label, source] of [
      ["nested", sources.at(-1)[0]],
      ["authoredTables", table.repeat(120)],
      ["styled", `<div>${styled.repeat(120)}</div>`],
      [
        "tables",
        `<p>Ready?</p><blockquote type="cite">${table.repeat(120)}</blockquote>`,
      ],
    ]) {
      const batch = inputs[selected]
        .slice(-2)
        .map(([, args]) => [source, args]);

      const wire = JSON.stringify(
        batch.map(([html, args]) => full(html, args))
      );

      probes[label] = { batch, reference: JSON.parse(wire) };
    }
  }
}

if (selected && !Object.hasOwn(inputs, selected)) {
  throw new RangeError("Unknown scenario");
}

await fetch("data:,warm").then((r) => r.text());

for (const [scenario, cases] of Object.entries(inputs)) {
  if (selected && selected !== scenario) {
    continue;
  }

  const parse = await parser(walker ? "full" : scenario, "js");

  const serialized = JSON.stringify(
    cases.map(([body, arg]) => parse(body, arg))
  );

  const expected = JSON.parse(serialized);

  const entries = walker
    ? [
        "dist/full-js.mjs",
        ...(release ? [] : ["dist/full-compact.mjs"]),
        release ? "dist/full-balanced.mjs" : "dist/full-walker.mjs",
        "dist/full-ranges.mjs",
      ]
    : ["js", "blood", "compact"].map((kind) => `dist/${scenario}-${kind}.mjs`);

  if (release && existsSync("dist/full-previous.mjs")) {
    entries.splice(1, 0, "dist/full-previous.mjs");
  }

  if (scenario === "full") {
    entries.push("dist/full-balanced.mjs");

    if (existsSync("dist/full-previous.mjs")) {
      entries.push("dist/full-previous.mjs");
    }
  }

  for (const entry of entries) {
    results[entry] = { ...size(entry), samples: [] };
  }

  for (let i = 0; i < rounds; i += 1) {
    for (const entry of entries) {
      const sample = await local(
        entry,
        cases,
        walker ? repeats.full : repeats[scenario],
        expected,
        probes
      );

      sample.active = startup(entry);
      results[entry].samples.push(sample);
      process.stderr.write(`${entry} ${JSON.stringify(sample)}\n`);
      writeFileSync(
        selected ? `dist/local-${selected}.json` : "dist/local.json",
        JSON.stringify(results, null, 2)
      );
    }

    entries.push(entries.shift());
  }
}
