// 洞察頁的計算（純函式，方便測試）
import {
  ATTRS, CHALLENGE_DAYS, addDays, completionRatio, dayNumber, daysBetween, todayKey, weekDates,
  type Attr, type DayLog, type Quest, type Stats,
} from './game.ts';
import { fmt, hasFraction } from './data.ts';

export const CHAPTERS = [
  { name: '黎明', from: 1 },
  { name: '崛起', from: 9 },
  { name: '王牌', from: 17 },
  { name: '高峰', from: 25 },
  { name: '巔峰', from: 34 },
  { name: '英勇', from: 42 },
  { name: '永恆', from: 50 },
  { name: '傳奇', from: 58 },
] as const;

export function chapterIndex(day: number): number {
  let idx = 0;
  CHAPTERS.forEach((c, i) => { if (day >= c.from) idx = i; });
  return idx;
}

export type DayMap = Record<string, DayLog>;

/** 算完成率要用到的活動資料；沒有 createdAt 的（例如已經拿掉的活動）只看那天有沒有紀錄 */
export type QuestInfo = Pick<Quest, 'target'> & Partial<Pick<Quest, 'createdAt' | 'freqPerWeek'>>;
export type QuestMap = Record<string, QuestInfo>;

/** 時間 → 手機當地的日期（不能用 UTC：台灣早上 8 點前建立的活動會被算成前一天） */
const dayOf = (ms: number) => todayKey(new Date(ms));

/**
 * 一段期間的成績。
 * - plan：應該做幾次。每天做的活動一天算 1 次，一週 5 次的一天算 5/7 次
 * - got：做了幾次（做一半算半次）；同一個活動最多算到 plan，多做不會補到別的活動
 * 沒打開 App 的日子、今天還沒做的活動也算「應該做」，不然只做 1 項也會顯示 100%。
 * 已經結算的日子，紀錄裡就有當天全部的活動，所以只看紀錄。
 */
function tally(dates: string[], days: DayMap, quests: QuestMap) {
  const per = new Map<string, { got: number; plan: number }>();
  let done = 0;
  let activeDays = 0;
  for (const d of dates) {
    const day = days[d];
    let active = false;
    const add = (id: string, ratio: number) => {
      const t = per.get(id) ?? { got: 0, plan: 0 };
      t.got += ratio;
      t.plan += (quests[id]?.freqPerWeek ?? 7) / 7;
      per.set(id, t);
      if (ratio >= 1) done += 1;
      if (ratio > 0) active = true;
    };
    const handled = new Set<string>();
    for (const [id, e] of Object.entries(day?.entries ?? {})) {
      if (!e || e.status === 'pending') continue;
      handled.add(id);
      add(id, completionRatio(quests[id] ?? { target: null }, e));
    }
    if (!day?.settled) {
      for (const [id, q] of Object.entries(quests)) {
        if (handled.has(id) || !q.createdAt || dayOf(q.createdAt) > d) continue;
        add(id, completionRatio(q, day?.entries?.[id]));
      }
    }
    if (active) activeDays += 1;
  }
  let got = 0;
  let plan = 0;
  for (const t of per.values()) {
    got += Math.min(t.got, t.plan);
    plan += t.plan;
  }
  return { done, activeDays, rate: plan ? got / plan : null };
}

export interface Bar { label: string; rate: number | null }

function rateOf(dates: string[], days: DayMap, q: QuestMap): number | null {
  return tally(dates, days, q).rate;
}

const WEEKDAY = ['一', '二', '三', '四', '五', '六', '日'];

export type Range = 'week' | 'month' | 'all';

/** 每段期間的日期清單（只算挑戰開始到今天） */
export function rangeDates(range: Range, start: string, today: string): string[] {
  const from = range === 'week' ? weekDates(today)[0] : range === 'month' ? addDays(today, -27) : start;
  const first = from < start ? start : from;
  const n = daysBetween(first, today);
  return n < 0 ? [] : Array.from({ length: n + 1 }, (_, i) => addDays(first, i));
}

/** 「全部」最多畫最近 12 週，再多手機上會擠在一起看不清楚 */
export const MAX_BARS = 12;

export function bars(range: Range, start: string, today: string, days: DayMap, q: QuestMap): Bar[] {
  if (range === 'week') {
    return weekDates(today).map((d, i) => ({
      label: WEEKDAY[i],
      rate: d < start || d > today ? null : rateOf([d], days, q),
    }));
  }
  // 以挑戰週次分組：W1 = 第 1–7 天
  const lastWeek = Math.floor((dayNumber(start, today) - 1) / 7);
  const firstWeek = Math.max(0, lastWeek - (range === 'month' ? 4 : MAX_BARS) + 1);
  const out: Bar[] = [];
  for (let w = firstWeek; w <= lastWeek; w++) {
    const dates = Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)).filter((d) => d <= today);
    out.push({ label: `W${w + 1}`, rate: rateOf(dates, days, q) });
  }
  return out;
}

