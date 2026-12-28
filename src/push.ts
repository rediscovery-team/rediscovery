// 網頁推播（Firebase Cloud Messaging）：檢查環境、訂閱、取消、測試
import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { app, db } from './firebase';
import { isStandalone, platform } from './homeIcon';
import { DEFAULT_TZ, TEST_MESSAGE } from './reminder';

// Firebase Console → 專案設定 → Cloud Messaging → 網路推播憑證（公開金鑰，可放前端）
export const VAPID_KEY = 'BEVTFsdzkC4AXP0aWcDd_7DzmrXu84zDpgWjTD_BSCejDDAkRBAaEcy7F40l7Anw0D4Xvjk9nwQbqN2ja-00PrY';

const IN_APP = /Line\/|FBAN|FBAV|Instagram|Messenger|MicroMessenger|; wv\)/i.test(navigator.userAgent);
const TOKEN_KEY = 'pushToken';

export type PushState =
  | 'in-app' // LINE 等內建瀏覽器
  | 'ios-browser' // iPhone 尚未加到主畫面
  | 'ios-old' // iOS 太舊
  | 'unsupported'
  | 'denied'
  | 'off'
  | 'on';

function iosVersion(): number | null {
  const m = navigator.userAgent.match(/OS (\d+)_(\d+)/);
  return m ? Number(m[1]) + Number(m[2]) / 100 : null;
}

export async function pushState(): Promise<PushState> {
  if (IN_APP) return 'in-app';
  if (platform() === 'ios') {
    const v = iosVersion();
    if (v !== null && v < 16.04) return 'ios-old';
    if (!isStandalone()) return 'ios-browser';
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !(await isSupported().catch(() => false)))
    return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'granted' && localStorage.getItem(TOKEN_KEY)) return 'on';
  return 'off';
}

async function swRegistration() {
  return navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
}

/** 必須在使用者點按鈕時呼叫（iOS 規定權限請求要由使用者觸發） */
export async function enablePush(uid: string): Promise<PushState> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const reg = await swRegistration();
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error('無法取得推播權杖');
  const old = localStorage.getItem(TOKEN_KEY);
  if (old && old !== token) await deleteDoc(doc(db, 'users', uid, 'pushTokens', old)).catch(() => {});
  await setDoc(doc(db, 'users', uid, 'pushTokens', token), {
    token,
    platform: platform(),
    standalone: isStandalone(),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ,
    ua: navigator.userAgent.slice(0, 200),
    updatedAt: Date.now(),
  });
  localStorage.setItem(TOKEN_KEY, token);
  return 'on';
}

/** 這台手機不再收這個帳號的提醒（關閉提醒、登出時用） */
export async function disablePush(uid: string) {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return; // 沒開過通知；LINE 等瀏覽器裡叫 getMessaging 會出錯
  localStorage.removeItem(TOKEN_KEY);
  await deleteDoc(doc(db, 'users', uid, 'pushTokens', token)).catch(() => {});
  await deleteToken(getMessaging(app)).catch(() => {});
}

/** 在這台手機上立刻顯示一則通知，確認通知會出現在鎖定畫面／通知中心 */
export async function testNotification() {
  const reg = await swRegistration();
  await navigator.serviceWorker.ready;
  await reg.showNotification(TEST_MESSAGE.title, {
    body: TEST_MESSAGE.body,
    icon: '/icons/default-180.png?v=5',
    badge: '/icons/default-180.png?v=5',
    data: { link: '/' },
  });
}
