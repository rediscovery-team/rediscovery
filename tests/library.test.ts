import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ARTICLES, ARTICLES, CATEGORIES, articlesIn, latestArticles, visibleCategories } from '../src/library.ts';

test('health library articles are well formed', () => {
  const ids = new Set<string>();
  const cats = new Set(CATEGORIES.map((c) => c.id));
  for (const a of ALL_ARTICLES) {
    assert.ok(!ids.has(a.id), `duplicate id ${a.id}`);
    ids.add(a.id);
    assert.ok(cats.has(a.category), `${a.id} has unknown category`);
    assert.match(a.updated, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(a.body.length > 0);
    for (const s of a.sources ?? []) assert.match(s.url, /^https:\/\//, `${a.id} source must be https`);
    if (a.audio) assert.match(a.audio.src, /^(\/audio\/|https:\/\/)/, `${a.id} audio must be /audio/ or https`);
    for (const v of a.videos ?? []) assert.match(v.youtubeId, /^[\w-]{11}$/, `${a.id} bad youtube id`);
  }
  assert.ok(ARTICLES.every((a) => !a.draft));
  // 每個分類至少一篇，長輩點進去才不會是空的（2026-12-24）
  for (const c of CATEGORIES) assert.ok(articlesIn(c.id).length >= 1, `${c.id} is empty`);
  // 看得到的文章都要附資料來源
  for (const a of ARTICLES) assert.ok((a.sources ?? []).length >= 1, `${a.id} has no source`);
});

test('分類：運動、營養、心理、長照固定顯示；沒有文章的信仰探索先不顯示', () => {
  const ids = visibleCategories().map((c) => c.id);
  assert.deepEqual(ids.slice(0, 4), ['exercise', 'nutrition', 'mind', 'care']);
  assert.equal(ids.includes('faith'), articlesIn('faith').length > 0);
  assert.ok(latestArticles(2).every((a) => !a.draft));
});