export function summary(dates: string[], days: DayMap, q: QuestMap) {
  const t = tally(dates, days, q);
  return {
    done: t.done,
    activeDays: t.activeDays,
    perDay: dates.length ? t.done / dates.length : 0,
    rate: t.rate ?? 0,
  };
}

/**
 * 每個習慣的完成率：完成次數 ÷ 依每週次數推算的應做次數。
 * recent：上次照建議調整之後的完成率（沒調整過就和 rate 一樣），給「建議」用
 */
export function habitRates(quests: Quest[], days: DayMap, start: string, today: string) {
  const count = (q: Quest, from: string) => {
    const elapsed = Math.max(1, daysBetween(from, today) + 1);
    const expected = Math.max(1, Math.round((q.freqPerWeek / 7) * elapsed));
    let done = 0;
    for (const d of Object.keys(days)) {
      if (d < from || d > today) continue;
      if (completionRatio(q, days[d]?.entries?.[q.id]) >= 1) done += 1;
    }
    return { done, expected, rate: Math.min(1, done / expected) };
  };
  return quests.map((q) => {
    const created = dayOf(q.createdAt);
    const from = created > start ? created : start;
    const all = count(q, from);
    const adjusted = q.adjustedAt ? dayOf(q.adjustedAt) : '';
    return { quest: q, ...all, recent: adjusted > from ? count(q, adjusted).rate : all.rate };
  });
}

export function challengeProgress(start: string, today: string) {
  const day = Math.min(CHALLENGE_DAYS, Math.max(1, dayNumber(start, today)));
  return { day, remaining: CHALLENGE_DAYS - day, chapter: chapterIndex(day) };
}

// ---------- 職業判定 ----------


export const JOBS: Record<Attr, { name: string; desc: string }> = {
  str: { name: '戰士', desc: '以身體為武器，靠行動突破一切。' },
  int: { name: '法師', desc: '以知識為力量，持續學習與思考。' },
  foc: { name: '刺客', desc: '心無旁騖，在關鍵時刻全力一擊。' },
  dis: { name: '騎士', desc: '嚴守紀律，日復一日守護自己的節奏。' },
  con: { name: '領袖', desc: '相信自己，也帶動身邊的人前進。' },
};

const PAIR_JOBS: Record<string, { name: string; desc: string }> = {
  'str+int': { name: '魔劍士', desc: '身體與頭腦同時鍛鍊的稀有職業。' },
  'str+foc': { name: '狂戰士', desc: '專注地把力量推到極限。' },
  'str+dis': { name: '聖騎士', desc: '規律訓練、穩定變強。' },
  'str+con': { name: '鬥士', desc: '自信又強壯，敢於挑戰。' },
  'int+foc': { name: '賢者', desc: '長時間深度思考的求知者。' },
  'int+dis': { name: '學者', desc: '每天累積一點，知識複利成長。' },
  'int+con': { name: '先知', desc: '用知識看見方向，並勇敢說出來。' },
  'foc+dis': { name: '暗殺者', desc: '精準、安靜、從不失手的執行力。' },
  'foc+con': { name: '遊俠', desc: '自在而專注，走自己的路。' },
  'dis+con': { name: '指揮官', desc: '以身作則，自律帶來信任。' },
};

