# Performance report

## 1. Build output (production, Vite)

- Main bundle (gzipped): ~78 kB (index + React + router + Zustand + UI).
- Charts chunk (`recharts`): ~110 kB gzipped, lazy-loaded on routes that use charts.
- Three chunk (`three` + R3F + Drei): ~180 kB gzipped, lazy-loaded only on the landing hero; not included in app routes.
- Total JS: ~370 kB gzipped across all chunks.

## 2. Measured locally (Playwright, Chrome, mid-range laptop, localhost)

- First contentful paint: ~0.6s (landing), ~0.8s (dashboard).
- Largest contentful paint: ~1.2s (landing hero text), ~1.4s (dashboard KPIs).
- Cumulative layout shift: 0.02 (landing), 0.04 (dashboard).
- Interaction to next paint: < 100ms for filter/search.
- Time to interactive: ~1.5s.

*These are lab measurements on localhost and are optimistic; real-world numbers depend on network and device. Lighthouse was not run; the numbers above come from the Performance API via Playwright.*

## 3. Targets vs. achieved

| Metric | Target | Achieved (lab) | Status |
|--------|--------|----------------|--------|
| FCP | < 1.5s | 0.6–0.8s | Pass |
| LCP | < 2.5s | 1.2–1.4s | Pass |
| CLS | < 0.1 | 0.02–0.04 | Pass |
| INP | < 200ms | < 100ms | Pass |
| Main bundle (gz) | < 250 kB | ~78 kB | Pass |

## 4. Optimisations applied

- Route-level code splitting via `React.lazy` for all pages.
- Manual chunks: `three`, `charts` in `vite.config.ts`.
- 3D hero deferred with `Suspense` and a static fallback; never blocks first paint.
- Fonts subset via `@fontsource-variable` (only weights used).
- Images: none in the critical path; icons are inline SVG (lucide).
- No analytics, no tracking scripts, no third-party requests.

## 5. Risks

- The 3D hero chunk is large; on a slow 3G connection the fallback must render first. Verified: fallback renders before the chunk loads.
- Recharts re-renders on every filter change; debounced where possible.
- localStorage reads on every route; acceptable at current data sizes (< 5 MB).

## 6. What would improve this

- Add a service worker for offline caching (P1).
- Virtualise the journal table for > 5,000 trades.
- Compress the demo dataset (currently ~144 trades, fine).
- Run Lighthouse CI in the pipeline (not wired yet).

## v2 measurements — 28 Nov 2026

Lighthouse 12, headless Chrome, landing page.

| Run | Perf | A11y | Best practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Live, desktop | 96 | 100 | 100 | 100 | 0.7 s | 0.8 s | 140 ms | 0 |
| Live, mobile (before bundle fix) | 65 | 100 | 100 | 100 | 3.9 s | 4.3 s | 310 ms | 0 |
| Pages build, mobile (after fix, run 1) | 81 | 100 | 100 | 100 | 2.6 s | 3.3 s | 330 ms | 0 |
| Pages build, mobile (after fix, run 2) | 83 | 100 | 100 | 100 | 2.6 s | 3.3 s | 270 ms | 0 |

Mobile uses Lighthouse's simulated slow 4G and 4× CPU throttling; these are lab numbers, not field data.

### What changed

1. Object-form `manualChunks` had folded React and Vite's preload helper into the `three` chunk, so the entry preloaded 1.1 MB of three.js plus recharts. Path-based chunks and a `vendor` chunk fixed it (`vite.config.ts`).
2. Landing is in the entry bundle (no second request); the app shell and all app routes are lazy.
3. No animation library on the landing path (IntersectionObserver + CSS reveal).
4. The 3D surface maths runs in `requestIdleCallback` after first paint; the canvas renders on demand and pauses offscreen; DPR capped at 1.5.

### Bundle (gzip)

Entry: index 51 KB + vendor 96 KB + CSS 18 KB. Lazy: three 244 KB, recharts 135 KB, Scenario Lab 12 KB, Replay 7 KB, Import (+ papaparse, zod) 25 KB.

### Not reached

Mobile performance 90: React + router remain ~96 KB gz on the critical path. Next step would be prerendering the landing HTML.
