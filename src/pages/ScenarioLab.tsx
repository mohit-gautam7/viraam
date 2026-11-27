import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Dices,
  FlaskConical,
  Info,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import type { ScenarioInputs } from '../lib/scenario';
import { DEFAULT_SCENARIO, runScenario } from '../lib/scenario';
import { money, num, pct, signedMoney } from '../lib/format';
import { cn } from '../lib/cn';
import { useAnalytics } from '../hooks/useAnalytics';
import { Badge, Card, InfoTip, KeyValue } from '../components/ui';
import { ScenarioFan } from '../components/charts';

function deriveFromJournal(
  analytics: ReturnType<typeof useAnalytics>['analytics'],
  capital: number,
  riskPct: number,
): ScenarioInputs {
  const wins = analytics.all.filter((t) => t.net > 0);
  const losses = analytics.all.filter((t) => t.net < 0);
  const avgWinR = wins.length ? wins.reduce((s, t) => s + t.r, 0) / wins.length : 1.6;
  const avgLossR = losses.length ? Math.abs(losses.reduce((s, t) => s + t.r, 0) / losses.length) : 1;
  const tradingDays = Math.max(1, analytics.summary.tradingDays);
  const tradesPerWeek = analytics.summary.totalTrades / (tradingDays / 5);
  const costPerTrade = analytics.summary.totalTrades ? analytics.summary.costs / analytics.summary.totalTrades : 420;
  return {
    capital,
    winRate: Math.round(analytics.summary.winRate * 10) / 10,
    avgWinR: Math.round(Math.max(0.2, avgWinR) * 100) / 100,
    avgLossR: Math.round(Math.max(0.2, avgLossR) * 100) / 100,
    tradesPerWeek: Math.round(tradesPerWeek * 10) / 10,
    costPerTrade: Math.round(costPerTrade),
    riskPct,
    weeks: 52,
    simulations: 500,
  };
}

interface RangeFieldProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (value: number) => void;
}

function RangeField({ label, hint, value, min, max, step, suffix, onChange }: RangeFieldProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-ink-700">{label}</span>
        <span className="mono rounded-md bg-paper-soft px-2 py-0.5 text-[10px] font-semibold text-ink-800">
          {num(value, step < 1 ? 2 : 0)}{suffix ?? ''}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-deep accent-rust-600"
        aria-label={label}
      />
      <div className="mt-1 flex justify-between text-[8px] text-ink-400">
        <span>{num(min)}{suffix ?? ''}</span>
        <span className="text-ink-500">{hint}</span>
        <span>{num(max)}{suffix ?? ''}</span>
      </div>
    </div>
  );
}

