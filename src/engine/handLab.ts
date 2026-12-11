import { Card, Position, Rank, RANK_LABEL } from './types';
import { describeRelativeHand } from './evaluator';
import { analyzeBoardTexture, analyzeDraws, calculatePotOdds, estimateEquityMonteCarlo } from './odds';
import { getHandTier, getPreflopRecommendation, toHandCode } from './preflopRanges';

export type PreflopScenario = 'unopened' | 'facing_open' | 'facing_3bet';

export const ALL_POSITIONS: Position[] = ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'];

const CHAR_TO_RANK: Record<string, Rank> = {
  A: 14,
  K: 13,
  Q: 12,
  J: 11,
  T: 10,
  '9': 9,
  '8': 8,
  '7': 7,
  '6': 6,
  '5': 5,
  '4': 4,
  '3': 3,
  '2': 2,
};

export function handCodeToExampleCards(code: string): [Card, Card] {
  const r1 = CHAR_TO_RANK[code[0]];
  const r2 = CHAR_TO_RANK[code[1]];
  const suffix = code[2];
  if (!r1 || !r2) {
    return [
      { rank: 14, suit: 's' },
      { rank: 13, suit: 's' },
    ];
  }
  if (r1 === r2) {
    return [
      { rank: r1, suit: 's' },
      { rank: r2, suit: 'h' },
    ];
  }
  if (suffix === 's') {
    return [
      { rank: r1, suit: 's' },
      { rank: r2, suit: 's' },
    ];
  }
  return [
    { rank: r1, suit: 's' },
    { rank: r2, suit: 'd' },
  ];
}

export interface HandRankingMeta {
  code: string;
  tier: number;
  topPercentLabel: string;
  tierLabelZh: string;
  tierColor: string;
  summaryZh: string;
  tradingAnalogyZh: string;
  vs1EquityPct: number;
  vs2EquityPct: number;
  positionDecisions: Record<
    Position,
    {
      action: 'raise' | 'call' | 'fold';
      shortZh: string;
      reasonZh: string;
    }
  >;
}

const equityCache = new Map<string, { vs1: number; vs2: number }>();

function getCachedPreflopEquities(code: string): { vs1: number; vs2: number } {
  const hit = equityCache.get(code);
  if (hit) return hit;
  const cards = handCodeToExampleCards(code);
  const seedBase = cards[0].rank * 37 + cards[1].rank * 13 + (cards[0].suit === cards[1].suit ? 7 : 1);
  const vs1 = estimateEquityMonteCarlo(cards, [], 1, 320, seedBase);
  const vs2 = estimateEquityMonteCarlo(cards, [], 2, 260, seedBase + 101);
  const res = { vs1, vs2 };
  equityCache.set(code, res);
  return res;
}

const TIER_META: Record<
  number,
  { topPercent: string; label: string; color: string; trading: string }
> = {
  1: {
    topPercent: '前 3.5%',
    label: 'S 级 · 顶级怪兽',
    color: 'text-amber-300 bg-amber-500/20 border-amber-400/50',
    trading: '交易类比：十年一遇的确定性主升买点，任何位置都值得重拳出击。',
  },
  2: {
    topPercent: '前 9%',
    label: 'A 级 · 核心强牌',
    color: 'text-emerald-300 bg-emerald-500/20 border-emerald-400/50',
    trading: '交易类比：优质蓝筹核心资产，全位置均可主动开池建仓。',
  },
  3: {
    topPercent: '前 16%',
    label: 'B+ 级 · 扎实盈利牌',
    color: 'text-emerald-200 bg-emerald-500/15 border-emerald-500/35',
    trading: '交易类比：胜率扎实的标准系统信号，连枪口位都经得起考验。',
  },
  4: {
    topPercent: '前 24%',
    label: 'B 级 · 中后位好牌',
    color: 'text-sky-300 bg-sky-500/15 border-sky-400/40',
    trading: '交易类比：需要看窗口的波段机会，中位以后再出手胜率更高。',
  },
  5: {
    topPercent: '前 34%',
    label: 'C 级 · 后位潜力牌',
    color: 'text-sky-200 bg-sky-500/10 border-sky-500/30',
    trading: '交易类比：高弹性小盘股，只在 CO/BTN 信息占优时才参与。',
  },
  6: {
    topPercent: '前 46%',
    label: 'D 级 · 按钮偷盲牌',
    color: 'text-indigo-200 bg-indigo-500/15 border-indigo-400/35',
    trading: '交易类比：纯靠位置套利的短线机会，前位坚决空仓、按钮位可偷盲。',
  },
  7: {
    topPercent: '后 54%',
    label: 'F 级 · 垃圾弃牌',
    color: 'text-rose-300 bg-rose-500/15 border-rose-500/35',
    trading: '交易类比：负期望杂毛标的，翻前秒弃就是帮自己省钱赚钱！',
  },
};

