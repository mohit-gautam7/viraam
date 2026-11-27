import type { AnnotatedTrade } from './rules';
import type { Emotion, RuleId, Setup, Trade } from './types';
import { TRADE_RULE_LABELS } from './types';
import { dayKey, weekStart } from './format';

export interface Summary {
  totalTrades: number;
  wins: number;
  losses: number;
  net: number;
  gross: number;
  costs: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  avgWin: number;
  avgLoss: number;
  avgR: number;
  totalR: number;
  best: number;
  worst: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  tradingDays: number;
  breachTrades: number;
  compliantTrades: number;
  compliantRate: number;
  disciplineScore: number;
  startingCapital: number;
  currentStreak: number;
  maxWinStreak: number;
  maxLossStreak: number;
  avgHoldMin: number;
}

export interface DayPoint {
  date: string;
  label: string;
  net: number;
  gross: number;
  costs: number;
  trades: number;
  wins: number;
  breaches: number;
  compliance: number;
}

export interface EquityPoint {
  date: string;
  label: string;
  cumulative: number;
  /** Starting capital + cumulative net P&L (cumulative only when capital is unknown). */
  equity: number;
  drawdown: number;
  /** (peak equity − equity) / peak equity × 100; NaN without a starting capital. */
  drawdownPct: number;
}

/**
 * Discipline score v2: a documented weighted average of four 0–100 components.
 * Weights are product assumptions, not a validated predictor of returns.
 */
export const SCORE_WEIGHTS = {
  clean: 0.35,
  severity: 0.25,
  risk: 0.2,
  session: 0.2,
} as const;

export interface ScoreComponent {
  id: keyof typeof SCORE_WEIGHTS;
  label: string;
  value: number;
  weight: number;
  explain: string;
}

export interface ScoreBreakdown {
  score: number;
  components: ScoreComponent[];
  /** Share of trades with a recorded stop (needed to evaluate risk and R:R rules). */
  coverage: number;
  weekly: { week: string; score: number; trades: number }[];
}

export interface RuleStat {
  rule: RuleId;
  label: string;
  count: number;
  pnl: number;
  avgPnl: number;
  winRate: number;
  compliantAvg: number;
  delta: number;
  severity: number;
}

export interface GroupStat {
  key: string;
  net: number;
  count: number;
  winRate: number;
  avgR: number;
  profitFactor: number;
}

export interface BehaviourPattern {
  id: string;
  title: string;
  count: number;
  pnl: number;
  avg: number;
  comparison: number;
  comparisonLabel: string;
  tone: 'cost' | 'benefit' | 'mixed';
  explain: string;
  caveat: string;
  action: string;
  trades: string[];
}

export interface Analytics {
  summary: Summary;
  days: DayPoint[];
  equity: EquityPoint[];
  rules: RuleStat[];
  setups: GroupStat[];
  emotions: GroupStat[];
  hours: GroupStat[];
  weekdays: GroupStat[];
  patterns: BehaviourPattern[];
  breachPnl: number;
  compliantPnl: number;
  breachCount: number;
  compliantCount: number;
  latestDate: string;
  score: ScoreBreakdown;
  latestSession: {
    date: string;
    net: number;
    trades: number;
    lossRun: number;
  };
  all: AnnotatedTrade[];
}

export interface DateRange {
  from?: string;
  to?: string;
}

const SEVERITY: Record<RuleId, number> = {
  risk: 2,
  'daily-loss': 3,
  overtrade: 1.5,
  revenge: 2,
  'outside-window': 1,
  'no-stop': 2,
  'stop-moved': 3,
  'min-rr': 1,
  'loss-streak': 2,
};

/**
 * Profit factor = gross wins / |gross losses| on net P&L.
 * No trades or no wins and no losses → NaN (N/A); wins but no losses → Infinity (∞); no wins → 0.
 */
export function profitFactorOf(trades: { net: number }[]): number {
  if (trades.length === 0) return NaN;
  const wins = trades.filter((t) => t.net > 0).reduce((s, t) => s + t.net, 0);
  const losses = Math.abs(trades.filter((t) => t.net < 0).reduce((s, t) => s + t.net, 0));
  if (losses === 0) return wins > 0 ? Infinity : NaN;
  return wins / losses;
}

const SESSION_RULES: RuleId[] = ['daily-loss', 'overtrade', 'loss-streak', 'revenge'];
const RISK_RULES: RuleId[] = ['risk', 'no-stop', 'stop-moved'];

