// Reports engine: the standard journal views (P&L calendar, breakdowns, distributions,
// long vs short) computed from annotated trades. Pure functions, no React.
import { profitFactorOf } from './analytics';
import type { AnnotatedTrade } from './rules';

export interface Breakdown {
  key: string;
  trades: number;
  wins: number;
  net: number;
  gross: number;
  costs: number;
  winRate: number;
  avg: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number;
  avgR: number;
}

export function breakdown(trades: AnnotatedTrade[], keyOf: (t: AnnotatedTrade) => string | string[], order?: string[]): Breakdown[] {
  const map = new Map<string, AnnotatedTrade[]>();
  trades.forEach((t) => {
    const keys = keyOf(t);
    (Array.isArray(keys) ? keys : [keys]).forEach((k) => map.set(k, [...(map.get(k) ?? []), t]));
  });
  const rows = [...map.entries()].map(([key, ts]) => {
    const wins = ts.filter((t) => t.net > 0);
    const losses = ts.filter((t) => t.net < 0);
    const net = ts.reduce((s, t) => s + t.net, 0);
    return {
      key,
      trades: ts.length,
      wins: wins.length,
      net,
      gross: ts.reduce((s, t) => s + t.grossPnl, 0),
      costs: ts.reduce((s, t) => s + t.costs, 0),
      winRate: (wins.length / ts.length) * 100,
      avg: net / ts.length,
      avgWin: wins.length ? wins.reduce((s, t) => s + t.net, 0) / wins.length : 0,
      avgLoss: losses.length ? losses.reduce((s, t) => s + t.net, 0) / losses.length : 0,
      profitFactor: profitFactorOf(ts),
      avgR: ts.reduce((s, t) => s + (Number.isFinite(t.r) ? t.r : 0), 0) / ts.length,
    };
  });
  if (order) return rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return rows.sort((a, b) => b.net - a.net);
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const HOLD_BUCKETS = ['< 5 min', '5–15 min', '15–60 min', '1–4 h', '> 4 h'];

export function weekdayOf(t: { day: string }): string {
  return WEEKDAYS[(new Date(`${t.day}T00:00:00`).getDay() + 6) % 7];
}

export function holdBucket(t: { durationMin: number }): string {
  const m = t.durationMin;
  if (m < 5) return HOLD_BUCKETS[0];
  if (m < 15) return HOLD_BUCKETS[1];
  if (m < 60) return HOLD_BUCKETS[2];
  if (m < 240) return HOLD_BUCKETS[3];
  return HOLD_BUCKETS[4];
}

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  inMonth: boolean;
  net: number | null;
  trades: number;
  breaches: number;
}

/** Monday-first month grid with daily net P&L. Days without trades have net = null. */
export function calendarMonth(trades: AnnotatedTrade[], month: string): { weeks: CalendarDay[][]; totals: { net: number; trades: number; green: number; red: number } } {
  const byDay = new Map<string, AnnotatedTrade[]>();
  trades.forEach((t) => byDay.set(t.day, [...(byDay.get(t.day) ?? []), t]));
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const cursor = new Date(first);
  cursor.setDate(1 - ((first.getDay() + 6) % 7));
  const p = (n: number) => `${n}`.padStart(2, '0');
  const weeks: CalendarDay[][] = [];
  for (let w = 0; w < 6; w += 1) {
    const week: CalendarDay[] = [];
    for (let d = 0; d < 7; d += 1) {
      const key = `${cursor.getFullYear()}-${p(cursor.getMonth() + 1)}-${p(cursor.getDate())}`;
      const ts = byDay.get(key) ?? [];
      week.push({
        date: key,
        inMonth: cursor.getMonth() === m - 1,
        net: ts.length ? ts.reduce((s, t) => s + t.net, 0) : null,
        trades: ts.length,
        breaches: ts.filter((t) => t.breaches.length > 0).length,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    if (!week.some((x) => x.inMonth)) break;
    weeks.push(week);
  }
  const monthDays = weeks.flat().filter((d) => d.inMonth && d.net != null);
  return {
    weeks,
    totals: {
      net: monthDays.reduce((s, d) => s + (d.net ?? 0), 0),
      trades: monthDays.reduce((s, d) => s + d.trades, 0),
      green: monthDays.filter((d) => (d.net ?? 0) > 0).length,
      red: monthDays.filter((d) => (d.net ?? 0) < 0).length,
    },
  };
}

/** Histogram of R-multiples in 0.5R buckets; outliers are clipped into the end buckets. */
export function rDistribution(trades: { r: number }[]): { bucket: string; lo: number; count: number }[] {
  const edges: number[] = [];
  for (let x = -3; x < 4; x += 0.5) edges.push(x);
  return edges.map((lo, i) => {
    const hi = lo + 0.5;
    const count = trades.filter((t) => {
      if (!Number.isFinite(t.r)) return false;
      const r = Math.max(-3, Math.min(3.99, t.r));
      return r >= lo && r < hi;
    }).length;
    const label = i === 0 ? '≤ −2.5R' : i === edges.length - 1 ? '≥ +3.5R' : `${lo >= 0 ? '+' : '−'}${Math.abs(lo)}R`;
    return { bucket: label, lo, count };
  });
}

export interface ReportFilters {
  from?: string;
  to?: string;
  segment?: string;
  direction?: string;
  setup?: string;
  tag?: string;
  query?: string;
  outcome?: 'win' | 'loss' | 'all';
  breach?: 'clean' | 'breached' | 'all';
}

export function applyFilters(trades: AnnotatedTrade[], f: ReportFilters): AnnotatedTrade[] {
  const q = (f.query ?? '').trim().toLowerCase();
  return trades.filter((t) => {
    if (f.from && t.day < f.from) return false;
    if (f.to && t.day > f.to) return false;
    if (f.segment && t.segment !== f.segment) return false;
    if (f.direction && t.direction !== f.direction) return false;
    if (f.setup && t.setup !== f.setup) return false;
    if (f.tag && !(t.tags ?? []).includes(f.tag)) return false;
    if (f.outcome === 'win' && !(t.net > 0)) return false;
    if (f.outcome === 'loss' && !(t.net < 0)) return false;
    if (f.breach === 'clean' && t.breaches.length > 0) return false;
    if (f.breach === 'breached' && t.breaches.length === 0) return false;
    if (q && !`${t.symbol} ${t.notes} ${t.id} ${(t.tags ?? []).join(' ')}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Normalise user tags: trimmed, lower-case, unique, max 24 chars, max 12 per trade. */
export function normaliseTags(input: string): string[] {
  return [...new Set(input.split(/[,#]/).map((t) => t.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 24)).filter(Boolean))].slice(0, 12);
}
