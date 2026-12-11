import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Grid3X3,
  BookMarked,
  Zap,
  CheckCircle2,
  XCircle,
  Sparkles,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { Card, Position, Rank, RANK_LABEL, Suit, SUIT_SYMBOL, cardKey, parseCards } from '../engine/types';
import { getPreflopRecommendation, matrixCellCode } from '../engine/preflopRanges';
import {
  ALL_POSITIONS,
  CLASSIC_MATCHUPS,
  GOLDEN_ODDS_CHEATSHEET,
  PreflopScenario,
  analyzePostflopLabSpot,
  getHandRankingMeta,
  handCodeToExampleCards,
} from '../engine/handLab';
import { PlayingCard } from '../components/common/PlayingCard';

type LabSubTab = 'preflop' | 'odds' | 'cheatsheet';

const SCENARIO_OPTIONS: { id: PreflopScenario; label: string; facingBB: number }[] = [
  { id: 'unopened', label: '无人加注 (Open)', facingBB: 1 },
  { id: 'facing_open', label: '面对加注 (2.5BB)', facingBB: 2.5 },
  { id: 'facing_3bet', label: '面对 3-Bet', facingBB: 8.5 },
];

const SUITS: Suit[] = ['s', 'h', 'd', 'c'];
const RANKS_DESC: Rank[] = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

const ODDS_PRESETS: {
  label: string;
  hole: string[];
  board: string[];
  pot: number;
  bet: number;
}[] = [
  { label: '翻牌同花听牌(9补)', hole: ['As', 'Ts'], board: ['Ks', '6s', '2d'], pot: 10, bet: 5 },
  { label: '翻牌两头顺(8补)', hole: ['9h', '8d'], board: ['7c', '6s', '2h'], pot: 10, bet: 5 },
  { label: '转牌卡顺(4补)', hole: ['Kh', 'Qd'], board: ['Jc', '9s', '2h', '4d'], pot: 12, bet: 12 },
  { label: '顺花双抽(15补)', hole: ['Js', 'Ts'], board: ['9s', '8s', '2d'], pot: 10, bet: 8 },
  { label: '顶对强踢脚', hole: ['As', 'Kd'], board: ['Ah', '8c', '3d'], pot: 10, bet: 5 },
];

function pickRandomFlashSpot(): { code: string; pos: Position; scenario: PreflopScenario } {
  const r = Math.floor(Math.random() * 13);
  const c = Math.floor(Math.random() * 13);
  const code = matrixCellCode(r, c);
  const pos = ALL_POSITIONS[Math.floor(Math.random() * 5)]; // UTG..SB (BB unopened is free check)
  const scenario: PreflopScenario = Math.random() < 0.65 ? 'unopened' : 'facing_open';
  return { code, pos, scenario };
}

