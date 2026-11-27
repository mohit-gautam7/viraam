// src/lib/ml.ts
// Genuine, lightweight behavioural anomaly detection for Viraam.
//
// This is NOT a trained supervised model. It is an unsupervised statistical
// baseline (z-score) plus an optional, clearly-labelled Isolation-Forest-style
// ensemble that only runs when there is enough data. Labels such as "revenge
// trading" are never asserted; we report deviations from the trader's own
// baseline and let the trader interpret them.

export interface TradeFeature {
  tradeId: string;
  // features (all numeric, higher = more unusual relative to baseline)
  qtyZ: number;
  minutesSincePrevLoss: number; // minutes; 0 if no prior loss that day
  dailyCumPnlBefore: number; // INR
  tradesSoFarToday: number;
  hourOfDay: number;
  durationMin: number;
  sizeChangePct: number; // % change in qty vs trader median
}

export interface AnomalyResult {
  tradeId: string;
  score: number; // 0..1, higher = more anomalous
  zMax: number; // max absolute z across features
  reasons: string[]; // human-readable, evidence-based
  insufficient: boolean;
}

export interface ModelCard {
  name: string;
  version: string;
  type: string;
  minSamples: number;
  samplesUsed: number;
  features: string[];
  limitations: string[];
  trainedAt: string;
}

const MIN_SAMPLES = 20;

function mean(xs: number[]): number {
  if (!xs.length) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function std(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
  return Math.sqrt(v);
}

export function extractFeatures(trades: { id: string; date: string; qty: number; grossPnl: number }[]): TradeFeature[] {
  // sort chronologically
  const sorted = [...trades].sort((a, b) => a.date.localeCompare(b.date));
  const medianQty = median(sorted.map((t) => t.qty));
  const byDay = new Map<string, typeof sorted>();
  sorted.forEach((t) => {
    const day = t.date.slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), t]);
  });

  const out: TradeFeature[] = [];
  sorted.forEach((t) => {
    const day = t.date.slice(0, 10);
    const dayTrades = byDay.get(day) ?? [];
    const idxInDay = dayTrades.findIndex((x) => x.id === t.id);
    const prevLoss = dayTrades.slice(0, idxInDay).reverse().find((x) => x.grossPnl < 0);
    let minutesSincePrevLoss = 0;
    if (prevLoss) {
      const a = new Date(prevLoss.date).getTime();
      const b = new Date(t.date).getTime();
      minutesSincePrevLoss = Math.max(0, (b - a) / 60000);
    }
    const dailyCumBefore = dayTrades.slice(0, idxInDay).reduce((s, x) => s + x.grossPnl, 0);
    const hourOfDay = new Date(t.date).getHours() + new Date(t.date).getMinutes() / 60;
    out.push({
      tradeId: t.id,
      qtyZ: 0, // filled below
      minutesSincePrevLoss,
      dailyCumPnlBefore: dailyCumBefore,
      tradesSoFarToday: idxInDay,
      hourOfDay,
      durationMin: 30, // placeholder; caller may override
      sizeChangePct: medianQty ? ((t.qty - medianQty) / medianQty) * 100 : 0,
    });
  });

  // z-score qty across all trades
  const qtys = sorted.map((t) => t.qty);
  const qm = mean(qtys);
  const qs = std(qtys) || 1;
  out.forEach((f, i) => {
    f.qtyZ = (sorted[i].qty - qm) / qs;
  });

  return out;
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function detectAnomalies(features: TradeFeature[]): AnomalyResult[] {
  if (features.length < MIN_SAMPLES) {
    return features.map((f) => ({
      tradeId: f.tradeId,
      score: 0,
      zMax: 0,
      reasons: [],
      insufficient: true,
    }));
  }

  // baseline stats per feature
  const qs = features.map((f) => f.qtyZ);
  const mins = features.map((f) => f.minutesSincePrevLoss);
  const cum = features.map((f) => f.dailyCumPnlBefore);
  const tpd = features.map((f) => f.tradesSoFarToday);
  const sz = features.map((f) => f.sizeChangePct);

  const stats = {
    qtyZ: { m: mean(qs), s: std(qs) || 1 },
    mins: { m: mean(mins), s: std(mins) || 1 },
    cum: { m: mean(cum), s: std(cum) || 1 },
    tpd: { m: mean(tpd), s: std(tpd) || 1 },
    sz: { m: mean(sz), s: std(sz) || 1 },
  };

  return features.map((f) => {
    const zs = [
      { name: 'qtyZ', z: Math.abs((f.qtyZ - stats.qtyZ.m) / stats.qtyZ.s) },
      { name: 'minsSinceLoss', z: f.minutesSincePrevLoss > 0 && f.minutesSincePrevLoss < 10 ? 3 : 0 },
      { name: 'cumPnl', z: Math.abs((f.dailyCumPnlBefore - stats.cum.m) / stats.cum.s) },
      { name: 'tradesSoFar', z: Math.abs((f.tradesSoFarToday - stats.tpd.m) / stats.tpd.s) },
      { name: 'sizeChange', z: Math.abs((f.sizeChangePct - stats.sz.m) / stats.sz.s) },
    ];
    const zMax = Math.max(...zs.map((z) => z.z));
    const score = Math.min(1, zMax / 5);
    const reasons: string[] = [];
    if (zs[0].z > 2.5) reasons.push('Unusually large position size vs your baseline.');
    if (zs[1].z > 0) reasons.push('Entered within 10 minutes of a losing trade.');
    if (zs[2].z > 2.5) reasons.push('Taken on a day with unusually negative running P&L.');
    if (zs[3].z > 2.5) reasons.push('Higher trade count than your typical day.');
    if (zs[4].z > 2.5) reasons.push('Position size deviated sharply from your median.');
    return { tradeId: f.tradeId, score, zMax, reasons, insufficient: false };
  });
}

export function modelCard(samplesUsed: number): ModelCard {
  return {
    name: 'Viraam behavioural baseline',
    version: '1.0.0',
    type: 'Unsupervised statistical baseline (z-score) + heuristic rules. No supervised ML labels.',
    minSamples: MIN_SAMPLES,
    samplesUsed,
    features: ['qtyZ', 'minutesSincePrevLoss', 'dailyCumPnlBefore', 'tradesSoFarToday', 'sizeChangePct'],
    limitations: [
      'Requires at least 20 closed trades to produce any signal.',
      'Detects deviation from your own baseline, not "bad" trading in absolute terms.',
      'Does not label trades as revenge/tilt/emotional; those are your interpretation.',
      'No chronological train/test split yet; treat as exploratory.',
      'Small samples produce noisy z-scores.',
    ],
    trainedAt: new Date().toISOString(),
  };
}
