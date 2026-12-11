# PokerAlpha 核心数据模型与内容协议（Data Schema）

> **目的**：统一定义整个项目中**扑克引擎、术语词典、交互式学习卡片、决策微题、复盘统计与持久化**的 TypeScript 数据结构协议。开发时 `src/engine/types.ts`、`src/curriculum/`、`src/store/` 均以此文档为准，确保模块间接口清晰、交接零歧义。

---

## 1. 扑克基础类型（`src/engine/types.ts`）

```ts
export type Suit = 's' | 'h' | 'd' | 'c'; // 黑桃 ♠, 红桃 ♥, 方片 ♦, 梅花 ♣
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type Position = 'UTG' | 'MP' | 'CO' | 'BTN' | 'SB' | 'BB';
export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin';

export type HandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_a_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_a_kind'
  | 'straight_flush'
  | 'royal_flush';

export interface EvaluatedHand {
  category: HandCategory;
  score: number;              // 全局唯一可比较数值（越大越强）
  bestFive: Card[];           // 7 选 5 构成的最强 5 张牌
  labelZh: string;            // 人类可读中文，如 "顶对 · 强踢脚 (A)"
  categoryLabelZh: string;    // 如 "一对" / "同花"
}

export type AiProfileId = 'nit' | 'calling_station' | 'lag' | 'tag';

export interface SeatPlayer {
  seatIndex: number;          // 0~5，固定 0 为 Hero（玩家）
  id: string;
  name: string;
  isHero: boolean;
  position: Position;
  aiProfile?: AiProfileId;
  stack: number;              // 当前剩余筹码（单位：筹码，1BB = 2 筹码）
  currentBet: number;         // 当前街已投入筹码
  totalInvested: number;      // 本手牌累计投入筹码
  holeCards: [Card, Card] | [];
  folded: boolean;
  allIn: boolean;
  actedThisStreet: boolean;
  vpipHands: number;          // 动态统计：入池手数
  pfrHands: number;           // 动态统计：翻前加注手数
  totalHands: number;
}

export interface ActionRecord {
  id: string;
  street: Street;
  seatIndex: number;
  position: Position;
  type: ActionType;
  amount: number;             // 本次动作新增投入或目标加注额
  potAfter: number;
  timestamp: number;
}

export interface TableRules {
  smallBlind: number;         // 默认 1
  bigBlind: number;           // 默认 2
  startingStackBB: number;    // 默认 100
  ante: number;               // 默认 0，本土模式可开启（如 0.5 或 1）
  allowLimpHeavyAi: boolean;  // 本土多人平跟风格开关
}

export interface GameState {
  handId: string;
  seed: number;               // 牌序种子，保证复盘与 Rewind 一致性
  stageId?: string;           // 关联的关卡 ID（若从闯关进入）
  rules: TableRules;
  street: Street;
  dealerSeat: number;
  activeSeat: number | null;  // 当前行动者，showdown/结束时为 null
  players: SeatPlayer[];
  deckRemaining: Card[];
  board: Card[];              // 0, 3, 4, 或 5 张公共牌
  pot: number;
  currentHighestBet: number;
  minRaiseDelta: number;
  actions: ActionRecord[];
  isHandOver: boolean;
  winners?: {
    seatIndex: number;
    amountWon: number;
    handLabel: string;
  }[];
}
```

---

## 2. 术语词典与行内高亮协议（`src/curriculum/glossary.ts`）

### 2.1 数据结构
```ts
export type GlossaryCategory =
  | 'basic_rules'   // 基础规则（盲注、四条街、底池）
  | 'positions'     // 位置（UTG/BTN/SB/BB）
  | 'actions'       // 动作（Check/Raise/3-Bet/C-Bet/Limp）
  | 'math_ev'       // 数学与概率（EV/补牌Outs/底池赔率/二四法则）
  | 'strategy'      // 策略与心理（范围/控池/价值下注/河杀/Bad Beat/Tilt）
  | 'formats';      // 赛制与环境（现金局/锦标赛/Ante/Straddle）

export interface GlossaryTerm {
  id: string;               // 唯一标识，如 'ev', 'btn', 'river_suckout', '3bet'
  term: string;             // 专业简称，如 "EV (期望值)" / "河杀"
  plainLabel: string;       // 大白话模式显示词，如 "长期期望收益 (EV)" / "最后一张牌被反超 (河杀)"
  category: GlossaryCategory;
  oneLiner: string;         // 1 句话小白人话解释（≤45 字）
  tradingAnalogy: string;   // 交易员专属类比（≤50 字）
  quickExample: string;     // 1 秒牌桌实例（≤60 字）
  relatedTermIds?: string[];
}
```

