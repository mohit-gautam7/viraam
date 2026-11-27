# DATA_SOURCES.md

## Sources used

### Official (primary)

| Source | URL | Used for |
|--------|-----|----------|
| SEBI FY25–FY26 profitability study | sebi.gov.in/reports-and-statistics/research/aug-2026/study-profitability-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103835.html | Trader counts, loss rates, net losses, options share, age distribution, persistence |
| SEBI FY25–FY26 behaviour study | sebi.gov.in/reports-and-statistics/research/aug-2026/study-trading-behaviour-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103836.html | Exit/re-entry, capital bands, loss persistence |
| NSE Market Pulse, Sep 2026 | nseindia.com | Monthly active traders, cash vs F&O split |
| NSE Report 1C, Oct 2026 | nseindia.com/all-reports | Active clients by broker |
| NSE Q2/H1 FY27 investor presentation | nsearchives.nseindia.com | Unique registered investors |

### Market data (embedded, synthetic-historical)

- `src/lib/dataProviders.ts` contains an embedded 30-day sample for NIFTY 50, BANK NIFTY and INDIA VIX.
- Labelled `synthetic-demo`, freshness `historical`, with provider, timestamp and license on every quote and series.
- Not live data. Live data requires broker/exchange credentials (Zerodha Kite Connect, Upstox) and is not enabled in the public demo.

### Competitor pricing (verified Nov 2026)

TradeZella, TradesViz, Edgewonk, Tradervue, TradeDiary, TradeTalez, Fen1x and others. See `docs/COMPETITORS.md`.

### User discussions (35, with URLs and dates)

See `docs/RESEARCH.md` §3.

## Synthetic data

- Demo journal: 144 trades over ~55 days, net ₹1,37,623, clean rate 30.6%, score 63/100. Labelled `SYNTHETIC DEMO` everywhere.
- Generated deterministically in `src/lib/demo.ts`.

## Data providers (architecture)

`src/lib/dataProviders.ts` defines a `DataProvider` interface (isAvailable, getQuote, getSeries) with provenance. Registry: `syntheticMarketProvider` only. Live providers would be added when credentials exist. The public demo works without any API key.
