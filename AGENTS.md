# AGENTS.md — Viraam

## Project

Viraam is a local-first, deterministic trading-discipline analytics web app for Indian retail traders. Option B of the Product Manager assignment.

## Rules for agents working in this repo

1. **Do not add stock recommendations, price targets, or order execution.** The product is decision support only.
2. **Do not add a backend, accounts, or paid AI APIs** without an explicit decision recorded in `DECISIONS.md`.
9. **Deploy with `npm run build:pages`** and copy `dist/` without its `.git` folder.
3. **Do not fabricate data.** Research claims need a source URL + date. Synthetic demo data must be labelled `SYNTHETIC DEMO`.
4. **Do not remove tests** to make a build pass. Fix the code.
5. **Keep `tsc --noEmit` and `npm run build` green** after every change.
6. **Run `npm run test`** before declaring a task done.
7. **Update `STATUS.md` and `TASKS.md`** when work state changes.
8. **Honesty over polish.** Label assumptions, limitations and unverified claims. Do not claim a deployment URL that does not exist.

## Commands

See `README.md` §Scripts.

## Architecture

- `src/lib/types.ts` — data model
- `src/lib/rules.ts` — rule engine (`evaluateTrade`, `annotateTrades`)
- `src/lib/analytics.ts` — `computeAnalytics`, `weeklyGroups`, `weekStats`, `lastNDays`, `filterByRange`
- `src/lib/scenario.ts` — seeded Monte Carlo
- `src/lib/import.ts` — CSV read, column mapping, Zerodha preset, closed-trade template
- `src/lib/charges.ts` — versioned NSE charges
- `src/lib/executions.ts` — two-way FIFO + reconciliation
- `src/lib/isolationForest.ts` — anomaly model (see MODEL_CARD.md)
- `src/lib/whatIf.ts` — historical what-if, bootstrap, risk surface
- Full map: `docs/ARCHITECTURE.md`
- `src/lib/assistant.ts` — deterministic assistant
- `src/lib/demo.ts` — synthetic 144-trade dataset
- `src/store/useStore.ts` — Zustand persisted state
- `src/pages/*` — route components
- `src/components/*` — shared UI

## Conventions

- TypeScript strict; no `any` without justification.
- Tailwind utility classes; design tokens in `tailwind.config.js`.
- All money via `money()`/`compactMoney()` from `src/lib/format.ts` (Indian numbering).
- All dates via `dayKey()`/`weekStart()` from `src/lib/format.ts` (local, not UTC).
- Tests live next to the module (`*.test.ts`) for unit tests; E2E in `e2e/`.

## Don't

- Don't commit `node_modules`, `dist`, `screenshots/tmp`, or `research/raw/*.pdf`.
- Don't create new root-level config files without a reason.
- Don't change the demo dataset's narrative ("green P&L, leaky process") without updating the tests.
