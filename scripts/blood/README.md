# Blood mail parser for Cloudflare Workers

This is an experimental implementation of the 0.15.0 public APIs. The npm entry points and production source are unchanged. The experiment measures output parity on named inputs. Keep the release in production until real workloads and edge resource limits have also been evaluated.

## Which implementation to use

For a Worker that needs the full library, the compact Wasm build is the best starting point for further testing. It took **156.80 µs per warm call** versus 392.42 µs for the release (2.50× throughput). Active startup fell from 81.70 to 22.90 ms. Median workerd RSS was 177.73 MiB (-2.7% relative to JS). The gzip upload grew from 193.28 to 804.30 KiB. The speed build reached 164.70 µs per call (2.38× throughput) with 187.68 MiB RSS and a 1117.69 KiB upload. For stored reads alone, JS had the smallest bundle and the lowest startup time.

Across the seven full Worker rounds, compact Wasm had lower active startup in 7/7, shorter first requests in 7/7, faster warm calls in 6/7 and lower RSS in 7/7. Warm times ranged from 295.41–567.06 µs for JS, 121.29–503.48 µs for speed and 131.03–419.02 µs for compact. The speed build beat JS on warm time in all seven rounds. The two Wasm distributions overlap widely. Choose compact for its smaller upload and lower RSS, and repeat the measurements under representative load before choosing on throughput alone. CPU availability and runtime overhead vary between VMs.

### Local Wrangler on Boat

Each entry is the median of seven fresh runs. JS is the current release. Blood and compact are the speed and size builds of the same Blood source. Upload is before compression.

| Host | API | Build | Startup ms | Ready or load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| local | text | js | 48.50 | 1271.50 | 107.90 | 457.16 | 176.55 | 176.55 | 250.9 | 105.79 |
| local | text | blood | 20.30 | 1195.11 | 52.70 | 133.14 | 180.21 | 180.21 | 1716.42 | 659.02 |
| local | text | compact | 19.00 | 1165.45 | 43.83 | 164.53 | 172.77 | 172.77 | 1254.15 | 521.17 |
| local | html | js | 56.40 | 1325.81 | 110.64 | 395.87 | 178.85 | 178.85 | 427.2 | 151.84 |
| local | html | blood | 20.80 | 1221.55 | 42.58 | 148.96 | 180.64 | 180.64 | 1834.6 | 718.88 |
| local | html | compact | 18.10 | 1205.02 | 52.09 | 161.61 | 174.06 | 174.06 | 1351.08 | 573.73 |
| local | stored | js | 13.60 | 1264.15 | 41.81 | 18.09 | 158.27 | 158.27 | 4.91 | 2.06 |
| local | stored | blood | 16.60 | 1278.88 | 35.08 | 11.33 | 159.46 | 159.46 | 54.42 | 20.55 |
| local | stored | compact | 14.50 | 1274.11 | 49.74 | 14.96 | 157.92 | 157.92 | 33.91 | 16.34 |
| local | convert | js | 71.50 | 1426.21 | 35.41 | 298.00 | 180.58 | 180.58 | 522.16 | 182.71 |
| local | convert | blood | 20.10 | 1191.44 | 38.08 | 127.10 | 182.09 | 182.09 | 1912.24 | 750.98 |
| local | convert | compact | 20.00 | 1243.22 | 57.43 | 171.19 | 174.17 | 174.17 | 1416.94 | 602.38 |
| local | full | js | 81.70 | 1649.13 | 218.49 | 392.42 | 182.70 | 182.70 | 550.37 | 193.28 |
| local | full | blood | 24.30 | 1441.60 | 69.30 | 164.70 | 187.68 | 187.68 | 2971.91 | 1117.69 |
| local | full | compact | 22.90 | 1302.75 | 51.95 | 156.80 | 177.73 | 177.73 | 1896.95 | 804.3 |

### Node on the same VM

Native loads the entire shared library in every scenario. Wasm loads the specialized entry for each individual operation and the full binary for the mixed batch. Empty cells indicate metrics that only apply to Wrangler.

