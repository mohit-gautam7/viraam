# ML evaluation report — `iforest-1.0.0`

Generated 28 Nov 2026 with `ML_REPORT=1 npx vitest run src/lib/mlEval.report.test.ts` (raw output: `docs/ml-eval-output.json`). Data: the seeded **synthetic** demo journal (144 trades, 24 Aug – 20 Nov 2026) plus clearly labelled injected rows. No real trader data was used.

## What is evaluated

An unsupervised Isolation Forest that ranks trades by how unusual their **pre-entry** context is relative to the same trader's history. There are no ground-truth labels for "bad" or "emotional" trades, so accuracy, precision and calibrated probabilities are **not** reported for real journals. Instead we report stability, sensitivity, sample-size effects and a controlled injected-anomaly test.

## Pipeline

| Step | Choice | Why |
|---|---|---|
| Features | 9 pre-trade features (below) | No future information; leakage test asserts features of trade *i* are identical whether or not later trades exist |
| Split | Chronological 60 / 20 / 20 (train / validation / test) | Mirrors real use: learn from the past, score the present |
| Scaling | Robust (median / IQR) fitted on train only; missing → train median | Heavy-tailed rupee features; no test leakage |
| Model | 150 trees, ψ = min(128, train size), max depth ⌈log₂ψ⌉, seed 20261128 | Liu, Ting & Zhou (2008); scikit-learn defaults scaled down for small journals |
| Threshold | 90th percentile of train scores (contamination 0.10) | Product assumption, disclosed in UI |
| Minimum | 60 trades; below that the model does not run | See sample-size results |

Features: planned risk (% capital); risk vs median of the prior 20 trades; minutes since last losing exit (same day, cap 240); minutes since previous entry (same day, cap 240); losing streak before entry (same day); trade number of the day; day P&L before entry (in R); entry hour; risk already taken today (× daily loss limit). Excluded on purpose: holding time, exit price, charges and outcome (post-trade).

## Results (synthetic demo)

| Metric | Value |
|---|---|
| Split sizes | 86 / 28 / 30 (train 24 Aug – 14 Oct, test 3 – 20 Nov) |
| Threshold (train q90) | 0.574 |
| Flagged rate train / val / test | 10.5% / 10.7% / 10.0% — stable across periods |
| Seed stability (Spearman ρ of scores, 2 seeds) | 0.988 |
| Flagged-set overlap across 5 seeds (Jaccard) | mean 0.63, min 0.55 |
| Runtime (Node, 144 trades) | ~0.3 s; in-browser 100–300 ms |

**Reading the overlap:** the *ranking* is very stable (ρ ≈ 0.99) but *which* trades sit just above the 90th-percentile cut changes with the seed. The UI therefore shows score and rank, not a binary verdict, and calls flags "unusual for you".

### Permutation sensitivity (mean |Δscore| when one feature is shuffled on the test set)

| Feature | Impact |
|---|---|
| Minutes since last loss | 0.0225 |
| Entry time | 0.0175 |
| Losing streak before entry | 0.0151 |
| Day P&L before entry | 0.0145 |
| Trade number of the day | 0.0141 |
| Planned risk | 0.0138 |
| Risk already taken today | 0.0124 |
| Minutes since previous trade | 0.0099 |
| Risk vs recent median | 0.0081 |

No single feature dominates; the model responds to session context more than to raw size.

### Controlled injected-anomaly test

8 synthetic rows injected into the final 8 sessions (test period): late-session entries (15:2x) with planned risk ₹22,000–30,000 (4.4–6% of capital, roughly 5× the demo median).

| Metric | Value |
|---|---|
| Recall at threshold | 8 / 8 = 100% |
| Mean rank of injected rows | 6.1 of 152 |
| Flag rate on the un-injected test rows | 13% (vs 10% target) |

This shows the model finds gross, multi-feature outliers. It says nothing about subtle behavioural drift, and the injected rows are deliberately extreme.

### Sample-size effect

| Trades | Test-split flag rate | Seed ρ |
|---|---|---|
| 60 | 41.7% | 0.983 |
| 90 | 22.2% | 0.994 |
| 120 | see JSON | — |
| 144 | 10.0% | 0.988 |

With 60 trades the threshold from 36 training rows does not transfer: four in ten test trades exceed it. **Known limitation:** treat flags as exploratory below ~120 trades. The UI shows the per-split flag rates so the user can see this.

## Tests guarding the model (`src/lib/isolationForest.test.ts`)

- c(n) matches the published constant (c(256) ≈ 10.2448).
- A planted outlier scores above every point of a dense cluster.
- Fixed seed ⇒ identical scores.
- Below 60 trades ⇒ `insufficient`, no results.
- **No future leakage:** features for the first 90 trades are identical with and without trades 91–144.
- Chronological split ordering; flag rate on train within 5–15%; seed stability > 0.8.
- Injected extreme contexts: ≥ 5/6 flagged.

## Not done / next

- No false-positive feedback loop yet (a "this was planned" button would give weak labels).
- No Web Worker: runtime is acceptable at journal sizes up to a few thousand trades; move to a worker beyond that.
- No comparison against alternative detectors (LOF, robust covariance) beyond the z-score baseline already in the app.
