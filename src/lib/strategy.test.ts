import { describe, expect, it } from 'vitest';
import { strategyStats } from '../components/StrategyGroups';
import { makeTrade } from './testUtils';

describe('multi-leg strategy aggregation', () => {
  it('sums legs and reports net premium for a credit spread', () => {
    // Sell 75 × 24800 CE @ 120, buy 75 × 24900 CE @ 80 → credit (120 − 80) × 75 = 3,000
    const short = makeTrade({ direction: 'Short', entry: 120, exit: 60, qty: 75, grossPnl: 4500, costs: 60 });
    const long = makeTrade({ direction: 'Long', entry: 80, exit: 40, qty: 75, grossPnl: -3000, costs: 55 });
    const s = strategyStats([short, long]);
    expect(s.netPremium).toBe(3000);
    expect(s.gross).toBe(1500);
    expect(s.costs).toBe(115);
    expect(s.net).toBe(1385);
    expect(s.legs).toBe(2);
  });
});
