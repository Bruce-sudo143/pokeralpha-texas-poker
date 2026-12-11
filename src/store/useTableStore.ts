import { create } from 'zustand';
import { ActionType, AiProfileId, DecisionEvaluation, GameState, HandReviewRecord } from '../engine/types';
import { applyAction, createNewHand } from '../engine/gameMachine';
import { decideAiAction } from '../ai/decision';
import { evaluateHeroDecision } from '../coach/advisor';
import { buildHandReview } from '../coach/handAnalyzer';
import { STAGE_MAP } from '../curriculum/stages';
import { useUserStore } from './useUserStore';
import { useStatsStore } from './useStatsStore';

export interface TableStore {
  game: GameState;
  activeStageId?: string;
  dealerSeat: number;
  handCounter: number;
  heroDecisionSnapshots: GameState[];
  heroEvaluations: DecisionEvaluation[];
  latestReview: HandReviewRecord | null;
  isRewindPractice: boolean;
  rewindSourceHandId?: string;
  aiThinking: boolean;
  fastMode: boolean;

  startNewSession: (stageId?: string) => void;
  dealNextHand: () => void;
  heroAct: (action: ActionType, targetTotalBet?: number) => void;
  rewindToSnapshot: (snapshot: GameState, sourceHandId?: string) => void;
  dismissReview: () => void;
  toggleFastMode: () => void;
}

let aiTimer: ReturnType<typeof setTimeout> | null = null;

function clearAiTimer() {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function makeInitialHand(stageId?: string, dealerSeat = 0, seed = Date.now() % 100000, existingPlayers?: GameState['players']): GameState {
  const user = useUserStore.getState();
  const stage = stageId ? STAGE_MAP[stageId] : undefined;
  const preset = stage?.tablePreset;
  const aiLineup: AiProfileId[] = preset?.aiLineup ?? ['tag', 'calling_station', 'nit', 'lag', 'tag'];

  return createNewHand({
    seed,
    dealerSeat,
    stageId,
    scenario: preset?.focusScenario ?? 'any',
    aiLineup,
    existingPlayers,
    rules: {
      ante: (preset?.enableAnte ?? user.anteEnabled) ? 1 : 0,
      allowLimpHeavyAi: preset?.enableLimpHeavy ?? user.limpHeavyEnabled,
    },
  });
}

export const useTableStore = create<TableStore>((set, get) => {
  const scheduleAiLoop = () => {
    clearAiTimer();
    const state = get();
    const g = state.game;

    if (g.isHandOver) {
      // Hand finished -> build review & record stats (unless rewind practice)
      const review = buildHandReview(g, state.heroEvaluations, state.heroDecisionSnapshots);
      set({ aiThinking: false, latestReview: review });

      if (state.isRewindPractice && state.rewindSourceHandId) {
        void useStatsStore.getState().markHandRewoundAndFixed(state.rewindSourceHandId);
        useUserStore.getState().recordReviewCompleted();
      } else {
        void useStatsStore.getState().addHandReview(review);
        useUserStore.getState().recordTableHandPlayed(state.activeStageId);
      }
      return;
    }

    if (g.activeSeat === null || g.activeSeat === 0) {
      set({ aiThinking: false });
      return;
    }

    // AI's turn
    set({ aiThinking: true });
    const delay = state.fastMode ? 120 : 380;
    aiTimer = setTimeout(() => {
      const latest = get().game;
      if (latest.isHandOver || latest.activeSeat === null || latest.activeSeat === 0) {
        set({ aiThinking: false });
        return;
      }
      const decision = decideAiAction(latest);
      const nextGame = applyAction(latest, decision.action, decision.targetTotalBet);
      set({ game: nextGame });
      scheduleAiLoop();
    }, delay);
  };

  const initialGame = makeInitialHand(undefined, 0, 1001);

  return {
    game: initialGame,
    activeStageId: undefined,
    dealerSeat: 0,
    handCounter: 1,
    heroDecisionSnapshots: [],
    heroEvaluations: [],
    latestReview: null,
    isRewindPractice: false,
    rewindSourceHandId: undefined,
    aiThinking: false,
    fastMode: false,

    startNewSession: (stageId) => {
      clearAiTimer();
      const stage = stageId ? STAGE_MAP[stageId] : undefined;
      if (stage?.tablePreset) {
        useUserStore.getState().setCoachRadar(stage.tablePreset.coachRadarDefaultOn);
      }
      const seed = Math.floor(Math.random() * 900000) + 1000;
      const nextGame = makeInitialHand(stageId, 0, seed);
      set({
        game: nextGame,
        activeStageId: stageId,
        dealerSeat: 0,
        handCounter: 1,
        heroDecisionSnapshots: [],
        heroEvaluations: [],
        latestReview: null,
        isRewindPractice: false,
        rewindSourceHandId: undefined,
      });
      scheduleAiLoop();
    },

    dealNextHand: () => {
      clearAiTimer();
      const s = get();
      const nextDealer = (s.dealerSeat + 1) % 6;
      const seed = Math.floor(Math.random() * 900000) + 1000;
      const nextGame = makeInitialHand(s.activeStageId, nextDealer, seed, s.game.players);
      set({
        game: nextGame,
        dealerSeat: nextDealer,
        handCounter: s.handCounter + 1,
        heroDecisionSnapshots: [],
        heroEvaluations: [],
        latestReview: null,
        isRewindPractice: false,
        rewindSourceHandId: undefined,
      });
      scheduleAiLoop();
    },

    heroAct: (action, targetTotalBet) => {
      const s = get();
      if (s.game.isHandOver || s.game.activeSeat !== 0) return;

      const snapIndex = s.heroDecisionSnapshots.length;
      const evaluation = evaluateHeroDecision(s.game, snapIndex, action, targetTotalBet);
      const nextGame = applyAction(s.game, action, targetTotalBet);

      set({
        game: nextGame,
        heroDecisionSnapshots: [...s.heroDecisionSnapshots, s.game],
        heroEvaluations: [...s.heroEvaluations, evaluation],
      });
      scheduleAiLoop();
    },

    rewindToSnapshot: (snapshot, sourceHandId) => {
      clearAiTimer();
      set({
        game: snapshot,
        heroDecisionSnapshots: [],
        heroEvaluations: [],
        latestReview: null,
        isRewindPractice: true,
        rewindSourceHandId: sourceHandId,
        aiThinking: false,
      });
      // Snapshot is always right at Hero's decision point (activeSeat === 0)
      if (snapshot.activeSeat !== 0) {
        scheduleAiLoop();
      }
    },

    dismissReview: () => set({ latestReview: null }),
    toggleFastMode: () => set((s) => ({ fastMode: !s.fastMode })),
  };
});
