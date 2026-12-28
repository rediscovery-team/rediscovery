// 每日結算（紀錄）：App 端與後台排程（scripts/close-days.ts）共用同一套規則
// 打勾時已經先加過的活力值／屬性／魔晶石／排行榜次數（day.xpApplied…）只補差額，不會重複加。
// 結算完也把「加過多少」留在紀錄裡：沒網路時打的勾晚一點才送到、同一天又要重算時，才不會整天的分數再加一次
import {
  addStats, nextDayStreak, nextQuestState, settleDay, statsDiff,
  type DayEntry, type DayLog, type Profile, type Quest, type SettleResult,
} from './game.ts';
import { EMPTY_COUNTERS } from './achievements.ts';
import { movesBy, nextMoves } from './moves.ts';
import { crystalsFromXp } from './shop.ts';

export interface CloseOutcome extends SettleResult {
  xpBefore: number;
  xpAfter: number;
  dayStreak: number;
  activeDates: string[];
  crystals: number;
}

/** quests：目前的活動，加上那天有紀錄、後來拿掉的活動（active = false） */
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
      if (q.active === false) continue;
      const e = entries[q.id];
      if (!e || e.status === 'pending') entries[q.id] = { ...e, status: (e?.progress ?? 0) > 0 ? 'partial' : 'skipped' };
    }
  }
  const result = settleDay(quests, entries, day.clearedWith);
  // 結算只補分、不收回：例如打勾之後又把難度改低，半夜不能把已經拿到的活力值扣掉
  if ((day.xpApplied ?? 0) > result.xp) {
    result.xp = day.xpApplied ?? 0;
    result.statGains = day.statsApplied ?? result.statGains;
  }
  const again = !!day.closedOnce; // 這一天以前結算過，後來才補上離線的紀錄：天數不重複加
  const active = Object.values(result.ratios).some((r) => r > 0);
  const streak = nextDayStreak(profile, date, active);
  const questPatches = quests.map((q) => ({ id: q.id, patch: nextQuestState(q, date, result.ratios[q.id] ?? 0, again) }));
  const c = { ...EMPTY_COUNTERS, ...(profile.counters ?? {}) };
  // 不扣分：懲罰任務已取消（KJ 2026-12-14），沒完成也不會扣經驗值
  const xpAfter = Math.max(0, profile.xp + result.xp - (day.xpApplied ?? 0));
  const crystalsNow = crystalsFromXp(result.xp);
  const crystals = crystalsNow - (day.crystalsApplied ?? 0);
  const byNow = movesBy(quests, entries);
  const profilePatch = {
    xp: xpAfter,
    moves: nextMoves(profile, date, byNow, day.movesByApplied ?? {}, day.movesApplied ?? 0),
    stats: addStats(profile.stats, statsDiff(result.statGains, day.statsApplied ?? {})),
    ...streak,
    counters: { ...c, settled: c.settled + (again ? 0 : 1), allClear: c.allClear + (result.allClear && !day.allClear ? 1 : 0) },
    penalty: null,
    crystals: Math.max(0, (profile.crystals ?? 0) + crystals),
  };
  const dayDoc: DayLog = {
    entries,
    settled: true,
    xpGained: result.xp,
    statGains: result.statGains,
    allClear: result.allClear,
    closedOnce: true,
    ...(day.clearedWith ? { clearedWith: day.clearedWith } : {}),
    xpApplied: result.xp,
    statsApplied: result.statGains,
    crystalsApplied: crystalsNow,
    movesApplied: byNow.ex + byNow.relax + byNow.ch,
    movesByApplied: byNow,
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
