import { test } from 'node:test';
import assert from 'node:assert/strict';
import { youtubeIdOf, ELDER_ROUTINES, ELDER_MOVES, BUILTIN_VIDEOS } from '../src/tools/elderMoves.ts';
import { statsDiff, addStats } from '../src/game.ts';
import { closeDay } from '../src/closeDay.ts';
import { settleDay, type Profile, type Quest } from '../src/game.ts';

test('YouTube 連結：各種網址都認得出影片 id', () => {
  const id = 'dQw4w9WgXcQ';
  for (const u of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://m.youtube.com/watch?v=${id}&t=30s`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube.com/live/${id}`,
    id,
  ]) assert.equal(youtubeIdOf(u), id, u);
  assert.equal(youtubeIdOf('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeIdOf('不是網址'), null);
});

test('長輩運動：組合裡的動作都存在，內建影片 id 格式正確', () => {
  const ids = new Set(ELDER_MOVES.map((m) => m.id));
  for (const r of ELDER_ROUTINES) for (const m of r.moves) assert.ok(ids.has(m), m);
  for (const v of BUILTIN_VIDEOS) assert.match(v.youtubeId, /^[A-Za-z0-9_-]{11}$/);
});

test('打勾就算：屬性差額加上去再收回，會回到原本的數值', () => {
  const base = { con: 10, foc: 8, dis: 6, str: 5, int: 7 };
  const after = statsDiff({ str: 1.5, dis: 0.5 }, {});
  assert.deepEqual(after, { str: 1.5, dis: 0.5 });
  const up = addStats({ ...base }, after);
  const back = addStats(up, statsDiff({}, { str: 1.5, dis: 0.5 }));
  assert.deepEqual(back, base);
  assert.deepEqual(statsDiff({ str: 2 }, { str: 2 }), {});
});

test('24:00 結算：打勾時已經加過的經驗值不重複加，也不扣分', () => {
  const q = (id: string): Quest => ({ id, title: id, attr: 'con', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', active: true, order: 0, createdAt: 0, streak: 0, bestStreak: 0, lastDoneDate: null, weekKey: null, weekCount: 0 });
  const quests = [q('a'), q('b')];
  const entries = { a: { status: 'done' as const } };
  const applied = settleDay(quests, entries);
  const profile: Profile = {
    name: 'KJ', avatar: 'e-cat', challengeStart: '2026-12-01', xp: 100 + applied.xp,
    stats: { con: 10, foc: 10, dis: 10, str: 10, int: 10 }, startStats: { con: 10, foc: 10, dis: 10, str: 10, int: 10 },
    dayStreak: 0, bestDayStreak: 0, lastActiveDate: null, activeDates: [], onboarded: true, createdAt: 0,
  };
  const day = { entries, settled: false, xpApplied: applied.xp, statsApplied: applied.statGains, crystalsApplied: 0 };
  const r = closeDay(profile, day, quests, '2026-12-13', true);
  assert.equal(r.profilePatch.xp, profile.xp); // 沒有重複加，也沒有扣分
  assert.deepEqual(r.profilePatch.stats, profile.stats);
  assert.equal(r.profilePatch.penalty, null);
  assert.equal(r.profilePatch.dayStreak, 1);
  assert.equal(r.dayDoc.settled, true);
  assert.equal(r.dayDoc.entries.b.status, 'skipped');
  assert.equal(r.questPatches.find((p) => p.id === 'a')!.patch.streak, 1);
});

test('分鐘一次加減 1 分鐘，不會出現 0.25 分鐘', async () => {
  const { stepFor } = await import('../src/data.ts');
  assert.equal(stepFor(5, '分鐘'), 1);
  assert.equal(stepFor(10, '分鐘'), 1);
  assert.equal(stepFor(2, '份'), 0.25);
});
