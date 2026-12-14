// 每日結算（紀錄）：App 端與後台排程（scripts/close-days.ts）共用同一套規則
// 打勾時已經先加過的活力值／屬性／魔晶石（day.xpApplied…）只補差額，不會重複加
import {
  addStats, nextDayStreak, nextQuestState, settleDay, statsDiff,
  type DayEntry, type DayLog, type Profile, type Quest, type SettleResult,
} from './game.ts';
import { EMPTY_COUNTERS } from './achievements.ts';
import { crystalsFromXp } from './shop.ts';

export interface CloseOutcome extends SettleResult {
  xpBefore: number;
  xpAfter: number;
  dayStreak: number;
  activeDates: string[];
  crystals: number;
}

export function closeDay(
  profile: Profile,
  day: DayLog,
  quests: Quest[],
  date: string,
  skipRemaining: boolean,
) {
  const entries: Record<string, DayEntry> = { ...day.entries };
  if (skipRemaining) {
    for (const q of quests) {
      const e = entries[q.id];
      if (!e || e.status === 'pending') entries[q.id] = { ...e, status: (e?.progress ?? 0) > 0 ? 'partial' : 'skipped' };
    }
  }
  const result = settleDay(quests, entries);
  const active = Object.values(result.ratios).some((r) => r > 0);
  const streak = nextDayStreak(profile, date, active);
  const questPatches = quests.map((q) => ({ id: q.id, patch: nextQuestState(q, date, result.ratios[q.id] ?? 0) }));
  const c = { ...EMPTY_COUNTERS, ...(profile.counters ?? {}) };
  // 不扣分：懲罰任務已取消（KJ 2026-12-14），沒完成也不會扣經驗值
  const xpAfter = Math.max(0, profile.xp + result.xp - (day.xpApplied ?? 0));
  const crystals = crystalsFromXp(result.xp) - (day.crystalsApplied ?? 0);
  const profilePatch = {
    xp: xpAfter,
    stats: addStats(profile.stats, statsDiff(result.statGains, day.statsApplied ?? {})),
    ...streak,
    counters: { ...c, settled: c.settled + 1, allClear: c.allClear + (result.allClear ? 1 : 0) },
    penalty: null,
    crystals: Math.max(0, (profile.crystals ?? 0) + crystals),
  };
  const dayDoc: DayLog = {
    entries,
    settled: true,
    xpGained: result.xp,
    statGains: result.statGains,
    allClear: result.allClear,
  };
  const outcome: CloseOutcome = {
    ...result,
    xpBefore: profile.xp,
    xpAfter,
    dayStreak: streak.dayStreak,
    activeDates: streak.activeDates,
    crystals: Math.max(0, crystals),
  };
  return { profilePatch, dayDoc, questPatches, outcome };
}