function buildHandSummary(code: string, tier: number): string {
  const isPair = code.length === 2;
  const isSuited = code.endsWith('s');
  const r1 = CHAR_TO_RANK[code[0]];
  const r2 = CHAR_TO_RANK[code[1]];
  const gap = r1 - r2;

  if (isPair) {
    if (r1 >= 12) return '超高口袋对，翻前直接碾压几乎所有范围，面对加注务必主动 3-Bet 做大底池。';
    if (r1 >= 9) return '中大口袋对，单挑胜率高，但翻牌掉出更大高张（A/K）时要注意控池。';
    return '小口袋对的核心玩法是“低成本博暗三条”，翻牌没中三条面对重注请果断弃牌。';
  }
  if (r1 === 14 && r2 >= 12) {
    return '顶级 A 高牌，中顶对时拥有天花板踢脚，能狠狠收割对手各种弱 A。';
  }
  if (r1 === 14 && isSuited && r2 <= 5) {
    return '同花小 A 潜力极佳：既能做全桌最大的坚果同花，还能兼顾 A-2-3-4-5 隐蔽顺子！';
  }
  if (r1 >= 13 && !isSuited && r2 <= 9) {
    return `典型“伪大牌”！看着有张 ${RANK_LABEL[r1]}，但不同花且踢脚偏弱，面对前位加注极易被更大的 ${RANK_LABEL[r1]} 统治，前位必须弃牌。`;
  }
  if (isSuited && gap <= 2 && r2 >= 5) {
    return '优质同花连张！虽然翻前纯单挑胜率不算夸张，但翻牌极易连出同花、两头顺和顺花双抽，后位超级好打。';
  }
  if (tier <= 4) {
    return '牌面扎实、高张和同花潜力均衡，在合适位置主动加注能持续创造正 EV。';
  }
  if (tier <= 6) {
    return '边缘可玩牌：千万别在前位乱进池，只在关煞位/按钮位靠后位信息优势偷盲或单挑。';
  }
  return '无高张、无同花或踢脚极差，长期入池必亏筹码——管住手果断弃牌就是最赚钱的操作！';
}

export function getHandRankingMeta(code: string, scenario: PreflopScenario = 'unopened'): HandRankingMeta {
  const tier = getHandTier(code);
  const meta = TIER_META[tier] ?? TIER_META[7];
  const cards = handCodeToExampleCards(code);
  const { vs1, vs2 } = getCachedPreflopEquities(code);

  const facingRaiseBB = scenario === 'unopened' ? 1 : scenario === 'facing_open' ? 2.5 : 8.5;
  const positionDecisions = {} as HandRankingMeta['positionDecisions'];

  for (const pos of ALL_POSITIONS) {
    const rec = getPreflopRecommendation(pos, cards, facingRaiseBB, false);
    const shortZh =
      rec.action === 'raise'
        ? scenario === 'unopened'
          ? '加注开池'
          : scenario === 'facing_open'
          ? '3-Bet反加'
          : '4-Bet强攻'
        : rec.action === 'call'
        ? pos === 'BB' && scenario === 'unopened'
          ? '免费过牌'
          : '跟注防守'
        : '弃牌止损';

    positionDecisions[pos] = {
      action: rec.action,
      shortZh,
      reasonZh: rec.reasonZh,
    };
  }

  return {
    code,
    tier,
    topPercentLabel: meta.topPercent,
    tierLabelZh: meta.label,
    tierColor: meta.color,
    summaryZh: buildHandSummary(code, tier),
    tradingAnalogyZh: meta.trading,
    vs1EquityPct: vs1,
    vs2EquityPct: vs2,
    positionDecisions,
  };
}

