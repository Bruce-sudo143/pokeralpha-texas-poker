import React from 'react';
import { X, TrendingUp, BookOpen, Sparkles } from 'lucide-react';
import { GLOSSARY_MAP } from '../../curriculum/glossary';
import { useUserStore } from '../../store/useUserStore';

export const GlossaryPopover: React.FC = () => {
  const termId = useUserStore((s) => s.activeGlossaryTermId);
  const closeGlossaryTerm = useUserStore((s) => s.closeGlossaryTerm);

  if (!termId) return null;
  const term = GLOSSARY_MAP[termId];
  if (!term) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-3"
      onClick={closeGlossaryTerm}
    >
      <div
        className="w-full max-w-[406px] rounded-2xl bg-[#111827] border border-slate-700/80 shadow-2xl p-4 space-y-3 animate-deal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-sky-400 font-semibold">
              扑克黑话 · 点击即懂
            </span>
            <h3 className="text-lg font-bold text-white mt-0.5">{term.term}</h3>
            <p className="text-xs text-slate-400">大白话：{term.plainLabel}</p>
          </div>
          <button
            type="button"
            onClick={closeGlossaryTerm}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
            aria-label="关闭术语解释"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <BookOpen className="w-3.5 h-3.5" />
            一句话人话解释
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{term.oneLiner}</p>
        </div>

        <div className="rounded-xl bg-sky-950/40 border border-sky-500/25 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <TrendingUp className="w-3.5 h-3.5" />
            交易员专属类比
          </div>
          <p className="text-sm text-sky-100/95 leading-relaxed">{term.tradingAnalogy}</p>
        </div>

        <div className="rounded-xl bg-amber-950/30 border border-amber-500/20 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            1 秒牌桌实例
          </div>
          <p className="text-xs text-amber-100/90 leading-relaxed">{term.quickExample}</p>
        </div>

        <button
          type="button"
          onClick={closeGlossaryTerm}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition active:scale-[0.98]"
        >
          懂了，继续！
        </button>
      </div>
    </div>
  );
};
