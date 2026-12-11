import { AiProfileId } from '../engine/types';

export interface AiProfile {
  id: AiProfileId;
  nameZh: string;
  badgeZh: string;
  color: string;
  description: string;
  exploitTip: string;
  // Behavioral parameters
  preflopOpenTierBonus: number;   // -1 tighter, +1 looser
  limpTendency: number;           // 0..1 probability of limping playable hands
  threeBetFreq: number;           // 0..1
  cbetFreq: number;               // 0..1
  bluffFreq: number;              // 0..1
  callDownLooseness: number;      // 0..1 (higher = calling station)
  foldToAggression: number;       // 0..1 (higher = folds easily to raises)
}

export const AI_PROFILES: Record<AiProfileId, AiProfile> = {
  nit: {
    id: 'nit',
    nameZh: '紧弱岩石',
    badgeZh: '岩石',
    color: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
    description: '只玩极少数超强牌，翻后没击中顶对以上就很容易弃牌。',
    exploitTip: '多偷他的盲注；但一旦他主动加注或反加，立刻尊重弃牌。',
    preflopOpenTierBonus: -1,
    limpTendency: 0.05,
    threeBetFreq: 0.15,
    cbetFreq: 0.48,
    bluffFreq: 0.08,
    callDownLooseness: 0.22,
    foldToAggression: 0.78,
  },
  calling_station: {
    id: 'calling_station',
    nameZh: '跟注站',
    badgeZh: '跟注站',
    color: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
    description: '喜欢平跟看牌、任何小对子或听牌都爱跟到底，很少主动加注。',
    exploitTip: '千万别对他纯诈唬！拿到顶对、两对就大胆打大额价值。',
    preflopOpenTierBonus: 1,
    limpTendency: 0.65,
    threeBetFreq: 0.05,
    cbetFreq: 0.32,
    bluffFreq: 0.06,
    callDownLooseness: 0.85,
    foldToAggression: 0.18,
  },
  lag: {
    id: 'lag',
    nameZh: '松凶疯狗',
    badgeZh: '松凶',
    color: 'text-rose-300 bg-rose-500/15 border-rose-500/30',
    description: '起手牌极宽，高频 3-Bet 和多街持续施压，最喜欢逼对手弃牌。',
    exploitTip: '收紧入池范围，拿到中等以上成牌不要轻易被吓跑，让他自己撞枪口。',
    preflopOpenTierBonus: 1,
    limpTendency: 0.08,
    threeBetFreq: 0.45,
    cbetFreq: 0.82,
    bluffFreq: 0.44,
    callDownLooseness: 0.52,
    foldToAggression: 0.35,
  },
  tag: {
    id: 'tag',
    nameZh: '均衡鲨鱼',
    badgeZh: '均衡',
    color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    description: '按位置规范选牌，懂得看底池赔率，价值下注与听牌半诈唬搭配合理。',
    exploitTip: '拼位置优势和基本功，避免在不利位置用边缘牌跟进大底池。',
    preflopOpenTierBonus: 0,
    limpTendency: 0.05,
    threeBetFreq: 0.28,
    cbetFreq: 0.66,
    bluffFreq: 0.22,
    callDownLooseness: 0.45,
    foldToAggression: 0.52,
  },
};
