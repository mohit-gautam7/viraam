import { lazy, useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Copy, Download, FlaskConical, Info, Pencil, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useAnalytics } from '../hooks/useAnalytics';
import { blockBootstrap, NO_CHANGE, riskSurface, simulateWhatIf, SKIP_LABELS, type WhatIfRules } from '../lib/whatIf';
import { compactMoney, money, num, pct, signedMoney } from '../lib/format';
import { cn } from '../lib/cn';
import { makeId, useStore } from '../store/useStore';
import { Badge, Card, EmptyState, InfoTip, Segmented } from '../components/ui';
import { Safe3D } from '../components/Safe3D';
import { AssumptionModel } from './ScenarioAssumptions';
import type { Rules } from '../lib/types';

const RiskSurface3D = lazy(() => import('../components/RiskSurface3D'));

type Tab = 'whatif' | 'bootstrap' | 'surface' | 'assumptions';

const axis = { fontSize: 10, fill: 'rgb(var(--ink-500))' };
const grid = 'rgb(var(--paper-line))';
const tipStyle = { background: 'rgb(var(--paper-card))', border: '1px solid rgb(var(--paper-line))', borderRadius: 12, fontSize: 11, color: 'rgb(var(--ink-800))' };

function download(name: string, text: string, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function scenarioPresets(rules: Rules): { id: string; name: string; rules: WhatIfRules; note: string }[] {
  return [
    { id: 'none', name: 'As traded', rules: NO_CHANGE, note: 'Your actual journal, unchanged.' },
    {
      id: 'mine',
      name: 'My saved rules',
      note: 'Trade cap, daily loss limit, loss streak, risk cap and hours from Settings.',
      rules: {
        ...NO_CHANGE,
        maxTradesPerDay: rules.maxTradesPerDay,
        dailyLossCapPct: rules.dailyLossLimitPct,
        maxConsecutiveLosses: rules.maxConsecutiveLosses,
        riskCapPct: rules.riskPerTradePct,
        windowStart: rules.windowStart,
        windowEnd: rules.windowEnd,
      },
    },
    { id: 'strict', name: 'Strict session', note: '2 trades a day, 1.5% loss cap, 30-minute cooldown after a loss.', rules: { ...NO_CHANGE, maxTradesPerDay: 2, dailyLossCapPct: 1.5, cooldownMin: 30 } },
    { id: 'cooldown', name: 'Cooldown only', note: 'Wait 20 minutes after any losing exit.', rules: { ...NO_CHANGE, cooldownMin: 20 } },
    { id: 'stress', name: 'Cost stress', note: 'Charges × 1.5 plus ₹25 slippage per trade.', rules: { ...NO_CHANGE, costMultiplier: 1.5, slippagePerTrade: 25 } },
  ];
}

function Knob({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step,
  format,
  nullable = true,
}: {
  label: string;
  hint: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  nullable?: boolean;
}) {
  const on = value != null;
  const v = value ?? min;
  return (
    <div className={cn('rounded-xl border p-3 transition-colors duration-200', on ? 'border-rust-300/50 bg-rust-50/40' : 'border-paper-line bg-paper-soft/40')}>
      <div className="flex items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-800">
          {nullable && (
            <input type="checkbox" className="h-3.5 w-3.5 accent-[rgb(var(--rust-500))]" checked={on} onChange={(e) => onChange(e.target.checked ? v : null)} />
          )}
          {label}
        </label>
        <span className={cn('mono text-xs font-semibold', on ? 'text-rust-700' : 'text-ink-400')}>{on ? format(v) : 'off'}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        disabled={!on}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-deep accent-[rgb(var(--rust-500))] disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={label}
      />
      <div className="mt-1 text-[10px] leading-4 text-ink-500">{hint}</div>
    </div>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'gain' | 'loss' | 'warn' }) {
  return (
    <div className="rounded-xl border border-paper-line bg-paper-soft/50 p-3.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{label}</div>
      <div className={cn('mono mt-1.5 text-lg font-semibold', tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : tone === 'warn' ? 'text-warn' : 'text-ink-900')}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] leading-4 text-ink-500">{sub}</div>}
    </div>
  );
}

