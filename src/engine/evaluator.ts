import { Card, EvaluatedHand, HandCategory, RANK_LABEL, Rank } from './types';

const CATEGORY_RANK: Record<HandCategory, number> = {
  high_card: 0,
  one_pair: 1,
  two_pair: 2,
  three_of_a_kind: 3,
  straight: 4,
  flush: 5,
  full_house: 6,
  four_of_a_kind: 7,
  straight_flush: 8,
  royal_flush: 9,
};

const CATEGORY_LABEL_ZH: Record<HandCategory, string> = {
  high_card: '高牌',
  one_pair: '一对',
  two_pair: '两对',
  three_of_a_kind: '三条',
  straight: '顺子',
  flush: '同花',
  full_house: '葫芦',
  four_of_a_kind: '四条',
  straight_flush: '同花顺',
  royal_flush: '皇家同花顺',
};

function encodeScore(catRank: number, kickers: number[]): number {
  let score = catRank;
  for (let i = 0; i < 5; i++) {
    score = score * 16 + (kickers[i] ?? 0);
  }
  return score;
}

/** Evaluate an exact 5-card poker hand */
export function evaluateFiveCards(cards: Card[]): EvaluatedHand {
  if (cards.length !== 5) {
    throw new Error(`evaluateFiveCards requires 5 cards, got ${cards.length}`);
  }

  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  // Check straight (including A-5-4-3-2 wheel)
  const uniqueRanks = Array.from(new Set(ranks));
  let isStraight = false;
  let straightHigh = 0;
  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanks[0];
    } else if (
      uniqueRanks[0] === 14 &&
      uniqueRanks[1] === 5 &&
      uniqueRanks[2] === 4 &&
      uniqueRanks[3] === 3 &&
      uniqueRanks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  // Group counts
  const counts = new Map<Rank, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  let category: HandCategory;
  let kickers: number[];
  let labelZh: string;

  if (isStraight && isFlush) {
    if (straightHigh === 14) {
      category = 'royal_flush';
      kickers = [14];
      labelZh = '皇家同花顺';
    } else {
      category = 'straight_flush';
      kickers = [straightHigh];
      labelZh = `${RANK_LABEL[straightHigh as Rank]}高同花顺`;
    }
  } else if (groups[0][1] === 4) {
    category = 'four_of_a_kind';
    kickers = [groups[0][0], groups[1][0]];
    labelZh = `四条 ${RANK_LABEL[groups[0][0]]}`;
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = 'full_house';
    kickers = [groups[0][0], groups[1][0]];
    labelZh = `葫芦 (${RANK_LABEL[groups[0][0]]}带${RANK_LABEL[groups[1][0]]})`;
  } else if (isFlush) {
    category = 'flush';
    kickers = ranks;
    labelZh = `${RANK_LABEL[ranks[0]]}高同花`;
  } else if (isStraight) {
    category = 'straight';
    kickers = [straightHigh];
    labelZh = `${RANK_LABEL[straightHigh as Rank]}高顺子`;
  } else if (groups[0][1] === 3) {
    category = 'three_of_a_kind';
    kickers = [groups[0][0], groups[1][0], groups[2][0]];
    labelZh = `三条 ${RANK_LABEL[groups[0][0]]}`;
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = 'two_pair';
    kickers = [groups[0][0], groups[1][0], groups[2][0]];
    labelZh = `两对 (${RANK_LABEL[groups[0][0]]}和${RANK_LABEL[groups[1][0]]})`;
  } else if (groups[0][1] === 2) {
    category = 'one_pair';
    kickers = [groups[0][0], groups[1][0], groups[2][0], groups[3][0]];
    labelZh = `一对 ${RANK_LABEL[groups[0][0]]}`;
  } else {
    category = 'high_card';
    kickers = ranks;
    labelZh = `高牌 ${RANK_LABEL[ranks[0]]}`;
  }

  const catRank = CATEGORY_RANK[category];
  return {
    category,
    categoryRank: catRank,
    score: encodeScore(catRank, kickers),
    bestFive: sorted,
    labelZh,
    categoryLabelZh: CATEGORY_LABEL_ZH[category],
  };
}

/** Evaluate best 5-card hand out of 5..7 cards */
export function evaluateBestHand(cards: Card[]): EvaluatedHand {
  if (cards.length < 5) {
    throw new Error(`Need at least 5 cards to evaluate, got ${cards.length}`);
  }
  if (cards.length === 5) {
    return evaluateFiveCards(cards);
  }

  let best: EvaluatedHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const hand = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || hand.score > best.score) {
              best = hand;
            }
          }
        }
      }
    }
  }
  return best!;
}

