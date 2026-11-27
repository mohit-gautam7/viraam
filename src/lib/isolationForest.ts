// Unsupervised anomaly model for VIRAAM: Isolation Forest (Liu, Ting & Zhou, 2008),
// implemented in TypeScript so it runs in the browser on the user's own journal.
// Reference: https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html
//
// What it does: ranks trades by how *unusual their pre-entry context* is relative to the
// trader's own history. What it does not do: label emotion, skill or intent, or predict P&L.
// There are no ground-truth labels, so no accuracy is claimed; see docs/ML_EVALUATION.md.
import type { AnnotatedTrade } from './rules';
import type { Rules } from './types';

export const MODEL_VERSION = 'iforest-1.0.0';
export const MIN_TRADES = 60;

export interface FeatureDef {
  key: string;
  label: string;
  unit: string;
}

/** Pre-trade features only: every value is known before the entry it describes (no future leakage). */
export const FEATURES: FeatureDef[] = [
  { key: 'riskPct', label: 'Planned risk', unit: '% of capital' },
  { key: 'sizeVsBaseline', label: 'Risk vs your recent median', unit: '× (prior 20 trades)' },
  { key: 'minsSinceLoss', label: 'Minutes since last loss (same day)', unit: 'min, capped 240' },
  { key: 'minsSinceTrade', label: 'Minutes since previous trade (same day)', unit: 'min, capped 240' },
  { key: 'lossStreak', label: 'Losing streak before entry (same day)', unit: 'trades' },
  { key: 'tradeOfDay', label: 'Trade number of the day', unit: '#' },
  { key: 'dayPnlR', label: 'Day P&L before entry', unit: 'R (per-trade risk budget)' },
  { key: 'hour', label: 'Entry time', unit: 'hour of day' },
  { key: 'riskUsedToday', label: 'Risk already taken today', unit: '× daily loss limit' },
];

export type FeatureRow = number[];

function exitTime(t: AnnotatedTrade): number {
  if (t.exitDate) return new Date(t.exitDate).getTime();
  return new Date(t.date).getTime() + Math.max(0, t.durationMin) * 60000;
}

function median(xs: number[]): number {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (s.length === 0) return NaN;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Feature matrix in chronological order. Only information available before each entry is used. */
export function buildFeatures(sorted: AnnotatedTrade[], rules: Rules): FeatureRow[] {
  const riskBudget = Math.max(1, (rules.capital * rules.riskPerTradePct) / 100);
  const dailyLimit = Math.max(1, (rules.capital * rules.dailyLossLimitPct) / 100);
  const rows: FeatureRow[] = [];
  sorted.forEach((t, i) => {
    const entry = new Date(t.date).getTime();
    // Same-day trades that had already closed before this entry.
    const sameDayPrior = sorted.slice(0, i).filter((p) => p.day === t.day);
    const closedBefore = sameDayPrior.filter((p) => exitTime(p) <= entry);
    const lastLoss = [...closedBefore].reverse().find((p) => p.net < 0);
    const lastTrade = sameDayPrior[sameDayPrior.length - 1];
    let streak = 0;
    for (const p of [...closedBefore].reverse()) {
      if (p.net < 0) streak += 1;
      else break;
    }
    const prior = sorted.slice(Math.max(0, i - 20), i).map((p) => p.plannedRisk).filter((x) => x > 0);
    const base = median(prior);
    const risk = t.plannedRisk > 0 ? t.plannedRisk : NaN;
    rows.push([
      (risk / rules.capital) * 100,
      Number.isFinite(base) && base > 0 && Number.isFinite(risk) ? risk / base : 1,
      lastLoss ? Math.min(240, Math.max(0, (entry - exitTime(lastLoss)) / 60000)) : 240,
      lastTrade ? Math.min(240, Math.max(0, (entry - new Date(lastTrade.date).getTime()) / 60000)) : 240,
      streak,
      sameDayPrior.length + 1,
      closedBefore.reduce((s, p) => s + p.net, 0) / riskBudget,
      Number(t.date.slice(11, 13)) + Number(t.date.slice(14, 16)) / 60,
      sameDayPrior.reduce((s, p) => s + Math.max(0, p.plannedRisk), 0) / dailyLimit,
    ]);
  });
  return rows;
}

// ---------------------------------------------------------------------------
// Isolation Forest
// ---------------------------------------------------------------------------

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Average path length of an unsuccessful BST search, c(n). */
export function cFactor(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

type Node =
  | { leaf: true; size: number }
  | { leaf: false; feature: number; split: number; left: Node; right: Node };

function buildTree(data: FeatureRow[], depth: number, maxDepth: number, random: () => number): Node {
  if (depth >= maxDepth || data.length <= 1) return { leaf: true, size: data.length };
  const dims = data[0].length;
  const candidates: number[] = [];
  for (let f = 0; f < dims; f += 1) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const r of data) {
      if (r[f] < lo) lo = r[f];
      if (r[f] > hi) hi = r[f];
    }
    if (hi > lo) candidates.push(f);
  }
  if (candidates.length === 0) return { leaf: true, size: data.length };
  const feature = candidates[Math.floor(random() * candidates.length)];
  let lo = Infinity;
  let hi = -Infinity;
  for (const r of data) {
    lo = Math.min(lo, r[feature]);
    hi = Math.max(hi, r[feature]);
  }
  const split = lo + random() * (hi - lo);
  const left = data.filter((r) => r[feature] < split);
  const right = data.filter((r) => r[feature] >= split);
  return { leaf: false, feature, split, left: buildTree(left, depth + 1, maxDepth, random), right: buildTree(right, depth + 1, maxDepth, random) };
}

