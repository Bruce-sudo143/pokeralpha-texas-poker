import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ClipboardCopy,
  ClipboardPaste,
  Download,
  RotateCcw,
  Target,
  Upload,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { useStatsStore } from '../store/useStatsStore';
import { useNavStore } from '../store/useNavStore';
import { useTableStore } from '../store/useTableStore';
import { computeLeakReports, findTopLeaks } from '../coach/leakFinder';
import {
  buildFullBackupJson,
  buildSyncCode,
  copyTextToClipboard,
  importBackupFromText,
} from '../utils/backup';
import { DualEquityChart } from '../components/review/DualEquityChart';
import { PlayingCard } from '../components/common/PlayingCard';

export const ReviewPage: React.FC = () => {
  const hands = useStatsStore((s) => s.hands);
  const clearAllStats = useStatsStore((s) => s.clearAllStats);
  const openLesson = useNavStore((s) => s.openLesson);
  const goToTableWithStage = useNavStore((s) => s.goToTableWithStage);
  const rewindToSnapshot = useTableStore((s) => s.rewindToSnapshot);

  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const leakReports = useMemo(() => computeLeakReports(hands), [hands]);
  const topLeaks = useMemo(() => findTopLeaks(leakReports), [leakReports]);

  const totalDecisions = hands.reduce((s, h) => s + h.evaluations.length, 0);
  const goodDecisions = hands.reduce(
    (s, h) => s + h.evaluations.filter((e) => e.grade === 'optimal' || e.grade === 'acceptable').length,
    0,
  );
  const accuracyPct = totalDecisions > 0 ? Math.round((goodDecisions / totalDecisions) * 100) : 0;
  const luckyWinCount = hands.filter((h) => h.isLuckyWin).length;

  const mistakeHands = useMemo(
    () =>
      [...hands]
        .reverse()
        .filter((h) => h.isLuckyWin || h.totalEvLossBB <= -1.0)
        .slice(0, 15),
    [hands],
  );

  const handleCopySyncCode = async () => {
    const code = buildSyncCode();
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setBackupNotice('✅ 已复制全量同步迁移码！去新装的安卓 App 点击「粘贴迁移码恢复」即可。');
    } else {
      setPasteBoxOpen(true);
      setPasteText(code);
      setBackupNotice('请全选复制下方迁移码，再粘贴到新 App 中恢复。');
    }
  };

  const handleImportPaste = async () => {
    const res = await importBackupFromText(pasteText);
    setBackupNotice(res.ok ? `✅ ${res.message}` : `❌ ${res.message}`);
    if (res.ok) {
      setPasteText('');
      setPasteBoxOpen(false);
    }
  };

  const handleExport = () => {
    const json = buildFullBackupJson(false);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pokeralpha-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice('✅ 已导出完整备份文件（含全部闯关进度 + 双曲线战绩）');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await importBackupFromText(String(reader.result ?? ''));
      setBackupNotice(res.ok ? `✅ ${res.message}` : `❌ ${res.message}`);
    };
    reader.readAsText(file);
  };

  return (
    <div className="p-4 pb-8 space-y-4">
      <div>
        <h1 className="text-xl font-black text-white">交易员复盘台</h1>
        <p className="text-xs text-slate-400 mt-0.5">分离运气波动与决策 Alpha，精准修补漏水点</p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-3">
          <div className="text-[10px] text-slate-400">决策准确率</div>
          <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
            {totalDecisions > 0 ? `${accuracyPct}%` : '—'}
          </div>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-3">
          <div className="text-[10px] text-slate-400">累计实战手数</div>
          <div className="text-xl font-black font-mono text-white mt-0.5">{hands.length}</div>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-3">
          <div className="text-[10px] text-slate-400">抓出侥幸赢牌</div>
          <div className="text-xl font-black font-mono text-amber-300 mt-0.5">{luckyWinCount}</div>
        </div>
      </div>

      {/* Dual Equity Curve */}
      <DualEquityChart hands={hands} />

      {/* Top Leak Alert */}
      {topLeaks.length > 0 && (
        <div className="rounded-2xl bg-rose-950/30 border border-rose-500/35 p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
            <AlertTriangle className="w-4 h-4" />
            最大漏水点诊断（Leak Finder）
          </div>
          {topLeaks.map((leak) => (
            <div
              key={leak.dimension}
              className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/60 p-2.5 border border-rose-500/20"
            >
              <div>
                <div className="text-xs font-bold text-white">
                  {leak.labelZh}（正确率 {leak.accuracyPct}%）
                </div>
                <div className="text-[11px] text-slate-400">
                  {leak.tradingLabelZh} · 累计亏 {leak.totalEvLossBB} BB EV
                </div>
              </div>
              <button
                type="button"
                onClick={() => openLesson(leak.recommendedStageId, 'drills')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1"
              >
                <Target className="w-3.5 h-3.5" />
                特训
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 6-Dimension Breakdown */}
      <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 space-y-3">
        <h3 className="text-sm font-bold text-white">六维实战能力雷达</h3>
        <div className="space-y-2.5">
          {leakReports.map((r) => (
            <div key={r.dimension} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200 font-medium">
                  {r.labelZh}{' '}
                  <span className="text-[10px] text-slate-500">({r.tradingLabelZh})</span>
                </span>
                <span className="font-mono text-xs text-slate-300">
                  {r.totalDecisions > 0 ? `${r.accuracyPct}% (${r.totalDecisions}次)` : '待样本'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    r.totalDecisions === 0
                      ? 'bg-slate-700'
                      : r.accuracyPct >= 80
                      ? 'bg-emerald-400'
                      : r.accuracyPct >= 60
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                  }`}
                  style={{ width: `${r.totalDecisions > 0 ? Math.max(8, r.accuracyPct) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mistake & Lucky Win Hand Book */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-white">错题牌谱本（支持时光倒流重打）</h3>
        {mistakeHands.length === 0 ? (
          <div className="rounded-2xl bg-[#111827] border border-slate-800 p-4 text-xs text-slate-400 text-center">
            暂无重大失误牌谱。去「牌桌」实战，出现负 EV 失误或侥幸赢牌时会自动收录在这里！
          </div>
        ) : (
          mistakeHands.map((h) => {
            const worstEval = [...h.evaluations].sort((a, b) => a.evDiffBB - b.evDiffBB)[0];
            const snap = worstEval ? h.decisionSnapshots[worstEval.snapshotIndex] : h.decisionSnapshots[0];
            return (
              <div
                key={h.handId}
                className="rounded-2xl bg-[#111827] border border-slate-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <PlayingCard card={h.heroCards[0]} size="xs" />
                      <PlayingCard card={h.heroCards[1]} size="xs" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span className="text-amber-300">{h.heroPosition}</span>
                        <span className={h.actualNetBB >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                          实 {h.actualNetBB >= 0 ? `+${h.actualNetBB}` : h.actualNetBB} BB
                        </span>
                        <span className="text-rose-400 font-mono">失误 {h.totalEvLossBB} BB</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {h.isLuckyWin && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                            ⚠️ 侥幸盈利
                          </span>
                        )}
                        {h.rewoundAndFixed && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> 已重打纠错
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {snap && (
                    <button
                      type="button"
                      onClick={() => {
                        rewindToSnapshot(snap, h.handId);
                        goToTableWithStage(h.stageId);
                      }}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      重打
                    </button>
                  )}
                </div>
                {worstEval && (
                  <p className="text-[11px] text-slate-300 bg-slate-900/90 rounded-lg p-2">
                    {worstEval.tradingAnalogy}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Full Sync & Migration Card (Web -> Android APK) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#111827] to-[#0d1c2e] border border-sky-500/35 p-4 space-y-3">
        <div>
          <div className="text-sm font-bold text-white">网页进度 ⇄ 安卓 App 同步迁移</div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            全量同步：14 关闯关解锁 + 卡片/微题成绩 + 实战双曲线 + 错题本，无需重新来过！
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopySyncCode()}
            className="py-2.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <ClipboardCopy className="w-4 h-4" />
            一键复制迁移码
          </button>
          <button
            type="button"
            onClick={() => setPasteBoxOpen((v) => !v)}
            className="py-2.5 px-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <ClipboardPaste className="w-4 h-4" />
            粘贴迁移码恢复
          </button>
        </div>

        {pasteBoxOpen && (
          <div className="space-y-2 pt-1 animate-deal">
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={3}
              placeholder="在此长按粘贴 PA2:... 迁移码或备份 JSON 内容"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 p-2.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-sky-400"
            />
            <button
              type="button"
              onClick={() => void handleImportPaste()}
              className="w-full py-2.5 rounded-xl bg-sky-400 text-slate-950 font-black text-xs"
            >
              立即恢复全部进度与战绩
            </button>
          </div>
        )}

        <div className="flex gap-2 pt-1 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 py-2 rounded-xl bg-slate-800/90 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            导出 JSON 文件
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 py-2 rounded-xl bg-slate-800/90 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1"
          >
            <Upload className="w-3.5 h-3.5" />
            导入 JSON 文件
          </button>
          <button
            type="button"
            onClick={() => void clearAllStats()}
            className="px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs"
            title="清空战绩曲线"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>

        {backupNotice && (
          <div className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-lg px-2.5 py-2 leading-relaxed">
            {backupNotice}
          </div>
        )}
      </div>
    </div>
  );
};
