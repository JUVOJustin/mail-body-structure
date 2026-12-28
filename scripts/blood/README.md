# Blood mail parser for Cloudflare Workers

This is an experimental implementation of the 0.15.0 public APIs. The npm entry points and production source are unchanged. The experiment measures output parity on named inputs. Keep the release in production until real workloads and edge resource limits have also been evaluated.

## Blood 0.0.25 with html-parser v0.10.0

**Use balanced for the next Worker trial.** After the deployment-size pass, the balanced gzip upload fell from 759.26 to **610.64 KiB** (−148.62 KiB / −19.6%), bringing its ratio against JS from 3.93× down to **3.16×** (1,512.70 KiB uncompressed). On the mixed workload its median warm latency fell by 54.9% versus JS and by 4.7% versus the prior Blood ranges build. It beat JS in all eight warm, active startup and first-POST rounds, and beat the previous build in four of eight warm rounds and all eight RSS rounds. Mixed process RSS was 183.66 MiB—34.17 MiB below the previous build, 34.85 MiB below compact ranges and 1.36 MiB above JS.

For HTML, balanced cut median warm latency by 49.1% against JS and by 17.1% against the previous Blood build, beating both in all eight warm rounds and compact ranges in five. Active startup fell by 74.2% versus JS and first-POST latency fell by 52.9%. Balanced also used 6.66 MiB less process RSS than JS in this workload (beating JS in all eight rounds) and 35.92 MiB less than the previous build. On 120 nested quotes the median for sections plus Markdown fell from 4.87 ms (JS) and 3.73 ms (previous) to 2.88 ms, and on 120 styled spans from 1.90 ms (JS) to 1.13 ms. On the two 120-table stress tests balanced was slightly slower than the previous Blood build (2.14 vs 2.09 ms quoted; 2.25 vs 2.15 ms authored, with JS at 2.37 and 2.23 ms).

Compact ranges saved another 1.05 KiB gzip (609.59 KiB mixed, 609.58 KiB HTML) at the cost of 34.85 MiB more mixed RSS and 36.95 MiB more HTML RSS than balanced.

| Mixed · full Worker | Active ms | Ready ms | First ms | Warm µs/call | RSS MiB | gzip KiB |
| --- | --: | --: | --: | --: | --: | --: |
| JS 0.15.0 · parse5 | 51.65 | 989.15 | 78.85 | 225.03 | 182.30 | 193.28 |
| Blood 0.0.23 · previous ranges | 13.35 | 901.89 | 36.88 | 106.36 | 217.83 | 760.01 |
| Blood 0.0.25 · balanced | 13.85 | 939.63 | 35.46 | 101.38 | 183.66 | 610.64 |
| Blood 0.0.25 · compact ranges | 13.40 | 924.50 | 45.59 | 95.64 | 218.51 | 609.59 |

| HTML · full Worker | Active ms | Ready ms | First ms | Warm µs/call | RSS MiB | gzip KiB |
| --- | --: | --: | --: | --: | --: | --: |
| JS 0.15.0 · parse5 | 42.40 | 890.26 | 66.54 | 563.09 | 187.75 | 193.28 |
| Blood 0.0.23 · previous ranges | 11.40 | 758.94 | 34.47 | 345.82 | 217.01 | 760.01 |
| Blood 0.0.25 · balanced | 10.95 | 755.87 | 31.37 | 286.85 | 181.09 | 610.64 |
| Blood 0.0.25 · compact ranges | 12.75 | 743.59 | 36.40 | 290.60 | 218.04 | 609.58 |

| 120 items · ms per section and Markdown pair | Nested quotes | Styled spans | Tables in history | Authored tables |
| --- | --: | --: | --: | --: |
| JS 0.15.0 · parse5 | 4.87 | 1.90 | 2.37 | 2.23 |
| Blood 0.0.23 · previous ranges | 3.73 | 1.46 | 2.09 | 2.15 |
| Blood 0.0.25 · balanced | 2.88 | 1.13 | 2.14 | 2.25 |
| Blood 0.0.25 · compact ranges | 2.76 | 1.29 | 2.09 | 2.03 |

[Individual samples](release-samples.csv) come from two [isolated Boat runs](boat.sh), each on four AMD EPYC vCPUs with Node 24.21.0 and Wrangler 4.177.0. The [runner](run.mjs) rotated four full builds over eight rounds with fresh local processes. Mixed covers 12 text parses, 6 HTML parses, 12 stored reads and 18 Markdown conversions. The HTML workload covers sections and Markdown for seven messages including a 120-level conversation. Each round verified every output against the JS release, then used one warmup and the median of five POSTs, each repeating all 48 or 14 calls ten times. The stress tests ran separately after the HTML memory reading with ten pairs per POST and the same five-sample median. Each row reports medians across rounds. RSS includes workerd. Active startup uses `wrangler check startup`, ready includes local launch and bundling, first measures a single POST and size comes from a dry run. These figures do not predict edge RAM or cold starts. Compare builds within each workload. The comparison combines compiler, parser, source and build changes.

[Wasm linear memory](release-memory.csv) in a separate [Node probe](memory.mjs) started at **1.2500 MiB** (64 KiB below the previous 1.3125 MiB) and held at 1.4375 MiB through 100 mixed batches in all three modules. After a single large line and another 100 batches, both new builds retained **2.6250 MiB**, matching the previous 0.0.23 build and 64 KiB below the earlier 0.0.25 build. Lower process RSS does not imply a smaller Wasm heap.

Both new profiles matched 544/544 [local Worker outputs](walker-worker.mjs) and 136/136 editable documents per build. Each passed the HTML (341), public (8,357), rich (7,416) and parity (325) suites. The Blood workspace passed 1,019 tests. The three 6,000-message fragment sets matched for objects, JSON and compact text in both profiles (36,000 comparisons, 0 differences). These are case-by-case regression checks. They do not establish accuracy on unseen email.

