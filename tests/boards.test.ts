import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBoards, compact, isLiveWindow, prevMonthOf, siteOf } from '../src/boards.ts';

test('只有每月最後一天 23 點後才即時', () => {
  assert.ok(isLiveWindow('2027-01-31', 23));
  assert.ok(!isLiveWindow('2027-01-31', 22));
  assert.ok(!isLiveWindow('2027-01-30', 23));
  assert.ok(isLiveWindow('2027-02-28', 23));
  assert.ok(isLiveWindow('2028-02-29', 23));
  assert.ok(!isLiveWindow('2028-02-28', 23));
});

test('快取只留本月和上個月的欄位', () => {
  const e = compact({ uid: 'a', name: 'A', xp: 9, activeDates: [], season_202701: 5, season_202612: 3, moves_202612: 2, moves_202611: 1 }, '2027-01');
  assert.deepEqual(e, { uid: 'a', name: 'A', season_202701: 5, moves_202612: 2 });
  assert.equal(prevMonthOf('2027-01'), '2026-12');
});

test('排行榜分站、排序、0 分不列', () => {
  const all = [
    { uid: 'line:1', name: 'L1', season_202701: 10, moves_202701: 3, moves_202612: 1 },
    { uid: 'line:2', name: 'L2', season_202701: 20, moves_202701: 0 },
    { uid: 'g1', name: 'G1', season_202701: 99, moves_202701: 9 },
  ];
  const d = buildBoards(all, 'dailyten', '2027-01', 1);
  assert.deepEqual(d.season.map((e) => e.uid), ['line:2', 'line:1']);
  assert.deepEqual(d.moves.map((e) => e.uid), ['line:1']);
  assert.deepEqual(d.movesPrev.map((e) => e.uid), ['line:1']);
  assert.equal(siteOf('g1'), 'rediscovery');
  assert.deepEqual(buildBoards(all, 'rediscovery', '2027-01', 1).moves.map((e) => e.uid), ['g1']);
});
