import React from 'react';
import { BookOpen, CheckCircle2, Lock, Play, Sparkles, Unlock, Target } from 'lucide-react';
import { STAGES } from '../curriculum/stages';
import { getCardsByStage } from '../curriculum/cards';
import { getDrillsByStage } from '../curriculum/drills/allDrills';
import { useUserStore } from '../store/useUserStore';
import { useNavStore } from '../store/useNavStore';
import { useTableStore } from '../store/useTableStore';

export const LearnMapPage: React.FC = () => {
  const stageProgress = useUserStore((s) => s.stageProgress);
  const plainLanguageMode = useUserStore((s) => s.plainLanguageMode);
  const togglePlainLanguageMode = useUserStore((s) => s.togglePlainLanguageMode);
  const unlockAllStagesForPreview = useUserStore((s) => s.unlockAllStagesForPreview);
  const openLesson = useNavStore((s) => s.openLesson);
  const openGlossary = useNavStore((s) => s.openGlossary);
  const goToTableWithStage = useNavStore((s) => s.goToTableWithStage);
  const startNewSession = useTableStore((s) => s.startNewSession);

  const onboardingStages = STAGES.filter((s) => s.phase === 'onboarding');
  const coreStages = STAGES.filter((s) => s.phase === 'core');

  const renderStageCard = (stage: (typeof STAGES)[number]) => {
    const prog = stageProgress[stage.id];
    const cardCount = getCardsByStage(stage.id).length;
    const drillCount = getDrillsByStage(stage.id).length;
    const unlocked = prog?.unlocked ?? false;
    const mastered = prog?.mastered ?? false;
    const reqHands = stage.unlockRequirements.requiredTableHands;

    return (
      <div
        key={stage.id}
        className={`rounded-2xl border p-3.5 transition ${
          mastered
            ? 'bg-emerald-950/25 border-emerald-500/40'
            : unlocked
            ? 'bg-[#111827] border-slate-700/90'
            : 'bg-slate-900/40 border-slate-800/70 opacity-65'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  stage.phase === 'onboarding'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {stage.code}
              </span>
              <span className="text-[11px] text-slate-400">约 {stage.estimatedMinutes} 分钟</span>
            </div>
            <h3 className="text-base font-bold text-white">{stage.title}</h3>
            <p className="text-xs text-slate-400">{stage.subtitle}</p>
          </div>
          <div className="shrink-0 mt-1">
            {mastered ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : unlocked ? (
              <Sparkles className="w-4 h-4 text-amber-300" />
            ) : (
              <Lock className="w-4 h-4 text-slate-500" />
            )}
          </div>
        </div>

        {/* 3-Step Progress Chips */}
        <div className="flex items-center gap-1.5 mt-3 text-[11px] flex-wrap">
          <span
            className={`px-2 py-0.5 rounded-md border ${
              prog?.cardsCompleted
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            卡片 {prog?.completedCardIds.length ?? 0}/{cardCount}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              (prog?.bestDrillAccuracy ?? 0) >= stage.unlockRequirements.minDrillAccuracy
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            微题 {Math.round((prog?.bestDrillAccuracy ?? 0) * 100)}% ({drillCount}题)
          </span>
          {reqHands > 0 && (
            <span
              className={`px-2 py-0.5 rounded-md border ${
                (prog?.tableHandsPlayed ?? 0) >= reqHands
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              实战 {Math.min(prog?.tableHandsPlayed ?? 0, reqHands)}/{reqHands}手
            </span>
          )}
        </div>

        {/* Action Buttons */}
        {unlocked && (
          <div className="grid grid-cols-3 gap-1.5 mt-3">
            <button
              type="button"
              onClick={() => openLesson(stage.id, 'cards')}
              className="py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              学卡片
            </button>
            <button
              type="button"
              onClick={() => openLesson(stage.id, 'drills')}
              className="py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold flex items-center justify-center gap-1"
            >
              <Target className="w-3.5 h-3.5" />
              刷微题
            </button>
            {stage.tablePreset ? (
              <button
                type="button"
                onClick={() => {
                  startNewSession(stage.id);
                  goToTableWithStage(stage.id);
                }}
                className="py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold flex items-center justify-center gap-1"
              >
                <Play className="w-3.5 h-3.5" />
                去实战
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openLesson(stage.id, 'cards')}
                className="py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-medium"
              >
                启蒙免桌
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 pb-6 space-y-5">
      {/* Header & Quick Controls */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-black text-white">14 关闯关路线图</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            零基础启蒙 → 100BB 常规桌盈利系统 · 练学结合
          </p>
        </div>
        <button
          type="button"
          onClick={openGlossary}
          className="shrink-0 px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold"
        >
          黑话词典
        </button>
      </div>

      {/* Mode Toggles */}
      <div className="flex items-center justify-between gap-2 rounded-xl bg-[#111827] border border-slate-800 px-3 py-2.5 text-xs">
        <button
          type="button"
          onClick={togglePlainLanguageMode}
          className="flex items-center gap-2 text-slate-200"
        >
          <span
            className={`w-8 h-4.5 rounded-full p-0.5 transition inline-flex items-center ${
              plainLanguageMode ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
            }`}
          >
            <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
          </span>
          <span>
            大白话双语提示{' '}
            <span className="text-emerald-400 font-semibold">{plainLanguageMode ? '开' : '关'}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={unlockAllStagesForPreview}
          className="text-[11px] text-slate-400 hover:text-amber-300 flex items-center gap-1"
        >
          <Unlock className="w-3 h-3" />
          全部解锁自由练
        </button>
      </div>

      {/* Phase 0: Onboarding */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-sky-300">第 0 阶段 · 零基础启蒙营（纯小白必刷）</h2>
          <span className="text-[11px] text-slate-500">4 关 · 32 张互动卡</span>
        </div>
        <div className="space-y-2.5">{onboardingStages.map(renderStageCard)}</div>
      </section>

      {/* Core 10 Stages */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-emerald-300">核心主线 · 100BB 常规桌 10 关</h2>
          <span className="text-[11px] text-slate-500">10 关 · 交易员映射</span>
        </div>
        <div className="space-y-2.5">{coreStages.map(renderStageCard)}</div>
      </section>
    </div>
  );
};
