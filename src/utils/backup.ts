import { HandReviewRecord } from '../engine/types';
import { useUserStore } from '../store/useUserStore';
import { useStatsStore } from '../store/useStatsStore';

export interface FullBackupPayload {
  schemaVersion: 2;
  exportedAt: string;
  user: Record<string, unknown>;
  hands: HandReviewRecord[];
}

const SYNC_PREFIX = 'PA2:';

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Strips bulky deckRemaining arrays from snapshots to keep Sync Code super lightweight
 * while preserving full curves, evaluations, and mistake replay info.
 */
function compactHandsForSync(hands: HandReviewRecord[]): HandReviewRecord[] {
  return hands.slice(-120).map((h) => ({
    ...h,
    decisionSnapshots: h.isLuckyWin || h.totalEvLossBB <= -1.0 ? h.decisionSnapshots.slice(0, 2) : [],
  }));
}

export function buildFullBackupJson(compact = false): string {
  const u = useUserStore.getState();
  const hands = useStatsStore.getState().hands;
  const payload: FullBackupPayload = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    user: {
      onboardingCompleted: u.onboardingCompleted,
      plainLanguageMode: u.plainLanguageMode,
      coachRadarEnabled: u.coachRadarEnabled,
      displayUnit: u.displayUnit,
      anteEnabled: u.anteEnabled,
      limpHeavyEnabled: u.limpHeavyEnabled,
      streakDays: u.streakDays,
      lastActiveDate: u.lastActiveDate,
      stageProgress: u.stageProgress,
      dailyGoal: u.dailyGoal,
    },
    hands: compact ? compactHandsForSync(hands) : hands,
  };
  return JSON.stringify(payload);
}

export function buildSyncCode(): string {
  return `${SYNC_PREFIX}${utf8ToBase64(buildFullBackupJson(true))}`;
}

export async function importBackupFromText(rawInput: string): Promise<{
  ok: boolean;
  message: string;
  restoredHands: number;
}> {
  try {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { ok: false, message: '请输入或粘贴迁移码 / 备份 JSON', restoredHands: 0 };
    }

    let jsonText = trimmed;
    if (trimmed.startsWith(SYNC_PREFIX)) {
      jsonText = base64ToUtf8(trimmed.slice(SYNC_PREFIX.length).replace(/\s+/g, ''));
    }

    const parsed = JSON.parse(jsonText);
    if (!parsed?.user?.stageProgress) {
      return { ok: false, message: '数据格式无效，请确认完整复制了迁移码', restoredHands: 0 };
    }

    const userOk = useUserStore.getState().importSnapshotJson(jsonText);
    if (!userOk) {
      return { ok: false, message: '关卡进度解析失败', restoredHands: 0 };
    }

    let restoredHands = 0;
    if (Array.isArray(parsed.hands)) {
      await useStatsStore.getState().replaceAllHands(parsed.hands as HandReviewRecord[]);
      restoredHands = parsed.hands.length;
    }

    return {
      ok: true,
      message: `同步成功！已恢复全部闯关进度${restoredHands > 0 ? `与 ${restoredHands} 手实战双曲线记录` : ''}。`,
      restoredHands,
    };
  } catch {
    return { ok: false, message: '迁移码解析失败，请确认没有漏复制首尾字符', restoredHands: 0 };
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
