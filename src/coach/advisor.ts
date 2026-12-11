import { ActionType, DecisionEvaluation, GameState, LeakDimension } from '../engine/types';
import { describeRelativeHand } from '../engine/evaluator';
import { analyzeDraws, calculatePotOdds, estimateEquityMonteCarlo } from '../engine/odds';
import { getPreflopRecommendation, toHandCode } from '../engine/preflopRanges';
import { getLegalActions } from '../engine/gameMachine';

/**
 * Grades a single Hero decision right before it is applied to stateBefore.
 * Returns structured EV diff, leak dimension, plain explanation & trading analogy.
 */
export function evaluateHeroDecision(
  stateBefore: GameState,
  snapshotIndex: number,
  heroAction: ActionType,
  targetTotalBet?: number,
): DecisionEvaluation {
  const hero = stateBefore.players[0];
  const bb = stateBefore.rules.bigBlind;
  const legal = getLegalActions(stateBefore);
  const heroAmountChips =
    heroAction === 'fold' || heroAction === 'check'
      ? 0
      : heroAction === 'call'
      ? legal.callAmount
      : heroAction === 'allin'
      ? hero.stack
      : Math.max(0, (targetTotalBet ?? legal.minBetOrRaiseTo) - hero.currentBet);
  const heroAmountBB = Math.round((heroAmountChips / bb) * 10) / 10;

  // --- PREFLOP EVALUATION ---
  if (stateBefore.street === 'preflop' && hero.holeCards.length === 2) {
    const facingBB = stateBefore.currentHighestBet / bb;
    const hasLimpers = stateBefore.actions.some((a) => a.street === 'preflop' && a.type === 'call');
    const rec = getPreflopRecommendation(hero.position, hero.holeCards, facingBB, hasLimpers);
    const code = toHandCode(hero.holeCards);
    const dim: LeakDimension =
      hero.position === 'UTG' || hero.position === 'BTN' || hero.position === 'SB'
        ? 'position_awareness'
        : 'preflop_discipline';

    const mappedHero = heroAction === 'allin' || heroAction === 'bet' ? 'raise' : heroAction === 'check' ? 'call' : heroAction;

    if (mappedHero === rec.action) {
      return {
        snapshotIndex,
        street: 'preflop',
        heroAction,
        heroAmountBB,
        recommendedAction: rec.action,
        grade: 'optimal',
        evDiffBB: 0,
        dimension: dim,
        explanation: `翻前在{{term:position}} ${hero.position} 用 ${code} 选择了正确动作，符合盈利起手牌纪律。`,
        tradingAnalogy: '交易类比：严格按交易系统入场过滤条件执行，纪律满分。',
      };
    }

    // Playing trash hand instead of folding
    if (rec.action === 'fold' && mappedHero !== 'fold') {
      const loss = mappedHero === 'raise' ? -1.8 : -1.2;
      return {
        snapshotIndex,
        street: 'preflop',
        heroAction,
        heroAmountBB,
        recommendedAction: 'fold',
        grade: loss <= -1.5 ? 'blunder' : 'mistake',
        evDiffBB: loss,
        dimension: dim,
        explanation: `${code} 在 ${hero.position} 位牌力偏弱，面对当前局势长期入池是负{{term:ev}}，建议直接弃牌。`,
        tradingAnalogy: '交易类比：胜率不达标却忍不住手痒开仓，长期必磨掉本金。',
      };
    }

    // Folding a playable/strong hand
    if (rec.action === 'raise' && mappedHero === 'fold') {
      return {
        snapshotIndex,
        street: 'preflop',
        heroAction,
        heroAmountBB,
        recommendedAction: 'raise',
        grade: rec.tier <= 2 ? 'blunder' : 'mistake',
        evDiffBB: rec.tier <= 2 ? -2.4 : -0.9,
        dimension: 'preflop_discipline',
        explanation: `${code} 在 ${hero.position} 位属于正{{term:ev}}盈利起手牌，直接弃牌错失了明显盈利机会。`,
        tradingAnalogy: '交易类比：完美买点出现却因害怕波动踏空。',
      };
    }

    // Limping / calling when raising was preferred
    return {
      snapshotIndex,
      street: 'preflop',
      heroAction,
      heroAmountBB,
      recommendedAction: rec.action,
      grade: 'acceptable',
      evDiffBB: -0.4,
      dimension: dim,
      explanation: `跟注不算严重失误，但用 ${code} 主动加注（{{term:open}} / {{term:3bet}}）能争夺主动权并孤立对手，长期收益更高。`,
      tradingAnalogy: '交易类比：方向对了但仓位过保守，错失部分超额收益。',
    };
  }

  // --- POSTFLOP EVALUATION ---
  if (hero.holeCards.length !== 2) {
    return {
      snapshotIndex,
      street: stateBefore.street,
      heroAction,
      heroAmountBB,
      recommendedAction: heroAction,
      grade: 'optimal',
      evDiffBB: 0,
      dimension: 'postflop_value',
      explanation: '常规决策。',
      tradingAnalogy: '按计划执行。',
    };
  }

  const rel = describeRelativeHand(hero.holeCards, stateBefore.board);
  const draws = analyzeDraws(hero.holeCards, stateBefore.board);
  const potOdds = calculatePotOdds(stateBefore.pot, legal.callAmount);
  const activeOpps = Math.max(1, stateBefore.players.filter((p) => !p.folded && !p.isHero).length);
  const equityPct = estimateEquityMonteCarlo(
    hero.holeCards,
    stateBefore.board,
    Math.min(2, activeOpps),
    180,
    stateBefore.seed + snapshotIndex * 23,
  );
  const bestEquity = Math.max(equityPct, draws.ruleOf24EquityPct);
  const potBB = stateBefore.pot / bb;

  // Check if facing a calling station (exploit dimension)
  const aggressor = stateBefore.lastAggressorSeat !== null ? stateBefore.players[stateBefore.lastAggressorSeat] : null;
  const facingStation = stateBefore.players.some((p) => !p.isHero && !p.folded && p.aiProfile === 'calling_station');

  // Case A: Hero could check for free
  if (legal.canCheck) {
    if (rel.tier === 'monster' || rel.tier === 'strong') {
      if (heroAction === 'bet' || heroAction === 'allin') {
        return {
          snapshotIndex,
          street: stateBefore.street,
          heroAction,
          heroAmountBB,
          recommendedAction: 'bet',
          grade: 'optimal',
          evDiffBB: 0,
          dimension: 'postflop_value',
          explanation: `拿${rel.labelZh}主动做{{term:value_bet}}，既赚了弱牌的跟注，也保护了牌力不被免费反超。`,
          tradingAnalogy: '交易类比：行情走强顺势持有并兑现利润。',
        };
      }
      return {
        snapshotIndex,
        street: stateBefore.street,
        heroAction,
        heroAmountBB,
        recommendedAction: 'bet',
        recommendedSizingBB: Math.round(potBB * 0.55 * 10) / 10,
        grade: 'acceptable',
        evDiffBB: -0.6,
        dimension: 'postflop_value',
        explanation: `${rel.labelZh} 实力很强，过牌虽可慢打，但在常规桌多数时候直接下注打{{term:value_bet}}期望值更高。`,
        tradingAnalogy: '交易类比：主升浪里仓位太轻，盈利未打满。',
      };
    }

    if (rel.tier === 'medium') {
      if (heroAction === 'check') {
        return {
          snapshotIndex,
          street: stateBefore.street,
          heroAction,
          heroAmountBB,
          recommendedAction: 'check',
          grade: 'optimal',
          evDiffBB: 0,
          dimension: 'pot_control',
          explanation: `用中等成牌（${rel.labelZh}）果断过牌{{term:pot_control}}，完美践行“牌大池大、牌小池小”。`,
          tradingAnalogy: '交易类比：震荡区间不盲目加杠杆，控制回撤。',
        };
      }
      const hugeBet = heroAmountBB > potBB * 0.75;
      return {
        snapshotIndex,
        street: stateBefore.street,
        heroAction,
        heroAmountBB,
        recommendedAction: 'check',
        grade: hugeBet ? 'mistake' : 'acceptable',
        evDiffBB: hugeBet ? -1.3 : -0.3,
        dimension: 'pot_control',
        explanation: `${rel.labelZh} 有摊牌价值，下重注只会让更差牌弃牌、让更强牌跟注，容易把好牌打成负{{term:ev}}。`,
        tradingAnalogy: '交易类比：中等胜率信号重仓搏杀，盈亏比失衡。',
      };
    }

    // Air or draw
    if (heroAction === 'bet' || heroAction === 'allin') {
      if (draws.outs >= 8) {
        return {
          snapshotIndex,
          street: stateBefore.street,
          heroAction,
          heroAmountBB,
          recommendedAction: 'bet',
          grade: 'optimal',
          evDiffBB: 0,
          dimension: 'postflop_value',
          explanation: `拿强听牌（${draws.outs} {{term:outs}}）主动{{term:semi_bluff}}，打跑对手直接赢池，被跟还有高胜率成牌。`,
          tradingAnalogy: '交易类比：下行有限、上行空间巨大的不对称好赔率。',
        };
      }
      if (facingStation) {
        return {
          snapshotIndex,
          street: stateBefore.street,
          heroAction,
          heroAmountBB,
          recommendedAction: 'check',
          grade: 'blunder',
          evDiffBB: -1.9,
          dimension: 'opponent_exploit',
          explanation: `桌上有{{term:calling_station}}，拿空气牌纯{{term:bluff}}很难逼退对手，属于白送筹码。`,
          tradingAnalogy: '交易类比：对着死多头逆势做空，白白被轧空。',
        };
      }
      return {
        snapshotIndex,
        street: stateBefore.street,
        heroAction,
        heroAmountBB,
        recommendedAction: 'check',
        grade: 'mistake',
        evDiffBB: -1.1,
        dimension: 'postflop_value',
        explanation: '无成牌也无足够补牌，盲目纯诈唬长期容易失血，建议免费过牌。',
        tradingAnalogy: '交易类比：毫无依据的逆势猜顶摸底。',
      };
    }

    return {
      snapshotIndex,
      street: stateBefore.street,
      heroAction,
      heroAmountBB,
      recommendedAction: 'check',
      grade: 'optimal',
      evDiffBB: 0,
      dimension: 'pot_control',
      explanation: '未中牌时果断过牌不送筹码，保持耐心等待好机会。',
      tradingAnalogy: '交易类比：无信号时坚决空仓观望。',
    };
  }

  // Case B: Hero is facing a bet
  const callIsPlusEv = bestEquity + 2 >= potOdds.requiredEquityPct || rel.tier === 'monster' || rel.tier === 'strong';

  if (heroAction === 'fold') {
    if (!callIsPlusEv) {
      return {
        snapshotIndex,
        street: stateBefore.street,
        heroAction,
        heroAmountBB,
        recommendedAction: 'fold',
        grade: 'optimal',
        evDiffBB: 0,
        dimension: 'odds_math',
        explanation: `估算胜率（约 ${bestEquity}%）低于{{term:pot_odds}}所需（${potOdds.requiredEquityPct}%），果断弃牌止损非常漂亮！`,
        tradingAnalogy: '交易类比：盈亏比恶化触发止损线，毫不犹豫平仓。',
      };
    }
    return {
      snapshotIndex,
      street: stateBefore.street,
      heroAction,
      heroAmountBB,
      recommendedAction: 'call',
      grade: rel.tier === 'monster' || rel.tier === 'strong' ? 'blunder' : 'mistake',
      evDiffBB: rel.tier === 'monster' ? -3.0 : -1.4,
      dimension: 'odds_math',
      explanation: `你的牌力/听牌胜率约 ${bestEquity}%，已经超过所需赔率 ${potOdds.requiredEquityPct}%，直接弃牌过于保守。`,
      tradingAnalogy: '交易类比：正期望持仓被小幅震荡洗下车。',
    };
  }

  if (heroAction === 'call') {
    if (callIsPlusEv) {
      return {
        snapshotIndex,
        street: stateBefore.street,
        heroAction,
        heroAmountBB,
        recommendedAction: rel.tier === 'monster' ? 'raise' : 'call',
        grade: rel.tier === 'monster' && stateBefore.street === 'river' ? 'acceptable' : 'optimal',
        evDiffBB: rel.tier === 'monster' && stateBefore.street === 'river' ? -0.5 : 0,
        dimension: 'odds_math',
        explanation: `当前估算胜率约 ${bestEquity}%，满足{{term:pot_odds}}（需 ${potOdds.requiredEquityPct}%），这是一笔正{{term:ev}}跟注。`,
        tradingAnalogy: '交易类比：盈亏比与胜率匹配，符合正期望风控模型。',
      };
    }

    const gap = potOdds.requiredEquityPct - bestEquity;
    const loss = -Math.min(3.5, Math.max(1.1, Math.round((gap / 10) * 10) / 10));
    const vsNit = aggressor?.aiProfile === 'nit';
    return {
      snapshotIndex,
      street: stateBefore.street,
      heroAction,
      heroAmountBB,
      recommendedAction: 'fold',
      grade: loss <= -1.8 ? 'blunder' : 'mistake',
      evDiffBB: loss,
      dimension: vsNit ? 'opponent_exploit' : 'odds_math',
      explanation: vsNit
        ? `对手是{{term:nit}}，主动重注往往代表超强牌，而你的胜率仅约 ${bestEquity}%（需 ${potOdds.requiredEquityPct}%），应该果断弃牌。`
        : `这笔跟注需要 ${potOdds.requiredEquityPct}% 胜率，但你目前只有约 ${bestEquity}%，长期跟注属于负{{term:ev}}亏钱操作。`,
      tradingAnalogy: '交易类比：明知盈亏比极差仍逆势扛单抄底，最容易大亏。',
    };
  }

  // Hero raised / went all-in facing a bet
  if (rel.tier === 'monster' || rel.tier === 'strong' || (draws.outs >= 10 && !facingStation)) {
    return {
      snapshotIndex,
      street: stateBefore.street,
      heroAction,
      heroAmountBB,
      recommendedAction: 'raise',
      grade: 'optimal',
      evDiffBB: 0,
      dimension: 'postflop_value',
      explanation: `拿${rel.labelZh || '强听牌'}果断反加施压，最大化底池价值与主动权。`,
      tradingAnalogy: '交易类比：高确定性突破信号，加仓扩大盈利。',
    };
  }

  return {
    snapshotIndex,
    street: stateBefore.street,
    heroAction,
    heroAmountBB,
    recommendedAction: callIsPlusEv ? 'call' : 'fold',
    grade: 'blunder',
    evDiffBB: -2.2,
    dimension: facingStation ? 'opponent_exploit' : 'pot_control',
    explanation: `用偏弱牌力强行加注放大底池风险极高${facingStation ? '，尤其面对跟注站几乎没有弃牌率' : ''}。`,
    tradingAnalogy: '交易类比：亏损单不仅不止损，还疯狂加杠杆赌反转。',
  };
}
