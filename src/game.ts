// 遊戲規則：XP、等級、屬性、連續天數。這裡全部是純函式，方便測試。

export type Attr = 'con' | 'foc' | 'dis' | 'str' | 'int';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type EntryStatus = 'pending' | 'done' | 'partial' | 'skipped';
export type Stats = Record<Attr, number>;

export const ATTRS: Attr[] = ['con', 'foc', 'dis', 'str', 'int'];

export const ATTR_LABEL: Record<Attr, { short: string; full: string; color: string }> = {
  con: { short: '信', full: '自信', color: '#4ade80' },
  foc: { short: '專', full: '專注', color: '#22d3ee' },
  dis: { short: '律', full: '紀律', color: '#818cf8' },
  str: { short: '力', full: '力量', color: '#f87171' },
  int: { short: '智', full: '智慧', color: '#c084fc' },
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: '容易',
  medium: '中等',
  hard: '困難',
};

export const XP_BY_DIFFICULTY: Record<Difficulty, number> = { easy: 25, medium: 50, hard: 80 };
export const STAT_BY_DIFFICULTY: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };
export const ALL_CLEAR_BONUS = 50;
export const CHALLENGE_DAYS = 66;

export interface Quest {
  id: string;
  title: string;
  note?: string;
  attr: Attr;
  difficulty: Difficulty;
  freqPerWeek: number; // 1–7
  target: number | null; // 數量型任務的目標，例如 3（升）
  unit: string; // 例如「升」「公里」
  active: boolean;
  order: number;
  createdAt: number;
  streak: number;
  bestStreak: number;
  lastDoneDate: string | null;
  weekKey: string | null;
  weekCount: number;
  fixed?: boolean; // 固定活動（運動、伸展）：不能修改或拿掉
  adjustedAt?: number; // 上次照「建議」調整的時間：之後從這天重新算完成率，不會馬上又叫人再改一次
}

export interface DayEntry {
  status: EntryStatus;
  progress?: number;
}

export interface DayLog {
  entries: Record<string, DayEntry>;
  settled: boolean;
  xpGained?: number;
  statGains?: Partial<Stats>;
  allClear?: boolean;
  /** 長輩版「打勾就算」：這一天已經先加給玩家的活力值、屬性、魔晶石 */
  xpApplied?: number;
  movesApplied?: number; // 這一天已算進每月運動排行榜的次數
  movesByApplied?: { ex: number; relax: number; ch: number }; // 同上，分運動／放鬆／週挑戰
  statsApplied?: Partial<Stats>;
  crystalsApplied?: number;
  /** 這一天結算過了（之後補上離線紀錄重算時，結算天數不重複加） */
  closedOnce?: boolean;
  /** 這一天第一次「全部完成」時清單上的活動：之後又加了新活動，已經拿到的加分也不會收回去 */
  clearedWith?: string[];
  /** 沒有網路時打的勾：紀錄已經存了，但還沒加分；連上網路後補算（算完這個欄位就會消失） */
  pendingApply?: boolean;
}

export interface Profile {
  name: string;
  avatar: string;
  challengeStart: string; // YYYY-MM-DD
  xp: number; // 累積總 XP
  stats: Stats;
  startStats: Stats;
  dayStreak: number;
  bestDayStreak: number;
  lastActiveDate: string | null;
  activeDates: string[]; // 最近 66 天有完成任務的日期（7 天挑戰、好友雙人連續）
  onboarded: boolean;
  createdAt: number;
  homeIcon?: string; // 主畫面圖示
  reminderOn?: boolean; // 每日提醒推播
  reminderHour?: number; // 當地幾點（0–23）
  reminderTz?: string; // 時區，例如 Asia/Taipei
  exerciseReminderOn?: boolean; // 早上 9 點運動提醒（預設開）
  lastExerciseReminder?: string; // 最後一次送運動提醒的日期
  lastReminder?: string; // 最後一次送出提醒的日期（排程用，避免重複）
  counters?: { settled: number; allClear: number; workouts: number; focusMin: number; journals: number }; // 成就用累計
  achievements?: Record<string, number>; // 成就 id → 解鎖時間
  theme?: string; // 主題色
  tourDone?: boolean; // 新手導覽已看過
  feedbackAt?: number; // 上次填寫（或略過）回饋問卷的時間
  feedbackSent?: boolean; // 真的有送出回饋（按「下次再說」不算，過幾天會再問）
  feedbackAsks?: number; // 主動問過幾次
  penalty?: Penalty | null; // 懲罰任務
  penaltyOff?: boolean; // 關閉懲罰任務
  crystals?: number; // 魔晶石（商店貨幣）
  owned?: string[]; // 已擁有的商店物品
  frame?: string; // 頭像外框
  wallpaper?: string; // 桌布
  season?: SeasonState; // 本月賽季
  friendCode?: string; // 好友代碼
  blocked?: string[]; // 封鎖的玩家 uid
  nutrition?: NutritionGoal; // 卡路里目標
  inboxSeen?: number; // 訊息中心最後查看時間
  moves?: { id: string; count: number; ex?: number; relax?: number; ch?: number }; // 本月完成運動／放鬆／週挑戰的次數（每月排行榜）
}

