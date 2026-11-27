# STATUS.md

**Last updated:** 27 November 2026

## Current state

- App: fully functional local-first prototype. All 11 routes render. Demo loads 144 synthetic trades.
- Tests: 45 unit (green) + 8 E2E (green). Typecheck and build clean.
- Docs: research, competitors, market sizing, PRD, roadmap, GTM, risk, metrics, design, testing, performance, security, root control files complete.
- Financial model: `model/Viraam-Financial-Model.xlsx` (assumptions, market sizing, unit economics, 3 scenarios, sources).
- Submission: two-page A4 PDF built (`submission/viraam-two-page.pdf`, verified 2 pages via pypdf).
- Screenshots: 16 final captures in `screenshots/` (1440, 1920, 834, 390, 360 + per-route at 1440).
- Deployment: LIVE at https://mohit-gautam7.github.io/viraam/ (GitHub Pages, gh-pages branch). Repo: https://github.com/mohit-gautam7/viraam
- ZIP: `../Viraam-submission.zip` (2.8 MB).

## Known issues

- Zerodha import is long-only (buy→sell).
- `npm run lint` has no config yet (eslint.config.js missing).
- `npm run screenshots` and `npm run pdf` reference scripts that do not yet exist.
- Brand/trademark clearance not performed.
- Lighthouse/axe not run.

## Next action

Build the two-page A4 submission PDF and the supporting screenshot set, then package the ZIP.
