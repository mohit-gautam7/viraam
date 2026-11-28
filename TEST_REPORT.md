# TEST_REPORT.md

Run on 28 Nov 2026, Windows 11, Node 24.13, Chrome stable (Playwright channel `chrome`).

## Commands and results

| Command | Result |
|---|---|
| `npm run typecheck` | Pass (0 errors) |
| `npm run lint` | 0 errors, 14 warnings: 9 `react-hooks/set-state-in-effect` in pre-existing pages (WeeklyReview, Journal, Settings, Replay day reset), 4 `react-refresh/only-export-components` (files exporting helpers next to components), 1 unused eslint directive |
| `npm run test` | **94 passed**, 1 skipped (opt-in ML report) in 11 files |
| `npm run test:e2e` | **24 passed** (16 desktop-chrome at 1440×900, 8 mobile-chrome Pixel 7 at 390×844), 2.5 min |
| `ML_REPORT=1 npx vitest run src/lib/mlEval.report.test.ts` | Report written to `docs/ml-eval-output.json` |
| Lighthouse 12, Vercel production (https://viraam-mu.vercel.app) | Desktop 100 / 100 / 100 / 100; mobile 86–91 / 100 / 100 / 100 over two runs (best: FCP 1.9 s, LCP 2.0 s, TBT 290 ms, CLS 0). SEO was 91 until robots.txt was added |
| Lighthouse 12, GitHub Pages mirror | Desktop 96; mobile 81–83 (first run before the bundle fix: 65) |

## Unit test inventory (src/lib)

| File | Tests | Covers |
|---|---|---|
| `executions.test.ts` | 17 | Charges vs hand-computed fixtures (options, futures, delivery, short mirror, schedule by date, brokerage apportioning); FIFO short, scale-in, reversal, open position, duplicates and re-import, cash-flow reconciliation, reported fees; symbol→segment; Indian date formats; column-mapped import with partial fills; BOM |
| `import.test.ts` | 8 | Closed-trade CSV, bad rows listed, round-trip export, Zerodha detection and matching |
| `rules.test.ts` | 15 | Every rule's trigger and non-trigger |
| `analytics.test.ts` | 9 | Summary, costs, equity, score, empty journal, windows, weekly groups |
| `isolationForest.test.ts` | 7 | c(n), planted outlier, determinism, minimum data, **no future leakage**, chronological split diagnostics, injected anomalies |
| `whatIf.test.ts` | 10 | Identity replay, trade cap, loss cap, cooldown, risk resize, cost stress, bootstrap determinism and stress, surface monotonicity |
| `assistant.test.ts` | 11 | Suggested questions, routing, refusal without data, determinism, citations are real and consistent, scenario basis, no emotion as fact |
| `scenario.test.ts` | 7 | Parametric Monte Carlo |
| `ml.test.ts` | 3 | z-score baseline |
| `strategy.test.ts` | 1 | Multi-leg net premium and aggregation |
| `reports.test.ts` | 6 | Breakdowns (incl. multi-key tags), Monday-first calendar, weekday/holding/R buckets, filters, tag normalisation |

## E2E inventory (`e2e/`)

Landing hero + ≥56 px CTA + live preview recalculation; landing axe; every app route renders without runtime errors or NaN; axe on dashboard, scenario, import, behaviour, replay; import sample → reconcile (₹6,809 cash-flow check) → import → undo; Scenario Lab presets change results and tabs deep-link; Replay step moves the clock; assistant citations open Replay; command palette + theme toggle; risk checker charges and no-order boundary; journal search; weekly review persistence; nested deep link after reload. Mobile: landing CTA ≥48 px and no overflow; menu navigation; no horizontal overflow on 5 routes.

## Independent financial checks

The charge and FIFO fixtures in `executions.test.ts` were calculated by hand from the published schedule before running the code (e.g. NIFTY option round trip 75 × ₹100 → ₹110 = ₹66.42; futures 75 × 24,000 → 24,100 = ₹1,069.11). The sample tradebook in the Import page was checked by hand in the browser: NIFTY ₹1,125, BANKNIFTY short ₹4,550, RELIANCE ₹930 + reversal ₹204, INFY left open; total ₹6,809 equals the no-FIFO cash-flow check.

## Not covered

Firefox/WebKit (only Chrome channel installed); real broker files other than the synthetic Zerodha-format sample; WebGL-off rendering is covered by the fallback component but not by an automated GPU-disabled run.
