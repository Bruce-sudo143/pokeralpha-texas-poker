import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, ArrowRight, TrendingUp } from 'lucide-react';
import { SpotDrill } from '../../curriculum/types';
import { AI_PROFILES } from '../../ai/profiles';
import { PlayingCard } from '../common/PlayingCard';
import { RichText } from '../common/RichText';

interface Props {
  drills: SpotDrill[];
  onFinish: (accuracy: number, correctCount: number, totalCount: number) => void;
}

export const SpotDrillView: React.FC<Props> = ({ drills, onFinish }) => {
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const drill = drills[index];
  if (!drill) return null;

  const selectedOption = drill.options.find((o) => o.id === selectedId);
  const villainMeta = drill.villainProfile ? AI_PROFILES[drill.villainProfile] : null;

  const handleSelect = (optId: string) => {
    if (selectedId) return;
    setSelectedId(optId);
    const opt = drill.options.find((o) => o.id === optId);
    if (opt && (opt.grade === 'optimal' || opt.grade === 'acceptable')) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 >= drills.length) {
      const total = drills.length;
      const finalCorrect = correctCount;
      onFinish(total > 0 ? finalCorrect / total : 1, finalCorrect, total);
    } else {
      setIndex((i) => i + 1);
      setSelectedId(null);
    }
  };

  return (
    <div className="space-y-3.5 animate-deal">
      {/* Progress */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          高频决策微题 {index + 1} / {drills.length}
        </span>
        <span className="text-emerald-400 font-semibold">
          已答对 {correctCount} 题
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-300"
          style={{ width: `${((index + (selectedId ? 1 : 0)) / drills.length) * 100}%` }}
        />
      </div>

      {/* Frozen Table Spot Card */}
      <div className="rounded-2xl poker-felt border border-emerald-800/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-200">{drill.scenarioTitle}</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950">
            你在 {drill.heroPosition}
          </span>
        </div>

        {/* Context Badges */}
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="px-2 py-0.5 rounded-md bg-black/40 text-amber-300 font-mono">
            底池 {drill.potBB} BB
          </span>
          {drill.toCallBB > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 border border-rose-400/30 font-mono">
              需跟注 {drill.toCallBB} BB
            </span>
          )}
          <span className="px-2 py-0.5 rounded-md bg-black/35 text-slate-300 font-mono">
            有效筹码 {drill.effectiveStackBB} BB
          </span>
          {villainMeta && (
            <span className={`px-2 py-0.5 rounded-md border ${villainMeta.color}`}>
              对手：{villainMeta.nameZh}
            </span>
          )}
        </div>

        {/* Board & Hero Cards */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-[10px] text-emerald-200/80 mb-1">你的手牌</div>
            <div className="flex gap-1.5">
              {drill.heroCards.map((c, idx) => (
                <PlayingCard key={idx} card={c} size="md" />
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col items-end">
            <div className="text-[10px] text-emerald-200/80 mb-1">
              {drill.board.length > 0 ? '公共牌' : '翻前阶段（暂无公共牌）'}
            </div>
            {drill.board.length > 0 ? (
              <div className="flex gap-1 flex-wrap justify-end">
                {drill.board.map((c, idx) => (
                  <PlayingCard key={idx} card={c} size="sm" />
                ))}
              </div>
            ) : (
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-8 h-11 rounded border border-dashed border-emerald-400/25 bg-black/15"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-100 bg-black/35 rounded-xl p-2.5 leading-relaxed">
          <RichText text={drill.villainSummary} />
        </p>
      </div>

      {/* Action Options */}
      <div className="space-y-2">
        {drill.options.map((opt) => {
          const isPicked = selectedId === opt.id;
          const locked = selectedId !== null;
          let style = 'bg-[#111827] border-slate-700 text-slate-100 hover:border-emerald-400/60 active:scale-[0.99]';
          if (locked) {
            if (opt.grade === 'optimal') {
              style = 'bg-emerald-950/60 border-emerald-400 text-emerald-100';
            } else if (isPicked && opt.grade === 'mistake') {
              style = 'bg-rose-950/60 border-rose-500 text-rose-100';
            } else if (isPicked && opt.grade === 'acceptable') {
              style = 'bg-amber-950/60 border-amber-400 text-amber-100';
            } else {
              style = 'bg-slate-900/50 border-slate-800 text-slate-500';
            }
          }
          return (
            <button
              key={opt.id}
              type="button"
              disabled={locked}
              onClick={() => handleSelect(opt.id)}
              className={`w-full text-left p-3.5 rounded-xl border transition font-medium text-sm flex items-center justify-between gap-2 ${style}`}
            >
              <span>{opt.label}</span>
              {locked && (
                <span className="shrink-0 text-xs font-mono font-bold">
                  {opt.evDiffBB === 0 ? '+0 EV 最佳' : `${opt.evDiffBB} BB`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Instant EV Feedback Drawer */}
      {selectedOption && (
        <div className="rounded-2xl bg-[#111827] border border-slate-700 p-4 space-y-2.5 animate-deal">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-bold text-sm">
              {selectedOption.grade === 'optimal' ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="text-emerald-400">最佳决策（正 EV）</span>
                </>
              ) : selectedOption.grade === 'acceptable' ? (
                <>
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                  <span className="text-amber-300">可接受，但有更优解</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-400" />
                  <span className="text-rose-400">明显失误（EV {selectedOption.evDiffBB} BB）</span>
                </>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed">
            <RichText text={selectedOption.explanation} />
          </p>

          <div className="flex items-start gap-1.5 text-xs text-sky-200 bg-sky-950/40 border border-sky-500/25 rounded-xl p-2.5">
            <TrendingUp className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <span>{selectedOption.tradingTip}</span>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          >
            {index + 1 >= drills.length ? '查看微题成绩单' : '下一题'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
