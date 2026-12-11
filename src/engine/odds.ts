import { Card, Street, cardKey } from './types';
import { createRng, createStandardDeck } from './deck';
import { evaluateBestHand } from './evaluator';

export interface DrawAnalysis {
  outs: number;
  outCards: Card[];
  drawLabelsZh: string[];
  hasFlushDraw: boolean;
  hasOpenEndedStraightDraw: boolean;
  hasGutshot: boolean;
  ruleOf24EquityPct: number; // 0..100
}

/**
 * Computes deduplicated improving outs (flush draw, straight draw, set/two-pair improvements)
 * specifically counting cards that upgrade the player to a Straight or better (or Flush Draw / Straight Draw outs).
 */
export function analyzeDraws(hole: [Card, Card], board: Card[]): DrawAnalysis {
  if (board.length < 3 || board.length >= 5) {
    return {
      outs: 0,
      outCards: [],
      drawLabelsZh: [],
      hasFlushDraw: false,
      hasOpenEndedStraightDraw: false,
      hasGutshot: false,
      ruleOf24EquityPct: 0,
    };
  }

  const currentEval = evaluateBestHand([...hole, ...board]);
  const usedKeys = new Set([...hole, ...board].map(cardKey));
  const remaining = createStandardDeck().filter((c) => !usedKeys.has(cardKey(c)));

  const flushOutSet = new Set<string>();
  const straightOutSet = new Set<string>();
  const combinedOutMap = new Map<string, Card>();

  // Check flush draw (4 cards of same suit using at least 1 hole card, currently not already a flush)
  if (currentEval.categoryRank < 5) {
    const suitCounts: Record<string, number> = { s: 0, h: 0, d: 0, c: 0 };
    for (const c of [...hole, ...board]) {
      suitCounts[c.suit]++;
    }
    for (const suit of ['s', 'h', 'd', 'c'] as const) {
      if (suitCounts[suit] === 4 && hole.some((h) => h.suit === suit)) {
        for (const cand of remaining) {
          if (cand.suit === suit) {
            flushOutSet.add(cardKey(cand));
            combinedOutMap.set(cardKey(cand), cand);
          }
        }
      }
    }
  }

  // Check straight draw (currently below straight, next card makes straight or straight flush)
  if (currentEval.categoryRank < 4) {
    for (const cand of remaining) {
      const nextEval = evaluateBestHand([...hole, ...board, cand]);
      if (nextEval.category === 'straight' || nextEval.category === 'straight_flush' || nextEval.category === 'royal_flush') {
        // Ensure at least one hole card is used or rank improves board straight
        const boardOnlyRanks = new Set([...board, cand].map((c) => c.rank));
        const allRanks = new Set([...hole, ...board, cand].map((c) => c.rank));
        if (allRanks.size > boardOnlyRanks.size) {
          straightOutSet.add(cardKey(cand));
          combinedOutMap.set(cardKey(cand), cand);
        }
      }
    }
  }

  const hasFlushDraw = flushOutSet.size === 9;
  // Distinguish OESD (~8 outs) vs Gutshot (~4 outs)
  const straightRankCount = new Set(Array.from(straightOutSet).map((k) => k.slice(0, -1))).size;
  const hasOpenEndedStraightDraw = straightRankCount >= 2;
  const hasGutshot = straightRankCount === 1;

  const drawLabelsZh: string[] = [];
  if (hasFlushDraw && hasOpenEndedStraightDraw) {
    drawLabelsZh.push('顺花双抽 (超强听牌)');
  } else {
    if (hasFlushDraw) drawLabelsZh.push('同花听牌 (9补牌)');
    if (hasOpenEndedStraightDraw) drawLabelsZh.push('两头顺听牌 (8补牌)');
    else if (hasGutshot) drawLabelsZh.push('卡顺听牌 (4补牌)');
  }

  const outs = combinedOutMap.size;
  const multiplier = board.length === 3 ? 4 : 2;
  const rawPct = outs * multiplier;
  const ruleOf24EquityPct = Math.min(95, outs > 8 && board.length === 3 ? rawPct - (outs - 8) : rawPct);

  return {
    outs,
    outCards: Array.from(combinedOutMap.values()),
    drawLabelsZh,
    hasFlushDraw,
    hasOpenEndedStraightDraw,
    hasGutshot,
    ruleOf24EquityPct,
  };
}

