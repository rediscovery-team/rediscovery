import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterIndex, bars, summary, habitRates, rangeDates, challengeProgress } from '../src/insights.ts';
import type { Quest } from '../src/game.ts';

const q = (id: string, over: Partial<Quest> = {}): Quest => ({
  id, title: id, attr: 'str', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', active: true, order: 0,
  createdAt: Date.UTC(2026, 11, 1), streak: 0, bestStreak: 0, lastDoneDate: null, weekKey: null, weekCount: 0, ...over,
});

const start = '2026-12-07';
const days = {
  '2026-12-07': { settled: true, entries: { a: { status: 'done' as const }, b: { status: 'skipped' as const } } },
  '2026-12-08': { settled: true, entries: { a: { status: 'done' as const }, b: { status: 'done' as const } } },
  '2026-12-15': { settled: false, entries: { a: { status: 'pending' as const, progress: 1 } } },
};
const qmap = { a: { target: null }, b: { target: null } };

test('chapters', () => {
  assert.equal(chapterIndex(1), 0);
  assert.equal(chapterIndex(9), 1);
  assert.equal(chapterIndex(66), 7);
  assert.deepEqual(challengeProgress(start, '2026-12-07'), { day: 1, remaining: 65, chapter: 0 });
});

test('bars', () => {
  const w = bars('week', start, '2026-12-08', days, qmap);
  assert.equal(w.length, 7);
  assert.equal(w[0].rate, 0.5);
  assert.equal(w[1].rate, 1);
  assert.equal(w[2].rate, null);
  const all = bars('all', start, '2026-12-15', days, qmap);
  assert.deepEqual(all.map((b) => b.label), ['W1', 'W2']);
  assert.equal(all[0].rate, 0.75);
  assert.equal(all[1].rate, null); // 只有 pending 不算
});

test('summary and habit rates', () => {
  const dates = rangeDates('all', start, '2026-12-08');
  assert.deepEqual(dates, ['2026-12-07', '2026-12-08']);
  const s = summary(dates, days, qmap);
  assert.equal(s.done, 3);
  assert.equal(s.activeDays, 2);
  assert.equal(s.perDay, 1.5);
  const h = habitRates([q('a'), q('b', { freqPerWeek: 7 })], days, start, '2026-12-08');
  assert.equal(h[0].done, 2);
  assert.equal(h[0].expected, 2);
  assert.equal(h[0].rate, 1);
  assert.equal(h[1].rate, 0.5);
});
