import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEC_MONTH, NOV_MONTH, hasLineBoard, lineBoard } from '../src/decBoard.ts';

for (const month of [NOV_MONTH, DEC_MONTH]) test(`${month} 英雄榜：由高到低，總分＝運動＋放鬆，同分同名次，每項不超過 31 天`, () => {
  const rows = lineBoard(month);
  assert.ok(rows.length > 0);
  rows.forEach((r, i) => {
    assert.equal(r.score, r.by.ex + r.by.relax);
    assert.ok(r.by.ex <= 31 && r.by.relax <= 31);
    if (i > 0) {
      assert.ok(rows[i - 1].score >= r.score);
      assert.equal(rows[i - 1].rank === r.rank, rows[i - 1].score === r.score);
    }
  });
  assert.equal(rows[0].rank, 1);
});

test('只有 2026 年 11、12 月用 Notion 的數字', () => {
  assert.ok(hasLineBoard('2026-11') && hasLineBoard('2026-12'));
  assert.ok(!hasLineBoard('2027-01'));
});
