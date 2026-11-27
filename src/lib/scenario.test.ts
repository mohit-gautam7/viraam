import { describe, expect, it } from 'vitest';
import { DEFAULT_SCENARIO, runScenario, type ScenarioInputs } from './scenario';

const base: ScenarioInputs = { ...DEFAULT_SCENARIO, simulations: 200, weeks: 26 };

describe('runScenario', () => {
  it('is deterministic for the same seeded inputs', () => {
    const a = runScenario(base);
    const b = runScenario(base);
    expect(b).toEqual(a);
  });

  it('keeps percentiles ordered at every week and at the finish', () => {
    const result = runScenario(base);
    result.weeks.forEach((_, i) => {
      expect(result.p10[i]).toBeLessThanOrEqual(result.p50[i]);
      expect(result.p50[i]).toBeLessThanOrEqual(result.p90[i]);
    });
    expect(result.finalP10).toBeLessThanOrEqual(result.finalP50);
    expect(result.finalP50).toBeLessThanOrEqual(result.finalP90);
  });

  it('returns probabilities inside 0-100', () => {
    const result = runScenario(base);
    for (const value of [
      result.probProfit,
      result.probDrawdown20,
      result.probDrawdown30,
      result.medianMaxDrawdown,
    ]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    }
  });

  it('computes the published break-even win rate formula', () => {
    const result = runScenario({ ...base, winRate: 40, avgWinR: 2, avgLossR: 1, costPerTrade: 0 });
    // 1 / (2 + 1) = 33.33%
    expect(result.breakEvenWinRate).toBeCloseTo(33.333, 2);
  });

  it('includes the cost drag in the break-even calculation', () => {
    const result = runScenario({ ...base, winRate: 40, avgWinR: 2, avgLossR: 1, costPerTrade: 100, riskPct: 1, capital: 100000 });
    // cost = 100 / 1000 = 0.1R; (1 + 0.1) / 3 = 36.67%
    expect(result.breakEvenWinRate).toBeCloseTo(36.667, 2);
  });

  it('never produces NaN when capital is zero', () => {
    const result = runScenario({ ...base, capital: 0 });
    expect(Number.isFinite(result.finalP50)).toBe(true);
    expect(result.finalP50).toBe(0);
    expect(Number.isFinite(result.breakEvenWinRate)).toBe(true);
  });

  it('scales the horizon with the requested weeks', () => {
    const result = runScenario({ ...base, weeks: 12 });
    expect(result.weeks).toHaveLength(13);
    expect(result.p50).toHaveLength(13);
  });
});
