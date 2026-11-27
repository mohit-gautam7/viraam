// Scenario Lab engines that work on the trader's *own* trades.
//
// 1. Historical what-if: replays the journal chronologically under different rules and
//    mechanically filters / resizes trades. This is a filter, not a causal counterfactual —
//    in reality later trades might have been different had earlier ones been skipped.
// 2. Block bootstrap Monte Carlo: resamples blocks of consecutive trade results (keeps
//    streaks together) to show a range of paths. No market data, no return forecast.
import type { AnnotatedTrade } from './rules';
import { mulberry32 } from './isolationForest';

export interface WhatIfRules {
  /** null = no limit */
  maxTradesPerDay: number | null;
  /** Stop for the day once kept net P&L ≤ −(capital × pct). */
  dailyLossCapPct: number | null;
  /** Minutes to wait after a losing trade closes. */
  cooldownMin: number | null;
  /** Stop for the day after N consecutive losses. */
  maxConsecutiveLosses: number | null;
  /** Scale down trades whose planned risk exceeds this % of capital (P&L scales linearly). */
  riskCapPct: number | null;
  windowStart: string | null;
  windowEnd: string | null;
  /** Stress: multiply recorded charges. */
  costMultiplier: number;
  /** Stress: extra slippage in ₹ per kept trade. */
  slippagePerTrade: number;
}

export const NO_CHANGE: WhatIfRules = {
  maxTradesPerDay: null,
  dailyLossCapPct: null,
  cooldownMin: null,
  maxConsecutiveLosses: null,
  riskCapPct: null,
  windowStart: null,
  windowEnd: null,
  costMultiplier: 1,
  slippagePerTrade: 0,
};

export type SkipReason = 'trade-cap' | 'loss-cap' | 'cooldown' | 'loss-streak' | 'window';

export const SKIP_LABELS: Record<SkipReason | 'resized', string> = {
  'trade-cap': 'Daily trade limit',
  'loss-cap': 'Daily loss cap',
  cooldown: 'Cooldown after loss',
  'loss-streak': 'Consecutive-loss stop',
  window: 'Outside trading hours',
  resized: 'Risk cap (resized)',
};

export interface WhatIfRow {
  id: string;
  date: string;
  day: string;
  symbol: string;
  action: 'kept' | 'skipped' | 'resized';
  reason: SkipReason | 'resized' | null;
  originalNet: number;
  newNet: number;
  scale: number;
}

export interface WhatIfPoint {
  i: number;
  date: string;
  original: number;
  hypothetical: number;
}

export interface WhatIfSummary {
  originalNet: number;
  newNet: number;
  delta: number;
  kept: number;
  skipped: number;
  resized: number;
  avoidedLosers: number;
  avoidedLoss: number;
  missedWinners: number;
  missedProfit: number;
  originalCosts: number;
  newCosts: number;
  originalMaxDD: number;
  newMaxDD: number;
  originalMaxDDPct: number;
  newMaxDDPct: number;
  triggered: Record<string, number>;
}

export interface WhatIfResult {
  rows: WhatIfRow[];
  curve: WhatIfPoint[];
  summary: WhatIfSummary;
}

function exitMs(t: AnnotatedTrade): number {
  if (t.exitDate) return new Date(t.exitDate).getTime();
  return new Date(t.date).getTime() + Math.max(0, t.durationMin) * 60000;
}

function maxDrawdown(series: number[], capital: number): { abs: number; pct: number } {
  let peak = 0;
  let abs = 0;
  let pct = 0;
  for (const v of series) {
    peak = Math.max(peak, v);
    abs = Math.max(abs, peak - v);
    if (capital + peak > 0) pct = Math.max(pct, ((peak - v) / (capital + peak)) * 100);
  }
  return { abs, pct };
}

