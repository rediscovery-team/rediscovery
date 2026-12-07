import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workoutReward, volumeOf, doneSets, newExercise, TEMPLATES } from '../src/tools/exercises.ts';

test('workout reward and volume', () => {
  assert.deepEqual(workoutReward(0), { xp: 0, str: 0 });
  assert.deepEqual(workoutReward(3), { xp: 54, str: 1 });
  assert.deepEqual(workoutReward(14), { xp: 142, str: 3 });
  assert.equal(workoutReward(40).xp, 200);
  const push = TEMPLATES[0].build();
  push[0].sets[0].done = true; // 臥推 8 × 40
  push[2].sets[0].done = true; // 伏地挺身不算重量
  assert.equal(volumeOf(push), 320);
  assert.equal(doneSets(push), 2);
  assert.equal(newExercise('棒式').kind, 'time');
});
