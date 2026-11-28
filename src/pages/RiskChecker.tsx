import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clipboard,
  Info,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { dateShort, money, num, pct } from '../lib/format';
import { roundTripCharges } from '../lib/charges';
import { StartPauseButton } from '../components/Pause';
import type { Segment } from '../lib/types';
import { cn } from '../lib/cn';
import { useAnalytics } from '../hooks/useAnalytics';
import { useStore } from '../store/useStore';
import { Badge, Card, Field, InfoTip, KeyValue } from '../components/ui';

type Status = 'pass' | 'warn' | 'fail';

interface Check {
  label: string;
  status: Status;
  detail: string;
}

const INSTRUMENTS: { label: string; lot: number; segment: Segment }[] = [
  { label: 'NIFTY futures', lot: 75, segment: 'Index Futures' },
  { label: 'NIFTY options (premium)', lot: 75, segment: 'Index Options' },
  { label: 'BANKNIFTY futures', lot: 35, segment: 'Index Futures' },
  { label: 'BANKNIFTY options (premium)', lot: 35, segment: 'Index Options' },
  { label: 'Stock options (premium)', lot: 500, segment: 'Stock Options' },
  { label: 'Equity intraday', lot: 1, segment: 'Equity Intraday' },
  { label: 'Equity delivery', lot: 1, segment: 'Equity Delivery' },
];

