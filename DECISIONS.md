# DECISIONS.md

## D1 — Option B selected (AI trading discipline product), not stock recommendation or execution.

## D2 — Brand: "Viraam" ("pause/restraint"), tagline "Pause. Check. Trade."
Rejected "TradeLens AI" (tradelens.app exists), "Niyam" (crypto exchange), "Sanyam Investing", generic journal names. Trademark not cleared — working name only.

## D3 — Stack: Vite + React 19 + TS + Tailwind 3.4 + React Router 7 + Zustand + Recharts + Motion + Radix + R3F + Vitest + Playwright.

## D4 — Local-first, no backend, no broker credentials, no paid AI API, no registration, no paid hosting. Deterministic analytics + rule-based assistant.

## D5 — Synthetic demo dataset (144 trades, ~55 days) shared by all screens; imported data persisted locally.

## D6 — Chrome/Edge via Playwright for screenshots/tests/PDF (bundled Chromium headless shell not installed).

## D7 — GitHub CLI authenticated as `mohit-gautam7`; Vercel logged out. No repo created, no deploy performed.

## D8 — Zerodha import supports long round trips (buy→sell) only; short trades reported as unmatched. Documented as beta.

## D9 — Rule engine: revenge trigger requires quick size-up OR emotion "Revenge"; loss-streak rule made independently reachable by removing `afterConsecutive` from the revenge trigger.

## D10 — Sidebar score ring replaced with a compact progress bar (overlap fix).

## D11 — Weekly review: breach vs clean comparison uses per-trade averages; small-sample labels when < 3 occurrences.

## D12 — Scenario lab: warning when modelled prob. profit > 95%; explicit "what this model cannot do" list.

## D13 — Pricing hypothesis: ₹299/month, ₹2,499/year. To be tested at ₹199/₹249/₹299.

## D14 — No paid ads until activation > 40% and payback < 3 months.

## D15 — E2E tests use the `SYNTHETIC DEMO` badge (not the headline) for stable demo-load assertion.

## v2 decisions (28 Nov 2026)

## D16 — Keep the stack; add no runtime dependencies. Only `@axe-core/playwright` (dev) was added.
## D17 — Charges: versioned schedule keyed by trade date; statutory rates from zerodha.com/charges (read 28 Nov 2026); Zerodha brokerage as the default broker model; the Oct-2024 schedule is kept but marked unverified.
## D18 — A round trip is flat → flat per instrument (FIFO both directions). Scale-ins aggregate; reversals split; open lots are reported, never imported as trades.
## D19 — Only the Zerodha schema is a preset (verified). Other brokers use column mapping rather than guessed presets.
## D20 — ML: Isolation Forest implemented in TypeScript (no ONNX/TF.js), pre-trade features only, chronological split, no invented labels; z-score kept as a labelled statistical baseline.
## D21 — Scenario Lab historical what-if is a mechanical filter and says so; bootstrap uses blocks of 5 to keep streaks.
## D22 — Replay never fabricates candles; candles appear only from user-uploaded OHLC.
## D23 — Dark "night" theme is the default; the original paper design is kept as a light theme via CSS-variable tokens.
## D24 — No LLM: the deterministic assistant with citations meets the brief without sending private data anywhere.
## D25 — GitHub Pages kept (no migration); per-route `index.html` entrypoints give HTTP 200 deep links.
## D26 — Landing is in the entry bundle and the app shell is lazy; three.js and recharts only load on routes that use them.
## D27 — Multi-leg strategies are grouped only by user confirmation; max loss is not computed without confirmed contract details.

## D28 — Primary host moved to Vercel (28 Nov 2026); GitHub Pages kept as a mirror. Reasons: SPA rewrites with real 200s, root URL, edge caching (mobile Lighthouse 86–91 vs 81–83), automatic deploys from `main`, previews and instant rollback. Free Hobby tier; no paid resources.
## D29 — Reports page added for parity with incumbent journals (P&L calendar, breakdowns, R distribution, filters, export); trade tags added as free-form, user-owned metadata.
## D30 — Pause ships as a self-imposed, recorded cooling-off timer, not a block: VIRAAM has no broker access and must not imply it can stop an order. Success = pauses kept ÷ started.
## D31 — PWA with a hand-written service worker (app shell + immutable assets only); no new dependency. User data stays in localStorage, never in the SW cache.
## D32 — Submission adds a 3-page visual deck matching the shortlisted-deck format studied on ProductPrep (Groww APM decks); the 2-page memo is kept.

