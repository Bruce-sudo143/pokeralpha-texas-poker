import {
  ActionRecord,
  ActionType,
  AiProfileId,
  GameState,
  LegalActions,
  Position,
  SeatPlayer,
  Street,
  TableRules,
} from './types';
import { buildScenarioDeck } from './deck';
import { resolvePots } from './pots';

const POSITIONS_6MAX: Position[] = ['BTN', 'SB', 'BB', 'UTG', 'MP', 'CO'];

export const DEFAULT_RULES: TableRules = {
  smallBlind: 1,
  bigBlind: 2,
  startingStackBB: 100,
  ante: 0,
  allowLimpHeavyAi: false,
};

export const AI_SEAT_META: Record<AiProfileId, { name: string; tagZh: string }> = {
  nit: { name: '岩石老王', tagZh: '紧弱岩石' },
  calling_station: { name: '铁头小张', tagZh: '跟注站' },
  lag: { name: '疯狗阿强', tagZh: '松凶疯狗' },
  tag: { name: '鲨鱼陈总', tagZh: '均衡鲨鱼' },
};

function cloneState(state: GameState): GameState {
  return {
    ...state,
    rules: { ...state.rules },
    players: state.players.map((p) => ({
      ...p,
      holeCards: p.holeCards.length === 2 ? [p.holeCards[0], p.holeCards[1]] : [],
    })),
    deckRemaining: [...state.deckRemaining],
    board: [...state.board],
    actions: [...state.actions],
    winners: state.winners ? [...state.winners] : undefined,
  };
}

export interface CreateHandOptions {
  seed: number;
  dealerSeat: number;
  rules?: Partial<TableRules>;
  stageId?: string;
  scenario?: 'any' | 'preflop' | 'draws' | 'flop_cbet' | 'pot_control' | 'exploit';
  aiLineup?: AiProfileId[];
  existingPlayers?: SeatPlayer[];
}

export function createNewHand(opts: CreateHandOptions): GameState {
  const rules: TableRules = { ...DEFAULT_RULES, ...(opts.rules ?? {}) };
  const startStack = rules.startingStackBB * rules.bigBlind;
  const lineup: AiProfileId[] = opts.aiLineup ?? ['tag', 'calling_station', 'nit', 'lag', 'tag'];

  const deck = buildScenarioDeck(opts.seed, opts.scenario, 6);
  const dealerSeat = ((opts.dealerSeat % 6) + 6) % 6;

  // Assign positions clockwise starting from dealerSeat = BTN
  const players: SeatPlayer[] = Array.from({ length: 6 }, (_, seatIndex) => {
    const offset = (seatIndex - dealerSeat + 6) % 6;
    const position = POSITIONS_6MAX[offset];
    const prev = opts.existingPlayers?.[seatIndex];
    const isHero = seatIndex === 0;
    const aiProfile = isHero ? undefined : lineup[(seatIndex - 1) % lineup.length];
    const meta = aiProfile ? AI_SEAT_META[aiProfile] : undefined;

    // Auto top-up to 100BB if any stack drops below 40BB so cash-game drills stay 100BB deep
    const carriedStack = prev && prev.stack >= rules.bigBlind * 40 ? prev.stack : startStack;

    return {
      seatIndex,
      id: isHero ? 'hero' : `ai-${seatIndex}`,
      name: isHero ? '我 (Hero)' : `${meta!.name}`,
      isHero,
      position,
      aiProfile,
      stack: carriedStack,
      currentBet: 0,
      totalInvested: 0,
      holeCards: [],
      folded: false,
      allIn: false,
      actedThisStreet: false,
      vpipHands: prev?.vpipHands ?? 0,
      pfrHands: prev?.pfrHands ?? 0,
      totalHands: (prev?.totalHands ?? 0) + 1,
      lastActionLabel: undefined,
    };
  });

  // Deal 2 hole cards to each player (Hero seat 0 gets cards 0,1 to align with scenario deck)
  let deckCursor = 0;
  for (let i = 0; i < 6; i++) {
    players[i].holeCards = [deck[deckCursor], deck[deckCursor + 1]];
    deckCursor += 2;
  }

  let pot = 0;
  const actions: ActionRecord[] = [];
  const makeRec = (seat: SeatPlayer, type: ActionType, amount: number): ActionRecord => ({
    id: `act-${actions.length}`,
    street: 'preflop',
    seatIndex: seat.seatIndex,
    position: seat.position,
    type,
    amount,
    totalBetAfter: seat.currentBet,
    potAfter: pot,
    timestamp: actions.length,
  });

  // Post Antes if enabled
  if (rules.ante > 0) {
    for (const p of players) {
      const antePaid = Math.min(p.stack, rules.ante);
      p.stack -= antePaid;
      p.totalInvested += antePaid;
      pot += antePaid;
      if (p.stack === 0) p.allIn = true;
    }
  }

  // Post SB & BB
  const sbSeat = players.find((p) => p.position === 'SB')!;
  const bbSeat = players.find((p) => p.position === 'BB')!;

  const sbPaid = Math.min(sbSeat.stack, rules.smallBlind);
  sbSeat.stack -= sbPaid;
  sbSeat.currentBet = sbPaid;
  sbSeat.totalInvested += sbPaid;
  pot += sbPaid;
  if (sbSeat.stack === 0) sbSeat.allIn = true;
  sbSeat.lastActionLabel = `小盲 ${sbPaid}`;
  actions.push(makeRec(sbSeat, 'bet', sbPaid));

  const bbPaid = Math.min(bbSeat.stack, rules.bigBlind);
  bbSeat.stack -= bbPaid;
  bbSeat.currentBet = bbPaid;
  bbSeat.totalInvested += bbPaid;
  pot += bbPaid;
  if (bbSeat.stack === 0) bbSeat.allIn = true;
  bbSeat.lastActionLabel = `大盲 ${bbPaid}`;
  actions.push(makeRec(bbSeat, 'bet', bbPaid));

  const utgSeat = players.find((p) => p.position === 'UTG')!;

  return {
    handId: `hand-${opts.seed}-${dealerSeat}`,
    seed: opts.seed,
    stageId: opts.stageId,
    rules,
    street: 'preflop',
    dealerSeat,
    activeSeat: utgSeat.seatIndex,
    players,
    deckRemaining: deck.slice(deckCursor),
    board: [],
    pot,
    currentHighestBet: rules.bigBlind,
    minRaiseDelta: rules.bigBlind,
    lastAggressorSeat: bbSeat.seatIndex,
    actions,
    isHandOver: false,
  };
}

