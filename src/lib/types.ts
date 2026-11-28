export type Segment =
  | 'Index Options'
  | 'Index Futures'
  | 'Stock Options'
  | 'Equity Intraday'
  | 'Equity Delivery';

export type Direction = 'Long' | 'Short';

export type Emotion =
  | 'Calm'
  | 'Confident'
  | 'FOMO'
  | 'Revenge'
  | 'Anxious'
  | 'Bored'
  | 'Greedy';

export type Setup =
  | 'Opening range breakout'
  | 'Trend continuation'
  | 'Mean reversion'
  | 'Expiry scalp'
  | 'Swing breakout'
  | 'News reaction';

export interface Trade {
  id: string;
  /** ISO local date-time, e.g. 2026-11-20T09:42 */
  date: string;
  symbol: string;
  segment: Segment;
  direction: Direction;
  qty: number;
  entry: number;
  exit: number;
  stop: number | null;
  target: number | null;
  grossPnl: number;
  costs: number;
  setup: Setup;
  emotion: Emotion;
  /** Rupee risk intended at entry (qty × stop distance). */
  plannedRisk: number;
  durationMin: number;
  stopMoved: boolean;
  followedPlan: boolean;
  notes: string;
  source: 'demo' | 'import' | 'manual';
  /** ISO local exit time when known (execution imports). */
  exitDate?: string;
  /** Broker execution / trade IDs that make up this round trip. */
  executionIds?: string[];
  /** Charges as reported in the broker file, when the file has them. */
  chargesReported?: number | null;
  /** How `costs` was obtained. */
  costsBasis?: 'reported' | 'calculated' | 'user';
  /** Import batch that created this trade (for undo). */
  batchId?: string;
  /** User-confirmed multi-leg strategy group. */
  strategyId?: string;
  /** Free-form user tags (playbook names, mistakes, market conditions). */
  tags?: string[];
}

export interface StrategyGroup {
  id: string;
  name: string;
  kind: 'Vertical spread' | 'Iron condor' | 'Straddle' | 'Strangle' | 'Hedge' | 'Custom';
  tradeIds: string[];
  note: string;
}

export interface ImportBatch {
  id: string;
  at: string;
  fileName: string;
  format: string;
  tradeIds: string[];
  executionKeys: string[];
}

export type RuleId =
  | 'risk'
  | 'daily-loss'
  | 'overtrade'
  | 'revenge'
  | 'outside-window'
  | 'no-stop'
  | 'stop-moved'
  | 'min-rr'
  | 'loss-streak';

export interface RuleBreach {
  rule: RuleId;
  label: string;
  severity: 1 | 2 | 3;
  detail: string;
}

export interface Rules {
  capital: number;
  riskPerTradePct: number;
  dailyLossLimitPct: number;
  maxTradesPerDay: number;
  windowStart: string;
  windowEnd: string;
  minRR: number;
  maxConsecutiveLosses: number;
}

export interface Profile {
  name: string;
  experience: 'New' | '1–3 years' | '3+ years';
  market: 'F&O' | 'Equity intraday' | 'Mix';
}

export interface ReviewRecord {
  completed: string[];
  focus: string;
  note: string;
  closedAt: string;
}

export const DEFAULT_RULES: Rules = {
  capital: 500000,
  riskPerTradePct: 1,
  dailyLossLimitPct: 2,
  maxTradesPerDay: 3,
  windowStart: '09:20',
  windowEnd: '15:10',
  minRR: 1.5,
  maxConsecutiveLosses: 2,
};

export const DEFAULT_PROFILE: Profile = {
  name: 'Mohit',
  experience: '1–3 years',
  market: 'F&O',
};

export const SETUPS: Setup[] = [
  'Opening range breakout',
  'Trend continuation',
  'Mean reversion',
  'Expiry scalp',
  'Swing breakout',
  'News reaction',
];

export const EMOTIONS: Emotion[] = [
  'Calm',
  'Confident',
  'FOMO',
  'Revenge',
  'Anxious',
  'Bored',
  'Greedy',
];

export const SEGMENTS: Segment[] = [
  'Index Options',
  'Index Futures',
  'Stock Options',
  'Equity Intraday',
  'Equity Delivery',
];

export const TRADE_RULE_LABELS: Record<RuleId, string> = {
  risk: 'Risk above plan',
  'daily-loss': 'Traded past daily loss limit',
  overtrade: 'More trades than planned',
  revenge: 'Revenge trade after a loss',
  'outside-window': 'Outside trading window',
  'no-stop': 'No stop recorded',
  'stop-moved': 'Stop moved',
  'min-rr': 'Reward below minimum R:R',
  'loss-streak': 'Traded after max consecutive losses',
};
