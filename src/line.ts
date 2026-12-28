// dailyten.web.app 的 LINE 登入：
//   1. LIFF 取得 LINE 的 ID token（在 LINE MINI App 裡會自動登入；在一般瀏覽器會跳 LINE 登入頁）
//   2. 交給 Cloud Function lineLogin 向 LINE 驗證，換成 Firebase 自訂 token
//   3. signInWithCustomToken，之後和原本一樣用 Firebase uid 讀寫 Firestore
import type { Liff } from '@line/liff';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app, auth } from './firebase';
import { LIFF_ID } from './site';

let liffPromise: Promise<Liff> | null = null;

/** 只有 dailyten 才載入 LIFF SDK，rediscovery 不會多下載 */
export function initLiff(): Promise<Liff> {
  if (!liffPromise) {
    liffPromise = import('@line/liff').then(async ({ default: liff }) => {
      if (!LIFF_ID) throw Object.assign(new Error('LIFF ID not set'), { code: 'line/no-liff-id' });
      await liff.init({ liffId: LIFF_ID });
      return liff;
    });
    liffPromise.catch(() => { liffPromise = null; });
  }
  return liffPromise;
}

const flag = (key: string) => ({
  get: () => { try { return sessionStorage.getItem(key) === '1'; } catch { return false; } },
  set: (on: boolean) => { try { if (on) sessionStorage.setItem(key, '1'); else sessionStorage.removeItem(key); } catch { /* ignore */ } },
});
/** 剛按過登出：在 LINE 裡（MINI App）LINE 會一直是登入的，不記下來就會馬上又自動登入。關掉 App 再打開會重新自動登入 */
export const signedOut = flag('lineSignedOut');
/** 為了換新的 ID token 已經重新整理過一次，不要一直重來 */
const reloaded = flag('lineReloaded');

/** 已經登入 LINE（MINI App 裡、或剛從 LINE 登入頁回來）就直接換成 Firebase 登入；否則回傳 false */
export async function lineSignInIfReady(): Promise<boolean> {
  const liff = await initLiff();
  if (!liff.isLoggedIn()) return false;
  const idToken = liff.getIDToken();
  if (!idToken) return false;
  try {
    const call = httpsCallable<{ idToken: string }, { token: string }>(getFunctions(app, 'asia-east1'), 'lineLogin');
    const { data } = await call({ idToken });
    await signInWithCustomToken(auth, data.token);
    reloaded.set(false);
    return true;
  } catch (e) {
    // ID token 只有 1 小時（LIFF 會留著舊的）：登出 LINE 才會重新拿
    if ((e as { message?: string })?.message?.includes('expired')) {
      liff.logout();
      // 在 LINE 裡，重新載入時 liff.init() 會自動拿新的；一般瀏覽器則是按「用 LINE 登入」
      if (liff.isInClient() && !reloaded.get()) {
        reloaded.set(true);
        location.reload();
        return new Promise(() => {}); // 等畫面重新載入，先不要顯示錯誤
      }
    }
    throw e;
  }
}

/** 跳到 LINE 登入頁，登入完回到同一頁 */
export async function lineLogin() {
  const liff = await initLiff();
  // LINE 規定：LIFF 瀏覽器裡不能用 liff.login()，init 的時候就會自動登入（https://developers.line.biz/en/reference/liff/#login）
  if (liff.isInClient()) throw Object.assign(new Error('no session in LINE'), { code: 'line/reopen' });
  liff.login({ redirectUri: window.location.href });
}

/** 登出：Firebase 和 LINE 都登出，不然回到登入頁又會自動登入 */
export async function lineSignOut() {
  signedOut.set(true);
  try {
    const liff = await initLiff();
    if (!liff.isInClient() && liff.isLoggedIn()) liff.logout();
  } catch {
    // LIFF 沒設定好也照樣登出 Firebase
  }
  await signOut(auth);
}

// ---------- 官方帳號按鈕記分：第一次要綁定（src/server/lineOa.ts） ----------
const OA_LINK = 'oaLink';

/** 從網址拿綁定碼（?link=…；從 MINI App 打開時會包在 liff.state 裡），先記起來，登入後再用 */
export function captureOaLink() {
  try {
    const p = new URLSearchParams(location.search);
    let token = p.get('link');
    const state = p.get('liff.state');
    if (!token && state) token = new URLSearchParams(state.slice(state.indexOf('?') + 1)).get('link');
    if (token && /^[a-f0-9]{32}$/.test(token)) sessionStorage.setItem(OA_LINK, token);
  } catch { /* ignore */ }
}

/** 登入後：有綁定碼就配對官方帳號。回傳 null 表示沒有要綁定的 */
export async function linkOaIfPending(): Promise<{ ok: boolean; recorded?: boolean } | null> {
  let token: string | null = null;
  try { token = sessionStorage.getItem(OA_LINK); } catch { /* ignore */ }
  if (!token) return null;
  // 先拿掉再送：綁定碼只能用一次，畫面重跑時才不會送第二次、顯示「已經用過」
  try { sessionStorage.removeItem(OA_LINK); } catch { /* ignore */ }
  try {
    const call = httpsCallable<{ token: string }, { ok: boolean; recorded?: boolean }>(getFunctions(app, 'asia-east1'), 'linkLineOa');
    const { data } = await call({ token });
    return data;
  } catch (e) {
    try { sessionStorage.setItem(OA_LINK, token); } catch { /* ignore */ } // 沒送成功，下次打開再試
    throw e;
  }
}
