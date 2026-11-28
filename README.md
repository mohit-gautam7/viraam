# VIRAAM

**Pause. Reflect. Trade with discipline.** An evidence-backed trading-discipline workspace for Indian retail traders: reconciled tradebook imports, real NSE charges, explainable behaviour analytics, an in-browser anomaly model, a Scenario Lab that replays your own history under better rules, and a pre-trade risk check.

- **Live (primary, Vercel):** https://viraam-mu.vercel.app (no sign-up, no API key; "Launch Live App" loads a labelled synthetic demo)
- **Mirror (GitHub Pages):** https://mohit-gautam7.github.io/viraam/
- **Source:** https://github.com/mohit-gautam7/viraam (`main` = source and Vercel production branch, `gh-pages` = Pages build)

> Decision support only. No stock tips, no order execution, no return promises. Demo data is synthetic and labelled everywhere.

## What it does

| Area | Highlights |
|---|---|
| Import & reconcile | Zerodha Console tradebook (verified schema) or any broker fill CSV via column mapping; closed-trade template; FIFO in both directions with partial fills, scale-ins, reversals and open positions; duplicate and re-import protection; reconciliation report (FIFO P&L vs a cash-flow check, quantity balance, calculated vs reported charges); import history with undo |
| Charges | Versioned NSE schedule (brokerage, STT, exchange, SEBI, stamp duty, GST) verified against zerodha.com/charges on 28 Nov 2026; per-order brokerage apportioned across partial fills |
| Reports | P&L calendar (click a day to replay it), 8 KPI strip, daily P&L, R-multiple distribution, breakdowns by instrument / setup / segment / long-short / weekday / hour / holding time / tag / emotion, filters (dates, segment, direction, setup, tag, outcome, rule status, search), filtered CSV export |
| Analytics | Net P&L after charges, capital-based drawdown %, profit factor (∞ / N/A, never a fake number), expectancy, R, hour and weekday views; discipline score v2 with documented components and weekly trend |
| Behaviour | Rule engine (9 rules), patterns with trade-ID evidence, Isolation Forest model card, z-score baseline; each insight labelled rule / statistical / ML |
| Scenario Lab | Historical what-if (trade cap, loss cap, cooldown, streak stop, risk cap, hours, cost and slippage stress) with avoided losers and missed winners; block-bootstrap Monte Carlo with stress tests; rotatable 3D risk surface plus 2D table; parametric assumption model; save, rename, duplicate, compare and export scenarios |
| Replay | Session playback (play/pause, speed, scrub, step) with entry, exit and breach markers and no future data; optional user-uploaded OHLC candles; "Why was it flagged?" evidence panel |
| Assistant | Deterministic intent router (14 suggested questions) with cited trade IDs that open in Replay. No LLM |
| Pause | "Viraam" means pause: a 5–30 minute self-imposed cooling-off timer with a breathing guide and three reflection questions, started from the header or offered when a risk check fails; records pauses kept vs ended early |
| Installable app | PWA: add to home screen, offline app shell (service worker), app shortcuts; works on phone and desktop |
| Also | Pre-trade risk checker with charges at stop and target; journal with custom tags and multi-leg strategy grouping; weekly review; command palette (Ctrl K); Simple / Advanced modes; dark (default) and paper themes; local export and delete |

## Quick start

```bash
npm install
npm run dev            # http://localhost:5173
```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build (base `/`) |
| `npm run build:pages` | GitHub Pages build (base `/viraam/`) + per-route entrypoints |
| `npm run typecheck` / `npm run lint` | `tsc -b --noEmit` / ESLint |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright E2E + axe (builds and serves on :4173) |
| `ML_REPORT=1 npx vitest run src/lib/mlEval.report.test.ts` | Reproduce the ML evaluation JSON |
| `npm run pdf` | Build the two-page A4 submission PDF |
| `python scripts/build_model.py` | Rebuild the financial model `.xlsx` |

## Verified status (28 Nov 2026)

- Unit tests: **94 passed** (+1 opt-in report test). E2E: **24 passed** (desktop Chrome + Pixel 7) including axe scans with 0 serious/critical violations.
- Typecheck clean; ESLint 0 errors (14 warnings, listed in `TEST_REPORT.md`).
- Lighthouse on the Vercel production landing: desktop **100 / 100 / 100 / 100**; mobile (simulated slow 4G) **86–91 / 100 / 100 / 100** across runs (performance / accessibility / best practices / SEO). GitHub Pages mirror: desktop 96, mobile 81–83.

## Deployment

**Primary: Vercel** (project `viraam`, team "mohit-gautam7's projects"). The project is linked to this GitHub repo with `main` as the production branch, so **every push to `main` deploys to production automatically**; other branches get preview URLs. `vercel.json` sets SPA rewrites (every route returns 200), immutable caching for hashed assets, security headers and an ignore step so only `main` builds.

Why Vercel over GitHub Pages: real HTTP 200 for every client route without copy hacks or trailing-slash redirects, root path instead of `/viraam/`, edge CDN with long-term caching (mobile Lighthouse 86–91 vs 81–83 on Pages), automatic HTTPS, preview deployments per branch, one-click rollback.

**Mirror: GitHub Pages.**

```bash
npm run build:pages
# copy dist/ (excluding any .git folder) to the gh-pages branch and push
```

## Documentation

`submission/viraam-deck.pdf` (3-page APM deck) · `submission/viraam-two-page.pdf` (memo) · `docs/ARCHITECTURE.md` · `MODEL_CARD.md` · `docs/ML_EVALUATION.md` · `DATA_SOURCES.md` · `AUDIT.md` · `TEST_REPORT.md` · `docs/USER_PAIN_POINTS.md` · `docs/RESEARCH.md` · `docs/COMPETITORS.md` · `docs/PRD.md` · `docs/DESIGN.md` · `docs/PERFORMANCE.md` · `docs/SECURITY.md` · `docs/TESTING.md` · `docs/MARKET_SIZING.md` · `docs/GTM.md` · `docs/METRICS.md` · `docs/ROADMAP.md` · `docs/RISK_REGISTER.md` · control files `AGENTS.md`, `STATUS.md`, `TASKS.md`, `HANDOFF.md`, `DECISIONS.md`, `CHANGELOG.md`.

## Privacy

All data stays in this browser's `localStorage`. No accounts, no server, no analytics. CSV exports escape spreadsheet formulas. Export or delete everything from Settings.

## Limitations

See `AUDIT.md` (Open items) and `STATUS.md`. Notably: only Zerodha's export schema is verified (other brokers use column mapping); no live or licensed market data (Market Context is a labelled synthetic sample; Replay candles come only from user-uploaded OHLC); the anomaly model is unsupervised and unstable below ~120 trades; "VIRAAM" is a working name, not trademark-cleared.

## License

Private. All rights reserved.
