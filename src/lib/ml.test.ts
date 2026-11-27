import { describe, expect, it } from 'vitest';
import { detectAnomalies, extractFeatures, modelCard } from './ml';

describe('ml baseline', () => {
  it('returns insufficient for fewer than 20 trades', () => {
    const trades = Array.from({ length: 5 }, (_, i) => ({ id: `t${i}`, date: `2026-11-0${i + 1}T10:00`, qty: 75, grossPnl: 100 }));
    const f = extractFeatures(trades);
    const r = detectAnomalies(f);
    expect(r.every((x) => x.insufficient)).toBe(true);
  });

  it('flags a trade with a huge size jump', () => {
    const trades = Array.from({ length: 25 }, (_, i) => ({
      id: `t${i}`,
      date: `2026-11-${String((i % 20) + 1).padStart(2, '0')}T10:${String(i).padStart(2, '0')}`,
      qty: i === 24 ? 1000 : 75,
      grossPnl: 100,
    }));
    const f = extractFeatures(trades);
    const r = detectAnomalies(f);
    const last = r.find((x) => x.tradeId === 't24');
    expect(last).toBeDefined();
    expect(last!.reasons.some((x) => /position size/i.test(x))).toBe(true);
  });

  it('model card reports min samples and limitations', () => {
    const mc = modelCard(30);
    expect(mc.minSamples).toBe(20);
    expect(mc.samplesUsed).toBe(30);
    expect(mc.limitations.length).toBeGreaterThan(0);
  });
});