| Host | API | Build | Startup ms | Ready or load ms | First ms | Warm µs/mail | RSS MiB | Peak MiB | Upload KiB | Gzip KiB |
| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: |
| node | text | js |  | 95.61 | 119.43 | 518.29 | 93.36 | 94.10 |  |  |
| node | text | native |  | 22.18 | 0.64 | 50.03 | 64.34 | 64.34 |  |  |
| node | text | wasm |  | 8.54 | 18.95 | 79.94 | 77.51 | 79.88 |  |  |
| node | text | compact |  | 7.53 | 16.48 | 123.89 | 72.71 | 72.71 |  |  |
| node | html | compact |  | 8.30 | 12.97 | 126.54 | 75.02 | 75.02 |  |  |
| node | html | js |  | 124.63 | 105.61 | 396.49 | 96.43 | 96.71 |  |  |
| node | html | native |  | 21.14 | 0.49 | 48.31 | 63.57 | 63.57 |  |  |
| node | html | wasm |  | 9.72 | 16.70 | 89.33 | 76.63 | 79.74 |  |  |
| node | stored | wasm |  | 3.59 | 2.05 | 7.63 | 64.66 | 66.23 |  |  |
| node | stored | compact |  | 3.54 | 1.59 | 9.87 | 65.08 | 66.29 |  |  |
| node | stored | js |  | 90.10 | 0.86 | 14.85 | 70.14 | 71.82 |  |  |
| node | stored | native |  | 18.48 | 0.34 | 4.66 | 70.88 | 71.86 |  |  |
| node | convert | native |  | 20.04 | 0.50 | 58.09 | 64.39 | 64.39 |  |  |
| node | convert | wasm |  | 11.19 | 7.53 | 96.00 | 77.90 | 79.86 |  |  |
| node | convert | compact |  | 8.78 | 6.20 | 133.67 | 75.77 | 75.90 |  |  |
| node | convert | js |  | 146.61 | 8.70 | 359.97 | 95.66 | 97.05 |  |  |
| node | full | js |  | 154.66 | 152.90 | 400.38 | 97.58 | 99.08 |  |  |
| node | full | native |  | 21.03 | 0.69 | 50.28 | 64.64 | 64.64 |  |  |
| node | full | wasm |  | 11.36 | 22.20 | 83.31 | 84.57 | 84.57 |  |  |
| node | full | compact |  | 10.48 | 21.04 | 119.48 | 77.00 | 77.00 |  |  |

### Longer inputs

Milliseconds per parse in Node from [seven measured batches](stress.csv). The [stress script](stress.mjs) checks the full document before timing. Each history has the indicated number of earlier messages of 60 lines each. Each release call uses its existing thread index. In the first table Blood serializes and reads that same thread on each call. The second table separates the optional cost to prepare and release a Blood snapshot from the cost of parsing with a retained snapshot. Closings repeats a sign-off and name 1,000 times.

| Workload   | Release JS | Native Blood | Wasm speed | Wasm compact |
| ---------- | ---------: | -----------: | ---------: | -----------: |
| thread-10  |      0.954 |        0.649 |      1.032 |        1.495 |
| thread-50  |      0.738 |        1.868 |      2.386 |        3.247 |
| thread-120 |      0.666 |        3.230 |      4.628 |        5.699 |
| thread-129 |      0.644 |        3.189 |      4.339 |        5.866 |
| closings   |      2.646 |        8.265 |     11.903 |       19.094 |

| History | Native setup | Native reuse | Speed setup | Speed reuse | Compact setup | Compact reuse |
| --- | --: | --: | --: | --: | --: | --: |
| thread-10 | 0.300 | 0.344 | 0.382 | 0.547 | 0.391 | 0.914 |
| thread-50 | 1.280 | 0.339 | 1.686 | 0.533 | 2.081 | 0.908 |
| thread-120 | 2.836 | 0.319 | 3.578 | 0.467 | 3.811 | 0.768 |
| thread-129 | 2.793 | 0.266 | 3.707 | 0.389 | 3.452 | 0.690 |

With 129 earlier messages, compact Wasm took 5.866 ms per ordinary parse and 0.690 ms per parse using an existing snapshot. Setup and disposal took 3.452 ms. The release took 0.644 ms per parse. Reuse requires the same thread position and options. A new message in the conversation needs a new snapshot. The Worker table excludes this optional path.

The speed build took 0.389 ms per repeated parse with a prepared 129-message history. The largest slowdown came from 1,000 repeated sign-offs and names. The compact parser took 19.094 ms there versus 2.646 ms for JS. The cost of evaluating candidates on dense, ambiguous closing sequences deserves separate profiling. The mixed Worker numbers cannot predict that case.

### Wasm linear memory

The [memory probe](memory.mjs) measures the byte capacity of each full module’s linear memory in Node. The first batch contains the same 48 cases as the mixed Worker. Each repeat adds 100 batches. Between repeats the probe parses a 319,495-byte message with one unusually long line. The [byte counts](memory.csv) show allocator capacity. They exclude V8 code, JavaScript objects and the rest of the process. Do not add them to RSS.

