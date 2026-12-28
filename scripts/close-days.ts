// 每日 24:00 結算紀錄：由 GitHub Actions 每天台北時間 00:05 執行
//   node --experimental-strip-types scripts/close-days.ts
// 經驗值在打勾當下就已經加了；這裡只把「昨天以前還沒結算的日子」記錄下來：
// 連續天數、任務連續紀錄、結算天數，沒做的任務標成休息。不扣分。
// 需要環境變數 FIREBASE_SERVICE_ACCOUNT（服務帳戶 JSON）
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { DayLog, Profile, Quest } from '../src/game.ts';
import { closeDay } from '../src/closeDay.ts';
import { removedIds } from '../src/dayApply.ts';
import { DEFAULT_TZ, zonedParts } from '../src/reminder.ts';

const ONLY_UID = process.env.ONLY_UID?.trim() || '';
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}');
initializeApp({ credential: cert(sa) });
const db: Firestore = getFirestore();

async function main() {
  const users = ONLY_UID ? [await db.doc(`users/${ONLY_UID}`).get()] : (await db.collection('users').get()).docs;
  let closed = 0;
  for (const u of users) {
    const profile = u.data() as Profile | undefined;
    if (!profile?.onboarded) continue;
    const today = zonedParts(new Date(), profile.reminderTz || DEFAULT_TZ).date;
    const open = await u.ref.collection('days').where('settled', '==', false).get();
    const dates = open.docs.map((d) => d.id).filter((d) => d < today).sort();
    for (const date of dates) {
      try {
        await db.runTransaction(async (tx) => {
          const pSnap = await tx.get(u.ref);
          const dSnap = await tx.get(u.ref.collection('days').doc(date));
          const qSnap = await tx.get(u.ref.collection('quests').where('active', '==', true));
          const day = dSnap.data() as DayLog | undefined;
          if (!day || day.settled) return;
          const active = qSnap.docs.map((q) => ({ ...(q.data() as Quest), id: q.id }));
          // 那天有做、後來拿掉的活動也要算，不然半夜會把分數收回去
          const gone = removedIds(active, day.entries).map((id) => u.ref.collection('quests').doc(id));
          const goneSnaps = gone.length ? await tx.getAll(...gone) : [];
          const quests = [...active, ...goneSnaps.filter((q) => q.exists).map((q) => ({ ...(q.data() as Quest), id: q.id, active: false }))];
          const { profilePatch, dayDoc, questPatches } = closeDay(pSnap.data() as Profile, day, quests, date, true);
          for (const q of questPatches) tx.update(u.ref.collection('quests').doc(q.id), q.patch);
          tx.update(u.ref, profilePatch);
          tx.set(dSnap.ref, dayDoc);
        });
        closed++;
      } catch (e) {
        console.warn(`  ${u.id.slice(0, 6)} ${date} 結算失敗：${(e as Error).message}`);
      }
    }
  }
  console.log(`完成：結算 ${closed} 天`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