export const LabPage: React.FC = () => {
  const [subTab, setSubTab] = useState<LabSubTab>('preflop');

  // --- SubTab 1: Preflop Range & Position Explorer ---
  const [scenario, setScenario] = useState<PreflopScenario>('unopened');
  const [selectedPos, setSelectedPos] = useState<Position>('BTN');
  const [selectedCode, setSelectedCode] = useState<string>('AJo');
  const [flashMode, setFlashMode] = useState(false);
  const [flashSpot, setFlashSpot] = useState(() => pickRandomFlashSpot());
  const [flashAnswer, setFlashAnswer] = useState<'play' | 'fold' | null>(null);
  const [flashStreak, setFlashStreak] = useState(0);

  const selectedMeta = useMemo(
    () => getHandRankingMeta(selectedCode, scenario),
    [selectedCode, scenario],
  );
  const selectedExampleCards = useMemo(
    () => handCodeToExampleCards(selectedCode),
    [selectedCode],
  );

  // --- SubTab 2: Postflop Equity & Pot Odds Calculator ---
  const [holeCards, setHoleCards] = useState<[Card, Card]>(
    parseCards(['As', 'Ts']) as [Card, Card],
  );
  const [boardCards, setBoardCards] = useState<Card[]>(parseCards(['Ks', '6s', '2d']));
  const [potBeforeBet, setPotBeforeBet] = useState<number>(10);
  const [betAmount, setBetAmount] = useState<number>(5);
  const [pickingSlot, setPickingSlot] = useState<null | { target: 'hole' | 'board'; index: number }>(
    null,
  );

  const usedCardKeys = useMemo(
    () => new Set([...holeCards, ...boardCards].map(cardKey)),
    [holeCards, boardCards],
  );

  const postflopAnalysis = useMemo(
    () => analyzePostflopLabSpot(holeCards, boardCards, potBeforeBet, betAmount, 1),
    [holeCards, boardCards, potBeforeBet, betAmount],
  );

  const handlePickCard = (card: Card) => {
    if (!pickingSlot) return;
    if (usedCardKeys.has(cardKey(card))) return;
    if (pickingSlot.target === 'hole') {
      const next: [Card, Card] = [...holeCards] as [Card, Card];
      next[pickingSlot.index] = card;
      setHoleCards(next);
    } else {
      const next = [...boardCards];
      if (pickingSlot.index < next.length) {
        next[pickingSlot.index] = card;
      } else if (next.length < 5) {
        next.push(card);
      }
      setBoardCards(next);
    }
    setPickingSlot(null);
  };

  const applyPreset = (p: (typeof ODDS_PRESETS)[number]) => {
    setHoleCards(parseCards(p.hole) as [Card, Card]);
    setBoardCards(parseCards(p.board));
    setPotBeforeBet(p.pot);
    setBetAmount(p.bet);
    setPickingSlot(null);
  };

  const flashMeta = useMemo(
    () => getHandRankingMeta(flashSpot.code, flashSpot.scenario),
    [flashSpot],
  );
  const flashDecision = flashMeta.positionDecisions[flashSpot.pos];
  const flashShouldPlay = flashDecision.action !== 'fold';

  return (
    <div className="p-4 pb-8 space-y-4">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-black text-white">手牌与算力实验室</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          彻底搞懂「什么牌能打」「胜率怎么看」「赔率怎么算」
        </p>
      </div>

      {/* 3 Sub-Module Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-900 border border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('preflop')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition ${
            subTab === 'preflop'
              ? 'bg-emerald-500 text-slate-950 shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          起手牌选牌
        </button>
        <button
          type="button"
          onClick={() => setSubTab('odds')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition ${
            subTab === 'odds'
              ? 'bg-sky-400 text-slate-950 shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          胜率/赔率
        </button>
        <button
          type="button"
          onClick={() => setSubTab('cheatsheet')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition ${
            subTab === 'cheatsheet'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookMarked className="w-3.5 h-3.5" />
          速查天梯
        </button>
      </div>

      {/* ================= SUBTAB 1: PREFLOP RANGE & POSITION EXPLORER ================= */}
      {subTab === 'preflop' && (
        <div className="space-y-3.5">
          {/* Toggle Explorer vs 10s Flash Drill */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#111827] border border-slate-800 px-3 py-2">
            <span className="text-xs text-slate-300 font-semibold">
              {flashMode ? '⚡ 10秒起手牌快刷模式' : '🔍 169 手牌全位置透视'}
            </span>
            <button
              type="button"
              onClick={() => {
                setFlashMode((v) => !v);
                setFlashAnswer(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition ${
                flashMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200'
                  : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
              }`}
            >
              <Zap className="w-3 h-3" />
              {flashMode ? '回到热力图' : '切到快刷训练'}
            </button>
          </div>

          {flashMode ? (
            /* ---- 10s Flash Drill Mode ---- */
            <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-4 animate-deal">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  场景：
                  <span className="text-sky-300 font-bold">
                    {flashSpot.scenario === 'unopened' ? '前面无人加注' : '前面有人加注 2.5BB'}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono font-bold">
                  连对 {flashStreak} 题
                </span>
              </div>

              <div className="rounded-2xl poker-felt border border-emerald-800 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-emerald-200/80">你的位置</div>
                  <div className="text-2xl font-black text-amber-300 mt-0.5">{flashSpot.pos}</div>
                  <div className="text-xs text-white/80 font-mono mt-1">
                    {flashSpot.code} · {flashMeta.topPercentLabel}
                  </div>
                </div>
                <div className="flex gap-2">
                  {handCodeToExampleCards(flashSpot.code).map((c, idx) => (
                    <PlayingCard key={idx} card={c} size="lg" />
                  ))}
                </div>
              </div>

              {!flashAnswer ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFlashAnswer('fold');
                      setFlashStreak((s) => (!flashShouldPlay ? s + 1 : 0));
                    }}
                    className="py-3.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 font-black text-sm active:scale-95 transition"
                  >
                    不能打 · 弃牌
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlashAnswer('play');
                      setFlashStreak((s) => (flashShouldPlay ? s + 1 : 0));
                    }}
                    className="py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm active:scale-95 transition"
                  >
                    能打 · {flashSpot.scenario === 'unopened' ? '加注开池' : '跟注/反加'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 animate-deal">
                  {((flashAnswer === 'play' && flashShouldPlay) ||
                    (flashAnswer === 'fold' && !flashShouldPlay)) ? (
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      判断准确！推荐：{flashDecision.shortZh}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                      <XCircle className="w-5 h-5" />
                      判断反啦！这手牌在 {flashSpot.pos} 推荐：{flashDecision.shortZh}
                    </div>
                  )}
                  <p className="text-xs text-slate-200 leading-relaxed bg-slate-900 rounded-xl p-3 border border-slate-800">
                    {flashDecision.reasonZh}（单挑胜率约 {flashMeta.vs1EquityPct}%）
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFlashSpot(pickRandomFlashSpot());
                      setFlashAnswer(null);
                    }}
                    className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm"
                  >
                    下一手随机测验
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* ---- Interactive 13x13 Heatmap & Position Comparison ---- */
            <>
              {/* Scenario Picker */}
              <div className="flex gap-1.5">
                {SCENARIO_OPTIONS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setScenario(sc.id)}
                    className={`flex-1 py-1.5 px-1 rounded-xl text-[11px] font-bold border transition ${
                      scenario === sc.id
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#111827] border-slate-800 text-slate-400'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              {/* 6 Position Selector */}
              <div className="grid grid-cols-6 gap-1">
                {ALL_POSITIONS.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setSelectedPos(pos)}
                    className={`py-1.5 rounded-xl text-xs font-black border transition ${
                      selectedPos === pos
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
                        : 'bg-[#111827] text-slate-300 border-slate-800'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>

              {/* 13x13 Interactive Grid */}
              <div className="rounded-2xl bg-[#111827] border border-slate-800 p-2.5 space-y-2">
                <div className="grid grid-cols-13 gap-[2px]">
                  {Array.from({ length: 13 }, (_, r) =>
                    Array.from({ length: 13 }, (_, c) => {
                      const code = matrixCellCode(r, c);
                      const facingBB =
                        SCENARIO_OPTIONS.find((s) => s.id === scenario)?.facingBB ?? 1;
                      const rec = getPreflopRecommendation(
                        selectedPos,
                        handCodeToExampleCards(code),
                        facingBB,
                        false,
                      );
                      const isSel = selectedCode === code;
                      const colorCls =
                        rec.action === 'raise'
                          ? 'bg-emerald-500/85 text-slate-950'
                          : rec.action === 'call'
                          ? 'bg-sky-500/80 text-slate-950'
                          : 'bg-slate-800/85 text-slate-500';
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setSelectedCode(code)}
                          className={`aspect-square flex items-center justify-center rounded-[3px] text-[7.5px] font-mono font-bold transition ${colorCls} ${
                            isSel ? 'ring-2 ring-amber-300 scale-110 z-10' : ''
                          }`}
                        >
                          {code.length === 2 ? code : code.slice(0, 2)}
                        </button>
                      );
                    }),
                  )}
                </div>

                {/* Legend */}
                <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                      加注进攻
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" />
                      跟注防守
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-700 inline-block" />
                      弃牌止损
                    </span>
                  </div>
                  <span>右上同花(s) · 左下杂牌(o)</span>
                </div>
              </div>

              {/* Selected Hand Deep Card */}
              <div className="rounded-2xl bg-[#111827] border border-slate-700/90 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex gap-1">
                      <PlayingCard card={selectedExampleCards[0]} size="sm" />
                      <PlayingCard card={selectedExampleCards[1]} size="sm" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-lg font-black text-white font-mono">
                          {selectedCode}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${selectedMeta.tierColor}`}
                        >
                          {selectedMeta.tierLabelZh}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        牌力排位：{selectedMeta.topPercentLabel} · 当前在{' '}
                        <span className="text-amber-300 font-bold">{selectedPos}</span>：
                        <span className="text-white font-bold">
                          {selectedMeta.positionDecisions[selectedPos].shortZh}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Preflop Equity Bars */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">单挑随机对手胜率</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {selectedMeta.vs1EquityPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 rounded-full"
                        style={{ width: `${selectedMeta.vs1EquityPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">3人底池胜率</span>
                      <span className="font-mono font-bold text-sky-300">
                        {selectedMeta.vs2EquityPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${selectedMeta.vs2EquityPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* All 6 Positions Side-by-Side Comparison */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">
                    同一手 {selectedCode} 在 6 个位置分别怎么打：
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {ALL_POSITIONS.map((pos) => {
                      const d = selectedMeta.positionDecisions[pos];
                      const badgeCls =
                        d.action === 'raise'
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                          : d.action === 'call'
                          ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-500';
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setSelectedPos(pos)}
                          className={`rounded-lg py-1.5 px-0.5 border text-center transition ${badgeCls} ${
                            selectedPos === pos ? 'ring-1 ring-amber-300' : ''
                          }`}
                        >
                          <div className="text-[10px] font-black">{pos}</div>
                          <div className="text-[9px] mt-0.5 leading-tight">
                            {d.action === 'raise' ? '加注' : d.action === 'call' ? '跟/过' : '弃牌'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{selectedMeta.summaryZh}</p>
                <div className="flex items-start gap-1.5 text-[11px] text-sky-200 bg-sky-950/35 border border-sky-500/20 rounded-xl p-2.5">
                  <TrendingUp className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span>{selectedMeta.tradingAnalogyZh}</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ================= SUBTAB 2: VISUAL EQUITY & POT ODDS CALCULATOR ================= */}
      {subTab === 'odds' && (
        <div className="space-y-3.5">
          {/* Quick Presets */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {ODDS_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-[11px] font-semibold text-sky-300 hover:border-sky-400"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Card Selection Slots */}
          <div className="rounded-2xl poker-felt border border-emerald-800/80 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] text-emerald-200/80 mb-1">点击可换牌 · 你的手牌</div>
                <div className="flex gap-1.5">
                  {holeCards.map((c, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPickingSlot({ target: 'hole', index: idx })}
                      className={`rounded-lg transition ${
                        pickingSlot?.target === 'hole' && pickingSlot.index === idx
                          ? 'ring-2 ring-amber-400 scale-105'
                          : ''
                      }`}
                    >
                      <PlayingCard card={c} size="sm" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 flex flex-col items-end">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] text-emerald-200/80">
                    公共牌 ({boardCards.length}/5)
                  </span>
                  {boardCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBoardCards((b) => b.slice(0, -1))}
                      className="text-[10px] text-amber-300 flex items-center gap-0.5"
                    >
                      <RotateCcw className="w-2.5 h-2.5" /> 减一张
                    </button>
                  )}
                </div>
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const card = boardCards[idx];
                    const isActive =
                      pickingSlot?.target === 'board' && pickingSlot.index === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPickingSlot({ target: 'board', index: idx })}
                        className={`rounded-md transition ${
                          isActive ? 'ring-2 ring-amber-400 scale-105' : ''
                        }`}
                      >
                        {card ? (
                          <PlayingCard card={card} size="xs" />
                        ) : (
                          <div className="w-7 h-10 rounded-[5px] border border-dashed border-emerald-300/35 bg-black/20 flex items-center justify-center text-emerald-300/60 text-xs font-bold">
                            +
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Inline Compact 52-Card Picker when a slot is selected */}
            {pickingSlot && (
              <div className="rounded-xl bg-slate-950/95 border border-slate-700 p-2.5 space-y-1.5 animate-deal">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-amber-300 font-bold">
                    选择{pickingSlot.target === 'hole' ? `手牌 #${pickingSlot.index + 1}` : `公共牌 #${pickingSlot.index + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickingSlot(null)}
                    className="text-slate-400"
                  >
                    取消
                  </button>
                </div>
                {SUITS.map((suit) => (
                  <div key={suit} className="grid grid-cols-13 gap-[2px]">
                    {RANKS_DESC.map((rank) => {
                      const c: Card = { rank, suit };
                      const taken = usedCardKeys.has(cardKey(c));
                      const suitClr =
                        suit === 'h'
                          ? 'text-rose-400'
                          : suit === 'd'
                          ? 'text-sky-400'
                          : suit === 'c'
                          ? 'text-emerald-400'
                          : 'text-slate-200';
                      return (
                        <button
                          key={`${rank}${suit}`}
                          type="button"
                          disabled={taken}
                          onClick={() => handlePickCard(c)}
                          className={`py-1 rounded text-[9px] font-mono font-bold border ${
                            taken
                              ? 'bg-slate-900 border-slate-900 text-slate-700'
                              : `bg-slate-800 border-slate-700 hover:border-amber-400 ${suitClr}`
                          }`}
                        >
                          {RANK_LABEL[rank]}
                          {SUIT_SYMBOL[suit]}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Pot & Opponent Bet Sliders */}
            <div className="rounded-xl bg-black/35 p-3 space-y-2.5 text-xs">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">对手下注前的底池</span>
                  <span className="font-mono font-bold text-white">{potBeforeBet} BB</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={50}
                  step={1}
                  value={potBeforeBet}
                  onChange={(e) => setPotBeforeBet(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">对手下注额（你需要跟注的成本）</span>
                  <span className="font-mono font-bold text-amber-300">{betAmount} BB</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(30, potBeforeBet * 2)}
                  step={0.5}
                  value={betAmount}
                  onChange={(e) => setBetAmount(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
                <div className="flex gap-1.5 pt-0.5">
                  {[
                    { label: '1/3 池', ratio: 1 / 3 },
                    { label: '1/2 池', ratio: 0.5 },
                    { label: '2/3 池', ratio: 2 / 3 },
                    { label: '满池', ratio: 1 },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => setBetAmount(Math.round(potBeforeBet * b.ratio * 2) / 2)}
                      className="flex-1 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-[10px] font-bold text-slate-200 hover:border-amber-400"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 3-Step Visual Breakdown */}
          <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-3.5">
            {/* Step 1: Cost / Pot Odds Formula */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-sky-300">
                第 1 步 · 算赔率门槛（这笔交易至少要多少胜率才不亏？）
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300 leading-relaxed">
                  {betAmount > 0 ? (
                    <>
                      跟注 <strong className="text-amber-300">{betAmount} BB</strong> 去赢总池{' '}
                      <strong className="text-white">{postflopAnalysis.finalPotIfCallBB} BB</strong>
                      <div className="font-mono text-slate-400 mt-0.5">
                        {betAmount} ÷ {postflopAnalysis.finalPotIfCallBB} ={' '}
                        <span className="text-sky-300 font-bold">
                          {postflopAnalysis.requiredEquityPct}%
                        </span>{' '}
                        (盈亏比 {postflopAnalysis.rewardToRiskLabel})
                      </div>
                    </>
                  ) : (
                    <span>对手未下注，保本门槛 0%（免费看牌）</span>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[10px] text-slate-400">保本门槛</div>
                  <div className="text-xl font-black font-mono text-sky-300">
                    {postflopAnalysis.requiredEquityPct}%
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Your Equity & Exact Out Cards */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-emerald-300">
                第 2 步 · 算你的赢面（当前牌力 + 救命补牌）
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {postflopAnalysis.relativeLabelZh}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {postflopAnalysis.boardTextureZh}
                      {postflopAnalysis.drawLabelsZh.length > 0
                        ? ` · ${postflopAnalysis.drawLabelsZh.join(' / ')}`
                        : ''}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] text-slate-400">估算胜率</div>
                    <div className="text-xl font-black font-mono text-emerald-400">
                      {postflopAnalysis.monteCarloEquityPct}%
                    </div>
                  </div>
                </div>

                {postflopAnalysis.outs > 0 && (
                  <div className="pt-1 border-t border-slate-800 space-y-1.5">
                    <div className="text-[11px] text-amber-200 flex items-center justify-between">
                      <span>
                        听牌补牌：<strong>{postflopAnalysis.outs} 张</strong>（二四法则心算约{' '}
                        <strong>{postflopAnalysis.ruleOf24Pct}%</strong>）
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {boardCards.length === 3 ? '翻牌 ×4' : '转牌 ×2'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {postflopAnalysis.outCards.map((c) => {
                        const clr =
                          c.suit === 'h'
                            ? 'text-rose-400 border-rose-500/30 bg-rose-950/40'
                            : c.suit === 'd'
                            ? 'text-sky-400 border-sky-500/30 bg-sky-950/40'
                            : c.suit === 'c'
                            ? 'text-emerald-400 border-emerald-500/30 bg-emerald-950/40'
                            : 'text-slate-200 border-slate-600 bg-slate-800';
                        return (
                          <span
                            key={cardKey(c)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${clr}`}
                          >
                            {RANK_LABEL[c.rank]}
                            {SUIT_SYMBOL[c.suit]}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 3: Head-to-Head Bar Comparison & EV Verdict */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-amber-300">
                第 3 步 · 胜率 vs 门槛直接对比（红绿灯判决）
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-emerald-300 font-semibold">你的综合胜率</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {postflopAnalysis.effectiveEquityPct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full transition-all"
                      style={{ width: `${Math.min(100, postflopAnalysis.effectiveEquityPct)}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-sky-300 font-semibold">底池赔率保本门槛</span>
                    <span className="font-mono font-bold text-sky-300">
                      {postflopAnalysis.requiredEquityPct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 rounded-full transition-all"
                      style={{ width: `${Math.min(100, postflopAnalysis.requiredEquityPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3 space-y-1 ${
                  postflopAnalysis.verdict === 'plus_ev'
                    ? 'bg-emerald-950/45 border-emerald-500/50'
                    : postflopAnalysis.verdict === 'borderline'
                    ? 'bg-amber-950/45 border-amber-500/50'
                    : 'bg-rose-950/45 border-rose-500/50'
                }`}
              >
                <div
                  className={`text-sm font-black ${
                    postflopAnalysis.verdict === 'plus_ev'
                      ? 'text-emerald-300'
                      : postflopAnalysis.verdict === 'borderline'
                      ? 'text-amber-300'
                      : 'text-rose-300'
                  }`}
                >
                  {postflopAnalysis.verdictTitleZh}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {postflopAnalysis.verdictDetailZh}
                </p>
                <div className="text-[11px] text-sky-200 pt-0.5 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>{postflopAnalysis.tradingNoteZh}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUBTAB 3: CLASSIC EQUITY & GOLDEN ODDS CHEATSHEET ================= */}
      {subTab === 'cheatsheet' && (
        <div className="space-y-4">
          {/* Golden Pot Odds Table */}
          <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-amber-300">
              背下这 5 行，牌桌 1 秒心算底池赔率
            </h3>
            <div className="space-y-2">
              {GOLDEN_ODDS_CHEATSHEET.map((row) => (
                <div
                  key={row.betSize}
                  className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      对手下 {row.betSize}{' '}
                      <span className="text-[11px] font-mono text-slate-400">
                        (盈亏比 {row.ratio})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{row.example}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] text-slate-500">需胜率</div>
                    <div className="text-base font-black font-mono text-sky-300">{row.needEq}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Classic Preflop & Flop Matchups */}
          <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-bold text-emerald-300">
              6 组必须刻在脑子里的经典胜率对决
            </h3>
            <div className="space-y-2.5">
              {CLASSIC_MATCHUPS.map((m) => (
                <div
                  key={m.title}
                  className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{m.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">
                      {m.tagZh}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono font-bold">
                    <span className="text-emerald-300">
                      {m.handA} ({m.equityA}%)
                    </span>
                    <span className="text-rose-300">
                      ({m.equityB}%) {m.handB}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-rose-500/70 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${m.equityA}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{m.lessonZh}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
