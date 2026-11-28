import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  DEFAULT_PROFILE,
  DEFAULT_RULES,
  type ImportBatch,
  type Profile,
  type ReviewRecord,
  type Rules,
  type StrategyGroup,
  type Trade,
} from '../lib/types';
import { generateDemoTrades } from '../lib/demo';
import type { WhatIfRules } from '../lib/whatIf';

export type Theme = 'night' | 'paper';
export type Mode = 'simple' | 'advanced';

export interface SavedScenario {
  id: string;
  name: string;
  rules: WhatIfRules;
}

export interface PauseState {
  startedAt: string; // ISO
  until: string; // ISO
  minutes: number;
  reason: string;
}

export interface PauseRecord extends PauseState {
  endedEarly: boolean;
  endedAt: string;
}

export interface OhlcBar {
  /** HH:mm local exchange time */
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
}

interface ViraamState {
  trades: Trade[];
  rules: Rules;
  profile: Profile;
  onboarded: boolean;
  demoMode: boolean;
  reducedMotion: boolean;
  theme: Theme;
  mode: Mode;
  reviews: Record<string, ReviewRecord>;
  batches: ImportBatch[];
  scenarios: SavedScenario[];
  /** User-uploaded intraday OHLC keyed by `SYMBOL|YYYY-MM-DD`. */
  ohlc: Record<string, OhlcBar[]>;
  strategies: StrategyGroup[];
  pause: PauseState | null;
  pauseLog: PauseRecord[];
  startPause: (minutes: number, reason: string) => void;
  endPause: (early: boolean) => void;
  loadDemo: () => void;
  addTrade: (trade: Trade) => void;
  updateTrade: (trade: Trade) => void;
  deleteTrade: (id: string) => void;
  importTrades: (trades: Trade[], batch?: ImportBatch) => void;
  undoBatch: (batchId: string) => void;
  setRules: (rules: Rules) => void;
  setProfile: (profile: Profile) => void;
  completeOnboarding: (profile: Profile, rules: Rules, withDemo: boolean) => void;
  clearTrades: () => void;
  resetAll: () => void;
  setReducedMotion: (value: boolean) => void;
  setTheme: (theme: Theme) => void;
  setMode: (mode: Mode) => void;
  saveReview: (week: string, review: ReviewRecord) => void;
  markOnboarded: () => void;
  saveScenario: (s: SavedScenario) => void;
  deleteScenario: (id: string) => void;
  setOhlc: (key: string, bars: OhlcBar[] | null) => void;
  saveStrategy: (g: StrategyGroup) => void;
  deleteStrategy: (id: string) => void;
}

const initial = {
  trades: [] as Trade[],
  rules: DEFAULT_RULES,
  profile: DEFAULT_PROFILE,
  onboarded: false,
  demoMode: false,
  reducedMotion: false,
  theme: 'night' as Theme,
  mode: 'advanced' as Mode,
  reviews: {} as Record<string, ReviewRecord>,
  batches: [] as ImportBatch[],
  scenarios: [] as SavedScenario[],
  ohlc: {} as Record<string, OhlcBar[]>,
  strategies: [] as StrategyGroup[],
  pause: null as PauseState | null,
  pauseLog: [] as PauseRecord[],
};

export const useStore = create<ViraamState>()(
  persist(
    (set) => ({
      ...initial,
      loadDemo: () =>
        set({
          trades: generateDemoTrades(),
          rules: DEFAULT_RULES,
          profile: DEFAULT_PROFILE,
          demoMode: true,
          onboarded: true,
          batches: [],
          strategies: [],
        }),
      addTrade: (trade) =>
        set((state) => ({
          trades: [...state.trades, trade],
          demoMode: trade.source === 'demo' ? state.demoMode : false,
          onboarded: true,
        })),
      updateTrade: (trade) =>
        set((state) => ({ trades: state.trades.map((t) => (t.id === trade.id ? trade : t)) })),
      deleteTrade: (id) => set((state) => ({ trades: state.trades.filter((t) => t.id !== id) })),
      importTrades: (trades, batch) =>
        set((state) => ({
          // Importing real data replaces the synthetic demo rather than mixing with it.
          trades: [...(state.demoMode ? [] : state.trades), ...trades],
          demoMode: false,
          onboarded: true,
          batches: batch ? [batch, ...(state.demoMode ? [] : state.batches)] : state.batches,
        })),
      undoBatch: (batchId) =>
        set((state) => {
          const batch = state.batches.find((b) => b.id === batchId);
          if (!batch) return state;
          const ids = new Set(batch.tradeIds);
          return { trades: state.trades.filter((t) => !ids.has(t.id)), batches: state.batches.filter((b) => b.id !== batchId) };
        }),
      startPause: (minutes, reason) => {
        const now = new Date();
        const m = Math.max(1, Math.min(120, Math.round(minutes)));
        set({ pause: { startedAt: now.toISOString(), until: new Date(now.getTime() + m * 60000).toISOString(), minutes: m, reason: reason.slice(0, 120) } });
      },
      endPause: (early) =>
        set((state) =>
          state.pause
            ? { pause: null, pauseLog: [{ ...state.pause, endedEarly: early, endedAt: new Date().toISOString() }, ...state.pauseLog].slice(0, 200) }
            : state,
        ),
      setRules: (rules) => set({ rules }),
      setProfile: (profile) => set({ profile }),
      completeOnboarding: (profile, rules, withDemo) =>
        set({
          profile,
          rules,
          onboarded: true,
          trades: withDemo ? generateDemoTrades() : [],
          demoMode: withDemo,
        }),
      clearTrades: () => set({ trades: [], demoMode: false, batches: [], strategies: [] }),
      resetAll: () => set({ ...initial }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setTheme: (theme) => set({ theme }),
      setMode: (mode) => set({ mode }),
      saveReview: (week, review) => set((state) => ({ reviews: { ...state.reviews, [week]: review } })),
      markOnboarded: () => set({ onboarded: true }),
      saveScenario: (s) =>
        set((state) => ({
          scenarios: state.scenarios.some((x) => x.id === s.id)
            ? state.scenarios.map((x) => (x.id === s.id ? s : x))
            : [...state.scenarios, s],
        })),
      deleteScenario: (id) => set((state) => ({ scenarios: state.scenarios.filter((s) => s.id !== id) })),
      setOhlc: (key, bars) =>
        set((state) => {
          const next = { ...state.ohlc };
          if (bars) next[key] = bars;
          else delete next[key];
          return { ohlc: next };
        }),
      saveStrategy: (g) =>
        set((state) => ({
          strategies: [...state.strategies.filter((x) => x.id !== g.id), g],
          trades: state.trades.map((t) =>
            g.tradeIds.includes(t.id) ? { ...t, strategyId: g.id } : t.strategyId === g.id ? { ...t, strategyId: undefined } : t,
          ),
        })),
      deleteStrategy: (id) =>
        set((state) => ({
          strategies: state.strategies.filter((x) => x.id !== id),
          trades: state.trades.map((t) => (t.strategyId === id ? { ...t, strategyId: undefined } : t)),
        })),
    }),
    {
      name: 'viraam-store-v1',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // v1 → v2 adds keys only; missing keys fall back to defaults and rules merge with defaults.
      migrate: (persisted) => persisted as ViraamState,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ViraamState>;
        return { ...current, ...p, rules: { ...DEFAULT_RULES, ...(p.rules ?? {}) } };
      },
    },
  ),
);

export function makeId(prefix = 'trade'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
