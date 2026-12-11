import { create } from 'zustand';
import { STAGES } from '../curriculum/stages';

export interface StageProgressEntry {
  cardsCompleted: boolean;
  completedCardIds: string[];
  bestDrillAccuracy: number; // 0..1
  tableHandsPlayed: number;
  unlocked: boolean;
  mastered: boolean;
}

export interface DailyGoalState {
  date: string;
  drillsDone: number;
  handsDone: number;
  reviewsDone: number;
}

interface PersistedUser {
  schemaVersion: number;
  onboardingCompleted: boolean;
  plainLanguageMode: boolean;
  coachRadarEnabled: boolean;
  displayUnit: 'bb' | 'chips';
  anteEnabled: boolean;
  limpHeavyEnabled: boolean;
  streakDays: number;
  lastActiveDate: string;
  stageProgress: Record<string, StageProgressEntry>;
  dailyGoal: DailyGoalState;
}

const STORAGE_KEY = 'pokeralpha_user_v1';

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildDefaultStageProgress(): Record<string, StageProgressEntry> {
  const progress: Record<string, StageProgressEntry> = {};
  STAGES.forEach((s, idx) => {
    progress[s.id] = {
      cardsCompleted: false,
      completedCardIds: [],
      bestDrillAccuracy: 0,
      tableHandsPlayed: 0,
      // Unlock Stage 0.1 by default (and allow users to jump into Stage 1 or any unlocked stage cleanly)
      unlocked: idx === 0,
      mastered: false,
    };
  });
  return progress;
}

function loadInitialUser(): PersistedUser {
  const today = todayStr();
  const fallback: PersistedUser = {
    schemaVersion: 1,
    onboardingCompleted: false,
    plainLanguageMode: true,
    coachRadarEnabled: true,
    displayUnit: 'bb',
    anteEnabled: false,
    limpHeavyEnabled: false,
    streakDays: 1,
    lastActiveDate: today,
    stageProgress: buildDefaultStageProgress(),
    dailyGoal: { date: today, drillsDone: 0, handsDone: 0, reviewsDone: 0 },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedUser>;
    const mergedStages = buildDefaultStageProgress();
    if (parsed.stageProgress) {
      for (const [k, v] of Object.entries(parsed.stageProgress)) {
        if (mergedStages[k]) mergedStages[k] = { ...mergedStages[k], ...v };
      }
    }
    const dailyGoal =
      parsed.dailyGoal && parsed.dailyGoal.date === today
        ? parsed.dailyGoal
        : { date: today, drillsDone: 0, handsDone: 0, reviewsDone: 0 };

    let streakDays = parsed.streakDays ?? 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const prev = new Date(parsed.lastActiveDate).getTime();
      const now = new Date(today).getTime();
      const diffDays = Math.round((now - prev) / 86400000);
      streakDays = diffDays === 1 ? streakDays + 1 : 1;
    }

    return {
      ...fallback,
      ...parsed,
      stageProgress: mergedStages,
      dailyGoal,
      streakDays,
      lastActiveDate: today,
    };
  } catch {
    return fallback;
  }
}

function saveUser(u: PersistedUser): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
  } catch {
    // ignore quota errors
  }
}

function recomputeUnlocks(stageProgress: Record<string, StageProgressEntry>): Record<string, StageProgressEntry> {
  const next = { ...stageProgress };
  for (let i = 0; i < STAGES.length; i++) {
    const st = STAGES[i];
    const cur = { ...next[st.id] };
    const req = st.unlockRequirements;
    const mastered =
      cur.cardsCompleted &&
      cur.bestDrillAccuracy >= req.minDrillAccuracy &&
      cur.tableHandsPlayed >= req.requiredTableHands;
    cur.mastered = mastered;

    if (i === 0) {
      cur.unlocked = true;
    } else {
      const prevId = req.prevStageId ?? STAGES[i - 1].id;
      const prev = next[prevId];
      // Unlock next stage once previous stage's cards & drills are passed (or fully mastered)
      if (prev && (prev.mastered || (prev.cardsCompleted && prev.bestDrillAccuracy >= STAGES[i - 1].unlockRequirements.minDrillAccuracy))) {
        cur.unlocked = true;
      }
    }
    next[st.id] = cur;
  }
  return next;
}

export interface UserStore extends PersistedUser {
  activeGlossaryTermId: string | null;
  openGlossaryTerm: (id: string) => void;
  closeGlossaryTerm: () => void;
  togglePlainLanguageMode: () => void;
  toggleCoachRadar: () => void;
  setCoachRadar: (v: boolean) => void;
  toggleDisplayUnit: () => void;
  toggleAnte: () => void;
  toggleLimpHeavy: () => void;
  unlockAllStagesForPreview: () => void;
  markCardCompleted: (stageId: string, cardId: string, totalCardsInStage: number) => void;
  recordDrillSession: (stageId: string, accuracy: number, count: number) => void;
  recordTableHandPlayed: (stageId?: string) => void;
  recordReviewCompleted: () => void;
  exportSnapshotJson: () => string;
  importSnapshotJson: (json: string) => boolean;
}

const initial = loadInitialUser();

