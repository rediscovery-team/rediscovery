// 每月「運動・伸展」排行榜（KJ 2026-12-15）：每完成一次運動或伸展（放鬆）就算 1 次，每月重新計算
import type { DayEntry, Profile, Quest } from './game.ts';

/** 排行榜從 2027 年 1 月開始計分（KJ 2026-12-15）；之前打勾不算 */
export const MOVES_START = '2027-01';

/** 哪些活動算數：名稱有「運動」「伸展」「放鬆」 */
export function isMoveQuest(q: Pick<Quest, 'title'>): boolean {
  return /運動|伸展|放鬆/.test(q.title);
}

/** 這一天完成了幾個運動／伸展活動：只算固定的「運動」「伸展（放鬆）」，自己另外加的同名活動不算（KJ 2026-12-21） */
export function movesDone(quests: Pick<Quest, 'id' | 'title' | 'fixed'>[], entries: Record<string, DayEntry>): number {
  return quests.filter((q) => q.fixed && isMoveQuest(q) && entries[q.id]?.status === 'done').length;
}

/** 自己新增或修改活動時，名稱不能有「運動」「伸展」「放鬆」（這兩項是固定活動，避免重複加分） */
export function reservedTitle(title: string): boolean {
  return isMoveQuest({ title });
}

/** 排行榜用的欄位名稱，例如 moves_202612 */
export function movesField(month: string): string {
  return `moves_${month.replace('-', '')}`;
}

/** 某個月（YYYY-MM）的次數；換月後從 0 開始 */
export function monthMoves(p: Pick<Profile, 'moves'>, month: string): number {
  return p.moves?.id === month ? p.moves.count : 0;
}

/** 打勾／取消後的新次數：用這一天「已算過幾次」來加減，不會重複算 */
export function nextMoves(p: Pick<Profile, 'moves'>, date: string, doneNow: number, applied: number): { id: string; count: number } {
  const month = date.slice(0, 7);
  if (month < MOVES_START) return { id: month, count: 0 };
  return { id: month, count: Math.max(0, monthMoves(p, month) + doneNow - applied) };
}
