# HANDOFF.md

## For the next agent / reviewer

1. **Start here:** `README.md`, then `AGENTS.md`, then `docs/PRD.md`.
2. **Run the app:** `npm install && npm run dev` → http://localhost:5173 → "Open the 90-day demo".
3. **Run tests:** `npm run test` (unit) and `npm run test:e2e` (E2E, builds first).
4. **Key files:**
   - `src/lib/rules.ts` — rule engine
   - `src/lib/analytics.ts` — analytics
   - `src/lib/scenario.ts` — Monte Carlo
   - `src/lib/import.ts` — CSV parsers
   - `src/lib/assistant.ts` — deterministic assistant
   - `src/store/useStore.ts` — persisted state
5. **Data:** synthetic demo, 144 trades, ~55 days, net ₹1,37,623, clean rate 30.6%, score 63/100. Labelled `SYNTHETIC DEMO`.
6. **No backend, no accounts, no secrets.** Everything is in `localStorage`.
7. **Deployment not done.** See `STATUS.md`. Ask the user before creating a repo or deploying.
8. **Brand "Viraam" is a working name** — trademark not cleared.
9. **Two-page PDF** is the final artefact; source will be in `submission/`.
10. **Honesty:** do not claim observed user research, Lighthouse scores, or a deployment URL that does not exist.
