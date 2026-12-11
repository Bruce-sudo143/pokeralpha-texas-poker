import { create } from 'zustand';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { HandReviewRecord } from '../engine/types';

const HANDS_KEY = 'pokeralpha_hands_v1';
const MAX_STORED_HANDS = 300;

export interface StatsStore {
  hands: HandReviewRecord[];
  loaded: boolean;
  hydrate: () => Promise<void>;
  addHandReview: (record: HandReviewRecord) => Promise<void>;
  replaceAllHands: (records: HandReviewRecord[]) => Promise<void>;
  markHandRewoundAndFixed: (handId: string) => Promise<void>;
  clearAllStats: () => Promise<void>;
}

export const useStatsStore = create<StatsStore>((set, get) => ({
  hands: [],
  loaded: false,
  hydrate: async () => {
    if (get().loaded) return;
    try {
      const stored = (await idbGet<HandReviewRecord[]>(HANDS_KEY)) ?? [];
      set({ hands: stored, loaded: true });
    } catch {
      set({ hands: [], loaded: true });
    }
  },
  addHandReview: async (record) => {
    const next = [...get().hands, record].slice(-MAX_STORED_HANDS);
    set({ hands: next });
    try {
      await idbSet(HANDS_KEY, next);
    } catch {
      // ignore storage errors
    }
  },
  replaceAllHands: async (records) => {
    const next = records.slice(-MAX_STORED_HANDS);
    set({ hands: next, loaded: true });
    try {
      await idbSet(HANDS_KEY, next);
    } catch {
      // ignore storage errors
    }
  },
  markHandRewoundAndFixed: async (handId) => {
    const next = get().hands.map((h) => (h.handId === handId ? { ...h, rewoundAndFixed: true } : h));
    set({ hands: next });
    try {
      await idbSet(HANDS_KEY, next);
    } catch {
      // ignore
    }
  },
  clearAllStats: async () => {
    set({ hands: [] });
    try {
      await idbSet(HANDS_KEY, []);
    } catch {
      // ignore
    }
  },
}));
