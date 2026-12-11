import React, { useEffect, useMemo, useState } from 'react';
import {
  Radar,
  EyeOff,
  SlidersHorizontal,
  Zap,
  RotateCcw,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { useTableStore } from '../store/useTableStore';
import { useUserStore } from '../store/useUserStore';
import { useNavStore } from '../store/useNavStore';
import { getLegalActions } from '../engine/gameMachine';
import { streetNameZh } from '../engine/odds';
import { computeCoachRadar } from '../coach/radar';
import { AI_PROFILES } from '../ai/profiles';
import { STAGE_MAP } from '../curriculum/stages';
import { PlayingCard } from '../components/common/PlayingCard';
import { CoachRadarPanel } from '../components/table/CoachRadarPanel';
import { HandReviewModal } from '../components/table/HandReviewModal';

async function lightHaptic() {
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Web browser fallback: ignore
  }
}

// Seat layout around vertical oval felt for AI seats 1..5
const AI_SEAT_POSITIONS: Record<number, string> = {
  1: 'bottom-[26%] left-1.5',
  2: 'top-[18%] left-1.5',
  3: 'top-1.5 left-1/2 -translate-x-1/2',
  4: 'top-[18%] right-1.5',
  5: 'bottom-[26%] right-1.5',
};

export const TablePage: React.FC = () => {
  const game = useTableStore((s) => s.game);
  const activeStageId = useTableStore((s) => s.activeStageId);
  const handCounter = useTableStore((s) => s.handCounter);
  const latestReview = useTableStore((s) => s.latestReview);
  const isRewindPractice = useTableStore((s) => s.isRewindPractice);
  const fastMode = useTableStore((s) => s.fastMode);
  const heroAct = useTableStore((s) => s.heroAct);
  const dealNextHand = useTableStore((s) => s.dealNextHand);
  const startNewSession = useTableStore((s) => s.startNewSession);
  const rewindToSnapshot = useTableStore((s) => s.rewindToSnapshot);
  const dismissReview = useTableStore((s) => s.dismissReview);
  const toggleFastMode = useTableStore((s) => s.toggleFastMode);

  const coachRadarEnabled = useUserStore((s) => s.coachRadarEnabled);
  const toggleCoachRadar = useUserStore((s) => s.toggleCoachRadar);
  const displayUnit = useUserStore((s) => s.displayUnit);
  const toggleDisplayUnit = useUserStore((s) => s.toggleDisplayUnit);
  const plainLanguageMode = useUserStore((s) => s.plainLanguageMode);
  const anteEnabled = useUserStore((s) => s.anteEnabled);
  const toggleAnte = useUserStore((s) => s.toggleAnte);
  const limpHeavyEnabled = useUserStore((s) => s.limpHeavyEnabled);
  const toggleLimpHeavy = useUserStore((s) => s.toggleLimpHeavy);
  const openGlossary = useNavStore((s) => s.openGlossary);

  const [showSettings, setShowSettings] = useState(false);
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [raiseTarget, setRaiseTarget] = useState(0);

  // Kick AI loop on initial mount if seat 0 isn't acting first
  useEffect(() => {
    if (!game.isHandOver && game.activeSeat !== null && game.activeSeat !== 0) {
      startNewSession(activeStageId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const legal = useMemo(() => getLegalActions(game), [game]);
  const radar = useMemo(() => (coachRadarEnabled ? computeCoachRadar(game) : null), [coachRadarEnabled, game]);
  const isHeroTurn = !game.isHandOver && game.activeSeat === 0;
  const hero = game.players[0];
  const bb = game.rules.bigBlind;
  const stage = activeStageId ? STAGE_MAP[activeStageId] : undefined;

  useEffect(() => {
    setRaiseOpen(false);
    setRaiseTarget(legal.minBetOrRaiseTo);
  }, [game.handId, game.street, game.actions.length, legal.minBetOrRaiseTo]);

  const fmtAmt = (chips: number) =>
    displayUnit === 'bb' ? `${Math.round((chips / bb) * 10) / 10} BB` : `${chips}`;

  const doHeroAction = (action: Parameters<typeof heroAct>[0], target?: number) => {
    void lightHaptic();
    heroAct(action, target);
  };

  const quickSizings = useMemo(() => {
    const minT = legal.minBetOrRaiseTo;
    const maxT = legal.maxBetOrRaiseTo;
    const clamp = (v: number) => Math.max(minT, Math.min(maxT, Math.round(v)));
    if (game.street === 'preflop' && game.currentHighestBet <= bb) {
      return [
        { label: '2.5 BB', val: clamp(bb * 2.5) },
        { label: '3 BB', val: clamp(bb * 3) },
        { label: '4 BB', val: clamp(bb * 4) },
        { label: 'All-in', val: maxT },
      ];
    }
    const basePot = game.pot + legal.callAmount;
    return [
      { label: '1/3 池', val: clamp(game.currentHighestBet + basePot * 0.33) },
      { label: '1/2 池', val: clamp(game.currentHighestBet + basePot * 0.5) },
      { label: '2/3 池', val: clamp(game.currentHighestBet + basePot * 0.67) },
      { label: '满池', val: clamp(game.currentHighestBet + basePot) },
      { label: 'All-in', val: maxT },
    ];
  }, [game.street, game.currentHighestBet, game.pot, legal, bb]);

  return (
    <div className="h-full flex flex-col bg-[#080d17] relative overflow-hidden">
      {/* Top Toolbar */}
      <div className="shrink-0 px-3 pt-2.5 pb-2 flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0b101b]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-black text-white truncate">
              {stage ? `${stage.code} 专项桌` : '6-Max 常规训练桌'}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
              #{handCounter}
            </span>
            {game.rules.ante > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                Ante
              </span>
            )}
          </div>
          {isRewindPractice && (
            <div className="text-[10px] text-amber-300 flex items-center gap-1">
              <RotateCcw className="w-3 h-3" /> 时光倒流重打中（不计入正式曲线）
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleCoachRadar}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition ${
              coachRadarEnabled
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {coachRadarEnabled ? <Radar className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {coachRadarEnabled ? '教练开' : '盲测'}
          </button>

          <button
            type="button"
            onClick={toggleFastMode}
            className={`p-1.5 rounded-lg border ${
              fastMode
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
            title="加速 AI 节奏"
          >
            <Zap className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={openGlossary}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300"
            title="扑克黑话速查"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300"
            title="牌桌设置"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Table Rules Drawer */}
      {showSettings && (
        <div className="shrink-0 px-3 py-2.5 bg-slate-900 border-b border-slate-800 space-y-2 text-xs animate-deal">
          <div className="flex items-center justify-between">
            <span className="text-slate-300">筹码计价单位</span>
            <button
              type="button"
              onClick={toggleDisplayUnit}
              className="px-2.5 py-1 rounded-lg bg-slate-800 text-emerald-300 font-bold"
            >
              {displayUnit === 'bb' ? '大盲 (BB)' : '筹码数 (1/2)'}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-300">本土前注 (Ante 0.5BB)</span>
            <button
              type="button"
              onClick={() => {
                toggleAnte();
                startNewSession(activeStageId);
              }}
              className={`px-2.5 py-1 rounded-lg font-bold ${
                anteEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {anteEnabled ? '已开启' : '关闭'}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-300">本土多人爱平跟 (Limp 局)</span>
            <button
              type="button"
              onClick={() => {
                toggleLimpHeavy();
                startNewSession(activeStageId);
              }}
              className={`px-2.5 py-1 rounded-lg font-bold ${
                limpHeavyEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {limpHeavyEnabled ? '已开启' : '关闭'}
            </button>
          </div>
        </div>
      )}

      {/* Main Felt Arena */}
      <div className="flex-1 relative flex flex-col justify-between py-2 min-h-0">
        {/* Poker Oval Table */}
        <div className="relative flex-1 mx-2.5 my-1 rounded-[46px] poker-felt border-[4px] border-[#1f2f2b] flex flex-col items-center justify-center">
          {/* Inner Felt Trim */}
          <div className="absolute inset-3 rounded-[36px] border border-emerald-400/15 pointer-events-none" />

          {/* AI Seats 1..5 */}
          {game.players.slice(1).map((p) => {
            const isActive = game.activeSeat === p.seatIndex;
            const isDealer = game.dealerSeat === p.seatIndex;
            const isWinner = game.winners?.some((w) => w.seatIndex === p.seatIndex);
            const profile = p.aiProfile ? AI_PROFILES[p.aiProfile] : null;
            const vpip = p.totalHands > 0 ? Math.round((p.vpipHands / p.totalHands) * 100) : 0;
            const pfr = p.totalHands > 0 ? Math.round((p.pfrHands / p.totalHands) * 100) : 0;
            const showCards = game.isHandOver && !p.folded && game.players.filter((pl) => !pl.folded).length >= 2;

            return (
              <div
                key={p.seatIndex}
                className={`absolute ${AI_SEAT_POSITIONS[p.seatIndex]} z-10 flex flex-col items-center w-[98px]`}
              >
                {/* Cards */}
                {!p.folded && (
                  <div className="flex -space-x-2 mb-[-6px] z-0">
                    {showCards && p.holeCards.length === 2 ? (
                      <>
                        <PlayingCard card={p.holeCards[0]} size="xs" />
                        <PlayingCard card={p.holeCards[1]} size="xs" />
                      </>
                    ) : (
                      <>
                        <PlayingCard faceDown size="xs" />
                        <PlayingCard faceDown size="xs" />
                      </>
                    )}
                  </div>
                )}

                {/* Seat Pill */}
                <div
                  className={`relative z-10 w-full rounded-xl px-2 py-1.5 border text-center transition ${
                    p.folded
                      ? 'bg-slate-950/60 border-slate-800/70 opacity-45'
                      : isWinner
                      ? 'bg-emerald-950/90 border-amber-400 shadow-lg shadow-amber-400/25'
                      : isActive
                      ? 'bg-slate-900 border-emerald-400 shadow-md shadow-emerald-400/25'
                      : 'bg-slate-900/90 border-slate-700/80'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-200 truncate">{p.name}</span>
                    <span className="font-mono text-[9px] px-1 rounded bg-slate-800 text-amber-300">
                      {p.position}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-0.5 text-[10px]">
                    <span className="font-mono text-emerald-300 font-bold">{fmtAmt(p.stack)}</span>
                    {coachRadarEnabled && profile ? (
                      <span className={`text-[9px] px-1 rounded border ${profile.color}`}>
                        {profile.badgeZh}
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400 font-mono">
                        {vpip}/{pfr}
                      </span>
                    )}
                  </div>

                  {isDealer && (
                    <span className="absolute -top-2 -right-2 w-4.5 h-4.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black flex items-center justify-center shadow">
                      D
                    </span>
                  )}
                </div>

                {/* Action / Current Bet Tag */}
                {(p.lastActionLabel || p.currentBet > 0) && (
                  <div className="mt-1 px-2 py-0.5 rounded-full bg-black/70 border border-slate-700 text-[10px] text-amber-200 font-mono whitespace-nowrap">
                    {p.lastActionLabel ?? fmtAmt(p.currentBet)}
                  </div>
                )}
              </div>
            );
          })}

          {/* Center Pot + Board Cards */}
          <div className="flex flex-col items-center gap-2 z-0 -mt-2">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-black/45 text-[10px] text-emerald-200 font-semibold">
                {streetNameZh(game.street)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-xs font-mono font-black text-amber-300">
                底池 {fmtAmt(game.pot)}
              </span>
            </div>

            {/* 5 Board Slots */}
            <div className="flex items-center gap-1.5 min-h-[54px]">
              {[0, 1, 2, 3, 4].map((idx) =>
                game.board[idx] ? (
                  <PlayingCard key={`${game.handId}-b-${idx}`} card={game.board[idx]} size="sm" />
                ) : (
                  <div
                    key={idx}
                    className="w-9 h-13 rounded-md border border-dashed border-emerald-200/20 bg-black/15"
                  />
                ),
              )}
            </div>

            {/* Winner Banner */}
            {game.isHandOver && game.winners && (
              <div className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black shadow-lg animate-deal">
                {game.winners
                  .map((w) => `${game.players[w.seatIndex].name} 赢 ${fmtAmt(w.amountWon)} (${w.handLabel})`)
                  .join(' · ')}
              </div>
            )}
          </div>

          {/* Hero Seat (Bottom Center inside felt) */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex flex-col items-center z-10">
            {hero.currentBet > 0 && !game.isHandOver && (
              <div className="mb-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-mono text-emerald-200">
                已投入 {fmtAmt(hero.currentBet)}
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <div className="flex gap-1.5">
                {hero.holeCards.length === 2 && (
                  <>
                    <PlayingCard card={hero.holeCards[0]} size="md" dimmed={hero.folded} />
                    <PlayingCard card={hero.holeCards[1]} size="md" dimmed={hero.folded} />
                  </>
                )}
              </div>
              <div
                className={`rounded-xl px-2.5 py-1.5 border ${
                  isHeroTurn
                    ? 'bg-slate-900 border-emerald-400 shadow-lg shadow-emerald-500/25'
                    : 'bg-slate-900/90 border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-white">我</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black">
                    {hero.position}
                  </span>
                  {game.dealerSeat === 0 && (
                    <span className="text-[10px] px-1 rounded-full bg-white text-slate-950 font-black">
                      D
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                  {fmtAmt(hero.stack)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Coach Radar Overlay (when enabled & Hero hasn't folded) */}
        {coachRadarEnabled && !game.isHandOver && <CoachRadarPanel radar={radar} />}
      </div>

      {/* Bottom Action Controls (Thumb Hot Zone) */}
      <div className="shrink-0 bg-[#0b101b] border-t border-slate-800 px-3 py-2.5 space-y-2">
        {game.isHandOver ? (
          <div className="flex gap-2">
            {latestReview === null && (
              <button
                type="button"
                onClick={dealNextHand}
                className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
              >
                发下一手牌
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : !isHeroTurn ? (
          <div className="py-3 text-center text-xs text-slate-400 font-medium">
            对手思考行动中…
          </div>
        ) : (
          <>
            {/* Expandable Raise Sizing Strip */}
            {raiseOpen && (legal.canBet || legal.canRaise) && (
              <div className="rounded-xl bg-slate-900 border border-slate-700 p-2.5 space-y-2 animate-deal">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {legal.canBet ? '下注到' : '加注到'}
                  </span>
                  <span className="font-mono font-black text-amber-300 text-sm">
                    {fmtAmt(raiseTarget)}
                  </span>
                </div>
                <input
                  type="range"
                  min={legal.minBetOrRaiseTo}
                  max={legal.maxBetOrRaiseTo}
                  step={1}
                  value={raiseTarget}
                  onChange={(e) => setRaiseTarget(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
                <div className="flex gap-1.5">
                  {quickSizings.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => setRaiseTarget(q.val)}
                      className={`flex-1 py-1 rounded-lg text-[11px] font-bold border ${
                        raiseTarget === q.val
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Primary 3 Action Buttons */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!legal.canFold}
                onClick={() => doHeroAction('fold')}
                className="py-3 rounded-xl bg-rose-950/70 disabled:opacity-30 border border-rose-500/40 text-rose-200 font-bold text-sm active:scale-95 transition"
              >
                {plainLanguageMode ? '弃牌止损' : '弃牌'}
              </button>

              {legal.canCheck ? (
                <button
                  type="button"
                  onClick={() => doHeroAction('check')}
                  className="py-3 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 font-bold text-sm active:scale-95 transition"
                >
                  {plainLanguageMode ? '过牌看牌' : '过牌'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!legal.canCall}
                  onClick={() => doHeroAction('call')}
                  className="py-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold text-sm active:scale-95 transition"
                >
                  跟注 {fmtAmt(legal.callAmount)}
                </button>
              )}

              {legal.canBet || legal.canRaise ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!raiseOpen) {
                      setRaiseOpen(true);
                    } else {
                      doHeroAction(legal.canBet ? 'bet' : 'raise', raiseTarget);
                    }
                  }}
                  className="py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm active:scale-95 transition"
                >
                  {raiseOpen
                    ? `确认 ${fmtAmt(raiseTarget)}`
                    : legal.canBet
                    ? '下注'
                    : '加注'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!legal.canAllIn}
                  onClick={() => doHeroAction('allin')}
                  className="py-3 rounded-xl bg-amber-500 text-slate-950 font-black text-sm disabled:opacity-30"
                >
                  All-in
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* End-of-Hand Instant Coach Diagnosis & Rewind Modal */}
      {latestReview && (
        <HandReviewModal
          review={latestReview}
          isRewindPractice={isRewindPractice}
          onRewind={(snap) => rewindToSnapshot(snap, latestReview.handId)}
          onNextHand={dealNextHand}
          onClose={dismissReview}
        />
      )}
    </div>
  );
};
