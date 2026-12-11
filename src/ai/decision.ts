import { ActionType, GameState } from '../engine/types';
import { createRng } from '../engine/deck';
import { describeRelativeHand } from '../engine/evaluator';
import { analyzeDraws, calculatePotOdds } from '../engine/odds';
import { RFI_MAX_TIER, getHandTier, toHandCode } from '../engine/preflopRanges';
import { getLegalActions } from '../engine/gameMachine';
import { AI_PROFILES } from './profiles';

export interface AiDecision {
  action: ActionType;
  targetTotalBet?: number;
}

/**
 * Personality-driven poker AI for realistic 6-Max cash game practice
 */
export function decideAiAction(state: GameState): AiDecision {
  if (state.isHandOver || state.activeSeat === null) {
    return { action: 'check' };
  }

  const p = state.players[state.activeSeat];
  const legal = getLegalActions(state);
  const profile = AI_PROFILES[p.aiProfile ?? 'tag'];
  const rng = createRng(state.seed * 31 + state.actions.length * 17 + p.seatIndex * 13);
  const roll = rng();

  if (p.holeCards.length !== 2) {
    return { action: legal.canCheck ? 'check' : 'fold' };
  }

  const bb = state.rules.bigBlind;

  // --- PREFLOP ---
  if (state.street === 'preflop') {
    const code = toHandCode(p.holeCards);
    const tier = getHandTier(code);
    const facingBB = state.currentHighestBet / bb;
    const maxOpenTier = Math.max(1, Math.min(6, RFI_MAX_TIER[p.position] + profile.preflopOpenTierBonus));
    const effectiveLimp = state.rules.allowLimpHeavyAi ? Math.min(0.85, profile.limpTendency + 0.35) : profile.limpTendency;

    // Unraised pot (only blinds / limpers)
    if (facingBB <= 1.01) {
      if (tier <= maxOpenTier) {
        if (tier >= 3 && roll < effectiveLimp && legal.canCall) {
          return { action: 'call' };
        }
        if (legal.canRaise) {
          const openSize = Math.round(bb * (p.position === 'SB' ? 3 : 2.5));
          return { action: 'raise', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, Math.max(legal.minBetOrRaiseTo, openSize)) };
        }
      }
      if (legal.canCheck) return { action: 'check' };
      // Cheap SB limp with marginal hands for station/lag
      if (p.position === 'SB' && tier <= 6 && roll < profile.callDownLooseness && legal.canCall) {
        return { action: 'call' };
      }
      return { action: 'fold' };
    }

    // Facing an open raise (<= 5 BB)
    if (facingBB <= 5) {
      if (tier === 1 || (tier === 2 && roll < profile.threeBetFreq + 0.35) || (tier <= 4 && roll < profile.threeBetFreq * 0.4)) {
        if (legal.canRaise) {
          const threeBetTo = Math.round(state.currentHighestBet * 3);
          return { action: 'raise', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, Math.max(legal.minBetOrRaiseTo, threeBetTo)) };
        }
      }
      const maxCallTier = Math.min(6, Math.round(2.5 + profile.callDownLooseness * 3.5));
      if (tier <= maxCallTier && legal.canCall) {
        return { action: 'call' };
      }
      return { action: 'fold' };
    }

    // Facing 3-bet or big bet (> 5 BB)
    if (tier === 1) {
      if (legal.canRaise && roll < 0.65) {
        const fourBetTo = Math.round(state.currentHighestBet * 2.4);
        if (fourBetTo >= p.stack * 0.6) return { action: 'allin' };
        return { action: 'raise', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, Math.max(legal.minBetOrRaiseTo, fourBetTo)) };
      }
      return { action: legal.canCall ? 'call' : 'allin' };
    }
    if (tier === 2 && facingBB <= 14 && roll < 0.7 && legal.canCall) {
      return { action: 'call' };
    }
    if (tier === 3 && profile.id === 'calling_station' && facingBB <= 12 && legal.canCall) {
      return { action: 'call' };
    }
    return { action: 'fold' };
  }

  // --- POSTFLOP ---
  const rel = describeRelativeHand(p.holeCards, state.board);
  const draws = analyzeDraws(p.holeCards, state.board);
  const potOdds = calculatePotOdds(state.pot, legal.callAmount);

  const isStrongDraw = draws.outs >= 8;
  const isWeakDraw = draws.outs >= 4;
  const approxStrength =
    rel.tier === 'monster'
      ? 0.92
      : rel.tier === 'strong'
      ? 0.74
      : rel.tier === 'medium'
      ? 0.48
      : isStrongDraw
      ? 0.42
      : rel.tier === 'weak' || isWeakDraw
      ? 0.26
      : 0.12;

  // No bet facing us: Check or Bet
  if (legal.canCheck) {
    if (rel.tier === 'monster' || rel.tier === 'strong') {
      const slowplay = rel.tier === 'monster' && state.street === 'flop' && roll < 0.2;
      if (!slowplay && legal.canBet) {
        const ratio = rel.tier === 'monster' ? 0.66 : 0.5;
        const size = Math.max(legal.minBetOrRaiseTo, Math.round(state.pot * ratio));
        return { action: 'bet', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, size) };
      }
      return { action: 'check' };
    }

    // Semi-bluff with strong draw or C-bet with initiative
    const hadPreflopInitiative = state.actions.some(
      (a) => a.street === 'preflop' && a.seatIndex === p.seatIndex && a.type === 'raise',
    );
    if ((isStrongDraw && roll < profile.cbetFreq) || (hadPreflopInitiative && state.street === 'flop' && roll < profile.cbetFreq)) {
      if (legal.canBet) {
        const size = Math.max(legal.minBetOrRaiseTo, Math.round(state.pot * 0.4));
        return { action: 'bet', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, size) };
      }
    }

    // Pure bluff by aggressive profiles
    if (roll < profile.bluffFreq && legal.canBet) {
      const size = Math.max(legal.minBetOrRaiseTo, Math.round(state.pot * 0.5));
      return { action: 'bet', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, size) };
    }

    return { action: 'check' };
  }

  // Facing a bet/raise: Fold, Call, or Raise
  if (rel.tier === 'monster') {
    if (legal.canRaise && roll < 0.75) {
      const raiseTo = Math.round(state.currentHighestBet * 2.7);
      if (raiseTo >= p.currentBet + p.stack * 0.65) return { action: 'allin' };
      return { action: 'raise', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, Math.max(legal.minBetOrRaiseTo, raiseTo)) };
    }
    return { action: 'call' };
  }

  if (rel.tier === 'strong') {
    if (legal.canRaise && profile.id === 'lag' && roll < 0.3) {
      const raiseTo = Math.round(state.currentHighestBet * 2.5);
      return { action: 'raise', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, Math.max(legal.minBetOrRaiseTo, raiseTo)) };
    }
    if (potOdds.requiredEquityPct <= 42 || roll > profile.foldToAggression * 0.5) {
      return { action: 'call' };
    }
    return { action: 'fold' };
  }

  // Draws & medium/weak hands
  const effectiveEquityPct = Math.max(approxStrength * 100, draws.ruleOf24EquityPct);
  const loosenessBonus = (profile.callDownLooseness - 0.4) * 28; // calling stations call way wider

  if (effectiveEquityPct + loosenessBonus >= potOdds.requiredEquityPct) {
    // Semi-bluff raise occasionally for LAG/TAG
    if (isStrongDraw && legal.canRaise && roll < profile.bluffFreq * 0.6) {
      const raiseTo = Math.round(state.currentHighestBet * 2.6);
      return { action: 'raise', targetTotalBet: Math.min(legal.maxBetOrRaiseTo, Math.max(legal.minBetOrRaiseTo, raiseTo)) };
    }
    return { action: 'call' };
  }

  return { action: 'fold' };
}