/** 依五大屬性的分布判定職業 */
export function jobOf(stats: Stats): { name: string; desc: string; main: Attr[] } {
  const sorted = [...ATTRS].sort((a, b) => stats[b] - stats[a]);
  const vals = ATTRS.map((a) => stats[a]);
  const avg = vals.reduce((x, y) => x + y, 0) / vals.length;
  const spread = Math.max(...vals) - Math.min(...vals);
  if (avg > 0 && spread <= avg * 0.15) return { name: '全能者', desc: '五大屬性平均發展，沒有短板。', main: [] };
  const [a, b] = sorted;
  if (stats[a] - stats[b] <= stats[a] * 0.1) {
    const key = ATTRS.indexOf(a) < ATTRS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`;
    const pair = PAIR_JOBS[key] ?? PAIR_JOBS[`${b}+${a}`] ?? PAIR_JOBS[`${a}+${b}`];
    if (pair) return { ...pair, main: [a, b] };
  }
  return { ...JOBS[a], main: [a] };
}

// ---------- 習慣：第 1 週 vs 最近一週 ----------

export interface HabitCompare {
  quest: Quest;
  kind: 'amount' | 'rate';
  first: number;
  now: number;
}

/** 數量型任務比較平均完成量，打勾型比較完成率；資料少於 8 天回傳 null */
export function habitFirstVsNow(q: Quest, days: DayMap, today: string): HabitCompare | null {
  const created = dayOf(q.createdAt);
  const recorded = Object.keys(days)
    .filter((d) => d >= created && d <= today && days[d]?.entries?.[q.id] && days[d].entries[q.id].status !== 'pending')
    .sort();
  if (recorded.length < 8) return null;
  const head = recorded.slice(0, 7);
  const tail = recorded.slice(-7);
  if (q.target) {
    const amount = (d: string) => {
      const e = days[d].entries[q.id];
      return e.status === 'done' ? Math.max(q.target ?? 0, e.progress ?? 0) : e.progress ?? 0;
    };
    const avg = (ds: string[]) => ds.reduce((s, d) => s + amount(d), 0) / ds.length;
    return { quest: q, kind: 'amount', first: Math.round(avg(head) * 10) / 10, now: Math.round(avg(tail) * 10) / 10 };
  }
  const rate = (ds: string[]) => ds.reduce((s, d) => s + completionRatio(q, days[d].entries[q.id]), 0) / ds.length;
  return { quest: q, kind: 'rate', first: rate(head), now: rate(tail) };
}

// ---------- 計畫建議 ----------

export interface Suggestion {
  kind: 'reduce' | 'increase' | 'add';
  text: string;
  questId?: string;
  patch?: Partial<Quest>;
  attr?: Attr;
}

/**
 * 依各習慣完成率給建議：
 * - 做了 10 天以上、完成率 < 40% → 減量（降低每週次數或目標量）
 * - 做了 14 天以上、完成率 ≥ 90% → 加量（提高目標量或難度）
 * - 某個屬性沒有任何任務 → 建議新增
 * 固定活動（運動、伸展、本週挑戰）大家都一樣，不能改，所以不給建議。
 * 照建議調整過（adjustedAt）就從那天重新算，不會馬上又叫人再改一次。
 */
export function planSuggestions(
  rates: { quest: Quest; rate: number; expected: number; recent?: number }[],
  today: string,
): Suggestion[] {
  const out: Suggestion[] = [];
  for (const { quest: q, rate: total, recent } of rates) {
    if (q.fixed) continue;
    const rate = recent ?? total;
    const pct = `${Math.round(rate * 100)}%`;
    const age = daysBetween(dayOf(Math.max(q.createdAt, q.adjustedAt ?? 0)), today) + 1;
    const round = (n: number) => (hasFraction(q.unit) ? Math.round(n * 4) / 4 : Math.round(n));
    const show = (n: number) => `${fmt(n)} ${q.unit}`.trim();
    if (age >= 10 && rate < 0.4) {
      if (q.target && q.target > 1) {
        const t = Math.max(1, round(q.target * 0.7));
        out.push({ kind: 'reduce', questId: q.id, patch: { target: t }, text: `「${q.title}」完成率 ${pct}，建議把目標從 ${show(q.target)} 降到 ${show(t)}，先求做到。` });
      } else if (q.freqPerWeek > 2) {
        const f = Math.max(2, q.freqPerWeek - 2);
        out.push({ kind: 'reduce', questId: q.id, patch: { freqPerWeek: f }, text: `「${q.title}」完成率 ${pct}，建議把每週 ${q.freqPerWeek} 次改成 ${f} 次。` });
      }
    } else if (age >= 14 && rate >= 0.9) {
      if (q.target) {
        // 喝水不建議再加：活動說明寫的就是一天 6–8 杯，不要叫長輩越喝越多
        if (/水/.test(q.title)) continue;
        const t = Math.max(round(q.target * 1.2), q.target + (hasFraction(q.unit) ? 0.25 : 1));
        out.push({ kind: 'increase', questId: q.id, patch: { target: t }, text: `「${q.title}」完成率 ${pct}，可以試試把目標從 ${show(q.target)} 提高到 ${show(t)}。` });
      } else if (q.difficulty !== 'hard') {
        const d = q.difficulty === 'easy' ? 'medium' : 'hard';
        out.push({ kind: 'increase', questId: q.id, patch: { difficulty: d }, text: `「${q.title}」已經很穩定（${pct}），可以把難度調高，拿到更多活力值。` });
      }
    }
  }
  const covered = new Set(rates.map((r) => r.quest.attr));
  for (const a of ATTRS) {
    if (!covered.has(a) && rates.length > 0) out.push({ kind: 'add', attr: a, text: '' });
  }
  return out;
}
