# Blood mail parser for Cloudflare Workers

This is an experimental implementation of the 0.15.0 public APIs. The npm entry points and production source are unchanged. Keep the release in production while the differences in the fragment probe are under review.

## Which implementation to use

For a Worker that needs the full library, the compact Wasm build is the best starting point for further testing. It took **54.12 µs per warm call** versus 201.02 µs for the release (3.71× throughput). Active startup fell from 41.80 to 13.00 ms. Median workerd RSS was 176.03 MiB (3.4% lower). The gzip upload grew from 193.28 to 731.12 KiB. The speed build reached 48.96 µs per call (4.11× throughput) with 185.17 MiB RSS and a 1005.76 KiB upload. For stored reads alone, the small JS bundle remains attractive.

Across the seven full Worker rounds, compact Wasm had lower active startup in 7/7, shorter first requests in 7/7, faster warm calls in 7/7 and lower RSS in 7/7. Warm times ranged from 144.36–228.69 µs for JS, 37.55–74.58 µs for speed and 45.61–69.64 µs for compact. These are within-run comparisons. CPU availability and runtime overhead vary between VMs.

### Local Wrangler on Boat

Each entry is the median of seven fresh runs. JS is the current release. Blood and compact are the speed and size builds of the same Blood source. Upload is before compression.

| Host | API | Build | Startup ms | Ready or load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| local | text | js | 27.90 | 708.82 | 66.83 | 235.69 | 176.99 | 176.99 | 250.9 | 105.79 |
| local | text | blood | 10.00 | 683.85 | 29.34 | 47.78 | 179.63 | 179.63 | 1405.07 | 550.2 |
| local | text | compact | 9.80 | 662.50 | 25.42 | 54.33 | 171.96 | 171.96 | 1076.17 | 446.06 |
| local | html | js | 31.00 | 759.99 | 57.24 | 202.32 | 178.33 | 178.33 | 427.2 | 151.84 |
| local | html | blood | 10.60 | 663.62 | 29.76 | 56.34 | 181.59 | 181.59 | 1548.82 | 618.72 |
| local | html | compact | 10.60 | 718.84 | 28.90 | 59.65 | 172.02 | 172.02 | 1183.23 | 501.93 |
| local | stored | js | 13.80 | 1231.98 | 34.85 | 15.02 | 158.33 | 158.33 | 4.91 | 2.06 |
| local | stored | blood | 15.70 | 1246.12 | 41.07 | 10.00 | 159.83 | 159.83 | 51.36 | 19.84 |
| local | stored | compact | 18.50 | 1190.45 | 40.87 | 12.41 | 158.10 | 158.10 | 32.74 | 15.79 |
| local | convert | js | 35.50 | 801.91 | 22.29 | 146.01 | 180.32 | 180.32 | 522.16 | 182.71 |
| local | convert | blood | 10.40 | 676.89 | 24.87 | 46.18 | 180.35 | 180.35 | 1627.14 | 652 |
| local | convert | compact | 9.30 | 664.14 | 23.63 | 59.24 | 174.41 | 174.41 | 1250.95 | 531.23 |
| local | full | js | 41.80 | 857.04 | 67.09 | 201.02 | 182.15 | 182.15 | 550.37 | 193.28 |
| local | full | blood | 12.60 | 694.87 | 31.72 | 48.96 | 185.17 | 185.17 | 2621.71 | 1005.76 |
| local | full | compact | 13.00 | 708.10 | 30.42 | 54.12 | 176.03 | 176.03 | 1725.91 | 731.12 |

### Node on the same VM

Native loads the entire shared library in every scenario. Wasm loads the specialized entry for each individual operation and the full binary for the mixed batch. Empty cells indicate metrics that only apply to Wrangler.

