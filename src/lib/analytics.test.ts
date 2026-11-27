import { describe, expect, it } from 'vitest';
import { annotateTrades } from './rules';
import { computeAnalytics, filterByRange, lastNDays, weekStats, weeklyGroups } from './analytics';
import { DEFAULT_RULES } from './types';
import type { Trade } from './types';
import { makeTrade } from './testUtils';

const rules = DEFAULT_RULES;

function analyticsOf(trades: Trade[]) {
  return computeAnalytics(trades, annotateTrades(trades, rules));
}

const threeTrades: Trade[] = [
  makeTrade({ id: 'a', date: '2026-11-02T09:30', grossPnl: 2000, costs: 0 }),
  makeTrade({ id: 'b', date: '2026-11-02T10:30', grossPnl: -1000, costs: 0 }),
  makeTrade({ id: 'c', date: '2026-11-02T11:30', grossPnl: 500, costs: 0 }),
];

describe('computeAnalytics', () => {
  it('computes headline metrics from net P&L', () => {
    const a = analyticsOf(threeTrades);
    expect(a.summary.totalTrades).toBe(3);
    expect(a.summary.wins).toBe(2);
    expect(a.summary.losses).toBe(1);
    expect(a.summary.net).toBe(1500);
    expect(a.summary.winRate).toBeCloseTo(66.666, 2);
    expect(a.summary.expectancy).toBe(500);
    expect(a.summary.profitFactor).toBe(2.5);
    expect(Math.abs(a.summary.maxDrawdown)).toBe(1000);
    expect(a.summary.tradingDays).toBe(1);
  });

  it('reports a perfect compliance score for clean trades', () => {
    const a = analyticsOf(threeTrades);
    expect(a.summary.compliantTrades).toBe(3);
    expect(a.summary.compliantRate).toBe(100);
    expect(a.summary.disciplineScore).toBe(100);
    expect(a.breachPnl).toBe(0);
  });

  it('subtracts costs from gross and from the equity curve', () => {
    const a = analyticsOf([
      makeTrade({ date: '2026-11-02T09:30', grossPnl: 1000, costs: 250 }),
      makeTrade({ date: '2026-11-02T10:30', grossPnl: -500, costs: 100 }),
    ]);
    expect(a.summary.gross).toBe(500);
    expect(a.summary.costs).toBe(350);
    expect(a.summary.net).toBe(150);
    expect(a.equity.at(-1)?.cumulative).toBe(150);
  });

  it('reduces the discipline score when a rule is broken', () => {
    const a = analyticsOf([
      makeTrade({ date: '2026-11-02T15:45', grossPnl: 1000 }),
      makeTrade({ date: '2026-11-02T10:30', grossPnl: 1000 }),
    ]);
    expect(a.summary.breachTrades).toBe(1);
    expect(a.summary.disciplineScore).toBeLessThan(100);
  });

  it('handles an empty journal without NaN', () => {
    const a = analyticsOf([]);
    expect(a.summary.totalTrades).toBe(0);
    expect(a.summary.net).toBe(0);
    expect(a.summary.winRate).toBe(0);
    expect(a.latestDate).toBe('');
    expect(a.equity).toEqual([]);
  });
});

describe('date windows', () => {
  const trades = [
    makeTrade({ id: 'old', date: '2026-11-13T10:00', grossPnl: 100 }),
    makeTrade({ id: 'edge', date: '2026-11-14T10:00', grossPnl: 200 }),
    makeTrade({ id: 'latest', date: '2026-11-20T10:00', grossPnl: 300 }),
  ];
  const annotated = annotateTrades(trades, rules);

  it('anchors the rolling window to the latest trade, not today', () => {
    const last7 = lastNDays(annotated, 7);
    expect(last7.map((t) => t.id)).toEqual(['edge', 'latest']);
  });

  it('filters inclusively by from and to dates', () => {
    const range = filterByRange(annotated, { from: '2026-11-14', to: '2026-11-20' });
    expect(range.map((t) => t.id)).toEqual(['edge', 'latest']);
  });
});

describe('weekly grouping', () => {
  const trades = [
    makeTrade({ id: 'w1a', date: '2026-11-02T10:00', grossPnl: 1000 }),
    makeTrade({ id: 'w1b', date: '2026-11-04T10:00', grossPnl: -400 }),
    makeTrade({ id: 'w2', date: '2026-11-09T10:00', grossPnl: 300 }),
  ];
  const annotated = annotateTrades(trades, rules);
  const groups = weeklyGroups(annotated);

  it('groups Monday-Sunday weeks, newest first', () => {
    expect([...groups.keys()]).toEqual(['2026-11-09', '2026-11-02']);
    expect(groups.get('2026-11-02')?.map((t) => t.id)).toEqual(['w1a', 'w1b']);
  });

  it('summarises a week without normalising short weeks', () => {
    const stats = weekStats(groups.get('2026-11-02') ?? []);
    expect(stats.trades).toBe(2);
    expect(stats.net).toBe(600);
    expect(stats.winRate).toBe(50);
    expect(stats.days).toBe(2);
    expect(stats.cleanRate).toBe(100);
  });
});
