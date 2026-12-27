# Blood and WebAssembly in a local mail Worker

**Keep JavaScript for this Worker.** The Wasm variants took 14.5% more time per warm text message, 2.9% more per HTML message and 11.0% more per stored read by median. JS had lower warm times in six of seven paired runs for text and stored mail and five of seven for HTML. The ranges overlapped in all three workloads. The startup samples point in both directions. Wasm added 3.81–6.40 KiB gzip, with median process RSS roughly 1 MiB higher.

In Node, Wasm had the lowest median warm time for text. Native Blood was fastest for HTML. Neither result carried over to a consistent win in Wrangler. This is a partial port. It cannot predict how a full Blood rewrite of the detection engine would perform.

## What ran

This experiment uses the packed 0.15.0 build at `e2cb3cc`. The library has no Wrangler entry point. The [same Worker](worker.mjs) wraps each API in both builds. No application bindings, external services or deployments are involved.

- **Text and HTML** run the complete `parseEmailBody` and `parseHtmlEmailBody` pipelines. In the hybrid build [Blood](sections.blood) scans UTF-16 line boundaries and groups rows into sections. JavaScript still handles client markup, language catalogs, quote and signature detection, nesting, empty signatures and object construction. The build substitutes two functions in disposable copies of the packed library. The published package stays unchanged.
- **Stored** runs `readMailDirectives` on snapshots written by 0.15.0. The [Blood reader](stored.blood) parses the v1 grammar and validates offsets, evidence, coverage, headers, nesting and continuations. It rejects a boundary inside CRLF and nesting beyond 32 levels. JavaScript copies the body and directives in and builds the returned objects from the validated records. This Worker imports no JS parser on the Blood side.
- The [bridge](bridge.mjs) reuses scratch space sized to the largest call so far. The measured batches include encoding, copies, calls and JS result construction. JS can inspect a string in place. The Blood reader receives a UTF-16 copy of the entire body even for a short snapshot. These measurements do not separate the cost of copying from the cost of parsing.

## Local Workers

| Workload | Build | Startup ms | Ready ms | First ms | Warm µs/mail | RSS MiB | Upload KiB | Gzip KiB |
| --- | --- | --: | --: | --: | --: | --: | --: | --: |
| Text | JS | 47.9 | 1,312 | 120.0 | 1,079 | 176.8 | 250.92 | 105.77 |
| Text | Hybrid Wasm | 50.6 | 1,348 | 116.9 | 1,235 | 177.6 | 263.23 | 111.72 |
| HTML | JS | 54.0 | 1,244 | 96.5 | 1,305 | 175.6 | 427.22 | 151.83 |
| HTML | Hybrid Wasm | 53.7 | 1,296 | 99.7 | 1,343 | 176.6 | 439.52 | 158.23 |
| Stored | JS | 15.4 | 1,270 | 39.8 | 5.96 | 158.2 | 4.93 | 2.06 |
| Stored | Blood Wasm | 17.3 | 1,127 | 41.8 | 6.61 | 159.6 | 13.38 | 5.87 |

The median peak RSS equaled the median final RSS in each row.

Each row summarizes seven fresh processes. Within each scenario JS and Wasm alternate which goes first. Startup is the active time sampled by `wrangler check startup` during a separate local module import. Ready is wall time from spawning `wrangler dev --local` until its ready log, including bundling. First is the first loopback POST after that log, parsing one message. The three measures overlap in scope and should not be added.

Warm time is the median across processes of each process's median of five sequential HTTP batches after a full-output check and one warmup batch. Each time is divided by the number of messages. Timings include request and response overhead, amortized over a batch. The caller uses a monotonic clock outside the Worker. RSS and peak RSS are Linux VmRSS and VmHWM of the workerd process doing the parsing, sampled after the batches. The harness selects the workerd child with the largest CPU tick increase and requires more than twice the runner-up's increase. These figures include the runtime and local development infrastructure. They cannot establish production isolate memory or edge cold starts.

Sizes are Wrangler's total upload and gzip estimates from minified dry runs, including the wrapper and any Wasm. Blood emits both exports in one freestanding module (11,759 bytes, zero imports). Each Wasm Worker pays for both exports. The measured runs used per-entry filenames for byte-identical binaries. Sharing one filename in the build script changed dry-run sizes by at most 0.01 KiB and left gzip sizes unchanged.

