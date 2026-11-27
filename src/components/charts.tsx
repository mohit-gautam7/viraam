import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EquityPoint, GroupStat } from '../lib/analytics';
import type { ScenarioResult } from '../lib/scenario';
import { cn } from '../lib/cn';
import { compactMoney, money, num, pct } from '../lib/format';

interface TipPayload {
  value?: number | string;
  dataKey?: string;
  name?: string;
  color?: string;
  payload?: Record<string, unknown>;
}

function EquityTip({ active, payload, label }: { active?: boolean; payload?: TipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0]?.value ?? 0);
  return (
    <div className="rounded-xl border border-paper-line bg-paper-card px-3.5 py-2.5 shadow-lift">
      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{label}</div>
      <div className={cn('mono mt-1 text-sm font-semibold', value >= 0 ? 'text-gain' : 'text-loss')}>{money(value)}</div>
      <div className="mt-0.5 text-[10px] text-ink-500">realised P&amp;L after costs</div>
    </div>
  );
}

export function EquityChart({ data, height = 250 }: { data: EquityPoint[]; height?: number }) {
  const chart = [{ date: '', label: 'Start', cumulative: 0, equity: 0, drawdown: 0 }, ...data];
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chart} margin={{ top: 12, right: 6, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(var(--teal-500))" stopOpacity={0.24} />
              <stop offset="100%" stopColor="rgb(var(--teal-500))" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 5" vertical={false} stroke="rgb(var(--paper-line))" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: 'rgb(var(--ink-500))' }}
            axisLine={false}
            tickLine={false}
            minTickGap={46}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={(v: number) => compactMoney(v)}
            tick={{ fontSize: 10, fill: 'rgb(var(--ink-500))' }}
            axisLine={false}
            tickLine={false}
            width={54}
          />
          <RTooltip content={<EquityTip />} />
          <ReferenceLine y={0} stroke="rgb(var(--ink-400))" strokeDasharray="3 4" />
          <Area
            type="monotone"
            dataKey="cumulative"
            stroke="rgb(var(--teal-500))"
            strokeWidth={2}
            fill="url(#equityFill)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, fill: 'rgb(var(--paper-card))' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function FanTip({ active, payload, label }: { active?: boolean; payload?: TipPayload[]; label?: number | string }) {
  if (!active || !payload?.length) return null;
  const points = payload.filter((p) => p.dataKey !== 'band');
  return (
    <div className="rounded-xl border border-paper-line bg-paper-card px-3.5 py-2.5 shadow-lift">
      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Week {label}</div>
      {points.map((p) => (
        <div key={p.dataKey} className="mt-1 flex items-center justify-between gap-5 text-[11px]">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="mono text-ink-900">{compactMoney(Number(p.value ?? 0))}</span>
        </div>
      ))}
    </div>
  );
}

export function ScenarioFan({ result, capital }: { result: ScenarioResult; capital: number }) {
  const data = result.weeks.map((w, i) => ({
    week: w,
    p10: result.p10[i],
    p50: result.p50[i],
    p90: result.p90[i],
  }));
  return (
    <div className="h-[290px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="2 5" vertical={false} stroke="rgb(var(--paper-line))" />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 10, fill: 'rgb(var(--ink-500))' }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
            tickFormatter={(v: number) => `W${v}`}
          />
          <YAxis
            tickFormatter={(v: number) => compactMoney(v)}
            tick={{ fontSize: 10, fill: 'rgb(var(--ink-500))' }}
            axisLine={false}
            tickLine={false}
            width={58}
            domain={['auto', 'auto']}
          />
          <RTooltip content={<FanTip />} />
          <ReferenceLine y={capital} stroke="rgb(var(--ink-400))" strokeDasharray="4 4" label={{ value: 'start', fontSize: 9, fill: 'rgb(var(--ink-500))', position: 'insideBottomRight' }} />
          <Line type="monotone" dataKey="p90" name="90th percentile" stroke="rgb(var(--teal-500))" strokeWidth={1.6} dot={false} />
          <Line type="monotone" dataKey="p50" name="Median" stroke="rgb(var(--ink-900))" strokeWidth={2.2} dot={false} />
          <Line type="monotone" dataKey="p10" name="10th percentile" stroke="rgb(var(--loss))" strokeWidth={1.6} strokeDasharray="4 3" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarList({
  items,
  empty = 'Not enough trades in this group.',
  showCount = true,
}: {
  items: GroupStat[];
  empty?: string;
  showCount?: boolean;
}) {
  if (items.length === 0) return <p className="py-6 text-sm text-ink-500">{empty}</p>;
  const max = Math.max(...items.map((i) => Math.abs(i.net)), 1);
  return (
    <div className="space-y-2.5">
      {items.slice(0, 6).map((item) => (
        <div key={item.key} className="grid grid-cols-[minmax(90px,1.2fr)_2fr_auto] items-center gap-3">
          <div className="truncate text-xs font-medium text-ink-700" title={item.key}>
            {item.key}
          </div>
          <div className="relative h-5 overflow-hidden rounded-md bg-paper-deep/50">
            <div
              className={cn('absolute top-0 h-full rounded-md', item.net >= 0 ? 'bg-teal-400/55' : 'bg-loss/35')}
              style={{ width: `${Math.max(3, (Math.abs(item.net) / max) * 100)}%` }}
            />
          </div>
          <div className="flex items-center gap-2 text-right">
            <span className={cn('mono text-xs font-semibold', item.net >= 0 ? 'text-gain' : 'text-loss')}>{money(item.net)}</span>
            {showCount && <span className="w-8 text-[10px] text-ink-500">n={item.count}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ComplianceBars({ rules }: { rules: Array<{ label: string; count: number; total: number }> }) {
  return (
    <div className="space-y-3.5">
      {rules.map((r) => {
        const clean = r.total ? ((r.total - r.count) / r.total) * 100 : 100;
        return (
          <div key={r.label}>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-ink-600">{r.label}</span>
              <span className={cn('mono text-[10px] font-semibold', clean >= 85 ? 'text-gain' : clean >= 65 ? 'text-rust-600' : 'text-loss')}>
                {num(clean, 0)}% clean
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-paper-deep">
              <div
                className={cn('h-full rounded-full', clean >= 85 ? 'bg-teal-500' : clean >= 65 ? 'bg-rust-400' : 'bg-loss')}
                style={{ width: `${clean}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WeekBars({ data }: { data: Array<{ label: string; net: number }> }) {
  const max = Math.max(...data.map((d) => Math.abs(d.net)), 1);
  return (
    <div className="flex h-28 items-end gap-2" aria-label="Weekly P&L bars">
      {data.map((d) => (
        <div key={d.label} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <div className="text-[9px] text-ink-500 opacity-0 transition group-hover:opacity-100">{compactMoney(d.net)}</div>
          <div
            className={cn('w-full max-w-8 rounded-t-md', d.net >= 0 ? 'bg-teal-400' : 'bg-loss/60')}
            style={{ height: `${Math.max(4, (Math.abs(d.net) / max) * 76)}%` }}
            title={`${d.label}: ${money(d.net)}`}
          />
          <div className="text-[9px] text-ink-500">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function TinyBars({ values }: { values: number[] }) {
  const max = Math.max(...values.map(Math.abs), 1);
  return (
    <div className="flex h-7 items-end gap-[2px]" aria-hidden="true">
      {values.map((v, i) => (
        <div
          key={i}
          className={cn('w-[3px] rounded-sm', v >= 0 ? 'bg-teal-500/60' : 'bg-loss/50')}
          style={{ height: `${Math.max(8, (Math.abs(v) / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

export function scoreLabel(score: number): string {
  if (score >= 85) return 'A — steady';
  if (score >= 70) return 'B — mostly clean';
  if (score >= 55) return 'C — inconsistent';
  if (score >= 40) return 'D — leaky';
  return 'E — intervention needed';
}

export function winTone(rate: number): string {
  return rate >= 50 ? 'text-gain' : rate >= 40 ? 'text-ink-700' : 'text-loss';
}

export function statLine(n: number, rate: number): string {
  return `${n} trades · ${pct(rate)} win`;
}
