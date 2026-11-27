# Competitor analysis — trading journals

**First compiled:** 27 November 2026. **Last verified:** 28 November 2026 (this revision).

**How prices were checked.** Each vendor's own pricing page was fetched on 28 Nov 2026. Where the live site refused automated fetching, the most recent Wayback Machine snapshot was used, and its date is shown. No prices below come from review sites. Black Friday offers were live on the check date, so list prices and promo prices are shown separately.

**What the labels mean.**
- **Confirmed** = stated on the vendor's own pricing or product page on the check date. That proves the vendor *claims* it; it does not prove the feature works as described.
- **Marketing claim** = superlatives, user counts or ratings published by the vendor that have not been independently checked.

---

## 1. Global leaders

| Product | Monthly list price | Annual list price | Free plan / trial | Confirmed features (vendor page) | Marketing claims (unverified) | India fit | Weaknesses for our ICP | Last verified | Source |
|---|---|---|---|---|---|---|---|---|---|
| **TradeZella** | Essential $35 · Pro $59 | $315 · $531 / yr (BF26: $204.75 · $345.15 first year, 51% off; renews at list) | No free plan seen | Two tiers only. Essential: 1 account, 500 AI credits/mo, no trade replay, no AI agents. Pro: 50 accounts, 1,500 AI credits, unlimited tick replay, 10 AI backtests/mo. Manual backtesting lists stocks, futures, crypto and CFDs. | "500+ brokers", "20.2B trades journaled", "100K+ traders", 4.8 Trustpilot | Weak: USD pricing; India brokers not confirmed | **Change:** no $99 tier on the page any more. AI is metered by credits. Options are not listed for backtesting. Users report spread P&L errors (USER_PAIN_POINTS N1, N4). | 2026-11-28 (live) | [tradezella.com/pricing](https://www.tradezella.com/pricing) |
| **TradesViz** | Basic $0 · Pro $19.99 · Platinum $29.99 | Yearly saves 25% (≈$14.99 · $22.49/mo). BF code TVBF26 runs to 30 Nov. The page's own comparison table quotes TradesViz at $10.49/mo ($125/yr), which appears to be the promo yearly Pro price. | **Yes:** Basic free forever, 3,000 executions/mo | **Trading Rules & Goals:** Pro 6 rules (daily); Platinum 30 rules / 57 conditions (daily, weekly, monthly). AI Coach Trading Review with 16 deterministic checks (21 on Platinum). AI Daily Brief, REST API, hosted MCP (Pro and up). India listed in market support. Options strategy backtester covers US and NSE options. | "5x more features at 1/3rd the price", "World's ONLY AI powered analytics Q&A" | **Medium–High:** NSE options backtest and India market support claimed | **Change:** now ships a rules engine and plan-adherence checks, so the earlier note "no behaviour-rule engine" was wrong. Dense UI. | 2026-11-11 Wayback snapshot (live site refused connection on 28 Nov) | [tradesviz.com/pricing](https://web.archive.org/web/20261111130436/https://www.tradesviz.com/pricing/) |
| **Edgewonk** | $35 | $197 / 12 mo (BF26: $147.75 / yr or $26.25 / mo, 25% off for the life of the subscription) | No free plan; **14-day 100% refund** | Unlimited accounts, trades and journals; "Automated Trade Imports"; 20 custom tag categories; Psychology Lab; Edge Finder; performance simulator; same features on monthly and annual | "Invest $169 today and potentially save thousands" (page copy says $169 while the plan says $197, which is inconsistent) | Medium | **Change:** the 14-day refund is new to this doc. Import automation was not tested. | 2026-11-28 (live) | [edgewonk.com/pricing](https://edgewonk.com/pricing) |
| **Tradervue** | Silver $29.95 · Gold $49.95 | Not shown on page | Free plan exists; paid trials auto-charge unless downgraded | Silver: unlimited imports and accounts, broker sync, advanced reporting. Gold adds exit-performance analysis, max potential P&L, commissions and fees support. | "best trading journals for active traders" | Weak | **Change:** the Gold $49.95 tier was missing before. Users report P&L mismatches (N22). | 2026-11-28 (live) | [tradervue.com/site/pricing](https://www.tradervue.com/site/pricing/) |
| **TraderSync** | Pro $29.95 · Premium $49.95 · Elite $79.95 | Pro $269.52 / yr (≈$22.46/mo); Premium ≈$37.46/mo; Elite ≈$59.96/mo billed annually ("save up to 25%") | **7-day free trial**; no free plan on the pricing page | Pro: 5 accounts; Premium and Elite unlimited. "Cypher" AI coach; backtester; options chain; mobile app. | "Personal AI performance coach" | Weak | **Change:** the earlier "free plan — limited" was not found on the page. Users describe end-of-day upload friction (N3). | 2026-11-07 Wayback snapshot (live site 403) | [tradersync.com/pricing](https://web.archive.org/web/20261107110158/https://tradersync.com/pricing/) |

**Key insight (revised).** The "empty quadrant" claim is weaker than it was. TradesViz now sells rules, goals and plan-adherence checks, and at least one Indian startup (Tradlyt, §2) claims a rupee cost of bad habits. Viraam's remaining differentiation is the **combination** of: India-correct, versioned charges plus Zerodha FIFO reconciliation; local-first operation with no account; deterministic, cited answers instead of an LLM; and price.

## 2. India-specific players

| Product | Price | Confirmed (own site, fetched) | Claims seen only in forums (unverified) | Last verified | Source |
|---|---|---|---|---|---|
| **TradeDiary** | "Plans from ₹250/month, billed yearly" | Imports from Zerodha, Dhan, Upstox, Angel One, Fyers, Groww, Delta, MT5; AI coach; bar replay; "AI-tested rules"; position-size and R:R planner; funded-account evaluation practice; NIFTY chain (OI, IV, max pain) | — | 2026-11-28 (live) | [tradediary.in](https://tradediary.in/) |
| **Tradlyt** | Not verified (site is JS-only) | — | "Behavioural audit across 10 trading mistakes" (overtrading, revenge) with rupee cost; Zerodha integration — **closest positioning to Viraam** | Forum post 2026-06-10 | [TradingQnA 193174](https://tradingqna.com/t/is-there-a-good-trade-journal-app-for-indian-f-o-traders-that-imports-from-zerodha/193174) |
| **EdgeLog** | Not verified | — | Zerodha CSV/XLSX import, India STT, F&O lot sizes; founder says multi-leg strategies with adjustments are not yet supported | Forum post 2026-04-11 | same thread |
| **ASTRA (Softwired)** | Not verified (site is JS-only) | — | 1-click integrations with Zerodha, Angel One, Dhan, Fyers; "official partnership" claim, disputed by commenters | Reddit 2025-11-21 | [r/IndianStreetBets 1p2vi12](https://www.reddit.com/r/IndianStreetBets/comments/1p2vi12/) |
| **Arthveda** (open source) | ≈₹2k / yr (founder's claim, Mar 2026) | — | Open source; Angel One integration (Sep 2025) | Reddit 2026-03-27 | [github.com/MudgalLabs/arthveda](https://github.com/MudgalLabs/arthveda) |
| **TradeTalez** | Previously "from ₹699/month" (27 Nov doc); **not re-verified** (site is JS-only) | — | Auto-sync with Indian brokers | — | — |
| Others seen 2025–26 (all **unverified**, mostly founder posts) | — | — | Jorli (Zerodha tradebook import + psychology), TradyLytics, TradeKhata, TradesMetrix, Perala (paper trading + AI journal), Niyatabook, TradeDraft, log4trade, RUKO, **tradeslens.in** (name close to this repo's "TradeLens-AI": a naming-collision risk), Fen1x / TradeNiyam, OneTradeJournal, Tradeverse, VestAI, CernoQuant, TradeLyser | Reddit / TradingQnA search, 28 Nov 2026 | see USER_PAIN_POINTS.md |

**Reading.** The India category is crowded with single-founder tools, and Reddit regularly calls out astroturfed recommendations (N35). Distribution and trust matter more than feature count.

## 3. Adjacent / indirect competitors

| Product | Price | Confirmed (own page) | Relevance | Last verified | Source |
|---|---|---|---|---|---|
| **Zerodha Console** | Free with a Zerodha account | Tax-ready reports, statements, analytics. Lets you "tag the reason for taking a trade in the P&L statement", which the page says acts "as your trading journal". | Free incumbent journal-lite. Zerodha said in Jul 2025 that it removed a journal feature for "extremely low usage" (TradingQnA 183717). | 2026-11-28 | [zerodha.com/products/console](https://zerodha.com/products/console) |
| **Zerodha charges** (reference for Viraam's charges calculator) | Options: flat ₹20/order; futures and intraday: 0.03% or ₹20 | STT: futures 0.05% sell; options 0.15% sell on premium; exercised options 0.15% of intrinsic value. NSE transaction charges: futures 0.00183%, options 0.03553% on premium. SEBI ₹10/crore. Stamp: futures 0.002% buy, options 0.003% buy. GST 18% on brokerage + SEBI + transaction charges. | Ground truth for golden tests | 2026-11-28 | [zerodha.com/charges](https://zerodha.com/charges) |
| **Upstox** | Options flat ₹20/order; futures ₹20 or 0.05% | Charges page shows **dated rate tables**: STT "from 1st April 2026" (futures 0.05%, options 0.15% sell premium) and transaction charges "from 1st March 2026". This confirms the need for versioned rates. | Broker | 2026-11-28 | [upstox.com/brokerage-charges](https://upstox.com/brokerage-charges/) |
| **Groww** | Equity ₹20 or 0.1% per order (min ₹5) | Real-time P&L on positions; F&O terminal | Broker; no journal seen | 2026-11-28 | [groww.in/pricing](https://groww.in/pricing) |
| **Dhan** | ₹20 or 0.03% per order; F&O ₹20/order; ₹0 AMC | — | Broker; no journal seen | 2026-11-28 | [dhan.co/pricing](https://dhan.co/pricing/) |
| **Sensibull** | **Not verified:** pricing page renders only via JavaScript | — | Options strategy builder; users question how its max P&L figures are computed (N17) | attempted 2026-11-28 | [web.sensibull.com/pricing](https://web.sensibull.com/pricing) |
| **TradingView** | Essential $14.95 · Plus $34.95 · Premium $69.95 · Expert $119.95 · Ultimate $239.95 per month (USD; page structured data, valid until 2026-12-27; India-region INR pricing not checked) | Bar replay on all paid tiers | Charting and replay rather than a journal; "just use TradingView" comes up as the alternative to TradeZella backtesting (N1) | 2026-11-28 | [tradingview.com/pricing](https://www.tradingview.com/pricing/) |
| Spreadsheets / Notion / Telegram | Free | — | The default for serious Indian traders (R27, N24, N36) | — | — |
| AI chat (ChatGPT/Claude) | Varies | — | "Anyone can build a journal with AI" (N8). No persistence, structured rules or privacy guarantee. | — | — |

## 4. Positioning matrix (revised)

```
                    High behaviour focus
                          │
   Viraam (target)        │   TradesViz Platinum (rules + AI coach)
   Tradlyt (claimed)      │   TradeZella Pro (AI agents)
                          │
   TradeDiary             │   Edgewonk (psychology lab)
   Console (tags only)    │   Tradervue / TraderSync
                          │
                    Low behaviour focus
   ───────────────────────┼──────────────────────
   India-first / cheap    │    Global / expensive
```

The India-first, high-behaviour quadrant is **contested, not empty**. Viraam's wedge is correctness plus privacy within that quadrant: versioned Indian charges, FIFO reconciliation, local-first storage, cited deterministic answers.

## 5. Pricing hypothesis vs. market

- Global paid tiers: $19.99 (TradesViz Pro) to $79.95 (TraderSync Elite) per month. At ₹93.86/USD (rate carried from the 27 Nov doc, **not re-verified**) that is about ₹1,876–₹7,504/month.
- Lowest paid global annual option: TradesViz Pro yearly at ≈$14.99/mo.
- India: Arthveda ≈₹167/mo (claim), TradeDiary from ₹250/mo (yearly), TradeTalez ₹699/mo (not re-verified).
- Reddit signal: ₹400/month called "too much" (R6, re-verified as N36).
- **Viraam: ₹299/month, ₹2,499/year.** This is above TradeDiary's and Arthveda's entry prices. It is justified only if the "cost of your breaches" figure is credible and visible in the first session.

## 6. Defensibility (honest)

Weak today: the analytics are deterministic and reproducible, so any developer can rebuild them (and N8 says so). Defensibility could come from (a) India-specific broker imports and versioned cost models backed by golden tests, (b) trust: no execution, no account, no data leaving the device, (c) creator and community distribution. None of these exist yet.

## 7. Sources

- Vendor pricing and product pages listed in each row, fetched 28 Nov 2026. TradesViz and TraderSync come from Wayback snapshots dated 11 Nov and 7 Nov 2026.
- TradingQnA threads 183717 and 193174; Reddit threads cited in `USER_PAIN_POINTS.md`.
- **Could not verify:** Sensibull pricing, TradeTalez, Tradlyt, ASTRA pricing (JS-only pages); Trustpilot ratings (HTTP 403); G2, Product Hunt and Play Store reviews.
