// 意見回饋：什麼時候主動問（純函式）
import { type Profile } from './game.ts';

/** 記錄滿幾天才問 */
export const ASK_AFTER_DAYS = 3;
/** 按「下次再說」後，隔幾天再問一次 */
export const ASK_AGAIN_DAYS = 4;
/** 最多主動問幾次，之後只能自己從設定裡填 */
export const MAX_ASKS = 3;

type Asked = Pick<Profile, 'counters' | 'feedbackAt' | 'feedbackSent' | 'feedbackAsks'>;

export function asksSoFar(p: Asked): number {
  return p.feedbackAsks ?? (p.feedbackAt ? 1 : 0);
}

export function shouldAskFeedback(p: Asked, now: number = Date.now()): boolean {
  if (p.feedbackSent || (p.counters?.settled ?? 0) < ASK_AFTER_DAYS) return false;
  if (asksSoFar(p) >= MAX_ASKS) return false;
  return !p.feedbackAt || now - p.feedbackAt >= ASK_AGAIN_DAYS * 86400_000;
}
