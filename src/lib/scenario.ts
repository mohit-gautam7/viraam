export interface ScenarioInputs {
  capital: number;
  winRate: number;
  avgWinR: number;
  avgLossR: number;
  tradesPerWeek: number;
  costPerTrade: number;
  riskPct: number;
  weeks: number;
  simulations: number;
}

export interface ScenarioResult {
  weeks: number[];
  p10: number[];
  p50: number[];
  p90: number[];
  finalP10: number;
  finalP50: number;
  finalP90: number;
  expected: number;
  probProfit: number;
  probDrawdown20: number;
  probDrawdown30: number;
  medianMaxDrawdown: number;
  breakEvenWinRate: number;
  avgTradesPerWeek: number;
}

export const DEFAULT_SCENARIO: ScenarioInputs = {
  capital: 500000,
  winRate: 46,
  avgWinR: 1.7,
  avgLossR: 1,
  tradesPerWeek: 9,
  costPerTrade: 420,
  riskPct: 1,
  weeks: 52,
  simulations: 500,
};

function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}

/**
 * Seeded Monte Carlo. It is a scenario tool, not a forecast: every path uses the
 * user's assumptions unchanged, with no market data or return prediction.
 */
export function runScenario(inputs: ScenarioInputs): ScenarioResult {
  const random = mulberry32(20261127);
  const sims = Math.max(50, Math.min(2000, Math.round(inputs.simulations)));
  const weeks = Math.max(4, Math.min(260, Math.round(inputs.weeks)));
  const paths: number[][] = [];
  let profitable = 0;
  let dd20 = 0;
  let dd30 = 0;
  const maxDrawdowns: number[] = [];

  for (let s = 0; s < sims; s += 1) {
    let equity = inputs.capital;
    let peak = equity;
    let maxDD = 0;
    const path: number[] = [equity];
    for (let w = 0; w < weeks; w += 1) {
      const tradeCount = Math.max(0, Math.round(inputs.tradesPerWeek * (0.7 + random() * 0.6)));
      for (let t = 0; t < tradeCount; t += 1) {
        const riskAmount = equity * (inputs.riskPct / 100);
        const win = random() * 100 < inputs.winRate;
        const r = win ? inputs.avgWinR : -inputs.avgLossR;
        equity += r * riskAmount - inputs.costPerTrade;
        equity = Math.max(0, equity);
      }
      peak = Math.max(peak, equity);
      maxDD = Math.max(maxDD, peak > 0 ? ((peak - equity) / peak) * 100 : 100);
      path.push(equity);
    }
    paths.push(path);
    const final = equity;
    if (final > inputs.capital) profitable += 1;
    if (maxDD >= 20) dd20 += 1;
    if (maxDD >= 30) dd30 += 1;
    maxDrawdowns.push(maxDD);
  }

  const atWeek = (w: number) => paths.map((p) => p[w]).sort((a, b) => a - b);
  const series = Array.from({ length: weeks + 1 }, (_, w) => atWeek(w));
  const finalSorted = series[series.length - 1];
  const median = percentile(finalSorted, 0.5);
  const costInR = inputs.costPerTrade / Math.max(1, inputs.capital * (inputs.riskPct / 100));
  const breakEven = (inputs.avgLossR + costInR) / (inputs.avgWinR + inputs.avgLossR);

  return {
    weeks: Array.from({ length: weeks + 1 }, (_, i) => i),
    p10: series.map((s) => percentile(s, 0.1)),
    p50: series.map((s) => percentile(s, 0.5)),
    p90: series.map((s) => percentile(s, 0.9)),
    finalP10: percentile(finalSorted, 0.1),
    finalP50: median,
    finalP90: percentile(finalSorted, 0.9),
    expected: paths.reduce((s, p) => s + p[p.length - 1], 0) / sims,
    probProfit: (profitable / sims) * 100,
    probDrawdown20: (dd20 / sims) * 100,
    probDrawdown30: (dd30 / sims) * 100,
    medianMaxDrawdown: percentile(maxDrawdowns.sort((a, b) => a - b), 0.5),
    breakEvenWinRate: Math.min(95, Math.max(0, breakEven * 100)),
    avgTradesPerWeek: inputs.tradesPerWeek,
  };
}
