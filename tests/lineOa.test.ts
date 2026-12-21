import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { checkinEntries, checkinKind } from '../src/dayApply.ts';
import { verifySignature } from '../src/server/lineOa.ts';
import type { Quest } from '../src/game.ts';

const q = (id: string, title: string, target: number | null, extra: Partial<Quest> = {}) =>
  ({ id, title, target, fixed: true, active: true, ...extra }) as Quest;

test('官方帳號按鈕的文字對應到運動／放鬆', () => {
  assert.equal(checkinKind('我做完一次「運動」了！活動好筋骨！汗水就是我的勳章！'), 'ex');
  assert.equal(checkinKind('我做完一次「拉伸」了！果凍果凍！身體變輕鬆！'), 'relax');
  assert.equal(checkinKind('早安'), null);
});

test('LINE 按鈕記分：標成完成、分鐘填滿；已經完成就不重複', () => {
  const qs = [q('a', '運動', 10), q('b', '伸展（放鬆）', 5), q('c', '運動', 10, { fixed: false })];
  const e1 = checkinEntries(qs, {}, 'ex');
  assert.deepEqual(e1, { a: { status: 'done', progress: 10 } });
  assert.equal(checkinEntries(qs, e1!, 'ex'), null);
  assert.deepEqual(checkinEntries(qs, { b: { status: 'partial', progress: 2 } }, 'relax'), { b: { status: 'done', progress: 5 } });
});

test('LINE 簽章驗證', () => {
  const body = Buffer.from('{"events":[]}');
  const sig = createHmac('sha256', 'sec').update(body).digest('base64');
  assert.ok(verifySignature(body, sig, 'sec'));
  assert.ok(!verifySignature(body, sig, 'other'));
  assert.ok(!verifySignature(body, undefined, 'sec'));
});
