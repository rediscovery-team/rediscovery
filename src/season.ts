// 月賽季：每個月一季，依本季 XP 晉級或降級（純函式，方便測試）
import { daysBetween, todayKey, type Profile, type SeasonState } from './game.ts';

export const DIVISIONS = [
  { name: '青銅', color: '#d08b5b' },
  { name: '白銀', color: '#cbd5e1' },
  { name: '黃金', color: '#facc15' },
  { name: '鑽石', color: '#67e8f9' },
  { name: '大師', color: '#c084fc' },
] as const;

/** 本季 XP 達到這個數字，下一季晉級（大師沒有上限） */
export const PROMOTE_AT = [1500, 2500, 3500, 4500, Infinity];
/** 本季 XP 低於這個數字，下一季降級（青銅不會再降） */
export const KEEP_AT = [0, 600, 1000, 1500, 2000];

export function seasonId(date: string = todayKey()): string {
  return date.slice(0, 7);
}

/** 排行榜用的欄位名稱，例如 season_202612 */
export function seasonField(id: string): string {
  return `season_${id.replace('-', '')}`;
}

export function seasonLabel(id: string): string {
  const [y, m] = id.split('-');
  return `${y} 年 ${Number(m)} 月賽季`;
}

/** 本季還剩幾天（含今天） */
export function seasonDaysLeft(date: string = todayKey()): number {
  const [y, m] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return daysBetween(date, last) + 1;
}

export function seasonXp(p: Pick<Profile, 'xp' | 'season'>): number {
  return p.season ? Math.max(0, p.xp - p.season.baseXp) : 0;
}

export function nextDivision(division: number, xp: number): number {
  if (xp >= PROMOTE_AT[division]) return Math.min(DIVISIONS.length - 1, division + 1);
  if (division > 0 && xp < KEEP_AT[division]) return division - 1;
  return division;
}

export interface SeasonResult {
  id: string;
  xp: number;
  division: number;
  next: number;
  rewards: string[];
}

/** 賽季獎勵：完成賽季拿到該組別的頭像外框；晉級再加一張桌布 */
export function seasonRewards(division: number, next: number): string[] {
  const out = [`frame-d${division}`];
  if (next > division) out.push(`wall-d${next}`);
  return out;
}

/**
 * 打開 App 時檢查賽季：
 * - 第一次：建立本季
 * - 跨月：結算上一季（晉級／降級＋獎勵），開新的一季
 */
export function rolloverSeason(p: Pick<Profile, 'xp' | 'season'>, date: string = todayKey()): { season: SeasonState; result: SeasonResult | null } | null {
  const id = seasonId(date);
  if (!p.season) return { season: { id, baseXp: p.xp, division: 0 }, result: null };
  if (p.season.id === id) return null;
  const xp = seasonXp(p);
  const next = nextDivision(p.season.division, xp);
  return {
    season: { id, baseXp: p.xp, division: next },
    result: { id: p.season.id, xp, division: p.season.division, next, rewards: seasonRewards(p.season.division, next) },
  };
}

/** 晉級還差多少 XP；大師回傳 null */
export function toPromote(division: number, xp: number): number | null {
  const goal = PROMOTE_AT[division];
  return Number.isFinite(goal) ? Math.max(0, goal - xp) : null;
}
