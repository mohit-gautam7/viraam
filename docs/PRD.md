# Product Requirements Document — Viraam v1

## 1. Problem statement

Indian retail traders lose money not because they lack strategies but because they break their own rules and cannot see the cost of doing so. SEBI's FY26 study: 87.7% of 87.71 lakh individual F&O traders lost money; ₹91,685 crore in net losses; 90–92% of losers lost again the next quarter. Existing journals are expensive (USD), US-market-first, and friction-heavy. None sells *rule adherence* or *the cost of breaches* as the headline.

## 2. Product vision

**Viraam turns a broker CSV into a verdict on your trading discipline, in under a minute, without your data leaving the browser.** It is decision support, never stock tips, never order execution, never guaranteed returns.

## 3. Target user

- Primary: Indian retail F&O trader, 22–40, trades at least 4 times a month, uses Zerodha/Groww/Angel One/Upstox, has lost money to rule-breaking at least once, comfortable with English and a browser.
- Secondary: cash-market swing trader who wants cost and habit visibility.
- Not for: algorithmic traders, prop-firm evaluators (v2), non-Indian markets (v2).

## 4. Non-goals (v1)

- No stock recommendations, no price targets, no "buy/sell" signals.
- No trade execution, no broker order placement, no fund handling.
- No guaranteed returns or "edge" claims.
- No paid AI API, no cloud sync, no user accounts, no registration.
- No mobile native app (responsive web only).

## 5. Core user stories

1. As a new user, I can load a labelled synthetic 90-day demo in one click and understand the product without signing up.
2. As a trader, I can import my Zerodha Console tradebook or the Viraam template CSV and see my rules applied to every trade.
3. As a trader, I can set per-trade risk, daily loss, max trades/day, session window, min R:R, and trailing-stop rules, and see which trades broke them.
4. As a trader, I can see, per rule, how much money breached trades cost versus clean trades.
5. As a trader, I can ask "Why am I losing money?" and get an evidence-based, deterministic answer with the method shown.
6. As a trader, I can run a Monte Carlo on my own edge and see a "what this model cannot do" disclaimer.
7. As a trader, I can complete a weekly review ritual and save it locally.
8. As a trader, I can export my data (CSV/JSON) and delete everything.

## 6. Functional requirements

### 6.1 Onboarding
- First visit shows a 4-step onboarding (what Viraam is, what it is not, how data is stored, demo or import).
- Skip and re-run available.
- Demo loads 144 synthetic trades across ~55 trading days.

### 6.2 Dashboard
- Headline verdict that varies by P&L, clean rate and score.
- KPIs: net P&L, gross, costs, win rate, profit factor, expectancy, max drawdown, trading days, clean rate, discipline score.
- Equity curve, monthly P&L, top setups, worst habits, cost of breaches.

### 6.3 Risk checker
- Form: symbol, segment, direction, qty, entry, stop, target, planned risk, setup, emotion, time, stop-moved flag.
- Runs all rules; shows pass/fail per rule; shows a verdict; "NO ORDER PLACED" banner; copy plan to clipboard.
- Never places an order.

### 6.4 Behaviour analytics
- Rule breach cost: per rule, breached-trade P&L vs clean-trade P&L, per-trade averages.
- Overtrading analysis by day.
- Setup performance: win rate, expectancy, profit factor per setup.
- Time-of-day and day-of-week patterns.
- Correlation of breaches with losses.

### 6.5 AI assistant (deterministic)
- Rule-based router over 9 intents: losses, setups, weekly, sizing, overtrading, costs, worst habit, journal health, fallback.
- Every answer: title, paragraphs, bullets, evidence (label/value), method (how computed), follow-ups.
- Suggested questions; stable output for identical inputs.
- No LLM, no network, no hallucination.

### 6.6 Journal
- Table of all trades with search, filter by symbol/setup/emotion/breach, sort, pagination.
- Add, edit, delete trades.
- CSV export.

### 6.7 Import
- Generic CSV (template provided).
- Zerodha Console tradebook (FIFO long round trips).
- Validation: bad rows listed with row numbers; good rows kept.
- Round-trip: export → import yields identical trades.

### 6.8 Scenario lab
- Monte Carlo: capital, risk %, win rate, avg win R, avg loss R, cost/trade, weeks, simulations (seeded).
- Outputs: P10/P50/P90 equity paths, prob. profit, prob. 20%/30% drawdown, median max drawdown, break-even win rate.
- "Use my journal" button populates from journal stats.
- Explicit "what this model cannot do" list; warning when prob. profit > 95%.

### 6.9 Weekly review
- Checklist of 4 reflection steps.
- Focus dropdown (4 options).
- Note.
- Save to local storage; history table; survives reload.

### 6.10 Methodology
- Every metric defined with formula.
- Rules listed with rationale.
- Data sources and limitations.

### 6.11 Settings
- Edit rules (risk %, daily loss, max trades, session window, min R:R).
- Export JSON, export CSV, clear trades, reset all, re-run onboarding.
- Storage info (local only).

## 7. Non-functional requirements

- Performance: first contentful paint < 1.5s on a mid-range laptop; main bundle < 250 kB gzipped excluding three/charts lazy chunks; LCP < 2.5s; CLS < 0.1; INP < 200ms.
- Accessibility: WCAG 2.1 AA for text contrast, keyboard navigation, focus rings, ARIA on dialogs; no colour-only information.
- Responsive: usable at 360×800, 390×844, 768, 1024, 1440, 1920.
- Offline: works without network after first load (static assets cached by browser).
- Privacy: no network calls from the app; no analytics; no cookies; data in localStorage only.
- Type safety: `tsc --noEmit` clean.
- Tests: 45+ unit tests, 8+ E2E tests, all green.

## 8. Data model

See `src/lib/types.ts`. Core entities: `Trade`, `AnnotatedTrade`, `Breach`, `Rules`, `Analytics`, `WeeklyReview`, `ScenarioInputs`, `ScenarioResult`. All persisted via Zustand with `persist` middleware under key `viraam-v1`.

## 9. Analytics engine

See `src/lib/rules.ts`, `src/lib/analytics.ts`, `src/lib/scenario.ts`. Rules are deterministic and configurable. Monte Carlo is seeded (mulberry32) for reproducibility.

## 10. Success metrics (v1)

- Activation: ≥ 60% of visitors who load the demo reach the dashboard and view ≥ 2 charts.
- Time-to-value: median < 90 seconds from landing to "cost of breaches" visible.
- Retention: ≥ 30% of importers return within 7 days.
- Discipline: median clean rate improves by ≥ 10 percentage points over 4 weeks among active users (self-reported, unverified).
- Trust: zero incidents of data leaving the browser; zero "stock tip" complaints.

## 11. Risks

See `docs/RISK_REGISTER.md`. Top: regulatory (SEBI investment-adviser framing), brand (unverified trademark), data privacy (localStorage on shared devices), and the "journaling doesn't cause profitability" causal gap.

## 12. Out of scope for v1 (roadmap)

See `docs/ROADMAP.md`. P1: broker OAuth sync, weekly email digest, cohort benchmarks. P2: prop-firm mode, mobile app, multi-language.
