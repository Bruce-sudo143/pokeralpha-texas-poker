import { HandReviewRecord, LeakDimension } from '../engine/types';

export interface LeakDimensionReport {
  dimension: LeakDimension;
  labelZh: string;
  tradingLabelZh: string;
  totalDecisions: number;
  goodDecisions: number;
  accuracyPct: number; // 0..100
  totalEvLossBB: number;
  recommendedStageId: string;
}

export const LEAK_META: Record<
  LeakDimension,
  { labelZh: string; tradingLabelZh: string; recommendedStageId: string }
> = {
  preflop_discipline: {
    labelZh: '翻前选牌纪律',
    tradingLabelZh: '开仓过滤与空仓纪律',
    recommendedStageId: 'stage-3',
  },
  position_awareness: {
    labelZh: '位置信息意识',
    tradingLabelZh: '盘口优势与后手权',
    recommendedStageId: 'stage-2',
  },
  odds_math: {
    labelZh: '赔率与数学心算',
    tradingLabelZh: '盈亏比与胜率评估',
    recommendedStageId: 'stage-6',
  },
  postflop_value: {
    labelZh: '翻后价值与进攻',
    tradingLabelZh: '顺势加仓与止盈',
    recommendedStageId: 'stage-7',
  },
  pot_control: {
    labelZh: '控池与风险止损',
    tradingLabelZh: '仓位风控与回撤控制',
    recommendedStageId: 'stage-9',
  },
  opponent_exploit: {
    labelZh: '读人与针对剥削',
    tradingLabelZh: '识别对手盘赚 Alpha',
    recommendedStageId: 'stage-10',
  },
};

export function computeLeakReports(hands: HandReviewRecord[]): LeakDimensionReport[] {
  const buckets = new Map<LeakDimension, { total: number; good: number; evLoss: number }>();
  const dims = Object.keys(LEAK_META) as LeakDimension[];
  for (const d of dims) {
    buckets.set(d, { total: 0, good: 0, evLoss: 0 });
  }

  for (const h of hands) {
    for (const ev of h.evaluations) {
      const b = buckets.get(ev.dimension);
      if (!b) continue;
      b.total += 1;
      if (ev.grade === 'optimal' || ev.grade === 'acceptable') {
        b.good += 1;
      }
      b.evLoss += Math.min(0, ev.evDiffBB);
    }
  }

  return dims.map((dim) => {
    const b = buckets.get(dim)!;
    const meta = LEAK_META[dim];
    const accuracyPct = b.total > 0 ? Math.round((b.good / b.total) * 100) : 0;
    return {
      dimension: dim,
      labelZh: meta.labelZh,
      tradingLabelZh: meta.tradingLabelZh,
      totalDecisions: b.total,
      goodDecisions: b.good,
      accuracyPct,
      totalEvLossBB: Math.round(b.evLoss * 10) / 10,
      recommendedStageId: meta.recommendedStageId,
    };
  });
}

export function findTopLeaks(reports: LeakDimensionReport[]): LeakDimensionReport[] {
  return [...reports]
    .filter((r) => r.totalDecisions > 0 && (r.accuracyPct < 80 || r.totalEvLossBB <= -1))
    .sort((a, b) => a.totalEvLossBB - b.totalEvLossBB || a.accuracyPct - b.accuracyPct)
    .slice(0, 2);
}