export const useUserStore = create<UserStore>((set, get) => {
  const persistCurrent = (next: Partial<PersistedUser>) => {
    set((state) => {
      const merged: UserStore = { ...state, ...next };
      const toSave: PersistedUser = {
        schemaVersion: 1,
        onboardingCompleted: merged.onboardingCompleted,
        plainLanguageMode: merged.plainLanguageMode,
        coachRadarEnabled: merged.coachRadarEnabled,
        displayUnit: merged.displayUnit,
        anteEnabled: merged.anteEnabled,
        limpHeavyEnabled: merged.limpHeavyEnabled,
        streakDays: merged.streakDays,
        lastActiveDate: todayStr(),
        stageProgress: merged.stageProgress,
        dailyGoal: merged.dailyGoal,
      };
      saveUser(toSave);
      return next;
    });
  };

  return {
    ...initial,
    activeGlossaryTermId: null,
    openGlossaryTerm: (id) => set({ activeGlossaryTermId: id }),
    closeGlossaryTerm: () => set({ activeGlossaryTermId: null }),
    togglePlainLanguageMode: () => persistCurrent({ plainLanguageMode: !get().plainLanguageMode }),
    toggleCoachRadar: () => persistCurrent({ coachRadarEnabled: !get().coachRadarEnabled }),
    setCoachRadar: (v) => persistCurrent({ coachRadarEnabled: v }),
    toggleDisplayUnit: () => persistCurrent({ displayUnit: get().displayUnit === 'bb' ? 'chips' : 'bb' }),
    toggleAnte: () => persistCurrent({ anteEnabled: !get().anteEnabled }),
    toggleLimpHeavy: () => persistCurrent({ limpHeavyEnabled: !get().limpHeavyEnabled }),
    unlockAllStagesForPreview: () => {
      const next = { ...get().stageProgress };
      for (const s of STAGES) {
        next[s.id] = { ...next[s.id], unlocked: true };
      }
      persistCurrent({ stageProgress: next, onboardingCompleted: true });
    },
    markCardCompleted: (stageId, cardId, totalCardsInStage) => {
      const prev = get().stageProgress[stageId];
      if (!prev) return;
      const setIds = new Set(prev.completedCardIds);
      setIds.add(cardId);
      const completedCardIds = Array.from(setIds);
      const cardsCompleted = completedCardIds.length >= totalCardsInStage;
      const updated = recomputeUnlocks({
        ...get().stageProgress,
        [stageId]: { ...prev, completedCardIds, cardsCompleted },
      });
      const onboardingCompleted =
        get().onboardingCompleted ||
        ['stage-0-1', 'stage-0-2', 'stage-0-3', 'stage-0-4'].every((id) => updated[id]?.cardsCompleted);
      persistCurrent({ stageProgress: updated, onboardingCompleted });
    },
    recordDrillSession: (stageId, accuracy, count) => {
      const prev = get().stageProgress[stageId];
      const today = todayStr();
      const daily =
        get().dailyGoal.date === today
          ? { ...get().dailyGoal, drillsDone: get().dailyGoal.drillsDone + count }
          : { date: today, drillsDone: count, handsDone: 0, reviewsDone: 0 };

      if (!prev) {
        persistCurrent({ dailyGoal: daily });
        return;
      }
      const bestDrillAccuracy = Math.max(prev.bestDrillAccuracy, accuracy);
      const updated = recomputeUnlocks({
        ...get().stageProgress,
        [stageId]: { ...prev, bestDrillAccuracy },
      });
      persistCurrent({ stageProgress: updated, dailyGoal: daily });
    },
    recordTableHandPlayed: (stageId) => {
      const today = todayStr();
      const daily =
        get().dailyGoal.date === today
          ? { ...get().dailyGoal, handsDone: get().dailyGoal.handsDone + 1 }
          : { date: today, drillsDone: 0, handsDone: 1, reviewsDone: 0 };

      if (stageId && get().stageProgress[stageId]) {
        const prev = get().stageProgress[stageId];
        const updated = recomputeUnlocks({
          ...get().stageProgress,
          [stageId]: { ...prev, tableHandsPlayed: prev.tableHandsPlayed + 1 },
        });
        persistCurrent({ stageProgress: updated, dailyGoal: daily });
      } else {
        persistCurrent({ dailyGoal: daily });
      }
    },
    recordReviewCompleted: () => {
      const today = todayStr();
      const daily =
        get().dailyGoal.date === today
          ? { ...get().dailyGoal, reviewsDone: get().dailyGoal.reviewsDone + 1 }
          : { date: today, drillsDone: 0, handsDone: 0, reviewsDone: 1 };
      persistCurrent({ dailyGoal: daily });
    },
    exportSnapshotJson: () => {
      const s = get();
      return JSON.stringify(
        {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          user: {
            onboardingCompleted: s.onboardingCompleted,
            plainLanguageMode: s.plainLanguageMode,
            coachRadarEnabled: s.coachRadarEnabled,
            displayUnit: s.displayUnit,
            streakDays: s.streakDays,
            lastActiveDate: s.lastActiveDate,
            stageProgress: s.stageProgress,
            dailyGoal: s.dailyGoal,
          },
        },
        null,
        2,
      );
    },
    importSnapshotJson: (json) => {
      try {
        const parsed = JSON.parse(json);
        if (!parsed?.user?.stageProgress) return false;
        const merged = recomputeUnlocks({ ...buildDefaultStageProgress(), ...parsed.user.stageProgress });
        persistCurrent({ ...parsed.user, stageProgress: merged });
        return true;
      } catch {
        return false;
      }
    },
  };
});
