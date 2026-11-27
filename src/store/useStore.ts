import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_PROFILE, DEFAULT_RULES, type Profile, type ReviewRecord, type Rules, type Trade } from '../lib/types';
import { generateDemoTrades } from '../lib/demo';

interface ViraamState {
  trades: Trade[];
  rules: Rules;
  profile: Profile;
  onboarded: boolean;
  demoMode: boolean;
  reducedMotion: boolean;
  reviews: Record<string, ReviewRecord>;
  loadDemo: () => void;
  addTrade: (trade: Trade) => void;
  updateTrade: (trade: Trade) => void;
  deleteTrade: (id: string) => void;
  importTrades: (trades: Trade[]) => void;
  setRules: (rules: Rules) => void;
  setProfile: (profile: Profile) => void;
  completeOnboarding: (profile: Profile, rules: Rules, withDemo: boolean) => void;
  clearTrades: () => void;
  resetAll: () => void;
  setReducedMotion: (value: boolean) => void;
  saveReview: (week: string, review: ReviewRecord) => void;
  markOnboarded: () => void;
}

const initial = {
  trades: [] as Trade[],
  rules: DEFAULT_RULES,
  profile: DEFAULT_PROFILE,
  onboarded: false,
  demoMode: false,
  reducedMotion: false,
  reviews: {} as Record<string, ReviewRecord>,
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
      importTrades: (trades) =>
        set((state) => ({ trades: [...state.trades, ...trades], demoMode: false, onboarded: true })),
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
      clearTrades: () => set({ trades: [], demoMode: false }),
      resetAll: () => set({ ...initial }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      saveReview: (week, review) =>
        set((state) => ({ reviews: { ...state.reviews, [week]: review } })),
      markOnboarded: () => set({ onboarded: true }),
    }),
    {
      name: 'viraam-store-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

export function makeId(prefix = 'trade'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
