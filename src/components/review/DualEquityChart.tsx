import React from 'react';
import { HandReviewRecord } from '../../engine/types';

interface Props {
  hands: HandReviewRecord[];
}

export const DualEquityChart: React.FC<Props> = ({ hands }) => {
  if (hands.length === 0) {
    return (
      <div className="rounded-2xl bg-[#111827] border border-slate-800 p-5 text-center space-y-2">
        <div className="text-sm font-bold text-slate-200">交易员双曲线尚未生成</div>
        <p className="text-xs text-slate-400">
          去「牌桌」打完第 1 手牌后，这里将实时绘制你的
          <span className="text-emerald-400 font-semibold"> 实际筹码绿线 </span>
          与
          <span className="text-sky-400 font-semibold"> 理论 EV 蓝线</span>。
        </p>
      </div>
    );
  }

  let cumActual = 0;
  let cumEv = 0;
  const points = [{ idx: 0, actual: 0, ev: 0 }];
  hands.forEach((h, i) => {
    cumActual = Math.round((cumActual + h.actualNetBB) * 10) / 10;
    cumEv = Math.round((cumEv + h.expectedEvBB) * 10) / 10;
    points.push({ idx: i + 1, actual: cumActual, ev: cumEv });
  });

  const allVals = points.flatMap((p) => [p.actual, p.ev, 0]);
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const span = Math.max(4, maxVal - minVal);
  const pad = span * 0.15;
  const yMin = minVal - pad;
  const yMax = maxVal + pad;

  const width = 340;
  const height = 160;
  const xOf = (i: number) => (points.length <= 1 ? 10 : 12 + (i / (points.length - 1)) * (width - 24));
  const yOf = (v: number) => height - 16 - ((v - yMin) / (yMax - yMin)) * (height - 30);

  const actualPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.actual).toFixed(1)}`)
    .join(' ');
  const evPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.ev).toFixed(1)}`)
    .join(' ');
  const zeroY = yOf(0);
  const varianceDiff = Math.round((cumActual - cumEv) * 10) / 10;

  return (
    <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">资金曲线 · 实际 vs 理论 EV</h3>
          <p className="text-[11px] text-slate-400">
            {varianceDiff >= 2
              ? `上风期 (+${varianceDiff} BB 运气溢价) · 保持冷静别飘`
              : varianceDiff <= -2
              ? `下风期 (${varianceDiff} BB 运气回撤) · 蓝线才是真水平`
              : '运气与实力基本吻合 · 稳步积累样本'}
          </p>
        </div>
        <div className="text-right font-mono text-xs">
          <div className="text-emerald-400 font-bold">
            实 {cumActual >= 0 ? `+${cumActual}` : cumActual} BB
          </div>
          <div className="text-sky-400 font-bold">
            EV {cumEv >= 0 ? `+${cumEv}` : cumEv} BB
          </div>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible">
        {/* Zero line */}
        <line
          x1={10}
          x2={width - 10}
          y1={zeroY}
          y2={zeroY}
          stroke="#334155"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <text x={width - 8} y={zeroY - 4} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
          0 BB
        </text>

        {/* Expected EV Blue Line */}
        <path d={evPath} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Actual Green Line */}
        <path d={actualPath} fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* End Dots */}
        <circle
          cx={xOf(points.length - 1)}
          cy={yOf(cumEv)}
          r="3.5"
          fill="#38bdf8"
        />
        <circle
          cx={xOf(points.length - 1)}
          cy={yOf(cumActual)}
          r="3.5"
          fill="#34d399"
        />
      </svg>

      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
            实际筹码（含波动）
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
            理论 EV（真实水平）
          </span>
        </div>
        <span className="font-mono">共 {hands.length} 手</span>
      </div>
    </div>
  );
};
