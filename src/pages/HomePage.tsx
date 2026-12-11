import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardPaste,
  Flame,
  Play,
  Spade,
  Target,
  TrendingUp,
} from 'lucide-react';
import { STAGES } from '../curriculum/stages';
import { useUserStore } from '../store/useUserStore';
import { useNavStore } from '../store/useNavStore';
import { useTableStore } from '../store/useTableStore';

function computeRank(masteredCount: number): { name: string; color: string } {
  if (masteredCount >= 12) return { name: 'PokerAlpha 鲨鱼', color: 'text-amber-300 bg-amber-500/15 border-amber-400/40' };
  if (masteredCount >= 8) return { name: '剥削大师', color: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40' };
  if (masteredCount >= 4) return { name: '纪律交易员', color: 'text-sky-300 bg-sky-500/15 border-sky-400/40' };
  return { name: '零基础启蒙新手', color: 'text-slate-200 bg-slate-800 border-slate-700' };
}

export const HomePage: React.FC = () => {
  const streakDays = useUserStore((s) => s.streakDays);
  const dailyGoal = useUserStore((s) => s.dailyGoal);
  const stageProgress = useUserStore((s) => s.stageProgress);
  const plainLanguageMode = useUserStore((s) => s.plainLanguageMode);
  const togglePlainLanguageMode = useUserStore((s) => s.togglePlainLanguageMode);

  const openLesson = useNavStore((s) => s.openLesson);
  const openGlossary = useNavStore((s) => s.openGlossary);
  const setTab = useNavStore((s) => s.setTab);
  const goToTableWithStage = useNavStore((s) => s.goToTableWithStage);
  const startNewSession = useTableStore((s) => s.startNewSession);

  const masteredCount = STAGES.filter((s) => stageProgress[s.id]?.mastered).length;
  const rank = computeRank(masteredCount);

  // Find current recommended stage (first unlocked stage that isn't mastered yet)
  const nextStage =
    STAGES.find((s) => stageProgress[s.id]?.unlocked && !stageProgress[s.id]?.mastered) ?? STAGES[0];
  const nextProg = stageProgress[nextStage.id];

  const drillTarget = 5;
  const handTarget = 15;
  const reviewTarget = 1;

  return (
    <div className="p-4 pb-8 space-y-4">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 p-[1px] shadow-lg shadow-emerald-500/20">
            <div className="w-full h-full rounded-[15px] bg-[#0b101b] flex items-center justify-center">
              <Spade className="w-5 h-5 text-emerald-400 fill-emerald-400/20" />
            </div>
          </div>
          <div>
            <h1 className="text-lg font-black text-white leading-tight">PokerAlpha</h1>
            <p className="text-[11px] text-slate-400">交易员的德扑互动训练场</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {streakDays} 天
          </span>
        </div>
      </div>

      {/* Rank & Progress Hero Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#111d2e] via-[#0f172a] to-[#0a231e] border border-emerald-500/30 p-4 space-y-3 shadow-xl">
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${rank.color}`}>
            当前段位：{rank.name}
          </span>
          <span className="text-xs font-mono text-emerald-300 font-bold">
            已通关 {masteredCount} / {STAGES.length} 关
          </span>
        </div>

        <div>
          <div className="text-[11px] text-sky-300 font-semibold">
            {nextStage.phase === 'onboarding' ? '推荐零基础起步' : '当前主线任务'} · {nextStage.code}
          </div>
          <h2 className="text-xl font-black text-white mt-0.5">{nextStage.title}</h2>
          <p className="text-xs text-slate-300 mt-1">{nextStage.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => openLesson(nextStage.id, nextProg?.cardsCompleted ? 'drills' : 'cards')}
          className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition"
        >
          <Play className="w-4 h-4 fill-current" />
          {nextProg?.cardsCompleted ? '继续刷本关高频微题' : '开始交互微卡片学习'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Daily 10-Min Habit Loop */}
      <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            今日 10 分钟练学闭环
          </h3>
          <span className="text-[11px] text-slate-400">以练带学 · 每日打卡</span>
        </div>

        <div className="space-y-2">
          {/* Task 1: Drills */}
          <button
            type="button"
            onClick={() => openLesson(nextStage.id, 'drills')}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-sky-500/40 transition text-left"
          >
            <div className="flex items-center gap-2.5">
              {dailyGoal.drillsDone >= drillTarget ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <Target className="w-5 h-5 text-sky-400" />
              )}
              <div>
                <div className="text-xs font-bold text-white">热身决策微题</div>
                <div className="text-[11px] text-slate-400">3 秒直觉训练 + EV 即时反馈</div>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-sky-300">
              {Math.min(dailyGoal.drillsDone, drillTarget)}/{drillTarget} 题
            </span>
          </button>

          {/* Task 2: Live Hands */}
          <button
            type="button"
            onClick={() => {
              startNewSession(nextStage.tablePreset ? nextStage.id : undefined);
              goToTableWithStage(nextStage.tablePreset ? nextStage.id : undefined);
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 transition text-left"
          >
            <div className="flex items-center gap-2.5">
              {dailyGoal.handsDone >= handTarget ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <Spade className="w-5 h-5 text-emerald-400" />
              )}
              <div>
                <div className="text-xs font-bold text-white">6-Max 带教实战牌桌</div>
                <div className="text-[11px] text-slate-400">开启教练雷达，边打边学赔率与范围</div>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-emerald-300">
              {Math.min(dailyGoal.handsDone, handTarget)}/{handTarget} 手
            </span>
          </button>

          {/* Task 3: Review / Rewind */}
          <button
            type="button"
            onClick={() => setTab('review')}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 transition text-left"
          >
            <div className="flex items-center gap-2.5">
              {dailyGoal.reviewsDone >= reviewTarget ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <TrendingUp className="w-5 h-5 text-amber-400" />
              )}
              <div>
                <div className="text-xs font-bold text-white">复盘 1 手错题并时光倒流重打</div>
                <div className="text-[11px] text-slate-400">查看绿线 vs 蓝线，抓出侥幸盈利</div>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-amber-300">
              {Math.min(dailyGoal.reviewsDone, reviewTarget)}/{reviewTarget} 次
            </span>
          </button>
        </div>
      </div>

      {/* Quick Tools for Zero-Basis Beginners */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setTab('lab')}
          className="rounded-2xl bg-gradient-to-br from-[#111827] to-[#0f1f33] border border-sky-500/35 p-3.5 text-left space-y-1 hover:border-sky-400 transition"
        >
          <Calculator className="w-5 h-5 text-sky-400" />
          <div className="text-sm font-bold text-white">手牌算力实验室</div>
          <div className="text-[11px] text-slate-400">起手牌选牌 · 胜率赔率速算</div>
        </button>

        <button
          type="button"
          onClick={openGlossary}
          className="rounded-2xl bg-[#111827] border border-slate-800 p-3.5 text-left space-y-1 hover:border-emerald-500/40 transition"
        >
          <BookOpen className="w-5 h-5 text-emerald-400" />
          <div className="text-sm font-bold text-white">扑克黑话词典</div>
          <div className="text-[11px] text-slate-400">48 个术语秒查 · 交易类比</div>
        </button>
      </div>

      {/* Sync Progress Shortcut (Web -> Android APK) */}
      <button
        type="button"
        onClick={() => setTab('review')}
        className="w-full rounded-2xl bg-[#111827] border border-slate-800 px-3.5 py-3 flex items-center justify-between text-left hover:border-sky-500/40 transition"
      >
        <div className="flex items-center gap-2.5">
          <ClipboardPaste className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <div className="text-xs font-bold text-white">同步旧进度 / 复制迁移码</div>
            <div className="text-[11px] text-slate-400">
              网页版 ⇄ 安卓 App 一键迁移全部关卡与双曲线记录
            </div>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
      </button>

      {/* Plain Language Mode Switch */}
      <div className="rounded-2xl bg-[#111827] border border-slate-800 px-3.5 py-3 flex items-center justify-between text-xs">
        <div>
          <div className="font-bold text-white">小白「大白话双语」护航模式</div>
          <div className="text-[11px] text-slate-400">
            术语自动附带通俗翻译，点击虚线词随时弹小卡
          </div>
        </div>
        <button
          type="button"
          onClick={togglePlainLanguageMode}
          className={`shrink-0 w-10 h-5.5 rounded-full p-0.5 transition inline-flex items-center ${
            plainLanguageMode ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
          }`}
        >
          <span className="w-4.5 h-4.5 rounded-full bg-white shadow" />
        </button>
      </div>
    </div>
  );
};
