// 好友與動態的純函式
import { addDays } from './game.ts';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 6 碼好友代碼（不含容易看錯的 0/O、1/I） */
export function makeFriendCode(rand: () => number = Math.random): string {
  return Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)]).join('');
}

export function normalizeCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

/**
 * 雙人連續天數：兩人「都有完成任務」的連續天數。
 * 從今天往回算；今天兩人還沒都完成時，從昨天開始算（今天還有機會）。
 */
export function pairStreak(a: string[], b: string[], today: string): number {
  const A = new Set(a);
  const B = new Set(b);
  const both = (d: string) => A.has(d) && B.has(d);
  let d = both(today) ? today : addDays(today, -1);
  let n = 0;
  while (both(d)) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

/** 今天誰還沒完成（用來決定要不要戳一下） */
export function waitingOn(myDates: string[], friendDates: string[], today: string): 'me' | 'friend' | 'both' | null {
  const me = myDates.includes(today);
  const fr = friendDates.includes(today);
  if (me && fr) return null;
  if (!me && !fr) return 'both';
  return me ? 'friend' : 'me';
}

export const REACTIONS = ['🔥', '💪', '👏', '❤️'] as const;

export function timeAgo(t: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return '剛剛';
  if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小時前`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} 天前`;
  return new Date(t).toLocaleDateString('zh-TW');
}
