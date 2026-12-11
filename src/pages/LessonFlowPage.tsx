import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Play, RotateCcw, Trophy } from 'lucide-react';
import { STAGE_MAP } from '../curriculum/stages';
import { getCardsByStage } from '../curriculum/cards';
import { getDrillsByStage } from '../curriculum/drills/allDrills';
import { useUserStore } from '../store/useUserStore';
import { useNavStore } from '../store/useNavStore';
import { useTableStore } from '../store/useTableStore';
import { LessonCardRenderer } from '../components/learn/LessonCardRenderer';
import { SpotDrillView } from '../components/drill/SpotDrillView';

interface Props {
  stageId: string;
  initialMode?: 'cards' | 'drills';
}

export const LessonFlowPage: React.FC<Props> = ({ stageId, initialMode = 'cards' }) => {
  const stage = STAGE_MAP[stageId];
  const cards = getCardsByStage(stageId);
  const drills = getDrillsByStage(stageId);

  const [mode, setMode] = useState<'cards' | 'drills' | 'summary'>(initialMode);
  const [cardIdx, setCardIdx] = useState(0);
  const [drillResult, setDrillResult] = useState<{ accuracy: number; correct: number; total: number } | null>(null);

  const markCardCompleted = useUserStore((s) => s.markCardCompleted);
  const recordDrillSession = useUserStore((s) => s.recordDrillSession);
  const openGlossaryTerm = useUserStore((s) => s.openGlossaryTerm);
  const closeSubView = useNavStore((s) => s.closeSubView);
  const goToTableWithStage = useNavStore((s) => s.goToTableWithStage);
  const startNewSession = useTableStore((s) => s.startNewSession);

  const currentCard = cards[cardIdx];

  useEffect(() => {
    if (mode === 'cards' && currentCard) {
      markCardCompleted(stageId, currentCard.id, cards.length);
    }
  }, [mode, cardIdx, currentCard, stageId, cards.length, markCardCompleted]);

  if (!stage) return null;

  const handleNextCard = () => {
    if (cardIdx + 1 < cards.length) {
      setCardIdx((i) => i + 1);
    } else {
      setMode('drills');
    }
  };

  return (
    <div className="min-h-full flex flex-col p-4 pb-6 space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={closeSubView}
          className="p-2 -ml-2 rounded-xl text-slate-300 hover:bg-slate-800"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <div className="text-[11px] font-bold text-emerald-400">{stage.code}</div>
          <div className="text-sm font-bold text-white truncate">{stage.title}</div>
        </div>
        <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-800 text-[11px]">
          <button
            type="button"
            onClick={() => setMode('cards')}
            className={`px-2 py-1 rounded-md font-semibold ${
              mode === 'cards' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            卡片
          </button>
          <button
            type="button"
            onClick={() => setMode('drills')}
            className={`px-2 py-1 rounded-md font-semibold ${
              mode === 'drills' ? 'bg-sky-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            微题
          </button>
        </div>
      </div>

      {/* Featured Terms Ribbon */}
      {mode === 'cards' && stage.featuredTermIds.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="text-[10px] text-slate-400 shrink-0">本关术语(点查):</span>
          {stage.featuredTermIds.map((tid) => (
            <button
              key={tid}
              type="button"
              onClick={() => openGlossaryTerm(tid)}
              className="shrink-0 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] text-sky-300 font-medium"
            >
              {tid.toUpperCase()}
            </button>
          ))}
        </div>
      )}

      {/* MODE 1: INTERACTIVE LESSON CARDS */}
      {mode === 'cards' && currentCard && (
        <div className="flex-1 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                学习卡片 {cardIdx + 1} / {cards.length}
              </span>
              <span className="text-[11px] text-sky-300">点蓝色虚线术语可随时看解释</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${((cardIdx + 1) / cards.length) * 100}%` }}
              />
            </div>

            <LessonCardRenderer key={currentCard.id} card={currentCard} />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              disabled={cardIdx === 0}
              onClick={() => setCardIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-3 rounded-xl bg-slate-800 disabled:opacity-35 text-slate-200 font-bold text-sm"
            >
              上一张
            </button>
            <button
              type="button"
              onClick={handleNextCard}
              className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              {cardIdx + 1 < cards.length ? (
                <>
                  下一张卡片
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  卡片学完！进入高频微题 ({drills.length}题)
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: SPOT DRILLS */}
      {mode === 'drills' && (
        <SpotDrillView
          key={`drills-${stageId}`}
          drills={drills}
          onFinish={(accuracy, correct, total) => {
            recordDrillSession(stageId, accuracy, total);
            setDrillResult({ accuracy, correct, total });
            setMode('summary');
          }}
        />
      )}

      {/* MODE 3: SUMMARY & LAUNCH TABLE */}
      {mode === 'summary' && drillResult && (
        <div className="rounded-2xl bg-[#111827] border border-slate-700 p-6 text-center space-y-4 animate-deal">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
            <Trophy className="w-8 h-8 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white">
              微题正确率 {Math.round(drillResult.accuracy * 100)}%
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              答对 {drillResult.correct} / {drillResult.total} 题 ·{' '}
              {drillResult.accuracy >= stage.unlockRequirements.minDrillAccuracy
                ? '已达标解锁下一关！'
                : `需达到 ${Math.round(stage.unlockRequirements.minDrillAccuracy * 100)}% 以上解锁`}
            </p>
          </div>

          {drillResult.accuracy >= stage.unlockRequirements.minDrillAccuracy && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              恭喜达标！建议趁热打几手专项实战桌巩固肌肉记忆
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            {stage.tablePreset && (
              <button
                type="button"
                onClick={() => {
                  startNewSession(stage.id);
                  goToTableWithStage(stage.id);
                }}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                进入「{stage.code}」专项实战牌桌
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDrillResult(null);
                setMode('drills');
              }}
              className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              再刷一遍微题
            </button>
            <button
              type="button"
              onClick={closeSubView}
              className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-sm"
            >
              返回闯关地图
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
