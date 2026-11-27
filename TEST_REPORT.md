# TEST_REPORT.md

## Last run

- `npm run typecheck`: pass (0 errors).
- `npm run lint`: pass (0 errors, 9 warnings).
- `npm run test`: 6 files, 48 tests, all passed, ~2.1s.
- `npm run build`: pass (chunk-size warning only).
- `npm run test:e2e`: 8 tests, all passed (last run before v2 additions).

## Test inventory (v2)

- Unit: 48 (rules 15, analytics 9, scenario 7, import 8, assistant 6, ml 3).
- E2E: 8 (landing, routes, risk checker, journal search, weekly review, scenario, mobile menu, mobile overflow).

## New tests (v2)

- `src/lib/ml.test.ts`: insufficient-data handling, size-jump detection, model card.

## Known gaps

- No axe-core accessibility scan in CI.
- No Lighthouse run.
- MarketContext page not covered by E2E.
- ml.ts not yet covered for the anomaly scan UI.
- Cross-browser (Firefox/Safari) not run.
