# CHANGELOG.md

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
