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
  rested?: number; // 今天按了「今天休息」的
  streak: number; // 目前連續天數
  settledYesterday: boolean;
  elder?: boolean; // 長輩版：不用「系統」「獵人」「任務」這些遊戲用語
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

const OPENERS_ELDER = [
  '新的一天，慢慢來就好。',
  '動一動，今天也精神好。',
  '記得喝水、曬曬太陽。',
  '做一項也很好，不用急。',
  '每天一點點，身體會記得。',
  '找個人一起動，更有趣。',
  '今天也照顧一下自己。',
];

function buildElderReminder(r: ReminderInput): { title: string; body: string } {
  const title = r.day >= 1 ? `健運動・第 ${r.day} 天` : '健運動';
  const left = Math.max(0, r.total - r.done - (r.rested ?? 0));
  const opener = OPENERS_ELDER[((r.day % OPENERS_ELDER.length) + OPENERS_ELDER.length) % OPENERS_ELDER.length];
  let body: string;
  if (r.total === 0) body = `${opener}點進來挑幾個想做的活動吧。`;
  else if (left === 0) body = r.rested ? '今天的活動都安排好了，好好休息一下。' : `今天的 ${r.total} 個活動都做完了，真厲害！`;
  else body = `${opener}今天還有 ${left} 個活動可以做。`;
  if (r.streak > 0) body += `已經連續 ${r.streak} 天了 🔥`;
  return { title, body };
}

/** 測試通知（設定完、按「傳送測試通知」、管理員測試）：全部用長輩看得懂的話 */
export const TEST_MESSAGE = { title: '健運動', body: '通知設定好了！以後會在您選的時間提醒您。' };

/** 點通知要打開哪個網站：用 LINE 登入的人（uid 開頭 line:）在 dailyten，其他人在 rediscovery */
export function appUrlOf(uid: string): string {
  return uid.startsWith('line:') ? 'https://dailyten.web.app/' : 'https://rediscovery.web.app/';
}

export function buildReminder(r: ReminderInput): { title: string; body: string } {
  if (r.elder) return buildElderReminder(r);
  const title = r.day >= 1 && r.day <= 66 ? `[系統] 第 ${r.day} 天 · 每日任務已發布` : '[系統] 每日任務已發布';
  const opener = OPENERS[((r.day % OPENERS.length) + OPENERS.length) % OPENERS.length];
  const left = Math.max(0, r.total - r.done);
  let task: string;
  if (r.total === 0) task = '還沒有任務，點進來挑選今天要做的事。';
  else if (left === 0) task = `今天的 ${r.total} 個任務都完成了，做得好！`;
  else task = `今天有 ${left} 個任務等你完成。`;
  const streak = r.streak > 0 ? ` 🔥 連續 ${r.streak} 天` : '';
  const settle = '';
  return { title, body: `${opener}${task}${streak}${settle}` };
}

export const REMINDER_HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 05:00–22:00

/** 數據報告要算到哪一天：排程常晚好幾個小時，中午前才跑的話就算前一天（完整的一天） */
export function reportDate(now: Date, tz: string): string {
  return zonedParts(new Date(now.getTime() - 12 * 3600_000), tz).date;
}

// ---------- 早上 9 點運動提醒 ----------

/** 每天當地 9:00 提醒運動（和「每日提醒」分開，設定裡可以關） */
export const EXERCISE_HOUR = 9;

const EXERCISE_ELDER = [
  '早安！今天也出去走走 30 分鐘吧，曬曬太陽很舒服。',
  '早安！做幾下坐站練習，腿有力氣，走路更穩。',
  '早安！喝杯水、動動手腳，今天也精神好。',
  '早安！跟著影片做一段健康操，動一動心情好。',
  '早安！扶著椅背踮踮腳尖，練平衡、防跌倒。',
];
const EXERCISE_TEEN = [
  '早晨任務：動起來，讓身體醒過來。',
  '今天的訓練還在等你，10 分鐘也算數。',
  '力量來自每天的累積，現在就去運動。',
  '先流汗，再升級。今天記得運動！',
  '系統提示：運動完成後，屬性值會上升。',
];

export function buildExerciseReminder(r: { elder: boolean; day: number }): { title: string; body: string } {
  const list = r.elder ? EXERCISE_ELDER : EXERCISE_TEEN;
  const body = list[((r.day % list.length) + list.length) % list.length];
  return { title: r.elder ? '記得運動喔' : '[系統] 記得運動', body };
}
