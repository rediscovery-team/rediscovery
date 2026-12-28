// LINE 官方帳號「健運動健康計劃」按鈕記分（KJ 2026-12-21）
// 圖文選單的「運動紀錄」「拉伸紀錄」會送出文字；LINE 把事件送到我們的 Cloud Function（functions/index.js 的 lineOaWebhook），
// 先原封不動轉給原本的 Make.com 情境，再幫已綁定的人把今天的「運動」或「伸展（放鬆）」標成完成。
// 和網頁 App 打勾記在同一份紀錄，一天一項最多 1 分，不會重複。
//
// 官方帳號和網頁 App 在不同的 LINE provider，同一個人的 userId 不一樣，所以第一次要綁定：
// 沒綁定的人按按鈕會收到連結，用 LINE 登入 dailyten 後呼叫 linkLineOa 配對（lineOaLinks/{官方帳號 userId} = { uid }）。
//
// 這個檔案用 esbuild 打包成 functions/lib/lineOa.js（npm run build:functions），Cloud Function 才能用 src/ 的計分邏輯。
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { DayLog, Profile, Quest } from '../game.ts';
import { applyDayChange, checkinEntries, checkinKind, removedIds } from '../dayApply.ts';
import { publicOf } from '../publicProfile.ts';
import { seasonPatch } from '../season.ts';
import { DEFAULT_TZ, zonedParts } from '../reminder.ts';

export const MINI_APP_URL = 'https://miniapp.line.me/2013326568-lkl3AwIH';
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

export function verifySignature(rawBody: Buffer, signature: string | undefined, secret: string): boolean {
  if (!signature || !secret) return false;
  const want = createHmac('sha256', secret).update(rawBody).digest();
  const got = Buffer.from(signature, 'base64');
  return got.length === want.length && timingSafeEqual(got, want);
}

const today = () => zonedParts(new Date(), DEFAULT_TZ).date;

/**
 * 幫這位玩家把今天的運動／放鬆標成完成；已經完成或沒有資料就回傳 false。
 * 同一次寫入也會：換月時先結算上個月的賽季、更新公開資料（排行榜看的是這份），
 * 所以只用 LINE 按鈕、整個月沒打開 App 的人，分數一樣會上排行榜。
 */
export async function checkinUser(db: Firestore, uid: string, kind: 'ex' | 'relax', date = today()): Promise<boolean> {
  const userRef = db.doc(`users/${uid}`);
  const dayRef = db.doc(`users/${uid}/days/${date}`);
  return db.runTransaction(async (tx) => {
    const pSnap = await tx.get(userRef);
    const stored = pSnap.data() as Profile | undefined;
    if (!stored?.onboarded) return false;
    const dSnap = await tx.get(dayRef);
    const qSnap = await tx.get(db.collection(`users/${uid}/quests`).where('active', '==', true));
    const day: DayLog = dSnap.exists ? (dSnap.data() as DayLog) : { entries: {}, settled: false };
    if (day.settled) return false;
    const active = qSnap.docs.map((d) => ({ ...(d.data() as Quest), id: d.id }));
    const entries = checkinEntries(active, { ...day.entries }, kind);
    if (!entries) return false;
    const gone = removedIds(active, day.entries).map((id) => db.doc(`users/${uid}/quests/${id}`));
    const goneSnaps = gone.length ? await tx.getAll(...gone) : [];
    const quests = [...active, ...goneSnaps.filter((d) => d.exists).map((d) => ({ ...(d.data() as Quest), id: d.id, active: false }))];

    // 換月：先結算上個月，今天的活力值才會算在新的月份
    const season = seasonPatch(stored, date);
    const profile: Profile = { ...stored, ...season?.patch };
    const { profilePatch, dayDoc } = applyDayChange(profile, day, quests, entries, date);
    const patch = { ...season?.patch, ...profilePatch };
    tx.update(userRef, patch);
    tx.set(dayRef, dayDoc);
    tx.set(db.doc(`publicProfiles/${uid}`), { ...publicOf(uid, { ...profile, ...patch }, date.slice(0, 7)), updatedAt: Date.now() }, { merge: true });
    if (season?.result) {
      tx.set(db.doc(`users/${uid}/seasons/${season.result.id}`), { ...season.result, at: Date.now() });
      tx.set(db.collection(`users/${uid}/inbox`).doc(), { type: 'season', text: season.text, at: Date.now() });
    }
    return true;
  });
}

