import { describe, expect, it } from 'vitest';
import { chargesForOrders, roundTripCharges, scheduleFor } from './charges';
import { matchExecutions, segmentFromSymbol, type Execution } from './executions';
import { guessColumnMap, importExecutions, parseDateTime, readCsv } from './import';

// Fixtures below were calculated by hand from the zerodha.com/charges schedule (read 2026-11-28),
// not by calling the code under test.
describe('Indian charges (2026 NSE schedule)', () => {
  it('index option round trip: ₹20 flat brokerage per order, 0.15% STT on sell premium', () => {
    // buy 75 @100 = 7,500; sell 75 @110 = 8,250
    // brokerage 40; STT 12.375; exch 0.0003553×15,750 = 5.595975; SEBI 0.01575; stamp 0.225;
    // GST 0.18×(40+5.595975+0.01575) = 8.2101105; total 66.4218 → 66.42
    const c = roundTripCharges('Index Options', 100, 110, 75, 'Long', '2026-11-02T09:30');
    expect(c.brokerage).toBe(40);
    expect(c.stt).toBe(12.38);
    expect(c.exchange).toBe(5.6);
    expect(c.stamp).toBe(0.23);
    expect(c.gst).toBe(8.21);
    expect(c.total).toBe(66.42);
  });

  it('index future: brokerage capped at ₹20, STT 0.05% on sell', () => {
    // buy 1,800,000; sell 1,807,500 → total 1069.107205
    const c = roundTripCharges('Index Futures', 24000, 24100, 75, 'Long', '2026-11-02T09:30');
    expect(c.brokerage).toBe(40);
    expect(c.stt).toBe(903.75);
    expect(c.total).toBe(1069.11);
  });

  it('equity delivery: zero brokerage, 0.1% STT both sides, 0.015% stamp', () => {
    const c = roundTripCharges('Equity Delivery', 1000, 1100, 10, 'Long', '2026-11-02T09:30');
    expect(c.brokerage).toBe(0);
    expect(c.stt).toBe(21);
    expect(c.stamp).toBe(1.5);
    expect(c.total).toBe(23.29);
  });

  it('short trade puts the buy side on the exit leg (stamp on buy, STT on sell)', () => {
    const short = roundTripCharges('Index Options', 110, 100, 75, 'Short', '2026-11-02T09:30');
    const mirror = roundTripCharges('Index Options', 100, 110, 75, 'Long', '2026-11-02T09:30');
    expect(short.total).toBe(mirror.total);
  });

  it('picks the schedule by trade date', () => {
    expect(scheduleFor('2026-11-02').id).toBe('nse-2026');
    expect(scheduleFor('2025-06-02').id).toBe('nse-2024-10');
  });

  it('apportions per-order brokerage by quantity share', () => {
    const s = scheduleFor('2026-11-02');
    const half = chargesForOrders('Options', [{ side: 'buy', value: 3750, share: 0.5 }], s);
    expect(half.brokerage).toBe(10);
  });
});

let row = 0;
const ex = (time: string, side: 'buy' | 'sell', qty: number, price: number, extra: Partial<Execution> = {}): Execution => {
  row += 1;
  return { key: `k${row}`, row, time, symbol: 'NIFTY24DECFUT', side, qty, price, segment: 'Index Futures', orderId: null, exchange: 'NFO', fees: null, ...extra };
};

