// 好友、排行榜、動態牆的資料存取
import { useEffect, useState } from 'react';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, type Query,
  updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { IS_DAILYTEN } from './site';
import { isLiveWindow, totalOf, type BoardEntry, type BoardsDoc, type MovesTotal } from './boards';
import { todayKey, type Profile } from './game';
import { seasonField } from './season';
import { movesField } from './moves';
import type { PublicProfile } from './publicProfile';
import { makeFriendCode } from './social';
import { inboxRef } from './store';

export type { PublicProfile } from './publicProfile';

const pubRef = (uid: string) => doc(db, 'publicProfiles', uid);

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

/** 現在要不要即時讀排行榜：只有每月最後一天 23:00–24:00（月結算前 1 小時） */
function liveNow(): boolean {
  const now = new Date();
  return isLiveWindow(todayKey(now), now.getHours());
}

/**
 * 排行榜：平常讀後台每 30 分鐘算好的 leaderboards/{site}（一份文件，省讀取）；
 * 月結算前 1 小時、或快取還沒有這個月的資料時，才直接查 publicProfiles（即時）。
 */
function useBoard<T>(pick: (d: BoardsDoc) => T | null, liveQuery: () => Query, fromLive: (rows: PublicProfile[]) => T, dep: string): T | null {
  const [board, setBoard] = useState<T | null>(null);
  useEffect(() => {
    let unsub = () => {};
    const goLive = () => {
      unsub();
      unsub = onSnapshot(liveQuery(), (s) =>
        setBoard(fromLive(s.docs.map((d) => d.data() as PublicProfile).filter((p) => sameSite(p.uid)))),
      () => setBoard(fromLive([])));
    };
    if (liveNow()) goLive();
    else {
      unsub = onSnapshot(doc(db, 'leaderboards', IS_DAILYTEN ? 'dailyten' : 'rediscovery'), (s) => {
        const got = s.exists() ? pick(s.data() as BoardsDoc) : null;
        if (got) setBoard(got);
        else goLive();
      }, () => goLive());
    }
    // 開著 App 跨進月結算前 1 小時：改成即時
    const t = setInterval(() => { if (liveNow()) { clearInterval(t); goLive(); } }, 60_000);
    return () => { clearInterval(t); unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep]);
  return board;
}

const asPublic = (l: BoardEntry[]) => l as unknown as PublicProfile[];

export function useLeaderboard(sid: string) {
  return useBoard<PublicProfile[]>(
    (d) => (d.month === sid ? asPublic(d.season) : null),
    () => query(collection(db, 'publicProfiles'), orderBy(seasonField(sid), 'desc'), limit(BOARD_FETCH)),
    (rows) => rows.slice(0, BOARD_SIZE),
    sid,
  );
}

/** rows：前 100 名（0 分的不列）；total：全部的人一起完成的次數 */
export interface MovesBoardData { rows: PublicProfile[]; total: MovesTotal }

/** 每月運動排行榜 */
export function useMovesBoard(month: string) {
  const make = (list: BoardEntry[], total?: MovesTotal): MovesBoardData => ({ rows: asPublic(list), total: total ?? totalOf(list, month) });
  return useBoard<MovesBoardData>(
    (d) => (d.month === month ? make(d.moves, d.total) : d.prev === month ? make(d.movesPrev, d.totalPrev) : null),
    () => query(collection(db, 'publicProfiles'), orderBy(movesField(month), 'desc'), limit(BOARD_FETCH)),
    (rows) => {
      const all = rows as unknown as Record<string, unknown>[];
      return { rows: rows.filter((p) => ((p as unknown as Record<string, number>)[movesField(month)] ?? 0) > 0).slice(0, BOARD_SIZE), total: totalOf(all, month) };
    },
    month,
  );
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