export function simulateWhatIf(sorted: AnnotatedTrade[], capital: number, w: WhatIfRules): WhatIfResult {
  const rows: WhatIfRow[] = [];
  const triggered: Record<string, number> = {};
  let day = '';
  let dayCount = 0;
  let dayNet = 0;
  let streak = 0;
  let lastLossExit = -Infinity;
  let stoppedForDay: SkipReason | null = null;

  for (const t of sorted) {
    if (t.day !== day) {
      day = t.day;
      dayCount = 0;
      dayNet = 0;
      streak = 0;
      lastLossExit = -Infinity;
      stoppedForDay = null;
    }
    const time = t.date.slice(11, 16);
    const entryMs = new Date(t.date).getTime();
    let reason: SkipReason | null = stoppedForDay;
    if (!reason && w.windowStart && time < w.windowStart) reason = 'window';
    if (!reason && w.windowEnd && time > w.windowEnd) reason = 'window';
    if (!reason && w.maxTradesPerDay != null && dayCount >= w.maxTradesPerDay) reason = 'trade-cap';
    if (!reason && w.cooldownMin != null && entryMs < lastLossExit + w.cooldownMin * 60000) reason = 'cooldown';

    const recordedCosts = t.costs;
    if (reason) {
      triggered[reason] = (triggered[reason] ?? 0) + 1;
      rows.push({ id: t.id, date: t.date, day: t.day, symbol: t.symbol, action: 'skipped', reason, originalNet: t.net, newNet: 0, scale: 0 });
      continue;
    }

    let scale = 1;
    if (w.riskCapPct != null && t.plannedRisk > 0) {
      const cap = (capital * w.riskCapPct) / 100;
      if (t.plannedRisk > cap) scale = cap / t.plannedRisk;
    }
    // ponytail: linear scaling of P&L and charges with size ignores lot rounding and per-order flat brokerage.
    const net = t.grossPnl * scale - recordedCosts * scale * w.costMultiplier - w.slippagePerTrade;
    const action = scale < 1 ? 'resized' : 'kept';
    if (action === 'resized') triggered.resized = (triggered.resized ?? 0) + 1;
    rows.push({ id: t.id, date: t.date, day: t.day, symbol: t.symbol, action, reason: action === 'resized' ? 'resized' : null, originalNet: t.net, newNet: net, scale });

    dayCount += 1;
    dayNet += net;
    if (net < 0) {
      streak += 1;
      lastLossExit = exitMs(t);
    } else streak = 0;
    if (w.dailyLossCapPct != null && dayNet <= -(capital * w.dailyLossCapPct) / 100) stoppedForDay = 'loss-cap';
    else if (w.maxConsecutiveLosses != null && streak >= w.maxConsecutiveLosses) stoppedForDay = 'loss-streak';
  }

  let o = 0;
  let h = 0;
  const curve: WhatIfPoint[] = rows.map((r, i) => {
    o += r.originalNet;
    h += r.newNet;
    return { i: i + 1, date: r.day, original: o, hypothetical: h };
  });
  const skipped = rows.filter((r) => r.action === 'skipped');
  const dO = maxDrawdown(curve.map((c) => c.original), capital);
  const dH = maxDrawdown(curve.map((c) => c.hypothetical), capital);
  const byId = new Map(sorted.map((t) => [t.id, t]));
  return {
    rows,
    curve,
    summary: {
      originalNet: o,
      newNet: h,
      delta: h - o,
      kept: rows.filter((r) => r.action === 'kept').length,
      skipped: skipped.length,
      resized: rows.filter((r) => r.action === 'resized').length,
      avoidedLosers: skipped.filter((r) => r.originalNet < 0).length,
      avoidedLoss: -skipped.filter((r) => r.originalNet < 0).reduce((s, r) => s + r.originalNet, 0),
      missedWinners: skipped.filter((r) => r.originalNet > 0).length,
      missedProfit: skipped.filter((r) => r.originalNet > 0).reduce((s, r) => s + r.originalNet, 0),
      originalCosts: sorted.reduce((s, t) => s + t.costs, 0),
      newCosts: rows.reduce((s, r) => s + (r.action === 'skipped' ? 0 : (byId.get(r.id)?.costs ?? 0) * r.scale * w.costMultiplier + w.slippagePerTrade), 0),
      originalMaxDD: dO.abs,
      newMaxDD: dH.abs,
      originalMaxDDPct: dO.pct,
      newMaxDDPct: dH.pct,
      triggered,
    },
  };
}

// ---------------------------------------------------------------------------
// Block bootstrap Monte Carlo on trade results
// ---------------------------------------------------------------------------

export interface BootstrapOptions {
  capital: number;
  horizon: number;
  paths: number;
  blockLength: number;
  seed: number;
  /** Stress: multiply each result's deviation from the mean (volatility). */
  volatility: number;
  /** Stress: prepend this many average-loss trades to every path. */
  lossShock: number;
  /** Drawdown threshold (%) for the crossing probability. */
  ddThresholdPct: number;
}