export interface SeasonState {
  id: string; // YYYY-MM
  baseXp: number; // 賽季開始時的總 XP，本季 XP = xp - baseXp
  division: number; // 組別 0–4
}

export interface NutritionGoal {
  sex: 'm' | 'f';
  age: number;
  height: number; // cm
  weight: number; // kg
  activity: number; // 活動係數 1.2–1.9
  goal: 'lose' | 'keep' | 'gain';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Penalty {
  date: string; // 需要完成的日期
  from: string; // 因為哪一天沒做完
  task: string;
  done: boolean;
}

// ---------- 名字 ----------

export const NAME_MAX = 20;
/** 名字最多 20 個字（第一次設定和「設定」頁一樣）；不會把表情符號切成一半 */
export function cleanName(raw: string): string {
  let out = '';
  for (const c of raw.trim()) {
    if (out.length + c.length > NAME_MAX) break;
    out += c;
  }
  return out.trim();
}

// ---------- 日期 ----------

/** 使用者當地時間的 YYYY-MM-DD */
export function todayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const t = new Date(parseKey(key) + n * 86400000);
  return t.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseKey(to) - parseKey(from)) / 86400000);
}

/** 該日所在週的週一 */
export function weekKey(key: string): string {
  const dow = new Date(parseKey(key)).getUTCDay(); // 0 = 週日
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDays(key, offset);
}

/** 該週週一到週日的 7 個日期 */
export function weekDates(key: string): string[] {
  const monday = weekKey(key);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function dayNumber(challengeStart: string, key: string): number {
  return daysBetween(challengeStart, key) + 1;
}

// ---------- 等級 ----------

/** 從 level 升到 level+1 需要的 XP */
export function xpToNext(level: number): number {
  return 100 + 25 * (level - 1);
}

export function levelInfo(totalXp: number): { level: number; into: number; needed: number } {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalXp));
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level += 1;
  }
  return { level, into: rest, needed: xpToNext(level) };
}

export const RANKS = [
  { min: 55, rank: 'S' },
  { min: 40, rank: 'A' },
  { min: 30, rank: 'B' },
  { min: 20, rank: 'C' },
  { min: 10, rank: 'D' },
  { min: 1, rank: 'E' },
] as const;

export function rankOf(level: number): string {
  return (RANKS.find((r) => level >= r.min) ?? RANKS[RANKS.length - 1]).rank;
}

// ---------- 完成度與結算 ----------

export function completionRatio(quest: Pick<Quest, 'target'>, entry?: DayEntry): number {
  if (!entry) return 0;
  if (entry.status === 'done') return 1;
  if (entry.status === 'skipped') return 0;
  if (quest.target && quest.target > 0) {
    return Math.max(0, Math.min(1, (entry.progress ?? 0) / quest.target));
  }
  return entry.status === 'partial' ? 0.5 : 0;
}

export interface SettleResult {
  xp: number;
  statGains: Partial<Stats>;
  allClear: boolean;
  ratios: Record<string, number>;
}

/**
 * 一天的成績。quests 可以包含「後來拿掉的活動」（active = false）：
 * 那天有做就照樣算分（拿掉活動不會把已經拿到的分數收回去），但不影響「全部完成」。
 * cleared（day.clearedWith）：當天已經全部做完過，後來才又加了新活動。
 * 原本那幾項都還是做完的，就仍然算「全部完成」，不會因為多加、多做一項反而被扣分。
 */