/**
 * Rich contextual hand strength label relative to the community board
 * e.g. 顶对顶踢脚, 超对, 中对, 暗三条
 */
export function describeRelativeHand(hole: [Card, Card], board: Card[]): {
  tier: 'monster' | 'strong' | 'medium' | 'weak' | 'air';
  labelZh: string;
  evaluated?: EvaluatedHand;
} {
  if (board.length < 3) {
    const [a, b] = hole[0].rank >= hole[1].rank ? hole : [hole[1], hole[0]];
    if (a.rank === b.rank) {
      if (a.rank >= 12) return { tier: 'monster', labelZh: `超强口袋对 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]})` };
      if (a.rank >= 9) return { tier: 'strong', labelZh: `中高口袋对 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]})` };
      return { tier: 'medium', labelZh: `小口袋对 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]})` };
    }
    if (a.rank === 14 && b.rank >= 12) {
      return { tier: 'monster', labelZh: `顶级高张 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]}${a.suit === b.suit ? 's' : 'o'})` };
    }
    if (a.rank >= 12 && b.rank >= 10) {
      return { tier: 'strong', labelZh: `大牌高张 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]}${a.suit === b.suit ? 's' : 'o'})` };
    }
    if (a.suit === b.suit && Math.abs(a.rank - b.rank) <= 2 && b.rank >= 5) {
      return { tier: 'medium', labelZh: `同花连张 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]}s)` };
    }
    return { tier: 'weak', labelZh: `普通起手牌 (${RANK_LABEL[a.rank]}${RANK_LABEL[b.rank]}${a.suit === b.suit ? 's' : 'o'})` };
  }

  const evaluated = evaluateBestHand([...hole, ...board]);
  const boardRanks = board.map((c) => c.rank).sort((a, b) => b - a);
  const topBoard = boardRanks[0];
  const secondBoard = boardRanks[1];

  if (evaluated.categoryRank >= 4) {
    return { tier: 'monster', labelZh: `超强成牌 · ${evaluated.labelZh}`, evaluated };
  }
  if (evaluated.category === 'three_of_a_kind') {
    const isSet = hole[0].rank === hole[1].rank && board.some((b) => b.rank === hole[0].rank);
    return {
      tier: 'monster',
      labelZh: isSet ? `暗三条 (${RANK_LABEL[hole[0].rank]})` : evaluated.labelZh,
      evaluated,
    };
  }
  if (evaluated.category === 'two_pair') {
    // Check if hero uses both hole cards or at least pairs the board
    const boardPairs = new Set<number>();
    const seen = new Set<number>();
    for (const r of boardRanks) {
      if (seen.has(r)) boardPairs.add(r);
      seen.add(r);
    }
    const heroHits = hole.filter((h) => boardRanks.includes(h.rank)).length;
    if (heroHits >= 2 || (hole[0].rank === hole[1].rank && hole[0].rank > topBoard)) {
      return { tier: 'strong', labelZh: `强${evaluated.labelZh}`, evaluated };
    }
    return { tier: 'medium', labelZh: evaluated.labelZh, evaluated };
  }
  if (evaluated.category === 'one_pair') {
    // Pocket overpair
    if (hole[0].rank === hole[1].rank && hole[0].rank > topBoard) {
      return { tier: 'strong', labelZh: `超对 (${RANK_LABEL[hole[0].rank]}${RANK_LABEL[hole[1].rank]})`, evaluated };
    }
    // Top pair
    const hitsTop = hole.find((h) => h.rank === topBoard);
    if (hitsTop) {
      const kicker = hole[0] === hitsTop ? hole[1].rank : hole[0].rank;
      if (kicker >= 12) {
        return { tier: 'strong', labelZh: `顶对强踢脚 (${RANK_LABEL[topBoard]}配${RANK_LABEL[kicker]})`, evaluated };
      }
      return { tier: 'medium', labelZh: `顶对弱踢脚 (${RANK_LABEL[topBoard]}配${RANK_LABEL[kicker]})`, evaluated };
    }
    // Middle pair or pocket pair between top and second
    if (
      hole.some((h) => h.rank === secondBoard) ||
      (hole[0].rank === hole[1].rank && hole[0].rank > secondBoard)
    ) {
      return { tier: 'medium', labelZh: `中对 (${evaluated.labelZh})`, evaluated };
    }
    return { tier: 'weak', labelZh: `底对/公对 (${evaluated.labelZh})`, evaluated };
  }

  return { tier: 'air', labelZh: `高牌未中 (${evaluated.labelZh})`, evaluated };
}
