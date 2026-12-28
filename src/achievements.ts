// 成就系統：定義與解鎖判定（純函式）
import { ATTRS, levelInfo, type Profile, type Quest } from './game.ts';

/** 累計數字：存在玩家資料 profile.counters，結算或使用工具時累加 */
export interface Counters {
  settled: number; // 已結算天數
  allClear: number; // 全數完成的天數
  workouts: number; // 鍛煉次數
  focusMin: number; // 累積專注分鐘
  journals: number; // 日記篇數
}

export const EMPTY_COUNTERS: Counters = { settled: 0, allClear: 0, workouts: 0, focusMin: 0, journals: 0 };

export type Tier = 1 | 2 | 3 | 4; // 銅、銀、金、傳說

/** color：深色底用；ink：長輩版的白底用（銀、金的原色在白底上幾乎看不見） */
export const TIER: Record<Tier, { name: string; color: string; ink: string; xp: number }> = {
  1: { name: '銅', color: '#d08b5b', ink: '#8a4b1a', xp: 20 },
  2: { name: '銀', color: '#cbd5e1', ink: '#475569', xp: 50 },
  3: { name: '金', color: '#facc15', ink: '#854d0e', xp: 100 },
  4: { name: '傳說', color: '#c084fc', ink: '#7e22ce', xp: 200 },
};

export interface Facts {
  level: number;
  bestDayStreak: number;
  questBest: number; // 單一任務最長連續
  stats: Profile['stats'];
  counters: Counters;
  tour: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  glyph: string; // 徽章中央的字
  tier: Tier;
  group: '起步' | '連續' | '成長' | '習慣' | '工具';
  /** 回傳 [目前, 目標] 用來顯示進度 */
  progress: (f: Facts) => [number, number];
  /** 長輩版的說法（沒寫就用原本的） */
  elder?: { title?: string; desc: string; glyph?: string };
  /** 要用鍛煉、專注、日記工具才拿得到：長輩版沒有這些工具 */
  toolOnly?: boolean;
}

const at = (n: number, goal: number): [number, number] => [Math.min(n, goal), goal];

export const ACHIEVEMENTS: Achievement[] = [
  // 起步
  { id: 'tour', title: '系統說明書', desc: '看完新手導覽', glyph: '導', tier: 1, group: '起步', progress: (f) => at(f.tour ? 1 : 0, 1), elder: { title: '學會使用', desc: '看完使用說明', glyph: '學' } },
  { id: 'first-settle', title: '系統啟動', desc: '第一次完成每日結算', glyph: '啟', tier: 1, group: '起步', progress: (f) => at(f.counters.settled, 1), elder: { title: '踏出第一步', desc: '有了第一天的紀錄', glyph: '步' } },
  { id: 'first-clear', title: '全數清除', desc: '一天內完成所有任務', glyph: '清', tier: 1, group: '起步', progress: (f) => at(f.counters.allClear, 1), elder: { title: '全部做完', desc: '一天內做完所有活動' } },
  { id: 'clear-10', title: '完美主義者', desc: '累積 10 天全數完成', glyph: '完', tier: 2, group: '起步', progress: (f) => at(f.counters.allClear, 10), elder: { title: '十全十美', desc: '累積 10 天把活動全部做完' } },
  { id: 'settle-30', title: '日常的力量', desc: '累積結算 30 天', glyph: '常', tier: 3, group: '起步', progress: (f) => at(f.counters.settled, 30), elder: { desc: '累積 30 天的紀錄' } },
  { id: 'settle-66', title: '傳說的終章', desc: '累積結算 66 天，走完整趟旅程', glyph: '傳', tier: 4, group: '起步', progress: (f) => at(f.counters.settled, 66), elder: { title: '走完 66 天', desc: '累積 66 天的紀錄', glyph: '滿' } },
  // 連續
  { id: 'streak-3', title: '點燃火焰', desc: '連續 3 天完成任務', glyph: '火', tier: 1, group: '連續', progress: (f) => at(f.bestDayStreak, 3), elder: { title: '好的開始', desc: '連續 3 天有做活動', glyph: '始' } },
  { id: 'streak-7', title: '一週不間斷', desc: '連續 7 天完成任務', glyph: '週', tier: 2, group: '連續', progress: (f) => at(f.bestDayStreak, 7), elder: { desc: '連續 7 天有做活動' } },
  { id: 'streak-21', title: '習慣成形', desc: '連續 21 天完成任務', glyph: '形', tier: 3, group: '連續', progress: (f) => at(f.bestDayStreak, 21), elder: { desc: '連續 21 天有做活動' } },
  { id: 'streak-66', title: '不滅之火', desc: '連續 66 天完成任務', glyph: '焰', tier: 4, group: '連續', progress: (f) => at(f.bestDayStreak, 66), elder: { title: '持之以恆', desc: '連續 66 天有做活動', glyph: '恆' } },
  // 成長
  { id: 'level-5', title: '初露鋒芒', desc: '升到 Lv.5', glyph: '鋒', tier: 1, group: '成長', progress: (f) => at(f.level, 5), elder: { title: '越來越有活力', desc: '升到等級 5', glyph: '活' } },
  { id: 'level-10', title: 'D 級獵人', desc: '升到 Lv.10，晉升 D 級', glyph: 'D', tier: 2, group: '成長', progress: (f) => at(f.level, 10), elder: { title: '活力十足', desc: '升到等級 10', glyph: '足' } },
  { id: 'level-20', title: 'C 級獵人', desc: '升到 Lv.20，晉升 C 級', glyph: 'C', tier: 3, group: '成長', progress: (f) => at(f.level, 20), elder: { title: '精神百倍', desc: '升到等級 20', glyph: '神' } },
  { id: 'stat-30', title: '專精', desc: '任一屬性達到 30', glyph: '精', tier: 2, group: '成長', progress: (f) => at(Math.floor(Math.max(...ATTRS.map((a) => f.stats[a]))), 30), elder: { title: '一項特別強', desc: '五力有一項達到 30' } },
  { id: 'balanced-20', title: '全方位', desc: '五大屬性都達到 20', glyph: '衡', tier: 3, group: '成長', progress: (f) => at(Math.floor(Math.min(...ATTRS.map((a) => f.stats[a]))), 20), elder: { title: '樣樣都行', desc: '五力都達到 20' } },
  // 習慣
  { id: 'quest-7', title: '養成中', desc: '單一任務連續 7 次', glyph: '養', tier: 1, group: '習慣', progress: (f) => at(f.questBest, 7), elder: { title: '養成習慣', desc: '同一個活動連續做 7 次' } },
  { id: 'quest-30', title: '第二天性', desc: '單一任務連續 30 次', glyph: '性', tier: 3, group: '習慣', progress: (f) => at(f.questBest, 30), elder: { title: '習慣成自然', desc: '同一個活動連續做 30 次', glyph: '然' } },
  // 工具
  { id: 'workout-1', title: '第一滴汗', desc: '完成第一次鍛煉', glyph: '汗', tier: 1, group: '工具', progress: (f) => at(f.counters.workouts, 1), toolOnly: true },
  { id: 'workout-20', title: '鋼鐵意志', desc: '累積鍛煉 20 次', glyph: '鋼', tier: 3, group: '工具', progress: (f) => at(f.counters.workouts, 20), toolOnly: true },
  { id: 'focus-60', title: '心流入門', desc: '累積專注 60 分鐘', glyph: '流', tier: 1, group: '工具', progress: (f) => at(f.counters.focusMin, 60), toolOnly: true },
  { id: 'focus-1000', title: '深度工作者', desc: '累積專注 1,000 分鐘', glyph: '深', tier: 3, group: '工具', progress: (f) => at(f.counters.focusMin, 1000), toolOnly: true },
  { id: 'journal-1', title: '自我對話', desc: '寫下第一篇日記', glyph: '記', tier: 1, group: '工具', progress: (f) => at(f.counters.journals, 1), toolOnly: true },
  { id: 'journal-30', title: '內省者', desc: '累積寫 30 篇日記', glyph: '省', tier: 3, group: '工具', progress: (f) => at(f.counters.journals, 30), toolOnly: true },
];

