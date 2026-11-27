import { describe, expect, it } from 'vitest';
import { annotateTrades, evaluateTrade, netPnl, rMultipleOf } from './rules';
import { DEFAULT_RULES } from './types';
import { makeTrade } from './testUtils';

const rules = DEFAULT_RULES;

describe('evaluateTrade', () => {
  it('returns no breaches for a clean trade inside every limit', () => {
    const breaches = evaluateTrade(makeTrade(), [], rules, 0);
    expect(breaches).toEqual([]);
  });

  it('flags risk above the per-trade limit', () => {
    const breaches = evaluateTrade(makeTrade({ plannedRisk: 6000 }), [], rules, 0);
    expect(breaches.map((b) => b.rule)).toContain('risk');
  });

  it('flags a trade entered after the daily loss limit was already breached', () => {
    const earlier = makeTrade({ date: '2026-11-02T09:30', grossPnl: -12000 });
    const breaches = evaluateTrade(makeTrade({ date: '2026-11-02T11:00' }), [earlier], rules, 1);
    expect(breaches.map((b) => b.rule)).toContain('daily-loss');
  });

  it('flags overtrading from the fourth entry of the day', () => {
    const breaches = evaluateTrade(makeTrade({ date: '2026-11-02T13:00' }), [], rules, 3);
    expect(breaches.map((b) => b.rule)).toContain('overtrade');
  });

  it('flags an explicitly tagged revenge trade after a loss', () => {
    const earlier = makeTrade({ date: '2026-11-02T09:30', grossPnl: -4000 });
    const breaches = evaluateTrade(
      makeTrade({ date: '2026-11-02T09:35', emotion: 'Revenge' }),
      [earlier],
      rules,
      1,
    );
    expect(breaches.map((b) => b.rule)).toContain('revenge');
  });

  it('flags a quick size-up after a loss even when it is not tagged', () => {
    const earlier = makeTrade({ date: '2026-11-02T09:30', grossPnl: -4000, plannedRisk: 4000 });
    const breaches = evaluateTrade(
      makeTrade({ date: '2026-11-02T09:40', plannedRisk: 6000 }),
      [earlier],
      rules,
      1,
    );
    expect(breaches.map((b) => b.rule)).toContain('revenge');
  });

  it('flags entries outside the configured session window', () => {
    const breaches = evaluateTrade(makeTrade({ date: '2026-11-02T15:40' }), [], rules, 0);
    expect(breaches.map((b) => b.rule)).toContain('outside-window');
  });

  it('flags a missing stop', () => {
    const breaches = evaluateTrade(makeTrade({ stop: null }), [], rules, 0);
    expect(breaches.map((b) => b.rule)).toContain('no-stop');
  });

  it('flags a self-reported moved stop', () => {
    const breaches = evaluateTrade(makeTrade({ stopMoved: true }), [], rules, 0);
    expect(breaches.map((b) => b.rule)).toContain('stop-moved');
  });

  it('flags a reward-to-risk plan below the minimum', () => {
    const breaches = evaluateTrade(
      makeTrade({ entry: 100, stop: 90, target: 105, grossPnl: 0 }),
      [],
      rules,
      0,
    );
    expect(breaches.map((b) => b.rule)).toContain('min-rr');
  });

  it('flags a trade taken after two consecutive losses', () => {
    const first = makeTrade({ date: '2026-11-02T09:30', grossPnl: -3000 });
    const second = makeTrade({ date: '2026-11-02T10:30', grossPnl: -3000 });
    const breaches = evaluateTrade(makeTrade({ date: '2026-11-02T11:45' }), [first, second], rules, 2);
    expect(breaches.map((b) => b.rule)).toContain('loss-streak');
  });

  it('can emit several independent breaches on one trade', () => {
    const breaches = evaluateTrade(
      makeTrade({ date: '2026-11-02T15:45', plannedRisk: 9000, stop: null, stopMoved: true }),
      [],
      rules,
      4,
    );
    const ids = breaches.map((b) => b.rule);
    expect(ids).toEqual(expect.arrayContaining(['risk', 'overtrade', 'outside-window', 'no-stop', 'stop-moved']));
  });
});

describe('derived trade facts', () => {
  it('nets costs out of gross P&L', () => {
    expect(netPnl(makeTrade({ grossPnl: 1000, costs: 175 }))).toBe(825);
  });

  it('uses planned risk for the R multiple', () => {
    expect(rMultipleOf(makeTrade({ grossPnl: 10000, costs: 0, plannedRisk: 5000 }), rules)).toBe(2);
  });

  it('annotates in chronological order and builds same-day context', () => {
    const later = makeTrade({ id: 'later', date: '2026-11-02T11:00', grossPnl: -3000 });
    const middle = makeTrade({ id: 'middle', date: '2026-11-02T10:00', grossPnl: -3000 });
    const earlier = makeTrade({ id: 'earlier', date: '2026-11-02T09:30', grossPnl: -3000 });
    const annotated = annotateTrades([later, middle, earlier], rules);
    expect(annotated.map((t) => t.id)).toEqual(['earlier', 'middle', 'later']);
    expect(annotated[2].breaches.map((b) => b.rule)).toContain('loss-streak');
  });
});
