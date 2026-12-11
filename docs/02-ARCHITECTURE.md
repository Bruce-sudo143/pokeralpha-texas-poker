# PokerAlpha 技术架构与工程规范文档

> **适用对象**：后续参与开发、维护、扩展课程或优化 AI 的所有工程师与 AI 协作者。  
> **核心原则**：**领域逻辑（德扑规则/数学/AI/教练）与 UI 完全解耦**，纯 TypeScript 编写核心引擎并 100% 单元测试覆盖，前端仅做状态订阅与移动端交互呈现。

---

## 1. 技术选型（方案 A：Web 优先 + Capacitor 原生安卓封装）

| 层级 | 技术栈 | 选型理由 |
| :--- | :--- | :--- |
| **构建与语言** | `Vite 6` + `React 19` + `TypeScript 5` (strict) | 启动极快、强类型保障扑克引擎与数据协议零低级 Bug |
| **样式与动效** | `Tailwind CSS v4` + `Framer Motion` (轻量动效) | 快速还原深色交易终端 + 高级德扑牌桌质感，发牌/筹码动画流畅 |
| **状态与持久化** | `Zustand` + `IndexedDB` (`idb-keyval`) / `LocalStorage` | 轻量无样板代码；牌谱历史与统计曲线全离线持久化 |
| **数据可视化** | 自定义轻量 `SVG` / `Recharts` | 绘制“实际筹码绿线 vs 理论 EV 蓝线”双曲线与能力雷达图 |
| **单元测试** | `Vitest` | 专门保障牌力评估、边池结算、底池赔率、补牌计算的 100% 准确性 |
| **移动端打包** | `Capacitor 6` (`@capacitor/android`) + `vite-plugin-pwa` | 一套代码产出标准 Android `.apk`（支持原生震动反馈/安全区），同时提供 PWA 让安卓手机浏览器秒开体验 |

---

## 2. 项目目录结构规范

```text
texas-poker/
├── docs/                          # 项目文档（本目录）
│   ├── 01-PRD.md                  # 产品需求与 14 关完整课程大纲
│   ├── 02-ARCHITECTURE.md         # 技术架构与工程规范
│   ├── 03-DATA-SCHEMA.md          # 核心数据结构与内容协议
│   └── 04-ROADMAP.md              # 分阶段开发计划与验收标准
├── src/
│   ├── engine/                    # 【纯 TS 核心】德州扑克规则与数学引擎（零 React 依赖）
│   │   ├── types.ts               # 牌面、动作、座位、牌局状态类型
│   │   ├── deck.ts                # 洗牌、发牌、定点发牌（支持听牌/专项场景）
│   │   ├── evaluator.ts           # 7 选 5 牌力评估器（含精确平分/踢脚比较）
│   │   ├── odds.ts                # 补牌(Outs)识别、二四法则、蒙特卡洛胜率、底池赔率计算
│   │   ├── pots.ts                # 主池与多边池（Side Pot）精确结算算法
│   │   ├── preflopRanges.ts       # 6-Max 100BB 翻前 169 手牌范围矩阵（Open/Call/3-Bet）
│   │   └── gameMachine.ts         # 不可变牌局状态机（支持快照与任意步 Rewind）
│   ├── ai/                        # 【纯 TS 核心】多风格 AI 对手引擎
│   │   ├── profiles.ts            # 4 类对手人格参数（岩石/跟注站/松凶/均衡）
│   │   └── decision.ts            # 基于位置、牌力、底池赔率、人格参数的 AI 决策器
│   ├── coach/                     # 【纯 TS 核心】教练雷达、EV 诊断与漏水分析
│   │   ├── radar.ts               # 实时生成桌面辅助信息（赔率、牌力标签、建议动作）
│   │   ├── advisor.ts             # 单步决策 EV 评分、大白话解析与交易类比生成器
│   │   ├── handAnalyzer.ts        # 整手牌复盘：识别大失误与“侥幸盈利（负EV赢牌）”
│   │   └── leakFinder.ts          # 六维能力统计与最大漏水点（Leak）诊断
│   ├── curriculum/                # 【内容数据层】结构化教学内容（与代码解耦，易扩展）
│   │   ├── glossary.ts            # 术语词典库（支持行内 {{term:id}} 点击气泡解释）
│   │   ├── stages.ts              # 14 关元数据、解锁条件与实战配置
│   │   ├── cards/                 # 各关卡交互式学习卡片数据（stage-0-1.ts ... stage-10.ts）
│   │   └── drills/                # 各关卡高频决策微题数据（Spot Drills）
│   ├── store/                     # Zustand 全局状态管理与本地持久化
│   │   ├── useUserStore.ts        # 关卡进度、打卡、大白话/专业术语模式、设置项
│   │   ├── useTableStore.ts       # 牌桌实时状态、快照栈（Rewind）、AI 节奏调度
│   │   └── useStatsStore.ts       # 历史手牌、实际盈亏 vs EV 双曲线数据、错题本
│   ├── components/                # 通用与业务 UI 组件
│   │   ├── common/                # RichText（自动渲染术语气泡）、PlayingCard、BottomNav
│   │   ├── learn/                 # 5 种交互卡片渲染器、翻前 13×13 矩阵、赔率滑块实验室
│   │   ├── drill/                 # Spot Drill 微题卡片与即时 EV 反馈抽屉
│   │   ├── table/                 # 竖屏 6-Max 牌桌、座位、下注控制栏、教练雷达浮层、Rewind 弹窗
│   │   └── review/                # 双曲线图（Actual vs EV）、能力雷达、手牌逐街回放器
│   ├── pages/                     # 4 大主页面 + 沉浸式子页面
│   │   ├── HomePage.tsx           # 今日训练首页
│   │   ├── LearnMapPage.tsx       # 14 关闯关地图
│   │   ├── LessonFlowPage.tsx     # 关卡内学习流（卡片 → 微题 → 跳转专项桌）
│   │   ├── TablePage.tsx          # 实战与专项训练牌桌
│   │   ├── ReviewPage.tsx         # 交易员复盘台与错题本
│   │   └── GlossaryPage.tsx       # 扑克黑话速查表
│   ├── App.tsx
│   └── main.tsx
├── tests/                         # Vitest 单元测试（镜像 src/engine, ai, coach）
├── android/                       # Capacitor 生成的原生 Android Gradle 工程
├── capacitor.config.ts
├── vite.config.ts
└── package.json
```

