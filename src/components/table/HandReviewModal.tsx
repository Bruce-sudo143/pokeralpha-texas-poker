import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  ArrowRight,
  X,
} from 'lucide-react';
import { GameState, HandReviewRecord } from '../../engine/types';
import { streetNameZh } from '../../engine/odds';
import { RichText } from '../common/RichText';

interface Props {
  review: HandReviewRecord;
  isRewindPractice: boolean;
  onRewind: (snapshot: GameState) => void;
  onNextHand: () => void;
  onClose: () => void;
}

export const HandReviewModal: React.FC<Props> = ({
  review,
  isRewindPractice,
  onRewind,
  onNextHand,
  onClose,
}) => {
  const mistakes = review.evaluations.filter((e) => e.grade === 'mistake' || e.grade === 'blunder');

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 backdrop-blur-[2px] p-3">
      <div className="w-full max-w-[406px] max-h-[82vh] overflow-y-auto rounded-2xl bg-[#111827] border border-slate-700 shadow-2xl p-4 space-y-3 animate-deal">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-lg font-black font-mono ${
                  review.actualNetBB > 0
                    ? 'text-emerald-400'
                    : review.actualNetBB < 0
                    ? 'text-rose-400'
                    : 'text-slate-200'
                }`}
              >
                {review.actualNetBB > 0 ? `+${review.actualNetBB}` : review.actualNetBB} BB
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 font-mono">
                理论 EV {review.expectedEvBB >= 0 ? `+${review.expectedEvBB}` : review.expectedEvBB} BB
              </span>
              {isRewindPractice && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                  时光倒流练习
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              本手决策评分：
              {mistakes.length === 0 ? (
                <span className="text-emerald-400 font-semibold">零重大失误 · 纪律满分</span>
              ) : (
                <span className="text-rose-400 font-semibold">
                  发现 {mistakes.length} 处决策漏水（{review.totalEvLossBB} BB EV）
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Lucky Win Warning (Signature Trader Insight!) */}
        {review.isLuckyWin && (
          <div className="rounded-xl bg-amber-950/50 border border-amber-500/50 p-3 flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-bold text-amber-300">
                ⚠️ 危险信号：靠运气赢下来的负 EV 牌！
              </div>
              <p className="text-amber-100/90 leading-relaxed">
                你虽然赢了 +{review.actualNetBB} BB，但决策过程亏损了 {review.totalEvLossBB} BB EV——就像重仓扛单侥幸回本，强烈建议立刻时光倒流重打一遍！
              </p>
            </div>
          </div>
        )}

        {/* Bad Beat Reassurance */}
        {review.isBadBeat && (
          <div className="rounded-xl bg-sky-950/50 border border-sky-500/40 p-3 flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-bold text-sky-300">🛡️ 正常爆冷回撤（Bad Beat）— 稳住别上头！</div>
              <p className="text-sky-100/90 leading-relaxed">
                你的决策质量极佳（理论 EV 蓝线 +{review.expectedEvBB} BB），输掉这池只是短期数学波动，继续坚持你的系统！
              </p>
            </div>
          </div>
        )}

        {/* Decision-by-decision breakdown */}
        <div className="space-y-2">
          {review.evaluations.map((ev, idx) => {
            const isErr = ev.grade === 'mistake' || ev.grade === 'blunder';
            const snap = review.decisionSnapshots[ev.snapshotIndex];
            return (
              <div
                key={idx}
                className={`rounded-xl border p-3 space-y-1.5 text-xs ${
                  isErr
                    ? 'bg-rose-950/25 border-rose-500/40'
                    : 'bg-slate-900/90 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold">
                    {isErr ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span className="text-slate-200">{streetNameZh(ev.street)}</span>
                    <span className="text-slate-400 font-normal">
                      你选了 {ev.heroAction.toUpperCase()}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-bold ${
                      ev.evDiffBB === 0
                        ? 'text-emerald-400'
                        : isErr
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {ev.evDiffBB === 0 ? '最佳 +0' : `${ev.evDiffBB} BB`}
                  </span>
                </div>

                <p className="text-slate-200 leading-relaxed">
                  <RichText text={ev.explanation} />
                </p>

                <div className="flex items-center gap-1 text-[11px] text-sky-300">
                  <TrendingUp className="w-3 h-3 shrink-0" />
                  <span>{ev.tradingAnalogy}</span>
                </div>

                {isErr && snap && (
                  <button
                    type="button"
                    onClick={() => onRewind(snap)}
                    className="mt-1.5 w-full py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    时光倒流：回到这一步重打
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="flex gap-2 pt-1">
          {review.decisionSnapshots.length > 0 && mistakes.length === 0 && (
            <button
              type="button"
              onClick={() => onRewind(review.decisionSnapshots[0])}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重打本手
            </button>
          )}
          <button
            type="button"
            onClick={onNextHand}
            className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
          >
            发下一手牌
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
