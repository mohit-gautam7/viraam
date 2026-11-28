import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, ChevronLeft, ChevronRight, Download, RotateCcw } from 'lucide-react';
import { useAnalytics } from '../hooks/useAnalytics';
import { computeAnalytics } from '../lib/analytics';
import { applyFilters, breakdown, calendarMonth, HOLD_BUCKETS, holdBucket, rDistribution, WEEKDAYS, weekdayOf, type Breakdown, type ReportFilters } from '../lib/reports';
import { toCsv } from '../lib/import';
import { compactMoney, money, pct, profitFactorText, rMultiple, signedMoney } from '../lib/format';
import { cn } from '../lib/cn';
import { SEGMENTS, SETUPS } from '../lib/types';
import { Card, EmptyState, Segmented } from '../components/ui';

const axis = { fontSize: 10, fill: 'rgb(var(--ink-500))' };
const tipStyle = { background: 'rgb(var(--paper-card))', border: '1px solid rgb(var(--paper-line))', borderRadius: 12, fontSize: 11, color: 'rgb(var(--ink-800))' };

type Dim = 'symbol' | 'setup' | 'segment' | 'direction' | 'weekday' | 'hour' | 'hold' | 'tag' | 'emotion';
const DIMS: { value: Dim; label: string }[] = [
  { value: 'symbol', label: 'Instrument' },
  { value: 'setup', label: 'Setup' },
  { value: 'segment', label: 'Segment' },
  { value: 'direction', label: 'Long / short' },
  { value: 'weekday', label: 'Weekday' },
  { value: 'hour', label: 'Hour' },
  { value: 'hold', label: 'Holding time' },
  { value: 'tag', label: 'Tags' },
  { value: 'emotion', label: 'Emotion' },
];

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Kpi({ label, value, tone, sub }: { label: string; value: string; tone?: 'gain' | 'loss'; sub?: string }) {
  return (
    <div className="rounded-xl border border-paper-line bg-paper-card p-3.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{label}</div>
      <div className={cn('mono mt-1.5 whitespace-nowrap text-base font-semibold 2xl:text-lg', tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : 'text-ink-900')}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-ink-500">{sub}</div>}
    </div>
  );
}

