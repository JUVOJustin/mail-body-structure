# Mail body parser guidance

## Architecture

- The parser is implemented in Blood (`pkg/mail/`) with a freestanding WebAssembly transport (`wasm/`) compiled into `dist/mail.wasm` via `scripts/build.mjs` and `scripts/wasm-release.mjs`.
- `src/` holds only thin TypeScript/JS bindings over `dist/mail.wasm` (using `#mail-module` for `workerd`, `node`, and browser runtimes). Do not reintroduce parser logic, `parse5`, `marked`, or Vitest in JavaScript.
- Keep general detection in `pkg/mail/`. Share evidence and boundary decisions across plain text, HTML, Markdown and stored sections. Check existing rules for overlap or contradictions before adding another heuristic.

## Detection rules

- Never tune detection to a fixture, customer or individual message. Do not add exceptions keyed to a sender, domain, exact sentence, row count or fixed order of optional fields. Use documented format markers and combine independent signals from client markup, message structure, proximity, sender and thread context, and recurring language or layout.
- Explain in the change description which signals justify a boundary, which evidence rules it out and how conflicting signals are resolved. Preserve authored text when uncertain. Protect inline replies, corrections, questions, postscripts, examples and code in both visible and compact output.
- Keep natural-language words in the language catalogs in `lexicon/*.json`, one concept per meaning, with every supported language or a `notApplicable` reason. Regenerate `pkg/mail/catalog.blood` with `node scripts/catalog.mjs` and verify with `node scripts/catalog.mjs --check`. Keep structure (anchors, separators, numbers, positions) at the call site. A word alone must never hide text: a short, generic or ambiguous word decides only in a structure that confirms it, and needs a counterexample case.
- Keep scans bounded and avoid repeated parsing. Measure changes on representative long conversations and deeply nested or malformed inputs.

## Regression tests

Follow [the testing guide](docs/testing.md). Reproduce a bug with synthetic data before changing detection. Never commit customer data or pass original messages to delegated agents.

For each changed rule, keep three independently named cases with explicit expectations.

1. **Original** reproduces the behaviour and specifies what must remain visible and what may fold.
2. **Invariant** varies wording, order, spacing, line endings or optional blocks while preserving the expected interpretation.
3. **Counterexample** changes the meaning or removes decisive evidence. Include plausible authored text that resembles a footer or quotation. Verify that an overly broad rule would fail this test.

Use the same assertions for equivalent inputs. Mark authored rows with `T` in section fixtures (`fixtures/*.json`). Never weaken a test, change a typed row to a wildcard, or add a test-only parser branch to make a failure disappear. Compare results case by case. A new success cannot offset a regression elsewhere.

- Parser, fixture, lexicon, and invariant tests run natively in Blood (`pnpm run test:blood` / `blood test --frozen --engine native`).
- JS/Wasm ABI, callback, bridge trap-recovery, and TypeScript declaration tests run via Node's built-in test runner (`pnpm run test:js` / `node --test test/*.test.ts`).
- Verify that section offsets reconstruct the source exactly. Exercise malformed or truncated input and invalid directives. Run `pnpm run build`, `pnpm run check`, and `pnpm test` for parser changes.
