import { GameState, Position } from '../engine/types';
import { describeRelativeHand } from '../engine/evaluator';
import { analyzeBoardTexture, analyzeDraws, calculatePotOdds, estimateEquityMonteCarlo } from '../engine/odds';
import { getPreflopRecommendation, toHandCode } from '../engine/preflopRanges';
import { getLegalActions } from '../engine/gameMachine';

export interface CoachRadarSnapshot {
  position: Position;
  positionDescZh: string;
  handCode: string;
  handStrengthLabel: string;
  boardTextureLabel: string;
  outs: number;
  drawLabels: string[];
  ruleOf24Pct: number;
  estimatedEquityPct: number;
  requiredEquityPct: number;
  potOddsRatioLabel: string;
  recommendedActionLabel: string;
  adviceReasonZh: string;
  tradingHintZh: string;
}

export const POSITION_PLAIN_ZH: Record<Position, string> = {
  UTG: '枪口位 (最先行动，信息最少，必须极紧)',
  MP: '中位 (较早行动，只玩中上起手牌)',
  CO: '关煞位 (靠后位置，可适度拓宽进攻)',
  BTN: '按钮位 (翻后永远最后行动，信息优势最大)',
  SB: '小盲位 (强制半盲注，翻后最先行动，极易吃亏)',
  BB: '大盲位 (已投1大盲，赔率较好但翻后位置差)',
};

export function computeCoachRadar(state: GameState): CoachRadarSnapshot | null {
  const hero = state.players[0];
  if (!hero || hero.holeCards.length !== 2 || hero.folded) return null;

  const legal = getLegalActions(state);
  const bb = state.rules.bigBlind;
  const handCode = toHandCode(hero.holeCards);
  const rel = describeRelativeHand(hero.holeCards, state.board);
  const draws = analyzeDraws(hero.holeCards, state.board);
  const texture = analyzeBoardTexture(state.board);
  const potOdds = calculatePotOdds(state.pot, legal.callAmount);
  const activeOpponents = Math.max(1, state.players.filter((p) => !p.folded && !p.isHero).length);
  const estimatedEquityPct = estimateEquityMonteCarlo(
    hero.holeCards,
    state.board,
    Math.min(2, activeOpponents),
    200,
    state.seed + state.board.length * 19,
  );

  if (state.street === 'preflop') {
    const hasLimpers = state.actions.some((a) => a.street === 'preflop' && a.type === 'call');
    const pre = getPreflopRecommendation(hero.position, hero.holeCards, state.currentHighestBet / bb, hasLimpers);
    return {
      position: hero.position,
      positionDescZh: POSITION_PLAIN_ZH[hero.position],
      handCode,
      handStrengthLabel: rel.labelZh,
      boardTextureLabel: '翻前发牌阶段',
      outs: 0,
      drawLabels: [],
      ruleOf24Pct: 0,
      estimatedEquityPct,
      requiredEquityPct: potOdds.requiredEquityPct,
      potOddsRatioLabel: potOdds.ratioLabel,
      recommendedActionLabel: pre.labelZh,
      adviceReasonZh: pre.reasonZh,
      tradingHintZh:
        pre.action === 'fold'
          ? '交易类比：信号不达标，耐心空仓就是最好的风控。'
          : pre.action === 'raise'
          ? '交易类比：优质买点出现，主动建仓掌握主导权。'
          : '交易类比：盈亏比合理，轻仓试探看后续走势。',
    };
  }

  // Postflop recommendation
  let recommendedActionLabel = '过牌控池 (Check)';
  let adviceReasonZh = '牌力一般，保持底池可控，不盲目放大波动。';
  let tradingHintZh = '交易类比：走势不明朗时减少仓位暴露。';

  const bestEquity = Math.max(estimatedEquityPct, draws.ruleOf24EquityPct);

  if (legal.canCheck) {
    if (rel.tier === 'monster' || rel.tier === 'strong') {
      recommendedActionLabel = '价值下注 (1/2 ~ 2/3 底池)';
      adviceReasonZh = `当前${rel.labelZh}大幅领先对手范围，应主动下注榨取价值并防止听牌免费看牌。`;
      tradingHintZh = '交易类比：确立主升趋势，顺势加仓扩大收益。';
    } else if (draws.outs >= 8) {
      recommendedActionLabel = '半诈唬下注 (1/2 底池) 或过牌';
      adviceReasonZh = `手握 ${draws.outs} 张补牌（二四法则约 ${draws.ruleOf24EquityPct}% 胜率），主动下注既有弃牌率又有成牌后手。`;
      tradingHintZh = '交易类比：高赔率不对称机会，值得用小成本博大收益。';
    } else if (rel.tier === 'medium') {
      recommendedActionLabel = '过牌控池 (Check)';
      adviceReasonZh = `${rel.labelZh}有摊牌价值但怕大底池，遵守“牌小池小”原则。`;
      tradingHintZh = '交易类比：中性持仓切忌重仓加杠杆。';
    } else {
      recommendedActionLabel = '过牌放弃 (Check)';
      adviceReasonZh = '未击中有效成牌或强听牌，无必要凭感觉乱诈唬。';
      tradingHintZh = '交易类比：没有胜率优势的交易不做。';
    }
  } else {
    // Facing a bet
    if (rel.tier === 'monster') {
      recommendedActionLabel = '加注打价值 (Raise)';
      adviceReasonZh = `超强牌 ${rel.labelZh} 面对下注可直接加注做大底池。`;
      tradingHintZh = '交易类比：高确定性机会果断放大仓位。';
    } else if (rel.tier === 'strong') {
      recommendedActionLabel = '稳健跟注 (Call)';
      adviceReasonZh = `${rel.labelZh} 面对下注具备很强胜率（约 ${estimatedEquityPct}%），轻松满足 ${potOdds.requiredEquityPct}% 赔率要求。`;
      tradingHintZh = '交易类比：胜率远超盈亏比阈值，坚定持仓。';
    } else if (bestEquity + 3 >= potOdds.requiredEquityPct) {
      recommendedActionLabel = '赔率合适 · 跟注 (Call)';
      adviceReasonZh = `估算胜率约 ${bestEquity}% ≥ 所需胜率 ${potOdds.requiredEquityPct}%（底池赔率 ${potOdds.ratioLabel}），长期正 EV。`;
      tradingHintZh = '交易类比：胜率 × 盈亏比 > 0，属于正期望交易。';
    } else {
      recommendedActionLabel = '赔率不足 · 弃牌止损 (Fold)';
      adviceReasonZh = `估算胜率约 ${bestEquity}% 低于所需 ${potOdds.requiredEquityPct}%，硬跟长期必亏筹码。`;
      tradingHintZh = '交易类比：盈亏比不划算，触及止损线果断离场。';
    }
  }

  return {
    position: hero.position,
    positionDescZh: POSITION_PLAIN_ZH[hero.position],
    handCode,
    handStrengthLabel: rel.labelZh,
    boardTextureLabel: texture.labelZh,
    outs: draws.outs,
    drawLabels: draws.drawLabelsZh,
    ruleOf24Pct: draws.ruleOf24EquityPct,
    estimatedEquityPct,
    requiredEquityPct: potOdds.requiredEquityPct,
    potOddsRatioLabel: potOdds.ratioLabel,
    recommendedActionLabel,
    adviceReasonZh,
    tradingHintZh,
  };
}
