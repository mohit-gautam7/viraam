# AUDIT.md — Viraam

## Method

Inspected the deployed site (https://mohit-gautam7.github.io/viraam/) and local repo using browser automation (Playwright) and terminal checks. Only confirmed issues are listed.

## Findings

| # | Issue | Severity | Reproduction | Root cause | Fix | Status |
|---|-------|----------|--------------|------------|-----|--------|
| 1 | GitHub Pages returns HTTP 404 on direct navigation to nested routes (e.g. /app/scenario) | P1 | Open URL directly or refresh on /app/scenario | GitHub Pages has no SPA fallback by default | Copied `dist/index.html` to `dist/404.html`; Pages serves it as fallback | Fixed |
| 2 | Favicon 404 on nested routes (`/viraam/favicon.svg`) | P2 | Inspect network on /app/dashboard | Relative favicon path resolved against route | Removed favicon `<link>` (file did not exist) | Fixed |
| 3 | Vercel anonymous deployment was 403-gated | P1 | `npx vercel deploy --temporary` | Anonymous deployments require claiming | Switched to GitHub Pages (permanent, public) | Fixed |
| 4 | Zerodha import supports long (buy→sell) round trips only; short trades reported as unmatched | P2 | Import a tradebook with sell-first fills | FIFO matcher only pairs buys then sells | Documented as beta; sell-first FIFO queued for P1 | Open (documented) |
| 5 | `npm run lint` had no config; `npm run screenshots`/`pdf` referenced missing scripts | P2 | Run `npm run lint` | Missing eslint.config.js and scripts | Added eslint.config.js (flat), scripts/screenshots.mjs, build-pdf.mjs, capture-all.mjs | Fixed |
| 6 | Weekly review E2E flaked when demo headline copy changed | P2 | Run E2E after headline edit | Selector tied to headline text | E2E uses `SYNTHETIC DEMO` badge instead | Fixed |
| 7 | Card overlap in sidebar (ScoreRing) | P2 | View dashboard at 1440 | Overlapping absolute-positioned ring | Replaced ring with compact progress bar | Fixed |
| 8 | Scenario lab showed 99% "chance of profit" without warning | P1 | Open scenario lab with defaults | Over-optimistic defaults + no caveat | Added warning when prob. profit > 95% and "what this model cannot do" list | Fixed |
| 9 | Weekly review breach-vs-clean comparison could mislead on small samples | P2 | Review with < 3 breached trades | Per-trade averages not shown | Per-trade averages + "too small to signal" label | Fixed |
| 10 | Brand "Viraam" trademark not cleared | P2 | n/a | No legal search performed | Labelled as working name in all docs | Open (documented) |
| 11 | No Lighthouse/axe run | P3 | n/a | Not wired | Performance report uses lab measurements; axe pending | Open (documented) |

## Not found (confirmed clean)

- No console/page errors on landing or app routes (beyond the expected 404 SPA fallback).
- No "NaN" in rendered output.
- No horizontal overflow on mobile (390×844).
- Typecheck and build clean.
- No secrets, API keys or tokens in repo.
- No `eval`/`dangerouslySetInnerHTML` in src.
- No network calls from the app (local-first).

## v2 audit — 28 Nov 2026 (Claude Code pass)

Method: read every engine in `src/lib`, ran the app locally and on the live site in a browser, compared against the PDF brief, wrote fixtures by hand, and re-ran unit, E2E, axe and Lighthouse. Only confirmed issues are listed.

| # | Issue | Severity | Reproduction / evidence | Root cause | Fix | Test | Status |
|---|---|---|---|---|---|---|---|
| 12 | Charges were a flat 0.045% (F&O) / 0.12% (delivery) of turnover; demo costs were random numbers | P0 | `import.ts` line `(buyValue+sellValue) * 0.00045`; `demo.ts` `costBase = 220 + random()*620` | No charge model | `src/lib/charges.ts`: versioned NSE schedule (STT 0.05% fut / 0.15% opt from 2026, NSE txn 0.00183% / 0.03553%, SEBI ₹10/cr, stamp, GST 18%), per-order brokerage; demo uses it | 6 hand-computed fixtures in `executions.test.ts` | Fixed |
| 13 | Zerodha import was long-only; sell-first shorts, reversals and scale-ins were wrong or dropped | P0 | Old test expected two trades for one scale-in; shorts reported "unmatched" | Buy→sell pairing only | `src/lib/executions.ts`: two-way FIFO, flat-to-flat round trips, reversal split, open positions, duplicate and re-import keys, reconciliation | 8 FIFO tests incl. cash-flow cross-check | Fixed |
| 14 | 4 demo option trades had **negative exit premiums** | P1 | `generateDemoTrades()` → exits −39.87, −62.39, −86.81 | Exit derived from R × stop distance without a floor | Clamp at ₹0.05 and derive P&L from prices; RNG stream unchanged | Demo invariants checked in eval run | Fixed |
| 15 | `maxDrawdownPct` divided by `firstTrade.plannedRisk × 10` (meaningless) | P1 | `analytics.ts` | Placeholder formula | Drawdown % of peak equity (capital + cumulative) | analytics tests | Fixed |
| 16 | Profit factor returned 0 with no losses (summary) and 99 in groups | P1 | `safeRatio`, `profitFactorOf` | Sentinel values | ∞ when wins and no losses, N/A when empty, shown via `profitFactorText` | analytics tests | Fixed |
| 17 | Discipline score `100 − 17 × avg penalty` was opaque | P2 | Methodology page | Single magic constant | Score v2 with four documented components, coverage and weekly trend, shown on Behaviour | analytics tests | Fixed |
| 18 | "ML" was a z-score on quantity with a hard-coded `durationMin: 30` placeholder | P1 | `ml.ts` | Not a trained model | Added Isolation Forest with leakage-free features, chronological split, diagnostics; z-score kept and labelled statistical | 7 model tests + `docs/ML_EVALUATION.md` | Fixed |
| 19 | Methodology linked SEBI URLs that do not match the published studies; FY22–24 link returned **HTTP 404** | P1 | `curl` → 404 for `..._86511.html` | Unverified links | Replaced with verified `_103835` / `_103836` URLs; removed dead link | manual (curl 200) | Fixed |
| 20 | Scenario Lab could only run a parametric Monte Carlo on typed assumptions; no historical replay | P0 (brief) | Brief §25 | Feature missing | Historical what-if, block bootstrap, stress tests, 3D surface, saved scenarios | 10 tests in `whatIf.test.ts`, E2E | Fixed |
| 21 | No replay | P1 (brief) | Brief §26 | Missing | `/app/replay` execution timeline + optional user OHLC, no future data | E2E | Fixed |
| 22 | Landing entry preloaded three.js (1.1 MB) and recharts; mobile Lighthouse 65 | P1 | `modulepreload` tags in `dist/index.html`; React was folded into the `three` manual chunk | Object-form `manualChunks` pulls dependencies into the named chunk | Path-based chunks + vendor chunk + lazy AppShell + no animation library on the landing path | Lighthouse mobile 81–83 | Fixed |
| 23 | Contrast failures (axe `color-contrast`) on muted text and sidebar labels; canvas `aria-label` without role; unlabeled file inputs; favicon 404 | P2 | axe in E2E | Token values; markup | Token contrast raised, `role="img"`, labels, inline SVG favicon | axe E2E (0 serious/critical) | Fixed |
| 24 | 286 px horizontal overflow on Scenario Lab at 390 px | P2 | E2E mobile | `sr-only` header escaped its `overflow-x-auto` container | `relative` on the cell | mobile E2E | Fixed |
| 25 | Deep links on GitHub Pages returned HTTP 404 (SPA fallback) | P2 | `curl -I /viraam/app/scenario` | No rewrites on Pages | Per-route `index.html` entrypoints; unknown paths still 404 | curl: 200 | Fixed |
| 26 | `dist/.git` (left by an earlier deploy workflow) is preserved by Vite and was copied into a deploy clone | P3 (process) | `git -C dist log` → old gh-pages | `cp -r dist/.` | Deploy with `tar --exclude=.git`; documented in README | — | Mitigated |

### Open

| Item | Why open |
|---|---|
| Broker presets other than Zerodha | Upstox / Dhan / Angel One / Groww export schemas were not verified against official samples; column mapping covers them honestly |
| Corporate actions, exercise/assignment, physical settlement | Not modelled; reconciliation lists them as unsupported rather than booking them |
| Rule severities differ slightly between `rules.ts` (breach.severity) and the score's severity table | Cosmetic in the UI; score uses the documented table |
| Mobile Lighthouse performance 81–83 (target 90) | React + router + zustand vendor is 96 KB gz; further gains need SSR/prerender |
| Trademark | Not cleared |

### v2.1 additions — 28 Nov 2026

| # | Issue | Severity | Evidence | Fix | Test | Status |
|---|---|---|---|---|---|---|
| 27 | Editing a trade in the journal silently dropped tags, strategy group, import batch, execution IDs and exit time (breaking undo and re-import protection) | P1 | `Journal.tsx` rebuilt the `Trade` from form fields only | Preserve non-form metadata from the stored trade; costs basis becomes `user` when edited | E2E journeys; manual | Fixed |
| 28 | `/robots.txt` returned the SPA HTML on Vercel (Lighthouse SEO 91) | P3 | Lighthouse `robots-txt` audit | Real `public/robots.txt` + `sitemap.xml` + canonical/OG URL | Lighthouse | Fixed |
| 29 | No calendar / breakdown reports that every competing journal offers | P1 (parity) | docs/COMPETITORS.md | `/app/reports` | 6 unit + 1 E2E | Fixed |
