import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isHeroLink } from '../src/heroLink.ts';

test('英雄榜連結：直接打開、從 MINI App（liff.state）打開都認得', () => {
  assert.ok(isHeroLink('?go=hero'));
  assert.ok(isHeroLink('?go=hero&openExternalBrowser=1'));
  assert.ok(isHeroLink(`?liff.state=${encodeURIComponent('?go=hero')}`));
  assert.ok(isHeroLink(`?liff.state=${encodeURIComponent('/?go=hero')}`));
  assert.ok(!isHeroLink(''));
  assert.ok(!isHeroLink('?go=other'));
  assert.ok(!isHeroLink(`?liff.state=${encodeURIComponent('?link=abc')}`));
});
