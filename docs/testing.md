# Tests

The suite runs with `pnpm test`. `pnpm run test:coverage` runs it with V8 coverage of `src/` and fails below 97 % of lines and statements, 98 % of functions and 94 % of branches. The coverage run leaves out the `*linear-time` files, because their growth checks measure CPU time and V8 instrumentation slows them past the 5 s default.

## Where a case goes

Tests are grouped by behaviour. A `*.fixture.ts` file holds cases as data, and the `*.test.ts` file of the same name runs them. Shared helpers live in `*.test-utils.ts`.

| Behaviour | Cases | Runner |
| --- | --- | --- |
| Sign-offs, names and closings | `closings.fixture.ts` | `closings.test.ts` |
| Contact cards, footers, registers and disclaimers | `cards.fixture.ts` | `cards.test.ts` |
| Typed text near a signature that must stay visible | `typed-text.fixture.ts` | `typed-text.test.ts` |
| Cards and blocks the reader saw earlier in a thread | `threads.fixture.ts` | `threads.test.ts` |
| Reply history, attributions and header blocks | `quotes.fixture.ts` | `quotes.test.ts` |
| Quoted mails inside history | `nested.fixture.ts` | `nested.test.ts` |
| HTML of mail clients | `clients.fixture.ts` | `clients.test.ts` |
| Markdown conversion | `markdown.fixture.ts` | `markdown.test.ts` |
| Rendering a body tree | `render.fixture.ts` | `body.test.ts` |
| Words of the language catalogs, per concept and language | `lexicon-*.fixture.ts` | `lexicon.test.ts` |

Add a mail example as a case in the fixture of its behaviour. Write a focused test only for the public API, rendering, invariants over many bodies, a helper on its own, or a linear-time check.

## Section cases

The first five fixtures and the `lexicon-*` fixtures share one case format, `SectionCase` in `sections.test-utils.ts`. A case lists the rows of the mail under test, each with one code:

| Code | The row is |
| --- | --- |
| `M` | message |
| `T` | typed by the author: message, and the hard rule forbids hiding or quoting it |
| `Q` | quoted history |
| `S` | signature, folded or hidden |
| `F` | folded signature: visible, `keepsAuthoredText` holds |
| `H` | hidden signature |
| `F.layout`, `F.sender`, `F.recurring`, `H.position`, `H.none` | folded or hidden, with that evidence |
| `*` | anything |

Prefer `F` or `H` to `S` where the docs promise one of them. A row can carry another code for one format, as in `["F", "Ada Lind", { html: "H" }]`. The `rows` template tag reads one row per line, the code first.

`formats` lists the formats a case runs in: `text` by default, and `html`, `markdown` or `stored`. `input` gives the exact body of a format where it is not built from the rows. `from`, `thread`, `layout: false`, `structure`, `protectedLines`, `history` and `quoted` pass the parse options and pin the quoted mails.

## Language catalogs

The vocabulary lives in `src/lexicon/`: one `concept` per meaning, a table of its words keyed by language. Every concept covers German, English, French, Spanish, Italian, Dutch, Portuguese and Polish, or gives the reason why a language has no such words as `{ notApplicable: "…" }`. `lexicon.test.ts` checks this, checks that every word compiles without capturing groups, and fails when a file in `src/` outside `src/lexicon/` holds a regular expression or string that alternates natural-language words; its `structural` list allows HTML, CSS, URL and other syntax, each with a reason.

The `lexicon-*.fixture.ts` files hold section cases with the id `<concept>:<language>:<kind>`, optionally followed by `:<variant>`. For every language with words, a concept needs an `original` case, where the word does its job in its usual structure, and a `counterexample`, where the same word stands in typed text and must not decide. Each concept also needs an `invariant`: the original with a change that must not matter, such as CRLF line endings, another name or an extra blank line. A language that does not work yet keeps its cases with a `gap`. A short, generic or ambiguous word needs a counterexample of its own before it joins a catalog.

## Known gaps

A known gap is behaviour that should change but has not yet. Record it as a case: `rows` holds what the parser does today, and `gap: { wanted, note }` holds what it should do and why it does not.

- The case fails as fixed once the parser does what `wanted` says. Copy `wanted` into the rows and delete `gap`.
- The case fails as a regression when the parser does neither.
- A gap must record a safe reading: no row that it wants as `M` or `T` may be `H` or `Q` today.

Nested, client and Markdown cases take a `gap` of the same kind.

## Known limits

Some typed rows are hidden by design: docs/reference.md lists them under Known limits. Mark such a row with `limit` and the anchor of that heading, as in `["H", "Gute Besserung", { limit: "known-limits" }]`. A test checks that every anchor exists.

## Sweeps and timing

A sweep over many bodies is split into tests of at most 250 bodies, and each body is parsed once per option set. A linear-time test compares the CPU time of a quarter of the input with the whole input, over interleaved pairs, or counts operations. Do not raise a timeout to make a test pass.

## Test data

Use invented data only: invented names, `*.example` domains, invented streets, postcodes, courts and register numbers, and phone numbers that cannot be dialled, such as `+49 30 1234567` or `555` numbers. Never copy text from real mail, not even a single sentence, a footer or a file name. Describe a real case in your own words.