export interface PostflopLabAnalysis {
  handCode: string;
  relativeLabelZh: string;
  relativeTier: 'monster' | 'strong' | 'medium' | 'weak' | 'air';
  boardTextureZh: string;
  outs: number;
  outCards: Card[];
  drawLabelsZh: string[];
  ruleOf24Pct: number;
  monteCarloEquityPct: number;
  effectiveEquityPct: number;
  potBeforeBetBB: number;
  betBB: number;
  potAfterBetBB: number;
  finalPotIfCallBB: number;
  requiredEquityPct: number;
  rewardToRiskLabel: string;
  callEvBB: number;
  verdict: 'plus_ev' | 'borderline' | 'minus_ev';
  verdictTitleZh: string;
  verdictDetailZh: string;
  tradingNoteZh: string;
}

export function analyzePostflopLabSpot(
  hole: [Card, Card],
  board: Card[],
  potBeforeBetBB: number,
  betBB: number,
  opponents = 1,
): PostflopLabAnalysis {
  const handCode = toHandCode(hole);
  const rel = describeRelativeHand(hole, board);
  const draws = analyzeDraws(hole, board);
  const texture = analyzeBoardTexture(board);
  const seed =
    hole[0].rank * 17 +
    hole[1].rank * 31 +
    board.reduce((s, c, idx) => s + c.rank * (idx + 7), 11);

  const monteCarloEquityPct = estimateEquityMonteCarlo(hole, board, opponents, 450, seed);
  // Show real equity for decision EV; Rule of 2&4 is displayed side-by-side so beginner learns the mental shortcut!
  const effectiveEquityPct = monteCarloEquityPct;

  const potAfterBetBB = Math.round((potBeforeBetBB + betBB) * 10) / 10;
  const finalPotIfCallBB = Math.round((potAfterBetBB + betBB) * 10) / 10;
  const potOdds = calculatePotOdds(potAfterBetBB, betBB);

  const callEvBB =
    betBB <= 0
      ? 0
      : Math.round(((effectiveEquityPct / 100) * finalPotIfCallBB - betBB) * 100) / 100;

  let verdict: PostflopLabAnalysis['verdict'] = 'minus_ev';
  let verdictTitleZh = '赔率不足 · 果断弃牌止损 (-EV)';
  let verdictDetailZh = `你的胜率 (${effectiveEquityPct}%) 低于保本门槛 (${potOdds.requiredEquityPct}%)，每次跟注平均亏 ${callEvBB} BB。`;
  let tradingNoteZh = '交易结论：胜率 × 盈亏比 < 0，属于典型负期望抄底，立刻止损！';

  if (betBB <= 0) {
    verdict = 'plus_ev';
    verdictTitleZh = '当前无需跟注（免费看牌）';
    verdictDetailZh = `当前估算胜率约 ${effectiveEquityPct}%，可直接过牌，或在牌力领先/强听牌时主动下注。`;
    tradingNoteZh = '交易结论：零成本观望或顺势主动建仓。';
  } else if (callEvBB >= 0.4) {
    verdict = 'plus_ev';
    verdictTitleZh = `长期赚钱 · 推荐跟注 (+${callEvBB} BB EV)`;
    verdictDetailZh = `你的胜率 (${effectiveEquityPct}%) 高于保本门槛 (${potOdds.requiredEquityPct}%)，重复打一万次平均每手净赚 +${callEvBB} BB！`;
    tradingNoteZh = `交易结论：盈亏比 ${potOdds.ratioLabel} 叠加 ${effectiveEquityPct}% 胜率，稳稳正期望交易！`;
  } else if (callEvBB >= -0.6) {
    verdict = 'borderline';
    verdictTitleZh = `临界边缘 (${callEvBB >= 0 ? `+${callEvBB}` : callEvBB} BB EV) · 看隐含赔率`;
    verdictDetailZh = `胜率 (${effectiveEquityPct}%) 与保本线 (${potOdds.requiredEquityPct}%) 非常接近：若成牌后对手还会付钱（隐含赔率高）可跟，面对紧手则可弃。`;
    tradingNoteZh = '交易结论：盈亏比接近保本线，需要结合后续上涨空间（隐含赔率）与对手风格定夺。';
  }

  return {
    handCode,
    relativeLabelZh: rel.labelZh,
    relativeTier: rel.tier,
    boardTextureZh: texture.labelZh,
    outs: draws.outs,
    outCards: draws.outCards,
    drawLabelsZh: draws.drawLabelsZh,
    ruleOf24Pct: draws.ruleOf24EquityPct,
    monteCarloEquityPct,
    effectiveEquityPct,
    potBeforeBetBB,
    betBB,
    potAfterBetBB,
    finalPotIfCallBB,
    requiredEquityPct: potOdds.requiredEquityPct,
    rewardToRiskLabel: potOdds.ratioLabel,
    callEvBB,
    verdict,
    verdictTitleZh,
    verdictDetailZh,
    tradingNoteZh,
  };
}

