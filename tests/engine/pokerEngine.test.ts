import { describe, expect, it } from 'vitest';
import { parseCards } from '../../src/engine/types';
import { describeRelativeHand, evaluateBestHand, evaluateFiveCards } from '../../src/engine/evaluator';
import { buildSidePots, resolvePots } from '../../src/engine/pots';
import { analyzeBoardTexture, analyzeDraws, calculatePotOdds, estimateEquityMonteCarlo } from '../../src/engine/odds';
import { getHandTier, getPreflopOpenAdvice, getPreflopRecommendation, toHandCode } from '../../src/engine/preflopRanges';
import { applyAction, createNewHand, getLegalActions } from '../../src/engine/gameMachine';

describe('Hand Evaluator (10 categories & edge cases)', () => {
  it('ranks royal flush highest', () => {
    const h = evaluateFiveCards(parseCards(['As', 'Ks', 'Qs', 'Js', 'Ts']));
    expect(h.category).toBe('royal_flush');
  });

  it('detects steel wheel straight flush (A-2-3-4-5 suited)', () => {
    const sf = evaluateFiveCards(parseCards(['As', '2s', '3s', '4s', '5s']));
    const higherSf = evaluateFiveCards(parseCards(['6s', '2s', '3s', '4s', '5s']));
    expect(sf.category).toBe('straight_flush');
    expect(higherSf.score).toBeGreaterThan(sf.score);
  });

  it('detects four of a kind and compares kickers', () => {
    const q1 = evaluateFiveCards(parseCards(['9s', '9h', '9d', '9c', 'As']));
    const q2 = evaluateFiveCards(parseCards(['9s', '9h', '9d', '9c', 'Ks']));
    expect(q1.category).toBe('four_of_a_kind');
    expect(q1.score).toBeGreaterThan(q2.score);
  });

  it('detects full house and prioritizes trips rank over pair rank', () => {
    const fh1 = evaluateFiveCards(parseCards(['Ks', 'Kh', 'Kd', '2c', '2s']));
    const fh2 = evaluateFiveCards(parseCards(['Qs', 'Qh', 'Qd', 'Ac', 'As']));
    expect(fh1.category).toBe('full_house');
    expect(fh1.score).toBeGreaterThan(fh2.score);
  });

  it('detects flush and compares top cards', () => {
    const f1 = evaluateFiveCards(parseCards(['Ah', '9h', '7h', '4h', '2h']));
    const f2 = evaluateFiveCards(parseCards(['Kh', 'Qh', 'Jh', '9h', '8h']));
    expect(f1.category).toBe('flush');
    expect(f1.score).toBeGreaterThan(f2.score);
  });

  it('detects wheel straight (A-2-3-4-5) and ranks below 6-high straight', () => {
    const wheel = evaluateFiveCards(parseCards(['As', '2h', '3d', '4c', '5s']));
    const sixHigh = evaluateFiveCards(parseCards(['6s', '2h', '3d', '4c', '5s']));
    expect(wheel.category).toBe('straight');
    expect(sixHigh.score).toBeGreaterThan(wheel.score);
  });

  it('detects three of a kind, two pair, one pair, high card in strict order', () => {
    const trips = evaluateFiveCards(parseCards(['7s', '7h', '7d', 'Ac', '2s']));
    const twoPair = evaluateFiveCards(parseCards(['As', 'Ah', 'Kd', 'Kc', 'Qs']));
    const pair = evaluateFiveCards(parseCards(['As', 'Ah', 'Kd', 'Qc', 'Js']));
    const high = evaluateFiveCards(parseCards(['As', 'Kh', 'Qd', 'Jc', '9s']));
    expect(trips.score).toBeGreaterThan(twoPair.score);
    expect(twoPair.score).toBeGreaterThan(pair.score);
    expect(pair.score).toBeGreaterThan(high.score);
  });

  it('selects best 5 out of 7 cards accurately', () => {
    const best = evaluateBestHand(parseCards(['As', 'Ks', 'Qs', 'Js', '2d', '3c', 'Ts']));
    expect(best.category).toBe('royal_flush');
  });

  it('recognizes exact tie (split pot) when board plays', () => {
    const board = parseCards(['As', 'Ks', 'Qs', 'Js', 'Ts']);
    const p1 = evaluateBestHand([...parseCards(['2h', '3h']), ...board]);
    const p2 = evaluateBestHand([...parseCards(['9d', '8d']), ...board]);
    expect(p1.score).toBe(p2.score);
  });

  it('describes relative hand strength (overpair, top pair strong kicker, set)', () => {
    const overpair = describeRelativeHand(
      parseCards(['As', 'Ah']) as [any, any],
      parseCards(['Kd', '8c', '3s']),
    );
    expect(overpair.tier).toBe('strong');
    expect(overpair.labelZh).toContain('超对');

    const set = describeRelativeHand(
      parseCards(['8s', '8h']) as [any, any],
      parseCards(['Kd', '8c', '3s']),
    );
    expect(set.tier).toBe('monster');
    expect(set.labelZh).toContain('暗三条');
  });
});

