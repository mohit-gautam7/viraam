import { useMemo } from 'react';
import { annotateTrades } from '../lib/rules';
import { computeAnalytics } from '../lib/analytics';
import { useStore } from '../store/useStore';

export function useAnalytics() {
  const trades = useStore((s) => s.trades);
  const rules = useStore((s) => s.rules);
  const annotated = useMemo(() => annotateTrades(trades, rules), [trades, rules]);
  const analytics = useMemo(() => computeAnalytics(trades, annotated, rules.capital), [trades, annotated, rules.capital]);
  return { trades, rules, annotated, analytics };
}