| Host | API | Build | Startup ms | Ready or load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| node | text | js |  | 51.74 | 56.07 | 241.56 | 91.70 | 93.22 |  |  |
| node | text | native |  | 11.71 | 0.42 | 10.25 | 63.79 | 63.79 |  |  |
| node | text | wasm |  | 4.42 | 8.83 | 26.22 | 72.30 | 75.16 |  |  |
| node | text | compact |  | 3.56 | 6.57 | 30.56 | 70.12 | 70.53 |  |  |
| node | html | compact |  | 4.44 | 7.39 | 28.74 | 69.43 | 69.56 |  |  |
| node | html | js |  | 66.22 | 51.50 | 210.03 | 94.39 | 95.17 |  |  |
| node | html | native |  | 13.33 | 0.40 | 11.30 | 62.95 | 62.95 |  |  |
| node | html | wasm |  | 4.76 | 9.44 | 26.44 | 74.04 | 76.48 |  |  |
| node | stored | wasm |  | 1.64 | 1.22 | 3.89 | 64.75 | 65.83 |  |  |
| node | stored | compact |  | 1.87 | 0.91 | 4.91 | 64.67 | 66.16 |  |  |
| node | stored | js |  | 51.89 | 0.54 | 6.61 | 69.93 | 71.51 |  |  |
| node | stored | native |  | 10.11 | 0.25 | 2.74 | 71.06 | 72.20 |  |  |
| node | convert | native |  | 12.44 | 0.34 | 14.56 | 63.84 | 63.84 |  |  |
| node | convert | wasm |  | 5.05 | 4.08 | 28.80 | 77.11 | 77.76 |  |  |
| node | convert | compact |  | 4.50 | 3.24 | 40.56 | 72.38 | 72.38 |  |  |
| node | convert | js |  | 74.96 | 4.28 | 163.06 | 94.05 | 95.84 |  |  |
| node | full | js |  | 73.70 | 61.41 | 168.79 | 97.66 | 98.61 |  |  |
| node | full | native |  | 12.23 | 0.46 | 11.15 | 64.25 | 64.25 |  |  |
| node | full | wasm |  | 6.16 | 9.45 | 27.86 | 83.28 | 84.45 |  |  |
| node | full | compact |  | 4.78 | 7.27 | 32.44 | 75.60 | 75.72 |  |  |

### Longer inputs

Milliseconds per parse in Node from [seven measured batches](stress.csv). The [stress script](stress.mjs) checks the full document before timing. Each history has the indicated number of earlier messages of 60 lines each. The same prepared thread is reused. The JS API can read its objects directly. Blood serializes, transfers and reads those objects for every call. This is a material cost for long histories. Closings repeats a sign-off and name 1,000 times.

| Workload   | Release JS | Native Blood | Wasm speed | Wasm compact |
| ---------- | ---------: | -----------: | ---------: | -----------: |
| thread-10  |      0.350 |        0.195 |      0.245 |        0.329 |
| thread-50  |      0.294 |        0.740 |      0.989 |        1.235 |
| thread-120 |      0.323 |        1.798 |      2.416 |        3.050 |
| thread-129 |      0.385 |        2.077 |      2.678 |        3.068 |
| closings   |      1.335 |        1.278 |      2.130 |        3.147 |

With 129 earlier messages, compact Wasm took 3.068 ms per call versus 0.385 ms for JS. The warm Worker advantage applies to the mixed workload without a thread index. Retaining a prepared index in Blood across calls is a candidate for a separate experiment.

The [raw samples](samples.csv) include every round, including startup profiles with zero active samples. Local Wrangler measures a development runtime. Its RSS includes the process and its runtime overhead. These figures cannot establish production isolate memory or edge cold-start latency.

## Output comparisons

- [Section comparison](parity.mjs) checks the original release against native Blood and both Worker builds. It compares all 6,593 text documents, their compact text, 124 HTML client projections, 6,593 stored reads and 6,593 writes independently. All outputs matched at the measured checkpoint. All source ranges reconstructed their input. No additional typed rows were hidden. Each of the 124 HTML examples was also reopened as plain text and with its saved structure. All 248 comparisons matched for sections, compact content and source reconstruction.
- [Rich comparison](rich-parity.mjs) compares 6,803 documents from text, HTML and Markdown. The direct converter additionally compares all three output formats on the 6,717 text and HTML cases, for 20,151 renderings per implementation. All matched in native Blood, both specialized Wasm converters and the full Wasm builds.
- The [public API test configuration](public.config.mjs) runs the 8,354 existing repository tests with public imports redirected to Blood adapters. All passed. Internal TypeScript helpers imported directly by the tests still execute in TypeScript. Some adapters additionally assert against the release. Separate tests check caller callbacks, HTML helpers, annotations, rendering, thread indexes, stored structure and invalid directives.
- [Without context](no-context.mjs) repeats 3,106 fixture bodies without the originally supplied sender, thread or other options. It compares flat and nested trees, both compact views, HTML-independent rich text and reconstruction per case. The [rich suite](rich.config.mjs) also compares the release inside the repository's invariant tests. All 3,106 matched on all six checks.
- The [verification harness](verify.mjs) mutates and truncates snapshots at each character. It checks nesting limits, CRLF boundaries, split surrogate pairs, signature evidence and round trips. Each timed Worker verifies all results against the release before measuring warm calls. The comparison uses synthetic inputs only.

### Where the outputs still differ

The [fragment probe](fragments.mjs) deterministically combines unrelated headers, sign-offs, names and delimiters, including truncated and malformed combinations. Of 6,000 generated inputs (5,998 distinct), 1,853 had a different document. Of the first 4,000 inputs, 740 had different compact text. Blood returned less text on 17 and more on 723, measured by summing trimmed line lengths in UTF-16 units. For example, an isolated quote marker followed by a greeting and mobile footer can leave the footer visible in the release and hidden in Blood. Unusual translated contact blocks and full Unicode normalization also need more work. The probe records per-case differences in the build directory. The optional `--replay` flag repeats the original review generator. It produced only 1,406 distinct inputs and repeated many cases. The default uses integer arithmetic within the safe range to cover a wider variety. Do not interpret these probes as production frequencies. In particular, keep the current parser when loss of authored text is unacceptable.