describe('Side Pots & Chip Conservation', () => {
  it('splits multi-way unequal all-ins into exact main pot and side pots', () => {
    const state = createNewHand({ seed: 101, dealerSeat: 0 });
    // Customize 3 active players with unequal investments: 30, 100, 100
    state.players.forEach((p, idx) => {
      p.folded = idx >= 3;
      p.totalInvested = idx === 0 ? 30 : idx === 1 ? 100 : idx === 2 ? 100 : 0;
    });
    const pots = buildSidePots(state.players);
    expect(pots.length).toBe(2);
    expect(pots[0]).toEqual({ amount: 90, eligibleSeats: [0, 1, 2] });
    expect(pots[1]).toEqual({ amount: 140, eligibleSeats: [1, 2] });
  });

  it('awards main pot to shortest stack winner and side pot to second best', () => {
    const state = createNewHand({ seed: 202, dealerSeat: 0 });
    state.board = parseCards(['2c', '7d', '9h', 'Ks', '3c']);
    state.players.forEach((p, idx) => {
      p.folded = idx >= 3;
      p.totalInvested = idx === 0 ? 40 : idx === 1 ? 100 : idx === 2 ? 100 : 0;
    });
    state.players[0].holeCards = parseCards(['As', 'Ah']) as [any, any]; // Wins main pot (120)
    state.players[1].holeCards = parseCards(['Kh', 'Qd']) as [any, any]; // Wins side pot (120)
    state.players[2].holeCards = parseCards(['Jd', 'Tc']) as [any, any]; // Loses both

    const winners = resolvePots(state.players, state.board, 0);
    const w0 = winners.find((w) => w.seatIndex === 0);
    const w1 = winners.find((w) => w.seatIndex === 1);
    expect(w0?.amountWon).toBe(120);
    expect(w1?.amountWon).toBe(120);
    expect(winners.reduce((s, w) => s + w.amountWon, 0)).toBe(240);
  });

  it('splits pot evenly on ties and assigns odd chip clockwise from dealer', () => {
    const state = createNewHand({ seed: 303, dealerSeat: 0 });
    state.board = parseCards(['As', 'Ks', 'Qs', 'Js', 'Ts']);
    state.players.forEach((p, idx) => {
      p.folded = idx >= 2;
      p.totalInvested = idx < 2 ? 50 : idx === 2 ? 1 : 0; // total 101
    });
    state.players[0].holeCards = parseCards(['2h', '3h']) as [any, any];
    state.players[1].holeCards = parseCards(['4d', '5d']) as [any, any];

    const winners = resolvePots(state.players, state.board, 0);
    expect(winners.reduce((s, w) => s + w.amountWon, 0)).toBe(101);
    // Seat 1 is immediately clockwise from dealer 0, so gets odd chip (51 vs 50)
    expect(winners.find((w) => w.seatIndex === 1)?.amountWon).toBe(51);
    expect(winners.find((w) => w.seatIndex === 0)?.amountWon).toBe(50);
  });
});

