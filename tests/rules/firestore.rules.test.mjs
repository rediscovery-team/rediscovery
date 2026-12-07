// Firestore 權限規則測試（需要模擬器）：npm run test:rules
import { test, before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, addDoc, collection, getDocs } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rediscovery',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8') },
  });
});
after(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

const me = () => env.authenticatedContext('alice').firestore();
const other = () => env.authenticatedContext('bob').firestore();
const guest = () => env.unauthenticatedContext().firestore();

async function seedPlayer() {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'users/alice'), { name: 'A', xp: 0, plan: 'free' });
  });
}

test('玩家可以讀寫自己的資料', async () => {
  await assertSucceeds(setDoc(doc(me(), 'users/alice'), { name: 'A', xp: 0 }));
  await assertSucceeds(getDoc(doc(me(), 'users/alice')));
  await assertSucceeds(setDoc(doc(me(), 'users/alice/days/2026-12-07'), { entries: {}, settled: false }));
  await assertSucceeds(setDoc(doc(me(), 'users/alice/journals/2026-12-07'), { text: 'hi' }));
  await assertSucceeds(setDoc(doc(me(), 'users/alice/journalMedia/2026-12-07'), { photo: null }));
  await assertSucceeds(setDoc(doc(me(), 'users/alice/pushTokens/t1'), { token: 't1' }));
});

test('不能讀寫別人的資料', async () => {
  await seedPlayer();
  await assertFails(getDoc(doc(other(), 'users/alice')));
  await assertFails(updateDoc(doc(other(), 'users/alice'), { xp: 999 }));
  await assertFails(getDocs(collection(other(), 'users/alice/journals')));
  await assertFails(getDoc(doc(guest(), 'users/alice')));
});

test('訂閱欄位只有伺服器能改', async () => {
  await assertFails(setDoc(doc(me(), 'users/alice'), { name: 'A', plan: 'pro' }));
  await seedPlayer();
  await assertSucceeds(updateDoc(doc(me(), 'users/alice'), { xp: 10 }));
  await assertFails(updateDoc(doc(me(), 'users/alice'), { plan: 'pro' }));
  await assertFails(updateDoc(doc(me(), 'users/alice'), { proUntil: 9999999999999 }));
});

test('任務名稱最多 60 字', async () => {
  await assertSucceeds(setDoc(doc(me(), 'users/alice/quests/q1'), { title: '喝水' }));
  await assertFails(setDoc(doc(me(), 'users/alice/quests/q2'), { title: 'x'.repeat(61) }));
});

test('不在清單裡的子集合不能寫', async () => {
  await assertFails(setDoc(doc(me(), 'users/alice/secrets/x'), { a: 1 }));
});

test('回饋：只能新增自己的、不能讀', async () => {
  await assertSucceeds(addDoc(collection(me(), 'feedback'), { uid: 'alice', rating: 5, text: '讚', at: 1 }));
  await assertFails(addDoc(collection(me(), 'feedback'), { uid: 'bob', rating: 5, text: '', at: 1 }));
  await assertFails(addDoc(collection(me(), 'feedback'), { uid: 'alice', rating: 9, text: '', at: 1 }));
  await assertFails(getDocs(collection(me(), 'feedback')));
});

test('錯誤回報：只能新增、欄位受限', async () => {
  await assertSucceeds(addDoc(collection(guest(), 'clientErrors'), { message: 'boom', at: 1 }));
  await assertFails(addDoc(collection(guest(), 'clientErrors'), { message: 'boom', evil: true }));
  await assertFails(getDocs(collection(guest(), 'clientErrors')));
});

test('通知名單：只能新增合法 Email', async () => {
  await assertSucceeds(addDoc(collection(guest(), 'waitlist'), { email: 'a@b.co', at: 1, source: 'about' }));
  await assertFails(addDoc(collection(guest(), 'waitlist'), { email: 'not-an-email', at: 1 }));
  await assertFails(addDoc(collection(guest(), 'waitlist'), { email: 'a@b.co', extra: 1 }));
  await assertFails(getDocs(collection(guest(), 'waitlist')));
});

test('其他路徑一律關閉', async () => {
  await assertFails(getDoc(doc(me(), 'metrics/2026-12-07')));
  await assertFails(setDoc(doc(me(), 'anything/x'), { a: 1 }));
});
