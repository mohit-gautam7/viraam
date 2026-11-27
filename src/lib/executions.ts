// Execution-level (fill-level) trade reconstruction.
//
// Matching method: FIFO per instrument, both directions. A "round trip" runs from a flat
// position to flat again. Scale-ins and partial fills are aggregated into one round trip
// with quantity-weighted average entry/exit. A fill that crosses zero (reversal) closes the
// current round trip and opens a new one in the other direction. Fills that leave a
// position open are reported as open positions — never silently dropped.
import { chargeSegmentOf, chargesForOrders, scheduleFor, type ChargeBreakdown, type OrderValue } from './charges';
import type { Segment, Trade } from './types';

export interface Execution {
  /** Unique key: broker trade ID when present, else a content hash. */
  key: string;
  row: number;
  time: string; // ISO local YYYY-MM-DDTHH:mm(:ss)
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price: number;
  segment: Segment | null;
  orderId: string | null;
  exchange: string | null;
  /** Fees for this fill if the broker file reports them. */
  fees: number | null;
}

export interface OpenPosition {
  symbol: string;
  direction: 'Long' | 'Short';
  qty: number;
  avgPrice: number;
  openedAt: string;
  executionKeys: string[];
}

export interface Reconciliation {
  executionsRead: number;
  executionsUsed: number;
  duplicatesSkipped: number;
  alreadyImported: number;
  invalidRows: number;
  closedTrades: number;
  openPositions: number;
  buyValue: number;
  sellValue: number;
  /** Realised gross P&L: sum of matched (sell − buy) value. */
  grossRealised: number;
  /** Realised gross P&L of instruments that ended flat (FIFO result). */
  grossFlat: number;
  /** Independent check for the same instruments: sold value − bought value, no FIFO. */
  grossCheck: number;
  calculatedCharges: number;
  reportedCharges: number | null;
  chargeBreakdown: ChargeBreakdown;
  /** Per-instrument quantity balance: bought − sold must equal open net qty. */
  balanced: boolean;
}

interface Lot {
  qty: number;
  price: number;
  time: string;
  key: string;
}

interface Portion {
  exec: Execution;
  qty: number;
}

const INDEX_PREFIX = /^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|NIFTYNXT50|SENSEX|BANKEX)/;