The published walker now handles complete messages. We removed duplicate cursor repairs, handled CDATA as literal text, avoided repeated style scans and skipped copying unchanged text where possible. Table evidence stops at the current table. Only cells with a possible graphic need a tree. A lone wrapped logo can be decorative, while additional visible siblings count as content. The separate authored-table probe guards against rebuilding a tree across subsequent tables. See [the hooks](#how-mail-detection-hooks-into-the-parser) and [reproduction steps](#reproduce).

To cut the Wasm deployment size by 149 KiB gzip while keeping full parity and lowering the largest balanced function body from 43,041 to 35,987 bytes:

- [Shared byte/string helpers](ops.blood) (`@inline(never)` wrappers over `std.bytes.find`, `std.bytes.find_byte`, slices, trims and comparisons) eliminate inline 24-byte `str` headers and repeated bounds/UTF-8 check sequences across ~4,750 call sites, and `catalog_has`, `word` and `has_term` accept `[u8]` directly.
- [sections.blood](sections.blood) parses JSON bounds and `maxDepth` directly from `std.json.Cursor.raw()` using integer arithmetic, dropping `std.f64`/Eisel-Lemire float tables (~16 KiB gzip) while preserving clamping, truncation and IEEE-754 non-finite overflow fallback (`> 1.7976931348623158e308`). Raw JSON numbers that only cross an integer or overflow boundary through binary64 rounding (such as `4.9999999999999996` or `1.79769313486231580001e308`, which `JSON.stringify` cannot emit) are truncated directly from their decimal digits.
- [notices.mjs](notices.mjs) and [notices.blood](notices.blood) pack all 88 `[str; N]` catalog arrays into a single flat `NOTICE_DATA` string and 2-byte base-128 offset index, removing ~44 KiB of 24-byte static `str` headers.
- [writer.blood](writer.blood) splits `write_tree` into per-section and per-mail helpers and avoids intermediate string interpolations to cut quadratic drop glue.
- The [release pass](release/wasm.mjs) adapts the [upstream Wasm optimizer](https://github.com/Citation-Media/html-parser/blob/v0.10.0/scripts/wasm-release.mjs) under its [MIT license](release/LICENSE) using the Binaryen 134 JS API with `lowMemoryUnused`, `setOneCallerInlineMaxSize(128)` and `addPassToSkip("memory-packing")`. It compacts trap wrappers to `unreachable` (with lazy Wasm instance reset and generation-checked prepared handle invalidation on any escaping Wasm error in [bridge.mjs](bridge.mjs)), checks at staging and link time that no `md` HTML/ANSI renderer constructor is used before pruning those unreachable branches, delta-encodes compressible `u16` tables into a single contiguous data segment restored at startup, and reorders the remaining functions after the 64 most frequently called by 6-byte body similarity for gzip's 32 KiB sliding window. Retain the intermediate `-z.wasm` with symbols for debugging. The build checks the trap ABI and compares all initialized memory byte for byte with the original after optimization.

## Historical mixed benchmark at 02a00f4

The following mixed, Node, memory and generated-mail results describe the earlier build. Compare the current builds in the tables above.

For a Worker that needs every operation, I would test the **balanced** build first. Compared with the previous compact build, its gzip upload was 5.1% smaller and its median warm call was 11.1% shorter. The trade-off was 10.86 MiB more process RSS and 1.90 ms more active startup. Against JS, balanced delivered 2.28× warm throughput with a 3.95× gzip upload. The released package has no new dependency.

The **compact** build saved another 9.67 KiB and had the lowest median active startup in the full workload. It used 28.89 MiB more process RSS than balanced. The **speed** build had the lowest median warm time at 120.63 µs. Full Worker warm times ranged from 257.88–345.74 µs for JS, 123.52–161.61 µs for the previous module, 118.80–144.16 µs for compact, 119.53–147.09 µs for balanced and 99.16–142.00 µs for speed. Differences between Wasm medians are small relative to variation across rounds. Every full Wasm variant beat JS in all seven warm rounds.

### Local Wrangler on Boat

Each entry is the median of seven fresh runs. JS is the current release. Blood, compact and balanced are the speed, minimum-size and limited-inlining builds of the same Blood source. Previous is the prior compact build with the same wrapper. Upload is before compression.

| Host | API | Build | Startup ms | Ready or load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| local | text | js | 70.70 | 1375.38 | 131.65 | 438.79 | 176.90 | 176.90 | 250.9 | 105.79 |
| local | text | blood | 28.00 | 1269.27 | 54.43 | 140.45 | 179.71 | 179.71 | 1717.41 | 659.31 |
| local | text | compact | 25.60 | 1220.58 | 52.74 | 157.88 | 211.36 | 211.36 | 1207.56 | 484.05 |
| local | html | js | 73.20 | 1364.40 | 105.45 | 414.96 | 178.90 | 178.90 | 427.2 | 151.84 |
| local | html | blood | 23.90 | 1266.78 | 47.96 | 131.59 | 181.68 | 181.68 | 1844.11 | 722.22 |
| local | html | compact | 26.30 | 1220.85 | 57.41 | 155.74 | 213.10 | 213.10 | 1307.69 | 535.88 |
| local | stored | js | 0.00 | 1250.24 | 36.20 | 16.68 | 158.41 | 158.41 | 4.91 | 2.06 |
| local | stored | blood | 19.70 | 1215.49 | 35.04 | 10.25 | 159.11 | 159.11 | 54.42 | 20.55 |
| local | stored | compact | 17.30 | 1232.70 | 34.01 | 13.02 | 157.43 | 157.43 | 30.36 | 14.6 |
| local | convert | js | 85.40 | 1451.74 | 36.07 | 288.48 | 180.23 | 180.23 | 522.16 | 182.71 |
| local | convert | blood | 31.30 | 1273.67 | 39.42 | 116.99 | 181.53 | 181.53 | 1920.54 | 753.96 |
| local | convert | compact | 26.90 | 1265.59 | 42.22 | 145.52 | 218.40 | 218.40 | 1367.72 | 560.22 |
| local | full | js | 98.10 | 1393.61 | 122.79 | 290.74 | 182.98 | 182.98 | 550.37 | 193.28 |
| local | full | blood | 28.10 | 1244.55 | 51.86 | 120.63 | 186.81 | 186.81 | 2972.9 | 1118.06 |
| local | full | compact | 23.10 | 1248.57 | 57.86 | 126.47 | 217.89 | 217.89 | 1816.31 | 753.25 |
| local | full | balanced | 28.80 | 1249.58 | 58.89 | 127.36 | 189.00 | 189.00 | 1816.87 | 762.92 |
| local | full | previous | 26.90 | 1256.75 | 57.26 | 143.29 | 178.14 | 178.14 | 1896.95 | 804.31 |

### Node on the same VM

Native loads the entire shared library in every scenario. Wasm loads the specialized entry for each individual operation and the full binary for the mixed batch. Empty cells indicate metrics that only apply to Wrangler.

| Host | API | Build | Startup ms | Ready or load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| node | text | js |  | 93.30 | 105.95 | 473.36 | 91.34 | 93.84 |  |  |
| node | text | native |  | 19.55 | 0.64 | 51.41 | 64.26 | 64.26 |  |  |
| node | text | wasm |  | 9.42 | 21.07 | 80.62 | 75.80 | 78.41 |  |  |
| node | text | compact |  | 6.99 | 21.90 | 106.68 | 87.00 | 107.30 |  |  |
| node | html | compact |  | 7.47 | 21.25 | 98.97 | 96.09 | 107.83 |  |  |
| node | html | js |  | 112.08 | 104.65 | 421.34 | 93.68 | 94.52 |  |  |
| node | html | native |  | 19.53 | 0.49 | 49.48 | 63.51 | 63.51 |  |  |
| node | html | wasm |  | 9.90 | 15.07 | 92.29 | 76.81 | 78.80 |  |  |
| node | stored | wasm |  | 3.21 | 1.93 | 7.74 | 64.90 | 65.94 |  |  |
| node | stored | compact |  | 3.13 | 1.33 | 10.19 | 64.26 | 65.89 |  |  |
| node | stored | js |  | 91.69 | 0.82 | 13.80 | 69.99 | 71.88 |  |  |
| node | stored | native |  | 18.92 | 0.35 | 4.86 | 71.09 | 71.71 |  |  |
| node | convert | native |  | 19.39 | 0.59 | 55.36 | 64.14 | 64.14 |  |  |
| node | convert | wasm |  | 11.02 | 8.20 | 95.74 | 77.79 | 79.74 |  |  |
| node | convert | compact |  | 7.76 | 6.08 | 103.86 | 93.63 | 112.64 |  |  |
| node | convert | js |  | 131.70 | 6.74 | 315.92 | 95.11 | 95.37 |  |  |
| node | full | js |  | 123.67 | 103.24 | 326.09 | 98.37 | 99.48 |  |  |
| node | full | native |  | 17.61 | 0.73 | 48.96 | 64.50 | 64.50 |  |  |
| node | full | wasm |  | 14.10 | 20.95 | 79.07 | 84.88 | 84.88 |  |  |
| node | full | compact |  | 9.17 | 24.38 | 99.36 | 102.50 | 110.68 |  |  |

### Longer inputs

Milliseconds per parse in Node from [seven measured batches](stress.csv). The [stress script](stress.mjs) checks the full document before timing. Each history has the indicated number of earlier messages of 60 lines each. Each release call uses its existing thread index. In the first table Blood serializes and reads that same thread on each call. The second table separates the optional cost to prepare and release a Blood snapshot from the cost of parsing with a retained snapshot. Closings repeats a sign-off and name 1,000 times.

| Workload   | Release JS | Native Blood | Wasm speed | Wasm compact |
| ---------- | ---------: | -----------: | ---------: | -----------: |
| thread-10  |      0.928 |        0.767 |      0.867 |        1.394 |
| thread-50  |      0.536 |        1.282 |      1.715 |        1.982 |
| thread-120 |      0.558 |        2.580 |      3.416 |        3.756 |
| thread-129 |      0.553 |        2.706 |      3.452 |        3.960 |
| closings   |      2.898 |        9.421 |     12.571 |       17.970 |

| History | Native setup | Native reuse | Speed setup | Speed reuse | Compact setup | Compact reuse |
| --- | --: | --: | --: | --: | --: | --: |
| thread-10 | 0.249 | 0.279 | 0.273 | 0.508 | 0.404 | 1.009 |
| thread-50 | 1.191 | 0.277 | 1.350 | 0.479 | 1.475 | 0.679 |
| thread-120 | 2.921 | 0.280 | 3.185 | 0.467 | 3.389 | 0.685 |
| thread-129 | 3.033 | 0.282 | 3.421 | 0.461 | 3.597 | 0.678 |

With 129 earlier messages, compact Wasm took 3.960 ms per ordinary parse and 0.678 ms per parse using an existing snapshot. Setup and disposal took 3.597 ms. The release took 0.553 ms per parse. Reuse requires the same thread position and options. A new message in the conversation needs a new snapshot. The Worker table excludes this optional path.

The speed build took 0.461 ms with a prepared 129-message history. The repeated sign-offs remain a slow case for compact Wasm at 17.970 ms versus 2.898 ms for JS.

### Before and after with the full module

The previous build is the compact module from [f727062](https://github.com/JUVOJustin/mail-body-structure/commit/f7270628199fbbdb0001053517fe1cbb750d4f3c). Both versions ran with the same wrapper on the same VM. With full LTO and the new thread filter the Wrangler gzip upload fell from 804.31 to 753.25 KiB (6.3% smaller). The full module still includes every operation.

The [separate comparison](comparison.csv) rotates the previous build, the new compact and balanced builds and release JS in Node. The table compares the previous and balanced builds. Times are medians in ms per call. The text-only figures above use smaller, specialized modules. Setup includes serialization and disposal. Reuse excludes setup.

| Prior messages | JS | Previous call | Balanced call | Previous setup | Balanced setup | Previous reuse | Balanced reuse |
| --- | --: | --: | --: | --: | --: | --: | --: |
| 10 | 0.759 | 1.290 | 1.041 | 0.391 | 0.306 | 0.790 | 0.728 |
| 50 | 0.532 | 3.014 | 1.968 | 1.810 | 1.439 | 0.747 | 0.671 |
| 120 | 0.538 | 6.207 | 3.774 | 4.324 | 3.339 | 0.752 | 0.668 |
| 129 | 0.572 | 6.814 | 4.609 | 4.655 | 3.660 | 0.752 | 0.660 |

At 129 prior messages the balanced build cut one-off time by 32.4% and setup time by 21.4%. The new full compact build took 3.851 ms per ordinary call (43.5% less time than the previous build), 3.837 ms for setup and 0.664 ms per reuse. Both new builds beat the previous ordinary call in all seven batches at this length. The JS caller already has an index. Serializing and copying a large index still makes an ordinary Wasm call more expensive.

### Wasm linear memory

The [memory probe](memory.mjs) measures the byte capacity of each full module’s linear memory in Node. The first batch contains the same 48 cases as the mixed Worker. Each repeat adds 100 batches. Between repeats the probe parses a 319,495-byte message with one unusually long line. The [byte counts](memory.csv) show allocator capacity. They exclude V8 code, JavaScript objects and the rest of the process. Do not add them to RSS.

| Build | Initial MiB | One batch | After 100 more | Large input | After 100 more small batches |
| --- | --: | --: | --: | --: | --: |
| Speed | 1.3125 | 1.4375 | 1.4375 | 2.6250 | 2.6250 |
| Compact | 1.3125 | 1.4375 | 1.4375 | 2.6250 | 2.6250 |
| Balanced | 1.3125 | 1.4375 | 1.4375 | 2.6250 | 2.6250 |

The [raw samples](samples.csv) include every round, including startup profiles with zero active samples. Local Wrangler measures a development runtime. Its RSS includes the process and its runtime overhead. These figures cannot establish production isolate memory or edge cold-start latency.

## Output comparisons

All 988 Blood tests passed. The repository checks, 8,354 release tests and 8,262 coverage tests passed. The public adapters passed 8,357 tests for all three full Wasm builds. Three of those tests cover user callbacks. The Blood linter reported 20 suggestions, mostly manual search loops. The compiler requires the explicit copy of a raw tag name that the linter suggests removing.

- [Section comparison](parity.mjs) checks the original release against native Blood, both specialized Worker builds and the three full modules. It compares all 6,593 text documents, their compact text, 124 HTML client projections, 6,593 stored reads and 6,593 writes independently. All outputs matched. The 2,111 cases with thread options also matched on the prepared path. All source ranges reconstructed their input. No additional typed rows were hidden. Each of the 124 HTML examples was also reopened as plain text and with its saved structure. All 248 comparisons matched for sections, compact content and source reconstruction.
- [Rich comparison](rich-parity.mjs) compares 6,803 documents from text, HTML and Markdown. The direct converter additionally compares all three output formats on the 6,717 text and HTML cases, for 20,151 renderings per implementation. All matched in native Blood, both specialized Wasm converters and the full Wasm builds.
- The [public API test configuration](public.config.mjs) runs the 8,354 existing repository tests with public imports redirected to Blood adapters. All passed. Internal TypeScript helpers imported directly by the tests still execute in TypeScript. Some adapters additionally assert against the release. Separate tests check caller callbacks, HTML helpers, annotations, rendering, thread indexes, stored structure and invalid directives.
- [Without context](no-context.mjs) repeats 3,106 fixture bodies without the originally supplied sender, thread or other options. It compares flat and nested trees, both compact views, HTML-independent rich text and reconstruction per case. The [rich suite](rich.config.mjs) also compares the release inside the repository's invariant tests. All 3,106 matched on all six checks.
- The [verification harness](verify.mjs) mutates and truncates snapshots at each character. It checks nesting limits, CRLF boundaries, split surrogate pairs, signature evidence and round trips. Each timed Worker verifies all results against the release before measuring warm calls. The comparison uses synthetic inputs only.

### Generated mail and review findings

The [fragment probe](fragments.mjs) combines unrelated headers, sign-offs, names, client footers, links and delimiters. It checks every document twice, once through the object binding and once as serialized JSON. It also checks the compact value, including the distinction between absent output and a string. Each mismatch fails the command. An object property set to `undefined` disappears in JSON. To preserve the release's own properties, Blood supplies a list of such paths for the object binding. The Worker returns ordinary JSON.

| Generator | Inputs | Distinct within run | Object differences | JSON differences | Compact differences |
| --- | --: | --: | --: | --: | --: |
| Review replay | 6,000 | 1,406 | 0 | 0 | 0 |
| Seed 7 | 6,000 | 5,998 | 0 | 0 | 0 |
| Seed 20261227 | 6,000 | 5,999 | 0 | 0 | 0 |

At the preceding checkpoint (fe3a5db), seed 7 found 1,853 different documents and 740 compact differences in its first 4,000 comparisons. The additional seed initially found 41 document and ten compact differences after the first two runs matched. The failures guided changes to the general rules. All three are now regression sets. Counts include duplicates. They measure agreement with the release. They cannot establish detection accuracy in real mail. Unseen malformed markup, translated contacts and differences in Unicode handling remain risks.

The changes address the following evidence from independent reviews.

- A pasted pair of fields can be the subject of a question. History needs supporting context. Distinguish an introduced forward from a reply and keep the forward visible. A new quoted section following an inline reply uses the deepest still-open mail at or above its quote depth.
- The [layout decoder](layout-decode.blood) scores a bounded run of unprotected lines. It tracks channel types, sender ownership and repetition in earlier history. A following question, labelled destination or conflicting identity can veto an inferred boundary. A logo alone cannot establish a sender. An inferred company footer and a separate device signer keep their own boundaries even when they have equal evidence.
- [Client footers](mobile.blood) use the language catalogs and surrounding text. A device line can corroborate an adjacent signer. A later request or example can keep the apparent footer in the message. An isolated job title cannot take the place of a person's name. [Delimiters](delimiters.blood) respect code fences, protected rows and the start of another letter.

## How mail detection hooks into the parser

Release 0.15.0 uses parse5 8.1.1. [Section parsing](../../src/html.ts) and [text projection](../../src/html-text.ts) read fragments. The [rich importer](../../src/body-html.ts) handles documents and fragments. [Marked](../../src/body-markdown.ts) 18.4.1 handles Markdown input.

The Blood workspace uses [three native packages](https://github.com/Citation-Media/html-parser/blob/v0.10.0/docs/BLOOD.md) pinned by [package.lock](package.lock) to `fe80c8014e4bf38e9e1d2cc3116bc416870e28db`. All three ship in the same Wasm module. `htmlwalk.ranges` drives both mail projections and rich imports. `htmltokens.Cursor` provides bounded lookahead (8,192 bytes and 512 tokens for tables) and supports the depth-limit retry. `htmlparser.parse_tree` checks the structure of ambiguous graphic cells. Building the entire document tree for each mail rule would duplicate work. No sibling checkout or vendored tokenizer is required.

1. The cursor lends the mail parser raw tag, attribute and text ranges. The [projection](markup.blood) uses original client containers, protected text, attribution and nearby history to decide which rows can fold. The [rich importer](htmlimport.blood) keeps structure and formatting. Both use the same tokenizer. Detection happens before converting to Markdown, while client metadata is available.
2. [Plain text](rich_text.blood) enters through source lines. A [controlled comparison](wrap-comparison.mjs) escaped literal markup and wrapped each input in a div with br line breaks. Only 4,538 of 6,593 projected texts remained identical, and only 4,517 retained the section types and offsets. A pre wrapper retained the same 4,538 texts and only 1,309 section shapes. The line adapter preserves original line endings, literal HTML and UTF-16 offsets without manufacturing markup.
3. HTML and text feed the same open, text and close events into the [body writer](rich.blood). The normal path returns the public editable mail AST. [Direct conversion](convert.blood) builds renderer nodes in Blood and returns the final HTML, text or Markdown in one call. It avoids sending an AST to JavaScript and parsing it again. The renderer retains the mail-specific quote, signature, mention, link and formatting contracts. The sibling package's generic web Markdown output has a different contract.
4. [Markdown input](markdown.blood) uses Blood's GFM events. [Stored directives](stored.blood) index UTF-16 boundaries lazily and use borrowed slices for validation. [Writing](writer.blood) checks coverage and boundaries independently. Text detection, thread comparison, annotations, HTML processing, rendering, stored data and JSON output execute in Blood. The Worker has no release parser or fallback. JavaScript handles module loading, HTTP, UTF-8 transfer and timing. The API test bindings can call caller-supplied functions. Suspended callbacks can require repeated passes and are excluded from the timing corpus.

### Moving general HTML processing to the sibling package

**Why the outputs differed.** The web renderer flattens visible text, including mail header lines, and does not add the mail projection's quote prefixes. Its Markdown renderer has different spacing and link rules. Comparing these generic exports with the released mail outputs gave 0 exact text matches and 6 exact Markdown matches across 124 synthetic client messages. Ten text differences involved only whitespace.

The [controlled comparison](html-ast-comparison.mjs) changes just the tree supplied to the release. A [diagnostic adapter](ast-adapter.mjs) converts preorder nodes into fresh parent/child links for each projection. It uses HTML element names, decoded values and ordered attributes. It does not repair malformed input, insert missing table groups or infer foreign namespaces. This JavaScript adapter runs only in the comparison. The mail rules and renderers are identical on both sides.

With the sibling's default AST, 124/124 matched for stored text, structure, direct sections with warnings and mentions, rendered text and mail Markdown. The rich documents and rendered HTML matched in 121/124. All three differences came from the same structural distinction. Given `<table><tr><td>A</td></tr></table>`, parse5 supplies a `tbody` parent for the row. The default sibling AST makes the row a direct child. Both forms render the same cell text. The common walker emits the implied element with an empty source span and an implicit close. This preserves the editable hierarchy without manufacturing input bytes.

The sibling parser now offers `implicitTbody: true` for the tree API. Enabling it in the diagnostic matched 124/124 across all seven comparisons. The flag leaves the default web AST unchanged. The diagnostic prints the web Wasm SHA-256, which was `a2a8f7a4db5a7865d5374d8391ddcfd12d4290b872ae14fa06b4b2c06ab5faa5` for this run. This check covers the client corpus, not every malformed HTML fragment.

**Which package owns a rule.** Generic tokenization, entity decoding, nesting, void tags, implied elements and malformed tag recovery belong in the HTML library. It accepts a fragment without a base URL or web content selection. Mail-specific rules operate on that structure before rendering. An attribution can support folding a following client quotation. A quotation following an authored table cannot retroactively make the table history. Client classes, inline replies, signatures, sender evidence, warnings and stored offsets stay here.

### Shared Blood walker

The default [consumer](walker.blood) implements two hooks into the same Blood event API. Section requests use a stack of mail styles. Editable documents and conversion use a stack of import frames. Each operation runs its own walk. Both consume events inside one Wasm instance.

1. For an open event, inherit the parent's state, inspect the tag and original attribute slice, then save the state needed on close. A synthetic open has no attribute slice. Voids also have a matching close.
2. For text, consume `value` once. The Walker already decoded character references. Keep raw UTF-8 byte ranges for client evidence and original links. Compute public UTF-16 offsets on the resulting mail text.
3. For a close event, finalize the corresponding frame, including an implied end. An unmatched end cannot pop the active quotation. Discard partial state if the walker reports failure and retry from the original source with the existing Blood traversal. The default depth limit is 1,024 elements.

For malformed foreign content, the walker can keep a following HTML paragraph under an unclosed SVG or MathML element. The importer uses the package's `child_space`, `in_foreign` and `exits_foreign` rules to restore the parent visibility when HTML resumes. A paragraph inside SVG `foreignObject` stays in the omitted graphic. A previously hidden HTML ancestor also stays hidden. The consumer keeps one frame per event so later close depths remain valid.

The rich consumer also handles an implied paragraph end inside a formatting element. For example, in `<p><s><div>Correction</div></s>`, the walker implicitly closes both the strike and paragraph at the start of the div. The consumer restores the innermost active mark at that boundary. An explicit `</s>` before the div ends the mark. A struck correction must stay visible even when the text matches a recurring signature.

The host passes the source and options to `mail_parse` and receives the serialized result via `env.mail_result`, the only import. Add a custom mail rule to the Blood consumer and rebuild. No JS function runs per element. No JSON tree crosses between two Wasm modules. The sibling walker accepts chunks, but the mail consumer supplies a complete message because bounded lookahead and source ranges still need it. The bridge is synchronous.

The `walker` profile builds complete events with raw values and decoded attributes. The `ranges` profile skips these fields, retaining the byte offsets and decoded text. Both use the same mail logic. The host lends the message to Blood, so even the range profile makes one owned input copy for the walker. It reads selected attributes from the source as needed.

The streaming walker emits text in pieces of up to 64 KiB. Splitting a run used to produce two editable text nodes and could split a CRLF pair. The HTML package keeps CRLF together. The streaming consumer joins adjacent text events before normalizing whitespace and retains the next non-text event. The range profile now yields complete text runs directly. A real tag still separates the text from a correction.

### Historical HTML traversal benchmark at 4085503

This earlier comparison used `bench/htmlwalk` and `bench/htmltokens` at local html-parser revision `8120a0bc24f1afda0023dc166957991a1cc53521`. The current integration uses the published packages above.

The [isolated Boat run](boat.sh) used a fresh four-vCPU AMD EPYC 9255 VM, Node 24.21.0 and Wrangler 4.177.0. The [runner](run.mjs) rotates four full Workers over eight rounds. It compares all 14 results to JS before timing warm batches. Each of the six HTML examples and a 120-level reply chain goes through both section detection and direct Markdown conversion. The first request contains a single short message. Each warm sample is the median of five POSTs after warmup, with ten repeats per POST. Active startup is measured separately. RSS includes workerd.

The table reports the median of eight fresh processes per build. [All 32 samples](walker-samples.csv) include the first request and dry-run upload sizes. No Worker was deployed. The earlier mixed-workload tables use [02a00f4](https://github.com/JUVOJustin/mail-body-structure/commit/02a00f4b032fd101b0b4cf7e0e9822b190d01cc7) on another VM and should be compared only within that run.

| Full Worker | Active startup ms | First POST ms | Warm µs/call | RSS MiB | Gzip KiB |
| --- | --: | --: | --: | --: | --: |
| JS 0.15.0 · parse5 | 57.95 | 90.59 | 723.55 | 187.87 | 193.28 |
| Blood compact · tokenizer | 15.15 | 39.74 | 467.98 | 214.93 | 751.44 |
| Blood compact · walker | 13.70 | 43.50 | 498.57 | 216.46 | 760.19 |
| Blood compact · ranges | 15.00 | 41.02 | 471.54 | 215.71 | 759.76 |

For complete messages, the ranges profile is the best candidate for moving HTML traversal out of the mail package. Its median warm call was 34.8% shorter than JS and 0.8% longer than the existing Blood tokenizer. It added 8.32 KiB gzip and 0.78 MiB process RSS to that tokenizer. Compared with JS it used 27.84 MiB more RSS and 566.48 KiB more gzip. The three Wasm timing ranges overlap, so the small differences between them do not establish a speed advantage.

### Mail boundary decisions

A client can put quote markers on a new forward. The forward remains visible unless an earlier attribution has established history. A marked forward inside that history stays quoted. Reopening a saved signature assigns the empty lines before confirmed history to the signature. A preceding layout candidate can share its proof when a sign-off, phone and mailbox agree. A question outside the signature still belongs to the author.

The detector combines client evidence with attribution, matching earlier correspondence, delimiters, identity, company, phone and mailbox signals. A complete copy supports releasing inline edits. With a partial copy, substantial matching rows must anchor at least half the candidate text. Isolated greetings cannot do so. Competing identities, authored requests, questions, code, examples and protected rows constrain signature selection. Layout, recurring and sender evidence preserve text in compact output. A later sign-off starts a new candidate before unrelated contact evidence can attach to an earlier one. This also bounds repeated scanning on dense closing sequences.

### Using the conversion path

After building, a Worker module next to [the bridge](bridge.mjs) can bind multiple operations to one instance. The example uses operation 10 for the editable HTML document and 18 for direct output. An application that only needs the output can import `./dist/convert-compact.wasm` and omit the document operation.

```js
import { transport, wasm } from "./bridge.mjs";
import binary from "./dist/balanced-compact.wasm";

const instance = wasm(binary);
const parseHtml = transport(instance, 10);
const convert = transport(instance, 18);

const html = '<p>Booked.</p><blockquote type="cite">Friday?</blockquote>';
const document = JSON.parse(parseHtml(html));
const markdown = JSON.parse(
  convert(html, { input: "html", output: "markdown" })
);
```

The document marks the blockquote with `replyHistory: true`. The conversion returns `Booked.\n\n> Friday?`. Use only the operation needed by the caller. The numeric dispatch interface in [entry.blood](entry.blood) is experimental and lives outside the npm exports.

### Reusing one thread context

For repeated parses with identical options, the text and full modules also expose a caller-owned snapshot through the bridge. The input must include a thread obtained for a particular message. Changing the options or thread requires a new snapshot.

```js
const snapshot = instance.prepare({ thread });
try {
  const document = JSON.parse(snapshot.parse(source));
} finally {
  snapshot.dispose();
}
```

[Preparation](prepared.blood) stores the encoded options and a directory of offsets with two opening-line keys per prior message. A key can exclude impossible candidates. Positive matches still require comparison of the source rows. Complex or oversized histories use ordinary comparison. The bridge caps live snapshots at 32 and 8 MiB total per instance. Release each handle explicitly. Releasing it returns space to the allocator and does not shrink the Wasm memory.

## What reduced overhead

- [Opening-line checks](prepared.blood) now read at most two nonblank lines of each prior JSON string without allocating the decoded body or row vector. They apply to one-off parses and preparation. A named, single, unquoted Outlook header permits rejection only if neither opening could match a current line. Identity may skip the first line. Escaped content other than line breaks, quoted openings, markup and ambiguous cases fall back to the full comparison. A conservative row bound counts JSON escapes and allows a final row and sentinel per message. If the work limit might affect the answer, use the original search. A key match never establishes a quote.
- [Saved cursors](parse-fields.blood) locate the option fields in one pass so each flag lookup can skip a large serialized conversation. The detector considers earlier identities throughout the thread and bounds its whole-copy search to the recent window. It tracks repeated contacts separately.
- [Closing lookups](closing.blood) use an initial-word index and byte-length offsets generated from the existing language catalogs. The detector stops a speculative candidate at a later sign-off before contact details can connect the two.
- [Stored reads](stored.blood) use byte offsets directly on ASCII text. For other text they keep a checkpoint every 64 UTF-16 units. This avoids a full offset table while retaining exact source ranges.
- The Wasm module hands the result to the host before releasing its bytes. An unexpectedly large result no longer triggers another parse. Capping Binaryen inlining limits the amount of code V8 must optimize in a single function. The timings include the host transition and copying the serialized result.

## Workers and Blood settings

[Workers supports Wasm SIMD, lacks threads and has partial experimental WASI support](https://developers.cloudflare.com/workers/runtime-apis/webassembly/). The [Wrangler bundler](https://developers.cloudflare.com/workers/wrangler/bundling/) imports the precompiled module. The [bridge](bridge.mjs) instantiates once per module, writes UTF-8 directly into reusable linear memory and refreshes views after memory growth. A single synchronous host import, `env.mail_result`, copies the finished JSON string before Blood frees it. It avoids reparsing a long message when the output would exceed a guessed capacity. Smaller requests release oversized scratch allocations. The Wasm memory high-water mark can still stay elevated. Input strings must be encodable as UTF-8.

The [build](build.mjs) also compiles and inspects `wasm32-wasi`. That artifact imports `wasi_snapshot_preview1.proc_exit` and omits the allocator exports required by this binding. No parser operation requires operating-system services. All three measured Wasm builds use freestanding `wasm32`, SIMD and Binaryen with a cap of 128 on one-caller inlining to limit large functions and compiler memory. The speed build uses Blood release level 3 and Binaryen -O3. Compact uses Blood z with full link-time optimization (LTO), merges similar functions, optimizes for size to convergence and strips nonessential sections. Balanced uses the same full LTO pipeline. In the staged Blood source it adds `@inline(never)` to the private functions that mutate a mail document. Full LTO can combine these passes before Binaryen runs, so a Binaryen limit alone leaves a 108,382-byte function in the compact module. Keeping the passes separate reduced the largest function body to 43,041 bytes. This setting affects the full balanced build only. Neither compiler option alters the detection rules. The [optimization probe](optimize.mjs) checks five variants and rotates 15 measured batches per API. The [separate Node tuning run](optimization.csv) on the same VM took 60.62 µs per mixed call with Binaryen -O3, 61.47 µs with -Oz and 82.07 µs with the compact build. The fastest variant varied by operation. Native uses the full shared library through Koffi.

## Historical mixed measurement method

The [workload](cases.mjs) includes German Outlook history, Gmail markup, a fenced example, protected text, an inline reply, link warnings, mentions, a 12-level chain, 160 repeated lines and truncated HTML with 32 open quotes. The specialized Workers load only their target API. The timed Worker batches have no thread index. The Node stress table measures that case separately. Full loads all public JS module namespaces or the entire Blood dispatcher. Its mixed batch covers 12 text, 6 HTML, 12 stored reads and 18 direct conversions to Markdown. The other APIs are present in the full bundle and tested separately. The [same handler](worker.mjs) receives identical inputs. The release stringifies its returned result and Blood produces the serialized response internally.

Seven fresh processes per scenario rotate implementation order. Active startup is a separate `wrangler check startup` profile. Ready includes local process launch and bundling. First is one POST immediately after the ready log. These intervals overlap. Dry-run uploads include the wrapper and Wasm. Nothing was deployed. Warm timings use an external clock because [Worker timers](https://developers.cloudflare.com/workers/runtime-apis/web-standards/) can remain fixed during CPU work. Each process runs one warmup batch and five timed batches of 360 text, 360 HTML, 4,800 stored, 540 conversion or 480 mixed calls each. Batches return the sum of serialized lengths for validation. Both levels of aggregation use medians.

The [Wrangler harness](run.mjs) measures Linux VmRSS and VmHWM on the workerd child whose CPU tick increase exceeds twice that of the runner-up. The [Node harness](node.mjs) measures in-process calls. Node load includes dynamic import, native binding or synchronous Wasm compilation. The JS stored import loads the public module graph, while Wrangler tree-shakes its Worker.

## Reproduce

Use Linux x86-64, Node 24.21.0, pnpm 12.16.1, [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25), Clang and LLD 21.1.8, Binaryen 120, Wrangler 4.177.0 and compatibility date 2026-12-01. The [Blood skill](https://github.com/anomalyco/blood/blob/v0.0.25/skills/blood/SKILL.md) covers installation. Use the locked Blood packages with a populated cache or allow the compiler to fetch them. Start from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm run build
tools=$(mktemp -d)
npm install --prefix "$tools" wrangler@4.177.0 koffi@2.15.1 binaryen@134.0.0 @citation-media/html-parser@0.10.0
export PATH="$(dirname "$(command -v wasm-opt)"):$tools/node_modules/.bin:$PATH"
export NODE_PATH="$tools/node_modules"
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true
cd scripts/blood
node catalog.mjs
blood --version
blood pkg fetch
blood check --frozen
blood test --frozen
blood lint --frozen
for mode in ranges balanced; do
  node build.mjs "$mode"
  node walker-worker.mjs "$mode"
done
node bridge-recovery.mjs
node html-ast-comparison.mjs "$tools/node_modules/@citation-media/html-parser/dist/index.js" --implicit-tbody
node memory.mjs --release
bash boat.sh --release
bash boat.sh --mixed
cd ../..
for mode in ranges balanced; do
  for suite in html public rich vitest; do
    BLOOD_TARGET=stand BLOOD_STAND=$mode-compact pnpm exec vitest run --testTimeout=180000 --maxWorkers=2 --config scripts/blood/$suite.config.mjs
  done
done
```

The workspace pins Blood 0.0.25. Keep the system Binaryen 120 CLI ahead of npm binaries. The release transform uses the Binaryen 134 JS API. To repeat the measurement locally without Boat, run `node run.mjs 8 release` and `node run.mjs 8 mixed` from this directory. The clean build compares JS and both 0.0.25 variants. To include the prior Worker on Boat, first place the saved `dist/ranges-compact.wasm` from 4085503 (Blood 0.0.23, local HTML revision above) at `dist/previous-compact.wasm`. The measured artifact has SHA-256 `407e08ee0710cc9a6ec557ab3700418ed7a7f92a8385436fb18007d98d5ba9a2`.

For additional targets and the original suite of specialized Workers, continue from the repository root with the same environment.

```sh
cd scripts/blood
node build.mjs
node verify.mjs
for binary in native full-O3 full-compact balanced-compact; do
  BLOOD_STAND=$binary node fragments.mjs
  BLOOD_STAND=$binary node fragments.mjs --replay
  BLOOD_STAND=$binary BLOOD_SEED=20261227 node fragments.mjs
done
cd ../..
for target in native wasm compact; do
  BLOOD_TARGET=$target pnpm exec vitest run --testTimeout=180000 --maxWorkers=2 --config scripts/blood/vitest.config.mjs
done
BLOOD_TARGET=native pnpm exec vitest run --testTimeout=180000 --config scripts/blood/rich.config.mjs scripts/blood/rich-parity.mjs
for suite in public annotation helpers html render rich no-context wrap; do
  pnpm exec vitest run --testTimeout=180000 --maxWorkers=2 --config scripts/blood/$suite.config.mjs
done
for binary in full-O3 full-compact balanced-compact; do
  BLOOD_TARGET=stand BLOOD_STAND=$binary pnpm exec vitest run --testTimeout=180000 --maxWorkers=2 --config scripts/blood/vitest.config.mjs
  for suite in public rich no-context; do
    BLOOD_STAND=$binary pnpm exec vitest run --testTimeout=180000 --maxWorkers=2 --config scripts/blood/$suite.config.mjs
  done
done
```

For the optional before/after comparison, build `node build.mjs full` in `scripts/blood` at revision `f727062` with the same toolchain. Copy that build's `dist/full-compact.wasm` into the current `scripts/blood/dist/prev/` directory. The measured previous binary has SHA-256 `05ae77510ff4b3fbecac513673a853e9fe3cb56887a889cbe3c3eace4172015b`. Run `node scripts/blood/thread-comparison.mjs` to compare 450 synthetic histories on both the ordinary and prepared paths against the previous ordinary output. The cases vary line endings, quoting, escapes, message position, work limits and inline edits. Run `bash scripts/blood/boat.sh --compare` to include the prior Worker in the rotation and perform the additional paired Node run.

The measured [Boat run](boat.sh) covered 119 local Worker processes and 140 Node processes. It used `--compare` on a fresh four-vCPU AMD EPYC Linux VM with no forwarded environment. For a run without the previous build, use `bash scripts/blood/boat.sh`. It sends the compiled files, synthetic workload and benchmark harness, installs the measurement tools in the VM, prints CSV and removes the temporary staging directory. Alternatively, with local port 9898 available, run the following. Build products and per-case reports stay in ignored output directories.

```sh
cd scripts/blood
node optimize.mjs
node run.mjs 7
node node.mjs 7
node report.mjs
node stress.mjs
node memory.mjs
```
