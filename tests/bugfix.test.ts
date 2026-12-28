// 2026-12-24 全面檢查時修好的規則：每一個都對應一個真的發生過的錯誤，避免以後又壞掉
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, anyDone, cleanName, liveDayStreak, liveQuestState, nextDayStreak, nextQuestState, settleDay,
  type DayEntry, type DayLog, type Profile, type Quest,
} from '../src/game.ts';
import { closeDay } from '../src/closeDay.ts';
import { applyDayChange, removedIds } from '../src/dayApply.ts';
import { nextMoves } from '../src/moves.ts';
import { bars, habitRates, planSuggestions, summary, type DayMap, type QuestMap } from '../src/insights.ts';
import { stepFor } from '../src/data.ts';
import { ranksOf, totalOf } from '../src/boards.ts';
import { rolloverSeason, seasonPatch } from '../src/season.ts';
import { publicOf } from '../src/publicProfile.ts';
import { ACHIEVEMENTS, achievementNews, achievementsFor } from '../src/achievements.ts';
import { appUrlOf, buildReminder } from '../src/reminder.ts';
import { friendlyError } from '../src/net.ts';

const GAME_WORDS = /系統|獵人|任務|XP|賽季|懲罰|魔晶石|商店|覺醒|Lv\./;
const START = '2026-12-01';
const noon = (d: string) => new Date(`${d}T12:00:00`).getTime();

const quest = (id: string, extra: Partial<Quest> = {}): Quest => ({
  id, title: id, note: '', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', active: true, order: 0,
  createdAt: noon(START), streak: 0, bestStreak: 0, lastDoneDate: null, weekKey: null, weekCount: 0, ...extra,
});
const profile = (extra: Partial<Profile> = {}): Profile => ({
  name: '王阿姨', avatar: 'e-cat', challengeStart: START, xp: 0,
  stats: { con: 8, foc: 8, dis: 8, str: 8, int: 8 }, startStats: { con: 8, foc: 8, dis: 8, str: 8, int: 8 },
  dayStreak: 0, bestDayStreak: 0, lastActiveDate: null, activeDates: [], onboarded: true, createdAt: 0, ...extra,
});
const done: DayEntry = { status: 'done' };
const open: DayLog = { entries: {}, settled: false };

/** 打勾：和 App、LINE 按鈕用同一個計算 */
function tick(p: Profile, day: DayLog, qs: Quest[], entries: Record<string, DayEntry>, date: string) {
  const r = applyDayChange(p, day, qs, entries, date);
  return { p: { ...p, ...r.profilePatch } as Profile, day: r.dayDoc as DayLog, xp: r.xp };
}

test('名字：最多 20 個字，表情符號不會被切成一半', () => {
  assert.equal(cleanName('  王阿姨  '), '王阿姨');
  assert.equal(cleanName('一'.repeat(30)).length, 20);
  const out = cleanName(`${'一'.repeat(19)}😀`);
  assert.equal(out, '一'.repeat(19));
});

test('連續天數：今天做了一項就先加上去，不用等到明天', () => {
  const p = { dayStreak: 4, lastActiveDate: '2026-12-23' };
  assert.equal(liveDayStreak(p, '2026-12-24'), 4);
  assert.equal(liveDayStreak(p, '2026-12-24', true), 5);
  assert.equal(liveDayStreak(p, '2026-12-25', true), 1); // 中間斷了一天，從今天重新算
  assert.equal(liveDayStreak({ dayStreak: 0, lastActiveDate: null }, '2026-12-24', true), 1);
  assert.equal(liveDayStreak({ dayStreak: 5, lastActiveDate: '2026-12-24' }, '2026-12-24', true), 5); // 今天已經算過
  assert.ok(anyDone([{ id: 'a', target: null }], { a: { status: 'partial' } }));
  assert.ok(!anyDone([{ id: 'a', target: null }], { a: { status: 'skipped' } }));
});

test('活動卡：今天做完，「連續」和「本週」馬上加 1；斷掉的不再顯示', () => {
  const q = { freqPerWeek: 7, streak: 3, bestStreak: 3, lastDoneDate: '2026-12-23', weekKey: '2026-12-21', weekCount: 3 };
  assert.deepEqual(liveQuestState(q, '2026-12-24', false), { streak: 3, weekCount: 3 });
  const live = liveQuestState(q, '2026-12-24', true);
  assert.equal(live.streak, 4);
  assert.equal(live.weekCount, 4);
  assert.deepEqual(liveQuestState(q, '2026-12-28', false), { streak: 0, weekCount: 0 });
});

