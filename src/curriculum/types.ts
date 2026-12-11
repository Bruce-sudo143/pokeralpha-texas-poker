import { AiProfileId, Card, Position } from '../engine/types';

export type GlossaryCategory =
  | 'basic_rules'
  | 'positions'
  | 'actions'
  | 'math_ev'
  | 'strategy'
  | 'formats';

export interface GlossaryTerm {
  id: string;
  term: string;
  plainLabel: string;
  category: GlossaryCategory;
  oneLiner: string;
  tradingAnalogy: string;
  quickExample: string;
}

export interface StageConfig {
  id: string;
  phase: 'onboarding' | 'core';
  order: number;
  code: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  unlockRequirements: {
    prevStageId?: string;
    minDrillAccuracy: number;
    requiredTableHands: number;
  };
  tablePreset?: {
    coachRadarDefaultOn: boolean;
    focusScenario: 'any' | 'preflop' | 'draws' | 'flop_cbet' | 'pot_control' | 'exploit';
    aiLineup: AiProfileId[];
    enableAnte?: boolean;
    enableLimpHeavy?: boolean;
  };
  featuredTermIds: string[];
}

interface BaseCard {
  id: string;
  stageId: string;
  title: string;
  takeaway: string;
}

export interface AnalogyCard extends BaseCard {
  kind: 'analogy';
  body: string;
  pokerSide: { label: string; desc: string };
  tradingSide: { label: string; desc: string };
}

export interface HandVisualCard extends BaseCard {
  kind: 'hand_visual';
  body: string;
  heroCards?: Card[];
  boardCards?: Card[];
  highlightIndices?: number[]; // indices in [...heroCards, ...boardCards]
  highlightPosition?: Position;
  caption?: string;
}

export interface QuickCheckCard extends BaseCard {
  kind: 'quick_check';
  prompt: string;
  heroCards?: Card[];
  boardCards?: Card[];
  options: {
    id: string;
    label: string;
    isCorrect: boolean;
    feedback: string;
  }[];
}

export interface OddsSandboxCard extends BaseCard {
  kind: 'odds_sandbox';
  body: string;
  initialPot: number;
  defaultBetRatio: number;
  sampleOuts?: number;
}

export interface RangeMatrixCard extends BaseCard {
  kind: 'range_matrix';
  body: string;
  availablePositions: Position[];
  focusHands?: string[];
}

export type LessonCard =
  | AnalogyCard
  | HandVisualCard
  | QuickCheckCard
  | OddsSandboxCard
  | RangeMatrixCard;

export type DrillOptionAction =
  | 'fold'
  | 'check'
  | 'call'
  | 'raise_small'
  | 'raise_medium'
  | 'raise_large'
  | 'allin';

export interface SpotDrill {
  id: string;
  stageId: string;
  category: 'rules' | 'hand_rank' | 'preflop' | 'position' | 'odds' | 'flop' | 'pot_control' | 'exploit';
  difficulty: 1 | 2 | 3;
  scenarioTitle: string;
  heroPosition: Position;
  heroCards: [Card, Card];
  board: Card[];
  potBB: number;
  toCallBB: number;
  effectiveStackBB: number;
  villainSummary: string;
  villainProfile?: AiProfileId;
  options: {
    id: string;
    action: DrillOptionAction;
    label: string;
    grade: 'optimal' | 'acceptable' | 'mistake';
    evDiffBB: number;
    explanation: string;
    tradingTip: string;
  }[];
}