### 2.2 行内标记语法
在卡片、微题、教练点评文本中，用 `{{term:<id>}}` 嵌入术语：
```ts
// 示例文案：
"哪怕你在最后一张牌遭遇{{term:river_suckout}}输掉底池，只要当时跟注是正{{term:ev}}，这就是一笔好交易。"
```
渲染器 `<RichText />` 会自动把每个标记转成可点击的带虚线下划线标签，点开即弹出 `GlossaryTerm` 气泡卡。

---

## 3. 关卡与 5 种交互式学习卡片协议（`src/curriculum/`）

### 3.1 关卡配置（`StageConfig`）
```ts
export interface StageConfig {
  id: string;                 // 如 'stage-0-1' ... 'stage-0-4', 'stage-1' ... 'stage-10'
  phase: 'onboarding' | 'core';
  order: number;              // 1 ~ 14
  code: string;               // 显示编号，如 "0.1" / "第 1 关"
  title: string;              // 如 "感觉靠不住，EV 来指路"
  subtitle: string;           // 交易映射副标题，如 "正期望交易系统 vs 单笔盈亏运气"
  estimatedMinutes: number;   // 预计耗时（5~8 分钟）
  unlockRequirements: {
    prevStageId?: string;
    minDrillAccuracy: number; // 例如 0.8 (80%)
    requiredTableHands: number; // 需在专项桌完成的实战手数（0 表示启蒙关只需卡片+微题）
  };
  tablePreset?: {             // 进入该关实战桌时的默认配置
    coachRadarDefaultOn: boolean;
    focusScenario?: 'any' | 'preflop' | 'draws' | 'flop_cbet' | 'pot_control' | 'exploit';
    aiLineup: AiProfileId[];  // 5 个 AI 座位的人格组合
    enableAnte?: boolean;
    enableLimpHeavy?: boolean;
  };
  featuredTermIds: string[];  // 本关重点引入的新术语
}
```

### 3.2 交互式学习卡片联合类型（`LessonCard`）
每张卡片都保证**一屏可读、有画面或有互动**：

```ts
export type LessonCard =
  | AnalogyCard
  | HandVisualCard
  | QuickCheckCard
  | OddsSandboxCard
  | RangeMatrixCard;

interface BaseCard {
  id: string;
  stageId: string;
  title: string;              // 简短有力标题（≤16 字）
  takeaway: string;           // 底部 1 句核心口诀（支持 {{term:...}}）
}

// 类型 1：概念 + 交易员双栏类比卡
export interface AnalogyCard extends BaseCard {
  kind: 'analogy';
  body: string;               // ≤80 字核心人话解释
  pokerSide: { label: string; desc: string };
  tradingSide: { label: string; desc: string };
}

// 类型 2：迷你牌例可视化卡（如展示发牌流程、牌型7选5高亮、位置座位图）
export interface HandVisualCard extends BaseCard {
  kind: 'hand_visual';
  body: string;
  heroCards?: Card[];
  boardCards?: Card[];
  highlightIndices?: number[]; // 高亮构成最大牌型的牌
  highlightPosition?: Position;
  caption?: string;
}

// 类型 3：边看边练的即时确认卡（答对才继续，防止走马观花）
export interface QuickCheckCard extends BaseCard {
  kind: 'quick_check';
  prompt: string;
  heroCards?: Card[];
  boardCards?: Card[];
  options: {
    id: string;
    label: string;
    isCorrect: boolean;
    feedback: string;         // 选中后立即展示的反馈（支持 {{term:...}}）
  }[];
}

// 类型 4：赔率与盈亏比滑块实验室（拖动下注额实时看胜率阈值变化）
export interface OddsSandboxCard extends BaseCard {
  kind: 'odds_sandbox';
  body: string;
  initialPot: number;         // 如 10 BB
  defaultBetRatio: number;    // 如 0.5 (半池)
  sampleOuts?: number;        // 如 9 (同花听牌)
}

// 类型 5：13×13 翻前起手牌范围互动矩阵卡
export interface RangeMatrixCard extends BaseCard {
  kind: 'range_matrix';
  body: string;
  availablePositions: Position[]; // 可切换对比的位置，如 ['UTG', 'CO', 'BTN']
  focusHands?: string[];          // 重点高亮展示的手牌格，如 ['AKs', 'AJo', '77']
}
```

---

## 4. 高频决策微题协议（`SpotDrill`）

