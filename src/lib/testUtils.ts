import type { Trade } from './types';

let seq = 0;

/**
 * Minimal valid trade factory for tests. Keep every field explicit so a failing
 * assertion points at the rule under test rather than at a hidden default.
 */
export function makeTrade(overrides: Partial<Trade> = {}): Trade {
  seq += 1;
  const entry = overrides.entry ?? 100;
  const qty = overrides.qty ?? 75;
  const exit = overrides.exit ?? 110;
  return {
    id: `test-${seq}`,
    date: '2026-11-02T10:00',
    symbol: 'NIFTY 24800 CE',
    segment: 'Index Options',
    direction: 'Long',
    qty,
    entry,
    exit,
    stop: 95,
    target: 115,
    grossPnl: Math.round((exit - entry) * qty),
    costs: 0,
    setup: 'Opening range breakout',
    emotion: 'Calm',
    plannedRisk: 5000,
    durationMin: 30,
    stopMoved: false,
    followedPlan: true,
    notes: '',
    source: 'manual',
    ...overrides,
  };
}
