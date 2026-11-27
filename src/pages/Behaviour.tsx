import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CircleAlert,
  Clock3,
  Info,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { Analytics, BehaviourPattern } from '../lib/analytics';
import { computeAnalytics, lastNDays } from '../lib/analytics';
import { cn } from '../lib/cn';
import { detectAnomalies, extractFeatures } from '../lib/ml';
import { money, pct, signedMoney } from '../lib/format';
import { useAnalytics } from '../hooks/useAnalytics';
import { Badge, Card, Disclosure, EmptyState, InfoTip, ScoreRing, Segmented } from '../components/ui';
import { BarList, ComplianceBars, scoreLabel } from '../components/charts';

type Period = '30' | '60' | '90' | 'all';

function PatternPanel({ pattern }: { pattern: BehaviourPattern }) {
  const cost = pattern.tone === 'cost';
  const ruleId = ['revenge', 'overtrade', 'stop-moved'].includes(pattern.id) ? pattern.id : null;
  return (
    <div className={cn('rounded-2xl border p-5', cost ? 'border-rust-200/80 bg-gradient-to-br from-rust-50/80 to-paper-card' : pattern.tone === 'benefit' ? 'border-teal-200/80 bg-gradient-to-br from-teal-50/60 to-paper-card' : 'border-paper-line bg-paper-card')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className={cn('h-2 w-2 rounded-full', cost ? 'bg-rust-500' : pattern.tone === 'benefit' ? 'bg-teal-500' : 'bg-gold')} />
            <h3 className="text-sm font-semibold text-ink-900">{pattern.title}</h3>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={cn('mono text-xl font-semibold', pattern.pnl >= 0 ? 'text-gain' : 'text-loss')}>{money(pattern.pnl)}</span>
            <span className="text-[10px] text-ink-500">across {pattern.count} trades</span>
          </div>
        </div>
        <Badge tone={cost ? 'rust' : pattern.tone === 'benefit' ? 'teal' : 'warn'}>
          {cost ? 'cost signal' : pattern.tone === 'benefit' ? 'positive' : 'mixed'}
        </Badge>
      </div>
      <div className="mt-4 space-y-2 text-[11px] leading-[1.65]">
        <p className="text-ink-600">{pattern.explain}</p>
        <p className="text-ink-500"><span className="font-semibold text-ink-700">What it does not prove: </span>{pattern.caveat}</p>
        <p className="rounded-lg bg-paper-soft px-3 py-2 text-ink-700"><span className="font-semibold">Try: </span>{pattern.action}</p>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-paper-line/70 pt-3">
        <div className="text-[10px] text-ink-500">
          Avg here <span className={pattern.avg >= 0 ? 'text-gain' : 'text-loss'}>{signedMoney(pattern.avg)}</span> · {pattern.comparisonLabel.toLowerCase()} <span className="text-ink-700">{signedMoney(pattern.comparison)}</span>
        </div>
        {ruleId ? (
          <Link to={`/app/journal?rule=${ruleId}`} className="text-[10px] font-semibold text-rust-700 hover:text-rust-800">View trades →</Link>
        ) : (
          <span className="text-[10px] text-ink-400">Pattern</span>
        )}
      </div>
    </div>
  );
}

function EvidenceTable({ view }: { view: Analytics }) {
  if (view.rules.length === 0) {
    return <p className="py-8 text-center text-sm text-ink-500">No rule breach was recorded in this period.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead>
          <tr className="border-b border-paper-line text-left text-[9px] uppercase tracking-[0.1em] text-ink-500">
            <th className="py-2.5 pr-3 font-semibold">Rule</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Breaches</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Net P&amp;L</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Avg / trade</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Clean avg</th>
            <th className="py-2.5 text-right font-semibold">Gap</th>
          </tr>
        </thead>
        <tbody>
          {view.rules.map((r) => (
            <tr key={r.rule} className="border-b border-paper-line/60 last:border-0">
              <td className="py-3 pr-3">
                <div className="text-[11px] font-medium text-ink-800">{r.label}</div>
                <div className="text-[9px] uppercase tracking-wider text-ink-400">severity {r.severity}/3</div>
              </td>
              <td className="mono py-3 pr-3 text-right text-[11px] text-ink-600">{r.count}</td>
              <td className={cn('mono py-3 pr-3 text-right text-[11px] font-semibold', r.pnl >= 0 ? 'text-gain' : 'text-loss')}>{money(r.pnl)}</td>
              <td className={cn('mono py-3 pr-3 text-right text-[11px]', r.avgPnl >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(r.avgPnl)}</td>
              <td className="mono py-3 pr-3 text-right text-[11px] text-ink-600">{signedMoney(r.compliantAvg)}</td>
              <td className={cn('mono py-3 text-right text-[11px] font-semibold', r.delta >= 0 ? 'text-gain' : 'text-loss')}>
                {r.delta > 0 ? '+' : ''}{money(r.delta)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Behaviour() {
  const { analytics, rules } = useAnalytics();
  const [period, setPeriod] = useState<Period>('90');

  const view = useMemo(() => {
    if (period === 'all') return analytics;
    const filtered = lastNDays(analytics.all, Number(period));
    return computeAnalytics(filtered, filtered, rules.capital);
  }, [analytics, period, rules.capital]);

  if (analytics.all.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No behaviour to read yet"
        body="Import a journal or load the demo. Behaviour analytics need at least a few weeks of trades to say anything honest."
        action={<Link to="/app/import" className="btn-rust">Import trades</Link>}
      />
    );
  }

  const s = view.summary;
  const breachAvg = view.breachCount ? view.breachPnl / view.breachCount : 0;
  const cleanAvg = view.compliantCount ? view.compliantPnl / view.compliantCount : 0;
  const gap = breachAvg - cleanAvg;
  const patterns = view.patterns.filter((p) => p.id !== 'improvement');
  const ruleAdherence = view.rules.map((r) => ({ label: r.label, count: r.count, total: view.all.length }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">The mirror</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Where the rules break — and what it costs</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            Every pattern below links to the trades that produced it. These are associations in a small sample, not a claim about what would have happened if you had traded differently.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            value={period}
            onChange={setPeriod}
            options={[{ value: '30', label: '30d' }, { value: '60', label: '60d' }, { value: '90', label: '90d' }, { value: 'all', label: 'All' }]}
          />
          <InfoTip text="Periods are rolling calendar windows ending on the last trade in the journal, not today. The sample size changes with the window." />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[230px_1fr]">
          <div className="flex flex-col items-center justify-center border-b border-paper-line bg-paper-soft/60 p-6 lg:border-b-0 lg:border-r">
            <ScoreRing score={s.disciplineScore} size={142} />
            <div className="mt-2 text-sm font-semibold text-ink-800">{scoreLabel(s.disciplineScore)}</div>
            <p className="mt-1 text-center text-[9px] leading-4 text-ink-500">Heuristic, not a grade of you as a trader.</p>
          </div>
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="label">Discipline score</div>
                <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.025em]">The gap between plan and execution</h3>
                <p className="mt-1.5 max-w-lg text-[11px] leading-5 text-ink-500">
                  Starts at 100 and subtracts severity-weighted breaches per trade. A moved stop weighs more than an entry outside the window. It is deliberately simple and auditable.
                </p>
              </div>
              <Badge tone="neutral"><Scale className="h-3 w-3" /> heuristic v1</Badge>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-paper-soft p-3">
                <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500">Clean trades</div>
                <div className="mt-1 text-lg font-semibold text-ink-900">{pct(s.compliantRate)}</div>
                <div className="text-[9px] text-ink-500">{s.compliantTrades} of {s.totalTrades}</div>
              </div>
              <div className="rounded-xl bg-paper-soft p-3">
                <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500">Breach events</div>
                <div className="mt-1 text-lg font-semibold text-ink-900">{view.rules.reduce((sum, r) => sum + r.count, 0)}</div>
                <div className="text-[9px] text-ink-500">{view.breachCount} trades affected</div>
              </div>
              <div className="rounded-xl bg-paper-soft p-3">
                <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500">Breached P&amp;L</div>
                <div className={cn('mt-1 text-lg font-semibold', view.breachPnl >= 0 ? 'text-gain' : 'text-loss')}>{money(view.breachPnl)}</div>
                <div className="text-[9px] text-ink-500">all breached trades</div>
              </div>
              <div className="rounded-xl bg-paper-soft p-3">
                <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500">Clean P&amp;L</div>
                <div className={cn('mt-1 text-lg font-semibold', view.compliantPnl >= 0 ? 'text-gain' : 'text-loss')}>{money(view.compliantPnl)}</div>
                <div className="text-[9px] text-ink-500">all clean trades</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="label">The rupee comparison</div>
              <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.025em]">What a broken rule looks like per trade</h3>
            </div>
            <InfoTip text="This is not a counterfactual. The clean trades may differ in setup, market regime and size. Use it to decide what to test, not to claim recovered profits." />
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-paper-line bg-paper-soft/70 p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-500"><ShieldCheck className="h-3 w-3 text-teal-600" /> Clean trades</div>
              <div className={cn('mono mt-2 text-xl font-semibold', cleanAvg >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(cleanAvg)}</div>
              <div className="mt-1 text-[10px] text-ink-500">per trade · n={view.compliantCount}</div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-deep">
                <div className={cn('h-full rounded-full', cleanAvg >= 0 ? 'bg-teal-500' : 'bg-loss')} style={{ width: `${Math.min(100, Math.abs(cleanAvg) / Math.max(1, Math.abs(breachAvg), Math.abs(cleanAvg)) * 100)}%` }} />
              </div>
            </div>
            <div className="rounded-xl border border-rust-200 bg-rust-50/60 p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-rust-700"><CircleAlert className="h-3 w-3" /> Breached trades</div>
              <div className={cn('mono mt-2 text-xl font-semibold', breachAvg >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(breachAvg)}</div>
              <div className="mt-1 text-[10px] text-ink-500">per trade · n={view.breachCount}</div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-rust-100">
                <div className={cn('h-full rounded-full', breachAvg >= 0 ? 'bg-teal-500' : 'bg-rust-500')} style={{ width: `${Math.min(100, Math.abs(breachAvg) / Math.max(1, Math.abs(breachAvg), Math.abs(cleanAvg)) * 100)}%` }} />
              </div>
            </div>
          </div>
          <div className={cn('mt-4 flex items-center justify-between rounded-xl px-4 py-3', gap < 0 ? 'bg-rust-50 text-rust-800' : 'bg-teal-50 text-teal-800')}>
            <span className="text-[11px] font-medium">{gap < 0 ? 'Gap against breached trades' : 'Breached trades did better in this sample'}</span>
            <span className="mono text-sm font-semibold">{signedMoney(gap)} / trade</span>
          </div>
          <p className="mt-3 text-[10px] leading-5 text-ink-500">
            {view.breachCount < 15
              ? `Only ${view.breachCount} breached trades are in this window. Treat the gap as a hypothesis, not a result.`
              : 'The gap is descriptive. To test causation, change one rule for four weeks and compare like-for-like setups.'}
          </p>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="label">Rule compliance</div>
              <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">Clean rate by rule</h3>
            </div>
            <Badge tone="neutral">{view.all.length} trades</Badge>
          </div>
          <div className="mt-5">
            <ComplianceBars rules={ruleAdherence} />
          </div>
          <div className="mt-5 border-t border-paper-line pt-4 text-[10px] leading-5 text-ink-500">
            A 100% clean rate on a rule with 100 trades is meaningful. A 100% clean rate on four trades is not. Read the count before the percentage.
          </div>
        </Card>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="label">Evidence table</div>
            <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.025em]">Every rule, priced</h3>
          </div>
          <p className="max-w-md text-[10px] leading-4 text-ink-500">Gap = average net P&amp;L on breached trades minus average net P&amp;L on trades where that specific rule held. One trade can appear under several rules.</p>
        </div>
        <Card className="px-4 py-1 sm:px-5">
          <EvidenceTable view={view} />
        </Card>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <div className="label">Pattern library</div>
            <h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.025em]">What the trades keep repeating</h3>
          </div>
          <Link to="/app/assistant" className="hidden items-center gap-1 text-[11px] font-semibold text-rust-700 hover:text-rust-800 sm:flex">Ask the assistant <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        {patterns.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {patterns.map((p) => <PatternPanel key={p.id} pattern={p} />)}
          </div>
        ) : (
          <Card className="p-6 text-sm text-ink-500">No pattern has enough trades to surface in this window.</Card>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Layers className="h-4 w-4 text-rust-600" />
            <div>
              <div className="label">By setup</div>
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Net P&amp;L after costs</h3>
            </div>
          </div>
          <BarList items={view.setups} />
          <div className="mt-4 text-[10px] text-ink-500">A setup with three trades is a story, not a statistic.</div>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-rust-600" />
            <div>
              <div className="label">By emotion</div>
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Self-reported state at entry</h3>
            </div>
          </div>
          <BarList items={view.emotions} />
          <div className="mt-4 text-[10px] text-ink-500">Emotion tags are self-reported and can be rewritten after the outcome.</div>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-rust-600" />
            <div>
              <div className="label">By hour</div>
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">When the money is made or lost</h3>
            </div>
          </div>
          <BarList items={view.hours} />
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-rust-600" />
            <div>
              <div className="label">By weekday</div>
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Calendar patterns, with caution</h3>
            </div>
          </div>
          <BarList items={view.weekdays} />
          <div className="mt-4 text-[10px] text-ink-500">Tuesday is the current NSE index-expiry weekday. Busy days are not automatically bad days.</div>
        </Card>
      </section>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
          <div>
            <div className="label">Read this honestly</div>
            <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">What this page can and cannot tell you</h3>
            <div className="mt-2 grid gap-4 text-[11px] leading-[1.7] text-ink-500 md:grid-cols-2">
              <p>It can show which rule breaches cluster with losses, how the result changes after costs, and which weeks deserve a closer look. Every figure is reproducible from the local journal.</p>
              <p>It cannot prove that removing a breach would have recovered the money. Prices, sizing, market regime and selection all differ. Sample sizes are small, and stopping a trade early for a review can itself change outcomes.</p>
            </div>
          </div>
        </div>
        <div className="mt-4 border-t border-paper-line">
          <Disclosure summary="How the discipline score is calculated">
            The score begins at 100 and subtracts a severity-weighted penalty per trade: risk above plan 2, daily-loss breach 3, overtrading 1.5, revenge sequence 2, outside window 1, no stop 2, moved stop 3, below-minimum R:R 1. The average penalty is multiplied by 17 and subtracted. The weights are a product judgement, not an empirically validated psychometric scale.
          </Disclosure>
          <Disclosure summary="Default rules used in this prototype">
            Risk 1% of capital per trade, daily loss stop 2%, maximum 3 trades per day, trading window 09:20–15:10, minimum planned R:R 1.5, and a cooling-off trigger after 2 consecutive losses. You can change all of these in Settings; historical annotations recalculate immediately.
          </Disclosure>
          <Disclosure summary="Why some trades have several breaches">
            A single trade can be oversized, taken after a loss and outside the window. The evidence table counts each rule separately, so totals are not additive across rows.
          </Disclosure>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-base font-semibold text-ink-900">Behavioural anomaly scan</h2>
        <p className="mt-1 text-xs text-ink-500">
          Statistical baseline on your own trade history. Flags trades that deviate from your personal baseline. Not a diagnosis of emotion; your interpretation.
        </p>
        {analytics.all.length < 20 ? (
          <p className="mt-3 text-xs text-ink-600">
            Needs at least 20 closed trades to build a baseline. You have {analytics.all.length}. Import more history or use the demo.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {(() => {
              const features = extractFeatures(analytics.all.map((t) => ({ id: t.id, date: t.date, qty: t.qty, grossPnl: t.grossPnl })));
              const results = detectAnomalies(features).filter((r) => r.reasons.length > 0).slice(0, 8);
              if (results.length === 0) return <p className="text-xs text-ink-600">No trades deviated strongly from your baseline.</p>;
              return results.map((r) => {
                const t = analytics.all.find((x) => x.id === r.tradeId);
                return (
                  <div key={r.tradeId} className="rounded-xl border border-paper-line bg-paper-soft px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-900">{t?.symbol ?? r.tradeId}</span>
                      <span className="text-[10px] text-ink-500">{t ? new Date(t.date).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    </div>
                    <ul className="mt-1 list-disc pl-4 text-ink-600">
                      {r.reasons.map((x, i) => <li key={i}>{x}</li>)}
                    </ul>
                    <div className="mt-1 text-[10px] text-ink-400">Anomaly score {r.score.toFixed(2)} (0 = typical, 1 = extreme). {r.reasons.length} reason(s).</div>
                  </div>
                );
              });
            })()}
            <p className="mt-2 text-[10px] text-ink-400">
              Model: statistical baseline (z-score), min 20 trades. Does not label emotions. See model card in docs.
            </p>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-line bg-paper-soft px-5 py-4">
        <div className="flex items-center gap-2 text-xs text-ink-600">
          <ShieldCheck className="h-4 w-4 text-teal-600" />
          Turn the strongest pattern into one four-week test.
        </div>
        <Link to="/app/review" className="btn-primary !py-2 text-xs">Open weekly review <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </div>
  );
}
