import { Card, PotWinner, SeatPlayer } from './types';
import { evaluateBestHand } from './evaluator';

export interface PotSlice {
  amount: number;
  eligibleSeats: number[];
}

/**
 * Splits total investments into main pot + side pots accurately,
 * preserving every single chip even across multi-way unequal all-ins.
 */
export function buildSidePots(players: SeatPlayer[]): PotSlice[] {
  const contributors = players
    .filter((p) => p.totalInvested > 0)
    .map((p) => ({
      seatIndex: p.seatIndex,
      invested: p.totalInvested,
      folded: p.folded,
    }));

  const uniqueLevels = Array.from(new Set(contributors.map((c) => c.invested))).sort((a, b) => a - b);
  const pots: PotSlice[] = [];
  let prevLevel = 0;

  for (const level of uniqueLevels) {
    const delta = level - prevLevel;
    if (delta <= 0) continue;

    let sliceAmount = 0;
    const eligible: number[] = [];

    for (const c of contributors) {
      if (c.invested >= level) {
        sliceAmount += delta;
        if (!c.folded) {
          eligible.push(c.seatIndex);
        }
      }
    }

    if (sliceAmount > 0) {
      // Merge with previous pot if eligible set is identical
      const last = pots[pots.length - 1];
      if (
        last &&
        last.eligibleSeats.length === eligible.length &&
        last.eligibleSeats.every((s, idx) => s === eligible[idx])
      ) {
        last.amount += sliceAmount;
      } else {
        pots.push({ amount: sliceAmount, eligibleSeats: eligible });
      }
    }
    prevLevel = level;
  }

  return pots;
}

/**
 * Resolves all pots at showdown (or uncontested fold win).
 * Odd chips go to earliest seat clockwise from dealer (standard casino rule).
 */
export function resolvePots(
  players: SeatPlayer[],
  board: Card[],
  dealerSeat: number,
): PotWinner[] {
  const activePlayers = players.filter((p) => !p.folded);
  const totalPot = players.reduce((sum, p) => sum + p.totalInvested, 0);

  // Uncontested win (everyone else folded)
  if (activePlayers.length === 1) {
    return [
      {
        seatIndex: activePlayers[0].seatIndex,
        amountWon: totalPot,
        handLabel: '对手全部弃牌收池',
      },
    ];
  }

  // Evaluate each remaining player's hand
  const evalMap = new Map<number, ReturnType<typeof evaluateBestHand>>();
  for (const p of activePlayers) {
    if (p.holeCards.length === 2 && board.length >= 3) {
      evalMap.set(p.seatIndex, evaluateBestHand([...p.holeCards, ...board]));
    }
  }

  const slices = buildSidePots(players);
  const payouts = new Map<number, number>();

  for (const slice of slices) {
    const contenders = slice.eligibleSeats.filter((s) => evalMap.has(s));
    if (contenders.length === 0) {
      // Fallback: give to first active player
      const fallback = activePlayers[0].seatIndex;
      payouts.set(fallback, (payouts.get(fallback) ?? 0) + slice.amount);
      continue;
    }

    let bestScore = -1;
    let sliceWinners: number[] = [];
    for (const s of contenders) {
      const score = evalMap.get(s)!.score;
      if (score > bestScore) {
        bestScore = score;
        sliceWinners = [s];
      } else if (score === bestScore) {
        sliceWinners.push(s);
      }
    }

    // Order winners clockwise from dealer + 1 for odd chip distribution
    const seatCount = players.length;
    sliceWinners.sort((a, b) => {
      const distA = (a - dealerSeat - 1 + seatCount * 2) % seatCount;
      const distB = (b - dealerSeat - 1 + seatCount * 2) % seatCount;
      return distA - distB;
    });

    const baseShare = Math.floor(slice.amount / sliceWinners.length);
    let remainder = slice.amount - baseShare * sliceWinners.length;

    for (const w of sliceWinners) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder--;
      payouts.set(w, (payouts.get(w) ?? 0) + baseShare + extra);
    }
  }

  const results: PotWinner[] = [];
  for (const [seatIndex, amountWon] of payouts.entries()) {
    const ev = evalMap.get(seatIndex);
    results.push({
      seatIndex,
      amountWon,
      handLabel: ev ? ev.labelZh : '赢下底池',
      bestFive: ev?.bestFive,
    });
  }
  return results.sort((a, b) => b.amountWon - a.amountWon);
}
