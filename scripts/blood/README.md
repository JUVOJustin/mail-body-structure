# Standalone Blood in a local mail Worker

**Keep the current parser.** The standalone port fails the compatibility check on 3,675 of 6,717 cases. It can fold authored replies. Its text and HTML timings cannot answer how fast a functionally equivalent rewrite would be.

Only the stored directive path passed all of its comparisons. The public package, its production code and its tests are unchanged. This directory is a benchmark experiment.

## Correctness comes first

The [comparison](parity.mjs) records individual case IDs and exact matches against 0.15.0. It uses deep equality, including offsets, header metadata, evidence and nested children. HTML also includes projected text, structure, mentions and link warnings. Every case reconstructed its input text or its own HTML projection. Reconstruction by itself does not establish that the right content stayed visible.

| Output              | Identical | Checked | Match rate |
| ------------------- | --------: | ------: | ---------: |
| Text document       |     3,027 |   6,593 |      45.9% |
| Compact text        |     4,986 |   6,593 |      75.6% |
| HTML result         |        15 |     124 |      12.1% |
| Read v1 directives  |     6,593 |   6,593 |       100% |
| Write v1 directives |     6,593 |   6,593 |       100% |

- In 167 fixtures the port classified a total of 232 protected authored rows as a quote or signature. The release classified all of those rows as message text. Compact output also differed in 90 of these 167 fixtures. This count uses rows marked `T` in text fixtures, excluding documented limits. A layout signature may stay in compact output even though its classification is wrong.
- Native Blood and Wasm produced identical per-case verdicts. For the stored checks, both readers get the same snapshot and both writers get the same reference tree. These independent checks do not credit a matching round trip if both sides made the same mistake. Both builds passed the repository's 59 directive tests with [both directive APIs replaced](reader-check.mjs).
- The text survey sends the body of each section fixture through the text API, including fixtures originally specified for other formats. The nested suite uses its stored projection where applicable. These are differential checks on the given inputs, not a count of the package's complete test suite. Function-valued options and Map or Set internals cannot cross this JSON ABI.
- The [smaller verification suite](verify.mjs) also truncates and mutates each snapshot at every character, tests depth 32 and 33, CRLF boundaries, split surrogate pairs, signature evidence and round trips. The Worker checks all 30 timing inputs against the JS response on every launch before timing the warm batches.

### Results by fixture group

| Group | Cases | Exact result | Exact compact text | Authored rows misclassified |
| --- | --: | --: | --: | --: |
| Cards | 738 | 180 | 475 | 21 |
| Closings | 389 | 189 | 328 | 14 |
| Lexicon, closings | 257 | 159 | 222 | 0 |
| Lexicon, company | 744 | 542 | 740 | 0 |
| Lexicon, contact | 157 | 95 | 129 | 0 |
| Lexicon, headers | 597 | 461 | 484 | 48 |
| Lexicon, legal | 1,023 | 673 | 963 | 19 |
| Lexicon, speech | 240 | 115 | 218 | 30 |
| Quotes | 240 | 76 | 141 | 33 |
| Threads | 1,065 | 365 | 618 | 2 |
| Typed text | 984 | 123 | 551 | 65 |
| Nested | 159 | 49 | 117 | — |
| HTML clients | 124 | 15 | — | — |

## Local Wrangler results

On the stored corpus, Blood Wasm took **38.4% less warm time** by median (13.16 versus 21.37 µs per message). It was faster in all seven paired runs. Its median RSS was 5.30 MiB higher and its compressed upload was 24.13 KiB larger. The startup samples overlap. Wrangler reported zero active time twice for stored JS and unusually low values three times for text Wasm. All readings are retained. Treat startup as a noisy local estimate.

Text and HTML are diagnostic runs on examples where both builds returned the same output. Missing functionality reduces the work that Blood performs. **Do not extrapolate these timings to an equivalent parser.**

| API | Build | Startup ms | Ready ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| Text | JS | 68.30 | 1,642.56 | 177.18 | 617.84 | 179.59 | 179.59 | 250.90 | 105.79 |
| Text | Blood Wasm | 18.30 | 1,595.41 | 61.00 | 119.19 | 200.40 | 200.40 | 289.79 | 97.57 |
| HTML | JS | 71.90 | 1,562.54 | 129.72 | 530.49 | 181.97 | 181.97 | 427.20 | 151.84 |
| HTML | Blood Wasm | 22.20 | 1,523.53 | 58.39 | 82.17 | 200.39 | 200.39 | 370.60 | 139.49 |
| Stored | JS | 20.10 | 1,662.07 | 48.99 | 21.37 | 159.76 | 159.76 | 4.91 | 2.06 |
| Stored | Blood Wasm | 23.60 | 1,599.64 | 54.36 | 13.16 | 165.06 | 165.06 | 69.84 | 26.19 |

