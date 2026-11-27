import Papa from 'papaparse';
import { z } from 'zod';
import type { Direction, Emotion, Segment, Setup, Trade } from './types';
import { EMOTIONS, SETUPS } from './types';

export interface ImportIssue {
  row: number;
  message: string;
}

export interface ParseResult {
  trades: Trade[];
  issues: ImportIssue[];
  detected: 'viraam' | 'zerodha' | 'generic' | 'unknown';
  totalRows: number;
}

const cleanHeaders = (headers: string[]): string[] =>
  headers.map((h) => h.trim().toLowerCase().replace(/^\uFEFF/, ''));

const normaliseSegment = (value: string): Segment => {
  const v = value.trim().toLowerCase();
  if (v.includes('index') && v.includes('option')) return 'Index Options';
  if (v.includes('index') && v.includes('future')) return 'Index Futures';
  if (v.includes('stock') && v.includes('option')) return 'Stock Options';
  if (v.includes('delivery')) return 'Equity Delivery';
  if (v.includes('equity') || v.includes('intraday')) return 'Equity Intraday';
  return 'Index Options';
};

const normaliseSetup = (value: string): Setup => {
  const found = SETUPS.find((s) => s.toLowerCase() === value.trim().toLowerCase());
  return found ?? 'Trend continuation';
};

const normaliseEmotion = (value: string): Emotion => {
  const found = EMOTIONS.find((e) => e.toLowerCase() === value.trim().toLowerCase());
  return found ?? 'Calm';
};

const optionalNumber = z
  .union([z.number(), z.string()])
  .optional()
  .transform((v) => {
    if (v === undefined || v === '') return null;
    const n = Number(String(v).replace(/,/g, '').replace(/[₹\s]/g, ''));
    return Number.isFinite(n) ? n : null;
  });

const tradeSchema = z.object({
  date: z.string().min(8),
  symbol: z.string().min(1),
  direction: z.string(),
  qty: z.coerce.number().positive(),
  entry: z.coerce.number().positive(),
  exit: z.coerce.number().nonnegative(),
  costs: z.coerce.number().nonnegative().default(0),
  stop: optionalNumber,
  target: optionalNumber,
  grossPnl: optionalNumber,
  segment: z.string().optional(),
  setup: z.string().optional(),
  emotion: z.string().optional(),
  notes: z.string().optional(),
  plannedRisk: optionalNumber,
  durationMin: optionalNumber,
  stopMoved: z.union([z.string(), z.boolean()]).optional(),
  followedPlan: z.union([z.string(), z.boolean()]).optional(),
});

function truthy(value: unknown): boolean {
  return value === true || ['true', 'yes', '1', 'y'].includes(String(value).toLowerCase());
}

function normaliseDate(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  const hh = `${d.getHours()}`.padStart(2, '0');
  const mm = `${d.getMinutes()}`.padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

/**
 * Generic / Viraam parser. One row = one closed trade.
 */
export function parseRows(rows: Record<string, string>[], headers: string[]): ParseResult {
  const clean = cleanHeaders(headers);
  const hasViraam = ['symbol', 'direction', 'entry', 'exit'].every((h) => clean.includes(h)) && clean.includes('date');
  const hasZerodha = clean.includes('trade_type') && clean.includes('order_execution_time') && clean.includes('symbol');
  const issues: ImportIssue[] = [];
  const trades: Trade[] = [];

  if (hasZerodha) {
    return { trades: [], issues: [{ row: 0, message: 'Zerodha tradebook detected. Use the broker import path.' }], detected: 'zerodha', totalRows: rows.length };
  }

  rows.forEach((row, index) => {
    const parsed = tradeSchema.safeParse(row);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Could not read this row.';
      issues.push({ row: index + 2, message });
      return;
    }
    const r = parsed.data;
    const date = normaliseDate(r.date);
    if (!date) {
      issues.push({ row: index + 2, message: `Unreadable date: "${r.date}".` });
      return;
    }
    const direction: Direction = r.direction.trim().toLowerCase().startsWith('s') ? 'Short' : 'Long';
    const gross = r.grossPnl ?? (r.exit - r.entry) * r.qty * (direction === 'Long' ? 1 : -1);
    const stop = r.stop;
    const plannedRisk =
      r.plannedRisk ?? (stop && stop > 0 ? Math.abs(r.entry - stop) * r.qty : Math.round(gross === 0 ? 0 : Math.abs(gross) / 1.5));
    trades.push({
      id: `import-${Date.now()}-${index}`,
      date,
      symbol: r.symbol.trim(),
      segment: normaliseSegment(r.segment ?? ''),
      direction,
      qty: r.qty,
      entry: r.entry,
      exit: r.exit,
      stop,
      target: r.target,
      grossPnl: Math.round(gross * 100) / 100,
      costs: Math.round(r.costs * 100) / 100,
      setup: normaliseSetup(r.setup ?? ''),
      emotion: normaliseEmotion(r.emotion ?? ''),
      plannedRisk: Math.max(0, Math.round(plannedRisk)),
      durationMin: r.durationMin ?? 60,
      stopMoved: truthy(r.stopMoved),
      followedPlan: r.followedPlan === undefined ? true : truthy(r.followedPlan),
      notes: r.notes?.trim() ?? '',
      source: 'import',
    });
  });

  return {
    trades,
    issues,
    detected: hasViraam ? 'viraam' : 'generic',
    totalRows: rows.length,
  };
}

