# Mail body parser guidance

## Detection rules

- Keep general detection in this library. Share evidence and boundary decisions across plain text, HTML, Markdown and stored sections. Check existing rules for overlap or contradictions before adding another heuristic.
- Never tune detection to a fixture, customer or individual message. Do not add exceptions keyed to a sender, domain, exact sentence, row count or fixed order of optional fields. Use documented format markers and combine independent signals from client markup, message structure, proximity, sender and thread context, and recurring language or layout.
- Explain in the change description which signals justify a boundary, which evidence rules it out and how conflicting signals are resolved. Preserve authored text when uncertain. Protect inline replies, corrections, questions, postscripts, examples and code in both visible and compact output.
- Keep natural-language words in the language catalogs in `src/lexicon/`, one concept per meaning, with every supported language or a reason why it has none. Keep structure (anchors, separators, numbers, positions) at the call site. A word alone must never hide text: a short, generic or ambiguous word decides only in a structure that confirms it, and needs a counterexample case.
- Build a pattern with catalog words as `new Pattern(() => source, flags)` and never at module level as a `RegExp`, so that loading stays cheap. [Patterns](docs/reference.md#patterns)
- Keep scans bounded and avoid repeated parsing. Measure changes on representative long conversations and deeply nested or malformed inputs.

## Regression tests

Follow [the testing guide](docs/testing.md). Reproduce a bug with synthetic data before changing detection. Never commit customer data or pass original messages to delegated agents.

For each changed rule, keep three independently named cases with explicit expectations.

1. **Original** reproduces the behaviour and specifies what must remain visible and what may fold.
2. **Invariant** varies wording, order, spacing, line endings or optional blocks while preserving the expected interpretation.
3. **Counterexample** changes the meaning or removes decisive evidence. Include plausible authored text that resembles a footer or quotation. Verify that an overly broad rule would fail this test.

Use the same assertions for equivalent inputs. Mark authored rows with `T` in section fixtures. Never weaken a test, change a typed row to a wildcard, or add a test-only parser branch to make a failure disappear. Compare results case by case. A new success cannot offset a regression elsewhere.

Check relevant direct and stored paths against expected content, including compact text. Verify that section offsets reconstruct the source exactly. Exercise malformed or truncated input and invalid directives. Run `pnpm run check`, `pnpm test` and `pnpm run test:coverage` for parser changes.
