import { useMemo } from 'react';
import { runModel, type ModelReport } from '../lib/isolationForest';
import { useAnalytics } from './useAnalytics';

// The model is fitted once per (trades, rules) pair and shared by every page that needs it.
const cache = new WeakMap<object, { capital: number; risk: number; report: ModelReport }>();

export function useModel() {
  const { analytics, rules } = useAnalytics();
  return useMemo(() => {
    const hit = cache.get(analytics.all);
    if (hit && hit.capital === rules.capital && hit.risk === rules.riskPerTradePct) return hit.report;
    const report = runModel(analytics.all, rules);
    cache.set(analytics.all, { capital: rules.capital, risk: rules.riskPerTradePct, report });
    return report;
  }, [analytics.all, rules]);
}
