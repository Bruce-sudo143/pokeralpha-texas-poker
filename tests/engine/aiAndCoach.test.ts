import { describe, expect, it } from 'vitest';
import { applyAction, createNewHand } from '../../src/engine/gameMachine';
import { decideAiAction } from '../../src/ai/decision';
import { computeCoachRadar } from '../../src/coach/radar';
import { evaluateHeroDecision } from '../../src/coach/advisor';
import { buildHandReview } from '../../src/coach/handAnalyzer';
import { computeLeakReports, findTopLeaks } from '../../src/coach/leakFinder';
import { parseCards } from '../../src/engine/types';

describe('AI Simulation & Coach Engine', () => {
  it('simulates 50 full 6-Max hands with mixed AI profiles without deadlock or chip drift', () => {
    let players = undefined;
    for (let h = 0; h < 50; h++) {
      let state = createNewHand({
        seed: 1000 + h,
        dealerSeat: h % 6,
        rules: { ante: h % 2 === 0 ? 1 : 0, allowLimpHeavyAi: h % 3 === 0 },
        existingPlayers: players,
      });
      const initialChips = state.players.reduce((s, p) => s + p.stack, 0) + state.pot;

      let steps = 0;
      while (!state.isHandOver && steps < 120) {
        const decision = decideAiAction(state);
        state = applyAction(state, decision.action, decision.targetTotalBet);
        steps++;
      }

      expect(state.isHandOver).toBe(true);
      expect(steps).toBeLessThan(120);
      const finalChips = state.players.reduce((s, p) => s + p.stack, 0);
      expect(finalChips).toBe(initialChips);
      players = state.players;
    }
  });

  it('computes Coach Radar with valid odds, outs, and recommendation', () => {
    const state = createNewHand({ seed: 77, dealerSeat: 0 });
    state.street = 'flop';
    state.board = parseCards(['2s', '7s', 'Kd']);
    state.players[0].holeCards = parseCards(['As', 'Ts']) as [any, any];
    state.pot = 20;
    state.currentHighestBet = 10;
    state.activeSeat = 0;

    const radar = computeCoachRadar(state);
    expect(radar).not.toBeNull();
    expect(radar!.outs).toBe(9);
    expect(radar!.ruleOf24Pct).toBe(35);
    expect(radar!.requiredEquityPct).toBe(33.3);
    expect(radar!.recommendedActionLabel).toContain('跟注');
  });

  it('flags blunder when bluffing air into a calling station', () => {
    const state = createNewHand({ seed: 88, dealerSeat: 0, aiLineup: ['calling_station', 'calling_station', 'tag', 'nit', 'lag'] });
    state.street = 'turn';
    state.board = parseCards(['Kd', 'Qc', '8s', '3h']);
    state.players[0].holeCards = parseCards(['4c', '2d']) as [any, any];
    state.pot = 20;
    state.currentHighestBet = 0;
    state.activeSeat = 0;

    const ev = evaluateHeroDecision(state, 0, 'bet', 12);
    expect(ev.grade).toBe('blunder');
    expect(ev.dimension).toBe('opponent_exploit');
    expect(ev.evDiffBB).toBeLessThan(0);
  });

  it('detects Lucky Win when Hero wins big despite -EV blunder', () => {
    const state = createNewHand({ seed: 99, dealerSeat: 0 });
    state.isHandOver = true;
    state.players[0].totalInvested = 20;
    state.winners = [{ seatIndex: 0, amountWon: 50, handLabel: '河牌中顺子' }];

    const review = buildHandReview(
      state,
      [
        {
          snapshotIndex: 0,
          street: 'turn',
          heroAction: 'call',
          heroAmountBB: 10,
          recommendedAction: 'fold',
          grade: 'blunder',
          evDiffBB: -2.5,
          dimension: 'odds_math',
          explanation: '赔率不足硬跟',
          tradingAnalogy: '扛单侥幸回本',
        },
      ],
      [state],
    );

    expect(review.actualNetBB).toBe(15);
    expect(review.isLuckyWin).toBe(true);

    const leaks = findTopLeaks(computeLeakReports([review]));
    expect(leaks.length).toBeGreaterThan(0);
    expect(leaks[0].dimension).toBe('odds_math');
  });
});