export function getLegalActions(state: GameState): LegalActions {
  if (state.isHandOver || state.activeSeat === null) {
    return {
      canFold: false,
      canCheck: false,
      canCall: false,
      callAmount: 0,
      canBet: false,
      canRaise: false,
      minBetOrRaiseTo: 0,
      maxBetOrRaiseTo: 0,
      canAllIn: false,
    };
  }

  const p = state.players[state.activeSeat];
  const toCall = Math.max(0, state.currentHighestBet - p.currentBet);
  const maxTotalBet = p.currentBet + p.stack;

  const canCheck = toCall === 0;
  const canCall = toCall > 0 && p.stack > 0;
  const callAmount = Math.min(toCall, p.stack);

  const canBet = state.currentHighestBet === 0 && p.stack > 0;
  const minBet = Math.min(state.rules.bigBlind, maxTotalBet);

  const canRaise = state.currentHighestBet > 0 && maxTotalBet > state.currentHighestBet;
  const minRaiseTo = Math.min(state.currentHighestBet + state.minRaiseDelta, maxTotalBet);

  return {
    canFold: toCall > 0,
    canCheck,
    canCall,
    callAmount,
    canBet,
    canRaise,
    minBetOrRaiseTo: canBet ? minBet : minRaiseTo,
    maxBetOrRaiseTo: maxTotalBet,
    canAllIn: p.stack > 0,
  };
}

function findNextActingSeat(state: GameState, fromSeat: number): number | null {
  for (let i = 1; i <= 6; i++) {
    const idx = (fromSeat + i) % 6;
    const p = state.players[idx];
    if (!p.folded && !p.allIn) {
      if (!p.actedThisStreet || p.currentBet < state.currentHighestBet) {
        return idx;
      }
    }
  }
  return null;
}

function firstPostflopSeat(state: GameState): number | null {
  for (let i = 1; i <= 6; i++) {
    const idx = (state.dealerSeat + i) % 6;
    const p = state.players[idx];
    if (!p.folded && !p.allIn) return idx;
  }
  return null;
}

function finalizeHand(state: GameState): GameState {
  // Deal any remaining community cards if >=2 active players are all-in
  const activeCount = state.players.filter((p) => !p.folded).length;
  if (activeCount >= 2 && state.board.length < 5) {
    const need = 5 - state.board.length;
    state.board.push(...state.deckRemaining.splice(0, need));
  }

  const winners = resolvePots(state.players, state.board, state.dealerSeat);
  for (const w of winners) {
    state.players[w.seatIndex].stack += w.amountWon;
  }

  state.street = 'showdown';
  state.activeSeat = null;
  state.isHandOver = true;
  state.winners = winners;
  return state;
}

function advanceStreet(state: GameState): GameState {
  const activePlayers = state.players.filter((p) => !p.folded);
  if (activePlayers.length <= 1) {
    return finalizeHand(state);
  }

  const nextStreetMap: Record<Street, Street> = {
    preflop: 'flop',
    flop: 'turn',
    turn: 'river',
    river: 'showdown',
    showdown: 'showdown',
  };
  const nextStreet = nextStreetMap[state.street];

  if (nextStreet === 'showdown') {
    return finalizeHand(state);
  }

  const cardsToDeal = nextStreet === 'flop' ? 3 : 1;
  state.board.push(...state.deckRemaining.splice(0, cardsToDeal));
  state.street = nextStreet;
  state.currentHighestBet = 0;
  state.minRaiseDelta = state.rules.bigBlind;
  state.lastAggressorSeat = null;

  for (const p of state.players) {
    p.currentBet = 0;
    p.actedThisStreet = false;
    if (!p.folded && !p.allIn) {
      p.lastActionLabel = undefined;
    }
  }

  // If fewer than 2 players can still make betting actions (rest are all-in), run out the board
  const canStillAct = state.players.filter((p) => !p.folded && !p.allIn);
  if (canStillAct.length < 2) {
    return finalizeHand(state);
  }

  state.activeSeat = firstPostflopSeat(state);
  return state;
}

