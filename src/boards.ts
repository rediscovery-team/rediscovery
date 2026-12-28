// 排行榜快取（KJ 2026-12-21）：為了省資料庫讀取，排行榜由後台每 30 分鐘算一次，存成一份文件給大家讀；
// 只有每月最後一天 23:00–24:00（台北，月結算前 1 小時）才改成即時。
// 後台（scripts/build-boards.ts）每次只讀「上次之後有變動」的公開資料，所以人變多讀取量也不會暴增。
// 這個檔案是純函式，App 和後台共用。

export type Site = 'dailyten' | 'rediscovery';
export const SITES: Site[] = ['dailyten', 'rediscovery'];
export const BOARD_TOP = 100;

/** 排行榜要用到的公開資料欄位（其他欄位不存，文件比較小） */
export type BoardEntry = Record<string, unknown> & { uid: string; name: string };

export interface BoardsDoc {
  month: string; // YYYY-MM
  prev: string;
  updatedAt: number;
  season: BoardEntry[]; // 本季（本月）有資料的人，依本季活力值
  moves: BoardEntry[]; // 本月運動排行榜（0 分不列）
  movesPrev: BoardEntry[]; // 上個月運動排行榜（每月公布結果用）
  /** 全部的人一起完成的總次數（不是只加前 100 名） */
  total?: MovesTotal;
  totalPrev?: MovesTotal;
}

export type MovesTotal = { ex: number; relax: number; ch: number };

export function siteOf(uid: string): Site {
  return uid.startsWith('line:') ? 'dailyten' : 'rediscovery';
}

const key = (prefix: string, month: string) => `${prefix}_${month.replace('-', '')}`;
const num = (e: Record<string, unknown>, k: string) => (typeof e[k] === 'number' ? (e[k] as number) : 0);

/** 上一個月（YYYY-MM） */
export function prevMonthOf(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** 只留排行榜要的欄位，而且只留本月和上個月 */
export function compact(p: Record<string, unknown>, month: string): BoardEntry {
  const prev = prevMonthOf(month);
  const keep = new Set([
    'uid', 'name', 'avatar', 'frame', 'level', 'job', 'division', 'seasonId', 'seasonXp',
    key('season', month), key('moves', month), key('movesBy', month), key('moves', prev), key('movesBy', prev),
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) if (keep.has(k) && v !== undefined) out[k] = v;
  return out as BoardEntry;
}

/** 大家的運動、放鬆、週挑戰次數加總 */
export function totalOf(all: Record<string, unknown>[], month: string): MovesTotal {
  const sum: MovesTotal = { ex: 0, relax: 0, ch: 0 };
  for (const e of all) {
    const by = e[key('movesBy', month)] as Partial<MovesTotal> | undefined;
    sum.ex += by?.ex ?? 0;
    sum.relax += by?.relax ?? 0;
    sum.ch += by?.ch ?? 0;
  }
  return sum;
}

/** 名次：同分同名次（9、9、9、5 分 → 第 1、1、1、4 名），不會因為帳號順序讓同分的人有人拿金牌、有人拿銅牌 */
export function ranksOf(scores: number[]): number[] {
  return scores.map((s) => 1 + scores.filter((x) => x > s).length);
}

/** 從所有人的資料算出一個網站的排行榜 */
export function buildBoards(all: BoardEntry[], site: Site, month: string, now: number): BoardsDoc {
  const prev = prevMonthOf(month);
  const mine = all.filter((e) => siteOf(e.uid) === site);
  const top = (k: string, positiveOnly: boolean) =>
    mine
      .filter((e) => (positiveOnly ? num(e, k) > 0 : k in e))
      .sort((a, b) => num(b, k) - num(a, k) || a.uid.localeCompare(b.uid))
      .slice(0, BOARD_TOP);
  return {
    month,
    prev,
    updatedAt: now,
    season: top(key('season', month), false),
    moves: top(key('moves', month), true),
    movesPrev: top(key('moves', prev), true),
    total: totalOf(mine, month),
    totalPrev: totalOf(mine, prev),
  };
}

/** 現在是不是「月結算前 1 小時」：該月最後一天 23:00 之後（用台北時間的日期與小時） */
export function isLiveWindow(date: string, hour: number): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d === last && hour >= 23;
}
