# MODEL_CARD.md — Viraam behavioural baseline

## Model

- Name: Viraam behavioural baseline
- Version: 1.0.0
- Type: Unsupervised statistical baseline (z-score) + heuristic rules. No supervised ML labels.
- Location: `src/lib/ml.ts`

## Minimum sample

20 closed trades. Below that, every result is flagged `insufficient: true`.

## Features

- `qtyZ` — position size z-score vs the trader's own distribution
- `minutesSincePrevLoss` — minutes between a losing trade and the next entry
- `dailyCumPnlBefore` — running P&L before the trade on that day
- `tradesSoFarToday` — trade count before this one on that day
- `sizeChangePct` — % deviation of quantity from the trader's median

## Output

Per trade: `score` (0–1), `zMax`, `reasons` (human-readable, evidence-based), `insufficient`.

## Limitations

- Requires at least 20 closed trades.
- Detects deviation from the trader's own baseline, not "bad" trading in absolute terms.
- Does not label trades as revenge/tilt/emotional; those are the trader's interpretation.
- No chronological train/test split yet; treat as exploratory.
- Small samples produce noisy z-scores.
- No supervised labels exist; "revenge trading" is never asserted.

## Isolation Forest / K-means

Not yet implemented. The current implementation is a documented statistical baseline. A genuine Isolation Forest would require (a) a validated feature set, (b) a chronological evaluation, (c) sufficient data. These are listed as P1.

## Validation

See `src/lib/ml.test.ts` (3 tests).
