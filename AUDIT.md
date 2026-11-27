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
