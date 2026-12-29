# Mail body parser guidance

## Repository layout

The parser is a Blood-first library (`workspace.blood`) with a WebAssembly transport and thin TypeScript/JavaScript bindings for npm and Cloudflare Workers.

| Path | Role | Constraints |
| --- | --- | --- |
| `pkg/mail/` | Core Blood mail parser library (`mail`) | Must stay pure (`caps: []`), zero FFI, zero JS/Node dependencies, reusable directly via `blood pkg add ... --path pkg/mail`. |
| `pkg/mail-wasm/` | Freestanding WebAssembly transport (`mail_wasm`) | Declares only the `mail_*` FFI export (`mail_parse`) and `env.mail_result` sink, calling into `pkg/mail/`. |
| `bindings/` | Thin TypeScript/JS npm wrapper compiled into `dist/` | Runtime loaders (`#mail-module`: `workerd`, `node`, `browser`), Wasm bridge (`bridge.ts`), public `.d.ts` types, and the npm entry point (`index.ts`, the only one). **Never add parser logic, `parse5`, `marked`, or Vitest.** |
| `lexicon/` | Natural-language vocabulary catalogs (`*.json`) | Source of truth for all concepts and languages. Regenerate `pkg/mail/catalog.blood` with `node scripts/catalog.mjs` and verify with `node scripts/catalog.mjs --check`. |
| `test/blood/` | Blood integration, fixture, lexicon, API & invariant tests (`mail_tests`) | Workspace test member (`caps: [.Fs, .Env]`) that reads `test/fixtures/*.json` and `lexicon/*.json` so `pkg/mail/` keeps `caps: []`. |
| `test/fixtures/` | Declarative JSON test corpora (`*.json`) | Synthetic regression fixtures for sections, threads, nested quotes, HTML clients, rendering, and lexicon behaviour. |
| `test/js/` | Thin `node --test` integration tests (`*.test.ts`) | Only JS/Wasm boundary checks: npm entry point, caller callbacks, bridge trap recovery, and `.d.ts` contracts. |
| `scripts/` | Build, catalog generation, Wasm optimization & smoke scripts | `build.mjs` compiles `pkg/mail-wasm/` -> `dist/mail.wasm` via `wasm-release.mjs` (Binaryen) and compiles `bindings/` -> `dist/`. `hot.json` lists the functions compiled for speed; the rest is compiled for size. Refresh it with `node scripts/hot.mjs`. |

Keep general detection in `pkg/mail/`. Share evidence and boundary decisions across plain text, HTML, Markdown and stored sections. Check existing rules for overlap or contradictions before adding another heuristic.

## Detection rules

- Never tune detection to a fixture, customer or individual message. Do not add exceptions keyed to a sender, domain, exact sentence, row count or fixed order of optional fields. Use documented format markers and combine independent signals from client markup, message structure, proximity, sender and thread context, and recurring language or layout.
- Explain in the change description which signals justify a boundary, which evidence rules it out and how conflicting signals are resolved. Preserve authored text when uncertain. Protect inline replies, corrections, questions, postscripts, examples and code in both visible and compact output.
- Keep natural-language words in `lexicon/*.json`, one concept per meaning, with every supported language or a `notApplicable` reason. Regenerate `pkg/mail/catalog.blood` with `node scripts/catalog.mjs` and verify with `node scripts/catalog.mjs --check`. Keep structure (anchors, separators, numbers, positions) at the call site. A word alone must never hide text: a short, generic or ambiguous word decides only in a structure that confirms it, and needs a counterexample case.
- Keep scans bounded and avoid repeated parsing. Measure changes on representative long conversations and deeply nested or malformed inputs.

## Where tests belong

Follow [the testing guide](docs/testing.md). Reproduce a bug with synthetic data before changing detection. Never commit customer data or pass original messages to delegated agents.

| Test type | Location | Runner |
| --- | --- | --- |
| Focused internal Blood unit tests | Inline `test "..."` in `pkg/mail/*.blood` | `pnpm run test:blood` |
| Section, thread, nested, HTML client, render & lexicon fixtures | `test/fixtures/*.json` + `test/blood/*_tests.blood` | `pnpm run test:blood` |
| Public API, link, mention, annotation, directive, linear-time & invariant checks | `test/blood/api_tests.blood`, `test/blood/invariants_tests.blood` | `pnpm run test:blood` |
| JS/Wasm ABI, npm entry point, JS callbacks, bridge trap recovery & `.d.ts` types | `test/js/*.test.ts` | `pnpm run test:js` (`node --test`) |
| Packed npm tarball & Cloudflare Worker (`workerd`) smoke checks | `scripts/check-package.sh`, `scripts/worker-smoke.mjs` | CI / release / manual |

Never add parser behaviour tests to `test/js/` — put all detection, rendering, lexicon, and invariant coverage in Blood (`pkg/mail/` or `test/blood/` + `test/fixtures/`).

For each changed rule, keep three independently named cases with explicit expectations:

1. **Original** reproduces the behaviour and specifies what must remain visible and what may fold.
2. **Invariant** varies wording, order, spacing, line endings or optional blocks while preserving the expected interpretation.
3. **Counterexample** changes the meaning or removes decisive evidence. Include plausible authored text that resembles a footer or quotation. Verify that an overly broad rule would fail this test.

Use the same assertions for equivalent inputs. Mark authored rows with `T` in section fixtures (`test/fixtures/*.json`). Never weaken a test, change a typed row to a wildcard, or add a test-only parser branch to make a failure disappear. Compare results case by case. A new success cannot offset a regression elsewhere.

Verify that section offsets reconstruct the source exactly. Exercise malformed or truncated input and invalid directives. Run `pnpm run build`, `pnpm run check`, and `pnpm test` for parser changes.
