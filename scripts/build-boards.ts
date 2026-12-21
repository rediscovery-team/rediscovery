// 排行榜快取：由 GitHub Actions 每 30 分鐘執行（.github/workflows/boards.yml）
//   node --experimental-strip-types scripts/build-boards.ts
// 每次只讀「上次執行之後有更新」的公開資料（publicProfiles.updatedAt），合併進 leaderboards/_state，
// 再算出 leaderboards/dailyten 和 leaderboards/rediscovery 給 App 讀。一天做一次完整重讀（清掉刪除的帳號）。
// 需要環境變數 FIREBASE_SERVICE_ACCOUNT（服務帳戶 JSON）
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { SITES, buildBoards, compact, type BoardEntry } from '../src/boards.ts';
import { DEFAULT_TZ, zonedParts } from '../src/reminder.ts';

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}');
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const DAY = 24 * 60 * 60 * 1000;
const MARGIN = 2 * 60 * 1000; // 多讀 2 分鐘，避免時間差漏掉

interface State {
  lastRun: number;
  fullAt: number;
  users: Record<string, BoardEntry>;
}

async function main() {
  const now = Date.now();
  const month = zonedParts(new Date(now), DEFAULT_TZ).date.slice(0, 7);
  const stateRef = db.doc('leaderboards/_state');
  const old = (await stateRef.get()).data() as State | undefined;
  const full = !old || now - (old.fullAt ?? 0) > DAY || process.env.FULL === '1';

  const users: Record<string, BoardEntry> = full ? {} : { ...old!.users };
  const q = full
    ? db.collection('publicProfiles')
    : db.collection('publicProfiles').where('updatedAt', '>', old!.lastRun - MARGIN);
  const snap = await q.get();
  for (const d of snap.docs) users[d.id] = compact({ ...d.data(), uid: d.id }, month);
  // 換月後舊月份的欄位也要清掉
  for (const [uid, e] of Object.entries(users)) users[uid] = compact(e, month);

  const all = Object.values(users);
  const batch = db.batch();
  for (const site of SITES) batch.set(db.doc(`leaderboards/${site}`), buildBoards(all, site, month, now));
  batch.set(stateRef, { lastRun: now, fullAt: full ? now : old!.fullAt, users });
  await batch.commit();
  console.log(`${full ? '完整' : '增量'}更新：讀了 ${snap.size} 筆，共 ${all.length} 人，月份 ${month}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
