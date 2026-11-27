import { describe, expect, it } from 'vitest';
import { parseCsv, parseZerodhaTradebook, toCsv } from './import';

const genericCsv = `date,symbol,direction,qty,entry,exit,costs,stop,target,setup,emotion
2026-11-02 09:30,NIFTY 24800 CE,Long,75,100,110,50,95,125,Opening range breakout,Calm
2026-11-03 10:00,BANKNIFTY FUT,Short,35,200,190,40,205,180,Trend continuation,Confident`;

describe('generic CSV import', () => {
  it('parses valid rows and computes gross P&L for both directions', () => {
    const result = parseCsv(genericCsv);
    expect(result.detected).toBe('viraam');
    expect(result.totalRows).toBe(2);
    expect(result.issues).toEqual([]);
    expect(result.trades).toHaveLength(2);
    expect(result.trades[0].grossPnl).toBe(750);
    expect(result.trades[1].grossPnl).toBe(350);
    expect(result.trades[1].direction).toBe('Short');
    expect(result.trades[0].stop).toBe(95);
    expect(result.trades[0].plannedRisk).toBe(375);
  });

  it('lists bad rows without dropping the good ones', () => {
    const text = `date,symbol,direction,qty,entry,exit
2026-11-02 09:30,NIFTY,Long,75,100,110
not-a-date,BANKNIFTY,Long,35,200,210
2026-11-04 10:00,INFY,Long,0,100,110`;
    const result = parseCsv(text);
    expect(result.trades).toHaveLength(1);
    expect(result.issues).toHaveLength(2);
    expect(result.issues[0].row).toBe(3);
    expect(result.issues[1].row).toBe(4);
  });

  it('round-trips exported trades through the parser', () => {
    const first = parseCsv(genericCsv);
    const exported = toCsv(first.trades);
    const second = parseCsv(exported);
    expect(second.issues).toEqual([]);
    expect(second.trades).toHaveLength(2);
    expect(second.trades.map((t) => [t.symbol, t.grossPnl, t.costs])).toEqual(
      first.trades.map((t) => [t.symbol, t.grossPnl, t.costs]),
    );
  });

  it('detects a Zerodha tradebook but routes it to the broker parser', () => {
    const text = `symbol,trade_type,quantity,price,order_execution_time
NIFTY,BUY,75,100,2026-11-02 09:30`;
    const result = parseCsv(text);
    expect(result.detected).toBe('zerodha');
    expect(result.trades).toEqual([]);
    expect(result.issues[0].message).toMatch(/broker import/i);
  });
});

describe('Zerodha tradebook matcher', () => {
  const tradebook = `symbol,segment,trade_type,quantity,price,order_execution_time
NIFTY 24800 CE,Index Options,BUY,75,100,2026-11-02 09:30
NIFTY 24800 CE,Index Options,SELL,75,110,2026-11-02 10:15`;

  it('matches a simple buy-then-sell round trip FIFO', () => {
    const result = parseZerodhaTradebook(tradebook);
    expect(result.detected).toBe('zerodha');
    expect(result.issues).toEqual([]);
    expect(result.trades).toHaveLength(1);
    const trade = result.trades[0];
    expect(trade.direction).toBe('Long');
    expect(trade.qty).toBe(75);
    expect(trade.entry).toBe(100);
    expect(trade.exit).toBe(110);
    expect(trade.grossPnl).toBe(750);
    expect(trade.costs).toBeGreaterThan(0);
    expect(trade.stop).toBeNull();
    expect(trade.durationMin).toBe(45);
  });

  it('aggregates a scale-in into one round trip (flat to flat)', () => {
    const text = `symbol,segment,trade_type,quantity,price,order_execution_time
NIFTY,Index Futures,BUY,40,100,2026-11-02 09:30
NIFTY,Index Futures,BUY,60,102,2026-11-02 09:45
NIFTY,Index Futures,SELL,100,105,2026-11-02 10:30`;
    const result = parseZerodhaTradebook(text);
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].qty).toBe(100);
    expect(result.trades[0].entry).toBe(101.2);
    expect(result.trades[0].grossPnl).toBe(380);
  });

  it('reports open or unmatched fills instead of inventing a trade', () => {
    const text = `symbol,segment,trade_type,quantity,price,order_execution_time
NIFTY,Index Futures,BUY,75,100,2026-11-02 09:30`;
    const result = parseZerodhaTradebook(text);
    expect(result.trades).toEqual([]);
    expect(result.issues[0].message).toMatch(/unmatched fills/i);
  });

  it('rejects a file that is not a Zerodha tradebook', () => {
    const result = parseZerodhaTradebook('date,symbol,qty\n2026-11-02,NIFTY,75');
    expect(result.detected).toBe('unknown');
    expect(result.trades).toEqual([]);
  });
});
