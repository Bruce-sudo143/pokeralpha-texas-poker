import { Card, Position, RANK_LABEL, Rank } from './types';

export const MATRIX_RANKS: Rank[] = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

/** Convert 2 hole cards into canonical 169-grid key like 'AKs', 'QJo', '88' */
export function toHandCode(hole: [Card, Card]): string {
  const [hi, lo] = hole[0].rank >= hole[1].rank ? [hole[0], hole[1]] : [hole[1], hole[0]];
  const r1 = RANK_LABEL[hi.rank];
  const r2 = RANK_LABEL[lo.rank];
  if (hi.rank === lo.rank) return `${r1}${r2}`;
  return `${r1}${r2}${hi.suit === lo.suit ? 's' : 'o'}`;
}

export function matrixCellCode(row: number, col: number): string {
  const r1 = RANK_LABEL[MATRIX_RANKS[row]];
  const r2 = RANK_LABEL[MATRIX_RANKS[col]];
  if (row === col) return `${r1}${r2}`;
  if (row < col) return `${r1}${r2}s`;
  return `${r2}${r1}o`;
}

/**
 * Strength tier 1 (top ~3%) to 10 (trash) for 169 hands in 6-Max 100BB cash games.
 * Built for disciplined, beginner-friendly winning strategy.
 */
const TIER_HANDS: Record<number, string[]> = {
  // Tier 1: Premium 3-Bet / 4-Bet value (~3.5%)
  1: ['AA', 'KK', 'QQ', 'JJ', 'AKs', 'AKo'],
  // Tier 2: Strong UTG open (~9%)
  2: ['TT', '99', 'AQs', 'AJs', 'KQs', 'AQo'],
  // Tier 3: Solid UTG/MP open (~16%)
  3: ['88', '77', 'ATs', 'KJs', 'KTs', 'QJs', 'QTs', 'JTs', 'AJo', 'KQo'],
  // Tier 4: MP/CO standard open (~24%)
  4: ['66', '55', 'A9s', 'A8s', 'A5s', 'A4s', 'K9s', 'Q9s', 'J9s', 'T9s', '98s', 'ATo', 'KJo'],
  // Tier 5: CO/BTN solid open (~34%)
  5: [
    '44', '33', '22',
    'A7s', 'A6s', 'A3s', 'A2s',
    'K8s', 'K7s', 'Q8s', 'J8s', 'T8s', '87s', '76s', '65s',
    'KTo', 'QJo', 'QTo', 'JTo',
  ],
  // Tier 6: BTN/SB wide steal open (~46%)
  6: [
    'K6s', 'K5s', 'K4s', 'K3s', 'K2s',
    'Q7s', 'Q6s', 'J7s', 'T7s', '97s', '86s', '75s', '64s', '54s',
    'A9o', 'A8o', 'A7o', 'K9o', 'Q9o', 'J9o', 'T9o',
  ],
};

const HAND_TIER_MAP = new Map<string, number>();
for (const [tierStr, hands] of Object.entries(TIER_HANDS)) {
  const tier = Number(tierStr);
  for (const h of hands) HAND_TIER_MAP.set(h, tier);
}

export function getHandTier(handCode: string): number {
  return HAND_TIER_MAP.get(handCode) ?? 7; // 7 = junk / fold
}

export type PreflopAdviceAction = 'raise' | 'call' | 'fold';

/** Max tier allowed to Open Raise (RFI) by position in 6-Max */
export const RFI_MAX_TIER: Record<Position, number> = {
  UTG: 3, // ~16%
  MP: 4,  // ~24%
  CO: 5,  // ~34%
  BTN: 6, // ~46%
  SB: 5,  // ~34%
  BB: 5,  // when facing limps
};

export function getPreflopOpenAdvice(position: Position, handCode: string): PreflopAdviceAction {
  const tier = getHandTier(handCode);
  return tier <= RFI_MAX_TIER[position] ? 'raise' : 'fold';
}

export interface PreflopRecommendation {
  action: PreflopAdviceAction;
  labelZh: string;
  reasonZh: string;
  tier: number;
}

/**
 * Contextual preflop recommendation for Coach Radar & Advisor
 */
export function getPreflopRecommendation(
  position: Position,
  hole: [Card, Card],
  facingRaiseBB: number, // 1 = unraised (only BB), >1 = facing an open/3bet
  hasLimpers: boolean,
): PreflopRecommendation {
  const code = toHandCode(hole);
  const tier = getHandTier(code);

  // Unopened pot (or only limpers)
  if (facingRaiseBB <= 1) {
    const maxTier = RFI_MAX_TIER[position];
    if (tier <= maxTier) {
      return {
        action: 'raise',
        labelZh: hasLimpers ? '加注隔离 (ISO Raise)' : '率先加注开池 (Open)',
        reasonZh: `${code} 在 ${position} 位属于前 ${tier <= 2 ? '10%' : tier <= 4 ? '24%' : '45%'} 可盈利起手牌，主动加注拿下主动权。`,
        tier,
      };
    }
    if (position === 'BB') {
      return {
        action: 'call',
        labelZh: '免费过牌看翻牌 (Check)',
        reasonZh: '大盲位未遇加注，无需额外投入即可免费看翻牌。',
        tier,
      };
    }
    return {
      action: 'fold',
      labelZh: '果断弃牌 (Fold)',
      reasonZh: `${code} 在 ${position} 位牌力偏弱，长期入池期望为负，严守空仓纪律。`,
      tier,
    };
  }

  // Facing an Open Raise (e.g. 2~4.5 BB)
  if (facingRaiseBB <= 4.5) {
    if (tier === 1 || (tier === 2 && (position === 'BTN' || position === 'CO' || position === 'BB'))) {
      return {
        action: 'raise',
        labelZh: '再加注 (3-Bet)',
        reasonZh: `${code} 是顶级强牌，面对加注应主动 3-Bet 扩大底池并惩罚对手宽范围。`,
        tier,
      };
    }
    const callMaxTier = position === 'BB' ? 5 : position === 'BTN' ? 4 : 3;
    if (tier <= callMaxTier) {
      return {
        action: 'call',
        labelZh: '跟注防守 (Call)',
        reasonZh: `${code} 在 ${position} 位有足够赔率与可玩性，跟注看翻牌性价比很高。`,
        tier,
      };
    }
    return {
      action: 'fold',
      labelZh: '果断弃牌 (Fold)',
      reasonZh: `对手已展现牌力，${code} 在此位置容易被压制（踢脚落后），止损弃牌最佳。`,
      tier,
    };
  }

  // Facing a 3-Bet or large raise (> 4.5 BB)
  if (tier === 1) {
    return {
      action: 'raise',
      labelZh: '4-Bet 强攻 / All-in',
      reasonZh: `${code} 属于超强坚果起手牌，面对 3-Bet 直接打价值。`,
      tier,
    };
  }
  if (tier === 2) {
    return {
      action: 'call',
      labelZh: '谨慎跟注 (Call)',
      reasonZh: `${code} 牌力较强但未必领先对手 3-Bet 顶端范围，先跟注控制风险。`,
      tier,
    };
  }
  return {
    action: 'fold',
    labelZh: '弃牌止损 (Fold)',
    reasonZh: `面对大额再加注，${code} 胜率严重不足，果断弃牌保护筹码。`,
    tier,
  };
}