/** 換成目前模式的說法：長輩版不用「系統」「獵人」「任務」這些遊戲用語 */
export function worded(a: Achievement, elder: boolean): Achievement {
  return elder && a.elder ? { ...a, ...a.elder } : a;
}

/** 訊息中心的成就通知；舊的通知存的是遊戲說法（「解鎖成就「系統說明書」（銅級）」），顯示時也換成長輩版 */
export function achievementText(a: Achievement, elder: boolean): string {
  return elder ? `達成新成就「${worded(a, true).title}」` : `解鎖成就「${a.title}」（${TIER[a.tier].name}級）`;
}
export function achievementNews(text: string, elder: boolean): string {
  const a = elder && text.startsWith('解鎖成就') ? ACHIEVEMENTS.find((x) => text.includes(`「${x.title}」`)) : undefined;
  return a ? achievementText(a, true) : text;
}

/** 成就頁要列哪些：長輩版拿不到的（鍛煉、專注、日記）不列，以前已經拿到的還是留著 */
export function achievementsFor(elder: boolean, have: Record<string, number> = {}): Achievement[] {
  if (!elder) return ACHIEVEMENTS;
  return ACHIEVEMENTS.filter((a) => !a.toolOnly || have[a.id]).map((a) => worded(a, true));
}

export function factsOf(profile: Profile, quests: Pick<Quest, 'bestStreak' | 'streak'>[]): Facts {
  return {
    level: levelInfo(profile.xp).level,
    bestDayStreak: Math.max(profile.bestDayStreak ?? 0, profile.dayStreak ?? 0),
    questBest: Math.max(0, ...quests.map((q) => Math.max(q.bestStreak ?? 0, q.streak ?? 0))),
    stats: profile.stats,
    counters: { ...EMPTY_COUNTERS, ...(profile.counters ?? {}) },
    tour: !!profile.tourDone,
  };
}

export function isUnlocked(a: Achievement, f: Facts): boolean {
  const [cur, goal] = a.progress(f);
  return cur >= goal;
}

/** 達成條件、但還沒記錄在 profile.achievements 的成就 */
export function newlyUnlocked(profile: Profile, f: Facts): Achievement[] {
  const have = profile.achievements ?? {};
  return ACHIEVEMENTS.filter((a) => !have[a.id] && isUnlocked(a, f));
}

export function achievementXp(list: Achievement[]): number {
  return list.reduce((s, a) => s + TIER[a.tier].xp, 0);
}