export function settleDay(quests: Quest[], entries: Record<string, DayEntry>, cleared: string[] = []): SettleResult {
  let xp = 0;
  const statGains: Partial<Stats> = {};
  const ratios: Record<string, number> = {};
  let allClear = quests.some((q) => q.active !== false);

  for (const q of quests) {
    const removed = q.active === false;
    if (removed && !entries[q.id]) continue;
    const ratio = completionRatio(q, entries[q.id]);
    ratios[q.id] = ratio;
    if (ratio < 1 && !removed) allClear = false;
    if (ratio <= 0) continue;
    xp += Math.round(XP_BY_DIFFICULTY[q.difficulty] * ratio);
    const gain = Math.round(STAT_BY_DIFFICULTY[q.difficulty] * ratio * 10) / 10;
    statGains[q.attr] = Math.round(((statGains[q.attr] ?? 0) + gain) * 10) / 10;
  }
  if (!allClear && cleared.length > 0) allClear = cleared.every((id) => (ratios[id] ?? 0) >= 1);
  if (allClear) xp += ALL_CLEAR_BONUS;
  return { xp, statGains, allClear, ratios };
}

/** 補記比較早的日子（例如沒網路時的紀錄晚一點才送到）；差太多天就當作手機日期曾經設錯，照一般規則算 */
function isLate(last: string | null | undefined, date: string): boolean {
  return !!last && last > date && daysBetween(date, last) <= 31;
}

/**
 * 任務層級的連續紀錄：兩次完成的間隔不超過 ceil(7 / 每週次數) 天就算連續。
 * again = 這一天以前結算過、後來補上離線紀錄又算一次
 */
export function nextQuestState(
  q: Pick<Quest, 'freqPerWeek' | 'streak' | 'bestStreak' | 'lastDoneDate' | 'weekKey' | 'weekCount'>,
  date: string,
  ratio: number,
  again = false,
) {
  const wk = weekKey(date);
  let weekCount = q.weekKey === wk ? q.weekCount : 0;
  let { streak, bestStreak, lastDoneDate } = q;
  // 補記比較早的日子：不動後來的連續紀錄，同一週才多算 1 次（以前結算過的不知道算過沒，就不加）
  if (isLate(lastDoneDate, date) || isLate(q.weekKey, wk)) {
    const add = ratio >= 1 && q.weekKey === wk && !again;
    return { streak, bestStreak, lastDoneDate, weekKey: q.weekKey, weekCount: q.weekCount + (add ? 1 : 0) };
  }

  if (ratio >= 1) {
    if (lastDoneDate !== date) weekCount += 1; // 同一天重算，不重複加
    const maxGap = Math.ceil(7 / Math.max(1, Math.min(7, q.freqPerWeek)));
    if (lastDoneDate && daysBetween(lastDoneDate, date) >= 1 && daysBetween(lastDoneDate, date) <= maxGap) {
      streak += 1;
    } else if (lastDoneDate !== date) {
      streak = 1;
    }
    lastDoneDate = date;
    bestStreak = Math.max(bestStreak, streak);
  }
  return { streak, bestStreak, lastDoneDate, weekKey: wk, weekCount };
}

/** 整體連續天數：有完成至少一項任務的日子 */
export function nextDayStreak(
  p: Pick<Profile, 'dayStreak' | 'bestDayStreak' | 'lastActiveDate' | 'activeDates'>,
  date: string,
  active: boolean,
) {
  if (!active) return { dayStreak: p.dayStreak, bestDayStreak: p.bestDayStreak, lastActiveDate: p.lastActiveDate, activeDates: p.activeDates };
  const activeDates = Array.from(new Set([...(p.activeDates ?? []), date]))
    .sort()
    .slice(-66);
  let dayStreak = p.dayStreak;
  if (isLate(p.lastActiveDate, date)) {
    // 補記比較早的日子：剛好把中斷的地方接起來，連續天數就跟著變長
    let run = 0;
    for (let d = p.lastActiveDate as string; activeDates.includes(d); d = addDays(d, -1)) run += 1;
    dayStreak = Math.max(dayStreak, run);
    return { dayStreak, bestDayStreak: Math.max(p.bestDayStreak, dayStreak), lastActiveDate: p.lastActiveDate, activeDates };
  }
  if (p.lastActiveDate === addDays(date, -1)) dayStreak += 1;
  else if (p.lastActiveDate !== date) dayStreak = 1;
  return {
    dayStreak,
    bestDayStreak: Math.max(p.bestDayStreak, dayStreak),
    lastActiveDate: date,
    activeDates,
  };
}