/**
 * Pot Odds = toCall / (pot + toCall)
 * Returns required equity in percentage (0..100) and trading-style Risk/Reward ratio (e.g. 2.5 means win 2.5 : risk 1)
 */
export function calculatePotOdds(pot: number, toCall: number): {
  requiredEquityPct: number;
  rewardToRiskRatio: number;
  ratioLabel: string;
} {
  if (toCall <= 0) {
    return { requiredEquityPct: 0, rewardToRiskRatio: Infinity, ratioLabel: '免费看牌' };
  }
  const totalPotAfterCall = pot + toCall;
  const requiredEquityPct = (toCall / totalPotAfterCall) * 100;
  const rewardToRiskRatio = pot / toCall;
  return {
    requiredEquityPct: Math.round(requiredEquityPct * 10) / 10,
    rewardToRiskRatio: Math.round(rewardToRiskRatio * 100) / 100,
    ratioLabel: `${rewardToRiskRatio.toFixed(1)} : 1`,
  };
}

/**
 * Fast deterministic Monte Carlo equity estimator against N random opponent hands.
 * Runs 300 iterations in <5ms in browser/node.
 */
export function estimateEquityMonteCarlo(
  hole: [Card, Card],
  board: Card[],
  opponents = 1,
  iterations = 300,
  seed = 42,
): number {
  const usedKeys = new Set([...hole, ...board].map(cardKey));
  const pool = createStandardDeck().filter((c) => !usedKeys.has(cardKey(c)));
  const rng = createRng(seed);
  const cardsNeededForBoard = Math.max(0, 5 - board.length);
  const totalDrawCount = cardsNeededForBoard + opponents * 2;
  if (totalDrawCount > pool.length) return 50;

  let equitySum = 0;

  for (let iter = 0; iter < iterations; iter++) {
    // Partial Fisher-Yates for only the cards we need
    const arr = pool.slice();
    for (let i = 0; i < totalDrawCount; i++) {
      const j = i + Math.floor(rng() * (arr.length - i));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }

    const fullBoard = [...board, ...arr.slice(0, cardsNeededForBoard)];
    const heroScore = evaluateBestHand([...hole, ...fullBoard]).score;

    let heroBeaten = false;
    let ties = 0;
    for (let opp = 0; opp < opponents; opp++) {
      const idx = cardsNeededForBoard + opp * 2;
      const oppScore = evaluateBestHand([arr[idx], arr[idx + 1], ...fullBoard]).score;
      if (oppScore > heroScore) {
        heroBeaten = true;
        break;
      }
      if (oppScore === heroScore) {
        ties++;
      }
    }

    if (!heroBeaten) {
      equitySum += 1 / (ties + 1);
    }
  }

  return Math.round((equitySum / iterations) * 1000) / 10;
}

/** Board texture helper: dry vs wet */
export function analyzeBoardTexture(board: Card[]): {
  texture: 'dry' | 'medium' | 'wet';
  labelZh: string;
} {
  if (board.length < 3) {
    return { texture: 'dry', labelZh: '翻前阶段' };
  }
  const suitCounts: Record<string, number> = { s: 0, h: 0, d: 0, c: 0 };
  for (const c of board) suitCounts[c.suit]++;
  const maxSuit = Math.max(...Object.values(suitCounts));

  const ranks = Array.from(new Set(board.map((c) => c.rank))).sort((a, b) => a - b);
  let closeGaps = 0;
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] - ranks[i - 1] <= 2) closeGaps++;
  }

  if (maxSuit >= 3 || (maxSuit === 2 && closeGaps >= 2)) {
    return { texture: 'wet', labelZh: '湿润牌面 (同花/顺子听牌多)' };
  }
  if (maxSuit === 2 || closeGaps >= 1) {
    return { texture: 'medium', labelZh: '中性牌面 (存在部分听牌)' };
  }
  return { texture: 'dry', labelZh: '干燥牌面 (听牌极少)' };
}

export function streetNameZh(street: Street): string {
  switch (street) {
    case 'preflop':
      return '翻前 (Preflop)';
    case 'flop':
      return '翻牌圈 (Flop)';
    case 'turn':
      return '转牌圈 (Turn)';
    case 'river':
      return '河牌圈 (River)';
    case 'showdown':
      return '摊牌 (Showdown)';
  }
}
