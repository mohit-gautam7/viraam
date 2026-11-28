import Papa from 'papaparse';
import { z } from 'zod';
import type { Direction, Emotion, Segment, Setup, Trade } from './types';
import { EMOTIONS, SETUPS } from './types';
import { matchExecutions, segmentFromSymbol, type Execution, type OpenPosition, type Reconciliation } from './executions';

export interface ImportIssue {
  row: number;
  message: string;
}

export interface ParseResult {
  trades: Trade[];
  issues: ImportIssue[];
  detected: 'viraam' | 'zerodha' | 'generic' | 'executions' | 'unknown';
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
  tags: z.string().optional(),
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
      tags: r.tags ? r.tags.split(/[;,]/).map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 12) : undefined,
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

// ---------------------------------------------------------------------------
// Execution (fill-level) imports: broker tradebooks and any CSV via column mapping.
// ---------------------------------------------------------------------------

export type ExecField = 'time' | 'date' | 'symbol' | 'side' | 'qty' | 'price' | 'orderId' | 'tradeId' | 'segment' | 'exchange' | 'fees';
export type ColumnMap = Partial<Record<ExecField, string>>;

export const EXEC_FIELDS: { key: ExecField; label: string; required: boolean; hint: string }[] = [
  { key: 'time', label: 'Execution time', required: true, hint: 'Date-time of the fill (or time-of-day if Date is mapped separately)' },
  { key: 'date', label: 'Trade date', required: false, hint: 'Only if date and time are in separate columns' },
  { key: 'symbol', label: 'Symbol / instrument', required: true, hint: 'e.g. NIFTY24DEC24000CE, RELIANCE' },
  { key: 'side', label: 'Buy / Sell', required: true, hint: 'BUY/SELL, B/S' },
  { key: 'qty', label: 'Quantity (units)', required: true, hint: 'Units, not lots' },
  { key: 'price', label: 'Price', required: true, hint: 'Fill price (premium for options)' },
  { key: 'orderId', label: 'Order ID', required: false, hint: 'Groups partial fills of one order (per-order brokerage)' },
  { key: 'tradeId', label: 'Trade / execution ID', required: false, hint: 'Unique per fill: enables duplicate and re-import detection' },
  { key: 'segment', label: 'Segment', required: false, hint: 'EQ / FO / NFO. The symbol is used when missing' },
  { key: 'exchange', label: 'Exchange', required: false, hint: 'NSE / BSE' },
  { key: 'fees', label: 'Charges for the fill', required: false, hint: 'If present, reported charges are reconciled against calculated ones' },
];

const SYNONYMS: Record<ExecField, string[]> = {
  time: ['order_execution_time', 'execution time', 'exec time', 'trade time', 'order time', 'time', 'datetime', 'timestamp', 'date time', 'trade_time'],
  date: ['trade_date', 'trade date', 'date'],
  symbol: ['symbol', 'tradingsymbol', 'trading symbol', 'scrip', 'scrip name', 'instrument', 'instrument name', 'contract', 'stock'],
  side: ['trade_type', 'trade type', 'buy/sell', 'side', 'transaction type', 'transaction_type', 'action', 'b/s', 'type'],
  qty: ['quantity', 'qty', 'filled qty', 'traded qty', 'trade qty', 'units'],
  price: ['price', 'trade price', 'avg price', 'average price', 'rate', 'traded price', 'fill price'],
  orderId: ['order_id', 'order id', 'order no', 'order number', 'exchange order id'],
  tradeId: ['trade_id', 'trade id', 'trade no', 'trade number', 'execution id', 'fill id'],
  segment: ['segment', 'product', 'instrument type', 'series'],
  exchange: ['exchange'],
  fees: ['charges', 'total charges', 'fees', 'brokerage and charges', 'total_charges'],
};

/** Best-effort header to field guess. The user confirms or edits it in the UI. */
export function guessColumnMap(headers: string[]): ColumnMap {
  const map: ColumnMap = {};
  const lower = headers.map((h) => h.trim().toLowerCase().replace(/^\uFEFF/, ''));
  const used = new Set<number>();
  (Object.keys(SYNONYMS) as ExecField[]).forEach((field) => {
    for (const syn of SYNONYMS[field]) {
      const i = lower.findIndex((h, idx) => !used.has(idx) && h === syn);
      if (i >= 0) {
        map[field] = headers[i];
        used.add(i);
        return;
      }
    }
  });
  // A bare "date" column holding full date-times is the execution time.
  if (!map.time && map.date) {
    map.time = map.date;
    delete map.date;
  }
  return map;
}

