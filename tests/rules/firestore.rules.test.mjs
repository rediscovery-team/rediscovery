// Firestore 權限規則測試（需要模擬器）：npm run test:rules
import { test, before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, addDoc, collection, getDocs, deleteDoc, writeBatch, arrayUnion } from 'firebase/firestore';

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

const carol = () => env.authenticatedContext('carol').firestore();

test('新的工具紀錄：呼吸冥想、餐點、賽季', async () => {
  await assertSucceeds(setDoc(doc(me(), 'users/alice/mindful/m1'), { minutes: 5 }));
  await assertSucceeds(setDoc(doc(me(), 'users/alice/meals/x'), { kcal: 300 }));
  await assertSucceeds(setDoc(doc(me(), 'users/alice/seasons/2026-12'), { xp: 1 }));
  await assertFails(getDoc(doc(other(), 'users/alice/meals/x')));
});

test('公開資料：登入可讀，只有本人能寫', async () => {
  await assertSucceeds(setDoc(doc(me(), 'publicProfiles/alice'), { uid: 'alice', name: 'A', season_202612: 10 }));
  await assertSucceeds(getDoc(doc(other(), 'publicProfiles/alice')));
  await assertFails(getDoc(doc(guest(), 'publicProfiles/alice')));
  await assertFails(setDoc(doc(other(), 'publicProfiles/alice'), { uid: 'alice', name: 'hack' }));
  await assertFails(setDoc(doc(me(), 'publicProfiles/alice'), { uid: 'alice', name: 'x'.repeat(21) }));
});

test('加好友：雙方名單同時寫入，並通知對方', async () => {
  const db = me();
  const b = writeBatch(db);
  b.set(doc(db, 'users/alice/friends/bob'), { since: 1 });
  b.set(doc(db, 'users/bob/friends/alice'), { since: 1 });
  b.set(doc(db, 'users/bob/inbox/n1'), { type: 'friend', from: 'alice', fromName: 'A', text: 'A 加你為好友了', at: 1 });
  await assertSucceeds(b.commit());
  // 不能替別人加好友
  await assertFails(setDoc(doc(me(), 'users/bob/friends/carol'), { since: 1 }));
  // 好友可以戳一下；非好友不行；不能冒名
  await assertSucceeds(setDoc(doc(me(), 'users/bob/inbox/p1'), { type: 'poke', from: 'alice', fromName: 'A', text: '戳', at: 2 }));
  await assertFails(setDoc(doc(carol(), 'users/bob/inbox/p2'), { type: 'poke', from: 'carol', fromName: 'C', text: '戳', at: 2 }));
  await assertFails(setDoc(doc(me(), 'users/bob/inbox/p3'), { type: 'poke', from: 'carol', fromName: 'C', text: '戳', at: 2 }));
  await assertFails(setDoc(doc(me(), 'users/bob/inbox/p4'), { type: 'season', from: 'alice', text: '假的賽季', at: 2 }));
  // 只能讀自己的好友與訊息
  await assertFails(getDocs(collection(me(), 'users/bob/inbox')));
  await assertSucceeds(getDocs(collection(other(), 'users/bob/inbox')));
  // 任一方都可以解除好友
  await assertSucceeds(deleteDoc(doc(other(), 'users/alice/friends/bob')));
});

test('動態牆：發文、回應、留言、檢舉', async () => {
  const post = { uid: 'alice', name: 'A', avatar: 'p-jade', text: '今天全清！', kind: 'settle', createdAt: 1, reactions: {} };
  await assertSucceeds(setDoc(doc(me(), 'posts/p1'), post));
  await assertFails(setDoc(doc(other(), 'posts/p2'), post)); // 冒名
  await assertFails(setDoc(doc(me(), 'posts/p3'), { ...post, text: '' }));
  await assertFails(setDoc(doc(guest(), 'posts/p4'), post));
  await assertSucceeds(getDoc(doc(other(), 'posts/p1')));
  // 別人只能按表情
  await assertSucceeds(updateDoc(doc(other(), 'posts/p1'), { 'reactions.🔥': arrayUnion('bob') }));
  await assertFails(updateDoc(doc(other(), 'posts/p1'), { text: '被改了' }));
  await assertFails(deleteDoc(doc(other(), 'posts/p1')));
  // 留言
  await assertSucceeds(setDoc(doc(other(), 'posts/p1/comments/c1'), { uid: 'bob', name: 'B', text: '讚', createdAt: 2 }));
  await assertFails(setDoc(doc(other(), 'posts/p1/comments/c2'), { uid: 'alice', name: 'A', text: '冒名', createdAt: 2 }));
  await assertFails(deleteDoc(doc(carol(), 'posts/p1/comments/c1')));
  await assertSucceeds(deleteDoc(doc(me(), 'posts/p1/comments/c1'))); // 文章作者可以刪留言
  // 檢舉只能新增
  await assertSucceeds(addDoc(collection(other(), 'reports'), { by: 'bob', postId: 'p1', reason: 'spam', at: 3 }));
  await assertFails(getDocs(collection(other(), 'reports')));
  await assertSucceeds(deleteDoc(doc(me(), 'posts/p1')));
});

test('運動影片：登入就能看，只有管理員能新增刪除', async () => {
  const v = { title: '椅子健康操', youtubeId: 'abcdefghijk', kind: 'long', minutes: 30, note: '', by: 'alice', createdAt: 1 };
  await assertFails(setDoc(doc(me(), 'videos/v1'), v));
  await assertFails(setDoc(doc(me(), 'admins/alice'), { at: 1 }));
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'admins/alice'), { at: 1 });
  });
  await assertSucceeds(getDoc(doc(me(), 'admins/alice')));
  await assertFails(getDoc(doc(other(), 'admins/alice')));
  await assertSucceeds(setDoc(doc(me(), 'videos/v1'), v));
  await assertFails(setDoc(doc(me(), 'videos/v2'), { ...v, youtubeId: 'bad id' }));
  await assertFails(setDoc(doc(me(), 'videos/v3'), { ...v, kind: 'other' }));
  await assertFails(setDoc(doc(other(), 'videos/v4'), v));
  await assertSucceeds(getDoc(doc(other(), 'videos/v1')));
  await assertFails(getDoc(doc(guest(), 'videos/v1')));
  await assertFails(deleteDoc(doc(other(), 'videos/v1')));
  await assertSucceeds(deleteDoc(doc(me(), 'videos/v1')));
});