---

## 3. 核心子系统架构设计

### 3.1 不可变牌局状态机与「时光倒流（Rewind）」机制
为了 100% 稳定支持**整手牌回放**与**任意一步时光倒流重打**，`src/engine/gameMachine.ts` 采用**纯函数 + 不可变快照**设计：

```mermaid
flowchart LR
    S0["Snapshot 0 (发手牌)"] -->|Action: UTG Raise 2.5BB| S1["Snapshot 1"]
    S1 -->|Action: Hero 决策点 A| S2["Snapshot 2"]
    S2 -->|发 Flop + AI Bet| S3["Snapshot 3 (Hero 决策点 B)"]
    S3 -->|Action: Hero 失误 Call| S4["Snapshot 4 (手牌结束)"]
    S4 -.->|"点击 Rewind 回到决策点 B"| S3
```

- **设计要点**：
  - 每一手牌开局时即通过可复现种子（Seed）确定整副牌序（52 张），确保 Rewind 重打时，除非用户选择“重新发牌”，否则对手手牌与未发出的公共牌一致，能真实对比不同决策的走向（同时教练提示：“重打看的是决策 EV，而非偷看底牌结果”）；
  - 每次轮到 Hero（玩家）决策前，自动将当前完整的 `GameState` 压入 `heroDecisionSnapshots[]`；
  - 执行 Rewind 时，直接将 `TableStore` 状态回滚到目标快照，并标记 `isRewindPractice = true`（重打练习不重复污染正式战绩曲线，但会记录“已纠错”状态）。

### 3.2 7 选 5 牌力评估与数学计算引擎（`src/engine/`）
- **`evaluator.ts`**：
  - 输入 5～7 张牌，遍历 $\binom{7}{5}=21$ 种 5 张组合，计算唯一可比整型评分（`rankCategory * 16^5 + tiebreakers`），严格支持 A-2-3-4-5 最小顺子（Wheel）、平局分池（Split Pot）和踢脚对比；
  - 返回人类可读的中文牌型描述（如 `"顶对 · 强踢脚 (A)"`、`"两对 (K 和 9)"`、`"坚果同花"`），直接供给教练雷达和零基础牌型训练。
- **`odds.ts`**：
  - **听牌与补牌（Outs）精确识别**：自动检测同花听牌（9 Outs）、两头顺听牌（8 Outs）、卡顺听牌（4 Outs）、顺花双抽（12~15 Outs）、超牌/后门听牌，并自动去重（如同时补顺又补花不重复计数）；
  - **二四法则速算**：Flop `outs * 4`（超过 8 outs 时附带微调提示），Turn `outs * 2`；
  - **快速蒙特卡洛胜率估算**：在纯前端 Web 线程中跑 400～800 次随机发牌（耗时 `< 8ms`），用于计算对抗范围的实时 Equity，支撑 EV 评分与蓝线计算。
- **`pots.ts`**：
  - 完整处理多人全下（All-in）产生的主池与多个边池（Side Pots），保证筹码守恒（每手牌结束后全桌总筹码误差严格为 0）。

### 3.3 多性格 AI 对手系统（`src/ai/`）
避免 AI 像死板随机数，参考黑桃大师的实战对手分类，内置 **4 种可识别性格**：

| AI 人格 | 英文/标识 | 典型行为特征 | 玩家应学会的剥削方式 |
| :--- | :--- | :--- | :--- |
| **紧弱岩石** | `NIT` | 翻前极紧（只打前 14% 强牌），翻后没中牌就弃牌，加注代表超强牌 | 多偷它的盲注；它反加注时果断尊重弃牌 |
| **跟注站** | `CALLING_STATION` | 爱平跟（Limp）、什么听牌底对都跟到底，很少主动加注 | **绝不轻易诈唬**，拿到中强牌就打足价值（薄价值） |
| **松凶疯狗** | `LAG` | 入池很宽、高频 3-Bet、高频持续下注和诈唬，施压极强 | 收紧范围设陷阱、用中等抓诈唬牌（Bluff Catcher）冷静跟注 |
| **均衡鲨鱼** | `TAG` | 按位置标准开池、价值与半诈唬配比合理、会看赔率 | 拼基本功与位置优势，避免无谓送筹码 |

