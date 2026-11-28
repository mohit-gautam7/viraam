# STATUS.md

**Last updated:** 28 Nov 2026 (Claude Code v2 pass)

## Current state

- **Live (primary):** https://viraam-mu.vercel.app (Vercel, auto-deploys from `main`). **Mirror:** https://mohit-gautam7.github.io/viraam/. **Source:** https://github.com/mohit-gautam7/viraam.
- v2 shipped: dark premium landing with live 3D risk landscape and interactive what-if; versioned charges; two-way FIFO import with reconciliation, mapping, undo; Isolation Forest with model card; Scenario Lab (what-if, bootstrap, stress, 3D surface); Replay; assistant citations; multi-leg grouping; command palette; Simple/Advanced; dark/paper themes.
- Also: Pause cooling-off intervention, installable PWA, 3-page APM deck; Reports page (calendar, breakdowns, R distribution, filters, export), trade tags, default profile name Mohit.
- Tests: typecheck clean; lint 0 errors; 94 unit + 24 E2E pass (axe included). Lighthouse on Vercel: desktop 100, mobile 86–91 performance; accessibility and best practices 100.

## Known issues / limits

See `AUDIT.md` → Open. Main ones: unverified non-Zerodha broker schemas (mapping instead); no licensed market data; ML unstable below ~120 trades; mobile performance < 90; trademark not cleared.

## Next action

Recruit 5–10 Indian F&O traders to import real tradebooks (privacy-preserving, on their device) and validate reconciliation against contract notes; add a "this was planned" false-positive button to the anomaly panel.