export function scoreOf(trades: AnnotatedTrade[]): Omit<ScoreBreakdown, 'weekly'> {
  if (trades.length === 0) return { score: 0, coverage: 0, components: [] };
  const n = trades.length;
  const clean = (trades.filter((t) => t.breaches.length === 0).length / n) * 100;
  const penalty = trades.reduce((s, t) => s + Math.min(1, t.breaches.reduce((a, b) => a + SEVERITY[b.rule], 0) / 6), 0) / n;
  const severity = (1 - penalty) * 100;
  const risk = (trades.filter((t) => !t.breachIds.some((r) => RISK_RULES.includes(r))).length / n) * 100;
  const byDay = new Map<string, AnnotatedTrade[]>();
  trades.forEach((t) => byDay.set(t.day, [...(byDay.get(t.day) ?? []), t]));
  const days = [...byDay.values()];
  const session = (days.filter((d) => !d.some((t) => t.breachIds.some((r) => SESSION_RULES.includes(r)))).length / days.length) * 100;
  const components: ScoreComponent[] = [
    { id: 'clean', label: 'Clean-trade rate', value: clean, weight: SCORE_WEIGHTS.clean, explain: 'Trades with zero rule breaches ÷ all trades.' },
    { id: 'severity', label: 'Severity-weighted adherence', value: severity, weight: SCORE_WEIGHTS.severity, explain: 'Each trade loses credit by the summed severity of its breaches (severity 1–3, capped at 6 = no credit).' },
    { id: 'risk', label: 'Risk discipline', value: risk, weight: SCORE_WEIGHTS.risk, explain: 'Trades with a stop recorded, risk within plan and the stop not moved.' },
    { id: 'session', label: 'Session limits', value: session, weight: SCORE_WEIGHTS.session, explain: 'Trading days with no daily-loss, trade-cap, loss-streak or post-loss re-entry breach.' },
  ];
  const score = Math.round(components.reduce((s, c) => s + c.value * c.weight, 0));
  const coverage = (trades.filter((t) => t.stop != null && t.stop > 0).length / n) * 100;
  return { score, components, coverage };
}

export function filterByRange(trades: AnnotatedTrade[], range: DateRange): AnnotatedTrade[] {
  return trades.filter((t) => {
    const day = t.day;
    if (range.from && day < range.from) return false;
    if (range.to && day > range.to) return false;
    return true;
  });
}

export function lastNDays(trades: AnnotatedTrade[], n: number): AnnotatedTrade[] {
  if (trades.length === 0) return [];
  const latest = trades[trades.length - 1].day;
  const cutoff = new Date(`${latest}T00:00:00`);
  cutoff.setDate(cutoff.getDate() - (n - 1));
  const month = `${cutoff.getMonth() + 1}`.padStart(2, '0');
  const date = `${cutoff.getDate()}`.padStart(2, '0');
  const from = `${cutoff.getFullYear()}-${month}-${date}`;
  return filterByRange(trades, { from });
}

