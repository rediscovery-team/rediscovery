// 每日提醒推播：由 GitHub Actions 每小時執行一次
//   node --experimental-strip-types scripts/send-reminders.ts            → 送給「現在該提醒」的玩家
//   node --experimental-strip-types scripts/send-reminders.ts --test     → 立刻送一則測試通知給所有已開啟的裝置
//   node --experimental-strip-types scripts/send-reminders.ts --exercise-test → 立刻送一則運動提醒（ONLY_UID 可只送給一位）
// 需要環境變數 FIREBASE_SERVICE_ACCOUNT（服務帳戶 JSON）
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { addDays, dayNumber, liveDayStreak, type DayLog, type Profile } from '../src/game.ts';
import { buildExerciseReminder, buildReminder, DEFAULT_HOUR, DEFAULT_TZ, EXERCISE_HOUR, targetSlot } from '../src/reminder.ts';

const APP_URL = 'https://rediscovery.web.app/';
const TEST = process.argv.includes('--test');
/** 立刻送一則運動提醒（測試用，可搭配 ONLY_UID） */
const EXERCISE_TEST = process.argv.includes('--exercise-test');
const ONLY_UID = process.env.ONLY_UID?.trim() || '';
/** 排程延遲時，最多補送幾小時前的提醒 */
const CATCH_UP_HOURS = 2;

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}');
initializeApp({ credential: cert(sa) });
const db: Firestore = getFirestore();
const messaging = getMessaging();

async function main() {
  const tokenSnap = await db.collectionGroup('pushTokens').get();
  const byUser = new Map<string, string[]>();
  for (const d of tokenSnap.docs) {
    const uid = d.ref.parent.parent!.id;
    if (ONLY_UID && uid !== ONLY_UID) continue;
    byUser.set(uid, [...(byUser.get(uid) ?? []), d.id]);
  }
  console.log(`裝置 ${tokenSnap.size} 台，玩家 ${byUser.size} 位${TEST ? '（測試模式）' : ''}`);

  let sent = 0;
  let removed = 0;
  let exercise = 0;
  for (const [uid, tokens] of byUser) {
    const userRef = db.doc(`users/${uid}`);
    const profile = (await userRef.get()).data() as Profile | undefined;
    if (!profile || !profile.onboarded) continue;
    if (!TEST && !EXERCISE_TEST && profile.reminderOn === false) continue;

    const tz = profile.reminderTz || DEFAULT_TZ;
    const want = profile.reminderHour ?? DEFAULT_HOUR;
    const slot = targetSlot(new Date(), tz);
    const today = slot.date;
    const elder = profile.theme === 'elder';
    const icon = `${APP_URL}icons/${profile.homeIcon || 'default'}-180.png`;

    /** 送一則通知到這位玩家的所有裝置，回傳成功幾台 */
    const send = async (title: string, body: string, tag: string) => {
      const res = await messaging.sendEachForMulticast({
        tokens,
        notification: { title, body },
        webpush: {
          notification: { title, body, icon, badge: icon, tag, renotify: true },
          fcmOptions: { link: APP_URL },
        },
      });
      res.responses.forEach((r, i) => {
        if (r.success) return sent++;
        const code = r.error?.code ?? '';
        console.warn(`  ${uid.slice(0, 6)} 送出失敗：${code}`);
        if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument')) {
          removed++;
          userRef.collection('pushTokens').doc(tokens[i]).delete().catch(() => {});
        }
      });
      return res.successCount;
    };

    if (EXERCISE_TEST) {
      const m = buildExerciseReminder({ elder, day: dayNumber(profile.challengeStart, today) });
      if ((await send(m.title, m.body, 'exercise-reminder')) > 0) exercise++;
      continue;
    }

    // 早上 9 點運動提醒（設定裡可關）
    const exLate = slot.hour - EXERCISE_HOUR;
    if (!TEST && profile.exerciseReminderOn !== false && exLate >= 0 && exLate <= CATCH_UP_HOURS && profile.lastExerciseReminder !== today) {
      const m = buildExerciseReminder({ elder, day: dayNumber(profile.challengeStart, today) });
      if ((await send(m.title, m.body, 'exercise-reminder')) > 0) {
        await userRef.update({ lastExerciseReminder: today });
        exercise++;
      }
    }

    if (!TEST) {
      const late = slot.hour - want;
      if (late < 0 || late > CATCH_UP_HOURS) continue;
      if (profile.lastReminder === slot.date) continue;
    }

    const [questSnap, daySnap, ySnap] = await Promise.all([
      userRef.collection('quests').where('active', '==', true).get(),
      userRef.collection('days').doc(today).get(),
      userRef.collection('days').doc(addDays(today, -1)).get(),
    ]);
    const entries = (daySnap.data() as DayLog | undefined)?.entries ?? {};
    const done = questSnap.docs.filter((q) => ['done', 'partial'].includes(entries[q.id]?.status ?? '')).length;
    const y = ySnap.data() as DayLog | undefined;
    const msg = buildReminder({
      name: profile.name,
      day: dayNumber(profile.challengeStart, today),
      total: questSnap.size,
      done,
      streak: liveDayStreak(profile, today),
      settledYesterday: !y || y.settled || Object.keys(y.entries ?? {}).length === 0 || today <= profile.challengeStart,
    });
    const title = TEST ? '[系統] 推播測試' : msg.title;
    const body = TEST ? `伺服器推播成功！${msg.body}` : msg.body;
    const ok = await send(title, body, 'daily-reminder');
    if (!TEST && ok > 0) await userRef.update({ lastReminder: slot.date });
  }
  console.log(`完成：送出 ${sent} 則（運動提醒 ${exercise} 位），清除失效裝置 ${removed} 台`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