function WhatIfPanel() {
  const { analytics, rules } = useAnalytics();
  const scenarios = useStore((s) => s.scenarios);
  const saveScenario = useStore((s) => s.saveScenario);
  const deleteScenario = useStore((s) => s.deleteScenario);
  const presetList = useMemo(() => scenarioPresets(rules), [rules]);
  const [w, setW] = useState<WhatIfRules>(presetList[2].rules);
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const deferred = useDeferredValue(w);
  const result = useMemo(() => simulateWhatIf(analytics.all, rules.capital, deferred), [analytics.all, rules.capital, deferred]);
  const s = result.summary;
  const set = (patch: Partial<WhatIfRules>) => setW((x) => ({ ...x, ...patch }));
  const diffs = result.rows.filter((r) => r.action !== 'kept');
  const compare = useMemo(
    () =>
      [{ id: 'current', name: 'Current (unsaved)', rules: w }, ...presetList.slice(0, 3).map((p) => ({ id: p.id, name: p.name, rules: p.rules })), ...scenarios].map((sc) => ({
        ...sc,
        r: simulateWhatIf(analytics.all, rules.capital, sc.rules).summary,
      })),
    [analytics.all, rules.capital, w, presetList, scenarios],
  );

  const exportCsv = () => {
    const head = 'id,date,symbol,action,reason,original_net,hypothetical_net,scale';
    const lines = result.rows.map((r) => [r.id, r.date, `"${r.symbol}"`, r.action, r.reason ?? '', r.originalNet.toFixed(2), r.newNet.toFixed(2), r.scale.toFixed(3)].join(','));
    download('viraam-whatif.csv', [head, ...lines].join('\n'), 'text/csv');
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[360px,1fr]">
      <Card className="h-fit p-5">
        <div className="flex items-center justify-between">
          <h3 className="h3">Rules to replay</h3>
          <button type="button" className="btn-quiet !px-2 !py-1 text-[11px]" onClick={() => setW(NO_CHANGE)}>
            <RotateCcw className="h-3 w-3" /> Clear
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Scenario presets">
          {presetList.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.note}
              onClick={() => setW(p.rules)}
              aria-pressed={JSON.stringify(w) === JSON.stringify(p.rules)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                JSON.stringify(w) === JSON.stringify(p.rules) ? 'border-rust-400 bg-rust-50 text-rust-700' : 'border-paper-line text-ink-600 hover:border-ink-500',
              )}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-2.5">
          <Knob label="Daily trade limit" hint="Skip every trade after this many in a day." value={w.maxTradesPerDay} onChange={(v) => set({ maxTradesPerDay: v })} min={1} max={10} step={1} format={(v) => `${v} / day`} />
          <Knob label="Daily loss cap" hint="Stop for the day once kept net ≤ −cap × capital." value={w.dailyLossCapPct} onChange={(v) => set({ dailyLossCapPct: v })} min={0.5} max={5} step={0.25} format={(v) => `${v}% · ${compactMoney((rules.capital * v) / 100)}`} />
          <Knob label="Cooldown after a loss" hint="Skip entries within N minutes of a losing exit." value={w.cooldownMin} onChange={(v) => set({ cooldownMin: v })} min={5} max={120} step={5} format={(v) => `${v} min`} />
          <Knob label="Stop after consecutive losses" hint="End the day after N losing trades in a row." value={w.maxConsecutiveLosses} onChange={(v) => set({ maxConsecutiveLosses: v })} min={1} max={6} step={1} format={(v) => `${v} losses`} />
          <Knob label="Risk cap per trade" hint="Resize trades whose planned risk exceeds this; P&L and charges scale linearly." value={w.riskCapPct} onChange={(v) => set({ riskCapPct: v })} min={0.25} max={3} step={0.25} format={(v) => `${v}% · ${compactMoney((rules.capital * v) / 100)}`} />
          <div className={cn('rounded-xl border p-3', w.windowStart ? 'border-rust-300/50 bg-rust-50/40' : 'border-paper-line bg-paper-soft/40')}>
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-800">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-[rgb(var(--rust-500))]"
                checked={w.windowStart != null}
                onChange={(e) => set(e.target.checked ? { windowStart: rules.windowStart, windowEnd: rules.windowEnd } : { windowStart: null, windowEnd: null })}
              />
              Trading hours
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input type="time" className="input !py-1.5 text-xs" value={w.windowStart ?? rules.windowStart} disabled={w.windowStart == null} onChange={(e) => set({ windowStart: e.target.value || null })} aria-label="Window start" />
              <span className="text-ink-400">–</span>
              <input type="time" className="input !py-1.5 text-xs" value={w.windowEnd ?? rules.windowEnd} disabled={w.windowStart == null} onChange={(e) => set({ windowEnd: e.target.value || null })} aria-label="Window end" />
            </div>
          </div>
          <div className="pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">Stress</div>
          <Knob label="Charges multiplier" hint="Multiply recorded charges (e.g. a higher STT regime)." value={w.costMultiplier} onChange={(v) => set({ costMultiplier: v ?? 1 })} min={1} max={3} step={0.1} format={(v) => `${v.toFixed(1)}×`} nullable={false} />
          <Knob label="Slippage per trade" hint="Extra ₹ lost on every kept trade." value={w.slippagePerTrade} onChange={(v) => set({ slippagePerTrade: v ?? 0 })} min={0} max={300} step={5} format={(v) => money(v)} nullable={false} />
        </div>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = name.trim().slice(0, 40);
            if (!n) return;
            saveScenario({ id: makeId('scn'), name: n, rules: w });
            setName('');
          }}
        >
          <input className="input !py-2 text-xs" placeholder="Name this scenario" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Scenario name" />
          <button type="submit" className="btn-primary !px-3 !py-2 text-xs" disabled={!name.trim()}>
            <Save className="h-3.5 w-3.5" /> Save
          </button>
        </form>
      </Card>

      <div className="min-w-0 space-y-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="h3">Original vs. rule-filtered path</h3>
              <p className="mt-1 text-xs text-ink-500">Cumulative net P&amp;L after charges, trade by trade · {analytics.all.length} trades replayed chronologically</p>
            </div>
            <button type="button" className="btn-ghost !py-1.5 text-[11px]" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> Trade-level CSV
            </button>
          </div>
          <div className="mt-4 h-[280px]" role="img" aria-label={`Equity path: as traded ends at ${money(s.originalNet)}, with these rules ${money(s.newNet)}`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={result.curve} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 5" vertical={false} stroke={grid} />
                <XAxis dataKey="i" tick={axis} tickLine={false} axisLine={false} minTickGap={30} />
                <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => compactMoney(v)} width={64} />
                <RTooltip contentStyle={tipStyle} labelFormatter={(i) => `Trade #${i} · ${result.curve[Number(i) - 1]?.date ?? ''}`} formatter={(v, n) => [money(Number(v)), String(n)]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="original" name="As traded" stroke="rgb(var(--loss))" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="hypothetical" name="With these rules" stroke="rgb(var(--rust-500))" strokeWidth={2.2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <Kpi label="Net P&L" value={signedMoney(s.newNet)} sub={`as traded ${signedMoney(s.originalNet)}`} tone={s.newNet >= 0 ? 'gain' : 'loss'} />
            <Kpi label="Difference" value={signedMoney(s.delta)} sub="mechanical, not causal" tone={s.delta >= 0 ? 'gain' : 'loss'} />
            <Kpi label="Max drawdown" value={pct(s.newMaxDDPct)} sub={`as traded ${pct(s.originalMaxDDPct)} · ${money(-s.originalMaxDD)} → ${money(-s.newMaxDD)}`} />
            <Kpi label="Charges paid" value={money(s.newCosts)} sub={`as traded ${money(s.originalCosts)}`} />
            <Kpi label="Skipped trades" value={num(s.skipped)} sub={`${s.kept} kept · ${s.resized} resized`} />
            <Kpi label="Avoided losers" value={num(s.avoidedLosers)} sub={`${money(s.avoidedLoss)} of losses not taken`} tone="gain" />
            <Kpi label="Missed winners" value={num(s.missedWinners)} sub={`${money(s.missedProfit)} of profit forgone`} tone="loss" />
            <Kpi
              label="Rules triggered"
              value={num(Object.values(s.triggered).reduce((a, b) => a + b, 0))}
              sub={Object.entries(s.triggered).map(([k, v]) => `${SKIP_LABELS[k as keyof typeof SKIP_LABELS]} ${v}`).join(' · ') || 'none'}
            />
          </div>
          <div className="mt-4 flex gap-2 rounded-xl border border-warn-line bg-warn-soft p-3 text-[11px] leading-5 text-warn">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              Mechanical historical filter: it removes or resizes recorded trades and keeps the rest unchanged. It does not know what you would have done instead, so it is not proof that the rules would have produced this result. Resizing scales P&amp;L and charges linearly. No market data or forecast is used.
            </p>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="h3">Trade-level differences</h3>
          <p className="mt-1 text-xs text-ink-500">{diffs.length} trades changed. Inspect them before drawing conclusions.</p>
          {diffs.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">No trade is affected by these rules.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[11px]">
                <thead className="text-[10px] uppercase tracking-[0.08em] text-ink-500">
                  <tr className="border-b border-paper-line">
                    <th className="py-2 pr-3 font-semibold">Trade</th>
                    <th className="py-2 pr-3 font-semibold">When</th>
                    <th className="py-2 pr-3 font-semibold">Action</th>
                    <th className="py-2 pr-3 text-right font-semibold">As traded</th>
                    <th className="py-2 text-right font-semibold">Hypothetical</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAll ? diffs : diffs.slice(0, 10)).map((r) => (
                    <tr key={r.id} className="border-b border-paper-line/60 last:border-0">
                      <td className="py-2 pr-3">
                        <span className="mono text-ink-500">{r.id}</span> <span className="font-medium text-ink-800">{r.symbol}</span>
                      </td>
                      <td className="mono py-2 pr-3 text-ink-500">{r.date.replace('T', ' ')}</td>
                      <td className="py-2 pr-3">
                        <Badge tone={r.action === 'skipped' ? (r.originalNet < 0 ? 'gain' : 'loss') : 'warn'}>{r.reason ? SKIP_LABELS[r.reason] : r.action}</Badge>
                      </td>
                      <td className={cn('mono py-2 pr-3 text-right', r.originalNet >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(r.originalNet)}</td>
                      <td className="mono py-2 text-right text-ink-800">{r.action === 'skipped' ? '—' : signedMoney(r.newNet)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {diffs.length > 10 && (
                <button type="button" className="btn-quiet mt-2 text-[11px]" onClick={() => setShowAll((x) => !x)}>
                  {showAll ? 'Show fewer' : `Show all ${diffs.length}`}
                </button>
              )}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="h3">Compare scenarios</h3>
            {scenarios.length > 0 && (
              <button type="button" className="btn-ghost !py-1.5 text-[11px]" onClick={() => download('viraam-scenarios.json', JSON.stringify(scenarios, null, 2), 'application/json')}>
                <Download className="h-3.5 w-3.5" /> Export saved
              </button>
            )}
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[11px]">
              <thead className="text-[10px] uppercase tracking-[0.08em] text-ink-500">
                <tr className="border-b border-paper-line">
                  <th className="py-2 pr-3 font-semibold">Scenario</th>
                  <th className="py-2 pr-3 text-right font-semibold">Net</th>
                  <th className="py-2 pr-3 text-right font-semibold">Max DD</th>
                  <th className="py-2 pr-3 text-right font-semibold">Skipped</th>
                  <th className="py-2 pr-3 text-right font-semibold">Avoided / missed</th>
                  <th className="relative py-2 text-right font-semibold"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {compare.map((c) => {
                  const saved = scenarios.find((x) => x.id === c.id);
                  return (
                    <tr key={c.id} className="border-b border-paper-line/60 last:border-0">
                      <td className="py-2 pr-3 font-medium text-ink-800">
                        {renaming === c.id && saved ? (
                          <input
                            className="input !py-1 text-[11px]"
                            defaultValue={saved.name}
                            autoFocus
                            maxLength={40}
                            aria-label="Rename scenario"
                            onBlur={(e) => {
                              saveScenario({ ...saved, name: e.target.value.trim() || saved.name });
                              setRenaming(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                              if (e.key === 'Escape') setRenaming(null);
                            }}
                          />
                        ) : (
                          <button type="button" className="text-left hover:text-rust-600" onClick={() => setW(c.rules)} title="Load into the editor">
                            {c.name}
                          </button>
                        )}
                      </td>
                      <td className={cn('mono py-2 pr-3 text-right', c.r.newNet >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(c.r.newNet)}</td>
                      <td className="mono py-2 pr-3 text-right text-ink-700">{pct(c.r.newMaxDDPct)}</td>
                      <td className="mono py-2 pr-3 text-right text-ink-700">{c.r.skipped}</td>
                      <td className="mono py-2 pr-3 text-right text-ink-700">
                        {c.r.avoidedLosers} / {c.r.missedWinners}
                      </td>
                      <td className="py-2 text-right">
                        {saved && (
                          <span className="inline-flex gap-1">
                            <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-paper-deep" aria-label={`Rename ${saved.name}`} onClick={() => setRenaming(saved.id)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-paper-deep" aria-label={`Duplicate ${saved.name}`} onClick={() => saveScenario({ ...saved, id: makeId('scn'), name: `${saved.name} (copy)`.slice(0, 40) })}>
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-loss-soft hover:text-loss" aria-label={`Delete ${saved.name}`} onClick={() => deleteScenario(saved.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function BootstrapPanel() {
  const { analytics, rules } = useAnalytics();
  const [source, setSource] = useState<'traded' | 'strict'>('traded');
  const [o, setO] = useState({ capital: rules.capital, horizon: 250, paths: 1000, blockLength: 5, volatility: 1, lossShock: 0, ddThresholdPct: 15 });
  const deferred = useDeferredValue(o);
  const results = useMemo(() => {
    if (source === 'traded') return analytics.all.map((t) => t.net);
    return simulateWhatIf(analytics.all, rules.capital, scenarioPresets(rules)[2].rules).rows.filter((r) => r.action !== 'skipped').map((r) => r.newNet);
  }, [analytics.all, rules, source]);
  const r = useMemo(() => blockBootstrap(results, { ...deferred, seed: 20261128 }), [results, deferred]);
  const fan = r ? r.steps.map((i) => ({ i, band: [r.p10[i], r.p90[i]] as [number, number], p50: r.p50[i] })) : [];
  const set = (patch: Partial<typeof o>) => setO((x) => ({ ...x, ...patch }));

  if (!r) return <EmptyState icon={FlaskConical} title="Need at least 10 trades" body="The bootstrap resamples your own trade results, so it needs a journal to start from." />;

  const slider = (label: string, key: keyof typeof o, min: number, max: number, step: number, fmt: (v: number) => string, hint: string) => (
    <Knob label={label} hint={hint} value={o[key]} onChange={(v) => set({ [key]: v ?? min } as Partial<typeof o>)} min={min} max={max} step={step} format={fmt} nullable={false} />
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[360px,1fr]">
      <Card className="h-fit space-y-2.5 p-5">
        <h3 className="h3">Resampling settings</h3>
        <Segmented value={source} onChange={setSource} options={[{ value: 'traded', label: 'Trades as taken' }, { value: 'strict', label: 'After strict rules' }]} />
        {slider('Starting capital', 'capital', 100000, 5000000, 50000, (v) => compactMoney(v), 'Equity each path starts from.')}
        {slider('Horizon', 'horizon', 50, 500, 10, (v) => `${v} trades`, 'Number of future trades per path.')}
        {slider('Paths', 'paths', 200, 3000, 100, (v) => num(v), 'More paths = smoother percentiles, slower.')}
        {slider('Block length', 'blockLength', 1, 20, 1, (v) => `${v} trades`, 'Consecutive trades resampled together to keep streaks.')}
        <div className="pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">Stress tests</div>
        {slider('Volatility', 'volatility', 0.5, 2.5, 0.1, (v) => `${v.toFixed(1)}×`, 'Scale each result’s distance from your average.')}
        {slider('Loss shock', 'lossShock', 0, 12, 1, (v) => `${v} losses`, 'Start every path with N average losses in a row.')}
        {slider('Drawdown threshold', 'ddThresholdPct', 5, 50, 1, (v) => `${v}%`, 'Report the chance a path ever falls this far from its peak.')}
      </Card>
      <div className="min-w-0 space-y-5">
        <Card className="p-5">
          <h3 className="h3">Range of equity paths</h3>
          <p className="mt-1 text-xs text-ink-500">
            {num(o.paths)} block-bootstrap paths from your {r.n} trade results · band = 10th–90th percentile · line = median · seed 20261128
          </p>
          <div className="mt-4 h-[280px]" role="img" aria-label={`Median final equity ${compactMoney(r.finalP50)}, 10th percentile ${compactMoney(r.finalP10)}, 90th percentile ${compactMoney(r.finalP90)}`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={fan} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 5" vertical={false} stroke={grid} />
                <XAxis dataKey="i" tick={axis} tickLine={false} axisLine={false} minTickGap={30} />
                <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => compactMoney(v)} width={64} domain={['auto', 'auto']} />
                <RTooltip
                  contentStyle={tipStyle}
                  labelFormatter={(i) => `After ${i} trades`}
                  formatter={(v, n) => (Array.isArray(v) ? [`${money(Number(v[0]))} – ${money(Number(v[1]))}`, '10th–90th'] : [money(Number(v)), String(n)])}
                />
                <Area type="monotone" dataKey="band" stroke="none" fill="rgb(var(--rust-500))" fillOpacity={0.16} isAnimationActive={false} />
                <Line type="monotone" dataKey="p50" name="Median" stroke="rgb(var(--rust-500))" strokeWidth={2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <Kpi label="Median final equity" value={compactMoney(r.finalP50)} sub={`10th ${compactMoney(r.finalP10)} · 90th ${compactMoney(r.finalP90)}`} />
            <Kpi label="Paths ending below start" value={pct(r.probLoss, 0)} tone={r.probLoss > 30 ? 'loss' : undefined} />
            <Kpi label={`Paths crossing ${o.ddThresholdPct}% DD`} value={pct(r.probCrossDD, 0)} tone={r.probCrossDD > 30 ? 'loss' : 'warn'} />
            <Kpi label="Max drawdown" value={`${pct(r.ddP50, 1)} median`} sub={`90th percentile ${pct(r.ddP90, 1)}`} />
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="h3">Distribution of maximum drawdown</h3>
          <div className="mt-3 h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={r.ddHistogram} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 5" vertical={false} stroke={grid} />
                <XAxis dataKey="bucket" tick={axis} tickLine={false} axisLine={false} />
                <YAxis tick={axis} tickLine={false} axisLine={false} width={40} />
                <RTooltip contentStyle={tipStyle} formatter={(v) => [`${v} paths`, 'Count']} />
                <Bar dataKey="count" fill="rgb(var(--teal-500))" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-ink-500">
            The bootstrap assumes past trade results are representative of future ones. It cannot see regime changes or liquidity, and your behaviour may change. Treat the band as a range of plausible outcomes from your own history, not a forecast.
          </p>
        </Card>
      </div>
    </div>
  );
}

const RISKS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const VOLS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];

function SurfacePanel() {
  const { analytics, rules } = useAnalytics();
  const rs = useMemo(() => analytics.all.map((t) => t.r).filter(Number.isFinite), [analytics.all]);
  const z = useMemo(() => riskSurface(rs, { risks: RISKS, vols: VOLS, horizon: 250, paths: 120, seed: 7 }), [rs]);
  if (z.length === 0) return <EmptyState icon={FlaskConical} title="Need at least 10 trades" body="The surface is built from your own R-multiples." />;
  const table = (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-center text-[10px]">
        <caption className="mb-2 text-left text-[11px] text-ink-500">Median max drawdown (%) by risk per trade (columns, % of equity) and volatility multiplier (rows)</caption>
        <thead>
          <tr>
            <th scope="col" className="p-1 text-ink-500">vol × / risk %</th>
            {RISKS.map((r) => (
              <th key={r} scope="col" className="mono p-1 text-ink-500">{r}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {VOLS.map((v, j) => (
            <tr key={v}>
              <th scope="row" className="mono p-1 text-ink-500">{v}</th>
              {RISKS.map((r, i) => {
                const val = z[j][i];
                return (
                  <td key={r} className="mono p-1">
                    <span className="block rounded px-1 py-0.5 text-ink-900" style={{ background: `rgb(var(--loss) / ${Math.min(0.7, val / 70)})` }}>{val.toFixed(0)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <div className="space-y-5">
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-0">
          <div>
            <h3 className="h3">Risk surface from your own trades</h3>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-500">
              Height and colour = median maximum drawdown over 250 future trades (120 resampled paths per point) when every trade risks the given % of current equity, with your R-multiples scaled around their mean by the volatility multiplier. Drag to rotate, scroll to zoom, hover for values. The glowing point is your current setting ({rules.riskPerTradePct}% · 1×).
            </p>
          </div>
          <Badge tone="teal">{rs.length} R-multiples</Badge>
        </div>
        <Safe3D className="h-[420px] w-full" fallback={<div className="p-5">{table}</div>}>
          {() => <RiskSurface3D risks={RISKS} vols={VOLS} z={z} current={{ risk: rules.riskPerTradePct, vol: 1 }} />}
        </Safe3D>
      </Card>
      <Card className="p-5">
        <h3 className="h3">Same data as a table</h3>
        <div className="mt-3">{table}</div>
        <p className="mt-3 text-[11px] leading-5 text-ink-500">
          Illustrative model, not a validated forecast. Inputs: your R-multiples (net P&amp;L ÷ planned risk), compounding on equity, charges already inside each trade’s net result. Units: drawdown in % of peak equity.
        </p>
      </Card>
    </div>
  );
}

export default function ScenarioLab() {
  const { analytics } = useAnalytics();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = raw === 'bootstrap' || raw === 'surface' || raw === 'assumptions' ? raw : 'whatif';
  const setTab = (t: Tab) =>
    setParams(
      (p) => {
        p.set('tab', t);
        return p;
      },
      { replace: true },
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Scenario Lab</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Replay your own trades under better rules.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            Every control drives a calculation on your journal. Compare what happened with what a rule would have filtered, then see the range of paths your own results allow.{' '}
            <InfoTip text="Nothing here predicts prices or guarantees outcomes. Historical filtering is mechanical; bootstrap and the surface resample your own past results." />
          </p>
        </div>
        <div className="max-w-full overflow-x-auto no-scrollbar">
          <Segmented
            size="md"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'whatif', label: 'Historical what-if' },
              { value: 'bootstrap', label: 'Monte Carlo' },
              { value: 'surface', label: '3D risk surface' },
              { value: 'assumptions', label: 'Assumption model' },
            ]}
          />
        </div>
      </div>
      {analytics.all.length === 0 && tab !== 'assumptions' ? (
        <EmptyState icon={FlaskConical} title="No trades yet" body="Load the demo or import a CSV. The assumption model works without a journal." />
      ) : tab === 'whatif' ? (
        <WhatIfPanel />
      ) : tab === 'bootstrap' ? (
        <BootstrapPanel />
      ) : tab === 'surface' ? (
        <SurfacePanel />
      ) : (
        <AssumptionModel />
      )}
    </div>
  );
}
