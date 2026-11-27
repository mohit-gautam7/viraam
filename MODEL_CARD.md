# MODEL_CARD.md — VIRAAM behavioural models

Updated 28 Nov 2026. Two models ship; each insight in the UI is labelled with which produced it.

## 1. Isolation Forest — `iforest-1.0.0` (labelled "ML" in the app)

| | |
|---|---|
| Type | Unsupervised anomaly ranking (Isolation Forest, Liu et al. 2008), TypeScript, runs in the browser |
| Code | `src/lib/isolationForest.ts`; hook `src/hooks/useModel.ts` |
| Trained on | The current user's own journal, refitted whenever it changes. No pre-trained weights; no data leaves the device |
| Inputs | 9 pre-trade features: planned risk % of capital, risk vs median of prior 20 trades, minutes since last losing exit, minutes since previous entry, same-day losing streak, trade number of the day, day P&L before entry (R), entry hour, risk already taken today (× daily limit) |
| Excluded | Outcome, exit price, holding time, charges (post-trade), emotion tags (self-reported, often revised) |
| Split | Chronological 60/20/20; robust scaling fitted on train only |
| Hyper-parameters | 150 trees, ψ = min(128, train), depth ⌈log₂ψ⌉, seed 20261128 |
| Threshold | 90th percentile of train scores (contamination assumption 10%) |
| Output | Score in (0, 1], rank, flag, top-3 feature deviations vs the train median |
| Minimum data | 60 closed trades (does not run below) |
| Evaluation | `docs/ML_EVALUATION.md`: flag rates 10.5 / 10.7 / 10.0% across splits; seed ρ 0.988; injected-anomaly recall 8/8; strong sample-size sensitivity below ~120 trades |
| Intended use | Prompt reflection: "this entry looked unlike your usual context" |
| Not for | Labelling emotion, skill or intent; predicting P&L or prices; any trading decision |

## 2. Statistical baseline — z-score (labelled "statistical")

| | |
|---|---|
| Code | `src/lib/ml.ts` |
| Method | Per-feature z-scores over the whole journal (size, minutes after loss, running day P&L, trade count, size change) |
| Minimum | 20 trades |
| Caveat | Uses the full journal, including later trades, so it is descriptive, not predictive |

## Discipline score v2 (statistical, not ML)

`0.35·clean-trade rate + 0.25·severity-weighted adherence + 0.20·risk discipline + 0.20·session limits`. The weights are product assumptions shown in the UI with each component and a weekly trend. The score does not predict returns.

## Ethics and honesty

- No supervised labels are invented. No accuracy or probability is claimed on real journals.
- Copy never states an emotion as fact ("evidence ≠ proof of emotion").
- Outcomes are shown next to flags for context only and are not model inputs.

## Limitations

Small journals give unstable thresholds; flagged-set membership near the threshold varies by seed (Jaccard ≈ 0.63); regime changes are not modelled; there is no user false-positive feedback loop yet.
