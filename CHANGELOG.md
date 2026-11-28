# CHANGELOG.md

## v2.3 — 28 Nov 2026

- Pause: in-the-moment cooling-off timer (breathing guide, reflection checklist, kept vs ended-early record), offered from the risk checker and header.
- Installable PWA: web app manifest, icons, offline app-shell service worker, shortcuts.
- 3-page APM deck (`submission/viraam-deck.pdf`) in the format of shortlisted ProductPrep decks: persona and behaviour loop, sourced stat strip, prioritised pain→solution, competitor gaps, annotated live screenshots, phased launch with KPIs, North Star / leading / lagging metrics, GTM, monetisation, risks and fallbacks, market sizing.
- E2E 24 (pause flow, installability).

## v2.2 — 28 Nov 2026

- Vercel production deployment (https://viraam-mu.vercel.app) with auto-deploy from `main`, SPA rewrites, immutable caching and security headers; GitHub Pages kept as a mirror.
- Reports page: P&L calendar, KPI strip, daily P&L, R-multiple distribution, 9 breakdown dimensions, filters, filtered CSV export.
- Custom trade tags (journal detail), included in CSV import/export and Reports filters.
- Default profile name: Mohit. robots.txt, sitemap.xml, canonical URL.
- Fixed: editing a trade dropped tags, strategy group, import batch and execution IDs.

## v2.1 — 28 Nov 2026 (Claude Code pass)

### Added
- Versioned NSE charges engine; two-way FIFO execution import with reconciliation, column mapping, sample tradebook, import history and undo.
- Isolation Forest anomaly model with model card, evaluation report and leakage test.
- Scenario Lab: historical what-if, scenario save/compare/export, block-bootstrap Monte Carlo with stress tests, 3D risk surface with 2D table.
- Replay page with evidence panel and optional user OHLC.
- Assistant intents with trade-ID citations; risk-checker charges; multi-leg strategy grouping; command palette; Simple/Advanced mode; night/paper themes.
- Dark premium landing with live 3D risk landscape, interactive what-if preview and evidence example.
- E2E suite rewritten (20) with axe scans; docs: ARCHITECTURE, ML_EVALUATION, USER_PAIN_POINTS.

### Fixed
- Flat-rate and random charges; long-only import; negative demo premiums; drawdown % formula; profit factor sentinels; 404 SEBI link; contrast and labelling issues; mobile overflow; Pages deep-link 404s; three.js preloaded on first paint.

## v2.0 — 28 Nov 2026

### Added
- Market context page (`/app/market`) with NIFTY 50, BANK NIFTY, INDIA VIX historical series and provenance.
- Data provider architecture (`src/lib/dataProviders.ts`) with `DataProvider` interface and synthetic-historical provider.
- Statistical behavioural anomaly detection (`src/lib/ml.ts`) with model card and tests.
- Anomaly scan section on the Behaviour page.
- AUDIT.md, DATA_SOURCES.md, MODEL_CARD.md, CHANGELOG.md, TEST_REPORT.md.
- Permanent deployment: https://mohit-gautam7.github.io/viraam/

### Changed
- Card hover lift (CSS).
- README and STATUS updated with live URL.

### Fixed
- Typecheck clean after new modules.

## v1.0 — 27 Nov 2026

Initial release: all routes, analytics engine, 45 unit + 8 E2E tests, two-page PDF, financial model, research docs, GitHub Pages deployment.


