import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  Coins,
  Gauge,
  Import,
  Plus,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { AnnotatedTrade } from '../lib/rules';
import type { BehaviourPattern } from '../lib/analytics';
import { lastNDays, weekStats } from '../lib/analytics';
import { compactMoney, dateShort, longDate, money, pct, profitFactorText, signedMoney, timeShort } from '../lib/format';
import { cn } from '../lib/cn';
import { useAnalytics } from '../hooks/useAnalytics';
import { useStore } from '../store/useStore';
import { Badge, EmptyState, InfoTip, Money, Progress, ScoreRing, Stat } from '../components/ui';
import { EquityChart, scoreLabel } from '../components/charts';

function PatternCard({ pattern, index }: { pattern: BehaviourPattern; index: number }) {
  const cost = pattern.tone === 'cost';
  return (
    <div className={cn('rounded-xl border p-4', cost ? 'border-rust-200/70 bg-rust-50/50' : 'border-paper-line bg-paper-soft/60')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className={cn('mono text-[9px] font-semibold', cost ? 'text-rust-600' : 'text-teal-700')}>0{index + 1}</span>
          <h4 className="text-xs font-semibold text-ink-900">{pattern.title}</h4>
        </div>
        <Badge tone={cost ? 'rust' : pattern.tone === 'benefit' ? 'teal' : 'neutral'}>
          {cost ? 'leaking' : pattern.tone === 'benefit' ? 'working' : 'watch'}
        </Badge>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <div className={cn('mono text-lg font-semibold', pattern.pnl >= 0 ? 'text-gain' : 'text-loss')}>{money(pattern.pnl)}</div>
          <div className="mt-0.5 text-[10px] text-ink-500">
            {pattern.count} trades · {money(pattern.avg)} avg
          </div>
        </div>
        <Link to="/app/behaviour" className="grid h-8 w-8 place-items-center rounded-full border border-paper-line bg-paper-card text-ink-500 transition hover:border-rust-300 hover:text-rust-600" aria-label={`See evidence for ${pattern.title}`}>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <p className="mt-2.5 line-clamp-2 text-[10.5px] leading-[1.6] text-ink-500">{pattern.explain}</p>
    </div>
  );
}

function TradeRow({ t }: { t: AnnotatedTrade }) {
  return (
    <tr className="border-b border-paper-line/60 last:border-0 hover:bg-paper-soft/60">
      <td className="whitespace-nowrap py-3 pl-1 pr-3 text-[11px] text-ink-500">
        {dateShort(t.date)}
        <span className="ml-1.5 text-[9px] text-ink-400">{timeShort(t.date)}</span>
      </td>
      <td className="max-w-[180px] py-3 pr-3">
        <div className="truncate text-xs font-semibold text-ink-900">{t.symbol}</div>
        <div className="text-[9px] text-ink-500">{t.segment}</div>
      </td>
      <td className="hidden py-3 pr-3 text-[10px] text-ink-600 sm:table-cell">{t.setup}</td>
      <td className="hidden py-3 pr-3 sm:table-cell">
        <span className={cn('chip !py-0.5 !text-[9px]', t.emotion === 'Revenge' || t.emotion === 'FOMO' ? '!border-rust-200 !bg-rust-50 !text-rust-700' : '')}>{t.emotion}</span>
      </td>
      <td className="py-3 pr-3 text-right">
        <Money value={t.net} signed className="text-xs font-semibold" />
        <div className="text-[9px] text-ink-400">{t.r.toFixed(2)}R</div>
      </td>
      <td className="py-3 pr-1 text-right">
        {t.breaches.length === 0 ? (
          <span className="inline-flex items-center gap-1 text-[9px] font-medium text-teal-700">
            <span className="h-1 w-1 rounded-full bg-teal-500" /> clean
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-rust-50 px-1.5 py-0.5 text-[9px] font-medium text-rust-700" title={t.breaches.map((b) => b.label).join(', ')}>
            {t.breaches.length} {t.breaches.length === 1 ? 'break' : 'breaks'}
          </span>
        )}
      </td>
    </tr>
  );
}

export default function Dashboard() {
  const { analytics } = useAnalytics();
  const profile = useStore((s) => s.profile);
  const rules = useStore((s) => s.rules);
  const loadDemo = useStore((s) => s.loadDemo);
  const s = analytics.summary;

  if (analytics.all.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <div className="label">Workspace</div>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.035em]">Good to see you, {profile.name}.</h2>
          <p className="mt-2 text-sm text-ink-500">Your journal is empty. Load the demo or bring your first CSV.</p>
        </div>
        <EmptyState
          icon={ShieldCheck}
          title="Start with one honest week"
          body="Load a deterministic 90-day synthetic journal to explore every screen, or import your own trades. Nothing leaves this browser."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-rust" onClick={loadDemo}>Load the demo journal</button>
              <Link to="/app/import" className="btn-ghost"><Import className="h-4 w-4" /> Import CSV</Link>
            </div>
          }
        />
      </div>
    );
  }

  const recent = lastNDays(analytics.all, 14);
  const recentIds = new Set(recent.map((t) => t.id));
  const prior = analytics.all.filter((t) => !recentIds.has(t.id)).slice(-14);
  const rStats = weekStats(recent);
  const pStats = weekStats(prior);
  const netDelta = rStats.net - pStats.net;
  const costsShare = s.gross !== 0 ? (s.costs / Math.abs(s.gross)) * 100 : 0;
  const topPatterns = [...analytics.patterns].filter((p) => p.id !== 'costs' && p.tone === 'cost').slice(0, 3);
  const sessionTrades = analytics.all.filter((t) => t.day === analytics.latestDate);
  const sessionNet = sessionTrades.reduce((sum, t) => sum + t.net, 0);
  const dailyLossLimit = (rules.capital * rules.dailyLossLimitPct) / 100;
  const riskLimit = (rules.capital * rules.riskPerTradePct) / 100;
  const lossUsedPct = sessionNet < 0 ? Math.min(100, (Math.abs(sessionNet) / dailyLossLimit) * 100) : 0;
  const tradeUsePct = (sessionTrades.length / rules.maxTradesPerDay) * 100;
  const recentSlice = analytics.all.slice(-6).reverse();
  const topLeak = topPatterns[0];
  const showPositive = !topLeak && analytics.breachCount === 0;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
            <CalendarDays className="h-3.5 w-3.5" /> {longDate(new Date().toISOString())}
          </div>
          <h2 className="mt-2 font-display text-[30px] font-semibold tracking-[-0.04em] text-ink-900 sm:text-[34px]">
            {s.net < 0
              ? 'The red is a symptom. Find the leak.'
              : s.compliantRate >= 65 && s.disciplineScore >= 70
                ? 'The process is holding.'
                : 'Green P&L, leaky process.'}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-ink-500">
            {s.totalTrades} trades · {s.tradingDays} active days · <span className="font-medium text-ink-700">{pct(s.compliantRate)}</span> of trades followed every rule.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/app/risk-check" className="btn-primary !py-2 text-xs"><ShieldCheck className="h-4 w-4" /> Check a trade</Link>
          <Link to="/app/import" className="btn-ghost !py-2 text-xs"><Plus className="h-4 w-4" /> Add data</Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Net P&L · 14 days"
          value={<Money value={rStats.net} signed />}
          sub={
            <span className="flex items-center gap-1">
              {netDelta >= 0 ? <TrendingUp className="h-3 w-3 text-gain" /> : <TrendingDown className="h-3 w-3 text-loss" />}
              {signedMoney(netDelta)} vs prior window
            </span>
          }
          icon={Coins}
        />
        <Stat
          label="Discipline score"
          value={<>{s.disciplineScore}<span className="text-base font-medium text-ink-400">/100</span></>}
          sub={scoreLabel(s.disciplineScore)}
          icon={Gauge}
          hint={`${s.breachTrades} of ${s.totalTrades} trades broke at least one rule`}
        />
        <Stat
          label="Clean-trade rate"
          value={pct(s.compliantRate)}
          sub={`${s.compliantTrades} clean · ${s.breachTrades} breached`}
          icon={Target}
        />
        <Stat
          label="Cost drag"
          value={money(s.costs)}
          sub={`${pct(costsShare)} of gross P&L`}
          icon={CircleAlert}
          hint={`${money(s.totalTrades ? s.costs / s.totalTrades : 0)} average per trade`}
        />
      </section>

      <section className={cn('flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5', showPositive ? 'border-teal-200 bg-teal-50/60' : 'border-rust-200 bg-gradient-to-r from-rust-50 to-paper-card')}>
        <div className="flex items-start gap-3">
          <span className={cn('mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl', showPositive ? 'bg-teal-500 text-on-accent' : 'bg-rust-500 text-on-accent')}>
            {showPositive ? <ShieldCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
          </span>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">The strongest leak in the journal</div>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-800">
              {showPositive
                ? 'No rule breach appears in this window. Protect the sample: change nothing for four weeks.'
                : topLeak
                  ? <>
                      <strong>{topLeak.title}</strong> is the most expensive rule-linked pattern in this sample: {money(topLeak.pnl)} across {topLeak.count} trades. That is {money(topLeak.comparison)} per trade elsewhere.
                    </>
                  : `${s.breachTrades} trades broke at least one rule. Their combined net P&L is ${money(analytics.breachPnl)}.`}
            </p>
            <p className="mt-1 text-[10px] text-ink-500">Association, not a counterfactual. The evidence page shows the exact filters.</p>
          </div>
        </div>
        <Link to="/app/behaviour" className="btn-ghost shrink-0 !bg-paper-card !py-2 text-xs">
          Inspect the evidence <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">Realised equity</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className={cn('mono text-2xl font-semibold tracking-[-0.03em]', s.net >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(s.net)}</span>
                <span className="text-[10px] text-ink-500">after {money(s.costs)} costs</span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[9px] text-ink-500">
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-teal-500" /> cumulative P&amp;L</span>
              <Badge tone="neutral">90 days</Badge>
            </div>
          </div>
          <EquityChart data={analytics.equity} height={238} />
          <div className="mt-2 grid grid-cols-3 divide-x divide-paper-line border-t border-paper-line pt-4 text-center">
            <div>
              <div className="label !text-[9px]">Max drawdown</div>
              <div className="mono mt-1 text-xs font-semibold text-loss">{money(s.maxDrawdown)}</div>
            </div>
            <div>
              <div className="label !text-[9px]">Profit factor</div>
              <div className="mono mt-1 text-xs font-semibold text-ink-900">{profitFactorText(s.profitFactor)}</div>
            </div>
            <div>
              <div className="label !text-[9px]">Expectancy</div>
              <div className={cn('mono mt-1 text-xs font-semibold', s.expectancy >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(s.expectancy)}</div>
            </div>
          </div>
        </div>

        <div className="card flex flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="label">Session guardrails</div>
              <p className="mt-1 text-[10px] text-ink-500">Latest active day · {dateShort(analytics.latestDate)}</p>
            </div>
            <InfoTip text="Guardrails are computed from your stored rules and the latest day in the journal. Viraam never blocks a broker order." />
          </div>
          <div className="mt-5 flex items-center justify-center">
            <div className="text-center">
              <ScoreRing score={s.disciplineScore} size={124} />
              <div className="mt-1 text-[11px] font-medium text-ink-600">{scoreLabel(s.disciplineScore)}</div>
            </div>
          </div>
          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10px]">
                <span className="text-ink-500">Daily loss used</span>
                <span className="mono font-semibold text-ink-800">{money(Math.abs(Math.min(0, sessionNet)))} / {money(dailyLossLimit)}</span>
              </div>
              <Progress value={lossUsedPct} tone={lossUsedPct > 80 ? 'loss' : lossUsedPct > 50 ? 'rust' : 'teal'} />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10px]">
                <span className="text-ink-500">Trades used</span>
                <span className="mono font-semibold text-ink-800">{sessionTrades.length} / {rules.maxTradesPerDay}</span>
              </div>
              <Progress value={tradeUsePct} tone={tradeUsePct >= 100 ? 'loss' : 'teal'} />
            </div>
            <div className="flex items-center justify-between rounded-lg bg-paper-soft px-3 py-2.5">
              <div className="text-[10px] text-ink-500">Risk per trade</div>
              <div className="mono text-xs font-semibold text-ink-900">{money(riskLimit)}</div>
            </div>
          </div>
          <Link to="/app/risk-check" className="mt-auto pt-4">
            <span className="btn-ghost w-full !py-2 text-xs">Check the next entry <ArrowRight className="h-3.5 w-3.5" /></span>
          </Link>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <div className="card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="label">What is leaking</div>
              <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">Rule-linked patterns, priced</h3>
            </div>
            <Link to="/app/behaviour" className="hidden text-[11px] font-semibold text-rust-700 hover:text-rust-800 sm:inline-flex">All evidence →</Link>
          </div>
          {topPatterns.length ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {topPatterns.map((p, i) => <PatternCard key={p.id} pattern={p} index={i} />)}
            </div>
          ) : (
            <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 text-sm text-teal-800">
              No cost-linked pattern appears in this sample. Keep the sample stable and review again in four weeks.
            </div>
          )}
          <div className="mt-5 rounded-xl border border-paper-line bg-paper-soft/60 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink-900 text-paper-soft"><Target className="h-3.5 w-3.5" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">One change next week</div>
                <p className="mt-1 text-xs leading-5 text-ink-700">
                  {topLeak ? `Add a 30-minute cooling-off window after any loss before the next entry. One rule, four weeks, then review.` : 'Keep every current rule unchanged for four weeks. A stable sample beats a new theory.'}
                </p>
              </div>
              <Link to="/app/review" className="shrink-0 text-[10px] font-semibold text-rust-700 hover:text-rust-800">Plan →</Link>
            </div>
          </div>
        </div>

        <div className="card flex flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="label">This week</div>
              <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">{money(rStats.net)}</h3>
            </div>
            <Badge tone={rStats.breaches ? 'rust' : 'teal'}>{rStats.breaches} breaches</Badge>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              { l: 'Win rate', v: pct(rStats.winRate) },
              { l: 'Avg / day', v: signedMoney(rStats.avgPerDay) },
              { l: 'Costs', v: money(rStats.costs) },
              { l: 'Clean rate', v: pct(rStats.cleanRate) },
            ].map((x) => (
              <div key={x.l} className="rounded-lg bg-paper-soft p-3">
                <div className="text-[9px] uppercase tracking-[0.08em] text-ink-500">{x.l}</div>
                <div className="mono mt-1 text-xs font-semibold text-ink-900">{x.v}</div>
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-paper-line pt-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">
              Quick actions
            </div>
            <div className="mt-3 space-y-1.5">
              <Link to="/app/assistant" className="flex items-center justify-between rounded-lg px-2 py-2 text-xs text-ink-700 transition hover:bg-paper-soft">
                Ask why this month is red <ArrowUpRight className="h-3.5 w-3.5 text-ink-400" />
              </Link>
              <Link to="/app/journal" className="flex items-center justify-between rounded-lg px-2 py-2 text-xs text-ink-700 transition hover:bg-paper-soft">
                Open the journal <ArrowUpRight className="h-3.5 w-3.5 text-ink-400" />
              </Link>
              <Link to="/app/scenario" className="flex items-center justify-between rounded-lg px-2 py-2 text-xs text-ink-700 transition hover:bg-paper-soft">
                Stress-test the edge <ArrowUpRight className="h-3.5 w-3.5 text-ink-400" />
              </Link>
            </div>
          </div>
          <div className="mt-auto pt-5 text-[10px] leading-4 text-ink-500">
            {compactMoney(s.costs)} paid in costs across {s.totalTrades} trades. Reconcile estimates with your contract note.
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-line px-5 py-4 sm:px-6">
          <div>
            <div className="label">Recent decisions</div>
            <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">The last six trades</h3>
          </div>
          <Link to="/app/journal" className="text-[11px] font-semibold text-rust-700 hover:text-rust-800">Full journal →</Link>
        </div>
        <div className="overflow-x-auto px-4 sm:px-6">
          <table className="w-full min-w-[580px]">
            <thead>
              <tr className="border-b border-paper-line text-left text-[9px] uppercase tracking-[0.1em] text-ink-500">
                <th className="py-2.5 pl-1 pr-3 font-semibold">Date</th>
                <th className="py-2.5 pr-3 font-semibold">Instrument</th>
                <th className="hidden py-2.5 pr-3 font-semibold sm:table-cell">Setup</th>
                <th className="hidden py-2.5 pr-3 font-semibold sm:table-cell">Emotion</th>
                <th className="py-2.5 pr-3 text-right font-semibold">Net</th>
                <th className="py-2.5 pr-1 text-right font-semibold">Rules</th>
              </tr>
            </thead>
            <tbody>
              {recentSlice.map((t) => <TradeRow key={t.id} t={t} />)}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