interface LineEvent {
  type: string;
  replyToken?: string;
  source?: { userId?: string };
  message?: { type: string; text?: string };
}

/** 處理 LINE 送來的事件；回傳要回覆的訊息（沒綁定的人才回，給綁定連結） */
export async function handleEvents(db: Firestore, events: LineEvent[]): Promise<{ replyToken: string; text: string }[]> {
  const replies: { replyToken: string; text: string }[] = [];
  // LINE 一次可能送來好幾個人的事件：其中一個失敗（例如資料有問題），其他人的分數還是要記
  for (const ev of events) {
    try {
      const r = await handleEvent(db, ev);
      if (r) replies.push(r);
    } catch (e) {
      console.error('lineOa event failed', e);
    }
  }
  return replies;
}

async function handleEvent(db: Firestore, ev: LineEvent): Promise<{ replyToken: string; text: string } | null> {
  if (ev.type !== 'message' || ev.message?.type !== 'text' || !ev.source?.userId) return null;
  const kind = checkinKind(ev.message.text ?? '');
  if (!kind) return null;
  const oaUid = ev.source.userId;
  const link = await db.doc(`lineOaLinks/${oaUid}`).get();
  if (link.exists) {
    await checkinUser(db, String(link.get('uid')), kind);
    return null;
  }
  // 還沒綁定：給一次性的綁定連結，綁定時順便把今天這次補記
  const token = randomBytes(16).toString('hex');
  await db.doc(`lineLinkTokens/${token}`).set({ oaUid, kind, date: today(), exp: Date.now() + TOKEN_TTL });
  if (!ev.replyToken) return null;
  return {
    replyToken: ev.replyToken,
    text: `第一次使用，請點下面的連結，用 LINE 登入「健運動」App（只要一次）。綁定後，在這裡按「運動紀錄」「拉伸紀錄」就會自動幫你記分，上排行榜！\n${MINI_APP_URL}?link=${token}`,
  };
}

/** 網頁 App 登入後呼叫：把官方帳號的 userId 配對到這位玩家，並補記按按鈕那天的分數 */
export async function linkAccount(db: Firestore, uid: string, token: string): Promise<{ ok: boolean; reason?: string; recorded?: boolean }> {
  if (!/^[a-f0-9]{32}$/.test(token)) return { ok: false, reason: 'bad-token' };
  const ref = db.doc(`lineLinkTokens/${token}`);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, reason: 'used-or-missing' };
  const t = snap.data() as { oaUid: string; kind: 'ex' | 'relax'; date: string; exp: number };
  await ref.delete();
  if (t.exp < Date.now()) return { ok: false, reason: 'expired' };
  await db.doc(`lineOaLinks/${t.oaUid}`).set({ uid, at: Date.now() });
  const recorded = t.date === today() ? await checkinUser(db, uid, t.kind, t.date).catch(() => false) : false;
  return { ok: true, recorded };
}

/** 用 Channel ID + secret 換短期的 channel access token（不用另外發長期 token） */
export async function issueAccessToken(channelId: string, secret: string): Promise<string> {
  const res = await fetch('https://api.line.me/v2/oauth/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: channelId, client_secret: secret }),
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string };
  if (!res.ok || !j.access_token) throw new Error(`token ${res.status}`);
  return j.access_token;
}

export async function reply(accessToken: string, replyToken: string, text: string) {
  const res = await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ replyToken, messages: [{ type: 'text', text }] }),
  });
  // 失敗要留下紀錄，不然綁定連結沒送出去也不會有人知道
  if (!res.ok) console.error('LINE reply failed', res.status, (await res.text().catch(() => '')).slice(0, 300));
}