## Node diagnostics

| API | Build | Load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB |
| --- | --- | --: | --: | --: | --: | --: |
| Text | JS | 110.21 | 130.85 | 639.49 | 92.84 | 94.45 |
| Text | Blood native | 24.79 | 0.64 | 24.32 | 64.64 | 64.64 |
| Text | Blood Wasm | 5.42 | 15.40 | 46.95 | 89.94 | 89.94 |
| HTML | Blood native | 29.76 | 0.78 | 16.75 | 64.71 | 64.71 |
| HTML | Blood Wasm | 7.52 | 15.72 | 33.27 | 89.02 | 90.66 |
| HTML | JS | 165.68 | 121.11 | 581.43 | 94.31 | 95.34 |
| Stored | Blood Wasm | 4.98 | 3.19 | 7.81 | 65.55 | 66.50 |
| Stored | JS | 121.05 | 1.36 | 14.43 | 70.56 | 72.46 |
| Stored | Blood native | 27.94 | 0.48 | 7.23 | 72.74 | 74.31 |

## What ran in Workers

The package has no application Worker. The harness wraps the packed 0.15.0 release at `e2cb3cc` in a small [HTTP handler](worker.mjs). Both paths read the same JSON requests and produce complete JSON for each message. JS calls a release API and stringifies its result. Blood constructs and serializes the result in Wasm. Its only runtime JS is HTTP, UTF-8 transport, module initialization and benchmark instrumentation. There is no JS parser import, callback or fallback in the Blood Worker. The build extracts a subset of the existing multilingual lexicon into Blood constants.

- [Text](sections.blood) tracks byte and UTF-16 offsets together. A paired attribution and quote marker, or corroborating sender and date fields, can establish history. Quoted paragraphs alone stay visible. Fences and protected ranges suppress detection. Signatures use separators or a closing with identity and contact evidence. The [thread pass](thread.blood) preserves insertions between matching lines of a complete prior message from the same sender. Layout evidence keeps the text in compact output. These rules still disagree with the release, particularly on authored replies, ambiguous cards, thread evidence, disclaimers and nested history.
- [HTML](markup.blood) projects text and ranges from markup, then uses the text detector. [Link inspection](links.blood) handles mailbox and profile mentions and displayed versus destination hosts. This scanner lacks the full HTML tree repair and client-specific behavior of the release. The combined build can also project GFM through Blood's Markdown package. The rich body AST, renderer, annotations, full thread index, callback options and other public helpers remain outside the port.
- The [reader](stored.blood) validates directive syntax, line boundaries, coverage, nesting, continuations and evidence. It indexes UTF-16 boundaries only on non-ASCII input, borrows UTF-8 slices and escapes split surrogate pairs. The [writer](writer.blood) validates and emits v1 directives. Only reads are timed. Input snapshots come from 0.15.0 to isolate restoration from detection. The bridge expects well-formed UTF-8 and caps reusable scratch space at 32 MiB.

## Targets and optimization

