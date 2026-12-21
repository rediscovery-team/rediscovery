// 好友、排行榜、動態牆的資料存取
import { useEffect, useState } from 'react';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc,
  updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { IS_DAILYTEN } from './site';
import { levelInfo, rankOf, type Profile } from './game';
import { jobOf } from './insights';
import { seasonField, seasonId, seasonXp } from './season';
import { monthMoves, monthMovesBy, movesByField, movesField } from './moves';
import { makeFriendCode } from './social';
import { inboxRef } from './store';

export interface PublicProfile {
  uid: string;
  name: string;
  avatar: string;
  frame?: string;
  level: number;
  rank: string;
  job: string;
  xp: number;
  dayStreak: number;
  lastActiveDate: string | null;
  activeDates: string[];
  friendCode: string;
  seasonId: string;
  seasonXp: number;
  division: number;
  updatedAt: number;
  [season: `season_${string}`]: number;
}

const pubRef = (uid: string) => doc(db, 'publicProfiles', uid);

/** 公開資料：好友、排行榜看得到的部分。只在有變化時寫入。 */
export function publicOf(uid: string, p: Profile): Omit<PublicProfile, 'updatedAt'> {
  const level = levelInfo(p.xp).level;
  const sid = p.season?.id ?? seasonId();
  const sxp = seasonXp(p);
  return {
    uid,
    name: p.name,
    avatar: p.avatar,
    ...(p.frame ? { frame: p.frame } : {}),
    level,
    rank: rankOf(level),
    job: jobOf(p.stats).name,
    xp: p.xp,
    dayStreak: p.dayStreak,
    lastActiveDate: p.lastActiveDate,
    activeDates: (p.activeDates ?? []).slice(-66),
    friendCode: p.friendCode ?? '',
    seasonId: sid,
    seasonXp: sxp,
    division: p.season?.division ?? 0,
    [seasonField(sid)]: sxp,
    [movesField(seasonId())]: monthMoves(p, seasonId()),
    [movesByField(seasonId())]: monthMovesBy(p, seasonId()),
  };
}

let lastSynced = '';
export async function syncPublic(uid: string, p: Profile) {
  if (!p.friendCode) return;
  const data = publicOf(uid, p);
  const key = JSON.stringify(data);
  if (key === lastSynced) return;
  lastSynced = key;
  // merge：保留以前月份的排行榜欄位（每月公布上個月結果要用）；拿掉的頭像外框要刪掉
  await setDoc(pubRef(uid), { ...data, ...('frame' in data ? {} : { frame: deleteField() }), updatedAt: Date.now() }, { merge: true });
}

/** 第一次使用好友功能時給一組不重複的好友代碼 */
export async function ensureFriendCode(uid: string, p: Profile): Promise<string> {
  if (p.friendCode) return p.friendCode;
  for (let i = 0; i < 5; i++) {
    const code = makeFriendCode();
    const hit = await getDocs(query(collection(db, 'publicProfiles'), where('friendCode', '==', code), limit(1)));
    if (hit.empty) {
      await updateDoc(doc(db, 'users', uid), { friendCode: code });
      return code;
    }
  }
  throw new Error('產生好友代碼失敗，請再試一次');
}

export function usePublic(uid: string | null) {
  const [p, setP] = useState<PublicProfile | null>(null);
  useEffect(() => (uid ? onSnapshot(pubRef(uid), (s) => setP(s.exists() ? (s.data() as PublicProfile) : null)) : undefined), [uid]);
  return p;
}

// ---------- 好友 ----------

export function useFriendIds(uid: string) {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => onSnapshot(collection(db, 'users', uid, 'friends'), (s) => setIds(s.docs.map((d) => d.id))), [uid]);
  return ids;
}

/** 訂閱一群玩家的公開資料 */
export function usePublicMany(ids: string[]) {
  const [map, setMap] = useState<Record<string, PublicProfile>>({});
  const key = [...ids].sort().join(',');
  useEffect(() => {
    const subs = ids.map((id) =>
      onSnapshot(pubRef(id), (s) => setMap((m) => (s.exists() ? { ...m, [id]: s.data() as PublicProfile } : m))),
    );
    return () => subs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ids.map((id) => map[id]).filter(Boolean);
}

export async function findByCode(code: string): Promise<PublicProfile | null> {
  const s = await getDocs(query(collection(db, 'publicProfiles'), where('friendCode', '==', code), limit(1)));
  return s.empty ? null : (s.docs[0].data() as PublicProfile);
}

/** 用好友代碼加好友：雙方的好友名單同時加上對方，並通知對方 */
export async function addFriend(uid: string, me: Profile, code: string): Promise<PublicProfile> {
  const other = await findByCode(code);
  if (!other) throw new Error('找不到這個好友代碼');
  if (other.uid === uid) throw new Error('這是你自己的代碼');
  const since = Date.now();
  const b = writeBatch(db);
  b.set(doc(db, 'users', uid, 'friends', other.uid), { since });
  b.set(doc(db, 'users', other.uid, 'friends', uid), { since });
  b.set(doc(inboxRef(other.uid)), { type: 'friend', from: uid, fromName: me.name, text: `${me.name} 加你為好友了`, at: since });
  await b.commit();
  return other;
}

export async function removeFriend(uid: string, fid: string) {
  const b = writeBatch(db);
  b.delete(doc(db, 'users', uid, 'friends', fid));
  b.delete(doc(db, 'users', fid, 'friends', uid));
  await b.commit();
}

const POKE_KEY = 'pokes';
export function pokedToday(fid: string, today: string): boolean {
  try {
    return JSON.parse(localStorage.getItem(POKE_KEY) ?? '{}')[fid] === today;
  } catch {
    return false;
  }
}

/** 戳一下：在好友的訊息中心留一則提醒（每天每位好友一次） */
export async function poke(uid: string, me: Profile, fid: string, today: string) {
  await setDoc(doc(inboxRef(fid)), { type: 'poke', from: uid, fromName: me.name, text: `${me.name} 戳了你一下：今天的任務別忘了！`, at: Date.now() });
  try {
    const m = JSON.parse(localStorage.getItem(POKE_KEY) ?? '{}');
    m[fid] = today;
    localStorage.setItem(POKE_KEY, JSON.stringify(m));
  } catch { /* ignore */ }
}

// ---------- 排行榜 ----------

/** 排行榜分站：dailyten 只排 LINE 登入的人，rediscovery 只排 Google／Email 登入的人（uid 開頭 line: 是 LINE） */
export function sameSite(uid: string | undefined): boolean {
  const isLine = !!uid && uid.startsWith('line:');
  return IS_DAILYTEN ? isLine : !isLine;
}
const BOARD_FETCH = 300;
const BOARD_SIZE = 100;

export function useLeaderboard(sid: string) {
  const [list, setList] = useState<PublicProfile[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'publicProfiles'), orderBy(seasonField(sid), 'desc'), limit(BOARD_FETCH)), (s) =>
        setList(s.docs.map((d) => d.data() as PublicProfile).filter((p) => sameSite(p.uid)).slice(0, BOARD_SIZE)),
      () => setList([])),
    [sid],
  );
  return list;
}

