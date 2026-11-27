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
