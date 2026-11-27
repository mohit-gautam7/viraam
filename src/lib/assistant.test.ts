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
