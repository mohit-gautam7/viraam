// Reproducible ML evaluation report: `ML_REPORT=1 npx vitest run src/lib/mlEval.report.test.ts` (prints JSON).
// Uses the synthetic demo journal plus clearly labelled injected anomalies. No real trader data.
import { it } from 'vitest';
import { generateDemoTrades } from './demo';
import { runModel, FEATURES } from './isolationForest';
import { annotateTrades } from './rules';
import { DEFAULT_RULES, type Trade } from './types';

it.runIf(process.env.ML_REPORT)('ml evaluation report', () => {
  const base = generateDemoTrades();
  const sorted = annotateTrades(base, DEFAULT_RULES);
  const t0 = performance.now();
  const r = runModel(sorted, DEFAULT_RULES);
  const runtime = performance.now() - t0;
  const seeds = [1, 2, 3, 4, 5].map((s) => runModel(sorted, DEFAULT_RULES, { seed: s }));
  const flaggedSets = seeds.map((m) => new Set(m.results.filter((x) => x.flagged).map((x) => x.tradeId)));
  const jacc = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length / new Set([...a, ...b]).size;
  const pair: number[] = [];
  for (let i = 0; i < flaggedSets.length; i += 1) for (let j = i + 1; j < flaggedSets.length; j += 1) pair.push(jacc(flaggedSets[i], flaggedSets[j]));

  // Controlled test: inject k extreme pre-trade contexts into the test period only.
  const days = [...new Set(base.map((t) => t.date.slice(0, 10)))].slice(-8);
  const kinds: Partial<Trade>[] = [
    { plannedRisk: 30000, date: '' },
    { plannedRisk: 4500, durationMin: 2 },
  ];
  const injected: Trade[] = days.map((day, i) => ({ ...base[0], id: `inject-${i}`, date: `${day}T15:2${i % 10}`, grossPnl: -100, costs: 0, durationMin: 5, ...(i % 2 === 0 ? { plannedRisk: 30000 } : { plannedRisk: 22000 }) }));
  void kinds;
  const withInj = runModel(annotateTrades([...base, ...injected], DEFAULT_RULES), DEFAULT_RULES);
  const hits = withInj.results.filter((x) => x.tradeId.startsWith('inject-'));
  const recall = hits.filter((x) => x.flagged).length / hits.length;
  const testRows = withInj.results.filter((x) => x.split === 'test');
  const fpOnBase = testRows.filter((x) => !x.tradeId.startsWith('inject-') && x.flagged).length / testRows.filter((x) => !x.tradeId.startsWith('inject-')).length;

  // Sample-size effect: run on growing prefixes.
  const sizes = [60, 90, 120, 144].map((n) => {
    const m = runModel(sorted.slice(0, n), DEFAULT_RULES);
    return { n, status: m.status, flaggedTest: m.flaggedRate.test, stability: m.seedStability };
  });

  // eslint-disable-next-line no-console -- this report test exists to print JSON
  console.log(JSON.stringify({
    version: r.version, method: r.method, n: r.n, split: r.split, threshold: r.threshold,
    flaggedRate: r.flaggedRate, seedStabilitySpearman: r.seedStability,
    flaggedSetJaccardAcross5Seeds: { min: Math.min(...pair), mean: pair.reduce((a, b) => a + b, 0) / pair.length },
    sensitivity: r.sensitivity.map((s) => ({ feature: s.label, impact: +s.impact.toFixed(4) })),
    injected: { count: hits.length, recall, falsePositiveRateOnBaseTestRows: fpOnBase, meanRankInjected: hits.reduce((s, x) => s + x.rank, 0) / hits.length, total: withInj.n },
    sampleSize: sizes, runtimeMsNode: Math.round(runtime), features: FEATURES.map((f) => `${f.label} (${f.unit})`),
  }, null, 2));
});
