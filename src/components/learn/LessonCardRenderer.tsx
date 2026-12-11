import React, { useState } from 'react';
import { CheckCircle2, XCircle, TrendingUp, Spade, SlidersHorizontal, Grid3X3 } from 'lucide-react';
import { LessonCard } from '../../curriculum/types';
import { Position } from '../../engine/types';
import { calculatePotOdds } from '../../engine/odds';
import { getPreflopOpenAdvice, matrixCellCode } from '../../engine/preflopRanges';
import { PlayingCard } from '../common/PlayingCard';
import { RichText } from '../common/RichText';

interface Props {
  card: LessonCard;
  onUnlockNext?: () => void;
}

const MINI_TABLE_SEATS: { pos: Position; label: string; style: string }[] = [
  { pos: 'UTG', label: 'UTG 枪口', style: 'top-2 left-1/2 -translate-x-1/2' },
  { pos: 'MP', label: 'MP 中位', style: 'top-9 right-2' },
  { pos: 'CO', label: 'CO 关煞', style: 'bottom-9 right-2' },
  { pos: 'BTN', label: 'BTN 按钮', style: 'bottom-2 left-1/2 -translate-x-1/2' },
  { pos: 'SB', label: 'SB 小盲', style: 'bottom-9 left-2' },
  { pos: 'BB', label: 'BB 大盲', style: 'top-9 left-2' },
];

