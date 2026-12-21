// 每週挑戰影片（KJ 2026-12-21）：一週一支，26 週（半年）一輪，走完再從第 1 支重新開始
// 包含原本運動頁的 10 支健康操影片（KJ 2026-12-21）。每週一換新的；第 1 週從 2026-12-21（週一）開始。影片都確認過可以嵌入播放（YouTube oEmbed 200）
import { daysBetween } from './game.ts';
import type { Video } from './tools/elderMoves.ts';

export const CHALLENGE_START = '2026-12-21';
export const CHALLENGE_WEEKS = 26;

export const CHALLENGES: Video[] = [
  { title: '7 分鐘動態拉筋（入門）', youtubeId: 'HnZ16gVXU74', kind: 'demo', minutes: 8, note: '北木健身' },
  { title: '三個下肢肌力動作', youtubeId: 'nbgF_8kinjg', kind: 'demo', minutes: 16, note: '北木健身' },
  { title: '椅子動感操（坐著做）', youtubeId: 'dHL_DkfF3p0', kind: 'demo', minutes: 0, note: '坐著做・繁體中文字幕' },
  { title: '10 分鐘輕鬆有氧（無跳躍、無深蹲）', youtubeId: 'IRO6OY64jp0', kind: 'demo', minutes: 11, note: '北木健身' },
  { title: '「動動生活」國語版', youtubeId: 'FcFmjEjcy7k', kind: 'demo', minutes: 15, note: '國民健康署長者運動' },
  { title: '坐姿伸展＋核心', youtubeId: 'H1QJh6QGPzM', kind: 'demo', minutes: 14, note: '坐著做・北木健身' },
  { title: '椅子平衡訓練', youtubeId: '7PXbOjaK7po', kind: 'demo', minutes: 12, note: '扶椅子・永和耕莘' },
  { title: '懶人全身伸展 10 分鐘', youtubeId: '-KtXq68gVTA', kind: 'demo', minutes: 10 },
  { title: '強腦、防跌、平衡', youtubeId: 'PE7OvVsDN3M', kind: 'demo', minutes: 12 },
  { title: '老身宅宅健康操（國語）', youtubeId: 'uOMXMRzM3J8', kind: 'demo', minutes: 0 },
  { title: '毛巾操（肩頸＋全身）', youtubeId: 'hDs17-mXE-k', kind: 'demo', minutes: 12, note: '準備一條毛巾・北木健身' },
  { title: '全坐姿練腿力', youtubeId: 'p7PVDX5qgJw', kind: 'demo', minutes: 9, note: '坐著做・照護線上' },
  { title: '活力健康操（站著做）', youtubeId: 'OB3078nw4og', kind: 'demo', minutes: 0, note: '繁體中文字幕' },
  { title: '坐姿運動', youtubeId: 'ZXohFTz-Iak', kind: 'demo', minutes: 10, note: '坐著做・AJ 阿鉀教練' },
  { title: '勇骨健身操 30 分鐘（椅子・低衝擊）', youtubeId: '5rO7EoZo2oE', kind: 'demo', minutes: 30 },
  { title: '12 分鐘全身伸展操', youtubeId: 'zF_2-21l0cw', kind: 'demo', minutes: 12, note: '北木健身' },
  { title: '防跌倒健身操', youtubeId: 'YssyD9t3aiw', kind: 'demo', minutes: 12 },
  { title: '「動動生活」台語版', youtubeId: 'rM109-zunNM', kind: 'demo', minutes: 15, note: '國民健康署長者運動' },
  { title: '樂齡運動趣', youtubeId: '_NFyLQxSTiI', kind: 'demo', minutes: 16, note: '國民健康署' },
  { title: '活力長者健康操', youtubeId: 'FUEycvXH3GA', kind: 'demo', minutes: 0 },
  { title: '早安柔軟操', youtubeId: 'YU94zZCP0-Q', kind: 'demo', minutes: 13, note: '北木健身' },
  { title: '坐姿有氧（台語）', youtubeId: 'b3zyxIpNjWg', kind: 'demo', minutes: 18, note: '坐著做・台語教學' },
  { title: '老身宅宅健康操（台語）', youtubeId: '3YuF5Qy94_A', kind: 'demo', minutes: 0 },
  { title: '身腦適能健康操（坐著做）', youtubeId: 'aJ_rYA0tCTc', kind: 'demo', minutes: 27, note: '坐著做・永和耕莘' },
  { title: '高齡者健康操 台語完整版', youtubeId: '-Otr4BlYm2E', kind: 'demo', minutes: 0 },
  { title: '30 分鐘坐姿運動', youtubeId: 'm1Z372sqzsw', kind: 'demo', minutes: 30, note: '坐著做' },
];

/** 這一天是第幾週（1–26），半年走完再從 1 開始 */
export function challengeWeek(date: string): number {
  const w = Math.floor(daysBetween(CHALLENGE_START, date) / 7);
  return (((w % CHALLENGE_WEEKS) + CHALLENGE_WEEKS) % CHALLENGE_WEEKS) + 1;
}

/** 這一週的挑戰影片 */
export function challengeOf(date: string): Video {
  return CHALLENGES[challengeWeek(date) - 1];
}
