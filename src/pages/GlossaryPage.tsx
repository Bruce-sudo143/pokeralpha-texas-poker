import React, { useState } from 'react';
import { ArrowLeft, Search, TrendingUp } from 'lucide-react';
import { GLOSSARY_CATEGORY_LABELS, GLOSSARY_TERMS } from '../curriculum/glossary';
import { GlossaryCategory } from '../curriculum/types';
import { useNavStore } from '../store/useNavStore';

export const GlossaryPage: React.FC = () => {
  const closeSubView = useNavStore((s) => s.closeSubView);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<GlossaryCategory | 'all'>('all');

  const filtered = GLOSSARY_TERMS.filter((t) => {
    if (cat !== 'all' && t.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      t.term.toLowerCase().includes(q) ||
      t.plainLabel.toLowerCase().includes(q) ||
      t.oneLiner.toLowerCase().includes(q) ||
      t.tradingAnalogy.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 pb-8 space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={closeSubView}
          className="p-2 -ml-2 rounded-xl text-slate-300 hover:bg-slate-800"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-black text-white">扑克黑话速查表</h1>
          <p className="text-[11px] text-slate-400">
            收录 {GLOSSARY_TERMS.length} 个高频术语 · 全部附带交易员类比
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索术语：例如 EV、河杀、位置、3-Bet、补牌..."
          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#111827] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
        />
      </div>

      {/* Category Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setCat('all')}
          className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border ${
            cat === 'all'
              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
              : 'bg-slate-900 text-slate-400 border-slate-800'
          }`}
        >
          全部 ({GLOSSARY_TERMS.length})
        </button>
        {(Object.keys(GLOSSARY_CATEGORY_LABELS) as GlossaryCategory[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setCat(k)}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border ${
              cat === k
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            {GLOSSARY_CATEGORY_LABELS[k]}
          </button>
        ))}
      </div>

      {/* Terms List */}
      <div className="space-y-2.5">
        {filtered.map((term) => (
          <div
            key={term.id}
            className="rounded-2xl bg-[#111827] border border-slate-800 p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white text-sm">{term.term}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                {GLOSSARY_CATEGORY_LABELS[term.category]}
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{term.oneLiner}</p>
            <div className="flex items-start gap-1.5 text-[11px] text-sky-200 bg-sky-950/35 border border-sky-500/20 rounded-lg p-2">
              <TrendingUp className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
              <span>{term.tradingAnalogy}</span>
            </div>
            <p className="text-[11px] text-amber-200/80">例：{term.quickExample}</p>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-10 text-sm text-slate-500">没有找到匹配的术语</div>
        )}
      </div>
    </div>
  );
};
