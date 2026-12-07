// 洞察頁的計算（純函式，方便測試）
import {
  CHALLENGE_DAYS, addDays, completionRatio, dayNumber, daysBetween, weekDates, type DayLog, type Quest,
} from './game.ts';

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

interface DayStat { ratioSum: number; count: number; done: number; active: boolean }

export function dayStat(day: DayLog | undefined, questById: Record<string, Pick<Quest, 'target'>>): DayStat {
  const out: DayStat = { ratioSum: 0, count: 0, done: 0, active: false };
  if (!day) return out;
  for (const [id, e] of Object.entries(day.entries ?? {})) {
    if (!e || e.status === 'pending') continue;
    const r = completionRatio(questById[id] ?? { target: null }, e);
    out.ratioSum += r;
    out.count += 1;
    if (r >= 1) out.done += 1;
    if (r > 0) out.active = true;
  }
  return out;
}

export interface Bar { label: string; rate: number | null }

function rateOf(dates: string[], days: DayMap, q: Record<string, Pick<Quest, 'target'>>): number | null {
  let sum = 0;
  let count = 0;
  for (const d of dates) {
    const s = dayStat(days[d], q);
    sum += s.ratioSum;
    count += s.count;
  }
  return count ? sum / count : null;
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

export function bars(range: Range, start: string, today: string, days: DayMap, q: Record<string, Pick<Quest, 'target'>>): Bar[] {
  if (range === 'week') {
    return weekDates(today).map((d, i) => ({
      label: WEEKDAY[i],
      rate: d < start || d > today ? null : rateOf([d], days, q),
    }));
  }
  // 以挑戰週次分組：W1 = 第 1–7 天
  const lastWeek = Math.floor((dayNumber(start, today) - 1) / 7);
  const firstWeek = range === 'month' ? Math.max(0, lastWeek - 3) : 0;
  const out: Bar[] = [];
  for (let w = firstWeek; w <= lastWeek; w++) {
    const dates = Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)).filter((d) => d <= today);
    out.push({ label: `W${w + 1}`, rate: rateOf(dates, days, q) });
  }
  return out;
}

export function summary(dates: string[], days: DayMap, q: Record<string, Pick<Quest, 'target'>>) {
  let done = 0;
  let active = 0;
  let sum = 0;
  let count = 0;
  for (const d of dates) {
    const s = dayStat(days[d], q);
    done += s.done;
    if (s.active) active += 1;
    sum += s.ratioSum;
    count += s.count;
  }
  return {
    done,
    activeDays: active,
    perDay: dates.length ? done / dates.length : 0,
    rate: count ? sum / count : 0,
  };
}

/** 每個習慣的完成率：完成次數 ÷ 依每週次數推算的應做次數 */
export function habitRates(quests: Quest[], days: DayMap, start: string, today: string) {
  const dates = Object.keys(days);
  return quests.map((q) => {
    const created = new Date(q.createdAt).toISOString().slice(0, 10);
    const from = created > start ? created : start;
    const elapsed = Math.max(1, daysBetween(from, today) + 1);
    const expected = Math.max(1, Math.round((q.freqPerWeek / 7) * elapsed));
    let done = 0;
    for (const d of dates) {
      if (d < from || d > today) continue;
      if (completionRatio(q, days[d]?.entries?.[q.id]) >= 1) done += 1;
    }
    return { quest: q, done, expected, rate: Math.min(1, done / expected) };
  });
}

export function challengeProgress(start: string, today: string) {
  const day = Math.min(CHALLENGE_DAYS, Math.max(1, dayNumber(start, today)));
  return { day, remaining: CHALLENGE_DAYS - day, chapter: chapterIndex(day) };
}