export const LessonCardRenderer: React.FC<Props> = ({ card, onUnlockNext }) => {
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [betRatio, setBetRatio] = useState<number>(
    card.kind === 'odds_sandbox' ? card.defaultBetRatio : 0.5,
  );
  const [selectedPos, setSelectedPos] = useState<Position>(
    card.kind === 'range_matrix' ? card.availablePositions[0] : 'BTN',
  );
  const [inspectedHand, setInspectedHand] = useState<string | null>(null);

  return (
    <div className="rounded-2xl bg-[#111827] border border-slate-800 shadow-xl p-4 space-y-3.5 animate-deal">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white leading-snug">{card.title}</h2>
        <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
          {card.kind === 'analogy'
            ? '交易类比'
            : card.kind === 'hand_visual'
            ? '牌例图示'
            : card.kind === 'quick_check'
            ? '互动小测'
            : card.kind === 'odds_sandbox'
            ? '赔率实验'
            : '范围矩阵'}
        </span>
      </div>

      {/* 1. Analogy Card */}
      {card.kind === 'analogy' && (
        <>
          <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
            <RichText text={card.body} />
          </p>
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/25 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mb-1">
                <Spade className="w-3.5 h-3.5" />
                德扑牌桌 · {card.pokerSide.label}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                <RichText text={card.pokerSide.desc} />
              </p>
            </div>
            <div className="rounded-xl bg-sky-950/35 border border-sky-500/25 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300 mb-1">
                <TrendingUp className="w-3.5 h-3.5" />
                交易员直觉 · {card.tradingSide.label}
              </div>
              <p className="text-xs text-sky-100/90 leading-relaxed">
                <RichText text={card.tradingSide.desc} />
              </p>
            </div>
          </div>
        </>
      )}

      {/* 2. Hand Visual Card */}
      {card.kind === 'hand_visual' && (
        <>
          <p className="text-sm text-slate-200 leading-relaxed">
            <RichText text={card.body} />
          </p>

          {/* Mini 6-Max Position Diagram if highlightPosition is set */}
          {card.highlightPosition && (
            <div className="relative h-40 rounded-2xl poker-felt border-2 border-emerald-900/80 my-1">
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[11px] font-semibold text-emerald-200/50 tracking-wider">
                  6 人常规桌方位
                </span>
              </div>
              {MINI_TABLE_SEATS.map((s) => {
                const active = s.pos === card.highlightPosition;
                return (
                  <div
                    key={s.pos}
                    className={`absolute ${s.style} px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                      active
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-400/30 scale-105'
                        : 'bg-slate-900/85 text-slate-300 border-slate-700'
                    }`}
                  >
                    {s.label}
                  </div>
                );
              })}
            </div>
          )}

          {/* Cards display */}
          {(card.heroCards || card.boardCards) && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 space-y-2.5">
              {card.boardCards && card.boardCards.length > 0 && (
                <div>
                  <div className="text-[10px] text-slate-400 mb-1.5">公共牌 (Board)</div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {card.boardCards.map((c, idx) => {
                      const combinedIdx = (card.heroCards?.length ?? 0) + idx;
                      const hl = card.highlightIndices?.includes(combinedIdx);
                      return <PlayingCard key={idx} card={c} size="sm" highlighted={hl} />;
                    })}
                  </div>
                </div>
              )}
              {card.heroCards && card.heroCards.length > 0 && (
                <div>
                  <div className="text-[10px] text-emerald-400 mb-1.5">你的手牌 (Hero)</div>
                  <div className="flex items-center gap-2">
                    {card.heroCards.map((c, idx) => {
                      const hl = card.highlightIndices?.includes(idx);
                      return <PlayingCard key={idx} card={c} size="md" highlighted={hl} />;
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {card.caption && (
            <p className="text-xs text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
              {card.caption}
            </p>
          )}
        </>
      )}

      {/* 3. Quick Check Card */}
      {card.kind === 'quick_check' && (
        <>
          <p className="text-sm text-slate-100 leading-relaxed font-medium">
            <RichText text={card.prompt} />
          </p>

          {(card.heroCards || card.boardCards) && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5 flex items-center justify-between gap-2 flex-wrap">
              {card.heroCards && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-emerald-400 mr-1">手牌</span>
                  {card.heroCards.map((c, idx) => (
                    <PlayingCard key={idx} card={c} size="sm" />
                  ))}
                </div>
              )}
              {card.boardCards && card.boardCards.length > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-400 mr-1">公共牌</span>
                  {card.boardCards.map((c, idx) => (
                    <PlayingCard key={idx} card={c} size="xs" />
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {card.options.map((opt) => {
              const isSelected = selectedOptId === opt.id;
              const answered = selectedOptId !== null;
              let cls = 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:border-slate-500';
              if (answered) {
                if (opt.isCorrect) {
                  cls = 'bg-emerald-950/60 border-emerald-500 text-emerald-100';
                } else if (isSelected) {
                  cls = 'bg-rose-950/60 border-rose-500 text-rose-100';
                } else {
                  cls = 'bg-slate-900/40 border-slate-800 text-slate-500';
                }
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptId(opt.id);
                    if (opt.isCorrect) onUnlockNext?.();
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition text-xs leading-relaxed flex items-start gap-2 ${cls}`}
                >
                  <span className="shrink-0 mt-0.5">
                    {answered && opt.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : answered && isSelected ? (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    ) : (
                      <span className="w-4 h-4 inline-flex items-center justify-center rounded-full border border-slate-600 text-[10px] uppercase">
                        {opt.id}
                      </span>
                    )}
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {selectedOptId && (
            <div className="rounded-xl bg-slate-900 border border-slate-700 p-3 text-xs text-slate-200 leading-relaxed">
              <RichText text={card.options.find((o) => o.id === selectedOptId)?.feedback ?? ''} />
            </div>
          )}
        </>
      )}

      {/* 4. Interactive Odds Sandbox Card */}
      {card.kind === 'odds_sandbox' && (() => {
        const betBB = Math.round(card.initialPot * betRatio * 10) / 10;
        const potAfterBet = card.initialPot + betBB;
        const odds = calculatePotOdds(potAfterBet, betBB);
        const outs = card.sampleOuts ?? 9;
        const flopEq = Math.min(95, outs > 8 ? outs * 4 - (outs - 8) : outs * 4);
        const turnEq = outs * 2;
        const flopGood = flopEq >= odds.requiredEquityPct;
        const turnGood = turnEq >= odds.requiredEquityPct;

        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-200 leading-relaxed">
              <RichText text={card.body} />
            </p>
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                  对手下注尺度
                </span>
                <span className="font-mono font-bold text-amber-300">
                  {Math.round(betRatio * 100)}% 底池（{betBB} BB）
                </span>
              </div>

              <input
                type="range"
                min={0.25}
                max={1.5}
                step={0.05}
                value={betRatio}
                onChange={(e) => setBetRatio(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />

              <div className="flex gap-1.5">
                {[
                  { label: '1/3 池', val: 0.33 },
                  { label: '1/2 池', val: 0.5 },
                  { label: '2/3 池', val: 0.67 },
                  { label: '满池', val: 1.0 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setBetRatio(preset.val)}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      Math.abs(betRatio - preset.val) < 0.04
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">保本所需胜率</div>
                  <div className="text-xl font-black text-sky-300 font-mono">
                    {odds.requiredEquityPct}%
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">交易盈亏比 (R/R)</div>
                  <div className="text-xl font-black text-amber-300 font-mono">
                    {odds.ratioLabel}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div
                  className={`rounded-lg p-2 border ${
                    flopGood
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                  }`}
                >
                  翻牌 {outs}补牌 ({flopEq}%)：{flopGood ? '✅ +EV 必跟' : '❌ 赔率不足'}
                </div>
                <div
                  className={`rounded-lg p-2 border ${
                    turnGood
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                  }`}
                >
                  转牌 {outs}补牌 ({turnEq}%)：{turnGood ? '✅ +EV 可跟' : '❌ 需弃/看隐含'}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. 13x13 Preflop Range Matrix Card */}
      {card.kind === 'range_matrix' && (
        <div className="space-y-2.5">
          <p className="text-sm text-slate-200 leading-relaxed">
            <RichText text={card.body} />
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
              <Grid3X3 className="w-3.5 h-3.5 text-emerald-400" />
              切换位置：
            </span>
            {card.availablePositions.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setSelectedPos(pos)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                  selectedPos === pos
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-13 gap-[2px] bg-slate-950 p-1.5 rounded-xl border border-slate-800">
            {Array.from({ length: 13 }, (_, r) =>
              Array.from({ length: 13 }, (_, c) => {
                const code = matrixCellCode(r, c);
                const advice = getPreflopOpenAdvice(selectedPos, code);
                const isFocus = card.focusHands?.includes(code);
                const isInspected = inspectedHand === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setInspectedHand(code)}
                    className={`aspect-square flex items-center justify-center rounded-[3px] text-[7.5px] font-mono font-bold transition ${
                      advice === 'raise'
                        ? 'bg-emerald-500/80 text-slate-950'
                        : 'bg-slate-800/80 text-slate-500'
                    } ${isFocus ? 'ring-1 ring-amber-300' : ''} ${
                      isInspected ? 'scale-110 ring-2 ring-white z-10' : ''
                    }`}
                  >
                    {code.length === 2 ? code : code.slice(0, 2)}
                  </button>
                );
              }),
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300 bg-slate-900/90 rounded-lg px-2.5 py-1.5 border border-slate-800">
            <span>
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-emerald-500 mr-1 align-middle" />
              绿格 = 率先加注 (Open)
            </span>
            {inspectedHand ? (
              <span className="font-semibold text-amber-300">
                {inspectedHand} 在 {selectedPos}：
                {getPreflopOpenAdvice(selectedPos, inspectedHand) === 'raise' ? '✅ 加注开池' : '❌ 弃牌'}
              </span>
            ) : (
              <span className="text-slate-400">点击任意格子查看建议</span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Takeaway Bar */}
      <div className="rounded-xl bg-gradient-to-r from-emerald-500/10 to-sky-500/10 border border-emerald-500/20 px-3 py-2.5 text-xs text-emerald-100 leading-relaxed">
        <span className="font-bold text-emerald-400 mr-1">核心口诀：</span>
        <RichText text={card.takeaway} />
      </div>
    </div>
  );
};
