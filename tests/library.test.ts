import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ARTICLES, ARTICLES, CATEGORIES, articlesIn } from '../src/library.ts';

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
  assert.ok(articlesIn('care').length >= 1);
});
