# VIRAAM — Architecture

Last updated: 28 Nov 2026 · v2.0

## Shape

A static, local-first single-page app. No backend, no account, no API keys, no network calls for user data. Everything runs in the browser and persists to `localStorage`.

```
Browser
├── React 19 + React Router 7 (SPA, lazy routes)
├── Zustand store (persisted: viraam-store-v1, schema v2)
│     trades · rules · profile · reviews · batches (imports) · scenarios · ohlc · strategies · theme · mode
├── Pure TypeScript engines (src/lib, no React, unit-tested)
│     charges.ts          versioned NSE charge schedule → per-order charges
│     executions.ts       fill-level FIFO (long+short, partials, reversals, open lots) + reconciliation
│     import.ts           CSV read, column mapping, Zerodha preset, closed-trade template, date parsing
│     rules.ts            rule engine → AnnotatedTrade (breaches, net, R)
│     analytics.ts        summary, equity/drawdown, rule stats, patterns, discipline score v2
│     isolationForest.ts  pre-trade features, Isolation Forest, chronological split, diagnostics
│     ml.ts               z-score statistical baseline (descriptive)
│     whatIf.ts           historical what-if replay, block bootstrap, risk surface
│     scenario.ts         parametric Monte Carlo (assumption model)
│     assistant.ts        deterministic intent router with trade citations
│     dataProviders.ts    market-data provider interface (synthetic sample only)
└── UI (src/pages, src/components)
      Landing (eager) · AppShell (lazy) · 12 lazy routes · RiskSurface3D (lazy three.js)
```

## Data flow

1. **Import**: `readCsv` → (`executionsFromRows` + `matchExecutions`) or `parseCsv` → preview with a `Reconciliation` → on confirm `importTrades(trades, batch)`. Batches allow undo and re-import protection.
2. **Annotate**: `useAnalytics` memoises `annotateTrades(trades, rules)` → `computeAnalytics(..., capital)`.
3. **Model**: `useModel` fits the Isolation Forest once per (trades, capital, risk %) and caches it in a `WeakMap`.
4. **Pages** read the memoised results. Scenario Lab and Replay derive their own views with `useDeferredValue` so sliders stay responsive.

## Labelling of intelligence

| Basis | Where | Examples |
|---|---|---|
| Rule | `rules.ts` | risk above plan, daily-loss limit, trade cap, post-loss re-entry, window, no stop, stop moved, R:R, loss streak |
| Statistical | `analytics.ts`, `ml.ts`, `assistant.ts` | discipline score, pattern comparisons, z-score baseline, hour and post-loss analysis |
| Model | `isolationForest.ts` | unusual pre-trade context ranking |
| Scenario | `whatIf.ts`, `scenario.ts` | historical filter, bootstrap, risk surface, parametric MC |
| LLM | none | No language model is used. |

## Hosting

GitHub Pages at `/viraam/` from the `gh-pages` branch; source on `main`. `npm run build:pages` builds with base `/viraam/`, and `scripts/pages-entrypoints.mjs` copies `index.html` into every route folder so direct loads and refreshes return HTTP 200. Unknown paths fall back to `404.html` (HTTP 404; the app still renders its NotFound page).

## Bundles (production, gzip)

Entry: `index` 51 KB + `vendor` (React, router, zustand) 96 KB + CSS 18 KB. three.js (244 KB) and recharts (135 KB) load only on routes that need them. See `docs/PERFORMANCE.md`.