/** 每月運動・伸展排行榜（前 100 名，0 次的不列） */
export function useMovesBoard(month: string) {
  const [list, setList] = useState<PublicProfile[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'publicProfiles'), orderBy(movesField(month), 'desc'), limit(BOARD_FETCH)), (s) =>
        setList(s.docs.map((d) => d.data() as PublicProfile)
          .filter((p) => sameSite(p.uid) && ((p as unknown as Record<string, number>)[movesField(month)] ?? 0) > 0)
          .slice(0, BOARD_SIZE)),
      () => setList([])),
    [month],
  );
  return list;
}

// ---------- 動態牆 ----------

export interface Post {
  id: string;
  uid: string;
  name: string;
  avatar: string;
  frame?: string;
  text: string;
  kind: 'text' | 'settle' | 'achievement' | 'rank';
  createdAt: number;
  reactions?: Record<string, string[]>;
  comments?: number;
}

export interface Comment {
  id: string;
  uid: string;
  name: string;
  text: string;
  createdAt: number;
}

export function usePosts() {
  const [list, setList] = useState<Post[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(100)), (s) =>
        setList(s.docs.map((d) => ({ ...(d.data() as Omit<Post, 'id'>), id: d.id }))),
      () => setList([])),
    [],
  );
  return list;
}

export async function createPost(uid: string, me: Profile, text: string, kind: Post['kind'] = 'text') {
  const t = text.trim().slice(0, 300);
  if (!t) return;
  await setDoc(doc(collection(db, 'posts')), {
    uid, name: me.name, avatar: me.avatar, ...(me.frame ? { frame: me.frame } : {}),
    text: t, kind, createdAt: Date.now(), reactions: {},
  });
}

export async function deletePost(id: string) {
  await deleteDoc(doc(db, 'posts', id));
}

export async function react(postId: string, uid: string, emoji: string, on: boolean) {
  await updateDoc(doc(db, 'posts', postId), { [`reactions.${emoji}`]: on ? arrayUnion(uid) : arrayRemove(uid) });
}

export function useComments(postId: string) {
  const [list, setList] = useState<Comment[]>([]);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(100)), (s) =>
        setList(s.docs.map((d) => ({ ...(d.data() as Omit<Comment, 'id'>), id: d.id })))),
    [postId],
  );
  return list;
}

export async function addComment(post: Post, uid: string, me: Profile, text: string) {
  const t = text.trim().slice(0, 200);
  if (!t) return;
  const b = writeBatch(db);
  b.set(doc(collection(db, 'posts', post.id, 'comments')), { uid, name: me.name, text: t, createdAt: Date.now() });
  await b.commit();
  if (post.uid !== uid) {
    // 通知作者（只有好友能寫進對方的訊息中心，非好友會失敗，忽略即可）
    setDoc(doc(inboxRef(post.uid)), { type: 'comment', from: uid, fromName: me.name, text: `${me.name} 回應了你的動態：「${t.slice(0, 40)}」`, at: Date.now() }).catch(() => {});
  }
}

export async function deleteComment(postId: string, id: string) {
  await deleteDoc(doc(db, 'posts', postId, 'comments', id));
}

export async function report(uid: string, target: { postId: string; commentId?: string }, reason: string) {
  await setDoc(doc(collection(db, 'reports')), { by: uid, ...target, reason: reason.slice(0, 200), at: Date.now() });
}

export async function block(uid: string, p: Profile, target: string) {
  await updateDoc(doc(db, 'users', uid), { blocked: Array.from(new Set([...(p.blocked ?? []), target])) });
}

export async function unblock(uid: string, p: Profile, target: string) {
  await updateDoc(doc(db, 'users', uid), { blocked: (p.blocked ?? []).filter((x) => x !== target) });
}