export interface BrokerPreset {
  id: string;
  name: string;
  verified: boolean;
  note: string;
  map: ColumnMap;
}

export const BROKER_PRESETS: BrokerPreset[] = [
  {
    id: 'zerodha',
    name: 'Zerodha Console tradebook',
    verified: true,
    note: 'Console → Reports → Tradebook → CSV. Columns: symbol, isin, trade_date, exchange, segment, series, trade_type, auction, quantity, price, trade_id, order_id, order_execution_time.',
    map: { time: 'order_execution_time', date: 'trade_date', symbol: 'symbol', side: 'trade_type', qty: 'quantity', price: 'price', orderId: 'order_id', tradeId: 'trade_id', segment: 'segment', exchange: 'exchange' },
  },
  {
    id: 'generic',
    name: 'Upstox · Dhan · Angel One · Groww · other',
    verified: false,
    note: 'Export schemas for these brokers were not verified against official samples, so there is no fixed preset. Export the trade/tradebook report as CSV and confirm the column mapping.',
    map: {},
  },
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Robust date-time parser for common Indian broker formats. Returns local ISO (seconds) or null. */
export function parseDateTime(dateText: string, timeText?: string): string | null {
  const raw = `${dateText ?? ''} ${timeText ?? ''}`.trim().replace(/\s+/g, ' ');
  if (!raw) return null;
  let y: number;
  let mo: number;
  let d: number;
  let rest = '';
  let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](.*))?$/);
  if (m) {
    y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4] ?? '';
  } else if ((m = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[T ,]+(.*))?$/))) {
    d = +m[1]; mo = +m[2]; y = +m[3]; rest = m[4] ?? '';
  } else if ((m = raw.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ,]+(\d{4})(?:[T ,]+(.*))?$/))) {
    const idx = MONTHS.indexOf(m[2].toLowerCase());
    if (idx < 0) return null;
    d = +m[1]; mo = idx + 1; y = +m[3]; rest = m[4] ?? '';
  } else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let hh = 0;
  let mm = 0;
  let ss = 0;
  const t = rest.replace(/(\.\d+)?([+-]\d{2}:?\d{2}|Z)?$/, '').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?$/);
  if (rest && !t) return null;
  if (t) {
    hh = +t[1]; mm = +t[2]; ss = t[3] ? +t[3] : 0;
    const ap = t[4]?.toLowerCase();
    if (ap === 'pm' && hh < 12) hh += 12;
    if (ap === 'am' && hh === 12) hh = 0;
    if (hh > 23 || mm > 59 || ss > 59) return null;
  }
  const check = new Date(y, mo - 1, d);
  if (check.getMonth() !== mo - 1) return null;
  const p = (n: number) => `${n}`.padStart(2, '0');
  return `${y}-${p(mo)}-${p(d)}T${p(hh)}:${p(mm)}:${p(ss)}`;
}

const toNum = (v: unknown): number => {
  const s = String(v ?? '').replace(/[,₹\s]/g, '');
  return s === '' ? NaN : Number(s);
};

export function executionsFromRows(rows: Record<string, string>[], map: ColumnMap): { execs: Execution[]; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const execs: Execution[] = [];
  const occurrences = new Map<string, number>();
  rows.forEach((row, index) => {
    const rowNo = index + 2;
    const get = (f: ExecField) => (map[f] ? String(row[map[f] as string] ?? '').trim() : '');
    const symbol = get('symbol').toUpperCase();
    const sideRaw = get('side').toLowerCase();
    const side = /^(b|buy|bought|purchase)\b/.test(sideRaw) ? 'buy' : /^(s|sell|sold|sale)\b/.test(sideRaw) ? 'sell' : null;
    const qty = Math.abs(toNum(get('qty')));
    const price = toNum(get('price'));
    const timeCell = get('time');
    const dateCell = get('date');
    // If the time column holds only a time-of-day, combine it with the date column.
    const time = /^\d{1,2}:\d{2}/.test(timeCell) ? parseDateTime(dateCell, timeCell) : parseDateTime(timeCell || dateCell);
    if (!symbol) return void issues.push({ row: rowNo, message: 'Missing symbol.' });
    if (!side) return void issues.push({ row: rowNo, message: `Side must be BUY or SELL, got "${get('side')}".` });
    if (!(qty > 0)) return void issues.push({ row: rowNo, message: 'Quantity must be a positive number.' });
    if (!Number.isFinite(price) || price < 0) return void issues.push({ row: rowNo, message: 'Price must be a number.' });
    if (!time) return void issues.push({ row: rowNo, message: `Unreadable execution time "${timeCell || dateCell}".` });
    const tradeId = get('tradeId') || null;
    const orderId = get('orderId') || null;
    let key: string;
    if (tradeId) key = `${symbol}#${tradeId}`;
    else {
      // ponytail: without a broker trade ID, identical fills in one second are indistinguishable;
      // the occurrence counter keeps them separate and makes re-imports of the same file idempotent.
      const base = `${time}|${symbol}|${side}|${qty}|${price}|${orderId ?? ''}`;
      const n = (occurrences.get(base) ?? 0) + 1;
      occurrences.set(base, n);
      key = `${base}#${n}`;
    }
    const fees = toNum(get('fees'));
    execs.push({
      key,
      row: rowNo,
      time,
      symbol,
      side,
      qty,
      price,
      segment: segmentFromSymbol(symbol, get('segment') || null),
      orderId,
      exchange: get('exchange') || null,
      fees: Number.isFinite(fees) ? fees : null,
    });
  });
  return { execs, issues };
}

