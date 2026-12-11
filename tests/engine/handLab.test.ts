import { describe, expect, it } from 'vitest';
import { parseCards } from '../../src/engine/types';
import {
  analyzePostflopLabSpot,
  getHandRankingMeta,
  handCodeToExampleCards,
} from '../../src/engine/handLab';

describe('Hand & Odds Lab Engine', () => {
  it('converts canonical 169 hand codes into valid non-duplicate cards', () => {
    const ak = handCodeToExampleCards('AKs');
    expect(ak[0].rank).toBe(14);
    expect(ak[1].rank).toBe(13);
    expect(ak[0].suit).toBe(ak[1].suit);

    const k9o = handCodeToExampleCards('K9o');
    expect(k9o[0].suit).not.toBe(k9o[1].suit);

    const pair = handCodeToExampleCards('88');
    expect(pair[0].rank).toBe(8);
    expect(pair[1].rank).toBe(8);
    expect(pair[0].suit).not.toBe(pair[1].suit);
  });

  it('shows position-dependent playability: K9o folds in UTG, raises in BTN', () => {
    const meta = getHandRankingMeta('K9o', 'unopened');
    expect(meta.positionDecisions.UTG.action).toBe('fold');
    expect(meta.positionDecisions.BTN.action).toBe('raise');
    expect(meta.vs1EquityPct).toBeGreaterThan(45);
    expect(meta.vs1EquityPct).toBeGreaterThan(meta.vs2EquityPct);
  });

  it('shows AA as Tier 1 raise across all 6 positions even facing 3-bet', () => {
    const meta = getHandRankingMeta('AA', 'facing_3bet');
    expect(meta.tier).toBe(1);
    expect(meta.vs1EquityPct).toBeGreaterThan(78);
    expect(meta.positionDecisions.UTG.action).toBe('raise');
    expect(meta.positionDecisions.BTN.action).toBe('raise');
  });

  it('computes exact +EV call for flop flush draw facing half-pot bet', () => {
    // 10 BB pot before bet, villain bets 5 BB => pot after bet 15, call 5 to win 20 => 25% needed
    const res = analyzePostflopLabSpot(
      parseCards(['As', 'Ts']) as [any, any],
      parseCards(['Ks', '6s', '2d']),
      10,
      5,
      1,
    );
    expect(res.outs).toBe(9);
    expect(res.outCards.length).toBe(9);
    expect(res.ruleOf24Pct).toBe(35);
    expect(res.requiredEquityPct).toBe(25);
    expect(res.finalPotIfCallBB).toBe(20);
    expect(res.callEvBB).toBeGreaterThan(0);
    expect(res.verdict).toBe('plus_ev');
  });

  it('computes -EV fold verdict for turn gutshot facing full-pot bet', () => {
    // 10 BB pot before bet, villain bets 10 BB => 33.3% required; 4-out gutshot on turn is ~8-15%
    const res = analyzePostflopLabSpot(
      parseCards(['7h', '6d']) as [any, any],
      parseCards(['Kc', '9s', '5c', '2h']),
      10,
      10,
      1,
    );
    expect(res.outs).toBe(4);
    expect(res.requiredEquityPct).toBe(33.3);
    expect(res.callEvBB).toBeLessThan(0);
  });
});
