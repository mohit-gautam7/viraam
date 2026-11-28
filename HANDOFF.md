# HANDOFF.md

1. **Start here:** `README.md` → `docs/ARCHITECTURE.md` → `AUDIT.md` (v2 section) → `STATUS.md`.
2. **Run:** `npm install && npm run dev`. Tests: `npm run test`, `npm run test:e2e` (kill any stale `vite preview` on :4173 first; Playwright reuses it).
3. **Engines (pure, tested):** `charges.ts`, `executions.ts`, `import.ts`, `rules.ts`, `analytics.ts`, `isolationForest.ts`, `whatIf.ts`, `assistant.ts`.
4. **Deploy:** push to `main` → Vercel production (project `viraam`) builds automatically. Pages mirror: `npm run build:pages`, then copy `dist/` **excluding `.git`** into a clone of `gh-pages` and push (`dist/.git` exists from an older workflow; Vite preserves it).
5. **Demo facts (synthetic):** 144 trades, 24 Aug–20 Nov 2026, net ₹1,06,763 after ₹73,833 charges, clean rate 30.6%, discipline score 48.
6. **Honesty rules:** label synthetic data, never claim live market data, never state emotions as fact, no fake scores; charge schedule source and date are in `charges.ts`.