export interface BootstrapResult {
  steps: number[];
  p10: number[];
  p50: number[];
  p90: number[];
  finalP10: number;
  finalP50: number;
  finalP90: number;
  probLoss: number;
  probCrossDD: number;
  ddP50: number;
  ddP90: number;
  ddHistogram: { bucket: string; count: number }[];
  n: number;
}

function pctile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

export function blockBootstrap(results: number[], o: BootstrapOptions): BootstrapResult | null {
  if (results.length < 10) return null;
  const random = mulberry32(o.seed);
  const mean = results.reduce((s, v) => s + v, 0) / results.length;
  const stressed = results.map((v) => mean + (v - mean) * o.volatility);
  const avgLoss = (() => {
    const l = results.filter((v) => v < 0);
    return l.length ? l.reduce((s, v) => s + v, 0) / l.length : 0;
  })();
  const L = Math.max(1, Math.min(o.blockLength, results.length));
  const H = o.horizon;
  const paths: number[][] = [];
  const finals: number[] = [];
  const dds: number[] = [];
  let crossed = 0;
  for (let p = 0; p < o.paths; p += 1) {
    const path = [o.capital];
    let eq = o.capital;
    let peak = eq;
    let dd = 0;
    const push = (v: number) => {
      eq = Math.max(0, eq + v);
      peak = Math.max(peak, eq);
      dd = Math.max(dd, peak > 0 ? ((peak - eq) / peak) * 100 : 100);
      path.push(eq);
    };
    for (let k = 0; k < o.lossShock && path.length <= H; k += 1) push(avgLoss);
    while (path.length <= H) {
      const start = Math.floor(random() * (stressed.length - L + 1));
      for (let j = 0; j < L && path.length <= H; j += 1) push(stressed[start + j]);
    }
    paths.push(path);
    finals.push(eq);
    dds.push(dd);
    if (dd >= o.ddThresholdPct) crossed += 1;
  }
  const steps = Array.from({ length: H + 1 }, (_, i) => i);
  const at = (i: number) => paths.map((p) => p[i]).sort((a, b) => a - b);
  const cols = steps.map(at);
  const fin = [...finals].sort((a, b) => a - b);
  const ddSorted = [...dds].sort((a, b) => a - b);
  const buckets = [0, 5, 10, 15, 20, 30, 50];
  const ddHistogram = buckets.map((b, i) => {
    const hi = buckets[i + 1] ?? Infinity;
    return { bucket: hi === Infinity ? `${b}%+` : `${b}–${hi}%`, count: dds.filter((d) => d >= b && d < hi).length };
  });
  return {
    steps,
    p10: cols.map((c) => pctile(c, 0.1)),
    p50: cols.map((c) => pctile(c, 0.5)),
    p90: cols.map((c) => pctile(c, 0.9)),
    finalP10: pctile(fin, 0.1),
    finalP50: pctile(fin, 0.5),
    finalP90: pctile(fin, 0.9),
    probLoss: (finals.filter((f) => f < o.capital).length / o.paths) * 100,
    probCrossDD: (crossed / o.paths) * 100,
    ddP50: pctile(ddSorted, 0.5),
    ddP90: pctile(ddSorted, 0.9),
    ddHistogram,
    n: results.length,
  };
}

/**
 * Risk surface for the 3D view: median max drawdown (%) across a grid of
 * risk-per-trade (% of capital) × volatility multiplier, bootstrapping the trader's own R-multiples.
 * z = median over paths of max drawdown when each trade risks `risk%` of current equity.
 */
export function riskSurface(rMultiples: number[], opts: { risks: number[]; vols: number[]; horizon: number; paths: number; seed: number }): number[][] {
  if (rMultiples.length < 10) return [];
  const mean = rMultiples.reduce((s, v) => s + v, 0) / rMultiples.length;
  return opts.vols.map((vol) =>
    opts.risks.map((risk) => {
      const random = mulberry32(opts.seed);
      const dds: number[] = [];
      for (let p = 0; p < opts.paths; p += 1) {
        let eq = 1;
        let peak = 1;
        let dd = 0;
        for (let i = 0; i < opts.horizon; i += 1) {
          const r = mean + (rMultiples[Math.floor(random() * rMultiples.length)] - mean) * vol;
          eq = Math.max(0, eq * (1 + (risk / 100) * r));
          peak = Math.max(peak, eq);
          dd = Math.max(dd, ((peak - eq) / peak) * 100);
        }
        dds.push(dd);
      }
      dds.sort((a, b) => a - b);
      return pctile(dds, 0.5);
    }),
  );
}