/**
 * 現在的連續天數：紀錄每天半夜才結算，所以 profile 裡只算到昨天。
 * doneToday = 今天已經做了至少一項 → 先把今天算進去（不用等到明天才看到 +1）。
 */
export function liveDayStreak(p: Pick<Profile, 'dayStreak' | 'lastActiveDate'>, today: string, doneToday = false): number {
  const gap = p.lastActiveDate ? daysBetween(p.lastActiveDate, today) : Infinity;
  const base = gap <= 1 ? p.dayStreak : 0;
  return doneToday && gap >= 1 ? base + 1 : base;
}

/** 這一天有沒有做任何一項（做一點也算），和半夜結算連續天數的標準一樣 */
export function anyDone(quests: Pick<Quest, 'id' | 'target'>[], entries: Record<string, DayEntry>): boolean {
  return quests.some((q) => completionRatio(q, entries[q.id]) > 0);
}

/**
 * 活動卡上的「連續」和「本週 x/7」：quest 裡只算到昨天（半夜結算才更新），
 * 今天做完了就先把今天算進去；已經斷掉的連續不再顯示。
 */
export function liveQuestState(
  q: Pick<Quest, 'freqPerWeek' | 'streak' | 'bestStreak' | 'lastDoneDate' | 'weekKey' | 'weekCount'>,
  today: string,
  doneToday: boolean,
): { streak: number; weekCount: number } {
  if (doneToday) return nextQuestState(q, today, 1);
  const maxGap = Math.ceil(7 / Math.max(1, Math.min(7, q.freqPerWeek)));
  const alive = !!q.lastDoneDate && daysBetween(q.lastDoneDate, today) <= maxGap;
  return { streak: alive ? q.streak : 0, weekCount: q.weekKey === weekKey(today) ? q.weekCount : 0 };
}

export function addStats(base: Stats, gains: Partial<Stats>): Stats {
  const out = { ...base };
  for (const a of ATTRS) out[a] = Math.round((out[a] + (gains[a] ?? 0)) * 10) / 10;
  return out;
}

/** 兩次結果的屬性差（after − before），用來「打勾就加、取消就收回」 */
export function statsDiff(after: Partial<Stats>, before: Partial<Stats>): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const a of ATTRS) {
    const d = Math.round(((after[a] ?? 0) - (before[a] ?? 0)) * 10) / 10;
    if (d !== 0) out[a] = d;
  }
  return out;
}

/** 覺醒問卷：每題選項 0–2，對應屬性 +0 / +3 / +6，基礎值 5 */
export function initialStats(answers: Partial<Record<Attr, number>>): Stats {
  const s = {} as Stats;
  for (const a of ATTRS) s[a] = 5 + 3 * Math.max(0, Math.min(2, answers[a] ?? 0));
  return s;
}

// ---------- 懲罰任務 ----------

export const PENALTY_XP = 30;
export const PENALTY_RATE = 0.5;
export const PENALTY_TASKS = [
  '伏地挺身 20 下',
  '深蹲 30 下',
  '平板支撐 1 分鐘',
  '開合跳 50 下',
  '整理房間 10 分鐘',
  '快走 15 分鐘',
  '靠牆深蹲 1 分鐘',
  '冷水洗臉＋寫下明天的 3 件事',
];

function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function penaltyTask(date: string): string {
  return PENALTY_TASKS[hash(date) % PENALTY_TASKS.length];
}

/** 當天平均完成度（只算有任務的日子） */
export function dayRate(ratios: Record<string, number>): number {
  const v = Object.values(ratios);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1;
}

/**
 * 結算時處理懲罰任務：
 * - 當天有懲罰任務但沒完成 → 扣 PENALTY_XP
 * - 當天完成度低於 50% → 隔天出現新的懲罰任務
 */
export function settlePenalty(current: Penalty | null | undefined, date: string, rate: number, off = false) {
  const due = current && current.date === date ? current : null;
  const xpLoss = due && !due.done ? PENALTY_XP : 0;
  const next: Penalty | null =
    !off && rate < PENALTY_RATE
      ? { date: addDays(date, 1), from: date, task: penaltyTask(addDays(date, 1)), done: false }
      : current && current.date > date ? current : null;
  return { xpLoss, next };
}
