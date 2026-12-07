// 每日提醒推播：時間計算與訊息內容（前端與排程腳本共用，純函式）

export const DEFAULT_TZ = 'Asia/Taipei';
export const DEFAULT_HOUR = 7;
/** 排程在每小時 :55 執行，提早 10 分鐘把「下一個整點」的提醒送出 */
export const LEAD_MINUTES = 10;

/** 某時區的 YYYY-MM-DD 與小時 */
export function zonedParts(now: Date, tz: string): { date: string; hour: number } {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/** 這次排程要送的是當地幾點、哪一天的提醒 */
export function targetSlot(now: Date, tz: string): { date: string; hour: number } {
  return zonedParts(new Date(now.getTime() + LEAD_MINUTES * 60_000), tz);
}

export interface ReminderInput {
  name: string;
  day: number; // 第幾天（1–66，超過也可）
  total: number; // 今天的任務數
  done: number; // 已完成（含部分完成）
  streak: number; // 目前連續天數
  settledYesterday: boolean;
}

const OPENERS = [
  '新的一天，系統已更新今日任務。',
  '獵人，覺醒的時間到了。',
  '今天的你，比昨天更強一點。',
  '每一個小任務，都是升級的經驗值。',
  '別讓連續紀錄在今天中斷。',
  '系統偵測到：你已準備好升級。',
  '一步一步，走完 66 天。',
];

export function buildReminder(r: ReminderInput): { title: string; body: string } {
  const title = r.day >= 1 && r.day <= 66 ? `[系統] 第 ${r.day} 天 · 每日任務已發布` : '[系統] 每日任務已發布';
  const opener = OPENERS[((r.day % OPENERS.length) + OPENERS.length) % OPENERS.length];
  const left = Math.max(0, r.total - r.done);
  let task: string;
  if (r.total === 0) task = '還沒有任務，點進來挑選今天要做的事。';
  else if (left === 0) task = `今天的 ${r.total} 個任務都完成了，記得結算領取 XP！`;
  else task = `今天有 ${left} 個任務等你完成。`;
  const streak = r.streak > 0 ? ` 🔥 連續 ${r.streak} 天` : '';
  const settle = r.settledYesterday ? '' : '（昨天還沒結算，可以補結算）';
  return { title, body: `${opener}${task}${streak}${settle}` };
}

export const REMINDER_HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 05:00–22:00