function pathLength(x: FeatureRow, node: Node, depth: number): number {
  if (node.leaf) return depth + cFactor(node.size);
  return pathLength(x, x[node.feature] < node.split ? node.left : node.right, depth + 1);
}

export interface Forest {
  trees: Node[];
  sampleSize: number;
}

export function fitForest(data: FeatureRow[], opts: { trees?: number; sampleSize?: number; seed?: number } = {}): Forest {
  const random = mulberry32(opts.seed ?? 42);
  const psi = Math.min(opts.sampleSize ?? 128, data.length);
  const maxDepth = Math.ceil(Math.log2(Math.max(2, psi)));
  const trees: Node[] = [];
  for (let t = 0; t < (opts.trees ?? 150); t += 1) {
    // Sample without replacement (partial Fisher–Yates).
    const idx = data.map((_, i) => i);
    for (let i = 0; i < psi; i += 1) {
      const j = i + Math.floor(random() * (idx.length - i));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    trees.push(buildTree(idx.slice(0, psi).map((i) => data[i]), 0, maxDepth, random));
  }
  return { trees, sampleSize: psi };
}

/** Anomaly score in (0, 1]: 2^(−E[h(x)] / c(ψ)). Around 0.5 is ordinary; closer to 1 is more isolated. */
export function scoreForest(forest: Forest, x: FeatureRow): number {
  const mean = forest.trees.reduce((s, t) => s + pathLength(x, t, 0), 0) / forest.trees.length;
  return 2 ** (-mean / cFactor(forest.sampleSize));
}

// ---------------------------------------------------------------------------
// Pipeline: chronological split, train-only scaling, threshold, explanations, diagnostics
// ---------------------------------------------------------------------------

export interface Scaler {
  center: number[];
  scale: number[];
}

/** Robust scaling (median / IQR) fitted on training rows only; missing values imputed with the train median. */
export function fitScaler(rows: FeatureRow[]): Scaler {
  const dims = rows[0]?.length ?? 0;
  const center: number[] = [];
  const scale: number[] = [];
  for (let f = 0; f < dims; f += 1) {
    const col = rows.map((r) => r[f]).filter(Number.isFinite).sort((a, b) => a - b);
    const q = (p: number) => (col.length ? col[Math.min(col.length - 1, Math.floor(p * (col.length - 1)))] : 0);
    const med = col.length ? median(col) : 0;
    const iqr = q(0.75) - q(0.25);
    const mad = median(col.map((v) => Math.abs(v - med)));
    center.push(med);
    scale.push(iqr > 0 ? iqr : mad > 0 ? mad * 1.4826 : 1);
  }
  return { center, scale };
}

export function applyScaler(s: Scaler, r: FeatureRow): FeatureRow {
  return r.map((v, f) => ((Number.isFinite(v) ? v : s.center[f]) - s.center[f]) / s.scale[f]);
}

export interface Explanation {
  feature: string;
  label: string;
  unit: string;
  value: number;
  baseline: number;
  deviation: number;
}

export interface ModelTradeResult {
  tradeId: string;
  split: 'train' | 'validation' | 'test';
  score: number;
  flagged: boolean;
  rank: number;
  explanations: Explanation[];
}

export interface ModelReport {
  status: 'ok' | 'insufficient';
  version: string;
  method: string;
  n: number;
  minTrades: number;
  split: { train: number; validation: number; test: number; trainRange: [string, string]; testRange: [string, string] };
  threshold: number;
  contamination: number;
  flaggedRate: { train: number; validation: number; test: number };
  /** Spearman rank correlation of scores from two different seeds (robustness). */
  seedStability: number;
  /** Mean |Δscore| on test rows when one feature is shuffled (permutation sensitivity). */
  sensitivity: { feature: string; label: string; impact: number }[];
  runtimeMs: number;
  results: ModelTradeResult[];
  limitations: string[];
}

const CONTAMINATION = 0.1;

function spearman(a: number[], b: number[]): number {
  const rank = (xs: number[]) => {
    const order = xs.map((v, i) => [v, i] as const).sort((p, q) => p[0] - q[0]);
    const r = new Array<number>(xs.length);
    order.forEach(([, i], k) => (r[i] = k));
    return r;
  };
  const ra = rank(a);
  const rb = rank(b);
  const n = a.length;
  if (n < 2) return NaN;
  const d2 = ra.reduce((s, v, i) => s + (v - rb[i]) ** 2, 0);
  return 1 - (6 * d2) / (n * (n * n - 1));
}

function quantile(xs: number[], p: number): number {
  const s = [...xs].sort((a, b) => a - b);
  if (s.length === 0) return NaN;
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

const LIMITATIONS = [
  'Unsupervised: there are no ground-truth labels, so no accuracy, precision or probability is claimed on real journals.',
  'A high score means "unusual for you", not "wrong". Large, fast or late trades can be legitimate.',
  'Never labels emotion (revenge, tilt, FOMO). Those are interpretations left to the trader.',
  'Pre-trade features only; holding time, exit price and charges are excluded to avoid leakage.',
  'Threshold assumes ~10% of training trades are unusual (contamination). This is a product assumption.',
  'Trained per journal in the browser; results change as the journal grows. Below 60 trades the model does not run.',
];

export function runModel(sorted: AnnotatedTrade[], rules: Rules, opts: { seed?: number; trees?: number } = {}): ModelReport {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = sorted.length;
  const empty: ModelReport = {
    status: 'insufficient',
    version: MODEL_VERSION,
    method: 'Isolation Forest',
    n,
    minTrades: MIN_TRADES,
    split: { train: 0, validation: 0, test: 0, trainRange: ['', ''], testRange: ['', ''] },
    threshold: NaN,
    contamination: CONTAMINATION,
    flaggedRate: { train: NaN, validation: NaN, test: NaN },
    seedStability: NaN,
    sensitivity: [],
    runtimeMs: 0,
    results: [],
    limitations: LIMITATIONS,
  };
  if (n < MIN_TRADES) return empty;

  const raw = buildFeatures(sorted, rules);
  const nTrain = Math.floor(n * 0.6);
  const nVal = Math.floor(n * 0.2);
  const scaler = fitScaler(raw.slice(0, nTrain));
  const X = raw.map((r) => applyScaler(scaler, r));
  const train = X.slice(0, nTrain);
  const seed = opts.seed ?? 20261128;
  const forest = fitForest(train, { seed, trees: opts.trees ?? 150 });
  const scores = X.map((x) => scoreForest(forest, x));
  const threshold = quantile(scores.slice(0, nTrain), 1 - CONTAMINATION);
  const splitOf = (i: number): ModelTradeResult['split'] => (i < nTrain ? 'train' : i < nTrain + nVal ? 'validation' : 'test');

  const order = scores.map((s, i) => [s, i] as const).sort((a, b) => b[0] - a[0]);
  const rankOf = new Map(order.map(([, i], k) => [i, k + 1]));
  const results: ModelTradeResult[] = sorted.map((t, i) => ({
    tradeId: t.id,
    split: splitOf(i),
    score: scores[i],
    flagged: scores[i] >= threshold,
    rank: rankOf.get(i) ?? 0,
    explanations: FEATURES.map((f, k) => ({
      feature: f.key,
      label: f.label,
      unit: f.unit,
      value: raw[i][k],
      baseline: scaler.center[k],
      deviation: X[i][k],
    }))
      .filter((e) => Math.abs(e.deviation) >= 1.5 && Number.isFinite(e.value))
      .sort((a, b) => Math.abs(b.deviation) - Math.abs(a.deviation))
      .slice(0, 3),
  }));

  const rate = (from: number, to: number) => {
    const part = results.slice(from, to);
    return part.length ? (part.filter((r) => r.flagged).length / part.length) * 100 : NaN;
  };

  // Robustness: same data, different seed.
  const forest2 = fitForest(train, { seed: seed + 7919, trees: opts.trees ?? 150 });
  const stability = spearman(scores, X.map((x) => scoreForest(forest2, x)));

  // Sensitivity: permute one feature at a time on the held-out tail.
  const testIdx = X.map((_, i) => i).slice(nTrain);
  const rnd = mulberry32(seed + 1);
  const sensitivity = FEATURES.map((f, k) => {
    const col = testIdx.map((i) => X[i][k]);
    for (let i = col.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      [col[i], col[j]] = [col[j], col[i]];
    }
    const impact = testIdx.reduce((s, i, j) => {
      const x = [...X[i]];
      x[k] = col[j];
      return s + Math.abs(scoreForest(forest, x) - scores[i]);
    }, 0) / Math.max(1, testIdx.length);
    return { feature: f.key, label: f.label, impact };
  }).sort((a, b) => b.impact - a.impact);

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    ...empty,
    status: 'ok',
    method: `Isolation Forest · ${opts.trees ?? 150} trees · ψ=${forest.sampleSize} · robust scaling · seed ${seed}`,
    split: {
      train: nTrain,
      validation: nVal,
      test: n - nTrain - nVal,
      trainRange: [sorted[0].day, sorted[nTrain - 1].day],
      testRange: [sorted[nTrain + nVal]?.day ?? '', sorted[n - 1].day],
    },
    threshold,
    flaggedRate: { train: rate(0, nTrain), validation: rate(nTrain, nTrain + nVal), test: rate(nTrain + nVal, n) },
    seedStability: stability,
    sensitivity,
    runtimeMs: Math.round(t1 - t0),
    results,
  };
}