test('晚一點才送到的紀錄：不會把後來的連續天數歸零，能把中斷的地方接起來', () => {
  const p = { dayStreak: 1, bestDayStreak: 5, lastActiveDate: '2026-12-24', activeDates: ['2026-12-21', '2026-12-22', '2026-12-24'] };
  const late = nextDayStreak(p, '2026-12-23', true); // 23 號沒網路，25 號才送到
  assert.equal(late.dayStreak, 4);
  assert.equal(late.lastActiveDate, '2026-12-24');
  assert.equal(nextDayStreak(p, '2026-12-10', true).dayStreak, 1); // 很久以前的：不影響現在的連續天數
  // 手機日期曾經設到很久以後：之後照一般規則算，不能永遠卡住
  assert.equal(nextDayStreak({ ...p, lastActiveDate: '2030-01-01' }, '2026-12-25', true).dayStreak, 1);

  const q = { freqPerWeek: 7, streak: 2, bestStreak: 2, lastDoneDate: '2026-12-24', weekKey: '2026-12-21', weekCount: 2 };
  assert.equal(nextQuestState(q, '2026-12-24', 1).weekCount, 2); // 同一天再算一次，不重複
  assert.equal(nextQuestState(q, '2026-12-22', 1).weekCount, 3); // 補記前面的日子
  assert.equal(nextQuestState(q, '2026-12-22', 1).streak, 2);
  assert.equal(nextQuestState(q, '2026-12-22', 1, true).weekCount, 2); // 那天以前結算過，不再加
});

test('拿掉今天做完的活動：已經拿到的活力值不收回', () => {
  const qs = [quest('散步'), quest('喝茶')];
  const a = tick(profile(), open, qs, { 散步: done, 喝茶: done }, '2026-12-24');
  assert.equal(a.p.xp, 100); // 25×2＋全部做完 50
  const left = [qs[0], { ...qs[1], active: false }];
  assert.deepEqual(removedIds([qs[0]], a.day.entries), ['喝茶']);
  const b = tick(a.p, a.day, left, a.day.entries, '2026-12-24');
  assert.equal(b.xp, 0);
  // 拿掉的活動沒有紀錄時，不影響「全部做完」
  assert.ok(settleDay(left, { 散步: done }).allClear);
});

test('半夜結算只補分、不收回：全部做完後又加新活動，+50 不會被扣掉', () => {
  const qs = [quest('散步'), quest('喝茶')];
  const a = tick(profile(), open, qs, { 散步: done, 喝茶: done }, '2026-12-24');
  const r = closeDay(a.p, a.day, [...qs, quest('新加的')], '2026-12-24', true);
  assert.equal(r.profilePatch.xp, 100);
  assert.equal(r.dayDoc.xpGained, 100);
  assert.equal(r.dayDoc.entries['新加的'].status, 'skipped');
});

test('全部做完後又加兩個新活動：多做一項是加分，不會反而把 +50 收回去', () => {
  const qs = [quest('散步'), quest('喝茶')];
  const more = [...qs, quest('澆花'), quest('畫畫')];
  const a = tick(profile(), open, qs, { 散步: done, 喝茶: done }, '2026-12-24');
  assert.equal(a.xp, 100);
  const b = tick(a.p, a.day, more, { ...a.day.entries, 澆花: done }, '2026-12-24');
  assert.equal(b.xp, 25); // 以前是 −25
  const c = tick(b.p, b.day, more, { ...b.day.entries, 畫畫: done }, '2026-12-24');
  assert.equal(c.xp, 25); // 又全部做完，+50 一天只有一次
  // 取消後來加的：只收回那一項；取消原本的：加分才一起收回，再做完又會回來
  const { 畫畫: _x, ...three } = c.day.entries;
  assert.equal(tick(c.p, c.day, more, three, '2026-12-24').xp, -25);
  const { 散步: _y, ...noWalk } = c.day.entries;
  const d = tick(c.p, c.day, more, noWalk, '2026-12-24');
  assert.equal(d.xp, -75);
  assert.equal(tick(d.p, d.day, more, { ...d.day.entries, 散步: done }, '2026-12-24').xp, 75);
  // 半夜結算：那天仍然算「全部完成」
  const night = closeDay(b.p, b.day, more, '2026-12-24', true);
  assert.equal(night.profilePatch.xp, 125);
  assert.equal(night.outcome.allClear, true);
});

