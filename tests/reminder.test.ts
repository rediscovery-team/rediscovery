import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExerciseReminder, buildReminder, targetSlot, zonedParts } from '../src/reminder.ts';

test('time zone slots', () => {
  // 2026-12-07 22:55 UTC = 台北 12/8 06:55 → 送 07:00 的提醒
  const now = new Date('2026-12-07T22:55:00Z');
  assert.deepEqual(zonedParts(now, 'Asia/Taipei'), { date: '2026-12-08', hour: 6 });
  assert.deepEqual(targetSlot(now, 'Asia/Taipei'), { date: '2026-12-08', hour: 7 });
  // 晚 20 分鐘才跑（07:15）仍算 07:00 這一輪
  assert.deepEqual(targetSlot(new Date('2026-12-07T23:15:00Z'), 'Asia/Taipei'), { date: '2026-12-08', hour: 7 });
});

test('reminder text', () => {
  const m = buildReminder({ name: 'KJ', day: 12, total: 5, done: 2, streak: 4, settledYesterday: true });
  assert.equal(m.title, '[系統] 第 12 天 · 每日任務已發布');
  assert.match(m.body, /今天有 3 個任務/);
  assert.match(m.body, /連續 4 天/);
  assert.match(buildReminder({ name: '', day: 70, total: 0, done: 0, streak: 0, settledYesterday: false }).body, /還沒有任務/);
});

test('早上 9 點運動提醒：長輩版與中二版用語不同', () => {
  const e = buildExerciseReminder({ elder: true, day: 3 });
  assert.equal(e.title, '記得運動喔');
  assert.match(e.body, /^早安！/);
  const t = buildExerciseReminder({ elder: false, day: -2 });
  assert.equal(t.title, '[系統] 記得運動');
  assert.ok(t.body.length > 0);
});
