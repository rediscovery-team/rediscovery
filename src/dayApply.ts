// 「打勾就算」的計算：改一天的紀錄後，算出要加給玩家的活力值、屬性、魔晶石、運動排行榜的差額。
// App（src/store.ts）和 LINE 官方帳號記分的後台（functions/）共用，兩邊才不會算出不一樣的分數。
import { addStats, settleDay, statsDiff, type DayEntry, type DayLog, type Profile, type Quest } from './game.ts';
import { crystalsFromXp } from './shop.ts';
import { movesBy, nextMoves, type MoveKind } from './moves.ts';

export function applyDayChange(profile: Profile, day: DayLog, quests: Quest[], entries: Record<string, DayEntry>, date: string) {
  const result = settleDay(quests, entries);
  const xp = result.xp - (day.xpApplied ?? 0);
  const crystalsNow = crystalsFromXp(result.xp);
  const crystals = crystalsNow - (day.crystalsApplied ?? 0);
  const byNow = movesBy(quests, entries);
  const movesNow = byNow.ex + byNow.relax + byNow.ch;
  // 總數用 movesApplied；分類用 movesByApplied（2027/1 才開始計分，那時每天都有分類紀錄）
  const moves = nextMoves(profile, date, byNow, day.movesByApplied ?? {}, day.movesApplied ?? 0);
  return {
    xp,
    profilePatch: {
      moves,
      xp: Math.max(0, profile.xp + xp),
      stats: addStats(profile.stats, statsDiff(result.statGains, day.statsApplied ?? {})),
      crystals: Math.max(0, (profile.crystals ?? 0) + crystals),
    },
    dayDoc: {
      entries,
      settled: false,
      xpApplied: result.xp,
      statsApplied: result.statGains,
      crystalsApplied: crystalsNow,
      movesApplied: movesNow,
      movesByApplied: byNow,
    } satisfies DayLog,
  };
}

/** LINE 官方帳號按鈕送出的文字：「我做完一次「運動」了！…」「我做完一次「拉伸」了！…」 */
export function checkinKind(text: string): Extract<MoveKind, 'ex' | 'relax'> | null {
  if (/做完.*「運動」/.test(text)) return 'ex';
  if (/做完.*「(拉伸|伸展|放鬆)」/.test(text)) return 'relax';
  return null;
}

/** 固定活動的名稱：運動、伸展（放鬆） */
export const CHECKIN_TITLE: Record<'ex' | 'relax', string> = { ex: '運動', relax: '伸展（放鬆）' };

/**
 * 把今天的「運動」或「伸展（放鬆）」標成完成（分鐘填滿目標）。
 * 已經完成就回傳 null（一天一項最多 1 分，LINE 按鈕和 App 打勾不會重複）。
 */
export function checkinEntries(quests: Quest[], entries: Record<string, DayEntry>, kind: 'ex' | 'relax'): Record<string, DayEntry> | null {
  const q = quests.find((x) => x.fixed && x.active && x.title === CHECKIN_TITLE[kind]);
  if (!q) return null;
  const cur = entries[q.id];
  if (cur?.status === 'done') return null;
  return { ...entries, [q.id]: { status: 'done', ...(q.target ? { progress: Math.max(cur?.progress ?? 0, q.target) } : {}) } };
}