test('同一天結算兩次（離線的勾晚一點才送到）：只補差額，天數不重複加', () => {
  const qs = [quest('散步'), quest('喝茶')];
  const a = tick(profile(), open, qs, { 散步: done }, '2026-12-24');
  const one = closeDay(a.p, a.day, qs, '2026-12-24', true);
  const p1 = { ...a.p, ...one.profilePatch } as Profile;
  assert.equal(p1.xp, 25);
  assert.equal(p1.counters?.settled, 1);
  // 沒網路時打的「喝茶」現在才到，這一天又變成還沒結算
  const day2: DayLog = { ...one.dayDoc, settled: false, pendingApply: true, entries: { ...one.dayDoc.entries, 喝茶: done } };
  const two = closeDay(p1, day2, qs, '2026-12-24', true);
  assert.equal(two.profilePatch.xp, 100);
  assert.equal(two.profilePatch.counters.settled, 1);
  assert.equal(two.profilePatch.counters.allClear, 1);
  assert.equal(two.profilePatch.dayStreak, 1);
  assert.equal('pendingApply' in two.dayDoc, false);
  // 結算過的記號，中間打勾重算也要留著
  assert.equal(applyDayChange(p1, day2, qs, day2.entries, '2026-12-24').dayDoc.closedOnce, true);
});

test('運動排行榜：補上個月最後一天的紀錄，不會把這個月的分數蓋掉', () => {
  const p = { moves: { id: '2027-02', count: 3, ex: 2, relax: 1, ch: 0 } };
  assert.deepEqual(nextMoves(p, '2027-01-31', { ex: 1, relax: 1, ch: 1 }, {}), { id: '2027-02', count: 3, ex: 2, relax: 1, ch: 0 });
});

test('完成率：沒打開 App 的日子、今天還沒做的也要算', () => {
  const q: QuestMap = { a: quest('a'), b: quest('b') };
  const days: DayMap = { [START]: { entries: { a: done }, settled: false } };
  assert.equal(summary([START], days, q).rate, 0.5); // 2 項做 1 項
  assert.equal(summary([START, addDays(START, 1)], days, q).rate, 0.25); // 第二天完全沒打開
  // 後來才加的活動，不算它還沒加之前的日子
  const later: QuestMap = { a: quest('a'), c: quest('c', { createdAt: noon(addDays(START, 1)) }) };
  assert.equal(summary([START], days, later).rate, 1);
  // 已經拿掉的活動（沒有 createdAt）：只看有紀錄的日子
  assert.equal(summary([START, addDays(START, 1)], { [START]: { entries: { x: done }, settled: true } }, { x: { target: null } }).rate, 1);
  // 一週 5 次的活動：一週做 5 天就是 100%，多做也不會超過
  const week = Array.from({ length: 7 }, (_, i) => addDays('2026-12-07', i));
  const five: DayMap = Object.fromEntries(week.map((d, i) => [d, { entries: { s: i < 5 ? done : { status: 'skipped' as const } }, settled: true }]));
  assert.equal(Math.round(summary(week, five, { s: quest('s', { freqPerWeek: 5 }) }).rate * 100), 100);
});

test('長條圖：用很久以後，最多畫最近 12 週', () => {
  const all = bars('all', START, addDays(START, 199), {}, {});
  assert.equal(all.length, 12);
  assert.equal(all.at(-1)?.label, 'W29');
  assert.equal(bars('month', START, addDays(START, 199), {}, {}).length, 4);
});

test('建議：固定活動不建議改、數字沒有小數、喝水不再往上加、套用後重新算', () => {
  const today = addDays(START, 19);
  const tips = (q: Quest, days: DayMap = {}) => planSuggestions(habitRates([q], days, START, today), today).filter((t) => t.kind !== 'add');
  const every = (id: string, e: DayEntry): DayMap => Object.fromEntries(Array.from({ length: 20 }, (_, i) => [addDays(START, i), { entries: { [id]: e }, settled: true }]));
  assert.equal(tips(quest('運動', { fixed: true, target: 10, unit: '分鐘' })).length, 0);
  assert.equal(tips(quest('聽音樂', { target: 3, unit: '首' }))[0].patch?.target, 2);
  assert.equal(tips(quest('聽音樂', { target: 3, unit: '首' }), every('聽音樂', { status: 'done', progress: 3 }))[0].patch?.target, 4);
  assert.equal(tips(quest('喝水', { target: 8, unit: '杯' }), every('喝水', { status: 'done', progress: 8 })).length, 0);
  assert.equal(tips(quest('喝水', { target: 6, unit: '杯', adjustedAt: noon(today) })).length, 0);
  for (const t of [...tips(quest('散步')), ...tips(quest('散步'), every('散步', done))]) assert.doesNotMatch(t.text, GAME_WORDS);
});

