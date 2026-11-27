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