describe('FIFO execution matcher', () => {
  it('handles sell-first (short) round trips', () => {
    const r = matchExecutions([ex('2026-11-02T09:30', 'sell', 50, 200), ex('2026-11-02T10:00', 'buy', 50, 190)], { batchId: 'b' });
    expect(r.trades).toHaveLength(1);
    expect(r.trades[0].direction).toBe('Short');
    expect(r.trades[0].grossPnl).toBe(500);
    expect(r.trades[0].entry).toBe(200);
    expect(r.trades[0].exit).toBe(190);
  });

  it('aggregates scale-ins into one round trip with weighted entry', () => {
    const r = matchExecutions([
      ex('2026-11-02T09:30', 'buy', 40, 100),
      ex('2026-11-02T09:45', 'buy', 60, 102),
      ex('2026-11-02T10:30', 'sell', 100, 105),
    ], { batchId: 'b' });
    expect(r.trades).toHaveLength(1);
    expect(r.trades[0].qty).toBe(100);
    expect(r.trades[0].entry).toBe(101.2);
    expect(r.trades[0].grossPnl).toBe(380); // 40×5 + 60×3
  });

  it('splits a reversal fill into a closing and an opening portion', () => {
    const r = matchExecutions([
      ex('2026-11-02T09:30', 'buy', 50, 100),
      ex('2026-11-02T10:00', 'sell', 80, 110),
      ex('2026-11-02T11:00', 'buy', 30, 105),
    ], { batchId: 'b' });
    expect(r.trades.map((t) => [t.direction, t.qty, t.grossPnl])).toEqual([
      ['Long', 50, 500],
      ['Short', 30, 150],
    ]);
    expect(r.open).toEqual([]);
    expect(r.report.balanced).toBe(true);
  });

  it('keeps unclosed quantity as an open position, never a trade', () => {
    const r = matchExecutions([
      ex('2026-11-02T09:30', 'buy', 75, 100),
      ex('2026-11-02T09:40', 'sell', 25, 104),
    ], { batchId: 'b' });
    expect(r.trades).toEqual([]);
    expect(r.open).toHaveLength(1);
    expect(r.open[0].qty).toBe(50);
    expect(r.report.openPositions).toBe(1);
  });

  it('skips duplicate and already-imported executions', () => {
    const a = ex('2026-11-02T09:30', 'buy', 75, 100, { key: 'T1' });
    const b = ex('2026-11-02T09:40', 'sell', 75, 104, { key: 'T2' });
    const dup = { ...a };
    const r = matchExecutions([a, dup, b], { batchId: 'b' });
    expect(r.report.duplicatesSkipped).toBe(1);
    expect(r.trades).toHaveLength(1);
    const again = matchExecutions([a, b], { batchId: 'c', known: new Set(['T1', 'T2']) });
    expect(again.report.alreadyImported).toBe(2);
    expect(again.trades).toEqual([]);
  });

  it('reconciles FIFO P&L with a no-FIFO cash-flow check', () => {
    const r = matchExecutions([
      ex('2026-11-02T09:30', 'buy', 30, 100),
      ex('2026-11-02T09:31', 'buy', 45, 101),
      ex('2026-11-02T09:50', 'sell', 50, 103),
      ex('2026-11-02T10:10', 'sell', 25, 99),
      ex('2026-11-02T11:00', 'sell', 75, 98, { symbol: 'BANKNIFTY24DECFUT' }),
      ex('2026-11-02T11:30', 'buy', 75, 97, { symbol: 'BANKNIFTY24DECFUT' }),
    ], { batchId: 'b' });
    expect(r.report.grossFlat).toBe(r.report.grossCheck);
    expect(r.report.grossRealised).toBe(r.trades.reduce((s, t) => s + t.grossPnl, 0));
    expect(r.report.calculatedCharges).toBeCloseTo(r.trades.reduce((s, t) => s + t.costs, 0), 1);
  });

  it('uses reported fees when every fill has them, and keeps the calculated figure in the report', () => {
    const r = matchExecutions([
      ex('2026-11-02T09:30', 'buy', 75, 100, { fees: 30 }),
      ex('2026-11-02T09:40', 'sell', 75, 104, { fees: 35 }),
    ], { batchId: 'b' });
    expect(r.trades[0].costs).toBe(65);
    expect(r.trades[0].costsBasis).toBe('reported');
    expect(r.report.reportedCharges).toBe(65);
    expect(r.report.calculatedCharges).toBeGreaterThan(0);
  });
});

describe('symbol → segment', () => {
  it('classifies NSE trading symbols', () => {
    expect(segmentFromSymbol('NIFTY24DEC24000CE', null)).toBe('Index Options');
    expect(segmentFromSymbol('RELIANCE24DEC3000PE', null)).toBe('Stock Options');
    expect(segmentFromSymbol('BANKNIFTY24DECFUT', null)).toBe('Index Futures');
    expect(segmentFromSymbol('RELIANCE', 'EQ')).toBeNull();
  });
});

describe('date parsing', () => {
  it('reads common Indian broker formats', () => {
    expect(parseDateTime('2026-11-02 09:30:15')).toBe('2026-11-02T09:30:15');
    expect(parseDateTime('2026-11-02T09:30:15+05:30')).toBe('2026-11-02T09:30:15');
    expect(parseDateTime('02-11-2026 09:30')).toBe('2026-11-02T09:30:00');
    expect(parseDateTime('02/11/2026', '02:15 PM')).toBe('2026-11-02T14:15:00');
    expect(parseDateTime('02-Nov-2026 09:30:00')).toBe('2026-11-02T09:30:00');
    expect(parseDateTime('31-02-2026')).toBeNull();
    expect(parseDateTime('yesterday')).toBeNull();
  });
});

describe('generic execution import with column mapping', () => {
  const csv = `Trade Date,Trade Time,Scrip,Buy/Sell,Qty,Trade Price,Order No,Trade No
02-11-2026,09:30:05,NIFTY24DEC24000CE,B,75,100,O1,T1
02-11-2026,09:30:06,NIFTY24DEC24000CE,B,75,100.5,O1,T2
02-11-2026,10:01:00,NIFTY24DEC24000CE,S,150,96,O2,T3
02-11-2026,10:05:00,NIFTY24DEC24000CE,S,150,96,O2,T3
02-11-2026,10:06:00,NIFTY24DEC24000CE,X,1,96,O9,T9`;

  it('guesses the mapping, splits date+time, groups an order, flags bad and duplicate rows', () => {
    const { headers, rows } = readCsv(csv);
    const map = guessColumnMap(headers);
    expect(map).toMatchObject({ date: 'Trade Date', time: 'Trade Time', symbol: 'Scrip', side: 'Buy/Sell', qty: 'Qty', price: 'Trade Price', orderId: 'Order No', tradeId: 'Trade No' });
    const r = importExecutions(rows, map, { batchId: 'g' });
    expect(r.trades).toHaveLength(1);
    expect(r.trades[0].qty).toBe(150);
    expect(r.trades[0].grossPnl).toBe(-637.5); // 75×−4 + 75×−4.5
    expect(r.trades[0].segment).toBe('Index Options');
    // One buy order (two fills) + one sell order → ₹40 brokerage, not ₹60.
    expect(r.report?.chargeBreakdown.brokerage).toBe(40);
    expect(r.report?.duplicatesSkipped).toBe(1);
    expect(r.issues.some((i) => i.row === 6)).toBe(true);
  });
});

describe('BOM handling', () => {
  it('reads a UTF-8 BOM-prefixed broker export', () => {
    const { headers } = readCsv(String.fromCharCode(0xfeff) + 'symbol,trade_type\nX,buy');
    expect(headers[0]).toBe('symbol');
  });
});
