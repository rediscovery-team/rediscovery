import { test } from 'node:test';
import assert from 'node:assert/strict';
import { youtubeIdOf, ELDER_ROUTINES, ELDER_MOVES, BUILTIN_VIDEOS } from '../src/tools/elderMoves.ts';

test('YouTube 連結：各種網址都認得出影片 id', () => {
  const id = 'dQw4w9WgXcQ';
  for (const u of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://m.youtube.com/watch?v=${id}&t=30s`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube.com/live/${id}`,
    id,
  ]) assert.equal(youtubeIdOf(u), id, u);
  assert.equal(youtubeIdOf('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeIdOf('不是網址'), null);
});

test('長輩運動：組合裡的動作都存在，內建影片 id 格式正確', () => {
  const ids = new Set(ELDER_MOVES.map((m) => m.id));
  for (const r of ELDER_ROUTINES) for (const m of r.moves) assert.ok(ids.has(m), m);
  for (const v of BUILTIN_VIDEOS) assert.match(v.youtubeId, /^[A-Za-z0-9_-]{11}$/);
});