## Native Blood and Wasm in Node

| Workload | Build | Load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB |
| --- | --- | --: | --: | --: | --: | --: |
| Text | JS | 98.19 | 101.27 | 1,038 | 91.8 | 92.5 |
| Text | Hybrid native | 105.24 | 95.82 | 1,035 | 99.9 | 101.1 |
| Text | Hybrid Wasm | 94.54 | 101.05 | 950 | 92.9 | 93.4 |
| HTML | JS | 98.50 | 80.45 | 1,105 | 91.0 | 91.0 |
| HTML | Hybrid native | 124.22 | 83.19 | 985 | 99.9 | 100.1 |
| HTML | Hybrid Wasm | 107.73 | 77.52 | 1,133 | 93.0 | 93.0 |
| Stored | JS | 92.84 | 0.87 | 4.77 | 70.6 | 73.4 |
| Stored | Blood native | 19.68 | 0.31 | 5.25 | 73.1 | 74.7 |
| Stored | Blood Wasm | 3.81 | 1.01 | 4.67 | 66.0 | 67.8 |

Each sample uses a fresh Node process with the inputs prepared before import. Order rotates across the three builds. Load measures dynamic import including any native binding or synchronous Wasm compilation and instantiation. First and warm calls are in-process. RAM covers the entire Node process. For stored mail the public JS entry loads the library's module graph, while the two Blood builds load only their reader and bridge. Wrangler tree-shakes its JS bundle. The Node import difference therefore does not predict a Worker startup saving. Native Blood uses Koffi and is a host comparison only.

## Inputs and checks

The [synthetic corpus](cases.mjs) uses six text messages, three HTML messages and six stored snapshots. The first text and stored input is a German reply with a card and Outlook history. The first HTML input includes client-marked signature and quote blocks. Other cases include an inline correction, a fenced example, twelve quotation levels, a long message with 160 repeated lines, and truncated HTML with 32 open blockquotes. Batches repeat each set 10, 12 and 2,000 times respectively (60, 36 and 12,000 calls).

The [differential checks](verify.mjs) compare full objects, source reconstruction and compact output. They truncate and corrupt each stored example at every character, validate all four signature evidence values, and exercise depth limits, forwards and invalid offsets. The Worker also checks the JSON response for every input against JS before warm timing and checks the total section count for each batch. The workloads are synthetic and small. Run the harness again on a target machine before relying on small differences.

All 8,354 tests passed on each of the three builds. For the experimental runs, the [Vitest configuration](vitest.config.mjs) routes public entry imports to the built candidate and leaves internal source tests on the original TypeScript. This keeps the catalog classes identical to those loaded dynamically by the source checks.

## Reproduce

Measured on Linux x86-64, AMD EPYC 9645, Node 24.21.0, pnpm 12.16.1, [Blood 0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), Clang and LLD 21.1.8, Wrangler 4.177.0, workerd 1.20261217.1 and compatibility date 2026-12-01. Use a Linux host with `blood`, `clang` and `wasm-ld` on PATH and port 9898 available. The [Blood skill](https://github.com/anomalyco/blood/blob/040de872fa75d8a6e53ceda49de0089a7ca01bb4/skills/blood/SKILL.md) covers toolchain installation.

From the repository root, install the benchmark-only tools outside the package.

```sh
pnpm install --frozen-lockfile
pnpm run build
tools=$(mktemp -d)
npm install --prefix "$tools" wrangler@4.177.0 koffi@2.15.1
export PATH="$tools/node_modules/.bin:$PATH"
export NODE_PATH="$tools/node_modules"
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true
cd scripts/blood
blood test
blood check
blood lint
node build.mjs
node verify.mjs
node run.mjs 7
node node.mjs 7
node report.mjs
```

[Recorded samples](samples.csv) use milliseconds for startup, load and first call, microseconds per message for warm calls, MiB for process memory and KiB for uploads. The runner writes fresh JSON, CSV, binaries and the last CPU profile under the ignored `dist/` directory. From the repository root, run the existing tests against the experimental builds with the same environment.

```sh
pnpm exec vitest run --config scripts/blood/vitest.config.mjs
BLOOD_TARGET=native pnpm exec vitest run --config scripts/blood/vitest.config.mjs
```
