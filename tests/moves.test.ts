import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMoveQuest, movesDone, reservedTitle, monthMoves, nextMoves, movesField } from '../src/moves.ts';

test('運動、伸展（放鬆）算數，喝水不算', () => {
  assert.ok(isMoveQuest({ title: '運動' }));
  assert.ok(isMoveQuest({ title: '伸展（放鬆）' }));
  assert.ok(!isMoveQuest({ title: '喝水' }));
});

test('只算完成的運動活動', () => {
  const qs = [{ id: 'a', title: '運動', fixed: true }, { id: 'b', title: '伸展（放鬆）', fixed: true }, { id: 'c', title: '喝水' }];
  assert.equal(movesDone(qs, { a: { status: 'done' }, b: { status: 'partial' }, c: { status: 'done' } }), 1);
});

test('自己另外加的「運動」不算排行榜', () => {
  const qs = [{ id: 'a', title: '運動', fixed: true }, { id: 'x', title: '運動' }, { id: 'y', title: '放鬆一下' }];
  assert.equal(movesDone(qs, { a: { status: 'done' }, x: { status: 'done' }, y: { status: 'done' } }), 1);
  assert.ok(reservedTitle('晚上運動'));
  assert.ok(reservedTitle('放鬆'));
  assert.ok(!reservedTitle('喝水'));
});

test('打勾加 1、取消減 1、換月歸零、不重複算', () => {
  let p = {} as { moves?: { id: string; count: number } };
  assert.deepEqual(nextMoves(p, '2026-12-31', 1, 0), { id: '2026-12', count: 0 }); // 2027/1 前不算
  p.moves = nextMoves(p, '2027-01-15', 1, 0);
  assert.deepEqual(p.moves, { id: '2027-01', count: 1 });
  p.moves = nextMoves(p, '2027-01-15', 1, 1); // 同一天再存一次，不重複
  assert.equal(p.moves.count, 1);
  p.moves = nextMoves(p, '2027-01-15', 0, 1); // 取消
  assert.equal(p.moves.count, 0);
  p.moves = { id: '2027-01', count: 9 };
  p.moves = nextMoves(p, '2027-02-01', 1, 0); // 新的月份
  assert.deepEqual(p.moves, { id: '2027-02', count: 1 });
  assert.equal(monthMoves(p, '2027-01'), 0);
  assert.equal(movesField('2027-01'), 'moves_202701');
});
