import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, daysBetween, weekKey, weekDates, dayNumber, levelInfo, xpToNext, rankOf,
  completionRatio, settleDay, nextQuestState, nextDayStreak, liveDayStreak, initialStats,
  type Quest,
} from '../src/game.ts';

const q = (over: Partial<Quest> = {}): Quest => ({
  id: 'q1', title: 't', attr: 'str', difficulty: 'medium', freqPerWeek: 7, target: null, unit: '',
  active: true, order: 0, createdAt: 0, streak: 0, bestStreak: 0, lastDoneDate: null, weekKey: null, weekCount: 0,
  ...over,
});

test('dates', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(daysBetween('2026-12-07', '2026-12-10'), 3);
  assert.equal(weekKey('2026-12-07'), '2026-12-07'); // 週一
  assert.equal(weekKey('2026-12-13'), '2026-12-07'); // 週日
  assert.equal(weekDates('2026-12-10').length, 7);
  assert.equal(dayNumber('2026-12-07', '2026-12-07'), 1);
  assert.equal(dayNumber('2026-12-07', '2027-02-10'), 66);
});

test('levels and ranks', () => {
  assert.deepEqual(levelInfo(0), { level: 1, into: 0, needed: 100 });
  assert.deepEqual(levelInfo(100), { level: 2, into: 0, needed: 125 });
  assert.deepEqual(levelInfo(224), { level: 2, into: 124, needed: 125 });
  let total = 0;
  for (let l = 1; l < 10; l++) total += xpToNext(l);
  assert.equal(levelInfo(total).level, 10);
  assert.equal(rankOf(1), 'E');
  assert.equal(rankOf(10), 'D');
  assert.equal(rankOf(55), 'S');
});

test('completion ratio', () => {
  assert.equal(completionRatio(q(), { status: 'done' }), 1);
  assert.equal(completionRatio(q(), { status: 'partial' }), 0.5);
  assert.equal(completionRatio(q(), { status: 'skipped' }), 0);
  assert.equal(completionRatio(q({ target: 3 }), { status: 'partial', progress: 1.5 }), 0.5);
  assert.equal(completionRatio(q({ target: 3 }), { status: 'pending', progress: 9 }), 1);
  assert.equal(completionRatio(q(), undefined), 0);
});

test('settle day', () => {
  const qs = [q({ id: 'a', difficulty: 'easy', attr: 'dis' }), q({ id: 'b', difficulty: 'hard', attr: 'str' })];
  const all = settleDay(qs, { a: { status: 'done' }, b: { status: 'done' } });
  assert.equal(all.xp, 25 + 80 + 50);
  assert.equal(all.allClear, true);
  assert.deepEqual(all.statGains, { dis: 1, str: 3 });

  const some = settleDay(qs, { a: { status: 'done' }, b: { status: 'skipped' } });
  assert.equal(some.xp, 25);
  assert.equal(some.allClear, false);

  const none = settleDay([], {});
  assert.equal(none.xp, 0);
  assert.equal(none.allClear, false);
});

test('quest streak respects weekly frequency', () => {
  let s = q({ freqPerWeek: 3 }); // 最多間隔 3 天
  let st = nextQuestState(s, '2026-12-07', 1);
  assert.equal(st.streak, 1);
  s = { ...s, ...st };
  st = nextQuestState(s, '2026-12-10', 1);
  assert.equal(st.streak, 2);
  assert.equal(st.weekCount, 2);
  s = { ...s, ...st };
  st = nextQuestState(s, '2026-12-15', 1); // 間隔 5 天，斷掉；新的一週
  assert.equal(st.streak, 1);
  assert.equal(st.weekCount, 1);
  assert.equal(st.bestStreak, 2);
  // 沒完成不改變連續
  const miss = nextQuestState({ ...s, ...st }, '2026-12-16', 0.5);
  assert.equal(miss.streak, 1);
});

test('day streak', () => {
  let p = { dayStreak: 0, bestDayStreak: 0, lastActiveDate: null as string | null, activeDates: [] as string[] };
  p = nextDayStreak(p, '2026-12-07', true);
  p = nextDayStreak(p, '2026-12-08', true);
  assert.equal(p.dayStreak, 2);
  p = nextDayStreak(p, '2026-12-10', true);
  assert.equal(p.dayStreak, 1);
  assert.equal(p.bestDayStreak, 2);
  assert.equal(liveDayStreak(p, '2026-12-11'), 1);
  assert.equal(liveDayStreak(p, '2026-12-12'), 0);
});

test('initial stats', () => {
  assert.deepEqual(initialStats({ str: 2, int: 1 }), { con: 5, foc: 5, dis: 5, str: 11, int: 8 });
});
