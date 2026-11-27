# DATA_SOURCES.md

Updated 28 Nov 2026.

| Data | Kind | Source / licence | Where used | Notes |
|---|---|---|---|---|
| Demo journal (144 trades) | **Synthetic** | Seeded generator `src/lib/demo.ts` | Default demo everywhere | Labelled "Synthetic demo"; not a real trader; charges computed from the real schedule |
| User trades | User-imported | The user's own broker CSV, parsed in the browser | All analytics | Never uploaded |
| Transaction charges | Published rates | https://zerodha.com/charges/ (read 28 Nov 2026): STT, NSE transaction charges, SEBI fee, stamp duty, GST, Zerodha brokerage | `src/lib/charges.ts` | Oct-2024 schedule kept for older trades, marked unverified |
| Intraday OHLC | User-imported | A CSV the user is licensed to use | Replay candles | Stored locally per symbol/day; provenance shown |
| NIFTY 50 / BANK NIFTY / INDIA VIX series | **Synthetic sample** | Embedded in `src/lib/dataProviders.ts` | Market Context page | Labelled "not live market data"; no live feed is integrated |
| SEBI FY25–FY26 profitability study | Official publication | https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/study-profitability-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103835.html | Landing statistics, Methodology | 87.7% lost after costs; ₹91,685 cr net loss; 4.4 lakh moved from profit to loss due to costs |
| SEBI FY25–FY26 trading-behaviour study | Official publication | https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/study-trading-behaviour-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103836.html | Research, Methodology | See docs/RESEARCH.md update |
| User discussions | Public posts | Reddit (via Arctic Shift archive), TradingQnA | docs/USER_PAIN_POINTS.md | Paraphrased; dates and links recorded |

No market-data API (Kite Connect, Upstox, Dhan, Angel SmartAPI, Alpha Vantage, Twelve Data) is integrated: each needs user credentials or paid redistribution rights, and a no-key public demo was a hard requirement. The `DataProvider` interface is ready for an authorised provider.
