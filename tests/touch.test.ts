import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUZZ, SOUNDS } from '../src/touchSounds.ts';
import { parsePrefs, sfxOf } from '../src/touch.ts';

test('按鈕音效：音高長輩聽得到、一般按鍵很短、每種都有震動', () => {
  for (const [k, notes] of Object.entries(SOUNDS)) {
    assert.ok(notes.every((n) => n.f >= 390 && n.f <= 1400 && n.g > 0 && n.g <= 1), k);
    const b = BUZZ[k as keyof typeof BUZZ];
    assert.ok(b.length % 2 === 1 && b.every((x) => x >= 10), k);
  }
  for (const k of ['tap', 'nav', 'up', 'down', 'close'] as const) assert.ok(Math.max(...SOUNDS[k].map((n) => n.t + n.d)) <= 0.2, k);
});

test('按鈕回饋設定：預設都開；存壞了也不會出錯', () => {
  const on = { sound: 'clear', buzz: true };
  assert.deepEqual(parsePrefs(null), on);
  assert.deepEqual(parsePrefs('null'), on);
  assert.deepEqual(parsePrefs('{壞掉'), on);
  assert.deepEqual(parsePrefs('{"sound":"超大聲"}'), on);
  assert.deepEqual(parsePrefs('{"sound":"off","buzz":false}'), { sound: 'off', buzz: false });
});

test('哪個按鈕配哪個聲音', () => {
  const el = (attrs: Record<string, string>, nav = false) => ({ getAttribute: (k: string) => attrs[k] ?? null, closest: () => (nav ? {} : null) }) as unknown as Element;
  assert.equal(sfxOf(el({})), 'tap');
  assert.equal(sfxOf(el({}, true)), 'nav');
  assert.equal(sfxOf(el({ 'aria-label': '關閉' })), 'close');
  assert.equal(sfxOf(el({ 'data-sfx': 'up' })), 'up');
  assert.equal(sfxOf(el({ 'data-sfx': 'none' })), null);
});
