import { describe, expect, it } from 'vitest';
import { generateDemoTrades } from './demo';
import { buildFeatures, cFactor, fitForest, mulberry32, runModel, scoreForest, MIN_TRADES } from './isolationForest';
import { annotateTrades } from './rules';
import { DEFAULT_RULES, type Trade } from './types';

const sortedDemo = () => annotateTrades(generateDemoTrades(), DEFAULT_RULES);

describe('isolation forest maths', () => {
  it('c(n) matches the published average path length', () => {
    // c(256) = 2(ln 255 + γ) − 2·255/256 ≈ 10.2448
    expect(cFactor(256)).toBeCloseTo(10.2448, 3);
    expect(cFactor(2)).toBe(1);
    expect(cFactor(1)).toBe(0);
  });

  it('scores a planted outlier above every point of a dense cluster', () => {
    const r = mulberry32(1);
    const data = Array.from({ length: 200 }, () => [r() * 2 - 1, r() * 2 - 1]);
    const forest = fitForest(data, { seed: 3, trees: 100 });
    const outlier = scoreForest(forest, [9, 9]);
    const maxInlier = Math.max(...data.map((x) => scoreForest(forest, x)));
    expect(outlier).toBeGreaterThan(maxInlier);
    expect(outlier).toBeGreaterThan(0.6);
  });

  it('is reproducible for a fixed seed', () => {
    const r = mulberry32(5);
    const data = Array.from({ length: 80 }, () => [r(), r(), r()]);
    const a = fitForest(data, { seed: 11 });
    const b = fitForest(data, { seed: 11 });
    expect(scoreForest(a, [0.5, 0.5, 0.5])).toBe(scoreForest(b, [0.5, 0.5, 0.5]));
  });
});

describe('VIRAAM anomaly pipeline', () => {
  it('does not run below the minimum sample size', () => {
    const r = runModel(sortedDemo().slice(0, MIN_TRADES - 1), DEFAULT_RULES);
    expect(r.status).toBe('insufficient');
    expect(r.results).toEqual([]);
  });

  it('uses no future information: features of earlier trades do not change when later trades are added', () => {
    const all = sortedDemo();
    const full = buildFeatures(all, DEFAULT_RULES);
    const prefix = buildFeatures(all.slice(0, 90), DEFAULT_RULES);
    expect(prefix).toEqual(full.slice(0, 90));
  });

  it('splits chronologically and reports diagnostics', () => {
    const all = sortedDemo();
    const r = runModel(all, DEFAULT_RULES);
    expect(r.status).toBe('ok');
    expect(r.split.train + r.split.validation + r.split.test).toBe(all.length);
    expect(r.split.trainRange[1] <= r.split.testRange[0]).toBe(true);
    expect(r.flaggedRate.train).toBeGreaterThan(5);
    expect(r.flaggedRate.train).toBeLessThan(15);
    expect(r.seedStability).toBeGreaterThan(0.8);
    expect(r.sensitivity).toHaveLength(9);
    expect(r.results.every((x) => x.score > 0 && x.score <= 1)).toBe(true);
  });

  it('controlled test: injected extreme pre-trade contexts are flagged (synthetic, clearly labelled)', () => {
    const base = generateDemoTrades();
    const lastDays = [...new Set(base.map((t) => t.date.slice(0, 10)))].slice(-6);
    const injected: Trade[] = lastDays.map((day, i) => ({
      ...base[0],
      id: `inject-${i}`,
      date: `${day}T15:20`,
      plannedRisk: 30000, // 6% of capital, ~6× the usual risk
      grossPnl: -100,
      costs: 0,
      durationMin: 5,
    }));
    const all = annotateTrades([...base, ...injected], DEFAULT_RULES);
    const r = runModel(all, DEFAULT_RULES);
    const hits = r.results.filter((x) => x.tradeId.startsWith('inject-') && x.flagged).length;
    expect(hits).toBeGreaterThanOrEqual(5); // recall ≥ 5/6 on planted anomalies
    const flagged = r.results.find((x) => x.tradeId === 'inject-0');
    expect(flagged?.explanations[0]?.feature).toMatch(/riskPct|sizeVsBaseline|riskUsedToday|hour/);
  });
});