- 每个 AI 座位在「教练模式」下可显示性格标签（如“跟注站”），在「盲测模式」下隐藏标签，改为展示动态统计 HUD（`VPIP 入池率` / `PFR 翻前加注率`，同样附带点击解释气泡），让玩家像真实打牌一样读出对手类型。

### 3.4 教练引擎与「交易员双曲线」（`src/coach/`）
- **单步动作评估（`advisor.ts`）**：
  - **翻前**：基于位置 + 面对行动（未开池 / 面对 Open / 面对 Limp / 面对 3-Bet）查表 `preflopRanges.ts`（169 手牌矩阵），给出推荐动作及 EV 偏差估算；
  - **翻后**：综合当前牌力分级（坚果/强成牌/中等摊牌牌/强听牌/弱听牌/空气）、牌面干湿、底池赔率 vs 估算胜率、对手风格，给出动作评级（`optimal` / `acceptable` / `mistake` / `blunder`）和预计 `evDiffBB`；
- **实际盈亏绿线 vs 理论 EV 蓝线**：
  - **绿线（Actual BB）**：本手牌最终净赢/净输的大盲数；
  - **蓝线（Expected EV BB）**：当全下提前摊牌时按 `Equity * Pot - Invested` 计算（All-in EV），非全下牌局则叠加各街决策的 `evDiffBB` 偏差模型，清晰揭示玩家是在**靠实力赚钱**还是**靠运气硬扛**；
- **“侥幸盈利”检测**：当 `actualNetBB > 3` 但本手累计 `decisionEvLossBB <= -1.5` 时，触发专属提醒：*“这手牌你靠运气赢了，但决策亏了 -X BB（相当于重仓扛单侥幸回本），强烈建议复盘！”*

### 3.5 行内术语气泡渲染协议（`RichText`）
为了让全站所有文案（卡片、微题、教练点评、复盘）无缝支持小白“点击即懂”，统一使用极简标记语法：
- 在任意中文文本中写：`当你处于{{term:btn}}时，拥有最大的信息优势，可以更宽地去偷盲。`
- `<RichText text={...} />` 组件自动解析 `{{term:id}}`：
  - 根据全局 `plainLanguageMode`（大白话双语开关）决定显示文本：
    - 开启时：`最后行动位 (BTN)`
    - 关闭时：`按钮位 BTN`
  - 点击即打开全局轻量 `GlossaryPopover`，从 `src/curriculum/glossary.ts` 渲染人话解释 + 交易类比 + 1 秒牌例，零硬编码重复。

---

## 4. Android 打包与开发工作流

### 4.1 本地开发与浏览器移动端调试
```bash
npm install
npm run dev       # 启动 Vite 本地预览（建议浏览器开启手机竖屏 390×844 仿真）
npm run test      # 运行 Vitest 核心引擎与数学库单元测试
npm run build     # 生成生产静态包 dist/
```

### 4.2 Capacitor 安卓工程同步与 APK 构建
```bash
npx cap add android           # 首次初始化 android/ 原生工程
npm run build && npx cap sync android
```
- **本地有 Android Studio / JDK 17 + Android SDK 时**：
  ```bash
  cd android && ./gradlew assembleDebug
  # 输出路径: android/app/build/outputs/apk/debug/app-debug.apk
  ```
- **本地未装 Android SDK 时（如当前开发机）**：
  - 仓库提供 `.github/workflows/build-android-apk.yml`，推送代码后由 GitHub Actions 自动使用标准 Android 构建镜像产出可下载的 `.apk` 安装包；
  - 同时通过 `vite-plugin-pwa`，局域网/部署访问 URL 即可直接在安卓 Chrome 点击“添加到主屏幕”，以全屏原生观感提前上手使用。

---

## 5. 工程质量与防跑偏约束

1. **引擎零 UI 依赖**：`src/engine/`、`src/ai/`、`src/coach/` 中严禁 `import React` 或任何 DOM API，保证可独立单测与未来跨端复用。
2. **数据与代码分离**：所有关卡卡片、微题、术语均存放于 `src/curriculum/` 的 TypeScript 强类型数据文件中，新增/微调题目无需改写引擎逻辑。
3. **强制测试门禁**：每次修改 `evaluator.ts`、`pots.ts`、`odds.ts`、`gameMachine.ts`，必须保证 `npm run test` 全绿，且包含筹码守恒、平分底池、A-5 顺子、多边池全下等边界用例。
4. **移动端体验硬约束**：所有界面以 `390×844` 竖屏为基准设计，外层容器在桌面端居中限宽 `max-w-[430px]` 模拟手机屏幕，确保布局在安卓真机上绝不溢出或遮挡按钮。