describe('Outs, Rule of 2 & 4, Pot Odds & Equity', () => {
  it('identifies pure flush draw as exactly 9 outs (flop ~35%)', () => {
    const res = analyzeDraws(
      parseCards(['As', 'Ts']) as [any, any],
      parseCards(['2s', '7s', 'Kd']),
    );
    expect(res.hasFlushDraw).toBe(true);
    expect(res.outs).toBe(9);
    expect(res.ruleOf24EquityPct).toBe(35);
  });

  it('identifies open-ended straight draw as exactly 8 outs', () => {
    const res = analyzeDraws(
      parseCards(['9h', '8d']) as [any, any],
      parseCards(['7c', '6s', '2h']),
    );
    expect(res.hasOpenEndedStraightDraw).toBe(true);
    expect(res.outs).toBe(8);
    expect(res.ruleOf24EquityPct).toBe(32);
  });

  it('deduplicates combo draw (flush + OESD) to exactly 15 outs', () => {
    const res = analyzeDraws(
      parseCards(['9s', '8s']) as [any, any],
      parseCards(['7s', '6s', '2d']),
    );
    expect(res.hasFlushDraw).toBe(true);
    expect(res.hasOpenEndedStraightDraw).toBe(true);
    expect(res.outs).toBe(15); // 9 spades + 6 non-spade T/5 = 15
  });

  it('identifies gutshot straight draw as 4 outs on turn (8%)', () => {
    const res = analyzeDraws(
      parseCards(['Kh', 'Qd']) as [any, any],
      parseCards(['Jc', '9s', '2h', '4d']),
    );
    expect(res.hasGutshot).toBe(true);
    expect(res.outs).toBe(4);
    expect(res.ruleOf24EquityPct).toBe(8);
  });

  it('calculates exact pot odds & risk/reward ratio', () => {
    // Half-pot bet: pot is 10 + 5 = 15, toCall = 5 => 5/20 = 25%, R/R = 3.0:1
    const halfPot = calculatePotOdds(15, 5);
    expect(halfPot.requiredEquityPct).toBe(25);
    expect(halfPot.rewardToRiskRatio).toBe(3);

    // Full-pot bet: pot is 10 + 10 = 20, toCall = 10 => 10/30 = 33.3%
    const fullPot = calculatePotOdds(20, 10);
    expect(fullPot.requiredEquityPct).toBe(33.3);
  });

  it('estimates high Monte Carlo equity for AA preflop (>78%)', () => {
    const eq = estimateEquityMonteCarlo(parseCards(['As', 'Ah']) as [any, any], [], 1, 300, 77);
    expect(eq).toBeGreaterThan(78);
  });

  it('classifies dry vs wet boards', () => {
    expect(analyzeBoardTexture(parseCards(['Ks', '7d', '2c'])).texture).toBe('dry');
    expect(analyzeBoardTexture(parseCards(['Js', 'Ts', '8s'])).texture).toBe('wet');
  });
});

describe('Preflop 169 Range Matrix', () => {
  it('converts hole cards to canonical hand code', () => {
    expect(toHandCode(parseCards(['Jd', 'Ad']) as [any, any])).toBe('AJs');
    expect(toHandCode(parseCards(['7c', '7h']) as [any, any])).toBe('77');
    expect(toHandCode(parseCards(['Tc', 'Kh']) as [any, any])).toBe('KTo');
  });

  it('opens wider on BTN than UTG', () => {
    expect(getPreflopOpenAdvice('UTG', 'K9o')).toBe('fold');
    expect(getPreflopOpenAdvice('BTN', 'K9o')).toBe('raise');
    expect(getPreflopOpenAdvice('UTG', 'AKs')).toBe('raise');
    expect(getHandTier('72o')).toBe(7);
  });

  it('recommends 3-bet with AA facing an open raise', () => {
    const rec = getPreflopRecommendation('BTN', parseCards(['As', 'Ad']) as [any, any], 2.5, false);
    expect(rec.action).toBe('raise');
  });
});

