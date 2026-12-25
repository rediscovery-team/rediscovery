import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, ELDER_ACHIEVEMENT_TEXT, achievementXp, factsOf, newlyUnlocked, visibleAchievements } from '../src/achievements.ts';
import type { Profile } from '../src/game.ts';

const base: Profile = {
  name: 'KJ', avatar: 'p-hunter', challengeStart: '2026-12-01', xp: 0,
  stats: { con: 10, foc: 10, dis: 10, str: 10, int: 10 }, startStats: { con: 10, foc: 10, dis: 10, str: 10, int: 10 },
  dayStreak: 0, bestDayStreak: 0, lastActiveDate: null, activeDates: [], onboarded: true, createdAt: 0,
};

test('achievement ids are unique', () => {
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
});

test('unlocks from counters and streaks', () => {
  const p: Profile = { ...base, xp: 600, bestDayStreak: 3, counters: { settled: 1, allClear: 1, workouts: 0, focusMin: 75, journals: 2 } };
  const ids = newlyUnlocked(p, factsOf(p, [{ streak: 2, bestStreak: 7 }])).map((a) => a.id).sort();
  assert.deepEqual(ids, ['first-clear', 'first-settle', 'focus-60', 'journal-1', 'level-5', 'quest-7', 'streak-3']);
  // 已解鎖過的不會再出現
  const again = newlyUnlocked({ ...p, achievements: { 'first-settle': 1 } }, factsOf(p, []));
  assert.ok(!again.some((a) => a.id === 'first-settle'));
  assert.equal(achievementXp(ACHIEVEMENTS.filter((a) => a.tier === 1).slice(0, 2)), 40);
});

test('new player has nothing unlocked', () => {
  assert.deepEqual(newlyUnlocked(base, factsOf(base, [])), []);
});

test('長輩版成就：白話名稱、不列拿不到的工具成就，已拿到的保留', () => {
  const list = visibleAchievements({}, true);
  assert.ok(list.every((a) => a.group !== '工具' && ELDER_ACHIEVEMENT_TEXT[a.id]));
  for (const a of list) assert.doesNotMatch(a.title + a.desc, /獵人|系統|任務|屬性|結算|Lv\./, a.id);
  assert.ok(visibleAchievements({ 'journal-1': 1 }, true).some((a) => a.id === 'journal-1'));
  assert.equal(visibleAchievements({}, false).length, ACHIEVEMENTS.length);
});
