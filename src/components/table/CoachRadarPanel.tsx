import React, { useState } from 'react';
import { Radar, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { CoachRadarSnapshot } from '../../coach/radar';
import { useUserStore } from '../../store/useUserStore';

interface Props {
  radar: CoachRadarSnapshot | null;
}

export const CoachRadarPanel: React.FC<Props> = ({ radar }) => {
  const [expanded, setExpanded] = useState(false);
  const openGlossaryTerm = useUserStore((s) => s.openGlossaryTerm);

  if (!radar) return null;

  return (
    <div className="mx-3 rounded-2xl bg-[#0f172a]/95 border border-sky-500/35 shadow-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Radar className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-emerald-300 truncate">
                建议：{radar.recommendedActionLabel}
              </span>
              {radar.requiredEquityPct > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 font-mono">
                  需胜率 {radar.requiredEquityPct}% · 估 {Math.max(radar.estimatedEquityPct, radar.ruleOf24Pct)}%
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {radar.handStrengthLabel}
              {radar.drawLabels.length > 0 ? ` · ${radar.drawLabels[0]}` : ''}
            </div>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 border-t border-slate-800 space-y-2 text-[11px]">
          <div className="grid grid-cols-3 gap-1.5">
            <div className="rounded-lg bg-slate-900/90 p-2 border border-slate-800">
              <div className="text-slate-400 text-[10px]">估算胜率</div>
              <div className="font-mono font-bold text-emerald-300 text-sm">
                {radar.estimatedEquityPct}%
              </div>
            </div>
            <button
              type="button"
              onClick={() => openGlossaryTerm('pot_odds')}
              className="rounded-lg bg-slate-900/90 p-2 border border-slate-800 text-left"
            >
              <div className="text-sky-400 text-[10px] underline decoration-dashed">赔率门槛 ⓘ</div>
              <div className="font-mono font-bold text-sky-300 text-sm">
                {radar.requiredEquityPct > 0 ? `${radar.requiredEquityPct}%` : '免费'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => openGlossaryTerm('outs')}
              className="rounded-lg bg-slate-900/90 p-2 border border-slate-800 text-left"
            >
              <div className="text-amber-400 text-[10px] underline decoration-dashed">补牌/二四 ⓘ</div>
              <div className="font-mono font-bold text-amber-300 text-sm">
                {radar.outs > 0 ? `${radar.outs}张 (${radar.ruleOf24Pct}%)` : '—'}
              </div>
            </button>
          </div>

          <div className="text-slate-300 leading-relaxed">
            <span className="text-slate-400">位置：</span>
            {radar.positionDescZh}
          </div>
          <div className="text-slate-200 leading-relaxed">{radar.adviceReasonZh}</div>
          <div className="flex items-center gap-1.5 text-sky-200 bg-sky-950/40 border border-sky-500/20 rounded-lg px-2.5 py-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{radar.tradingHintZh}</span>
          </div>
        </div>
      )}
    </div>
  );
};