export interface ExecutionImport extends ParseResult {
  open: OpenPosition[];
  report: Reconciliation | null;
}

export function importExecutions(
  rows: Record<string, string>[],
  map: ColumnMap,
  opts: { batchId: string; known?: Set<string>; label?: string; detected?: ParseResult['detected'] },
): ExecutionImport {
  const missing = EXEC_FIELDS.filter((f) => f.required && !map[f.key]);
  if (missing.length > 0) {
    return {
      trades: [],
      open: [],
      report: null,
      totalRows: rows.length,
      detected: opts.detected ?? 'executions',
      issues: [{ row: 0, message: `Map the required columns first: ${missing.map((x) => x.label).join(', ')}.` }],
    };
  }
  const { execs, issues } = executionsFromRows(rows, map);
  const matched = matchExecutions(execs, { batchId: opts.batchId, known: opts.known, invalidRows: issues.length, sourceLabel: opts.label });
  matched.open.forEach((o) => {
    issues.push({ row: 0, message: `${o.symbol}: open ${o.direction.toLowerCase()} position of ${o.qty} @ ${o.avgPrice}. Unmatched fills are kept as an open position, not a closed trade.` });
  });
  if (matched.report.duplicatesSkipped > 0) issues.push({ row: 0, message: `${matched.report.duplicatesSkipped} duplicate execution(s) in this file were skipped.` });
  if (matched.report.alreadyImported > 0) issues.push({ row: 0, message: `${matched.report.alreadyImported} execution(s) were already imported earlier and were skipped.` });
  return { trades: matched.trades, open: matched.open, report: matched.report, issues, totalRows: rows.length, detected: opts.detected ?? 'executions' };
}

export function readCsv(text: string): { headers: string[]; rows: Record<string, string>[]; error: string | null } {
  const result = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, '').trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = result.meta.fields ?? [];
  if (headers.length === 0) return { headers, rows: [], error: result.errors[0]?.message ?? 'No header row found.' };
  return { headers, rows: result.data, error: null };
}

export function isZerodhaTradebook(headers: string[]): boolean {
  const h = cleanHeaders(headers);
  return h.includes('trade_type') && h.includes('order_execution_time') && h.includes('symbol');
}

/** Zerodha Console tradebook (one row per fill) into FIFO round trips with calculated charges. */
export function parseZerodhaTradebook(text: string, opts: { batchId?: string; known?: Set<string> } = {}): ExecutionImport {
  const { headers, rows } = readCsv(text);
  if (!isZerodhaTradebook(headers)) {
    return { trades: [], open: [], report: null, issues: [{ row: 0, message: 'This does not look like a Zerodha Console tradebook.' }], detected: 'unknown', totalRows: rows.length };
  }
  const preset = BROKER_PRESETS[0].map;
  const present = new Set(headers);
  const map: ColumnMap = {};
  (Object.keys(preset) as ExecField[]).forEach((k) => {
    if (present.has(preset[k] as string)) map[k] = preset[k];
  });
  return importExecutions(rows, map, { batchId: opts.batchId ?? `zerodha-${Date.now()}`, known: opts.known, label: 'Zerodha tradebook', detected: 'zerodha' });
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
    tags: (t.tags ?? []).join(';'),
  }));
  // escapeFormulae: cells starting with = + - @ are prefixed so spreadsheets do not execute them.
  return Papa.unparse(rows, { escapeFormulae: true });
}