export default function RiskChecker() {
  const { analytics, rules } = useAnalytics();
  const profile = useStore((s) => s.profile);
  const [instrument, setInstrument] = useState(INSTRUMENTS[0].label);
  const [direction, setDirection] = useState<'Long' | 'Short'>('Long');
  const [entry, setEntry] = useState('24850');
  const [stop, setStop] = useState('24790');
  const [target, setTarget] = useState('24980');
  const [capital, setCapital] = useState(String(rules.capital));
  const [riskPct, setRiskPct] = useState(String(rules.riskPerTradePct));
  const [copied, setCopied] = useState(false);

  const inst = INSTRUMENTS.find((i) => i.label === instrument) ?? INSTRUMENTS[0];
  const lot = inst.lot;
  const entryN = Number(entry);
  const stopN = Number(stop);
  const targetN = Number(target);
  const capitalN = Math.max(0, Number(capital));
  const riskPctN = Math.max(0, Number(riskPct));
  const riskBudget = (capitalN * riskPctN) / 100;
  const dist = Math.abs(entryN - stopN);
  const validPrices = Number.isFinite(entryN) && Number.isFinite(stopN) && Number.isFinite(targetN) && dist > 0;
  const directionValid =
    validPrices && (direction === 'Long' ? stopN < entryN && targetN > entryN : stopN > entryN && targetN < entryN);
  const units = validPrices ? Math.max(0, Math.floor(riskBudget / dist / lot) * lot) : 0;
  const oneLotRisk = dist * lot;
  const plannedRisk = units > 0 ? units * dist : Math.min(oneLotRisk, riskBudget > 0 ? oneLotRisk : 0);
  const actualRiskPct = capitalN > 0 ? (plannedRisk / capitalN) * 100 : 0;
  const rr = validPrices && dist > 0 ? Math.abs(targetN - entryN) / dist : 0;
  const positionValue = units * entryN;

  const today = new Date().toISOString().slice(0, 10);
  const hasToday = analytics.all.some((t) => t.day === today);
  const sessionDay = hasToday ? today : analytics.latestDate;
  const sessionTrades = analytics.all.filter((t) => t.day === sessionDay);
  const sessionNet = sessionTrades.reduce((s, t) => s + t.net, 0);
  const dailyLimit = (capitalN * rules.dailyLossLimitPct) / 100;
  const lossUsedPct = sessionNet < 0 && dailyLimit > 0 ? (Math.abs(sessionNet) / dailyLimit) * 100 : 0;
  let lossStreak = 0;
  for (const t of [...sessionTrades].reverse()) {
    if (t.net < 0) lossStreak += 1;
    else break;
  }
  const tradesUsed = sessionTrades.length;

  const checks: Check[] = [
    {
      label: 'Direction and invalidation',
      status: directionValid ? 'pass' : 'fail',
      detail: directionValid
        ? direction === 'Long'
          ? 'Stop is below entry and target is above entry.'
          : 'Stop is above entry and target is below entry.'
        : 'Stop and target are on the wrong side of entry for this direction.',
    },
    {
      label: `Risk per trade ≤ ${rules.riskPerTradePct}% of capital`,
      status: units === 0 ? 'fail' : actualRiskPct <= rules.riskPerTradePct + 0.01 ? 'pass' : 'fail',
      detail:
        units === 0
          ? `One lot risks ${money(oneLotRisk)}, above your ${money(riskBudget)} budget. Increase capital, reduce lot size, or tighten the stop.`
          : `${units} units × ${money(dist)} stop distance = ${money(plannedRisk)} (${pct(actualRiskPct, 2)} of capital).`,
    },
    {
      label: `Planned R:R ≥ ${rules.minRR.toFixed(1)}`,
      status: rr >= rules.minRR ? 'pass' : rr >= 1 ? 'warn' : 'fail',
      detail: rr >= rules.minRR
        ? `${rr.toFixed(2)}R planned, at or above your minimum.`
        : rr >= 1
          ? `${rr.toFixed(2)}R is below your ${rules.minRR.toFixed(1)}R rule. A win at this ratio may not cover your average loss after costs.`
          : `${rr.toFixed(2)}R risks more than the reward. That is outside your minimum.`,
    },
    {
      label: 'Daily loss limit',
      status: lossUsedPct >= 100 ? 'fail' : lossUsedPct >= 80 ? 'warn' : 'pass',
      detail: sessionNet < 0
        ? `${money(Math.abs(sessionNet))} of your ${money(dailyLimit)} daily stop was used on ${dateShort(sessionDay)}.`
        : `No loss recorded in the current session (${dateShort(sessionDay)}). Daily stop is ${money(dailyLimit)}.`,
    },
    {
      label: `Max ${rules.maxTradesPerDay} trades per day`,
      status: tradesUsed >= rules.maxTradesPerDay ? 'fail' : tradesUsed >= rules.maxTradesPerDay - 1 ? 'warn' : 'pass',
      detail: `${tradesUsed} entries already logged on ${dateShort(sessionDay)}.`,
    },
    {
      label: `Cooling-off after ${rules.maxConsecutiveLosses} losses`,
      status: lossStreak >= rules.maxConsecutiveLosses ? 'fail' : lossStreak === rules.maxConsecutiveLosses - 1 ? 'warn' : 'pass',
      detail: lossStreak === 0
        ? 'The latest session does not end on a loss.'
        : `${lossStreak} consecutive losses at the end of the session.`,
    },
    {
      label: 'Position value sanity check',
      status: positionValue > capitalN * 5 ? 'warn' : 'pass',
      detail:
        positionValue > 0
          ? `${money(positionValue)} notional against ${money(capitalN)} of stated capital. Check margin and leverage separately.`
          : 'No position is sized yet.',
    },
  ];

  const failures = checks.filter((c) => c.status === 'fail');
  const warnings = checks.filter((c) => c.status === 'warn');
  const verdict: 'PASS' | 'CAUTION' | 'BLOCK' = failures.length ? 'BLOCK' : warnings.length ? 'CAUTION' : 'PASS';

  const verdictMeta = {
    PASS: { icon: CheckCircle2, label: 'Within your rules', color: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200', rail: 'bg-teal-500' },
    CAUTION: { icon: AlertTriangle, label: 'Edge case — slow down', color: 'text-rust-700', bg: 'bg-rust-50', border: 'border-rust-200', rail: 'bg-rust-500' },
    BLOCK: { icon: XCircle, label: 'Outside your rules', color: 'text-loss', bg: 'bg-loss-soft', border: 'border-loss/20', rail: 'bg-loss' },
  }[verdict];
  const VerdictIcon = verdictMeta.icon;

  const copyPlan = async () => {
    const text = [
      `Viraam trade plan — ${profile.name}`,
      `${direction} ${instrument} @ ${entry}, stop ${stop}, target ${target}`,
      `Units: ${units} (lot ${lot})`,
      `Risk: ${money(plannedRisk)} (${pct(actualRiskPct, 2)} of capital)`,
      `Planned R:R: ${rr.toFixed(2)}`,
      `Verdict: ${verdict}`,
      `Rules: ${checks.map((c) => `${c.status.toUpperCase()} ${c.label}`).join(' | ')}`,
      'Generated locally. Not investment advice; no order has been placed.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const reset = () => {
    setDirection('Long');
    setEntry('24850');
    setStop('24790');
    setTarget('24980');
    setCapital(String(rules.capital));
    setRiskPct(String(rules.riskPerTradePct));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Before the click</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Would this trade survive your own rules?</h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-ink-500">
            Enter the plan. Viraam sizes the position, prices the risk and checks your stored guardrails. It does not see live prices and cannot block an order.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="teal"><ShieldCheck className="h-3 w-3" /> No order placed</Badge>
          <Link to="/app/settings" className="text-[11px] font-semibold text-rust-700 hover:text-rust-800">Edit rules →</Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.08fr_0.92fr]">
        <Card className="p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Instrument / lot" className="sm:col-span-2">
              <select className="select" value={instrument} onChange={(e) => setInstrument(e.target.value)}>
                {INSTRUMENTS.map((i) => <option key={i.label}>{i.label}</option>)}
              </select>
            </Field>
            <Field label="Direction">
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-paper-line bg-paper-soft p-1">
                {(['Long', 'Short'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDirection(d)}
                    className={cn('rounded-lg py-2 text-xs font-semibold transition', direction === d ? d === 'Long' ? 'bg-teal-500 text-on-accent' : 'bg-loss text-paper' : 'text-ink-500 hover:text-ink-900')}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Lot size" hint="auto from instrument">
              <input className="input mono bg-paper-soft" value={lot} readOnly aria-readonly />
            </Field>
            <Field label="Entry price" hint="₹">
              <input className="input mono" type="number" step="0.05" value={entry} onChange={(e) => setEntry(e.target.value)} />
            </Field>
            <Field label="Stop (invalidation)" hint="₹">
              <input className="input mono" type="number" step="0.05" value={stop} onChange={(e) => setStop(e.target.value)} />
            </Field>
            <Field label="Target" hint="₹">
              <input className="input mono" type="number" step="0.05" value={target} onChange={(e) => setTarget(e.target.value)} />
            </Field>
            <Field label="Trading capital" hint="₹">
              <input className="input mono" type="number" step="10000" value={capital} onChange={(e) => setCapital(e.target.value)} />
            </Field>
            <Field label="Risk per trade" hint="% of capital">
              <input className="input mono" type="number" step="0.1" min="0.1" max="10" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} />
            </Field>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { l: 'Units', v: num(units) },
              { l: 'Rupee risk', v: money(plannedRisk) },
              { l: 'Planned R:R', v: `${rr.toFixed(2)}R` },
              { l: 'Risk %', v: pct(actualRiskPct, 2) },
            ].map((x) => (
              <div key={x.l} className="rounded-xl bg-paper-soft p-3">
                <div className="text-[9px] uppercase tracking-[0.1em] text-ink-500">{x.l}</div>
                <div className="mono mt-1 text-sm font-semibold text-ink-900">{x.v}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-paper-line bg-paper-soft/60 p-3 text-[10px] leading-5 text-ink-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
            <span>
              Position size is rounded down to whole lots. The 5× notional check is a sanity flag, not a margin calculation. Options and futures have separate margin and expiry risks.
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary !py-2 text-xs" onClick={copyPlan}><Clipboard className="h-3.5 w-3.5" /> {copied ? 'Copied plan' : 'Copy plan'}</button>
            <button type="button" className="btn-ghost !py-2 text-xs" onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Reset</button>
            <Link to="/app/journal" className="btn-quiet !py-2 text-xs">Open journal</Link>
          </div>
        </Card>

        <div className="space-y-4">
          <div className={cn('overflow-hidden rounded-2xl border shadow-card', verdictMeta.border, verdictMeta.bg)}>
            <div className={cn('h-1.5 w-full', verdictMeta.rail)} />
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={cn('grid h-11 w-11 place-items-center rounded-xl bg-paper-card/80', verdictMeta.color)}>
                    <VerdictIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className={cn('font-display text-2xl font-semibold tracking-[-0.035em]', verdictMeta.color)}>{verdict}</div>
                    <div className="text-[10px] text-ink-500">{verdictMeta.label}</div>
                  </div>
                </div>
                <InfoTip text="Verdicts are computed only from the rules and session data stored in this browser. They are not regulatory or investment advice." />
              </div>
              <div className="mt-5">
                <KeyValue label="Position size" value={`${num(units)} units · ${lot}-lot`} />
                <KeyValue label="Position value" value={money(positionValue)} />
                <KeyValue label="Planned risk" value={`${money(plannedRisk)} · ${pct(actualRiskPct, 2)}`} />
                {units > 0 && validPrices && (() => {
                  const today = new Date().toISOString().slice(0, 10);
                  const atStop = roundTripCharges(inst.segment, entryN, stopN, units, direction, today);
                  const atTarget = roundTripCharges(inst.segment, entryN, targetN, units, direction, today);
                  const reward = Math.abs(targetN - entryN) * units;
                  return (
                    <>
                      <KeyValue label="Charges if stopped" value={`${money(atStop.total, true)} → risk incl. charges ${money(plannedRisk + atStop.total)}`} />
                      <KeyValue label="Charges at target" value={`${money(atTarget.total, true)} · ${pct(reward > 0 ? (atTarget.total / reward) * 100 : 0, 1)} of reward`} />
                    </>
                  );
                })()}
                <KeyValue label="Reward / risk" value={`${rr.toFixed(2)} : 1`} />
                <KeyValue label="Session context" value={`${dateShort(sessionDay)} · ${money(sessionNet)} day P&L`} />
              </div>
              {verdict !== 'PASS' && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn-line bg-warn-soft p-3 text-[12px] text-warn">
                  <span>This plan breaks {verdict === 'BLOCK' ? 'a rule' : 'a guideline'}. A short pause beats an impulsive entry.</span>
                  <StartPauseButton reason={`Risk check ${verdict.toLowerCase()}`} label="Pause 10 min" />
                </div>
              )}
              <p className="mt-4 text-[11px] leading-5 text-ink-600">
                {verdict === 'PASS'
                  ? 'The plan fits your stated guardrails. That does not make it a good trade — only a rule-consistent one.'
                  : verdict === 'CAUTION'
                    ? 'One or more checks sit at the edge of your rules. The market does not care about your intent; reduce size or wait.'
                    : 'Do not take this plan at this size. Fix the failed checks first, then re-run the calculation.'}
              </p>
            </div>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="h3 text-base">Rule checklist</h3>
              <span className="text-[10px] text-ink-500">{checks.filter((c) => c.status === 'pass').length}/{checks.length} pass</span>
            </div>
            <div className="space-y-2.5">
              {checks.map((c) => (
                <div key={c.label} className="flex items-start gap-2.5">
                  <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full', c.status === 'pass' ? 'bg-teal-100 text-teal-700' : c.status === 'warn' ? 'bg-rust-100 text-rust-700' : 'bg-loss-soft text-loss')}>
                    {c.status === 'pass' ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : c.status === 'warn' ? <AlertTriangle className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-ink-800">{c.label}</span>
                      <span className={cn('text-[8px] font-semibold uppercase tracking-wider', c.status === 'pass' ? 'text-teal-600' : c.status === 'warn' ? 'text-rust-600' : 'text-loss')}>{c.status}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-[1.55] text-ink-500">{c.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="rounded-2xl border border-paper-line bg-paper-soft p-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Session source</div>
                <p className="mt-1 text-[10px] leading-5 text-ink-500">
                  {hasToday
                    ? 'Today’s journal entries are used for the daily-loss and trade-count checks.'
                    : `No trades are logged today, so the latest active day (${dateShort(sessionDay)}) is used as the session context. This is a demo behaviour, not a live risk feed.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
