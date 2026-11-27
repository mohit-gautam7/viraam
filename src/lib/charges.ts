// Indian retail transaction charges (NSE), versioned by effective date.
//
// Source of the current schedule: https://zerodha.com/charges/ (read 2026-11-28).
// Statutory/exchange components (STT, NSE transaction charge, SEBI fee, stamp duty,
// GST) are the same for every NSE broker; only brokerage is broker-specific.
// Not modelled: DP charges on delivery sells (₹15.34/scrip at Zerodha), IPFT
// (₹0.01/crore — below ₹0.01 for retail sizes), call-and-trade, MTF interest.
import type { Segment } from './types';

export type ChargeSegment = 'Equity Delivery' | 'Equity Intraday' | 'Futures' | 'Options';

export interface ChargeSchedule {
  id: string;
  label: string;
  /** Inclusive start date (YYYY-MM-DD) of trades this schedule applies to. */
  effectiveFrom: string;
  verified: boolean;
  source: string;
  /** All rates are fractions of turnover (0.001 = 0.1%). */
  stt: Record<ChargeSegment, { buy: number; sell: number }>;
  exchange: Record<ChargeSegment, number>;
  stampBuy: Record<ChargeSegment, number>;
  sebiPerCrore: number;
  gstRate: number;
  brokerage: Record<ChargeSegment, { pct: number; cap: number; flat: number | null }>;
}

const ZERODHA_BROKERAGE: ChargeSchedule['brokerage'] = {
  'Equity Delivery': { pct: 0, cap: 0, flat: null },
  'Equity Intraday': { pct: 0.0003, cap: 20, flat: null },
  Futures: { pct: 0.0003, cap: 20, flat: null },
  Options: { pct: 0, cap: 0, flat: 20 },
};

export const SCHEDULES: ChargeSchedule[] = [
  {
    id: 'nse-2026',
    label: 'NSE · current schedule (STT 0.05% futures / 0.15% options)',
    effectiveFrom: '2026-04-01',
    verified: true,
    source: 'https://zerodha.com/charges/ (read 2026-11-28)',
    stt: {
      'Equity Delivery': { buy: 0.001, sell: 0.001 },
      'Equity Intraday': { buy: 0, sell: 0.00025 },
      Futures: { buy: 0, sell: 0.0005 },
      Options: { buy: 0, sell: 0.0015 },
    },
    exchange: {
      'Equity Delivery': 0.0000307,
      'Equity Intraday': 0.0000307,
      Futures: 0.0000183,
      Options: 0.0003553,
    },
    stampBuy: {
      'Equity Delivery': 0.00015,
      'Equity Intraday': 0.00003,
      Futures: 0.00002,
      Options: 0.00003,
    },
    sebiPerCrore: 10,
    gstRate: 0.18,
    brokerage: ZERODHA_BROKERAGE,
  },
  {
    id: 'nse-2024-10',
    label: 'NSE · Oct 2024 – Mar 2026 (STT 0.02% futures / 0.1% options)',
    effectiveFrom: '2024-10-01',
    // ponytail: rates recalled from the Oct-2024 changes, not re-read on 2026-11-28; the
    // switch date to the 2026 schedule is assumed to be 1 Apr 2026 (Union Budget 2026).
    verified: false,
    source: 'Finance (No. 2) Act 2024 / NSE Oct-2024 revision — not re-verified',
    stt: {
      'Equity Delivery': { buy: 0.001, sell: 0.001 },
      'Equity Intraday': { buy: 0, sell: 0.00025 },
      Futures: { buy: 0, sell: 0.0002 },
      Options: { buy: 0, sell: 0.001 },
    },
    exchange: {
      'Equity Delivery': 0.0000297,
      'Equity Intraday': 0.0000297,
      Futures: 0.0000173,
      Options: 0.0003503,
    },
    stampBuy: {
      'Equity Delivery': 0.00015,
      'Equity Intraday': 0.00003,
      Futures: 0.00002,
      Options: 0.00003,
    },
    sebiPerCrore: 10,
    gstRate: 0.18,
    brokerage: ZERODHA_BROKERAGE,
  },
];

export function scheduleFor(date: string): ChargeSchedule {
  const day = date.slice(0, 10);
  return SCHEDULES.find((s) => day >= s.effectiveFrom) ?? SCHEDULES[SCHEDULES.length - 1];
}

export function chargeSegmentOf(segment: Segment): ChargeSegment {
  if (segment === 'Index Options' || segment === 'Stock Options') return 'Options';
  if (segment === 'Index Futures') return 'Futures';
  return segment;
}

export interface ChargeBreakdown {
  brokerage: number;
  stt: number;
  exchange: number;
  sebi: number;
  stamp: number;
  gst: number;
  total: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface OrderValue {
  side: 'buy' | 'sell';
  /** price × quantity for this order (premium turnover for options). */
  value: number;
  /** Share of the order attributed here (0–1). Used when one order is split across trades. */
  share?: number;
}

/**
 * Charges for executed orders in one segment. Brokerage is per executed order
 * (`min(cap, pct × value)` or flat); with `share` it is apportioned. Percentage
 * components apply to turnover. Components are summed unrounded and rounded once.
 */
export function chargesForOrders(segment: ChargeSegment, orders: OrderValue[], schedule: ChargeSchedule): ChargeBreakdown {
  let brokerage = 0;
  let stt = 0;
  let exchange = 0;
  let sebi = 0;
  let stamp = 0;
  const b = schedule.brokerage[segment];
  for (const o of orders) {
    if (!(o.value > 0)) continue;
    const share = o.share ?? 1;
    const fullValue = o.value / share;
    brokerage += (b.flat ?? Math.min(b.cap, fullValue * b.pct)) * share;
    stt += o.value * schedule.stt[segment][o.side];
    exchange += o.value * schedule.exchange[segment];
    sebi += (o.value * schedule.sebiPerCrore) / 1e7;
    if (o.side === 'buy') stamp += o.value * schedule.stampBuy[segment];
  }
  const gst = (brokerage + exchange + sebi) * schedule.gstRate;
  const total = brokerage + stt + exchange + sebi + stamp + gst;
  return { brokerage: r2(brokerage), stt: r2(stt), exchange: r2(exchange), sebi: r2(sebi), stamp: r2(stamp), gst: r2(gst), total: r2(total) };
}

/** Round-trip charges for one closed trade: one buy order and one sell order. */
export function roundTripCharges(segment: Segment, entry: number, exit: number, qty: number, direction: 'Long' | 'Short', date: string): ChargeBreakdown {
  const buyPrice = direction === 'Long' ? entry : exit;
  const sellPrice = direction === 'Long' ? exit : entry;
  return chargesForOrders(chargeSegmentOf(segment), [
    { side: 'buy', value: buyPrice * qty },
    { side: 'sell', value: sellPrice * qty },
  ], scheduleFor(date));
}
