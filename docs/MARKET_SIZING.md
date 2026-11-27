# Market sizing — bottom-up

All population figures are sourced. All filters and shares are labelled assumptions. Full arithmetic in `model/Viraam-Financial-Model.xlsx` (Market_Sizing and Scenarios sheets).

## 1. Definitions

| Term | Definition | Value |
|------|-----------|-------|
| TAM population | Indians who traded at least once in Aug 2026 | 1.45 crore (NSE) |
| SAM population | Individual F&O traders, FY26 (SEBI) | 87.71 lakh |
| Journaling propensity | Share of F&O traders who keep or want a journal | 8% (assumption A2) |
| SAM | F&O traders with a journaling problem | 7.02 lakh |
| Obtainable share, year 3 | Share of SAM we win in 36 months | 0.05% / 0.34% / 0.82% (calibrated to the operating model) |
| SOM, year 3 | Paying users | 350 / 2,385 / 5,753 |

## 2. Why not top-down

Top-down TAM ("1.45 crore traders × ₹299 × 12 = ₹5,202 crore") is meaningless: it assumes every monthly trader pays for a third-party tool, which no evidence supports. The bottom-up version above is small and defensible, and it is the number the plan is built against.

## 3. Three cases

| | Conservative | Base | Optimistic |
|---|---|---|---|
| Month-1 free signups | 300 | 500 | 800 |
| Signup growth (m1–12 / 13–24 / 25–36) | 8% / 4% / 2% | 12% / 7% / 3% | 12% / 8% / 4% |
| Free → paid conversion | 3.5% | 4.5% | 5.5% |
| Monthly churn | 9% | 7% | 6% |
| Paying users, month 12 | 136 | 412 | 836 |
| Paying users, month 36 | 439 | 2,360 | 5,847 |
| Year-3 ARR | ₹14.1 lakh | ₹75.7 lakh | ₹187.5 lakh |
| Cumulative EBITDA, 36 months | −₹40.6 lakh | −₹4.3 lakh | +₹67.6 lakh |
| CAC payback | 2.88 months | 2.88 months | 2.88 months |

## 4. Read of the numbers

- **Base case is a lifestyle business, not a venture case.** ₹75.7 lakh ARR after 3 years at ₹299/month. That is the honest output of a bootstrapped, content-led plan with one founder.
- **The optimistic case requires compounding growth for 36 months** and a 5.5% conversion. It is the "creator distribution works" scenario, not the default.
- **The conservative case never breaks even** in 36 months. If the first 6 months look like the conservative case, the plan is to cut fixed cost and slow acquisition, not to raise prices.
- **Payback is shared across cases** because price and CAC are shared. The lever that changes payback is churn, not price.

## 5. What would make these numbers larger

- Annual plans with 30% discount (already modelled at 35% mix) reduce churn.
- A ₹2,499 lifetime-style "pay once" tier for early adopters (tested in Indian market by JournalPlus).
- Broker revenue share or white-label (not modelled; would change the business).
- Raising price to ₹499/month (would need a credible "cost of breaches" number in session one).

## 6. What would make them smaller

- Real churn of 10–12% (common for Indian consumer SaaS) instead of 7%.
- Conversion below 3% (likely if the free tier is too generous).
- A competitor (TradeTalez, Fen1x) shipping a behaviour engine before us.

## 7. Sources

- NSE Market Pulse, September 2026 (1.45 crore monthly traders; 19 lakh F&O-only + 15.1 lakh both).
- SEBI FY25–FY26 profitability study (87.71 lakh individual EDS traders).
- Assumptions A1–A6 in `docs/RESEARCH.md`.
- `model/Viraam-Financial-Model.xlsx`.
