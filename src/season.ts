// 月賽季：每個月一季，依本季 XP 晉級或降級（純函式，方便測試）
import { daysBetween, todayKey, type Profile, type SeasonState } from './game.ts';
import { itemOf } from './shop.ts';

/** color：深色底用；ink：長輩版的白底用（白銀、黃金的原色在白底上幾乎看不見） */
export const DIVISIONS = [
  { name: '青銅', color: '#d08b5b', ink: '#8a4b1a' },
  { name: '白銀', color: '#cbd5e1', ink: '#475569' },
  { name: '黃金', color: '#facc15', ink: '#854d0e' },
  { name: '鑽石', color: '#67e8f9', ink: '#0e7490' },
  { name: '大師', color: '#c084fc', ink: '#7e22ce' },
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
  // 同一個月，或日期比現在的賽季還早（補上個月的紀錄、手機日期不對）：不動
  if (p.season.id >= id) return null;
  const xp = seasonXp(p);
  const next = nextDivision(p.season.division, xp);
  return {
    season: { id, baseXp: p.xp, division: next },
    result: { id: p.season.id, xp, division: p.season.division, next, rewards: seasonRewards(p.season.division, next) },
  };
}

/**
 * 換月要寫的東西：玩家資料、賽季紀錄、訊息中心的通知。
 * 打開 App（store.ts syncSeason）和 LINE 官方帳號記分（server/lineOa.ts）共用，
 * 不然只用 LINE 按鈕的人，1 月的活力值會一直算在 12 月。
 */
export function seasonPatch(p: Pick<Profile, 'xp' | 'season' | 'owned' | 'frame'>, date: string = todayKey()) {
  const r = rolloverSeason(p, date);
  if (!r) return null;
  const patch: Partial<Profile> = { season: r.season };
  if (!r.result) return { patch, result: null, text: '' };
  const { id, xp, division, next, rewards } = r.result;
  patch.owned = Array.from(new Set([...(p.owned ?? []), ...rewards]));
  // 長輩版沒有商店，拿到的外框直接換上；自己在商店買的外框不動
  const frame = `frame-d${division}`;
  const wear = !p.frame || /^frame-d\d$/.test(p.frame);
  if (wear) patch.frame = frame;
  const move = next > division ? `升上${DIVISIONS[next].name}組` : next < division ? `降到${DIVISIONS[next].name}組` : `留在${DIVISIONS[next].name}組`;
  const text = `${Number(id.slice(5))} 月結算：這個月累積 ${xp.toLocaleString('en-US')} 活力值，${move}。${wear ? '頭像換上了' : '拿到了'}「${itemOf(frame)?.name ?? '外框'}」。`;
  return { patch, result: r.result, text };
}

/** 晉級還差多少 XP；大師回傳 null */
export function toPromote(division: number, xp: number): number | null {
  const goal = PROMOTE_AT[division];
  return Number.isFinite(goal) ? Math.max(0, goal - xp) : null;
}
