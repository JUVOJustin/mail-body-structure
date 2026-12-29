# Tests

`pnpm test` runs two layers:

1. **Parser, fixture, lexicon, and invariant tests in Blood** (`pnpm run test:blood` / `blood test --frozen --engine native`): all unit tests inside `pkg/mail/` plus the fixture, lexicon, API, and invariant suites in `test/blood/`.
2. **JS/Wasm ABI, callback, and trap-recovery tests in Node** (`pnpm run test:js` / `node --test test/js/*.test.ts`): thin integration tests covering all npm entry points, caller callbacks, Wasm bridge recovery, and TypeScript declarations (`tsc --noEmit`).

## Where a case goes

Parser tests are grouped by behaviour. A `test/fixtures/*.json` file holds cases as data, and the Blood runners in `test/blood/` execute them natively.

| Behaviour | Cases | Runner |
| --- | --- | --- |
| Sign-offs, names and closings | `test/fixtures/closings.json` | `test/blood/sections_tests.blood` |
| Contact cards, footers, registers and disclaimers | `test/fixtures/cards.json` | `test/blood/sections_tests.blood` |
| Typed text near a signature that must stay visible | `test/fixtures/typed-text.json` | `test/blood/sections_tests.blood` |
| Cards and blocks the reader saw earlier in a thread | `test/fixtures/threads.json` | `test/blood/sections_tests.blood` |
| Reply history, attributions and header blocks | `test/fixtures/quotes.json`, `test/fixtures/malformed-history.json` | `test/blood/sections_tests.blood` |
| Quoted mails inside history | `test/fixtures/nested.json` | `test/blood/nested_tests.blood` |
| HTML of mail clients | `test/fixtures/clients.json` | `test/blood/clients_tests.blood` |
| Rendering a body tree | `test/fixtures/render.json` | `test/blood/clients_tests.blood` |
| Invitations, meetings, calendar answers and reactions | `test/fixtures/invitations.json` | `test/blood/invitation_tests.blood` |
| Words of the language catalogs, per concept and language | `lexicon/*.json`, `test/fixtures/lexicon-*.json` | `test/blood/lexicon_tests.blood`, `test/blood/sections_tests.blood` |
| Public API, links, mentions, annotations, linear-time & invariants | `test/blood/api_tests.blood`, `test/blood/invariants_tests.blood` | `blood test --frozen --engine native` |
| JS/Wasm ABI, callbacks, trap recovery & Worker smoke | `test/js/*.test.ts`, `scripts/worker-smoke.mjs` | `node --test test/js/*.test.ts` |

Add a mail example as a case in the fixture of its behaviour. Write a focused test in `test/blood/` for API behaviour, rendering, invariants over many bodies, or linear-time checks, and in `test/js/` only for JS/Wasm boundary contracts.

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

The vocabulary lives in `lexicon/*.json`: one concept per meaning, a table of its words keyed by language. Every concept covers German, English, French, Spanish, Italian, Dutch, Portuguese and Polish, or gives the reason why a language has no such words as `{ "notApplicable": "…" }`. After editing `lexicon/*.json`, regenerate `pkg/mail/catalog.blood` with `node scripts/catalog.mjs`. `test/blood/lexicon_tests.blood` checks catalog completeness, and `node scripts/catalog.mjs --check` verifies the generated Blood tables match `lexicon/*.json`.

The `test/fixtures/lexicon-*.json` files hold section cases with the id `<concept>:<language>:<kind>`, optionally followed by `:<variant>`. For every language with words, a concept needs an `original` case, where the word does its job in its usual structure, and a `counterexample`, where the same word stands in typed text and must not decide. Each concept also needs an `invariant`: the original with a change that must not matter, such as CRLF line endings, another name or an extra blank line. A language that does not work yet keeps its cases with a `gap`. A short, generic or ambiguous word needs a counterexample of its own before it joins a catalog.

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
