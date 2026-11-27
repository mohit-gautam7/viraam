# Roadmap — RICE prioritised

RICE = (Reach × Impact × Confidence) / Effort. Impact 0.25–3, Confidence 0–1, Effort person-weeks.

## P0 — must have for v1 (shipped)

| # | Item | Reach | Impact | Conf. | Effort | RICE | Status |
|---|------|-------|--------|-------|--------|------|--------|
| 1 | One-click demo + onboarding | 10 | 3 | 1.0 | 1 | 30 | Shipped |
| 2 | CSV import (generic + Zerodha) | 9 | 3 | 0.9 | 2 | 12.2 | Shipped (Zerodha long-only) |
| 3 | Dashboard with verdict + KPIs | 10 | 3 | 1.0 | 2 | 15 | Shipped |
| 4 | Risk checker (no order) | 8 | 2 | 1.0 | 1 | 16 | Shipped |
| 5 | Behaviour analytics + breach cost | 9 | 3 | 0.9 | 2 | 12.2 | Shipped |
| 6 | Deterministic AI assistant | 7 | 2 | 1.0 | 2 | 7 | Shipped |
| 7 | Journal CRUD + search | 8 | 2 | 1.0 | 1.5 | 10.7 | Shipped |
| 8 | Scenario lab (Monte Carlo) | 6 | 2 | 0.8 | 2 | 4.8 | Shipped |
| 9 | Weekly review ritual | 5 | 2 | 0.9 | 1 | 9 | Shipped |
| 10 | Methodology + settings/privacy | 7 | 2 | 1.0 | 1 | 14 | Shipped |
| 11 | 3D hero (lazy, fallback, reduced-motion) | 10 | 1 | 0.9 | 1.5 | 6 | Shipped |
| 12 | Unit + E2E tests | 5 | 2 | 1.0 | 2 | 5 | Shipped |

## P1 — next 90 days

| # | Item | RICE | Notes |
|---|------|------|-------|
| 13 | Broker OAuth sync (Zerodha Kite Connect) | 8.0 | Highest leverage for activation; needs legal review of terms |
| 14 | 14-day trial paywall + Razorpay UPI autopay | 7.5 | Required for revenue; keep free tier generous |
| 15 | Weekly email digest (opt-in, local-generated PDF) | 5.0 | Retention driver |
| 16 | Cohort benchmarks ("your clean rate vs similar traders") | 4.0 | Needs ≥ 1,000 users and consent |
| 17 | Cost model for Indian brokers (STT/GST/brokerage) | 6.0 | High value, low effort |
| 18 | Short-trade (sell-first) import | 3.5 | Completes Zerodha support |

## P2 — 6–12 months

| # | Item | Notes |
|---|------|-------|
| 19 | Prop-firm evaluation mode (drawdown rules, daily loss limits) | New segment |
| 20 | Multi-language (Hindi) | Reach expansion |
| 21 | Mobile native (React Native or PWA install) | Currently responsive web |
| 22 | Team/mentor mode (read-only share) | B2B-ish |
| 23 | Optional paid LLM assistant (capped, opt-in) | Only after deterministic baseline is trusted |

## Kill criteria

- If 6-month retention < 15%: reconsider the product, not the price.
- If conversion < 1% after a 14-day trial: the free tier is too generous or the paywall is too late.
- If a broker ships a native behaviour engine: pivot to cross-broker aggregation.
- If CAC payback exceeds 6 months: stop paid acquisition immediately.
- If SEBI issues guidance that frames rule-checking tools as investment advice: pause and seek counsel.