[Workers supports Wasm SIMD, lacks threads and has partial experimental WASI support](https://developers.cloudflare.com/workers/runtime-apis/webassembly/). The [Wrangler bundler](https://developers.cloudflare.com/workers/wrangler/bundling/) imports a compiled module. The [bridge](bridge.mjs) instantiates once per module load, reuses a growing allocation, encodes directly into linear memory, and refreshes views after calls that may grow memory.

Blood's `wasm32-wasi` build imported `wasi_snapshot_preview1.proc_exit` and omitted the allocator exports this bridge needs. We inspected that build without timing it. Freestanding `wasm32` exposes the allocator, has zero imports, and needs no WASI services. The build uses Blood release optimization level 3 with SIMD enabled, specializes the dispatch constant per Worker so the compiler can discard unrelated APIs, then runs Binaryen. Native uses the combined shared library and Koffi.

The [optimization probe](optimize.mjs) compares unmodified release Wasm with two Binaryen passes in Node. It verifies outputs, rotates order and takes the median of nine batches after warmup. These gzip sizes cover the module alone. We picked `-Oz` for the smallest uploads across all three Workers. It was not the fastest in every microbenchmark.

| API | Release bytes gzip | -O3 bytes gzip | -Oz bytes gzip | Release µs | -O3 µs | -Oz µs |
| --- | --: | --: | --: | --: | --: | --: |
| Text | 104,025 | 100,063 | 98,972 | 29.75 | 29.34 | 28.94 |
| HTML | 148,882 | 142,923 | 141,810 | 14.48 | 14.10 | 15.85 |
| Stored | 27,379 | 26,034 | 25,818 | 5.72 | 6.44 | 6.27 |

## Method

The [corpus](cases.mjs) contains 12 synthetic text messages, six HTML messages and 12 stored snapshots. It includes a German reply with Outlook history, a fenced example, protected text, an inline answer, mentions, link warnings, Gmail history, a 12-level chain, 160 repeated lines and truncated HTML with 32 open blockquotes. All 30 must pass complete output comparisons before reporting timings. This small corpus is useful for diagnostics only. It cannot represent the cost of the missing rules.

Each row summarizes seven fresh processes. JS and Wasm alternate first position in each pair. Startup is active time reported by a separate `wrangler check startup` profile. Ready includes local Wrangler process creation and bundling. First is one POST immediately after the ready log. These intervals overlap and should not be added. Dry-run upload figures include the wrapper and Wasm. Nothing was deployed.

Warm times use an external clock because [Worker timers](https://developers.cloudflare.com/workers/runtime-apis/web-standards/) can remain fixed during CPU work. Each process runs one warmup batch and five timed batches of 360 text, 360 HTML or 4,800 stored calls apiece. Each batch returns the sum of serialized lengths for validation. HTTP overhead is amortized over the batch. We take the median per process, then the median across processes. The previous hybrid experiment used a smaller corpus and counted sections without serializing every result. Its numbers are not directly comparable.

RSS and peak RSS are Linux VmRSS and VmHWM after the batches for the workerd child with the largest CPU tick increase, required to exceed twice the runner-up's increase. These measurements include runtime and development infrastructure. They do not measure production isolate memory or edge cold starts. Node uses a fresh process for each sample with rotating target order. Node load includes dynamic import and native binding or synchronous Wasm compilation. The JS stored import loads the public module graph, while Wrangler tree-shakes its Worker. Node measures calls in-process with the same serialized output contract.

## Reproduce

Measured on Linux x86-64, AMD EPYC 9645, Node 24.21.0, pnpm 12.16.1, [Blood 0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), Clang and LLD 21.1.8, Binaryen 120, Wrangler 4.177.0, workerd 1.20261217.1 and compatibility date 2026-12-01. Use a Linux host with `blood`, `clang`, `wasm-ld` and `wasm-opt` on PATH and port 9898 available. The [Blood skill](https://github.com/anomalyco/blood/blob/040de872fa75d8a6e53ceda49de0089a7ca01bb4/skills/blood/SKILL.md) covers toolchain installation.

Use the locked Blood packages with a populated package cache or allow the compiler to fetch them. Run these setup and verification commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm run build
tools=$(mktemp -d)
npm install --prefix "$tools" wrangler@4.177.0 koffi@2.15.1
export PATH="$tools/node_modules/.bin:$PATH"
export NODE_PATH="$tools/node_modules"
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true
cd scripts/blood
node catalog.mjs
blood check
blood test
blood lint
node build.mjs
node verify.mjs
cd ../..
```

The two strict checks below currently fail. Each writes the per-case results to `scripts/blood/dist/parity.json` before asserting zero mismatches. Run them separately. Append `test/directives.test.ts` to run just the directive suite.

```sh
pnpm exec vitest run --config scripts/blood/vitest.config.mjs
BLOOD_TARGET=native pnpm exec vitest run --config scripts/blood/vitest.config.mjs
```

To reproduce the diagnostic timings independently of the wider compatibility check, run the following from the repository root. [Raw samples](samples.csv) include all rounds. New reports, binaries and the most recent startup profile are written under the ignored `dist/` directory in `scripts/blood`. The build also uses disposable per-API packages in the root build output.

```sh
cd scripts/blood
node optimize.mjs
node run.mjs 7
node node.mjs 7
node report.mjs
```