function BreakdownTable({ rows }: { rows: Breakdown[] }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-[12px]">
        <thead className="text-[10px] uppercase tracking-[0.08em] text-ink-500">
          <tr className="border-b border-paper-line">
            <th scope="col" className="py-2 pr-3 font-semibold">Group</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Trades</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Win rate</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Avg win / loss</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Profit factor</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Avg R</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Charges</th>
            <th scope="col" className="w-[220px] py-2 text-right font-semibold">Net P&amp;L</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-paper-line/60 last:border-0">
              <th scope="row" className="max-w-[220px] truncate py-2 pr-3 font-medium text-ink-800">{r.key}</th>
              <td className="mono py-2 pr-3 text-right text-ink-700">{r.trades}</td>
              <td className="mono py-2 pr-3 text-right text-ink-700">{pct(r.winRate, 0)}</td>
              <td className="mono py-2 pr-3 text-right text-ink-700">{compactMoney(r.avgWin)} / {compactMoney(r.avgLoss)}</td>
              <td className="mono py-2 pr-3 text-right text-ink-700">{profitFactorText(r.profitFactor)}</td>
              <td className="mono py-2 pr-3 text-right text-ink-700">{rMultiple(r.avgR)}</td>
              <td className="mono py-2 pr-3 text-right text-ink-500">{compactMoney(r.costs)}</td>
              <td className="py-2">
                <div className="flex items-center justify-end gap-2">
                  <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-paper-deep sm:block">
                    <span className={cn('block h-full rounded-full', r.net >= 0 ? 'bg-gain' : 'bg-loss')} style={{ width: `${(Math.abs(r.net) / max) * 100}%` }} />
                  </span>
                  <span className={cn('mono w-24 text-right font-semibold', r.net >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(r.net)}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Reports() {
  const { analytics, rules } = useAnalytics();
  const [f, setF] = useState<ReportFilters>({ outcome: 'all', breach: 'all' });
  const [dim, setDim] = useState<Dim>('symbol');
  const all = analytics.all;
  const filtered = useMemo(() => applyFilters(all, f), [all, f]);
  const view = useMemo(() => computeAnalytics(filtered, filtered, rules.capital), [filtered, rules.capital]);
  const months = useMemo(() => [...new Set(all.map((t) => t.day.slice(0, 7)))].sort(), [all]);
  const [monthIdx, setMonthIdx] = useState<number | null>(null);
  const mi = monthIdx ?? months.length - 1;
  const month = months[mi] ?? '';
  const cal = useMemo(() => (month ? calendarMonth(filtered, month) : null), [filtered, month]);
  const tags = useMemo(() => [...new Set(all.flatMap((t) => t.tags ?? []))].sort(), [all]);
  const rows = useMemo(() => {
    switch (dim) {
      case 'symbol': return breakdown(filtered, (t) => t.symbol);
      case 'setup': return breakdown(filtered, (t) => t.setup);
      case 'segment': return breakdown(filtered, (t) => t.segment);
      case 'direction': return breakdown(filtered, (t) => t.direction);
      case 'weekday': return breakdown(filtered, weekdayOf, WEEKDAYS);
      case 'hour': return breakdown(filtered, (t) => `${t.date.slice(11, 13)}:00`).sort((a, b) => a.key.localeCompare(b.key));
      case 'hold': return breakdown(filtered, holdBucket, HOLD_BUCKETS);
      case 'tag': return breakdown(filtered, (t) => (t.tags?.length ? t.tags : ['(untagged)']));
      case 'emotion': return breakdown(filtered, (t) => t.emotion);
    }
  }, [filtered, dim]);
  const dist = useMemo(() => rDistribution(filtered), [filtered]);
  const daily = view.days.map((d) => ({ label: d.label, net: d.net }));
  const s = view.summary;
  const set = (patch: Partial<ReportFilters>) => setF((x) => ({ ...x, ...patch }));
  const active = Object.entries(f).filter(([k, v]) => v && !((k === 'outcome' || k === 'breach') && v === 'all')).length;
  const calMax = cal ? Math.max(1, ...cal.weeks.flat().map((x) => Math.abs(x.net ?? 0))) : 1;

  if (all.length === 0) return <EmptyState icon={BarChart3} title="No trades to report on" body="Load the demo or import a tradebook." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Reports</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Every cut of your performance, after charges.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            {filtered.length} of {all.length} trades in view. Filters apply to every chart, table and the calendar below.
          </p>
        </div>
        <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => download(`viraam-report-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(filtered))} disabled={filtered.length === 0}>
          <Download className="h-3.5 w-3.5" /> Export filtered CSV
        </button>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          <label className="text-[11px] text-ink-500">From<input type="date" className="input mt-1 !py-1.5 text-xs" value={f.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} /></label>
          <label className="text-[11px] text-ink-500">To<input type="date" className="input mt-1 !py-1.5 text-xs" value={f.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} /></label>
          <label className="text-[11px] text-ink-500">Segment
            <select className="select mt-1 !py-1.5 text-xs" value={f.segment ?? ''} onChange={(e) => set({ segment: e.target.value || undefined })}>
              <option value="">All</option>
              {SEGMENTS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-ink-500">Direction
            <select className="select mt-1 !py-1.5 text-xs" value={f.direction ?? ''} onChange={(e) => set({ direction: e.target.value || undefined })}>
              <option value="">All</option>
              <option>Long</option>
              <option>Short</option>
            </select>
          </label>
          <label className="text-[11px] text-ink-500">Setup
            <select className="select mt-1 !py-1.5 text-xs" value={f.setup ?? ''} onChange={(e) => set({ setup: e.target.value || undefined })}>
              <option value="">All</option>
              {SETUPS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-ink-500">Tag
            <select className="select mt-1 !py-1.5 text-xs" value={f.tag ?? ''} onChange={(e) => set({ tag: e.target.value || undefined })} disabled={tags.length === 0}>
              <option value="">{tags.length ? 'All' : 'No tags yet'}</option>
              {tags.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-ink-500">Outcome
            <select className="select mt-1 !py-1.5 text-xs" value={f.outcome} onChange={(e) => set({ outcome: e.target.value as ReportFilters['outcome'] })}>
              <option value="all">All</option>
              <option value="win">Winners</option>
              <option value="loss">Losers</option>
            </select>
          </label>
          <label className="text-[11px] text-ink-500">Rules
            <select className="select mt-1 !py-1.5 text-xs" value={f.breach} onChange={(e) => set({ breach: e.target.value as ReportFilters['breach'] })}>
              <option value="all">All</option>
              <option value="clean">Clean only</option>
              <option value="breached">Breached only</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input className="input !w-64 max-w-full !py-1.5 text-xs" placeholder="Search symbol, note, tag or trade ID" value={f.query ?? ''} onChange={(e) => set({ query: e.target.value || undefined })} aria-label="Search trades" />
          {active > 0 && (
            <button type="button" className="btn-quiet !py-1.5 text-[11px]" onClick={() => setF({ outcome: 'all', breach: 'all' })}>
              <RotateCcw className="h-3 w-3" /> Clear {active} filter{active > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={BarChart3} title="No trades match" body="Loosen a filter to see results." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
            <Kpi label="Net P&L" value={signedMoney(s.net)} tone={s.net >= 0 ? 'gain' : 'loss'} sub={`gross ${compactMoney(s.gross)}`} />
            <Kpi label="Charges" value={money(s.costs)} sub={`${pct(s.gross ? (s.costs / Math.abs(s.gross)) * 100 : 0, 0)} of gross`} />
            <Kpi label="Trades" value={String(s.totalTrades)} sub={`${s.tradingDays} days`} />
            <Kpi label="Win rate" value={pct(s.winRate, 1)} sub={`${s.wins}W · ${s.losses}L`} />
            <Kpi label="Profit factor" value={profitFactorText(s.profitFactor)} />
            <Kpi label="Expectancy" value={signedMoney(s.expectancy)} sub="per trade" tone={s.expectancy >= 0 ? 'gain' : 'loss'} />
            <Kpi label="Avg win / loss" value={`${compactMoney(s.avgWin)} / ${compactMoney(s.avgLoss)}`} sub={s.avgLoss ? `ratio ${(s.avgWin / s.avgLoss).toFixed(2)}` : undefined} />
            <Kpi label="Max drawdown" value={pct(s.maxDrawdownPct, 1)} sub={money(s.maxDrawdown)} />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.05fr_1fr]">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="h3">P&amp;L calendar</h3>
                <div className="flex items-center gap-1">
                  <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-paper-line disabled:opacity-30" aria-label="Previous month" disabled={mi <= 0} onClick={() => setMonthIdx(mi - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="mono w-24 text-center text-xs text-ink-800">{month && new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
                  <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-paper-line disabled:opacity-30" aria-label="Next month" disabled={mi >= months.length - 1} onClick={() => setMonthIdx(mi + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {cal && (
                <>
                  <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                    {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-1">
                    {cal.weeks.flat().map((d) =>
                      d.trades ? (
                        <Link
                          key={d.date}
                          to={`/app/replay?day=${d.date}`}
                          aria-label={`${d.date}: ${signedMoney(d.net ?? 0)} over ${d.trades} trades`}
                          className={cn('flex min-h-[48px] flex-col justify-between rounded-lg border border-paper-line p-1 text-left transition hover:ring-2 hover:ring-rust-400/60 sm:aspect-square', !d.inMonth && 'opacity-35')}
                          style={{ background: `rgb(var(${(d.net ?? 0) >= 0 ? '--gain' : '--loss'}) / ${0.12 + (Math.abs(d.net ?? 0) / calMax) * 0.55})` }}
                        >
                          <span className="text-[10px] text-ink-700">{Number(d.date.slice(8))}</span>
                          <span className="hidden sm:block">
                            <span className="mono block truncate text-[10px] font-semibold text-ink-900">{compactMoney(d.net ?? 0)}</span>
                            <span className="block text-[9px] text-ink-700">{d.trades}t{d.breaches ? ` · ${d.breaches}⚑` : ''}</span>
                          </span>
                        </Link>
                      ) : (
                        <div key={d.date} className={cn('min-h-[48px] rounded-lg border p-1 sm:aspect-square', d.inMonth ? 'border-paper-line' : 'border-transparent opacity-35')}>
                          <span className="text-[10px] text-ink-500">{Number(d.date.slice(8))}</span>
                        </div>
                      ),
                    )}
                  </div>
                  <p className="mt-3 text-[11px] text-ink-500">
                    Month: <span className={cn('mono font-semibold', cal.totals.net >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(cal.totals.net)}</span> · {cal.totals.trades} trades · {cal.totals.green} green / {cal.totals.red} red days · ⚑ = trades with a rule breach. Click a day to replay it.
                  </p>
                </>
              )}
            </Card>
            <div className="space-y-5">
              <Card className="p-5">
                <h3 className="h3">Daily net P&amp;L</h3>
                <div className="mt-3 h-[170px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={daily} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 5" vertical={false} stroke="rgb(var(--paper-line))" />
                      <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => compactMoney(v)} width={56} />
                      <RTooltip contentStyle={tipStyle} formatter={(v) => [money(Number(v)), 'Net']} />
                      <Bar dataKey="net" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {daily.map((d, i) => <Cell key={i} fill={d.net >= 0 ? 'rgb(var(--gain))' : 'rgb(var(--loss))'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card className="p-5">
                <h3 className="h3">R-multiple distribution</h3>
                <p className="mt-1 text-[11px] text-ink-500">Net P&amp;L ÷ planned risk, in 0.5R buckets. A fat left tail means stops are not holding.</p>
                <div className="mt-3 h-[150px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dist} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 5" vertical={false} stroke="rgb(var(--paper-line))" />
                      <XAxis dataKey="bucket" tick={axis} tickLine={false} axisLine={false} interval={1} />
                      <YAxis tick={axis} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                      <RTooltip contentStyle={tipStyle} formatter={(v) => [`${v} trades`, 'Count']} />
                      <Bar dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {dist.map((d) => <Cell key={d.bucket} fill={d.lo >= 0 ? 'rgb(var(--gain))' : 'rgb(var(--loss))'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="h3">Breakdown</h3>
              <div className="max-w-full overflow-x-auto no-scrollbar">
                <Segmented value={dim} onChange={setDim} options={DIMS} />
              </div>
            </div>
            <div className="mt-3">
              <BreakdownTable rows={rows} />
            </div>
            <p className="mt-3 text-[11px] text-ink-500">
              Descriptive groupings, not causes. Small groups (under ~20 trades) swing on one result.
              {dim === 'emotion' && ' Emotion tags are self-reported and may be revised after the outcome.'}
              {dim === 'tag' && ' Add tags to trades from the journal (open a trade → Tags).'}
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