/**
 * Pure immutable transition function.
 * For 'bet' and 'raise', targetTotalBet is the player's desired TOTAL bet for the current street.
 */
export function applyAction(
  prevState: GameState,
  action: ActionType,
  targetTotalBet?: number,
): GameState {
  if (prevState.isHandOver || prevState.activeSeat === null) {
    return prevState;
  }

  const state = cloneState(prevState);
  const seatIndex = state.activeSeat!;
  const p = state.players[seatIndex];
  const legal = getLegalActions(state);

  let chipsAdded = 0;
  let actualType: ActionType = action;
  let isFullRaise = false;

  if (action === 'fold') {
    p.folded = true;
    p.actedThisStreet = true;
    p.lastActionLabel = '弃牌';
  } else if (action === 'check') {
    if (!legal.canCheck) {
      throw new Error('Illegal check when facing a bet');
    }
    p.actedThisStreet = true;
    p.lastActionLabel = '过牌';
  } else if (action === 'call') {
    chipsAdded = legal.callAmount;
    p.stack -= chipsAdded;
    p.currentBet += chipsAdded;
    p.totalInvested += chipsAdded;
    state.pot += chipsAdded;
    p.actedThisStreet = true;
    if (p.stack === 0) {
      p.allIn = true;
      p.lastActionLabel = `全下 ${p.currentBet}`;
    } else {
      p.lastActionLabel = `跟注 ${chipsAdded}`;
    }
  } else if (action === 'bet' || action === 'raise' || action === 'allin') {
    const desiredTotal =
      action === 'allin'
        ? p.currentBet + p.stack
        : Math.max(
            legal.minBetOrRaiseTo,
            Math.min(targetTotalBet ?? legal.minBetOrRaiseTo, p.currentBet + p.stack),
          );

    chipsAdded = Math.max(0, desiredTotal - p.currentBet);
    const raiseDelta = desiredTotal - state.currentHighestBet;

    p.stack -= chipsAdded;
    p.currentBet += chipsAdded;
    p.totalInvested += chipsAdded;
    state.pot += chipsAdded;
    p.actedThisStreet = true;

    if (p.stack === 0) {
      p.allIn = true;
      actualType = 'allin';
      p.lastActionLabel = `全下 ${p.currentBet}`;
    } else {
      actualType = state.currentHighestBet === 0 ? 'bet' : 'raise';
      p.lastActionLabel = actualType === 'bet' ? `下注 ${p.currentBet}` : `加注到 ${p.currentBet}`;
    }

    if (p.currentBet > state.currentHighestBet) {
      if (raiseDelta >= state.minRaiseDelta) {
        isFullRaise = true;
        state.minRaiseDelta = raiseDelta;
      }
      state.currentHighestBet = p.currentBet;
      state.lastAggressorSeat = seatIndex;
    }

    // Reopen action for other active players only on a full bet/raise (or initial bet)
    if (isFullRaise || prevState.currentHighestBet === 0) {
      for (const other of state.players) {
        if (other.seatIndex !== seatIndex && !other.folded && !other.allIn) {
          other.actedThisStreet = false;
        }
      }
    }
  }

  // Track simple VPIP / PFR stats on first voluntary preflop action
  if (state.street === 'preflop' && (actualType === 'call' || actualType === 'raise' || actualType === 'bet' || actualType === 'allin')) {
    const alreadyCountedVpip = prevState.actions.some(
      (a) => a.street === 'preflop' && a.seatIndex === seatIndex && ['call', 'raise', 'allin'].includes(a.type),
    );
    if (!alreadyCountedVpip) {
      p.vpipHands += 1;
      if (actualType === 'raise' || actualType === 'allin') {
        p.pfrHands += 1;
      }
    }
  }

  state.actions.push({
    id: `act-${state.actions.length}`,
    street: state.street,
    seatIndex,
    position: p.position,
    type: actualType,
    amount: chipsAdded,
    totalBetAfter: p.currentBet,
    potAfter: state.pot,
    timestamp: state.actions.length,
  });

  // Check if everyone else folded
  const remainingActive = state.players.filter((pl) => !pl.folded);
  if (remainingActive.length <= 1) {
    return finalizeHand(state);
  }

  // Find next player to act on this street
  const nextSeat = findNextActingSeat(state, seatIndex);
  if (nextSeat === null) {
    return advanceStreet(state);
  }

  state.activeSeat = nextSeat;
  return state;
}
