import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldAskFeedback } from '../src/feedback.ts';

const DAY = 86400_000;
const now = 100 * DAY;
const counters = (settled: number) => ({ settled, allClear: 0, workouts: 0, focusMin: 0, journals: 0 });

test('回饋問卷：滿 3 天才問，按「下次再說」過 4 天再問，最多 3 次，送出就不再問', () => {
  assert.equal(shouldAskFeedback({}, now), false);
  assert.equal(shouldAskFeedback({ counters: counters(2) }, now), false);
  assert.equal(shouldAskFeedback({ counters: counters(3) }, now), true);
  assert.equal(shouldAskFeedback({ counters: counters(5), feedbackAt: now - DAY, feedbackAsks: 1 }, now), false);
  assert.equal(shouldAskFeedback({ counters: counters(8), feedbackAt: now - 4 * DAY, feedbackAsks: 1 }, now), true);
  // 舊帳號只有 feedbackAt（以前略過就不再問），也會再問
  assert.equal(shouldAskFeedback({ counters: counters(8), feedbackAt: now - 9 * DAY }, now), true);
  assert.equal(shouldAskFeedback({ counters: counters(30), feedbackAt: now - 9 * DAY, feedbackAsks: 3 }, now), false);
  assert.equal(shouldAskFeedback({ counters: counters(30), feedbackAt: now - 9 * DAY, feedbackSent: true }, now), false);
});
