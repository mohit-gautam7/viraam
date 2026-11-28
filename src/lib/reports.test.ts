import { describe, expect, it } from 'vitest';
import { applyFilters, breakdown, calendarMonth, holdBucket, normaliseTags, rDistribution, weekdayOf } from './reports';
import { annotateTrades } from './rules';
import { makeTrade } from './testUtils';
import { DEFAULT_RULES } from './types';

const trades = annotateTrades([
  makeTrade({ id: 'a', date: '2026-11-02T09:30', grossPnl: 1000, costs: 0, durationMin: 3, tags: ['orb'] }),
  makeTrade({ id: 'b', date: '2026-11-02T10:30', grossPnl: -400, costs: 0, durationMin: 30, direction: 'Short' }),
  makeTrade({ id: 'c', date: '2026-11-04T11:00', grossPnl: 600, costs: 100, durationMin: 300, tags: ['orb', 'gap-day'] }),
], DEFAULT_RULES);

describe('reports', () => {
  it('breaks down by key with correct totals and win rate', () => {
    const rows = breakdown(trades, (t) => t.direction);
    const long = rows.find((r) => r.key === 'Long')!;
    expect(long.trades).toBe(2);
    expect(long.net).toBe(1500);
    expect(long.winRate).toBe(100);
    expect(long.profitFactor).toBe(Infinity);
  });

  it('supports multi-key rows (tags)', () => {
    const rows = breakdown(trades, (t) => t.tags ?? []);
    expect(rows.find((r) => r.key === 'orb')?.trades).toBe(2);
    expect(rows.find((r) => r.key === 'gap-day')?.net).toBe(500);
  });

  it('builds a Monday-first calendar with daily nets', () => {
    const cal = calendarMonth(trades, '2026-11');
    expect(cal.weeks[0][0].date).toBe('2026-10-26'); // 1 Nov 2026 is a Sunday
    const nov2 = cal.weeks.flat().find((d) => d.date === '2026-11-02')!;
    expect(nov2.net).toBe(600);
    expect(nov2.trades).toBe(2);
    expect(cal.totals).toMatchObject({ net: 1100, trades: 3, green: 2, red: 0 });
  });

  it('buckets weekday, holding time and R', () => {
    expect(weekdayOf(trades[0])).toBe('Mon');
    expect(holdBucket(trades[0])).toBe('< 5 min');
    expect(holdBucket(trades[2])).toBe('> 4 h');
    const dist = rDistribution([{ r: -9 }, { r: 0.2 }, { r: 9 }]);
    expect(dist[0].count).toBe(1);
    expect(dist.at(-1)!.count).toBe(1);
    expect(dist.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it('filters by range, direction, outcome, tag and query', () => {
    expect(applyFilters(trades, { from: '2026-11-03' }).map((t) => t.id)).toEqual(['c']);
    expect(applyFilters(trades, { direction: 'Short' }).map((t) => t.id)).toEqual(['b']);
    expect(applyFilters(trades, { outcome: 'loss' }).map((t) => t.id)).toEqual(['b']);
    expect(applyFilters(trades, { tag: 'gap-day' }).map((t) => t.id)).toEqual(['c']);
    expect(applyFilters(trades, { query: 'ORB' }).length).toBe(2);
  });

  it('normalises tags', () => {
    expect(normaliseTags(' ORB, gap day ,#orb, ')).toEqual(['orb', 'gap-day']);
  });
});