```ts
export type DrillOptionAction = 'fold' | 'check' | 'call' | 'raise_small' | 'raise_medium' | 'raise_large' | 'allin';

export interface SpotDrill {
  id: string;
  stageId: string;
  category: 'rules' | 'hand_rank' | 'preflop' | 'position' | 'odds' | 'flop' | 'pot_control' | 'exploit';
  difficulty: 1 | 2 | 3;
  // 冻结的牌桌上下文
  scenarioTitle: string;       // 如 "按钮位面对前位加注"
  heroPosition: Position;
  heroCards: [Card, Card];
  board: Card[];               // 翻前为空数组
  potBB: number;
  toCallBB: number;            // 0 表示可过牌
  effectiveStackBB: number;
  villainSummary: string;      // 如 "UTG 位紧弱玩家率先加注到 2.5BB"
  villainProfile?: AiProfileId;
  // 决策选项与 EV 评估
  options: {
    id: string;
    action: DrillOptionAction;
    label: string;             // 如 "弃牌 (Fold)" / "3-Bet 加注到 8BB"
    grade: 'optimal' | 'acceptable' | 'mistake';
    evDiffBB: number;          // 最佳为 0，错误为负数，如 -1.6
    explanation: string;       // 人话解释（支持 {{term:...}}）
    tradingTip: string;        // 一句话交易类比
  }[];
}
```

---

## 5. 教练诊断、Rewind 快照与交易员复盘模型

```ts
export type LeakDimension =
  | 'preflop_discipline'  // 翻前选牌纪律
  | 'position_awareness'  // 位置意识
  | 'odds_math'           // 赔率与数学
  | 'postflop_value'      // 翻后价值与 C-Bet
  | 'pot_control'         // 控池与止损
  | 'opponent_exploit';   // 对手针对性剥削

export interface DecisionEvaluation {
  snapshotIndex: number;      // 对应 heroDecisionSnapshots 的索引（供一键 Rewind）
  street: Street;
  heroAction: ActionType;
  heroAmountBB: number;
  recommendedAction: ActionType;
  recommendedSizingBB?: number;
  grade: 'optimal' | 'acceptable' | 'mistake' | 'blunder';
  evDiffBB: number;           // <= 0，0 代表最佳决策
  dimension: LeakDimension;
  explanation: string;        // 大白话点评（支持 {{term:...}}）
  tradingAnalogy: string;
}

export interface HandReviewRecord {
  handId: string;
  timestamp: number;
  stageId?: string;
  heroPosition: Position;
  heroCards: [Card, Card];
  finalBoard: Card[];
  actualNetBB: number;        // 实际筹码盈亏（绿线增量）
  expectedEvBB: number;       // 理论 EV 盈亏（蓝线增量）
  totalEvLossBB: number;      // 本手所有决策累计 EV 损失（负数或 0）
  isLuckyWin: boolean;        // 是否属于“决策负EV但靠运气赢牌”的危险手牌
  isBadBeat: boolean;         // 是否属于“正确决策却被爆冷/河杀”
  evaluations: DecisionEvaluation[];
  // 轻量保存决策点快照，支持从错题本随时拉起 Rewind 重打
  decisionSnapshots: GameState[];
  rewoundAndFixed: boolean;   // 用户是否已通过时光倒流重打修正
}

export interface UserProgressState {
  onboardingCompleted: boolean;
  plainLanguageMode: boolean;     // 默认 true（大白话 + 术语双语）
  coachRadarEnabled: boolean;     // 默认 true（牌桌训练轮）
  displayUnit: 'bb' | 'chips';    // 默认 'bb'
  streakDays: number;
  lastActiveDate: string;         // YYYY-MM-DD
  stageProgress: Record<string, {
    cardsCompleted: boolean;
    completedCardIds: string[];
    bestDrillAccuracy: number;    // 0 ~ 1
    tableHandsPlayed: number;
    unlocked: boolean;
    mastered: boolean;
  }>;
  dailyGoal: {
    date: string;
    drillsDone: number;           // 目标 5 题
    handsDone: number;            // 目标 15 手
    reviewsDone: number;          // 目标 1 次错题复盘
  };
}
```

---

## 6. 本地存储键规划

| 存储介质 | Key | 用途 | 预估体积 |
| :--- | :--- | :--- | :--- |
| `localStorage` | `pokeralpha_user_v1` | `UserProgressState`（进度、打卡、偏好设置） | < 20 KB |
| `IndexedDB` | `pokeralpha_hands_v1` | 最近 500 条 `HandReviewRecord`（含双曲线点位与错题快照） | ~2~5 MB |
| `IndexedDB` | `pokeralpha_leaks_v1` | 6 大维度的累计正确数/失误数统计 | < 10 KB |

- 所有持久化数据均附带 `schemaVersion: 1`，后续升级数据结构时通过迁移函数平滑升级，且提供 **JSON 导出/导入** 功能，方便用户跨设备备份。
