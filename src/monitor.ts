// 錯誤監控：把使用者手機上發生的錯誤送到 Firestore 的 clientErrors（每次開啟最多 5 則）
import { addDoc, collection } from 'firebase/firestore';
import { auth, db } from './firebase';

let sent = 0;
const seen = new Set<string>();

export function reportError(err: unknown, where = '') {
  try {
    const e = err instanceof Error ? err : new Error(String(err));
    const message = `${where ? `[${where}] ` : ''}${e.message || 'unknown'}`.slice(0, 500);
    if (sent >= 5 || seen.has(message)) return;
    // 網路斷線、使用者取消等常見狀況不回報
    if (/network|Failed to fetch|Load failed|popup-closed|cancelled|AbortError|NotAllowedError/i.test(message)) return;
    seen.add(message);
    sent++;
    addDoc(collection(db, 'clientErrors'), {
      message,
      stack: (e.stack ?? '').slice(0, 4000),
      url: location.pathname,
      ua: navigator.userAgent.slice(0, 200),
      uid: auth.currentUser?.uid ?? null,
      at: Date.now(),
    }).catch(() => {});
  } catch {
    /* 回報失敗就算了 */
  }
}

export function startMonitor() {
  if (location.hostname === 'localhost') return;
  window.addEventListener('error', (e) => reportError(e.error ?? e.message, 'error'));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'));
}
