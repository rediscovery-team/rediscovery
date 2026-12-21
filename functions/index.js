// dailyten.web.app 的 LINE 登入：把 LIFF 拿到的 LINE ID token 換成 Firebase 自訂 token
// 部署：firebase deploy --only functions（需要 Blaze 方案）
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { handleEvents, issueAccessToken, linkAccount, reply, verifySignature } from './lib/lineOa.js';

initializeApp();

/** LINE MINI App 頻道「健運動」的 Channel ID（公開資訊，不是密鑰）：Developing、Review、Published 各一個 */
const LINE_CHANNEL_IDS = (process.env.LINE_CHANNEL_IDS || '2013326566,2013326567,2013326568').split(',');

/** 只看 token 的 aud 來決定要用哪個 Channel ID 驗證（真正的驗證交給 LINE） */
function audOf(idToken) {
  try {
    return String(JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString()).aud);
  } catch {
    return '';
  }
}

export const lineLogin = onCall(
  { region: 'asia-east1', cors: ['https://dailyten.web.app', 'https://dailyten.firebaseapp.com', /localhost:\d+$/], maxInstances: 5 },
  async (req) => {
    const idToken = req.data?.idToken;
    if (typeof idToken !== 'string' || idToken.length > 4096) throw new HttpsError('invalid-argument', 'idToken required');
    const channelId = audOf(idToken);
    if (!LINE_CHANNEL_IDS.includes(channelId)) throw new HttpsError('unauthenticated', 'unknown channel');

    // 交給 LINE 官方驗證簽章、有效期限與 aud（必須是我們的頻道）
    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: idToken, client_id: channelId }),
    });
    const info = await res.json().catch(() => ({}));
    if (!res.ok || !info.sub) {
      const msg = String(info.error_description || 'invalid token');
      throw new HttpsError('unauthenticated', msg.toLowerCase().includes('expired') ? 'expired' : msg);
    }

    const uid = `line:${info.sub}`;
    const auth = getAuth();
    const profile = {
      displayName: typeof info.name === 'string' ? info.name.slice(0, 50) : undefined,
      photoURL: typeof info.picture === 'string' && info.picture.startsWith('https://') ? info.picture : undefined,
    };
    try {
      await auth.getUser(uid);
    } catch (e) {
      if (e?.code !== 'auth/user-not-found') throw e;
      await auth.createUser({ uid, ...profile });
    }
    const token = await auth.createCustomToken(uid, { provider: 'line' });
    return { token };
  },
);

// ---------- LINE 官方帳號「健運動健康計劃」按鈕記分（src/server/lineOa.ts） ----------
// 官方帳號 Messaging API 的 Channel ID（公開資訊）；Channel secret 和原本 Make.com 的網址放在 Secret Manager：
//   firebase functions:secrets:set LINE_OA_SECRET
//   firebase functions:secrets:set LINE_OA_FORWARD_URL
const OA_CHANNEL_ID = '2009001376';
const OA_SECRET = defineSecret('LINE_OA_SECRET');
const OA_FORWARD_URL = defineSecret('LINE_OA_FORWARD_URL');

let cachedToken = { value: '', exp: 0 };
async function oaToken() {
  if (cachedToken.exp > Date.now()) return cachedToken.value;
  const value = await issueAccessToken(OA_CHANNEL_ID, OA_SECRET.value());
  cachedToken = { value, exp: Date.now() + 20 * 24 * 60 * 60 * 1000 }; // 短期 token 30 天有效，提早換
  return value;
}

export const lineOaWebhook = onRequest(
  { region: 'asia-east1', secrets: [OA_SECRET, OA_FORWARD_URL], maxInstances: 5, timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method !== 'POST') { res.status(200).send('ok'); return; }
    const signature = req.get('x-line-signature');
    if (!verifySignature(req.rawBody, signature, OA_SECRET.value())) { res.status(401).send('bad signature'); return; }

    // 1. 原封不動轉給原本的 Make.com 情境（簽章一起帶過去，Make 那邊照常運作）
    const forward = OA_FORWARD_URL.value();
    if (forward) {
      await fetch(forward, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-line-signature': signature },
        body: req.rawBody,
        signal: AbortSignal.timeout(8000),
      }).catch((e) => console.error('forward to Make failed', e));
    }

    // 2. 記分；沒綁定的人回覆綁定連結
    try {
      const replies = await handleEvents(getFirestore(), req.body?.events ?? []);
      if (replies.length) {
        const token = await oaToken();
        for (const r of replies) await reply(token, r.replyToken, r.text);
      }
    } catch (e) {
      console.error('lineOa', e);
    }
    res.status(200).send('ok');
  },
);

/** 網頁 App（dailyten）登入後，用官方帳號給的連結配對帳號 */
export const linkLineOa = onCall(
  { region: 'asia-east1', cors: ['https://dailyten.web.app', 'https://dailyten.firebaseapp.com', /localhost:\d+$/], maxInstances: 5 },
  async (req) => {
    if (!req.auth?.uid) throw new HttpsError('unauthenticated', 'login required');
    const token = String(req.data?.token ?? '');
    return linkAccount(getFirestore(), req.auth.uid, token);
  },
);