export default function ScenarioLab() {
  const { analytics, rules } = useAnalytics();
  const [inputs, setInputs] = useState<ScenarioInputs>(() => ({
    ...DEFAULT_SCENARIO,
    capital: rules.capital,
    riskPct: rules.riskPerTradePct,
  }));
  const [ranFromJournal, setRanFromJournal] = useState(false);

  const result = useMemo(() => runScenario(inputs), [inputs]);
  const riskPerTrade = (inputs.capital * inputs.riskPct) / 100;
  const costInR = inputs.costPerTrade / Math.max(1, riskPerTrade);
  const expectancyR = (inputs.winRate / 100) * inputs.avgWinR - (1 - inputs.winRate / 100) * inputs.avgLossR - costInR;
  const breakEvenGap = inputs.winRate - result.breakEvenWinRate;
  const update = (patch: Partial<ScenarioInputs>) => {
    setInputs((i) => ({ ...i, ...patch }));
    setRanFromJournal(false);
  };
  const reset = () => {
    setInputs({
      ...DEFAULT_SCENARIO,
      capital: rules.capital,
      riskPct: rules.riskPerTradePct,
    });
    setRanFromJournal(false);
  };
  const useJournal = () => {
    setInputs(deriveFromJournal(analytics, rules.capital, rules.riskPerTradePct));
    setRanFromJournal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Before the market decides</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Stress-test the edge, not the story.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            A seeded Monte Carlo over your assumptions. It does not forecast prices or produce a “best case”. Every path uses the same win rate, payoff, cost and risk you enter.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {analytics.all.length > 0 && (
            <button type="button" className="btn-primary !py-2 text-xs" onClick={useJournal}>
              <Sparkles className="h-3.5 w-3.5" /> Use my journal
            </button>
          )}
          <button type="button" className="btn-ghost !py-2 text-xs" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {ranFromJournal && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-[11px] leading-5 text-teal-800">
          Inputs were populated from your journal’s realised win rate, average R and cost per trade. They are a description of the past, not a promise about the next 52 weeks.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[0.82fr_1.18fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="label">Assumptions</div>
              <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">The numbers that decide the path</h3>
            </div>
            <FlaskConical className="h-5 w-5 text-rust-600" />
          </div>
          <div className="mt-5 space-y-5">
            <RangeField label="Starting capital" value={inputs.capital} min={50000} max={5000000} step={10000} suffix=" ₹" onChange={(v) => update({ capital: v })} hint="rupees" />
            <RangeField label="Win rate" value={inputs.winRate} min={20} max={80} step={0.5} suffix="%" onChange={(v) => update({ winRate: v })} hint="of trades" />
            <RangeField label="Average win" value={inputs.avgWinR} min={0.4} max={4} step={0.05} suffix="R" onChange={(v) => update({ avgWinR: v })} hint="R multiple" />
            <RangeField label="Average loss" value={inputs.avgLossR} min={0.4} max={2.5} step={0.05} suffix="R" onChange={(v) => update({ avgLossR: v })} hint="R multiple" />
            <RangeField label="Trades per week" value={inputs.tradesPerWeek} min={1} max={30} step={0.5} onChange={(v) => update({ tradesPerWeek: v })} hint="frequency" />
            <RangeField label="Cost per trade" value={inputs.costPerTrade} min={0} max={2000} step={10} suffix=" ₹" onChange={(v) => update({ costPerTrade: v })} hint="all charges" />
            <RangeField label="Risk per trade" value={inputs.riskPct} min={0.25} max={5} step={0.05} suffix="%" onChange={(v) => update({ riskPct: v })} hint="of equity" />
            <RangeField label="Horizon" value={inputs.weeks} min={8} max={156} step={4} suffix="w" onChange={(v) => update({ weeks: v })} hint="weeks" />
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-xl bg-paper-soft p-3 text-[10px] leading-5 text-ink-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
            <span>
              Risk compounds with equity. When equity falls, position size falls with it. Inputs are not annualised returns and the model ignores taxes, slippage beyond the cost input, and fat-tail events.
            </span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="label">52-week fan</div>
                <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">Median path and the tails you must survive</h3>
                <p className="mt-1 text-[10px] text-ink-500">500 seeded simulations · no return prediction</p>
              </div>
              <Badge tone={expectancyR > 0 ? 'teal' : 'rust'}>
                {expectancyR > 0 ? 'positive expectancy' : 'negative expectancy'}
              </Badge>
            </div>
            <div className="mt-3">
              <ScenarioFan result={result} capital={inputs.capital} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[9px] text-ink-500">
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-teal-500" /> 90th percentile</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-ink-900" /> Median</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-loss" /> 10th percentile</span>
              <span className="ml-auto">Starting capital {money(inputs.capital)}</span>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { l: 'Median finish', v: money(result.finalP50), tone: result.finalP50 >= inputs.capital ? 'text-gain' : 'text-loss', sub: `${signedMoney(result.finalP50 - inputs.capital)} vs start` },
              { l: '10th percentile', v: money(result.finalP10), tone: result.finalP10 >= inputs.capital ? 'text-gain' : 'text-loss', sub: 'bad but plausible' },
              { l: 'Chance of profit', v: pct(result.probProfit, 0), tone: result.probProfit >= 50 ? 'text-gain' : 'text-ink-900', sub: 'after modelled costs' },
              { l: 'Median max drawdown', v: pct(result.medianMaxDrawdown, 1), tone: 'text-loss', sub: 'peak-to-trough' },
            ].map((x) => (
              <Card key={x.l} className="p-3.5">
                <div className="text-[9px] uppercase tracking-[0.08em] text-ink-500">{x.l}</div>
                <div className={cn('mono mt-1.5 text-base font-semibold', x.tone)}>{x.v}</div>
                <div className="mt-1 text-[9px] leading-4 text-ink-500">{x.sub}</div>
              </Card>
            ))}
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="label">The edge calculation</div>
                <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">Why the win rate alone is not the answer</h3>
              </div>
              <InfoTip text="Expectancy per trade in R: win rate × average win − loss rate × average loss − cost per trade expressed in R." />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-paper-soft p-3.5">
                <div className="text-[9px] uppercase tracking-[0.09em] text-ink-500">Expectancy / trade</div>
                <div className={cn('mono mt-1.5 text-lg font-semibold', expectancyR >= 0 ? 'text-gain' : 'text-loss')}>{expectancyR >= 0 ? '+' : ''}{expectancyR.toFixed(3)}R</div>
                <div className="mt-1 text-[9px] text-ink-500">{money(expectancyR * riskPerTrade)} per trade at this size</div>
              </div>
              <div className="rounded-xl bg-paper-soft p-3.5">
                <div className="text-[9px] uppercase tracking-[0.09em] text-ink-500">Break-even win rate</div>
                <div className="mono mt-1.5 text-lg font-semibold text-ink-900">{pct(result.breakEvenWinRate, 1)}</div>
                <div className={cn('mt-1 text-[9px]', breakEvenGap >= 0 ? 'text-gain' : 'text-loss')}>
                  {breakEvenGap >= 0 ? `+${breakEvenGap.toFixed(1)} pts of margin` : `${breakEvenGap.toFixed(1)} pts short`}
                </div>
              </div>
              <div className="rounded-xl bg-paper-soft p-3.5">
                <div className="text-[9px] uppercase tracking-[0.09em] text-ink-500">Cost drag</div>
                <div className="mono mt-1.5 text-lg font-semibold text-ink-900">{costInR.toFixed(2)}R</div>
                <div className="mt-1 text-[9px] text-ink-500">{money(inputs.costPerTrade)} / trade</div>
              </div>
            </div>
            {result.probProfit > 95 && (
              <div className="mt-4 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-[10px] leading-5 text-warn">
                A {pct(result.probProfit, 0)} chance of profit is a warning about the assumptions, not a promise.
                These inputs imply an unusually strong edge; the model will compound an optimistic win rate into a
                fantasy. Check the sample size and the 10th-percentile path before believing the median.
              </div>
            )}
            <div className={cn('mt-4 rounded-xl px-4 py-3 text-[11px] leading-5', expectancyR >= 0 ? 'bg-teal-50 text-teal-800' : 'bg-rust-50 text-rust-800')}>
              {expectancyR >= 0 ? (
                <span className="flex items-start gap-2"><TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  At these assumptions the edge is positive before taxes and slippage. The risk is not the median — it is the 10th percentile path and the drawdown on the way there.</span>
              ) : (
                <span className="flex items-start gap-2"><TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  At these assumptions the edge is negative after costs. More trades would make the expected outcome worse, not better. Change the win rate, payoff or cost — not the lot size.</span>
              )}
            </div>
            <div className="mt-4 border-t border-paper-line">
              <KeyValue label="Probability of a 20% drawdown" value={pct(result.probDrawdown20, 1)} />
              <KeyValue label="Probability of a 30% drawdown" value={pct(result.probDrawdown30, 1)} />
              <KeyValue label="90th percentile finish" value={money(result.finalP90)} />
              <KeyValue label="Modelled trades / week" value={num(result.avgTradesPerWeek, 1)} />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-rust-700">
            <TriangleAlert className="h-3.5 w-3.5" /> What this model cannot do
          </div>
          <div className="mt-3 grid gap-3 text-[11px] leading-[1.7] text-ink-500 sm:grid-cols-2">
            <p>It cannot predict your next trade, the market regime, or whether your win rate will persist. It assumes each trade is independent with the same distribution — real edges cluster and decay.</p>
            <p>It ignores taxes, STT treatment across segments, expiry-specific gaps, liquidity, and the psychological response to a 30% drawdown. A plan that survives the model can still fail in the market.</p>
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">
            <Dices className="h-3.5 w-3.5" /> How it runs
          </div>
          <ol className="mt-3 space-y-2 text-[11px] leading-5 text-ink-500">
            <li><span className="mono mr-1.5 text-ink-400">01</span> Seeded RNG (20261127) so the same inputs give the same result.</li>
            <li><span className="mono mr-1.5 text-ink-400">02</span> Each week draws a trade count ±30%, then each trade draws win/loss.</li>
            <li><span className="mono mr-1.5 text-ink-400">03</span> Risk is applied to current equity; costs are subtracted every trade.</li>
            <li><span className="mono mr-1.5 text-ink-400">04</span> Equity is floored at zero. Percentiles are read across 500 paths.</li>
          </ol>
          <Link to="/app/review" className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-rust-700 hover:text-rust-800">
            Turn the result into one rule <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      </div>
    </div>
  );
}
