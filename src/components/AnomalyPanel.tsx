import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useAnalytics } from '../hooks/useAnalytics';
import { useModel } from '../hooks/useModel';
import { detectAnomalies, extractFeatures } from '../lib/ml';
import { signedMoney } from '../lib/format';
import { cn } from '../lib/cn';
import { Badge, Card, Disclosure, Segmented } from './ui';

/** Isolation Forest results with model card, plus the older z-score baseline, each labelled by method. */
export function AnomalyPanel() {
  const { analytics } = useAnalytics();
  const model = useModel();
  const [view, setView] = useState<'model' | 'baseline'>('model');
  const byId = new Map(analytics.all.map((t) => [t.id, t]));
  const flagged = model.results.filter((r) => r.flagged).sort((a, b) => b.score - a.score);
  const baseline = analytics.all.length >= 20
    ? detectAnomalies(extractFeatures(analytics.all.map((t) => ({ id: t.id, date: t.date, qty: t.qty, grossPnl: t.grossPnl })))).filter((r) => r.reasons.length > 0).slice(0, 8)
    : [];

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">Unusual pre-trade context</div>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.025em]">Trades that look unlike your own history</h3>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-5 text-ink-500">
            Ranked by an unsupervised model trained in this browser on information available <em>before</em> each entry. A high score means unusual for you, not wrong, and never an emotion label.
          </p>
        </div>
        <Segmented value={view} onChange={setView} options={[{ value: 'model', label: 'Isolation Forest (ML)' }, { value: 'baseline', label: 'z-score (statistical)' }]} />
      </div>

      {view === 'model' ? (
        model.status !== 'ok' ? (
          <p className="mt-4 text-sm text-ink-600">The model needs at least {model.minTrades} closed trades; you have {model.n}. The statistical baseline works from 20.</p>
        ) : (
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <div className="space-y-2">
              {flagged.slice(0, 8).map((r) => {
                const t = byId.get(r.tradeId);
                if (!t) return null;
                return (
                  <Link key={r.tradeId} to={`/app/replay?trade=${encodeURIComponent(r.tradeId)}`} className="block rounded-xl border border-paper-line bg-paper-soft/50 p-3 transition hover:border-rust-300/60">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-ink-900">{t.symbol} <span className="mono font-normal text-ink-500">{t.id}</span></span>
                      <span className="flex items-center gap-2">
                        <span className="mono text-ink-500">{t.date.slice(0, 16).replace('T', ' ')}</span>
                        <Badge tone={r.split === 'train' ? 'neutral' : 'teal'}>{r.split}</Badge>
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-600">
                      {r.explanations.length === 0 && <span>Unusual combination; no single feature beyond 1.5 IQR.</span>}
                      {r.explanations.map((e) => (
                        <span key={e.feature}>
                          {e.label}: <span className="mono text-ink-900">{e.value.toFixed(2)}</span> vs baseline <span className="mono">{e.baseline.toFixed(2)}</span>
                        </span>
                      ))}
                    </div>
                    <div className="mt-1.5 flex justify-between text-[10px] text-ink-500">
                      <span>score {r.score.toFixed(3)} · rank {r.rank}/{model.n}</span>
                      <span className={cn('mono', t.net >= 0 ? 'text-gain' : 'text-loss')}>outcome {signedMoney(t.net)}</span>
                    </div>
                  </Link>
                );
              })}
              <p className="text-[10px] text-ink-500">Outcome is shown for context only; it is not a model input.</p>
            </div>
            <div className="space-y-3 rounded-xl border border-paper-line bg-paper-soft/40 p-4 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink-900">Model card</span>
                <Badge tone="teal">{model.version}</Badge>
              </div>
              <p className="text-ink-600">{model.method}</p>
              <dl className="grid grid-cols-2 gap-2">
                <div><dt className="text-ink-500">Chronological split</dt><dd className="mono text-ink-900">{model.split.train} / {model.split.validation} / {model.split.test}</dd></div>
                <div><dt className="text-ink-500">Threshold (train q90)</dt><dd className="mono text-ink-900">{model.threshold.toFixed(3)}</dd></div>
                <div><dt className="text-ink-500">Flagged train · val · test</dt><dd className="mono text-ink-900">{model.flaggedRate.train.toFixed(0)}% · {model.flaggedRate.validation.toFixed(0)}% · {model.flaggedRate.test.toFixed(0)}%</dd></div>
                <div><dt className="text-ink-500">Seed stability (ρ)</dt><dd className="mono text-ink-900">{model.seedStability.toFixed(3)}</dd></div>
                <div><dt className="text-ink-500">Train period</dt><dd className="mono text-ink-900">{model.split.trainRange[0]} → {model.split.trainRange[1]}</dd></div>
                <div><dt className="text-ink-500">Runtime</dt><dd className="mono text-ink-900">{model.runtimeMs} ms</dd></div>
              </dl>
              <div>
                <div className="mb-1 text-ink-500">Feature sensitivity (permutation, test set)</div>
                {model.sensitivity.slice(0, 5).map((s) => (
                  <div key={s.feature} className="flex items-center gap-2 py-0.5">
                    <span className="w-40 truncate text-[11px] text-ink-700">{s.label}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-deep">
                      <span className="block h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, (s.impact / (model.sensitivity[0]?.impact || 1)) * 100)}%` }} />
                    </span>
                  </div>
                ))}
              </div>
              <Disclosure summary="Limitations">
                <ul className="list-disc space-y-1 pl-4">{model.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
              </Disclosure>
            </div>
          </div>
        )
      ) : analytics.all.length < 20 ? (
        <p className="mt-4 text-sm text-ink-600">Needs at least 20 closed trades.</p>
      ) : (
        <div className="mt-5 space-y-2">
          {baseline.length === 0 && <p className="text-sm text-ink-600">No trade deviated strongly from your baseline.</p>}
          {baseline.map((r) => {
            const t = byId.get(r.tradeId);
            return (
              <div key={r.tradeId} className="rounded-xl border border-paper-line bg-paper-soft/50 px-3 py-2 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink-900">{t?.symbol ?? r.tradeId} <span className="mono text-ink-500">{r.tradeId}</span></span>
                  <span className="mono text-[10px] text-ink-500">z max {r.zMax.toFixed(1)}</span>
                </div>
                <ul className="mt-1 list-disc pl-4 text-ink-600">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            );
          })}
          <p className="text-[10px] text-ink-500">Statistical baseline: per-feature z-scores against the whole journal (includes later trades, so it is descriptive, not predictive).</p>
        </div>
      )}
    </Card>
  );
}