export function parseCsv(text: string): ParseResult {
  const result = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = result.meta.fields ?? [];
  if (result.errors.length > 0 && headers.length === 0) {
    return {
      trades: [],
      issues: result.errors.map((e) => ({ row: e.row ?? 0, message: e.message })),
      detected: 'unknown',
      totalRows: 0,
    };
  }
  return parseRows(result.data, headers);
}

interface Fill {
  date: string;
  direction: Direction;
  qty: number;
  price: number;
  segment: string;
}

/**
 * Zerodha Console tradebook is one row per fill. This FIFO matcher turns simple
 * buy/sell round trips into closed trades. It intentionally refuses to guess when
 * a symbol has unbalanced fills; those rows are returned as issues.
 */
export function parseZerodhaTradebook(text: string): ParseResult {
  const result = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const rows = result.data;
  const headers = cleanHeaders(result.meta.fields ?? []);
  if (!headers.includes('trade_type') || !headers.includes('order_execution_time')) {
    return { trades: [], issues: [{ row: 0, message: 'This does not look like a Zerodha Console tradebook.' }], detected: 'unknown', totalRows: rows.length };
  }

  const issues: ImportIssue[] = [];
  const bySymbol = new Map<string, Fill[]>();
  rows.forEach((row, index) => {
    const symbol = row.symbol?.trim();
    const type = row.trade_type?.trim().toLowerCase();
    const qty = Number(row.quantity);
    const price = Number(row.price);
    const rawDate = row.order_execution_time || row.trade_date;
    if (!symbol || (type !== 'buy' && type !== 'sell') || !Number.isFinite(qty) || !Number.isFinite(price) || !rawDate) {
      issues.push({ row: index + 2, message: 'Missing or invalid execution fields.' });
      return;
    }
    const date = normaliseDate(rawDate);
    if (!date) {
      issues.push({ row: index + 2, message: `Unreadable execution time: ${rawDate}` });
      return;
    }
    const key = symbol;
    bySymbol.set(key, [
      ...(bySymbol.get(key) ?? []),
      { date, direction: type === 'buy' ? 'Long' : 'Short', qty, price, segment: row.segment ?? '' },
    ]);
  });

  const trades: Trade[] = [];
  let id = 0;
  bySymbol.forEach((fills, symbol) => {
    const sorted = fills.sort((a, b) => a.date.localeCompare(b.date));
    const buys: Fill[] = [];
    const sells: Fill[] = [];
    sorted.forEach((f) => (f.direction === 'Long' ? buys : sells).push({ ...f }));
    while (buys.length > 0 && sells.length > 0) {
      const buy = buys[0];
      const sell = sells[0];
      const qty = Math.min(buy.qty, sell.qty);
      const buyValue = buy.price * qty;
      const sellValue = sell.price * qty;
      const pnl = sellValue - buyValue;
      const entry = buy.price;
      const exit = sell.price;
      id += 1;
      const segment = normaliseSegment(buy.segment || sell.segment);
      const costs = Math.round((buyValue + sellValue) * (segment === 'Equity Delivery' ? 0.0012 : 0.00045));
      trades.push({
        id: `zerodha-${Date.now()}-${id}`,
        date: buy.date,
        symbol,
        segment,
        direction: 'Long',
        qty,
        entry,
        exit,
        stop: null,
        target: null,
        grossPnl: Math.round(pnl * 100) / 100,
        costs,
        setup: 'Trend continuation',
        emotion: 'Calm',
        plannedRisk: Math.max(1, Math.round(Math.abs(pnl) || buyValue * 0.01)),
        durationMin: Math.max(1, Math.round((new Date(sell.date).getTime() - new Date(buy.date).getTime()) / 60000)),
        stopMoved: false,
        followedPlan: true,
        notes: 'Imported from Zerodha tradebook. Charges and stop are not in the file — costs are estimated.',
        source: 'import',
      });
      buy.qty -= qty;
      sell.qty -= qty;
      if (buy.qty <= 0) buys.shift();
      if (sell.qty <= 0) sells.shift();
    }
    if (buys.some((b) => b.qty > 0) || sells.some((s) => s.qty > 0)) {
      issues.push({
        row: 0,
        message: `${symbol}: open or unmatched fills were skipped. Close the position or import after square-off.`,
      });
    }
  });

  return {
    trades: trades.sort((a, b) => a.date.localeCompare(b.date)),
    issues,
    detected: 'zerodha',
    totalRows: rows.length,
  };
}

export function toCsv(trades: Trade[]): string {
  const rows = trades.map((t) => ({
    date: t.date,
    symbol: t.symbol,
    segment: t.segment,
    direction: t.direction,
    qty: t.qty,
    entry: t.entry,
    exit: t.exit,
    stop: t.stop ?? '',
    target: t.target ?? '',
    grossPnl: t.grossPnl,
    costs: t.costs,
    setup: t.setup,
    emotion: t.emotion,
    plannedRisk: t.plannedRisk,
    durationMin: t.durationMin,
    stopMoved: t.stopMoved,
    followedPlan: t.followedPlan,
    notes: t.notes,
  }));
  return Papa.unparse(rows);
}
