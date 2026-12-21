// dailyten.web.app 的 LINE 登入：把 LIFF 拿到的 LINE ID token 換成 Firebase 自訂 token
// 部署：firebase deploy --only functions（需要 Blaze 方案）
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

initializeApp();

/** LINE MINI App 頻道的 Channel ID（公開資訊，不是密鑰），可用環境變數 LINE_CHANNEL_ID 覆蓋 */
const LINE_CHANNEL_ID = process.env.LINE_CHANNEL_ID || '';

export const lineLogin = onCall(
  { region: 'asia-east1', cors: ['https://dailyten.web.app', 'https://dailyten.firebaseapp.com', /localhost:\d+$/], maxInstances: 5 },
  async (req) => {
    const idToken = req.data?.idToken;
    if (typeof idToken !== 'string' || idToken.length > 4096) throw new HttpsError('invalid-argument', 'idToken required');
    if (!LINE_CHANNEL_ID) throw new HttpsError('failed-precondition', 'LINE_CHANNEL_ID not set');

    // 交給 LINE 官方驗證簽章、有效期限與 aud（必須是我們的頻道）
    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: idToken, client_id: LINE_CHANNEL_ID }),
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
