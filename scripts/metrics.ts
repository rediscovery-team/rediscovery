// 每日數據報告：玩家數、活躍、留存、完成率、回饋、錯誤
//   由 GitHub Actions 每天執行，結果顯示在 Actions 的執行摘要，也存到 Firestore metrics/{date}
//   需要環境變數 FIREBASE_SERVICE_ACCOUNT
import fs from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { addDays, daysBetween, type DayLog, type Profile } from '../src/game.ts';
import { reportDate } from '../src/reminder.ts';
import { SITES, siteOf } from '../src/boards.ts';

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}')) });
const db = getFirestore();
const TZ = 'Asia/Taipei';
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');

async function main() {
  // GitHub 排程常晚好幾個小時（原訂 23:40，常到隔天凌晨 4–5 點才跑），中午前跑的話就算前一天
  const today = reportDate(new Date(), TZ);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, -6 + i));

  const users = (await db.collection('users').get()).docs.map((d) => ({ id: d.id, ...(d.data() as Profile) }));
  const players = users.filter((u) => u.onboarded);
  const newThisWeek = players.filter((u) => daysBetween(u.challengeStart, today) < 7).length;

  // 每位玩家有結算的日期
  const daySnap = await db.collectionGroup('days').get();
  const active = new Map<string, Set<string>>(); // uid → 日期
  const perDate = new Map<string, Set<string>>(); // 日期 → uid
  let entries = 0;
  let done = 0;
  for (const d of daySnap.docs) {
    const uid = d.ref.parent.parent!.id;
    const log = d.data() as DayLog;
    const any = Object.values(log.entries ?? {}).some((e) => e.status === 'done' || e.status === 'partial');
    if (!log.settled && !any) continue;
    if (!active.has(uid)) active.set(uid, new Set());
    active.get(uid)!.add(d.id);
    if (!perDate.has(d.id)) perDate.set(d.id, new Set());
    perDate.get(d.id)!.add(uid);
    // 還沒結算的那天（今天）紀錄裡只有做過的，沒做的還沒寫進去，算進來完成率會虛高
    if (week.includes(d.id) && log.settled) {
      const list = Object.values(log.entries ?? {});
      entries += list.length;
      done += list.filter((e) => e.status === 'done').length + list.filter((e) => e.status === 'partial').length * 0.5;
    }
  }
  const dau = week.map((d) => perDate.get(d)?.size ?? 0);
  const wau = new Set(week.flatMap((d) => [...(perDate.get(d) ?? [])])).size;

  // 留存：第 N 天（從挑戰開始算）還有活動的比例，只算已經走到那天的玩家
  function retention(n: number, group = players) {
    const eligible = group.filter((u) => daysBetween(u.challengeStart, today) >= n);
    const kept = eligible.filter((u) => [...(active.get(u.id) ?? [])].some((d) => daysBetween(u.challengeStart, d) >= n));
    return { kept: kept.length, of: eligible.length };
  }
  const d1 = retention(1);
  const d7 = retention(7);
  const d30 = retention(30);
  const bySite = SITES.map((site) => {
    const group = players.filter((u) => siteOf(u.id) === site);
    return {
      site,
      players: group.length,
      wau: group.filter((u) => week.some((d) => perDate.get(d)?.has(u.id))).length,
      d1: retention(1, group),
      d7: retention(7, group),
    };
  });

  const reminders = players.filter((u) => u.reminderOn).length;
  const tokens = (await db.collectionGroup('pushTokens').get()).size;

  const since = Date.now() - 7 * 86400_000;
  const fb = (await db.collection('feedback').get()).docs.map((d) => d.data() as { rating: number; text: string; at: number });
  const fbWeek = fb.filter((f) => f.at >= since);
  const avgRating = fb.length ? (fb.reduce((s, f) => s + f.rating, 0) / fb.length).toFixed(1) : '—';
  const errs = (await db.collection('clientErrors').where('at', '>=', since).get()).docs.map((d) => d.data() as { message: string });
  const topErr = [...errs.reduce((m, e) => m.set(e.message, (m.get(e.message) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const summary = {
    date: today,
    players: players.length,
    newThisWeek,
    wau,
    dau,
    d1,
    d7,
    d30,
    completion7d: entries ? Math.round((done / entries) * 100) / 100 : null,
    reminders,
    pushDevices: tokens,
    feedbackTotal: fb.length,
    avgRating,
    errors7d: errs.length,
    bySite,
  };
  await db.doc(`metrics/${today}`).set(summary);

  const md = [
    `## 健運動 數據報告 ${today}`,
    '',
    '| 指標 | 數值 |',
    '| --- | --- |',
    `| 玩家（完成覺醒） | ${players.length} |`,
    `| 本週新玩家 | ${newThisWeek} |`,
    `| 本週活躍（WAU） | ${wau} |`,
    `| 每日活躍（近 7 天） | ${week.map((d, i) => `${d.slice(5)}: ${dau[i]}`).join('、')} |`,
    `| 次日留存 D1 | ${pct(d1.kept, d1.of)}（${d1.kept}/${d1.of}） |`,
    `| 7 日留存 D7 | ${pct(d7.kept, d7.of)}（${d7.kept}/${d7.of}） |`,
    `| 30 日留存 D30 | ${pct(d30.kept, d30.of)}（${d30.kept}/${d30.of}） |`,
    `| 近 7 天任務完成率 | ${summary.completion7d === null ? '—' : `${Math.round(summary.completion7d * 100)}%`} |`,
    `| 開啟每日提醒 | ${reminders} 人（${tokens} 台裝置） |`,
    `| 回饋平均分數 | ${avgRating}（共 ${fb.length} 則） |`,
    `| 近 7 天錯誤 | ${errs.length} 則 |`,
    '',
    '### 兩個網站分開看',
    '| 網站 | 玩家 | 本週活躍 | D1 | D7 |',
    '| --- | --- | --- | --- | --- |',
    ...bySite.map((b) => `| ${b.site === 'dailyten' ? 'dailyten（LINE 登入）' : 'rediscovery（Google／Email）'} | ${b.players} | ${b.wau} | ${pct(b.d1.kept, b.d1.of)}（${b.d1.kept}/${b.d1.of}） | ${pct(b.d7.kept, b.d7.of)}（${b.d7.kept}/${b.d7.of}） |`),
    '',
    '### 本週回饋',
    ...(fbWeek.length ? fbWeek.map((f) => `- ${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)} ${f.text || '（沒有留言）'}`) : ['- 沒有新的回饋']),
    '',
    '### 最常見的錯誤',
    ...(topErr.length ? topErr.map(([m, n]) => `- ${n} 次：\`${m.replace(/`/g, "'")}\``) : ['- 沒有錯誤 🎉']),
  ].join('\n');
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