describe('6-Max Game Machine & Rewind Invariants', () => {
  it('initializes 6 seats with exact positions, blinds and chip conservation', () => {
    const state = createNewHand({ seed: 1, dealerSeat: 0 });
    expect(state.players.length).toBe(6);
    expect(state.players[0].position).toBe('BTN');
    expect(state.players[1].position).toBe('SB');
    expect(state.players[2].position).toBe('BB');
    expect(state.players[3].position).toBe('UTG');
    expect(state.activeSeat).toBe(3); // UTG acts first preflop
    expect(state.pot).toBe(3);
    const totalChips = state.players.reduce((s, p) => s + p.stack, 0) + state.pot;
    expect(totalChips).toBe(6 * 200);
  });

  it('posts Antes correctly when enabled', () => {
    const state = createNewHand({ seed: 2, dealerSeat: 0, rules: { ante: 1 } });
    expect(state.pot).toBe(6 + 3); // 6 antes + SB(1) + BB(2)
    const totalChips = state.players.reduce((s, p) => s + p.stack, 0) + state.pot;
    expect(totalChips).toBe(6 * 200);
  });

  it('completes uncontested fold-around hand and conserves chips', () => {
    let s = createNewHand({ seed: 3, dealerSeat: 0 });
    // UTG, MP, CO, BTN, SB all fold => BB wins
    for (let i = 0; i < 5; i++) {
      s = applyAction(s, 'fold');
    }
    expect(s.isHandOver).toBe(true);
    expect(s.winners?.[0].seatIndex).toBe(2); // BB
    const totalChips = s.players.reduce((sum, p) => sum + p.stack, 0);
    expect(totalChips).toBe(6 * 200);
  });

  it('advances smoothly through flop, turn, river to showdown and conserves chips', () => {
    let s = createNewHand({ seed: 4, dealerSeat: 0 });
    // Everyone calls to BB, BB checks
    s = applyAction(s, 'call'); // UTG
    s = applyAction(s, 'call'); // MP
    s = applyAction(s, 'fold'); // CO
    s = applyAction(s, 'fold'); // BTN
    s = applyAction(s, 'fold'); // SB
    s = applyAction(s, 'check'); // BB
    expect(s.street).toBe('flop');
    expect(s.board.length).toBe(3);

    // Check through flop, turn, river (3 players: BB, UTG, MP)
    for (let street = 0; street < 3; street++) {
      for (let i = 0; i < 3; i++) {
        s = applyAction(s, 'check');
      }
    }
    expect(s.isHandOver).toBe(true);
    expect(s.board.length).toBe(5);
    const totalChips = s.players.reduce((sum, p) => sum + p.stack, 0);
    expect(totalChips).toBe(6 * 200);
  });

  it('runs out full board when all remaining players go all-in preflop', () => {
    let s = createNewHand({ seed: 5, dealerSeat: 0 });
    s = applyAction(s, 'allin'); // UTG jams 200
    s = applyAction(s, 'call');  // MP calls 200 (all-in)
    s = applyAction(s, 'fold');  // CO
    s = applyAction(s, 'fold');  // BTN
    s = applyAction(s, 'fold');  // SB
    s = applyAction(s, 'fold');  // BB
    expect(s.isHandOver).toBe(true);
    expect(s.board.length).toBe(5);
    expect(s.players.reduce((sum, p) => sum + p.stack, 0)).toBe(6 * 200);
  });

  it('preserves immutability for Rewind snapshots', () => {
    const s0 = createNewHand({ seed: 6, dealerSeat: 0 });
    const s1 = applyAction(s0, 'raise', 6);
    const s2 = applyAction(s1, 'fold');
    // Rewinding back to s1 and taking a different branch ('call') works cleanly
    const altS2 = applyAction(s1, 'call');
    expect(s0.pot).toBe(3);
    expect(s1.pot).toBe(9);
    expect(s2.players[4].folded).toBe(true);
    expect(altS2.players[4].folded).toBe(false);
    expect(getLegalActions(s1).canCall).toBe(true);
  });
});
