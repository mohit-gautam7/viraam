import { describe, expect, it } from 'vitest';
import { annotateTrades } from './rules';
import { makeTrade } from './testUtils';
import { DEFAULT_RULES } from './types';
import { blockBootstrap, NO_CHANGE, riskSurface, simulateWhatIf } from './whatIf';

const rules = DEFAULT_RULES;
// Day 1: loss, loss, win, win (4 trades). Day 2: win, loss.
const trades = annotateTrades([
  makeTrade({ id: 'a', date: '2026-11-02T09:30', grossPnl: -3000, costs: 0, durationMin: 10, plannedRisk: 5000 }),
  makeTrade({ id: 'b', date: '2026-11-02T09:45', grossPnl: -4000, costs: 0, durationMin: 10, plannedRisk: 5000 }),
  makeTrade({ id: 'c', date: '2026-11-02T10:30', grossPnl: 2000, costs: 0, durationMin: 10, plannedRisk: 5000 }),
  makeTrade({ id: 'd', date: '2026-11-02T11:30', grossPnl: 1500, costs: 0, durationMin: 10, plannedRisk: 10000 }),
  makeTrade({ id: 'e', date: '2026-11-03T09:30', grossPnl: 1000, costs: 100, durationMin: 10, plannedRisk: 5000 }),
  makeTrade({ id: 'f', date: '2026-11-03T10:00', grossPnl: -500, costs: 100, durationMin: 10, plannedRisk: 5000 }),
], rules);

describe('historical what-if', () => {
  it('reproduces the original path exactly with no rule changes', () => {
    const r = simulateWhatIf(trades, 500000, NO_CHANGE);
    expect(r.summary.newNet).toBe(r.summary.originalNet);
    expect(r.summary.skipped).toBe(0);
    expect(r.curve.at(-1)?.hypothetical).toBe(r.curve.at(-1)?.original);
  });

  it('a 2-trade daily cap skips trades 3+ and counts missed winners and avoided losers', () => {
    const r = simulateWhatIf(trades, 500000, { ...NO_CHANGE, maxTradesPerDay: 2 });
    expect(r.rows.filter((x) => x.action === 'skipped').map((x) => x.id)).toEqual(['c', 'd']);
    expect(r.summary.missedWinners).toBe(2);
    expect(r.summary.avoidedLosers).toBe(0);
    expect(r.summary.missedProfit).toBe(3500);
    expect(r.summary.triggered['trade-cap']).toBe(2);
  });

  it('a 1% daily loss cap stops the day once kept net ≤ −₹5,000', () => {
    const r = simulateWhatIf(trades, 500000, { ...NO_CHANGE, dailyLossCapPct: 1 });
    // a (−3000) then b (−4000) → −7000 ≤ −5000 → c, d skipped
    expect(r.rows.find((x) => x.id === 'c')?.reason).toBe('loss-cap');
    expect(r.summary.newNet).toBe(-7000 + 1000 - 100 - 500 - 100);
  });

  it('a 30-minute cooldown skips entries within 30 min of a losing exit', () => {
    const r = simulateWhatIf(trades, 500000, { ...NO_CHANGE, cooldownMin: 30 });
    // a exits 09:40 → b at 09:45 skipped. c at 10:30 kept.
    expect(r.rows.find((x) => x.id === 'b')?.reason).toBe('cooldown');
    expect(r.rows.find((x) => x.id === 'c')?.action).toBe('kept');
    expect(r.summary.avoidedLosers).toBe(1);
    expect(r.summary.avoidedLoss).toBe(4000);
  });

  it('a 1% risk cap resizes oversized trades proportionally', () => {
    const r = simulateWhatIf(trades, 500000, { ...NO_CHANGE, riskCapPct: 1 });
    const d = r.rows.find((x) => x.id === 'd');
    expect(d?.action).toBe('resized');
    expect(d?.scale).toBe(0.5);
    expect(d?.newNet).toBe(750);
  });

  it('cost stress raises costs and lowers net by exactly the extra cost', () => {
    const base = simulateWhatIf(trades, 500000, NO_CHANGE);
    const stressed = simulateWhatIf(trades, 500000, { ...NO_CHANGE, costMultiplier: 2, slippagePerTrade: 10 });
    expect(stressed.summary.newNet).toBe(base.summary.newNet - 200 - 60);
  });
});

describe('block bootstrap', () => {
  const results = Array.from({ length: 60 }, (_, i) => (i % 3 === 0 ? -1000 : 700));

  it('is reproducible with a seed and ordered by percentile', () => {
    const o = { capital: 100000, horizon: 50, paths: 300, blockLength: 5, seed: 7, volatility: 1, lossShock: 0, ddThresholdPct: 10 };
    const a = blockBootstrap(results, o)!;
    const b = blockBootstrap(results, o)!;
    expect(a.finalP50).toBe(b.finalP50);
    expect(a.finalP10).toBeLessThanOrEqual(a.finalP50);
    expect(a.finalP50).toBeLessThanOrEqual(a.finalP90);
    expect(a.ddHistogram.reduce((s, h) => s + h.count, 0)).toBe(300);
  });

  it('stress (loss shock, volatility) increases drawdown risk', () => {
    const o = { capital: 100000, horizon: 50, paths: 300, blockLength: 5, seed: 7, volatility: 1, lossShock: 0, ddThresholdPct: 5 };
    const calm = blockBootstrap(results, o)!;
    const shocked = blockBootstrap(results, { ...o, lossShock: 5, volatility: 2 })!;
    expect(shocked.ddP50).toBeGreaterThan(calm.ddP50);
    expect(shocked.probCrossDD).toBeGreaterThanOrEqual(calm.probCrossDD);
  });

  it('refuses to run on fewer than 10 results', () => {
    expect(blockBootstrap([1, 2, 3], { capital: 1, horizon: 5, paths: 5, blockLength: 2, seed: 1, volatility: 1, lossShock: 0, ddThresholdPct: 10 })).toBeNull();
  });
});

describe('risk surface', () => {
  it('drawdown rises with risk per trade and with volatility', () => {
    const rs = Array.from({ length: 40 }, (_, i) => (i % 2 === 0 ? 1.5 : -1));
    const z = riskSurface(rs, { risks: [0.5, 2, 4], vols: [0.5, 1, 2], horizon: 60, paths: 80, seed: 3 });
    expect(z[1][0]).toBeLessThan(z[1][2]);
    expect(z[0][1]).toBeLessThanOrEqual(z[2][1]);
  });
});