| Build | Initial MiB | One batch | After 100 more | Large input | After 100 more small batches |
| --- | --: | --: | --: | --: | --: |
| Speed | 1.3125 | 1.4375 | 1.4375 | 2.6250 | 2.6250 |
| Compact | 1.3125 | 1.4375 | 1.4375 | 2.6250 | 2.6250 |

The [raw samples](samples.csv) include every round, including startup profiles with zero active samples. Local Wrangler measures a development runtime. Its RSS includes the process and its runtime overhead. These figures cannot establish production isolate memory or edge cold-start latency.

## Output comparisons

All 985 Blood tests passed. The repository checks, 8,354 release tests and 8,262 coverage tests passed. The public adapters passed 8,357 tests for both full Wasm builds. Three of those tests cover user callbacks. The Blood linter reported 19 suggestions, mostly manual search loops. The compiler requires the explicit copy of a raw tag name that the linter suggests removing.

- [Section comparison](parity.mjs) checks the original release against native Blood and both Worker builds. It compares all 6,593 text documents, their compact text, 124 HTML client projections, 6,593 stored reads and 6,593 writes independently. All outputs matched. The 2,111 cases with thread options also matched on the prepared path. All source ranges reconstructed their input. No additional typed rows were hidden. Each of the 124 HTML examples was also reopened as plain text and with its saved structure. All 248 comparisons matched for sections, compact content and source reconstruction.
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

- [Saved cursors](parse-fields.blood) locate the option fields in one pass so each flag lookup can skip a large serialized conversation. The detector considers earlier identities throughout the thread and bounds its whole-copy search to the recent window. It tracks repeated contacts separately.
- [Closing lookups](closing.blood) use an initial-word index and byte-length offsets generated from the existing language catalogs. The detector stops a speculative candidate at a later sign-off before contact details can connect the two.
- [Stored reads](stored.blood) use byte offsets directly on ASCII text. For other text they keep a checkpoint every 64 UTF-16 units. This avoids a full offset table while retaining exact source ranges.
- The Wasm module hands the result to the host before releasing its bytes. An unexpectedly large result no longer triggers another parse. Capping Binaryen inlining limits the amount of code V8 must optimize in a single function. The timings include the host transition and copying the serialized result.

## Workers and Blood settings

[Workers supports Wasm SIMD, lacks threads and has partial experimental WASI support](https://developers.cloudflare.com/workers/runtime-apis/webassembly/). The [Wrangler bundler](https://developers.cloudflare.com/workers/wrangler/bundling/) imports the precompiled module. The [bridge](bridge.mjs) instantiates once per module, writes UTF-8 directly into reusable linear memory and refreshes views after memory growth. A single synchronous host import, `env.mail_result`, copies the finished JSON string before Blood frees it. It avoids reparsing a long message when the output would exceed a guessed capacity. Smaller requests release oversized scratch allocations. The Wasm memory high-water mark can still stay elevated. Input strings must be encodable as UTF-8.

The [build](build.mjs) also compiles and inspects `wasm32-wasi`. That artifact imports `wasi_snapshot_preview1.proc_exit` and omits the allocator exports required by this binding. No parser operation requires operating-system services. Both measured builds use freestanding `wasm32`, SIMD and Binaryen with a cap of 128 on one-caller inlining to limit large functions and compiler memory. The speed build uses Blood release level 3 and Binaryen -O3. Compact uses Blood z, merges similar functions, optimizes for size to convergence and strips nonessential sections. The [optimization probe](optimize.mjs) checks five variants and rotates 15 measured batches per API. The [final local Node trial](optimization.csv) of the mixed workload took 63.18 µs with Binaryen -O3 and 65.43 µs with -Oz. The choice favors the mixed workload. The fastest variant varied by operation. These tuning measurements were separate from the isolated Boat results. Native uses the full shared library through Koffi.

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
for binary in native full-O3 full-compact; do
  BLOOD_STAND=$binary node fragments.mjs
  BLOOD_STAND=$binary node fragments.mjs --replay
  BLOOD_STAND=$binary BLOOD_SEED=20261227 node fragments.mjs
done
cd ../..
for target in native wasm compact; do
  BLOOD_TARGET=$target pnpm exec vitest run --testTimeout=60000 --maxWorkers=2 --config scripts/blood/vitest.config.mjs
done
BLOOD_TARGET=native pnpm exec vitest run --testTimeout=60000 --config scripts/blood/rich.config.mjs scripts/blood/rich-parity.mjs
for suite in public annotation helpers html render rich no-context wrap; do
  pnpm exec vitest run --testTimeout=60000 --maxWorkers=2 --config scripts/blood/$suite.config.mjs
done
for binary in full-O3 full-compact; do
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
node memory.mjs
```
