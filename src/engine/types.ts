export type Suit = 's' | 'h' | 'd' | 'c';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type Position = 'UTG' | 'MP' | 'CO' | 'BTN' | 'SB' | 'BB';
export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin';

export type HandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_a_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_a_kind'
  | 'straight_flush'
  | 'royal_flush';

export interface EvaluatedHand {
  category: HandCategory;
  categoryRank: number; // 0..9
  score: number;
  bestFive: Card[];
  labelZh: string;
  categoryLabelZh: string;
}

export type AiProfileId = 'nit' | 'calling_station' | 'lag' | 'tag';

export interface SeatPlayer {
  seatIndex: number;
  id: string;
  name: string;
  isHero: boolean;
  position: Position;
  aiProfile?: AiProfileId;
  stack: number;
  currentBet: number;
  totalInvested: number;
  holeCards: [Card, Card] | [];
  folded: boolean;
  allIn: boolean;
  actedThisStreet: boolean;
  vpipHands: number;
  pfrHands: number;
  totalHands: number;
  lastActionLabel?: string;
}

export interface ActionRecord {
  id: string;
  street: Street;
  seatIndex: number;
  position: Position;
  type: ActionType;
  amount: number; // chips put in on this action
  totalBetAfter: number;
  potAfter: number;
  timestamp: number;
}

export interface TableRules {
  smallBlind: number;
  bigBlind: number;
  startingStackBB: number;
  ante: number;
  allowLimpHeavyAi: boolean;
}

export interface PotWinner {
  seatIndex: number;
  amountWon: number;
  handLabel: string;
  bestFive?: Card[];
}

export interface GameState {
  handId: string;
  seed: number;
  stageId?: string;
  rules: TableRules;
  street: Street;
  dealerSeat: number;
  activeSeat: number | null;
  players: SeatPlayer[];
  deckRemaining: Card[];
  board: Card[];
  pot: number;
  currentHighestBet: number;
  minRaiseDelta: number;
  lastAggressorSeat: number | null;
  actions: ActionRecord[];
  isHandOver: boolean;
  winners?: PotWinner[];
}

export interface LegalActions {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canBet: boolean;
  canRaise: boolean;
  minBetOrRaiseTo: number;
  maxBetOrRaiseTo: number;
  canAllIn: boolean;
}

export type LeakDimension =
  | 'preflop_discipline'
  | 'position_awareness'
  | 'odds_math'
  | 'postflop_value'
  | 'pot_control'
  | 'opponent_exploit';

export interface DecisionEvaluation {
  snapshotIndex: number;
  street: Street;
  heroAction: ActionType;
  heroAmountBB: number;
  recommendedAction: ActionType;
  recommendedSizingBB?: number;
  grade: 'optimal' | 'acceptable' | 'mistake' | 'blunder';
  evDiffBB: number;
  dimension: LeakDimension;
  explanation: string;
  tradingAnalogy: string;
}

export interface HandReviewRecord {
  handId: string;
  timestamp: number;
  stageId?: string;
  heroPosition: Position;
  heroCards: [Card, Card];
  finalBoard: Card[];
  actualNetBB: number;
  expectedEvBB: number;
  totalEvLossBB: number;
  isLuckyWin: boolean;
  isBadBeat: boolean;
  evaluations: DecisionEvaluation[];
  decisionSnapshots: GameState[];
  rewoundAndFixed: boolean;
}

export const RANK_LABEL: Record<Rank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: 'T',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export const SUIT_SYMBOL: Record<Suit, string> = {
  s: '♠',
  h: '♥',
  d: '♦',
  c: '♣',
};

export function cardToString(c: Card): string {
  return `${RANK_LABEL[c.rank]}${SUIT_SYMBOL[c.suit]}`;
}

export function cardKey(c: Card): string {
  return `${c.rank}${c.suit}`;
}

export function parseCard(code: string): Card {
  const rankMap: Record<string, Rank> = {
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    T: 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14,
  };
  const r = rankMap[code[0].toUpperCase()];
  const s = code[1].toLowerCase() as Suit;
  if (!r || !['s', 'h', 'd', 'c'].includes(s)) {
    throw new Error(`Invalid card code: ${code}`);
  }
  return { rank: r, suit: s };
}

export function parseCards(codes: string[]): Card[] {
  return codes.map(parseCard);
}
