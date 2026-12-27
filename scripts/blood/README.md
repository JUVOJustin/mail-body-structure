# Blood mail parser for Cloudflare Workers

This is an experimental implementation of the 0.15.0 public APIs. The npm entry points and production source are unchanged. The experiment measures output parity on named inputs. Keep the release in production until real workloads and edge resource limits have also been evaluated.

## Which implementation to use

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

The [shared tokenizer](htmltokens/README.md) comes from the experimental Blood workspace in [Citation Media's HTML parser](https://github.com/Citation-Media/html-parser). That workspace had no published revision with the tokenizer. This checkout includes the standalone MIT-licensed source and its tests as a [workspace member](workspace.blood), so the build needs no sibling checkout or second Wasm instance. The SHA-256 of the upstream token source is `067f3d10852167a3a96d7af740cd86e7a6ec951a397baae3181eaacca37d25bb`. Prefer a locked package dependency when a revision is available.

1. The cursor lends the mail parser raw tag, attribute and text ranges. The [projection](markup.blood) uses original client containers, protected text, attribution and nearby history to decide which rows can fold. The [rich importer](htmlimport.blood) keeps structure and formatting. Both use the same tokenizer. Detection happens before converting to Markdown, while client metadata is available.
2. [Plain text](rich_text.blood) enters through source lines. A [controlled comparison](wrap-comparison.mjs) escaped literal markup and wrapped each input in a div with br line breaks. Only 4,538 of 6,593 projected texts remained identical, and only 4,517 retained the section types and offsets. A pre wrapper retained the same 4,538 texts and only 1,309 section shapes. The line adapter preserves original line endings, literal HTML and UTF-16 offsets without manufacturing markup.
3. HTML and text feed the same open, text and close events into the [body writer](rich.blood). The normal path returns the public editable mail AST. [Direct conversion](convert.blood) builds renderer nodes in Blood and returns the final HTML, text or Markdown in one call. It avoids sending an AST to JavaScript and parsing it again. The renderer retains the mail-specific quote, signature, mention, link and formatting contracts. The sibling package's generic web Markdown output has a different contract.
4. [Markdown input](markdown.blood) uses Blood's GFM events. [Stored directives](stored.blood) index UTF-16 boundaries lazily and use borrowed slices for validation. [Writing](writer.blood) checks coverage and boundaries independently. Text detection, thread comparison, annotations, HTML processing, rendering, stored data and JSON output execute in Blood. The Worker has no release parser or fallback. JavaScript handles module loading, HTTP, UTF-8 transfer and timing. The API test bindings can call caller-supplied functions. Suspended callbacks can require repeated passes and are excluded from the timing corpus.

### Moving general HTML processing to the sibling package

The optional probe parsed all 124 synthetic client messages with the sibling Blood AST API. All 124 trees could be constructed. The generic `astToText(tree).content` matched `htmlMailText` exactly 0 times. Ten differed only in whitespace. The generic `astToMarkdown` matched the release's HTML-to-Markdown conversion 6 times. These measure different output contracts. For example, web text can flatten a forwarded message header into a single line and omit the quote prefix. Mail offsets and stored section boundaries depend on those distinctions.

The [optional HTML comparison](html-ast-comparison.mjs) uses Node 24 to supply the precompiled Wasm import that Wrangler normally provides. After building the sibling experiment, run `node scripts/blood/html-ast-comparison.mjs /path/to/html-parser/bench/dist/index.js` from this repository. Two local builds gave the same counts, with parser.wasm SHA-256 `0e1a15184fa0ddf9ffc710652c2cf4a832f7ec6d70802eeb1bd9f79b75fdbd5b` and `55827803e88e9919afcb13b5d08016c221ec0533234a3cd98c57968db03b1548`. This comparison adds no runtime dependency.

The sibling's native `scanner.parse_ast` already exposes typed nodes with subtree end indices. It owns decoded strings and needs a base URL. Its node indices do not identify positions in the original HTML. For mail, expose the underlying traversal as a dependency in the same Wasm module. A caller that needs one view should be able to consume events directly. Reserve an optional node index for ancestor and sibling queries or several outputs from one parse.

1. **HTML package** — provide fragment and document modes with open, text and close events, borrowed UTF-8 source spans, decoded text and attributes, and explicit or implied ends. Centralize void elements, raw text, malformed comments, leading newlines, entity decoding and bounded recovery on truncated input. Allow relative URLs and `cid:` references to reach the caller unchanged. Move the generic cases in `mail_token` there first.
2. **Mail package** — use tag ancestry, client classes, styles, sender and thread evidence to annotate those events before projection. Preserve authored replies, code, forwards, signature evidence and link warnings. Track UTF-16 offsets in the projected text separately from source byte spans. Keep mail-specific formatting, and let the existing line adapter supply plain text.
3. **Migration checks** — compare each projection, structure, stored reopen, compact view, rich document and rendering against the release. Include deep nesting, broken tags, entities, emoji, preformatted text, inline replies and literal markup. Measure the linked module's size, startup, memory and long-thread time before replacing either consumer. Passing a JSON tree between two Wasm modules would add serialization and another instance.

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