test('加減的間距：首、杯一次 1，升可以 0.25，步數不用按幾百下', () => {
  assert.equal(stepFor(3, '首'), 1);
  assert.equal(stepFor(5, '杯'), 1);
  assert.equal(stepFor(1.5, '升'), 0.25);
  assert.equal(stepFor(60, '分鐘'), 5);
  assert.ok(3000 / stepFor(3000, '步') <= 30);
  assert.ok(10000 / stepFor(10000, '步') <= 30);
});

test('排行榜：同分同名次；總次數算所有人', () => {
  assert.deepEqual(ranksOf([9, 9, 9, 5]), [1, 1, 1, 4]);
  assert.deepEqual(ranksOf([]), []);
  const people = Array.from({ length: 150 }, () => ({ movesBy_202701: { ex: 2, relax: 1, ch: 0 } }));
  assert.deepEqual(totalOf(people, '2027-01'), { ex: 300, relax: 150, ch: 0 });
});

test('換月：外框自動換上、文字看得懂、日期比較早不會倒退', () => {
  const p = { xp: 1700, season: { id: '2026-12', baseXp: 100, division: 0 }, owned: [] as string[], frame: undefined };
  const r = seasonPatch(p, '2027-01-01');
  assert.equal(r?.patch.season?.id, '2027-01');
  assert.equal(r?.patch.season?.division, 1);
  assert.equal(r?.patch.frame, 'frame-d0');
  assert.match(r?.text ?? '', /升上白銀組/);
  assert.doesNotMatch(r?.text ?? '', GAME_WORDS);
  assert.equal(seasonPatch({ ...p, frame: 'frame-dragon' }, '2027-01-01')?.patch.frame, undefined); // 自己買的外框不動
  assert.equal(rolloverSeason({ xp: 0, season: { id: '2027-01', baseXp: 0, division: 0 } }, '2026-12-31'), null);
});

test('公開資料：換月後上個月的分數也一起寫，月底最後幾下才不會漏掉', () => {
  const p = profile({ friendCode: 'ABCDEF', moves: { id: '2027-01', count: 30, ex: 20, relax: 5, ch: 5 } });
  const pub = publicOf('line:x', p, '2027-02') as unknown as Record<string, unknown>;
  assert.equal(pub.moves_202701, 30);
  assert.equal(pub.moves_202702, 0);
});

test('長輩版成就：沒有遊戲用語，也不列拿不到的', () => {
  const list = achievementsFor(true);
  assert.ok(list.length > 0 && list.every((a) => !a.toolOnly));
  for (const a of list) assert.doesNotMatch(`${a.title}${a.desc}`, GAME_WORDS);
  assert.ok(achievementsFor(true, { 'workout-1': 1 }).some((a) => a.id === 'workout-1')); // 以前拿到的留著
  assert.equal(achievementsFor(false).length, ACHIEVEMENTS.length);
  assert.equal(achievementNews('解鎖成就「系統說明書」（銅級）', true), '達成新成就「學會使用」');
  assert.equal(achievementNews('其他訊息', true), '其他訊息');
});

test('長輩版提醒：沒有遊戲用語、休息的不再催、點了會打開自己的網站', () => {
  const base = { name: '王阿姨', day: 12, total: 7, done: 2, streak: 3, settledYesterday: false, elder: true };
  const m = buildReminder(base);
  assert.doesNotMatch(m.title + m.body, GAME_WORDS);
  assert.match(m.body, /還有 5 個活動/);
  assert.match(buildReminder({ ...base, rested: 5 }).body, /好好休息/);
  assert.equal(appUrlOf('line:U1'), 'https://dailyten.web.app/');
  assert.equal(appUrlOf('abc'), 'https://rediscovery.web.app/');
});

test('錯誤訊息：不會把英文代碼丟給長輩看', () => {
  assert.match(friendlyError({ code: 'unavailable', message: 'Failed to get document because the client is offline.' }), /網路/);
  assert.equal(friendlyError(new Error('PERMISSION_DENIED: Missing or insufficient permissions.')), '沒有成功，請再試一次');
  assert.equal(friendlyError(new Error('這一天已經記錄好了，不能再改')), '這一天已經記錄好了，不能再改');
});
