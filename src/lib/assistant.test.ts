import { describe, expect, it } from 'vitest';
import { answerQuestion, SUGGESTED_QUESTIONS } from './assistant';
import { annotateTrades } from './rules';
import { computeAnalytics } from './analytics';
import { DEFAULT_RULES } from './types';
import { generateDemoTrades } from './demo';

const trades = generateDemoTrades();
const analytics = computeAnalytics(trades, annotateTrades(trades, DEFAULT_RULES));

describe('deterministic assistant', () => {
  it('answers every suggested question with evidence and a method', () => {
    for (const question of SUGGESTED_QUESTIONS) {
      const answer = answerQuestion(question, analytics, DEFAULT_RULES);
      expect(answer.title.length).toBeGreaterThan(3);
      expect(answer.paragraphs.length).toBeGreaterThan(0);
      expect(answer.method.length).toBeGreaterThan(0);
      expect(answer.followUps.length).toBeGreaterThan(0);
    }
  });

  it('routes "Am I overtrading?" to the overtrading analysis', () => {
    const answer = answerQuestion('Am I overtrading?', analytics, DEFAULT_RULES);
    expect(`${answer.title} ${answer.paragraphs.join(' ')}`.toLowerCase()).toMatch(/overtrad|trade/);
    expect(answer.evidence.some((e) => /trade|week|cap/i.test(`${e.label} ${e.value}`))).toBe(true);
  });

  it('routes "What is my worst habit?" to rule-cost evidence', () => {
    const answer = answerQuestion('What is my worst habit?', analytics, DEFAULT_RULES);
    expect(answer.bullets.length).toBeGreaterThan(0);
    expect(answer.paragraphs.join(' ')).toMatch(/rule|breach|cost/i);
  });

  it('gives a data-aware fallback for an off-topic question', () => {
    const answer = answerQuestion('Should I buy Reliance tomorrow?', analytics, DEFAULT_RULES);
    expect(answer.paragraphs.join(' ').toLowerCase()).toMatch(/local|journal|market|stock|predict/);
  });

  it('refuses to invent an answer without data', () => {
    const empty = computeAnalytics([], []);
    const answer = answerQuestion('Why am I losing money?', empty, DEFAULT_RULES);
    expect(answer.title).toMatch(/no trade data/i);
    expect(answer.method).toEqual([]);
  });

  it('is stable across repeated calls', () => {
    const a = answerQuestion('How much are costs costing me?', analytics, DEFAULT_RULES);
    const b = answerQuestion('How much are costs costing me?', analytics, DEFAULT_RULES);
    expect(b).toEqual(a);
  });
});

describe('assistant citations', () => {
  const byId = new Map(analytics.all.map((t) => [t.id, t]));

  it('cites real trades from the weakest hour', () => {
    const a = answerQuestion('Which hour is weakest?', analytics, DEFAULT_RULES);
    expect(a.basis).toBe('statistical');
    expect(a.citations?.length).toBeGreaterThan(0);
    const hours = new Set(a.citations!.map((id) => byId.get(id)!.date.slice(11, 13)));
    expect(hours.size).toBe(1);
  });

  it('cites the most expensive trades in descending order of charges', () => {
    const a = answerQuestion('Which trades had the highest charges?', analytics, DEFAULT_RULES);
    const costs = a.citations!.map((id) => byId.get(id)!.costs);
    expect(costs).toEqual([...costs].sort((x, y) => y - x));
    expect(costs[0]).toBe(Math.max(...analytics.all.map((t) => t.costs)));
  });

  it('cites only trades that breached the most-violated rule', () => {
    const a = answerQuestion('Which rule do I break most?', analytics, DEFAULT_RULES);
    expect(a.basis).toBe('rule');
    const top = [...analytics.rules].sort((x, y) => y.count - x.count)[0];
    expect(a.citations!.every((id) => byId.get(id)!.breachIds.includes(top.rule))).toBe(true);
  });

  it('routes the cooldown question to a scenario replay', () => {
    const a = answerQuestion('What would a 30-minute cooldown have changed?', analytics, DEFAULT_RULES);
    expect(a.basis).toBe('scenario');
    expect(a.paragraphs.join(' ')).toMatch(/mechanical filter/);
  });

  it('describes post-loss entries without naming an emotion as fact', () => {
    const a = answerQuestion('What happens after a loss?', analytics, DEFAULT_RULES);
    expect(a.paragraphs.join(' ')).toMatch(/does not establish revenge/);
  });
});