export interface ClassicMatchup {
  title: string;
  handA: string;
  handB: string;
  equityA: number;
  equityB: number;
  tagZh: string;
  lessonZh: string;
}

export const CLASSIC_MATCHUPS: ClassicMatchup[] = [
  {
    title: '大对子碾压小对子',
    handA: 'A♠ A♥',
    handB: 'K♦ K♣',
    equityA: 82,
    equityB: 18,
    tagZh: '8:2 绝对优势',
    lessonZh: '但哪怕 AA 对 KK 也有 18% 概率被反超——这就是为什么偶尔被爆冷完全正常！',
  },
  {
    title: '踢脚统治（新手头号输钱坑！）',
    handA: 'A♠ K♦',
    handB: 'A♣ 7♥',
    equityA: 74,
    equityB: 26,
    tagZh: '7:3 严重压制',
    lessonZh: '同样有 A，踢脚落后胜率直接暴跌到 26%！翻前面对加注千万别拿弱 A（A7/A8）硬跟。',
  },
  {
    title: '经典“抛硬币 (Coin Flip)”',
    handA: 'Q♠ Q♥',
    handB: 'A♦ K♣',
    equityA: 57,
    equityB: 43,
    tagZh: '接近 55 / 45',
    lessonZh: '一对打两张更大的高张（如 QQ vs AK、88 vs AK）基本接近五五开，靠位置与先手弃牌率决定胜负。',
  },
  {
    title: '大高张 vs 同花连张',
    handA: 'A♠ K♦',
    handB: '8♥ 7♥',
    equityA: 60,
    equityB: 40,
    tagZh: '6:4 弹性对决',
    lessonZh: '同花连张面对 AK 竟有近 40% 胜率！远比拿 A7o（26%）好打得多，这就是为什么高手偏爱 87s 胜过弱 A。',
  },
  {
    title: '翻牌听花 vs 顶对',
    handA: '顶对 A-K',
    handB: '同花听牌 (9补牌)',
    equityA: 65,
    equityB: 35,
    tagZh: '65 / 35',
    lessonZh: '翻牌同花听牌有 35% 胜率，只要对手下 ≤ 1/2 底池（需 25%），跟注就是稳定正 EV！',
  },
  {
    title: '顺花双抽 (15补牌) vs 顶对',
    handA: '顺花双抽',
    handB: '顶对 A-9',
    equityA: 54,
    equityB: 46,
    tagZh: '听牌反超成牌！',
    lessonZh: '15 补牌超级听牌胜率甚至反超顶对，大胆半诈唬加注施压！',
  },
];

export const GOLDEN_ODDS_CHEATSHEET = [
  { betSize: '1/4 底池', ratio: '5.0 : 1', needEq: '16.7%', example: '极便宜！连卡顺/弱对子都常够跟' },
  { betSize: '1/3 底池', ratio: '4.0 : 1', needEq: '20.0%', example: '常见试探注，同花/两头顺闭眼跟' },
  { betSize: '1/2 底池', ratio: '3.0 : 1', needEq: '25.0%', example: '翻牌听花(35%)/两头顺(32%)稳赚' },
  { betSize: '2/3 底池', ratio: '2.5 : 1', needEq: '28.6%', example: '翻牌听花可跟，转牌听花需看隐含赔率' },
  { betSize: '满池 (100%)', ratio: '2.0 : 1', needEq: '33.3%', example: '转牌纯听花(18%)/顺子(16%)果断弃！' },
];
