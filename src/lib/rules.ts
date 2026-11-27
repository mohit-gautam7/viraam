import type { RuleBreach, RuleId, Rules, Trade } from './types';
import { dayKey, timeShort } from './format';

export function netPnl(t: Trade): number {
  return Math.round((t.grossPnl - t.costs) * 100) / 100;
}

export function rMultipleOf(t: Trade, rules: Rules): number {
  const risk = t.plannedRisk > 0 ? t.plannedRisk : (rules.capital * rules.riskPerTradePct) / 100;
  return risk > 0 ? netPnl(t) / risk : 0;
}

/**
 * Every rule is evaluated from recorded trade facts. None of these checks need
 * broker access, and none claims to know intent. `stopMoved` and `followedPlan`
 * are self-reported journal fields.
 */
export function evaluateTrade(
  trade: Trade,
  previousSameDay: Trade[],
  rules: Rules,
  dayIndex: number,
): RuleBreach[] {
  const breaches: RuleBreach[] = [];
  const riskLimit = (rules.capital * rules.riskPerTradePct) / 100;
  const dailyLossLimit = (rules.capital * rules.dailyLossLimitPct) / 100;

  if (trade.plannedRisk > riskLimit * 1.02) {
    breaches.push({
      rule: 'risk',
      label: 'Risk above plan',
      severity: 2,
      detail: `Planned risk was ${Math.round((trade.plannedRisk / riskLimit) * 100)}% of your per-trade limit.`,
    });
  }

  const pnlBefore = previousSameDay.reduce((sum, t) => sum + netPnl(t), 0);
  if (pnlBefore <= -dailyLossLimit) {
    breaches.push({
      rule: 'daily-loss',
      label: 'Traded past daily loss limit',
      severity: 3,
      detail: `Day P&L was already −₹${Math.abs(Math.round(pnlBefore)).toLocaleString('en-IN')} before this entry.`,
    });
  }

  if (dayIndex >= rules.maxTradesPerDay) {
    breaches.push({
      rule: 'overtrade',
      label: 'More trades than planned',
      severity: 2,
      detail: `Trade ${dayIndex + 1} of the day; your cap is ${rules.maxTradesPerDay}.`,
    });
  }

  const previous = previousSameDay[previousSameDay.length - 1];
  if (previous && netPnl(previous) < 0) {
    const gapMin = (new Date(trade.date).getTime() - new Date(previous.date).getTime()) / 60000;
    const sizeUp = trade.plannedRisk >= previous.plannedRisk * 1.2;
    if ((gapMin >= 0 && gapMin <= 25 && sizeUp) || trade.emotion === 'Revenge') {
      breaches.push({
        rule: 'revenge',
        label: 'Revenge trade after a loss',
        severity: 2,
        detail: trade.emotion === 'Revenge'
          ? 'Tagged as a revenge trade in the journal.'
          : `Entered ${Math.max(0, Math.round(gapMin))} min after a loss with equal or larger risk.`,
      });
    }
  }

  const time = timeShort(trade.date);
  if (time < rules.windowStart || time > rules.windowEnd) {
    breaches.push({
      rule: 'outside-window',
      label: 'Outside trading window',
      severity: 1,
      detail: `Entry at ${time}; your window is ${rules.windowStart}–${rules.windowEnd}.`,
    });
  }

  if (trade.stop == null || trade.stop <= 0) {
    breaches.push({
      rule: 'no-stop',
      label: 'No stop recorded',
      severity: 3,
      detail: 'The trade has no invalidation price in the journal.',
    });
  }

  if (trade.stopMoved) {
    breaches.push({
      rule: 'stop-moved',
      label: 'Stop moved',
      severity: 3,
      detail: 'You marked this trade as having its stop widened or removed.',
    });
  }

  if (trade.stop != null && trade.target != null) {
    const risk = Math.abs(trade.entry - trade.stop);
    const reward = Math.abs(trade.target - trade.entry);
    if (risk > 0 && reward / risk < rules.minRR) {
      breaches.push({
        rule: 'min-rr',
        label: 'Reward below minimum R:R',
        severity: 1,
        detail: `Planned ${(reward / risk).toFixed(2)}R; your minimum is ${rules.minRR.toFixed(1)}R.`,
      });
    }
  }

  const lossRun = previousSameDay.slice(-rules.maxConsecutiveLosses);
  if (
    lossRun.length === rules.maxConsecutiveLosses &&
    lossRun.every((t) => netPnl(t) < 0) &&
    !breaches.some((b) => b.rule === 'revenge')
  ) {
    breaches.push({
      rule: 'loss-streak',
      label: 'Traded after max consecutive losses',
      severity: 2,
      detail: `You had ${rules.maxConsecutiveLosses} consecutive losses when this trade was taken.`,
    });
  }

  return breaches;
}

export interface AnnotatedTrade extends Trade {
  net: number;
  r: number;
  breaches: RuleBreach[];
  breachIds: RuleId[];
  day: string;
}

/** Chronologically annotate every trade with derived facts and rule breaches. */
export function annotateTrades(trades: Trade[], rules: Rules): AnnotatedTrade[] {
  const sorted = [...trades].sort((a, b) => a.date.localeCompare(b.date));
  const byDay = new Map<string, Trade[]>();
  return sorted.map((trade) => {
    const day = dayKey(trade.date);
    const previousSameDay = byDay.get(day) ?? [];
    const breaches = evaluateTrade(trade, previousSameDay, rules, previousSameDay.length);
    byDay.set(day, [...previousSameDay, trade]);
    return {
      ...trade,
      net: netPnl(trade),
      r: rMultipleOf(trade, rules),
      breaches,
      breachIds: breaches.map((b) => b.rule),
      day,
    };
  });
}