/** Instrument segment from an NSE trading symbol, e.g. NIFTY24DEC24000CE → Index Options. */
export function segmentFromSymbol(symbol: string, hint: string | null): Segment | null {
  const s = symbol.toUpperCase().replace(/\s+/g, '');
  const isIndex = INDEX_PREFIX.test(s);
  if (/(CE|PE)$/.test(s) && /\d/.test(s)) return isIndex ? 'Index Options' : 'Stock Options';
  if (/FUT$/.test(s)) return 'Index Futures';
  const h = (hint ?? '').toUpperCase();
  if (h === 'FO' || h.includes('NFO') || h.includes('F&O')) return isIndex ? 'Index Options' : 'Stock Options';
  return null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function weighted(portions: Portion[]): number {
  const q = portions.reduce((s, p) => s + p.qty, 0);
  return q === 0 ? 0 : portions.reduce((s, p) => s + p.exec.price * p.qty, 0) / q;
}

function resolveSegment(exec: Execution[], open: string, close: string): Segment {
  const explicit = exec.find((e) => e.segment)?.segment;
  if (explicit) return explicit;
  // Equity without a product code: same-day round trip = intraday, else delivery.
  return open.slice(0, 10) === close.slice(0, 10) ? 'Equity Intraday' : 'Equity Delivery';
}

function chargesFor(portions: Portion[], segment: Segment, date: string, orderQty: Map<string, number>): ChargeBreakdown {
  const orders: OrderValue[] = portions.map((p) => {
    const oKey = p.exec.orderId ?? p.exec.key;
    const full = orderQty.get(oKey) ?? p.qty;
    // Brokerage is per order: apportion the order's brokerage by quantity share of the whole order.
    return { side: p.exec.side, value: p.exec.price * p.qty, share: full > 0 ? p.qty / full : 1 };
  });
  // When an order has several fills, each fill would otherwise re-apply the per-order cap.
  // We merge fills of the same order and same trade first.
  const merged = new Map<string, OrderValue>();
  portions.forEach((p, i) => {
    const oKey = `${p.exec.orderId ?? p.exec.key}|${p.exec.side}`;
    const cur = merged.get(oKey);
    const o = orders[i];
    if (cur) merged.set(oKey, { side: o.side, value: cur.value + o.value, share: (cur.share ?? 1) + (o.share ?? 1) });
    else merged.set(oKey, { ...o });
  });
  return chargesForOrders(chargeSegmentOf(segment), [...merged.values()], scheduleFor(date));
}

export interface MatchResult {
  trades: Trade[];
  open: OpenPosition[];
  report: Reconciliation;
}

/**
 * FIFO-match executions into closed round trips.
 * `known` holds execution keys already imported earlier (re-import protection).
 */
export function matchExecutions(
  input: Execution[],
  opts: { batchId: string; known?: Set<string>; invalidRows?: number; sourceLabel?: string } = { batchId: 'batch' },
): MatchResult {
  const seen = new Set<string>();
  let duplicatesSkipped = 0;
  let alreadyImported = 0;
  const execs: Execution[] = [];
  for (const e of input) {
    if (seen.has(e.key)) { duplicatesSkipped += 1; continue; }
    seen.add(e.key);
    if (opts.known?.has(e.key)) { alreadyImported += 1; continue; }
    execs.push(e);
  }

  // Total quantity per order (for apportioning per-order brokerage).
  const orderQty = new Map<string, number>();
  execs.forEach((e) => {
    const k = e.orderId ?? e.key;
    orderQty.set(k, (orderQty.get(k) ?? 0) + e.qty);
  });

  const bySymbol = new Map<string, Execution[]>();
  execs.forEach((e) => bySymbol.set(e.symbol, [...(bySymbol.get(e.symbol) ?? []), e]));

  const trades: Trade[] = [];
  const open: OpenPosition[] = [];
  let grossRealised = 0;
  let grossCheck = 0;
  let grossFlat = 0;
  let balanced = true;
  let seq = 0;
  let calcTotal = 0;
  let reportedTotal = 0;
  let anyReported = false;
  let breakdown: ChargeBreakdown = { brokerage: 0, stt: 0, exchange: 0, sebi: 0, stamp: 0, gst: 0, total: 0 };

  bySymbol.forEach((fills, symbol) => {
    const sorted = [...fills].sort((a, b) => a.time.localeCompare(b.time) || a.row - b.row);
    let lots: Lot[] = [];
    let dir: 1 | -1 | 0 = 0; // +1 long, −1 short
    let entries: Portion[] = [];
    let exits: Portion[] = [];
    let realised = 0;
    let boughtQty = 0;
    let soldQty = 0;
    let boughtVal = 0;
    let soldVal = 0;
    let symbolRealised = 0;

    const closeRoundTrip = () => {
      const qty = entries.reduce((s, p) => s + p.qty, 0);
      const first = entries[0].exec;
      const last = exits[exits.length - 1].exec;
      const allExecs = [...entries, ...exits].map((p) => p.exec);
      const segment = resolveSegment(allExecs, first.time, last.time);
      const charges = chargesFor([...entries, ...exits], segment, first.time, orderQty);
      const reportedParts = [...entries, ...exits].filter((p) => p.exec.fees != null);
      const reported = reportedParts.length === entries.length + exits.length
        ? r2(reportedParts.reduce((s, p) => s + (p.exec.fees ?? 0) * (p.qty / p.exec.qty), 0))
        : null;
      seq += 1;
      grossRealised += realised;
      symbolRealised += realised;
      calcTotal += charges.total;
      if (reported != null) { reportedTotal += reported; anyReported = true; }
      breakdown = {
        brokerage: breakdown.brokerage + charges.brokerage,
        stt: breakdown.stt + charges.stt,
        exchange: breakdown.exchange + charges.exchange,
        sebi: breakdown.sebi + charges.sebi,
        stamp: breakdown.stamp + charges.stamp,
        gst: breakdown.gst + charges.gst,
        total: breakdown.total + charges.total,
      };
      const duration = Math.max(0, Math.round((new Date(last.time).getTime() - new Date(first.time).getTime()) / 60000));
      trades.push({
        id: `${opts.batchId}-${seq}`,
        date: first.time.slice(0, 16),
        exitDate: last.time.slice(0, 16),
        symbol,
        segment,
        direction: dir === 1 ? 'Long' : 'Short',
        qty,
        entry: r2(weighted(entries)),
        exit: r2(weighted(exits)),
        stop: null,
        target: null,
        grossPnl: r2(realised),
        costs: reported ?? charges.total,
        chargesReported: reported,
        costsBasis: reported != null ? 'reported' : 'calculated',
        setup: 'Trend continuation',
        emotion: 'Calm',
        plannedRisk: 0,
        durationMin: duration,
        stopMoved: false,
        followedPlan: true,
        notes: `${opts.sourceLabel ?? 'Imported'} · ${entries.length + exits.length} fills, FIFO. No stop in the file — add one to evaluate risk rules.`,
        source: 'import',
        executionIds: [...new Set(allExecs.map((e) => e.key))],
        batchId: opts.batchId,
      });
      entries = [];
      exits = [];
      realised = 0;
    };

    for (const e of sorted) {
      const sign: 1 | -1 = e.side === 'buy' ? 1 : -1;
      if (e.side === 'buy') { boughtQty += e.qty; boughtVal += e.qty * e.price; } else { soldQty += e.qty; soldVal += e.qty * e.price; }
      let remaining = e.qty;
      if (dir === 0 || dir === sign) {
        dir = sign;
        lots.push({ qty: remaining, price: e.price, time: e.time, key: e.key });
        entries.push({ exec: e, qty: remaining });
        continue;
      }
      // Opposite side: close FIFO.
      while (remaining > 0 && lots.length > 0) {
        const lot = lots[0];
        const q = Math.min(lot.qty, remaining);
        realised += dir === 1 ? (e.price - lot.price) * q : (lot.price - e.price) * q;
        lot.qty -= q;
        remaining -= q;
        exits.push({ exec: e, qty: q });
        if (lot.qty <= 1e-9) lots.shift();
      }
      if (lots.length === 0) {
        closeRoundTrip();
        dir = 0;
        if (remaining > 0) {
          // Reversal: the rest of this fill opens a new position the other way.
          dir = sign;
          lots = [{ qty: remaining, price: e.price, time: e.time, key: e.key }];
          entries.push({ exec: e, qty: remaining });
        }
      }
    }

    if (lots.length > 0) {
      const q = lots.reduce((s, l) => s + l.qty, 0);
      open.push({
        symbol,
        direction: dir === 1 ? 'Long' : 'Short',
        qty: q,
        avgPrice: r2(lots.reduce((s, l) => s + l.qty * l.price, 0) / q),
        openedAt: lots[0].time,
        executionKeys: lots.map((l) => l.key),
      });
      const net = boughtQty - soldQty;
      if (Math.abs(net - dir * q) > 1e-6) balanced = false;
    } else if (Math.abs(boughtQty - soldQty) > 1e-6) {
      balanced = false;
    }
    // Independent check (no FIFO): for an instrument that ends flat, realised = sold − bought value.
    if (lots.length === 0) {
      grossCheck += soldVal - boughtVal;
      grossFlat += symbolRealised;
    }
  });

  const buyValue = execs.filter((e) => e.side === 'buy').reduce((s, e) => s + e.qty * e.price, 0);
  const sellValue = execs.filter((e) => e.side === 'sell').reduce((s, e) => s + e.qty * e.price, 0);
  const usedKeys = new Set(trades.flatMap((t) => t.executionIds ?? []));
  open.forEach((o) => o.executionKeys.forEach((k) => usedKeys.add(k)));

  return {
    trades: trades.sort((a, b) => a.date.localeCompare(b.date)),
    open,
    report: {
      executionsRead: input.length,
      executionsUsed: execs.length,
      duplicatesSkipped,
      alreadyImported,
      invalidRows: opts.invalidRows ?? 0,
      closedTrades: trades.length,
      openPositions: open.length,
      buyValue: r2(buyValue),
      sellValue: r2(sellValue),
      grossRealised: r2(grossRealised),
      grossFlat: r2(grossFlat),
      grossCheck: r2(grossCheck),
      calculatedCharges: r2(calcTotal),
      reportedCharges: anyReported ? r2(reportedTotal) : null,
      chargeBreakdown: {
        brokerage: r2(breakdown.brokerage),
        stt: r2(breakdown.stt),
        exchange: r2(breakdown.exchange),
        sebi: r2(breakdown.sebi),
        stamp: r2(breakdown.stamp),
        gst: r2(breakdown.gst),
        total: r2(breakdown.total),
      },
      balanced,
    },
  };
}
