import { DecisionEvaluation, GameState, HandReviewRecord } from '../engine/types';
import { estimateEquityMonteCarlo } from '../engine/odds';

/**
 * Builds the complete end-of-hand review record, separating Actual Net BB (green line)
 * from Expected EV BB (blue line), and flagging Lucky Wins & Bad Beats.
 */
export function buildHandReview(
  finalState: GameState,
  evaluations: DecisionEvaluation[],
  decisionSnapshots: GameState[],
): HandReviewRecord {
  const hero = finalState.players[0];
  const bb = finalState.rules.bigBlind;
  const heroWin = finalState.winners?.find((w) => w.seatIndex === 0)?.amountWon ?? 0;
  const actualNetBB = Math.round(((heroWin - hero.totalInvested) / bb) * 10) / 10;

  const totalEvLossBB =
    Math.round(evaluations.reduce((sum, e) => sum + Math.min(0, e.evDiffBB), 0) * 10) / 10;

  // Compute expected EV BB:
  // If hero went to showdown with >=2 players, blend All-in/Showdown equity EV & decision quality
  let expectedEvBB = actualNetBB;
  const showdownContenders = finalState.players.filter((p) => !p.folded);

  if (!hero.folded && showdownContenders.length >= 2 && hero.holeCards.length === 2) {
    // Look at the last hero snapshot before river/showdown to see pre-river equity (captures bad beats & river suckouts)
    const preShowdownSnap =
      decisionSnapshots.length > 0 ? decisionSnapshots[decisionSnapshots.length - 1] : finalState;
    const eqPct = estimateEquityMonteCarlo(
      hero.holeCards,
      preShowdownSnap.board,
      Math.min(2, showdownContenders.length - 1),
      200,
      finalState.seed + 99,
    );
    const potBB = finalState.pot / bb;
    const investedBB = hero.totalInvested / bb;
    const equityBasedEv = (eqPct / 100) * potBB - investedBB;
    // Blend with decision penalty so optimal calls/folds reflect cleanly on the blue curve
    expectedEvBB = Math.round((equityBasedEv + totalEvLossBB * 0.4) * 10) / 10;
  } else {
    // Non-showdown hand: actual result adjusted by decision errors (if folded correctly, EV stays steady)
    expectedEvBB = Math.round((actualNetBB + totalEvLossBB * 0.5) * 10) / 10;
  }

  // Flag "Lucky Win": won substantial pot despite serious -EV mistakes
  const isLuckyWin = actualNetBB >= 2.5 && totalEvLossBB <= -1.2;
  // Flag "Bad Beat": made clean decisions, had strong expected EV, yet lost significant pot
  const isBadBeat = actualNetBB <= -3 && expectedEvBB >= 1 && totalEvLossBB > -0.6;

  return {
    handId: finalState.handId,
    timestamp: Date.now(),
    stageId: finalState.stageId,
    heroPosition: hero.position,
    heroCards: hero.holeCards.length === 2 ? [hero.holeCards[0], hero.holeCards[1]] : [{ rank: 14, suit: 's' }, { rank: 13, suit: 's' }],
    finalBoard: [...finalState.board],
    actualNetBB,
    expectedEvBB,
    totalEvLossBB,
    isLuckyWin,
    isBadBeat,
    evaluations,
    decisionSnapshots,
    rewoundAndFixed: false,
  };
}
