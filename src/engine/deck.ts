import { Card, Rank, Suit } from './types';

const SUITS: Suit[] = ['s', 'h', 'd', 'c'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

/** Mulberry32 deterministic PRNG so every hand seed reproduces the exact deck */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStandardDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

export function shuffleDeck(seed: number, exclude: Card[] = []): Card[] {
  const excludedSet = new Set(exclude.map((c) => `${c.rank}${c.suit}`));
  const deck = createStandardDeck().filter((c) => !excludedSet.has(`${c.rank}${c.suit}`));
  const rng = createRng(seed);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Scenario-biased deck generator for targeted training stages
 * e.g. 'draws' biases hero hole cards & flop to produce frequent flush/straight draw spots
 */
export function buildScenarioDeck(
  seed: number,
  scenario?: 'any' | 'preflop' | 'draws' | 'flop_cbet' | 'pot_control' | 'exploit',
  playerCount = 6,
): Card[] {
  const rng = createRng(seed);
  const deck = shuffleDeck(seed);
  if (!scenario || scenario === 'any' || rng() > 0.65) {
    return deck;
  }

  const pickCard = (pred: (c: Card) => boolean): Card | undefined => {
    const idx = deck.findIndex(pred);
    if (idx === -1) return undefined;
    return deck.splice(idx, 1)[0];
  };

  if (scenario === 'draws') {
    const suit = SUITS[Math.floor(rng() * 4)];
    const h1 = pickCard((c) => c.suit === suit && c.rank >= 9);
    const h2 = pickCard((c) => c.suit === suit && c.rank >= 6 && c.rank !== h1?.rank);
    const f1 = pickCard((c) => c.suit === suit);
    const f2 = pickCard((c) => c.suit === suit);
    const f3 = pickCard((c) => c.suit !== suit);
    if (h1 && h2 && f1 && f2 && f3) {
      // Hero gets first 2 cards (seat 0), then other players get 2*(playerCount-1) cards, then flop gets f1,f2,f3
      const others = deck.splice(0, (playerCount - 1) * 2);
      return [h1, h2, ...others, f1, f2, f3, ...deck];
    }
  }

  if (scenario === 'flop_cbet' || scenario === 'pot_control') {
    const h1 = pickCard((c) => c.rank >= 11);
    const h2 = pickCard((c) => c.rank >= 10 && c.rank !== h1?.rank);
    if (h1 && h2) {
      const others = deck.splice(0, (playerCount - 1) * 2);
      if (scenario === 'pot_control') {
        const f1 = pickCard((c) => c.rank === h2.rank);
        const f2 = pickCard((c) => c.rank > h2.rank && c.rank !== h1.rank);
        const f3 = pickCard((c) => c.rank <= 8);
        if (f1 && f2 && f3) {
          return [h1, h2, ...others, f1, f2, f3, ...deck];
        }
      }
      return [h1, h2, ...others, ...deck];
    }
  }

  return shuffleDeck(seed);
}