## How mail detection hooks into the parser

The [shared tokenizer](htmltokens/README.md) comes from the experimental Blood workspace in [Citation Media's HTML parser](https://github.com/Citation-Media/html-parser). That workspace had no published revision with the tokenizer. This checkout includes the standalone MIT-licensed source and its tests as a [workspace member](workspace.blood), so the build needs no sibling checkout or second Wasm instance. The SHA-256 of the upstream token source is `067f3d10852167a3a96d7af740cd86e7a6ec951a397baae3181eaacca37d25bb`. Prefer a locked package dependency when a revision is available.

1. The cursor lends the mail parser raw tag, attribute and text ranges. The [projection](markup.blood) uses original client containers, protected text, attribution and nearby history to decide which rows can fold. The [rich importer](htmlimport.blood) keeps structure and formatting. Both use the same tokenizer. Detection happens before converting to Markdown, while client metadata is available.
2. [Plain text](rich_text.blood) enters through source lines. A [controlled comparison](wrap-comparison.mjs) escaped literal markup and wrapped each input in a div with br line breaks. Only 4,538 of 6,593 projected texts remained identical, and only 4,517 retained the section types and offsets. A pre wrapper retained the same 4,538 texts and only 1,309 section shapes. The line adapter preserves original line endings, literal HTML and UTF-16 offsets without manufacturing markup.
3. HTML and text feed the same open, text and close events into the [body writer](rich.blood). The normal path returns the public editable mail AST. [Direct conversion](convert.blood) builds renderer nodes in Blood and returns the final HTML, text or Markdown in one call. It avoids sending an AST to JavaScript and parsing it again. The renderer retains the mail-specific quote, signature, mention, link and formatting contracts. The sibling package's generic web Markdown output has a different contract.
4. [Markdown input](markdown.blood) uses Blood's GFM events. [Stored directives](stored.blood) index UTF-16 boundaries lazily and use borrowed slices for validation. [Writing](writer.blood) checks coverage and boundaries independently. Text detection, thread comparison, annotations, HTML processing, rendering, stored data and JSON output execute in Blood. The Worker has no release parser or fallback. JavaScript handles module loading, HTTP, UTF-8 transfer and timing. The API test bindings can call caller-supplied functions. Suspended callbacks can require repeated passes and are excluded from the timing corpus.

A client can put quote markers on a new forward. The forward remains visible unless an earlier attribution has established history. A marked forward inside that history stays quoted. Reopening a saved signature assigns the empty lines before confirmed history to the signature. A preceding layout candidate can share its proof when a sign-off, phone and mailbox agree. A question outside the signature still belongs to the author.

The detector combines client evidence with attribution, matching earlier correspondence, delimiters, identity, company, phone and mailbox signals. A complete copy supports releasing inline edits. With a partial copy, substantial matching rows must anchor at least half the candidate text. Isolated greetings cannot do so. Competing identities, authored requests, questions, code, examples and protected rows constrain signature selection. Layout, recurring and sender evidence preserve text in compact output. A later sign-off starts a new candidate before unrelated contact evidence can attach to an earlier one. This also bounds repeated scanning on dense closing sequences.

### Using the conversion path

After building, a Worker module next to [the bridge](bridge.mjs) can bind multiple operations to one instance. The example uses operation 10 for the editable HTML document and 18 for direct output. An application that only needs the output can import `./dist/convert-compact.wasm` and omit the document operation.

```js
import { transport, wasm } from "./bridge.mjs";
import binary from "./dist/full-compact.wasm";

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

## What reduced overhead

- [Saved cursors](parse-fields.blood) locate the option fields in one pass so each flag lookup can skip a large serialized conversation. The detector considers earlier identities throughout the thread and bounds its whole-copy search to the recent window. It tracks repeated contacts separately.
- [Closing lookups](closing.blood) use byte-length offsets generated from the existing language catalogs. The detector stops a speculative candidate at a later sign-off before contact details can connect the two.
- [Stored reads](stored.blood) use byte offsets directly on ASCII text. For other text they keep a checkpoint every 64 UTF-16 units. This avoids a full offset table while retaining exact source ranges.
- The Wasm module hands the result to the host before releasing its bytes. An unexpectedly large result no longer triggers another parse. Capping Binaryen inlining limits the amount of code V8 must optimize in a single function. The timings include the host transition and copying the serialized result.

## Workers and Blood settings

[Workers supports Wasm SIMD, lacks threads and has partial experimental WASI support](https://developers.cloudflare.com/workers/runtime-apis/webassembly/). The [Wrangler bundler](https://developers.cloudflare.com/workers/wrangler/bundling/) imports the precompiled module. The [bridge](bridge.mjs) instantiates once per module, writes UTF-8 directly into reusable linear memory and refreshes views after memory growth. A single synchronous host import, `env.mail_result`, copies the finished JSON string before Blood frees it. It avoids reparsing a long message when the output would exceed a guessed capacity. Smaller requests release oversized scratch allocations. The Wasm memory high-water mark can still stay elevated. Input strings must be encodable as UTF-8.

The [build](build.mjs) also compiles and inspects `wasm32-wasi`. That artifact imports `wasi_snapshot_preview1.proc_exit` and omits the allocator exports required by this binding. No parser operation requires operating-system services. Both measured builds use freestanding `wasm32`, SIMD and Binaryen with a cap of 128 on one-caller inlining to limit large functions and compiler memory. The speed build uses Blood release level 3 and Binaryen -Oz. Compact uses Blood z, merges similar functions, optimizes for size to convergence and strips nonessential sections. The [optimization probe](optimize.mjs) checks five variants and rotates 15 measured batches per API. Native uses the full shared library through Koffi.

## Measurement method

The [workload](cases.mjs) includes German Outlook history, Gmail markup, a fenced example, protected text, an inline reply, link warnings, mentions, a 12-level chain, 160 repeated lines and truncated HTML with 32 open quotes. The specialized Workers load only their target API. The timed Worker batches have no thread index. The Node stress table measures that case separately. Full loads all public JS module namespaces or the entire Blood dispatcher. Its mixed batch covers 12 text, 6 HTML, 12 stored reads and 18 direct conversions to Markdown. The other APIs are present in the full bundle and tested separately. The [same handler](worker.mjs) receives identical inputs. The release stringifies its returned result and Blood produces the serialized response internally.

Seven fresh processes per scenario rotate implementation order. Active startup is a separate `wrangler check startup` profile. Ready includes local process launch and bundling. First is one POST immediately after the ready log. These intervals overlap. Dry-run uploads include the wrapper and Wasm. Nothing was deployed. Warm timings use an external clock because [Worker timers](https://developers.cloudflare.com/workers/runtime-apis/web-standards/) can remain fixed during CPU work. Each process runs one warmup batch and five timed batches of 360 text, 360 HTML, 4,800 stored, 540 conversion or 480 mixed calls each. Batches return the sum of serialized lengths for validation. Both levels of aggregation use medians.

The [Wrangler harness](run.mjs) measures Linux VmRSS and VmHWM on the workerd child whose CPU tick increase exceeds twice that of the runner-up. The [Node harness](node.mjs) measures in-process calls. Node load includes dynamic import, native binding or synchronous Wasm compilation. The JS stored import loads the public module graph, while Wrangler tree-shakes its Worker.

## Reproduce

Use Linux x86-64, Node 24.21.0, pnpm 12.16.1, [Blood 0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), Clang and LLD 21.1.8, Binaryen 120, Wrangler 4.177.0 and compatibility date 2026-12-01. The [Blood skill](https://github.com/anomalyco/blood/blob/040de872fa75d8a6e53ceda49de0089a7ca01bb4/skills/blood/SKILL.md) covers installation. Use the locked Blood packages with a populated cache or allow the compiler to fetch them. Start from the repository root.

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
node fragments.mjs
cd ../..
for target in native wasm compact; do
  BLOOD_TARGET=$target pnpm exec vitest run --testTimeout=60000 --maxWorkers=2 --config scripts/blood/vitest.config.mjs
done
BLOOD_TARGET=native pnpm exec vitest run --testTimeout=60000 --config scripts/blood/rich.config.mjs scripts/blood/rich-parity.mjs
for suite in public annotation helpers html render rich no-context wrap; do
  pnpm exec vitest run --testTimeout=60000 --maxWorkers=2 --config scripts/blood/$suite.config.mjs
done
for binary in full-Oz full-compact; do
  for suite in public rich no-context; do
    BLOOD_STAND=$binary pnpm exec vitest run --testTimeout=60000 --maxWorkers=2 --config scripts/blood/$suite.config.mjs
  done
done
```

The measured [Boat run](boat.sh) used a fresh four-vCPU AMD EPYC Linux VM with no forwarded environment. To reproduce it with Boat installed, run `bash scripts/blood/boat.sh`. It sends the compiled files, synthetic workload and benchmark harness, installs the measurement tools in the VM, prints CSV and removes the temporary staging directory. Alternatively, with local port 9898 available, run the following. Build products and per-case reports stay in ignored output directories.

```sh
cd scripts/blood
node optimize.mjs
node run.mjs 7
node node.mjs 7
node report.mjs
node stress.mjs
```
