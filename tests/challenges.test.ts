import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES, CHALLENGE_WEEKS, challengeOf, challengeWeek } from '../src/challenges.ts';

test('半年 26 支挑戰影片，ID 格式正確、不重複', () => {
  assert.equal(CHALLENGES.length, CHALLENGE_WEEKS);
  for (const v of CHALLENGES) assert.match(v.youtubeId, /^[A-Za-z0-9_-]{11}$/);
  assert.equal(new Set(CHALLENGES.map((v) => v.youtubeId)).size, CHALLENGES.length);
});

test('每週一換一支，26 週後重新一輪', () => {
  assert.equal(challengeWeek('2026-12-21'), 1);
  assert.equal(challengeWeek('2026-12-27'), 1);
  assert.equal(challengeWeek('2026-12-28'), 2);
  assert.equal(challengeWeek('2027-06-14'), 26);
  assert.equal(challengeWeek('2027-06-21'), 1);
  assert.equal(challengeOf('2027-06-21').youtubeId, CHALLENGES[0].youtubeId);
  assert.equal(challengeWeek('2026-12-20'), 26);
});
