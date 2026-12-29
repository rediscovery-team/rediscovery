// 2026 年 11、12 月英雄榜（KJ 2026-12-28；和 Notion 一樣留「本月」「上月」兩張長條圖）：12 月還是用 LINE 官方帳號按「運動紀錄」「拉伸紀錄」記分（存在 Notion），
// App 從 2027/1/1 才開始計分，所以這個月直接放 Notion 本月英雄榜的數字。名字是 Notion 公開頁上已經遮過的「榜上名稱」。
// 更新方法：照 Notion 英雄榜「本月」長條圖改 ROWS 和 DEC_UPDATED。
import { ranksOf } from './boards.ts';
import type { MovesBy } from './moves.ts';

export const DEC_MONTH = '2026-12';
export const NOV_MONTH = '2026-11';
/** 數字更新到哪一天（畫面上會顯示） */
export const DEC_UPDATED = '12/29';

/** 12 月：名字、運動、拉伸 */
const ROWS: [string, number, number][] = [
  ['黛Ｏ 주대화', 27, 28],
  ['秋Ｏ', 29, 25],
  ['陳Ｏ芳', 15, 28],
  ['張Ｏ榛-新', 18, 17],
  ['楊Ｏ銘', 28, 1],
  ['Kim Shao 聿Ｏ', 15, 11],
  ['梁Ｏ鐘', 9, 9],
  ['蘇Ｏ華', 14, 0],
  ['中和永恩丁中怡Ｏ任', 6, 7],
  ['中華長照協會社工志工組黃Ｏ錦', 6, 7],
  ['🌟凱Ｏ（KJ）☀️', 8, 5],
  ['YU YU', 3, 5],
  ['𝓛𝓾𝓬𝓪𝓼', 4, 3],
];

/** 11 月（最終）：名字、運動、拉伸 */
const NOV_ROWS: [string, number, number][] = [
  ['黛Ｏ 주대화', 29, 29],
  ['秋Ｏ', 29, 25],
  ['陳Ｏ芳', 22, 30],
  ['中華長照協會社工志工組黃Ｏ錦', 21, 21],
  ['梁Ｏ鐘', 19, 19],
  ['楊Ｏ銘', 30, 2],
  ['Kim Shao 聿Ｏ', 16, 15],
  ['貴Ｏ', 0, 28],
  ['張Ｏ榛-新', 9, 17],
  ['YU YU', 5, 13],
  ['lilian', 9, 2],
  ['蘇Ｏ華', 7, 0],
];

/** 這個月份有沒有放 Notion 的數字（2027 年 1 月起由 App 自己計分） */
export const hasLineBoard = (month: string) => month === DEC_MONTH || month === NOV_MONTH;

export interface DecRow { name: string; score: number; by: MovesBy; rank: number }

export function lineBoard(month: string): DecRow[] {
  const rows = (month === NOV_MONTH ? NOV_ROWS : ROWS).map(([name, ex, relax]) => ({ name, score: ex + relax, by: { ex, relax, ch: 0 } })).sort((a, b) => b.score - a.score);
  const ranks = ranksOf(rows.map((r) => r.score));
  return rows.map((r, i) => ({ ...r, rank: ranks[i] }));
}
