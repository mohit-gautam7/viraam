# Testing report

## 1. Test inventory

- **Unit (Vitest):** 45 tests across 5 files — `rules.test.ts` (15), `analytics.test.ts` (9), `scenario.test.ts` (7), `import.test.ts` (8), `assistant.test.ts` (6).
- **E2E (Playwright):** 8 tests across 2 specs — landing/demo load, all 9 routes render, risk checker verdict, journal search, weekly review save+reload, scenario inherit+limits, mobile menu open/navigate/close, mobile no horizontal overflow.

## 2. Commands

```bash
npm run typecheck   # tsc -b --noEmit
npm run lint        # eslint .
npm run test        # vitest run
npm run test:e2e    # playwright test
npm run build       # tsc --noEmit && vite build
```

## 3. Last run

- `npm run test`: 5 files, 45 tests, all passed, 2.58s.
- `npm run test:e2e`: 8 tests, all passed, ~1.6m (includes build).
- `npm run typecheck`: clean.
- `npm run build`: clean (chunk-size warning only).

## 4. Coverage of logic

- Rule engine: clean trade, risk breach, daily-loss, overtrade, revenge (tagged and inferred), outside window, no stop, stop moved, min R:R, loss streak, multi-breach.
- Analytics: headline metrics, cost subtraction, discipline score, empty journal (no NaN), date windows anchored to latest trade, weekly grouping (Mon–Sun, newest first).
- Scenario: determinism, percentile ordering, probability bounds, break-even formula, zero-capital safety, horizon length.
- Import: generic parse + P&L both directions, bad rows, round-trip, Zerodha FIFO, multi-fill split, unmatched fills, non-tradebook rejection.
- Assistant: all suggested questions return evidence + method, routing, fallback without data, stability.

## 5. What is not tested

- Visual regression (no screenshot diffing).
- Accessibility (axe not wired into CI; manual checks only).
- Performance budgets (no automated Lighthouse gate).
- Cross-browser (Chrome only; Firefox/Safari not run).

## 6. Known limitations

- Zerodha import is long-only (buy→sell). Short round trips are reported as unmatched.
- Weekly review test depends on the demo headline; if the headline copy changes, the E2E selector must update (we use the `SYNTHETIC DEMO` badge instead).
- Playwright uses the installed Chrome channel; CI must have Chrome.

## v2 — 28 Nov 2026

See `TEST_REPORT.md` for exact commands and results: 88 unit, 20 E2E (incl. axe), Lighthouse. Hand-computed financial fixtures live in `src/lib/executions.test.ts`; the ML evaluation is reproducible with `ML_REPORT=1 npx vitest run src/lib/mlEval.report.test.ts`.
