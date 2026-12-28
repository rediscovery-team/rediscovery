// 每月「運動」排行榜（KJ 2026-12-15）：每完成一次運動、伸展（放鬆）或本週挑戰就算 1 分，每月重新計算
// KJ 2026-12-21：本週挑戰也算，三項各一天最多 1 分；每月公布大家運動、放鬆、週挑戰的總次數
import type { DayEntry, Profile, Quest } from './game.ts';

/** 排行榜從 2027 年 1 月開始計分（KJ 2026-12-15）；之前打勾不算 */
export const MOVES_START = '2027-01';

/** 哪些活動算數：名稱有「運動」「伸展」「放鬆」「挑戰」 */
export function isMoveQuest(q: Pick<Quest, 'title'>): boolean {
  return /運動|伸展|放鬆|挑戰/.test(q.title);
}

/** 三類：運動、放鬆、週挑戰 */
export type MoveKind = 'ex' | 'relax' | 'ch';
export type MovesBy = Record<MoveKind, number>;
export const MOVE_KINDS: MoveKind[] = ['ex', 'relax', 'ch'];
export const MOVE_KIND_LABEL: Record<MoveKind, string> = { ex: '運動', relax: '放鬆', ch: '週挑戰' };
export function moveKind(title: string): MoveKind {
  return /挑戰/.test(title) ? 'ch' : /伸展|放鬆/.test(title) ? 'relax' : 'ex';
}

/** 這一天三類各完成幾次（只算固定活動，每類一天最多 1 次） */
export function movesBy(quests: Pick<Quest, 'id' | 'title' | 'fixed'>[], entries: Record<string, DayEntry>): MovesBy {
  const by: MovesBy = { ex: 0, relax: 0, ch: 0 };
  for (const q of quests) {
    if (q.fixed && isMoveQuest(q) && entries[q.id]?.status === 'done') by[moveKind(q.title)] = 1;
  }
  return by;
}

/** 這一天完成了幾個運動／伸展活動：只算固定的「運動」「伸展（放鬆）」，自己另外加的同名活動不算（KJ 2026-12-21） */
export function movesDone(quests: Pick<Quest, 'id' | 'title' | 'fixed'>[], entries: Record<string, DayEntry>): number {
  const by = movesBy(quests, entries);
  return by.ex + by.relax + by.ch;
}

/** 自己新增或修改活動時，名稱不能有「運動」「伸展」「放鬆」「挑戰」（這兩項是固定活動，避免重複加分） */
export function reservedTitle(title: string): boolean {
  return isMoveQuest({ title });
}

/** 排行榜用的欄位名稱，例如 moves_202612 */
export function movesField(month: string): string {
  return `moves_${month.replace('-', '')}`;
}

/** 公開資料裡三類次數的欄位，例如 movesBy_202612 */
export function movesByField(month: string): string {
  return `movesBy_${month.replace('-', '')}`;
}

/** 某個月（YYYY-MM）三類各幾次 */
export function monthMovesBy(p: Pick<Profile, 'moves'>, month: string): MovesBy {
  const m = p.moves?.id === month ? p.moves : undefined;
  return { ex: m?.ex ?? 0, relax: m?.relax ?? 0, ch: m?.ch ?? 0 };
}

/** 上一個月（YYYY-MM） */
export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** 某個月（YYYY-MM）的次數；換月後從 0 開始 */
export function monthMoves(p: Pick<Profile, 'moves'>, month: string): number {
  return p.moves?.id === month ? p.moves.count : 0;
}

/** 打勾／取消後的新次數：用這一天「已算過幾次」來加減，不會重複算 */
export function nextMoves(
  p: Pick<Profile, 'moves'>, date: string, doneNow: MovesBy, applied: Partial<MovesBy>, appliedTotal?: number,
): { id: string; count: number } & MovesBy {
  const month = date.slice(0, 7);
  // 已經進到新的月份，才補上個月最後幾天的紀錄：不能把新月份的次數蓋掉
  if (p.moves && p.moves.id > month) return { id: p.moves.id, count: p.moves.count, ...monthMovesBy(p, p.moves.id) };
  if (month < MOVES_START) return { id: month, count: 0, ex: 0, relax: 0, ch: 0 };
  const old = monthMovesBy(p, month);
  const by = {} as MovesBy;
  for (const k of MOVE_KINDS) by[k] = Math.max(0, old[k] + doneNow[k] - (applied[k] ?? 0));
  const sum = (x: Partial<MovesBy>) => (x.ex ?? 0) + (x.relax ?? 0) + (x.ch ?? 0);
  return { id: month, count: Math.max(0, monthMoves(p, month) + sum(doneNow) - (appliedTotal ?? sum(applied))), ...by };
}
