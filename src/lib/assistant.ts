import type { Analytics, GroupStat } from './analytics';
import { lastNDays, weekStats } from './analytics';
import type { AnnotatedTrade } from './rules';
import type { Rules } from './types';
import { money, pct, profitFactorText } from './format';
import { NO_CHANGE, simulateWhatIf } from './whatIf';

export interface AssistantAnswer {
  title: string;
  paragraphs: string[];
  bullets: string[];
  evidence: Array<{ label: string; value: string }>;
  method: string[];
  followUps: string[];
  /** Trade IDs the answer is built from (most relevant first). */
  citations?: string[];
  /** What produced the answer: rule engine, statistics, model or a scenario replay. */
  basis?: 'rule' | 'statistical' | 'model' | 'scenario';
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

function hoursAnswer(analytics: Analytics): AssistantAnswer {
  const hours = [...analytics.hours].sort((a, b) => a.net - b.net);
  const worst = hours[0];
  const best = hours[hours.length - 1];
  const worstTrades = analytics.all.filter((t) => `${Number(t.date.slice(11, 13))}:00` === worst.key);
  return {
    title: `${worst.key}–${Number(worst.key.split(':')[0]) + 1}:00 is your weakest hour`,
    paragraphs: [
      `Trades entered between ${worst.key} and the next hour netted ${money(worst.net)} over ${worst.count} trades (${pct(worst.winRate)} win rate). Your strongest hour was ${best.key} with ${money(best.net)} over ${best.count} trades.`,
      'Hour-of-day effects mix market conditions with your own state; one bad session can dominate a small bucket. Check the count before acting.',
    ],
    bullets: hours.map((h) => `${h.key} — ${money(h.net)} · ${h.count} trades · ${pct(h.winRate)} win`),
    evidence: [
      { label: 'Weakest hour', value: worst.key },
      { label: 'Trades in it', value: String(worst.count) },
    ],
    method: ['Grouped trades by entry hour (local time)', 'Summed net P&L after charges per hour'],
    followUps: ['What happens after a loss?', 'Which trades had the highest charges?', 'What should I focus on next week?'],
    citations: worstTrades.sort((a, b) => a.net - b.net).slice(0, 6).map((t) => t.id),
    basis: 'statistical',
  };
}

function postLossAnswer(analytics: Analytics): AssistantAnswer {
  const after: AnnotatedTrade[] = [];
  const others: AnnotatedTrade[] = [];
  analytics.all.forEach((t, i) => {
    const prev = analytics.all.slice(0, i).reverse().find((p) => p.day === t.day);
    const prevExit = prev ? new Date(prev.date).getTime() + prev.durationMin * 60000 : 0;
    const gap = prev ? (new Date(t.date).getTime() - prevExit) / 60000 : Infinity;
    if (prev && prev.net < 0 && gap >= 0 && gap <= 30) after.push(t);
    else others.push(t);
  });
  if (after.length === 0) {
    return { ...fallback(analytics), title: 'No entries within 30 minutes of a losing exit', basis: 'statistical' };
  }
  const rA = median(after.map((t) => t.plannedRisk));
  const rB = median(others.map((t) => t.plannedRisk));
  const nA = after.reduce((s, t) => s + t.net, 0) / after.length;
  const nB = others.reduce((s, t) => s + t.net, 0) / Math.max(1, others.length);
  return {
    title: `${after.length} trades were entered within 30 minutes of a losing exit`,
    paragraphs: [
      `Median planned risk on those entries was ${money(rA)} versus ${money(rB)} on all other trades (${rB ? `${((rA / rB - 1) * 100).toFixed(0)}%` : 'n/a'}). Average net was ${money(nA)} versus ${money(nB)}.`,
      'This is a sequence pattern measured from timestamps and sizes. It does not establish revenge, tilt or any emotion; it shows what the record contains.',
    ],
    bullets: [
      `Post-loss entries: ${after.length} of ${analytics.all.length}`,
      `Median risk: ${money(rA)} vs ${money(rB)}`,
      `Average net: ${money(nA)} vs ${money(nB)}`,
    ],
    evidence: [
      { label: 'Window', value: '≤ 30 min after a losing exit, same day' },
      { label: 'Sample', value: `${after.length} vs ${others.length}` },
    ],
    method: ['Found the previous same-day trade for each entry', 'Kept entries within 30 minutes of a losing exit', 'Compared median planned risk and mean net P&L'],
    followUps: ['What would a 30-minute cooldown have changed?', 'What is my worst habit?', 'Which hour is weakest?'],
    citations: after.slice(-6).map((t) => t.id),
    basis: 'statistical',
  };
}

function chargesTradesAnswer(analytics: Analytics): AssistantAnswer {
  const top = [...analytics.all].sort((a, b) => b.costs - a.costs).slice(0, 6);
  const total = analytics.summary.costs;
  return {
    title: `Your six most expensive trades cost ${money(top.reduce((s, t) => s + t.costs, 0))} in charges`,
    paragraphs: [
      `Total charges across ${analytics.all.length} trades: ${money(total)}, or ${pct(analytics.summary.gross !== 0 ? (total / Math.abs(analytics.summary.gross)) * 100 : 0)} of gross P&L. Futures STT is charged on the full sell value and is usually the largest component.`,
      'Charges come from the published NSE schedule unless your import reported them. Reconcile with your contract note.',
    ],
    bullets: top.map((t) => `${t.id} · ${t.symbol} · ${money(t.costs)} on gross ${money(t.grossPnl)}`),
    evidence: [{ label: 'Total charges', value: money(total) }],
    method: ['Sorted trades by recorded charges', 'Compared total charges with gross P&L'],
    followUps: ['How much are costs costing me?', 'Am I overtrading?', 'What should I focus on next week?'],
    citations: top.map((t) => t.id),
    basis: 'statistical',
  };
}

function violatedAnswer(analytics: Analytics): AssistantAnswer {
  const byCount = [...analytics.rules].sort((a, b) => b.count - a.count);
  const top = byCount[0];
  if (!top) return { ...fallback(analytics), title: 'No rule has been broken in this journal' };
  const hits = analytics.all.filter((t) => t.breachIds.includes(top.rule));
  return {
    title: `“${top.label}” is the rule you break most often`,
    paragraphs: [
      `${top.count} trades breached it (${pct((top.count / analytics.all.length) * 100)} of all trades). Average net on those trades was ${money(top.avgPnl)} versus ${money(top.compliantAvg)} where it held.`,
      'Frequency and cost are different questions: the most frequent breach is not always the most expensive one. Ask “What is my worst habit?” for the cost view.',
    ],
    bullets: byCount.slice(0, 5).map((r) => `${r.label} — ${r.count} trades · avg ${money(r.avgPnl)}`),
    evidence: [{ label: 'Rule', value: top.label }, { label: 'Breaches', value: String(top.count) }],
    method: ['Counted rule-engine breaches per rule', 'Compared average net with trades where the rule held'],
    followUps: ['What is my worst habit?', 'What happens after a loss?', 'What should I focus on next week?'],
    citations: hits.slice(-6).map((t) => t.id),
    basis: 'rule',
  };
}

function scenarioAnswer(analytics: Analytics, rules: Rules): AssistantAnswer {
  const w = { ...NO_CHANGE, maxTradesPerDay: 2, dailyLossCapPct: 1.5, cooldownMin: 30 };
  const r = simulateWhatIf(analytics.all, rules.capital, w).summary;
  const skippedIds = simulateWhatIf(analytics.all, rules.capital, w).rows.filter((x) => x.action === 'skipped').map((x) => x.id);
  return {
    title: `A strict session rule would have changed net P&L by ${money(r.delta)}`,
    paragraphs: [
      `Replaying your journal with 2 trades a day, a 1.5% daily loss cap and a 30-minute cooldown skips ${r.skipped} trades: ${r.avoidedLosers} losers (${money(r.avoidedLoss)}) and ${r.missedWinners} winners (${money(r.missedProfit)}). Max drawdown moves from ${pct(r.originalMaxDDPct)} to ${pct(r.newMaxDDPct)}.`,
      'This is a mechanical filter over recorded trades, not a counterfactual: you might have traded differently with the rule in place. Use Scenario Lab to change each rule.',
    ],
    bullets: [`Net as traded ${money(r.originalNet)}`, `Net with rules ${money(r.newNet)}`, `Charges ${money(r.originalCosts)} → ${money(r.newCosts)}`],
    evidence: [{ label: 'Scenario', value: '2/day · 1.5% cap · 30-min cooldown' }],
    method: ['Replayed trades chronologically', 'Skipped trades after each rule triggered', 'Recomputed P&L, drawdown and charges'],
    followUps: ['What happens after a loss?', 'Which rule do I break most?', 'What should I focus on next week?'],
    citations: skippedIds.slice(0, 6),
    basis: 'scenario',
  };
}

const fmtGroup = (g: GroupStat) =>
  `${g.key} — ${money(g.net)} across ${g.count} trades, ${pct(g.winRate)} win rate`;

function setupLine(analytics: Analytics): AssistantAnswer {
  const top = analytics.setups[0];
  const bottom = analytics.setups[analytics.setups.length - 1];
  if (!top) return fallback(analytics);
  return {
    title: top.net >= 0 ? `${top.key} is doing the heavy lifting` : 'No setup is clearly paying for itself yet',
    paragraphs: [
      `${top.key} has the best net result in this sample: ${money(top.net)} over ${top.count} trades. That is an observation, not a recommendation — the sample is small and one large winner can shape it.`,
      bottom && bottom.key !== top.key
        ? `At the other end, ${bottom.key} has produced ${money(bottom.net)} over ${bottom.count} trades. Before cutting it, check whether the losses came from the setup or from position size and timing.`
        : 'There is not enough separation between setups to make a confident call yet.',
    ],
    bullets: analytics.setups.slice(0, 4).map(fmtGroup),
    evidence: [
      { label: 'Trades compared', value: `${analytics.summary.totalTrades}` },
      { label: 'Best by net P&L', value: top.key },
      { label: 'Best win rate', value: `${analytics.setups.slice().sort((a, b) => b.winRate - a.winRate)[0]?.key ?? '—'}` },
    ],
    method: ['Grouped all trades by setup', 'Summed net P&L after recorded costs', 'Compared win rate and average R within each group'],
    followUps: ['Is the sample big enough to trust?', 'What is my worst habit?', 'How do costs affect this?'],
  };
}

function ruleCost(analytics: Analytics): AssistantAnswer {
  const top = analytics.rules.filter((r) => r.delta < 0).sort((a, b) => a.delta * a.count - b.delta * b.count)[0];
  if (!top) {
    return {
      title: 'Rule breaches are not showing a negative P&L fingerprint yet',
      paragraphs: [
        `You have ${analytics.breachCount} trades with at least one rule breach and ${analytics.compliantCount} clean trades. Their net results are ${money(analytics.breachPnl)} and ${money(analytics.compliantPnl)} respectively.`,
        'That does not make the rules optional. It means this window does not show a clear cost, or the sample is too small. Keep the rule and review again after 20 clean and 20 breached trades.',
      ],
      bullets: [
        `Breached trades: ${analytics.breachCount}, net ${money(analytics.breachPnl)}`,
        `Clean trades: ${analytics.compliantCount}, net ${money(analytics.compliantPnl)}`,
        `Discipline score: ${analytics.summary.disciplineScore}/100`,
      ],
      evidence: [{ label: 'Trades analysed', value: `${analytics.summary.totalTrades}` }],
      method: ['Split trades into clean vs any breach', 'Summed net P&L and compared averages'],
      followUps: ['Which rule is broken most?', 'What should I focus on next week?', 'Am I overtrading?'],
    };
  }
  return {
    title: `“${top.label}” is the most expensive pattern in this sample`,
    paragraphs: [
      `Trades with this breach have averaged ${money(top.avgPnl)} versus ${money(top.compliantAvg)} for trades without it — a gap of ${money(top.delta)} per trade. Across ${top.count} occurrences, the total net P&L on those trades is ${money(top.pnl)}.`,
      'This is association, not proof. A rule breach can coincide with volatile days or a strategy that was already failing. Still, the gap is large enough to justify one controlled test: keep every other variable fixed and remove this behaviour for four weeks.',
    ],
    bullets: analytics.rules
      .filter((r) => r.delta < 0)
      .slice(0, 3)
      .map((r) => `${r.label}: ${r.count} trades, ${money(r.pnl)} net, gap ${money(r.delta)}/trade`),
    evidence: [
      { label: 'Breach definition', value: top.label },
      { label: 'Occurrences', value: `${top.count}` },
      { label: 'Compliant average', value: money(top.compliantAvg) },
    ],
    method: [
      `Filtered trades where rule “${top.rule}” was breached`,
      'Compared average net P&L with trades where it was not breached',
      'Applied no counterfactual price assumptions',
    ],
    followUps: ['Which trades broke this rule?', 'How strict are my rules?', 'What should I change first?'],
  };
}

function weeklyAnswer(analytics: Analytics): AssistantAnswer {
  const recent = lastNDays(analytics.all, 7);
  const s = weekStats(recent);
  const prior = lastNDays(analytics.all, 14).filter((t) => !recent.includes(t));
  const priorStats = weekStats(prior);
  return {
    title: `Last 7 active days: ${money(s.net)}`,
    paragraphs: [
      `You took ${s.trades} trades across ${s.days} active days. Win rate was ${pct(s.winRate)}, and ${s.breaches} trades broke at least one of your rules.`,
      prior.length
        ? `The prior seven active days produced ${money(priorStats.net)}. Treat the comparison as noisy unless both windows have a similar number of trades.`
        : 'There is no comparable prior week in this dataset.',
    ],
    bullets: [
      `Net after costs: ${money(s.net)}`,
      `Costs: ${money(s.costs)}`,
      `Clean-trade rate: ${pct(s.cleanRate)}`,
      `Average per active day: ${money(s.avgPerDay)}`,
    ],
    evidence: [
      { label: 'Window', value: recent.length ? `${recent[0].day} to ${recent[recent.length - 1].day}` : '—' },
      { label: 'Trades', value: `${s.trades}` },
    ],
    method: ['Selected the last 7 calendar days present in your journal, not the last 7 days on the clock', 'Aggregated net P&L and rule breaches'],
    followUps: ['What is my worst habit?', 'Which setup worked?', 'What should I focus on next week?'],
  };
}

function sizingAnswer(analytics: Analytics, rules: Rules): AssistantAnswer {
  const riskLimit = (rules.capital * rules.riskPerTradePct) / 100;
  const oversize = analytics.all.filter((t) => t.plannedRisk > riskLimit * 1.02);
  const avgRisk = analytics.all.length
    ? analytics.all.reduce((s, t) => s + t.plannedRisk, 0) / analytics.all.length
    : 0;
  return {
    title: oversize.length ? `${oversize.length} trades exceeded your risk cap` : 'Position sizing is inside your stated cap',
    paragraphs: [
      `Your cap is ${money(riskLimit)} per trade (${rules.riskPerTradePct}% of ${money(rules.capital)}). Average planned risk across the journal is ${money(avgRisk)}.`,
      oversize.length
        ? `Those ${oversize.length} oversized trades netted ${money(oversize.reduce((s, t) => s + t.net, 0))}. One oversized loss can erase several disciplined winners, so the rupee result is less important than the survival risk.`
        : 'No trade in this sample exceeded the cap by more than 2%. That is a good foundation; the next check is whether the stop distance, not just the quantity, is realistic.',
    ],
    bullets: [
      `Risk limit: ${money(riskLimit)}`,
      `Average planned risk: ${money(avgRisk)}`,
      `Trades above cap: ${oversize.length}`,
      `Largest planned risk: ${money(Math.max(0, ...analytics.all.map((t) => t.plannedRisk)))}`,
    ],
    evidence: [
      { label: 'Rule', value: `${rules.riskPerTradePct}% of capital` },
      { label: 'Sample', value: `${analytics.all.length} trades` },
    ],
    method: ['Compared every trade’s planned rupee risk with the current capital rule', 'Did not infer position size from broker margin'],
    followUps: ['How do I size an options trade?', 'What is my worst habit?', 'Check a new trade'],
  };
}

function overtradingAnswer(analytics: Analytics, rules: Rules): AssistantAnswer {
  const over = analytics.all.filter((t) => t.breachIds.includes('overtrade'));
  const days = new Map<string, AnnotatedTrade[]>();
  analytics.all.forEach((t) => days.set(t.day, [...(days.get(t.day) ?? []), t]));
  const heavyDays = [...days.values()].filter((d) => d.length > rules.maxTradesPerDay);
  const heavyPnl = heavyDays.reduce((s, d) => s + d.reduce((x, t) => x + t.net, 0), 0);
  return {
    title: over.length ? `You crossed your ${rules.maxTradesPerDay}-trade cap on ${heavyDays.length} days` : 'Your daily trade cap has held',
    paragraphs: [
      `${over.length} trades were beyond your daily cap. Days above the cap produced ${money(heavyPnl)} in total.`,
      'More trades also mean more costs and more decisions under fatigue. Compare the marginal trade — not the whole day — with your first two setups before concluding that activity is the problem.',
    ],
    bullets: [
      `Trades above cap: ${over.length}`,
      `Days above cap: ${heavyDays.length}`,
      `P&L on all trades on those days: ${money(heavyPnl)}`,
      `Costs on breached trades: ${money(over.reduce((s, t) => s + t.costs, 0))}`,
    ],
    evidence: [{ label: 'Cap', value: `${rules.maxTradesPerDay} trades/day` }],
    method: ['Counted entries per calendar day', 'Flagged entries after the cap was reached'],
    followUps: ['What is my worst habit?', 'How much do costs matter?', 'What should I focus on next week?'],
  };
}

function costAnswer(analytics: Analytics): AssistantAnswer {
  const s = analytics.summary;
  const costShare = s.gross !== 0 ? (s.costs / Math.abs(s.gross)) * 100 : 0;
  return {
    title: `Costs are ${money(s.costs)} — ${pct(costShare)} of gross P&L`,
    paragraphs: [
      `Across ${s.totalTrades} trades, recorded costs total ${money(s.costs)}. Gross P&L was ${money(s.gross)}, leaving ${money(s.net)} net.`,
      'If cost share is above roughly 20%, trade frequency is doing real damage even when the setup is right. Check whether your average winning trade is large enough to absorb the round trip.',
    ],
    bullets: [
      `Costs per trade: ${money(s.totalTrades ? s.costs / s.totalTrades : 0)}`,
      `Average win: ${money(s.avgWin)}`,
      `Average loss: ${money(s.avgLoss)}`,
      `Profit factor: ${profitFactorText(s.profitFactor)}`,
    ],
    evidence: [{ label: 'Gross P&L', value: money(s.gross) }],
    method: ['Summed the costs field on every trade', 'Compared total costs with absolute gross P&L'],
    followUps: ['Which setup has the best net result?', 'Am I overtrading?', 'What is a realistic edge?'],
  };
}

function focusAnswer(analytics: Analytics): AssistantAnswer {
  const candidates = analytics.rules
    .filter((r) => r.count >= 2)
    .sort((a, b) => b.severity * b.count - a.severity * a.count);
  const top = candidates[0];
  const second = candidates[1];
  return {
    title: top ? `One rule for next week: fix “${top.label.toLowerCase()}”` : 'One rule for next week: keep the current process unchanged',
    paragraphs: [
      top
        ? `This breach occurred ${top.count} times and has the highest severity-weighted frequency in your journal. Do not try to fix everything. Make this one check unavoidable before entry.`
        : 'With no repeated breaches, the highest-value action is to keep logging. A stable sample is more useful than a new rule.',
      second ? `Keep “${second.label.toLowerCase()}” as a secondary observation, but do not add a second change in the same week.` : 'Add a short note after each trade so next week’s review has context.',
    ],
    bullets: top
      ? [
          `Occurrences: ${top.count}`,
          `Net P&L on those trades: ${money(top.pnl)}`,
          `Average gap vs compliant trades: ${money(top.delta)}`,
          'Test window: four weeks',
        ]
      : ['Log at least 20 trades before changing rules'],
    evidence: [{ label: 'Discipline score', value: `${analytics.summary.disciplineScore}/100` }],
    method: ['Ranked rules by severity × breach count', 'Selected one change only'],
    followUps: ['Show me the evidence', 'What should I stop doing?', 'Open the weekly review'],
  };
}

function fallback(analytics: Analytics): AssistantAnswer {
  return {
    title: 'Here is the honest state of the journal',
    paragraphs: [
      `You have ${analytics.summary.totalTrades} trades, ${money(analytics.summary.net)} net, and a discipline score of ${analytics.summary.disciplineScore}/100.`,
      'Ask about losses, setups, costs, sizing, overtrading or rule breaches. I only answer from the trades stored in this browser — no market predictions and no stock tips.',
    ],
    bullets: analytics.patterns.slice(0, 3).map((p) => `${p.title}: ${money(p.pnl)} across ${p.count} trades`),
    evidence: [
      { label: 'Trades', value: `${analytics.summary.totalTrades}` },
      { label: 'Clean rate', value: pct(analytics.summary.compliantRate) },
    ],
    method: ['Read the local journal summary only'],
    followUps: ['Why am I losing money?', 'Which setup works best?', 'What is my worst habit?'],
  };
}

export function answerQuestion(question: string, analytics: Analytics, rules: Rules): AssistantAnswer {
  const q = question.toLowerCase();
  if (analytics.all.length === 0) {
    return {
      title: 'There is no trade data yet',
      paragraphs: ['Import a CSV or load the demo to ask evidence-based questions.'],
      bullets: [],
      evidence: [],
      method: [],
      followUps: ['Open import'],
    };
  }
  if (/hour|time of day|timing|when do i/.test(q)) return hoursAnswer(analytics);
  if (/after (a )?loss|post-loss|tilt|revenge|cooldown|cool-down/.test(q)) return /cooldown|cool-down|what would/.test(q) ? scenarioAnswer(analytics, rules) : postLossAnswer(analytics);
  if (/highest charge|most expensive|expensive trade|biggest charge/.test(q)) return chargesTradesAnswer(analytics);
  if (/most (often|violated|broken)|break most|violate/.test(q)) return violatedAnswer(analytics);
  if (/scenario|what if|strict|simulate/.test(q)) return scenarioAnswer(analytics, rules);
  if (/why.*(los|money)|losing|loss(es)?\b|red/.test(q) && !/stop/.test(q)) {
    return ruleCost(analytics);
  }
  if (/habit|worst|cost.*(discipline|rule)|rule.*cost|break.*rule|indisciplin/.test(q)) {
    return ruleCost(analytics);
  }
  if (/setup|strategy|best|works/.test(q)) return setupLine(analytics);
  if (/week|last 7|seven|recent/.test(q)) return weeklyAnswer(analytics);
  if (/size|sizing|risk|position/.test(q)) return sizingAnswer(analytics, rules);
  if (/overtrad|too many|frequency|more trades/.test(q)) return overtradingAnswer(analytics, rules);
  if (/cost|charge|brokerage|stt|fees/.test(q)) return costAnswer(analytics);
  if (/focus|next week|change|improve|fix/.test(q)) return focusAnswer(analytics);
  if (/stop/.test(q)) {
    const stopMoved = analytics.all.filter((t) => t.breachIds.includes('stop-moved'));
    return {
      title: `${stopMoved.length} trades had a moved stop`,
      paragraphs: [
        `Those trades netted ${money(stopMoved.reduce((s, t) => s + t.net, 0))}. Widening a stop can occasionally rescue a trade, but it changes the risk you agreed to before entry — which is the one thing you control.`,
        'The journal records stop movement only when you mark it. Treat this as a floor, not a complete count.',
      ],
      bullets: [
        `Stop moved: ${stopMoved.length}`,
        `No stop recorded: ${analytics.all.filter((t) => t.breachIds.includes('no-stop')).length}`,
        `Trades after max losses: ${analytics.all.filter((t) => t.breachIds.includes('loss-streak')).length}`,
      ],
      evidence: [{ label: 'Rule', value: 'Pre-committed stop' }],
      method: ['Read the self-reported stopMoved field and the missing-stop check'],
      followUps: ['What is my worst habit?', 'How is my sizing?', 'What should I focus on?'],
    };
  }
  if (/hello|hi\b|help|what can/.test(q)) return fallback(analytics);
  return fallback(analytics);
}

export const SUGGESTED_QUESTIONS = [
  'Why am I losing money?',
  'Which setup works best?',
  'Am I overtrading?',
  'What is my worst habit?',
  'How much are costs costing me?',
  'Is my position sizing safe?',
  'How was my last 7 days?',
  'What should I focus on next week?',
  'Which hour is weakest?',
  'What happens after a loss?',
  'Which trades had the highest charges?',
  'Which rule do I break most?',
  'What would a 30-minute cooldown have changed?',
];
