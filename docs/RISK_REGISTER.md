# Risk register

Likelihood/Impact: H (high), M (medium), L (low). Mitigation is the plan if the risk materialises.

| # | Risk | L | I | Mitigation |
|---|------|---|---|------------|
| 1 | SEBI frames rule-checking / analytics tools as investment advice | M | H | Disclaimer on every screen ("decision support, not stock tips"); no recommendations, no targets, no execution; consult counsel before any paid tier; keep the product clearly a journal/analytics tool. |
| 2 | Brand "Viraam" conflicts with an existing mark | M | M | Label as working name; run a trademark search before printing it on paid marketing; keep a fallback name list. |
| 3 | User data exposed on a shared device (localStorage) | M | M | Clear-data button on settings; export before clear; no accounts means no password leak; document the limitation. |
| 4 | "Journaling improves profitability" causal claim is false | H | M | Never claim it. Product copy says "see your own pattern", not "become profitable". Show contradictory evidence in research. |
| 5 | A broker ships a native behaviour engine | L | H | Pivot to cross-broker aggregation and prop-firm mode; speed of iteration is our defence. |
| 6 | Real churn is 10–12% not 7% | M | M | Model already shows the conservative case; gate paid acquisition on observed payback. |
| 7 | Conversion < 1% after trial | M | M | Loosen free tier, tighten paywall timing, run price tests at ₹199/₹249/₹299. |
| 8 | Zerodha import mishandles short trades | H | L | Documented as long-only beta; add sell-first FIFO in P1. |
| 9 | Deterministic assistant feels "dumb" vs LLM competitors | M | M | Lead with evidence and method, not chat; add optional capped LLM in P2 only after trust is established. |
| 10 | 3D hero hurts performance or accessibility | M | M | Lazy-loaded, static fallback, reduced-motion respected; measured in performance report. |
| 11 | Single founder bus factor | H | M | Documented codebase, tests, handoff doc; no proprietary infrastructure. |
| 12 | Data loss (browser cleared) | M | M | Prominent export reminder; JSON/CSV export; no cloud dependency by design. |

## Security risks (separate register)

See `docs/SECURITY.md`. Summary: XSS via imported CSV fields (mitigated by React escaping + no innerHTML), prototype pollution (mitigated by Zod validation), supply-chain (npm audit, lockfile committed), no secrets in repo.