export function computeAnalytics(_rawTrades: Trade[], annotated: AnnotatedTrade[], startingCapital = NaN): Analytics {
  const all = [...annotated].sort((a, b) => a.date.localeCompare(b.date));
  const wins = all.filter((t) => t.net > 0);
  const losses = all.filter((t) => t.net < 0);
  const net = all.reduce((s, t) => s + t.net, 0);
  const gross = all.reduce((s, t) => s + t.grossPnl, 0);
  const costs = all.reduce((s, t) => s + t.costs, 0);
  const totalWin = wins.reduce((s, t) => s + t.net, 0);
  const totalLoss = Math.abs(losses.reduce((s, t) => s + t.net, 0));
  const breachTrades = all.filter((t) => t.breaches.length > 0);
  const compliant = all.filter((t) => t.breaches.length === 0);
  // Drawdown on trade-by-trade equity. Percentages need a starting capital; without one they are NaN (N/A).
  const base = Number.isFinite(startingCapital) && startingCapital > 0 ? startingCapital : NaN;
  let peak = 0;
  let maxDrawdown = 0;
  let maxDrawdownPct = Number.isFinite(base) ? 0 : NaN;
  let running = 0;
  for (const t of all) {
    running += t.net;
    peak = Math.max(peak, running);
    maxDrawdown = Math.min(maxDrawdown, running - peak);
    if (Number.isFinite(base) && base + peak > 0) {
      maxDrawdownPct = Math.max(maxDrawdownPct, ((peak - running) / (base + peak)) * 100);
    }
  }

  let winStreak = 0;
  let lossStreak = 0;
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  all.forEach((t) => {
    if (t.net > 0) {
      winStreak += 1;
      lossStreak = 0;
      maxWinStreak = Math.max(maxWinStreak, winStreak);
    } else if (t.net < 0) {
      lossStreak += 1;
      winStreak = 0;
      maxLossStreak = Math.max(maxLossStreak, lossStreak);
    }
  });

  const dayMap = new Map<string, AnnotatedTrade[]>();
  all.forEach((t) => {
    const arr = dayMap.get(t.day) ?? [];
    arr.push(t);
    dayMap.set(t.day, arr);
  });

  const days: DayPoint[] = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, trades]) => {
      const dayNet = trades.reduce((s, t) => s + t.net, 0);
      const breaches = trades.filter((t) => t.breaches.length > 0).length;
      return {
        date,
        label: new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        net: dayNet,
        gross: trades.reduce((s, t) => s + t.grossPnl, 0),
        costs: trades.reduce((s, t) => s + t.costs, 0),
        trades: trades.length,
        wins: trades.filter((t) => t.net > 0).length,
        breaches,
        compliance: trades.length === 0 ? 0 : ((trades.length - breaches) / trades.length) * 100,
      };
    });

  let cumulative = 0;
  let drawdownPeak = 0;
  const equity: EquityPoint[] = days.map((d) => {
    cumulative += d.net;
    drawdownPeak = Math.max(drawdownPeak, cumulative);
    const peakEq = base + drawdownPeak;
    return {
      date: d.date,
      label: d.label,
      cumulative,
      equity: Number.isFinite(base) ? base + cumulative : cumulative,
      drawdown: cumulative - drawdownPeak,
      drawdownPct: peakEq > 0 ? ((drawdownPeak - cumulative) / peakEq) * 100 : NaN,
    };
  });

  const ruleStats: RuleStat[] = (Object.keys(TRADE_RULE_LABELS) as RuleId[])
    .map((rule) => {
      const hit = all.filter((t) => t.breachIds.includes(rule));
      const pnl = hit.reduce((s, t) => s + t.net, 0);
      const hitWins = hit.filter((t) => t.net > 0).length;
      const comp = all.filter((t) => !t.breachIds.includes(rule));
      const compAvg = comp.length ? comp.reduce((s, t) => s + t.net, 0) / comp.length : 0;
      return {
        rule,
        label: TRADE_RULE_LABELS[rule],
        count: hit.length,
        pnl,
        avgPnl: hit.length ? pnl / hit.length : 0,
        winRate: hit.length ? (hitWins / hit.length) * 100 : 0,
        compliantAvg: compAvg,
        delta: (hit.length ? pnl / hit.length : 0) - compAvg,
        severity: SEVERITY[rule],
      };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => a.count * a.severity - b.count * b.severity || a.pnl - b.pnl)
    .reverse();

  const group = (keyFn: (t: AnnotatedTrade) => string): GroupStat[] => {
    const map = new Map<string, AnnotatedTrade[]>();
    all.forEach((t) => {
      const key = keyFn(t);
      map.set(key, [...(map.get(key) ?? []), t]);
    });
    return [...map.entries()]
      .map(([key, trades]) => ({
        key,
        net: trades.reduce((s, t) => s + t.net, 0),
        count: trades.length,
        winRate: (trades.filter((t) => t.net > 0).length / trades.length) * 100,
        avgR: trades.reduce((s, t) => s + t.r, 0) / trades.length,
        profitFactor: profitFactorOf(trades),
      }))
      .sort((a, b) => b.net - a.net);
  };

  const setups = group((t) => t.setup as Setup);
  const emotions = group((t) => t.emotion as Emotion);
  const hours = group((t) => {
    const h = Number(t.date.slice(11, 13));
    return `${h}:00`;
  }).sort((a, b) => a.key.localeCompare(b.key));
  const weekdays = group((t) =>
    new Date(t.date).toLocaleDateString('en-IN', { weekday: 'short' }),
  ).sort(
    (a, b) =>
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(a.key) -
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(b.key),
  );

  const month = (t: AnnotatedTrade) => t.day.slice(0, 7);
  const lastMonth = all.length ? month(all[all.length - 1]) : '';
  const priorMonth = (() => {
    if (!lastMonth) return '';
    const d = new Date(`${lastMonth}-01T00:00:00`);
    d.setMonth(d.getMonth() - 1);
    return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`;
  })();

  const patterns: BehaviourPattern[] = [];
  const pushPattern = (
    id: string,
    title: string,
    hit: AnnotatedTrade[],
    comparison: AnnotatedTrade[],
    explain: string,
    caveat: string,
    action: string,
  ) => {
    if (hit.length === 0) return;
    const pnl = hit.reduce((s, t) => s + t.net, 0);
    const avg = pnl / hit.length;
    const compAvg = comparison.length
      ? comparison.reduce((s, t) => s + t.net, 0) / comparison.length
      : 0;
    patterns.push({
      id,
      title,
      count: hit.length,
      pnl,
      avg,
      comparison: compAvg,
      comparisonLabel: 'Other trades',
      tone: avg < compAvg - 250 ? 'cost' : avg > compAvg + 250 ? 'benefit' : 'mixed',
      explain,
      caveat,
      action,
      trades: hit.slice(-4).map((t) => t.id),
    });
  };

  const revenge = all.filter((t) => t.breachIds.includes('revenge'));
  pushPattern(
    'revenge',
    'Revenge trading',
    revenge,
    all.filter((t) => !t.breachIds.includes('revenge')),
    'Trades entered after a loss, with equal or larger risk, or tagged Revenge.',
    'A losing trade after a loss is not automatically revenge. This is a sequence signal, not proof of intent.',
    'Add a 30-minute cooling-off rule after any loss.',
  );

  const overtrade = all.filter((t) => t.breachIds.includes('overtrade'));
  pushPattern(
    'overtrade',
    'Overtrading',
    overtrade,
    all.filter((t) => !t.breachIds.includes('overtrade')),
    'Trades beyond your daily cap of three.',
    'Some extra trades may be valid setups. The comparison shows association, not causation.',
    'Hard-stop after the planned number of entries.',
  );

  const stopMoved = all.filter((t) => t.breachIds.includes('stop-moved'));
  pushPattern(
    'stop-moved',
    'Stop moved',
    stopMoved,
    all.filter((t) => !t.breachIds.includes('stop-moved')),
    'Trades you marked as having the stop widened or removed.',
    'Moving a stop can occasionally save a trade. One sample cannot prove the rule.',
    'Pre-commit the stop and log any change in the journal.',
  );

  const expiry = all.filter((t) => new Date(t.date).getDay() === 2);
  pushPattern(
    'expiry',
    'Expiry-day activity',
    expiry,
    all.filter((t) => new Date(t.date).getDay() !== 2),
    'All trades taken on Tuesdays, the current NSE index-expiry weekday.',
    'Expiry day is also simply the busiest trading day. Calendar effects are not causal.',
    'Cut size or skip the final hour on expiry day.',
  );

  const fomo = all.filter((t) => t.emotion === 'FOMO' || t.emotion === 'Greedy');
  pushPattern(
    'fomo',
    'FOMO & greed entries',
    fomo,
    all.filter((t) => t.emotion !== 'FOMO' && t.emotion !== 'Greedy'),
    'Trades where the emotion tag was FOMO or Greedy.',
    'Self-reported emotion is imperfect and can be revised after the outcome.',
    'Use a pre-entry checklist and a two-minute wait.',
  );

  const costDrag = costs > 0;
  if (costDrag) {
    const grossWins = wins.reduce((s, t) => s + t.grossPnl, 0);
    patterns.push({
      id: 'costs',
      title: 'Transaction-cost drag',
      count: all.length,
      pnl: -costs,
      avg: -costs / Math.max(1, all.length),
      comparison: grossWins / Math.max(1, all.length),
      comparisonLabel: 'Gross win / trade',
      tone: costs > Math.abs(net) * 0.5 ? 'cost' : 'mixed',
      explain: `Brokerage, STT, exchange fees, stamp duty and GST total ${Math.round((costs / Math.max(1, Math.abs(gross || 1))) * 100)}% of gross P&L.`,
      caveat: 'Costs are recorded per trade. Imported charges are estimates unless your file includes them.',
      action: 'Add costs to every trade and favour lower-frequency setups.',
      trades: all.slice(-4).map((t) => t.id),
    });
  }

  const currentMonthTrades = all.filter((t) => month(t) === lastMonth);
  const priorMonthTrades = all.filter((t) => month(t) === priorMonth);
  if (currentMonthTrades.length > 0 && priorMonthTrades.length > 0) {
    const currCompliance = currentMonthTrades.filter((t) => t.breaches.length === 0).length /
      currentMonthTrades.length;
    const priorCompliance = priorMonthTrades.filter((t) => t.breaches.length === 0).length /
      priorMonthTrades.length;
    if (currCompliance > priorCompliance + 0.03) {
      patterns.push({
        id: 'improvement',
        title: 'Compliance is improving',
        count: currentMonthTrades.length,
        pnl: currentMonthTrades.reduce((s, t) => s + t.net, 0),
        avg: currentMonthTrades.reduce((s, t) => s + t.net, 0) / currentMonthTrades.length,
        comparison: priorMonthTrades.reduce((s, t) => s + t.net, 0) / priorMonthTrades.length,
        comparisonLabel: 'Prior month / trade',
        tone: 'benefit',
        explain: `Clean-trade rate rose from ${Math.round(priorCompliance * 100)}% to ${Math.round(currCompliance * 100)}% month on month.`,
        caveat: 'This is a short window and does not establish a durable change.',
        action: 'Keep the same rule for another four weeks before changing anything else.',
        trades: currentMonthTrades.slice(-4).map((t) => t.id),
      });
    }
  }

  patterns.sort((a, b) => a.avg - b.avg);

  const scoreParts = scoreOf(all);
  const weeklyScores = [...weeklyGroups(all).entries()]
    .slice(0, 12)
    .reverse()
    .map(([week, trades]) => ({ week, score: scoreOf(trades).score, trades: trades.length }));

  const latest = all.length ? all[all.length - 1].day : '';
  const latestTrades = latest ? dayMap.get(latest) ?? [] : [];
  let latestLossRun = 0;
  for (const t of [...latestTrades].reverse()) {
    if (t.net < 0) latestLossRun += 1;
    else break;
  }

  return {
    summary: {
      totalTrades: all.length,
      wins: wins.length,
      losses: losses.length,
      net,
      gross,
      costs,
      winRate: all.length ? (wins.length / all.length) * 100 : 0,
      profitFactor: profitFactorOf(all),
      expectancy: all.length ? net / all.length : 0,
      avgWin: wins.length ? totalWin / wins.length : 0,
      avgLoss: losses.length ? totalLoss / losses.length : 0,
      avgR: all.length ? all.reduce((s, t) => s + t.r, 0) / all.length : 0,
      totalR: all.reduce((s, t) => s + t.r, 0),
      best: all.length ? Math.max(...all.map((t) => t.net)) : 0,
      worst: all.length ? Math.min(...all.map((t) => t.net)) : 0,
      maxDrawdown,
      maxDrawdownPct,
      startingCapital: base,
      tradingDays: days.length,
      breachTrades: breachTrades.length,
      compliantTrades: compliant.length,
      compliantRate: all.length ? (compliant.length / all.length) * 100 : 0,
      disciplineScore: scoreParts.score,
      currentStreak: winStreak > 0 ? winStreak : -lossStreak,
      maxWinStreak,
      maxLossStreak,
      avgHoldMin: all.length ? all.reduce((s, t) => s + t.durationMin, 0) / all.length : 0,
    },
    days,
    equity,
    rules: ruleStats,
    setups,
    emotions,
    hours,
    weekdays,
    patterns: patterns.slice(0, 6),
    breachPnl: breachTrades.reduce((s, t) => s + t.net, 0),
    compliantPnl: compliant.reduce((s, t) => s + t.net, 0),
    breachCount: breachTrades.length,
    compliantCount: compliant.length,
    latestDate: latest,
    score: { ...scoreParts, weekly: weeklyScores },
    latestSession: {
      date: latest,
      net: latestTrades.reduce((s, t) => s + t.net, 0),
      trades: latestTrades.length,
      lossRun: latestLossRun,
    },
    all,
  };
}

export function weeklyGroups(all: AnnotatedTrade[]): Map<string, AnnotatedTrade[]> {
  const map = new Map<string, AnnotatedTrade[]>();
  all.forEach((t) => {
    const key = weekStart(t.date);
    map.set(key, [...(map.get(key) ?? []), t]);
  });
  return new Map([...map.entries()].sort(([a], [b]) => b.localeCompare(a)));
}

export function weekStats(trades: AnnotatedTrade[]) {
  const net = trades.reduce((s, t) => s + t.net, 0);
  const wins = trades.filter((t) => t.net > 0).length;
  const breaches = trades.filter((t) => t.breaches.length > 0).length;
  const costs = trades.reduce((s, t) => s + t.costs, 0);
  const days = new Set(trades.map((t) => dayKey(t.date))).size;
  return {
    net,
    wins,
    losses: trades.length - wins,
    trades: trades.length,
    winRate: trades.length ? (wins / trades.length) * 100 : 0,
    breaches,
    cleanRate: trades.length ? ((trades.length - breaches) / trades.length) * 100 : 0,
    costs,
    days,
    avgPerDay: days ? net / days : 0,
  };
}
