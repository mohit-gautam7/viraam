# Viraam

Evidence-backed trading discipline analytics for Indian retail traders. A fully functional, local-first web prototype plus the research, market sizing, financial model and submission documents for the Product Manager assignment (Option B).

**This is decision support, not stock tips. No recommendations, no order execution, no guaranteed returns.**

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Open http://localhost:5173 and click "Open the 90-day demo" to load the synthetic journal.

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm run lint` | ESLint |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright E2E (builds + serves) |
| `npm run screenshots` | Capture screenshots (needs preview on :4173) |
| `npm run pdf` | Build the two-page A4 submission PDF |
| `python scripts/build_model.py` | Rebuild the financial model `.xlsx` |

## Stack

React 19 + TypeScript + Vite 7, Tailwind 3.4, React Router 7, Zustand (persist), Recharts, Motion, Radix, PapaParse, Zod, React Three Fiber + Drei, Vitest, Playwright.

## Repository layout

- `src/` — application source
- `e2e/` — Playwright tests
- `docs/` — research, PRD, roadmap, GTM, risk, metrics, design, testing, performance, security
- `model/` — financial model (`.xlsx`) and builder
- `research/raw/` — SEBI PDFs + extracted text
- `screenshots/` — captured screenshots (tmp during dev)
- `submission/` — two-page A4 submission source + PDF
- `scripts/` — build helpers

## Deployment

The app is a static SPA. Deploy the `dist/` folder to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages). No environment variables, no backend.

```bash
npm run build
# upload dist/ to your host
```

Live deployment: https://mohit-gautam7.github.io/viraam/ (GitHub Pages, gh-pages branch). Source: https://github.com/mohit-gautam7/viraam

## Data & privacy

All data stays in the browser (`localStorage`). No accounts, no network calls from the app, no analytics. Export (CSV/JSON) and delete are available in Settings.

## Documentation

- `docs/RESEARCH.md` — 35 verified user discussions + SEBI/NSE data + assumptions
- `docs/COMPETITORS.md` — competitor matrix
- `docs/MARKET_SIZING.md` — bottom-up TAM/SAM/SOM
- `docs/PRD.md` — product requirements
- `docs/ROADMAP.md` — RICE-prioritised roadmap
- `docs/GTM.md` — go-to-market, first 1,000 users
- `docs/RISK_REGISTER.md` — product + security risks
- `docs/METRICS.md` — success metrics
- `docs/DESIGN.md` — design system
- `docs/TESTING.md` — test inventory and results
- `docs/PERFORMANCE.md` — performance report
- `docs/SECURITY.md` — security report
- `AGENTS.md`, `PROJECT_PLAN.md`, `TASKS.md`, `STATUS.md`, `HANDOFF.md`, `DECISIONS.md` — project control files

## License

Private. All rights reserved.
