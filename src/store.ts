import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  FieldPath, collection, doc, onSnapshot, runTransaction, setDoc, updateDoc, deleteField,
  query, orderBy, limit, getDoc, getDocs, getDocsFromServer, waitForPendingWrites, where, deleteDoc, type Transaction,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  NAME_MAX, addStats, cleanName, initialStats, todayKey,
  type Attr, type DayEntry, type DayLog, type Profile, type Quest,
} from './game';
import type { QuestTemplate } from './data';
import type { Stats } from './game';
import { EMPTY_COUNTERS, achievementText, achievementXp, type Achievement, type Counters } from './achievements';
import { crystalsFromTier, type ShopItem, cannotBuy } from './shop';
import { closeDay, type CloseOutcome } from './closeDay';
import { currentTheme } from './theme';
import { applyDayChange, removedIds } from './dayApply';
import { isOffline, queued, withTimeout } from './net';
import { publicOf } from './publicProfile';
import { seasonId, seasonPatch } from './season';

const countersOf = (p: Profile): Counters => ({ ...EMPTY_COUNTERS, ...(p.counters ?? {}) });

const userRef = (uid: string) => doc(db, 'users', uid);
const questsRef = (uid: string) => collection(db, 'users', uid, 'quests');
const dayRef = (uid: string, date: string) => doc(db, 'users', uid, 'days', date);
const pubRef = (uid: string) => doc(db, 'publicProfiles', uid);

// ---------- 訂閱 ----------

export function useAuthUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user; // undefined = 還在確認登入狀態
}

/**
 * profile：undefined = 還在讀；null = 伺服器確認沒有這位玩家（第一次使用）
 * failed：讀取被拒絕或連線出錯
 */
export function useProfile(uid: string): { profile: Profile | null | undefined; failed: boolean } {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let last = '';
    return onSnapshot(
      userRef(uid),
      { includeMetadataChanges: true },
      (s) => {
        // 手機剛登入時本機快取是空的，網路慢時 Firestore 會先回「沒有資料」（fromCache）。
        // 一定要等伺服器確認，不然舊玩家會被帶去重新設定，原本的紀錄就被蓋掉了
        if (!s.exists() && s.metadata.fromCache) return;
        setFailed(false);
        const next = s.exists() ? JSON.stringify(s.data()) : 'null';
        if (next === last) return; // 只有同步狀態變了、資料沒變，不用重畫
        last = next;
        setProfile(s.exists() ? (s.data() as Profile) : null);
      },
      () => setFailed(true),
    );
  }, [uid]);
  return { profile, failed };
}

/** 全部的活動，包含已經拿掉的（active = false）：看以前的紀錄時還要用到名稱。null = 還在讀 */
export function useAllQuests(uid: string) {
  const [quests, setQuests] = useState<Quest[] | null>(null);
  useEffect(() => {
    let loaded = false;
    return onSnapshot(questsRef(uid), { includeMetadataChanges: true }, (s) => {
      // 網路慢時本機快取會先回「一個都沒有」，不能當真（畫面會變成「還沒有活動」），等伺服器確認
      if (s.empty && s.metadata.fromCache) return;
      if (loaded && !s.docChanges().length) return; // 只有同步狀態變了，不用重畫
      loaded = true;
      const list = s.docs.map((d) => ({ ...(d.data() as Omit<Quest, 'id'>), id: d.id }));
      list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      setQuests(list);
    });
  }, [uid]);
  return quests;
}

export function useDay(uid: string, date: string) {
  const [day, setDay] = useState<DayLog | null>(null);
  useEffect(() => {
    setDay(null);
    return onSnapshot(dayRef(uid, date), (s) =>
      setDay(s.exists() ? (s.data() as DayLog) : { entries: {}, settled: false }),
    );
  }, [uid, date]);
  return day;
}

// ---------- 覺醒（第一次設定） ----------

export function newQuestData(t: Omit<QuestTemplate, 'key'>, order: number): Omit<Quest, 'id'> {
  return {
    title: t.title.trim(),
    note: t.note ?? '',
    attr: t.attr,
    difficulty: t.difficulty,
    freqPerWeek: t.freqPerWeek,
    target: t.target,
    unit: t.unit,
    active: true,
    order,
    createdAt: Date.now(),
    streak: 0,
    bestStreak: 0,
    lastDoneDate: null,
    weekKey: null,
    weekCount: 0,
    ...(t.fixed ? { fixed: true } : {}),
  };
}

/** 固定活動的文件 id 固定，同時跑兩次（兩個分頁、開發模式）也不會變成兩張 */
const fixedId = (t: QuestTemplate) => `fixed-${t.key}`;

/** 第一次設定。回傳 false = 這個帳號早就設定過了（例如網路慢、另一支手機剛設定好），什麼都沒改 */
export async function completeAwakening(
  uid: string,
  input: { name: string; avatar: string; answers: Partial<Record<Attr, number>>; templates: QuestTemplate[] },
): Promise<boolean> {
  const stats = initialStats(input.answers);
  const profile: Profile = {
    name: cleanName(input.name),
    avatar: input.avatar,
    challengeStart: todayKey(),
    xp: 0,
    stats,
    startStats: stats,
    dayStreak: 0,
    bestDayStreak: 0,
    lastActiveDate: null,
    activeDates: [],
    onboarded: true,
    createdAt: Date.now(),
    // 新玩家預設長輩版（登入頁不能選），存進雲端，換手機也一樣
    theme: currentTheme(),
    ...(currentTheme() === 'elder' ? { penaltyOff: true } : {}),
    ...(input.avatar.startsWith('p-') ? { homeIcon: input.avatar.slice(2) } : {}),
    season: { id: seasonId(), baseXp: 0, division: 0 },
  };
  return withTimeout(
    runTransaction(db, async (tx) => {
      const cur = await tx.get(userRef(uid));
      if (cur.exists() && (cur.data() as Profile).onboarded) return false;
      input.templates.forEach((t, i) => tx.set(t.fixed ? doc(questsRef(uid), fixedId(t)) : doc(questsRef(uid)), newQuestData(t, i)));
      tx.set(userRef(uid), profile);
      return true;
    }),
    20_000,
  );
}

export async function updateProfile(uid: string, patch: Partial<Profile>) {
  await queued(updateDoc(userRef(uid), patch));
}

// ---------- 任務 ----------

/** all：全部的活動（含拿掉的）。以前拿掉過同名的，就把原本那張找回來，連續紀錄還在，也不會多一張 */
export async function addQuest(uid: string, t: Omit<QuestTemplate, 'key'>, order: number, all: Quest[] = []) {
  const data = newQuestData(t, order);
  const old = all.find((q) => !q.active && q.title === data.title);
  if (old) {
    const { title, note, attr, difficulty, freqPerWeek, target, unit } = data;
    await queued(updateDoc(doc(questsRef(uid), old.id), { title, note, attr, difficulty, freqPerWeek, target, unit, order, active: true, createdAt: Date.now() }));
    return;
  }
  await queued(setDoc(doc(questsRef(uid)), data));
}

export async function updateQuest(uid: string, id: string, patch: Partial<Quest>) {
  const { id: _ignore, ...rest } = patch;
  await queued(updateDoc(doc(questsRef(uid), id), rest));
}

/** 固定活動（運動、伸展）：每個人都一定要有，沒有就補上；以前拿掉的就恢復（紀錄還在）；
 *  同名的重複活動只留一個（2026-12-21 發現有人多了一張「運動」），設定同步成最新的 */
let fixedChecked = '';
export async function ensureFixedQuests(uid: string, fixed: QuestTemplate[]) {
  if (fixedChecked === uid) return;
  fixedChecked = uid; // 先記下來再等網路：同時呼叫兩次才不會各加一張
  try {
    await syncFixedQuests(uid, fixed);
  } catch (e) {
    fixedChecked = ''; // 沒成功（例如沒網路），下次再試
    throw e;
  }
}

async function syncFixedQuests(uid: string, fixed: QuestTemplate[]) {
  // 一定要問伺服器：手機剛登入時本機快取可能還是空的，會誤以為沒有而多加一張
  const snap = await getDocsFromServer(questsRef(uid));
  const all = snap.docs.map((d) => ({ ...(d.data() as Omit<Quest, 'id'>), id: d.id }));
  for (const [i, t] of fixed.entries()) {
    const same = all.filter((q) => q.title === t.title);
    if (!same.length) {
      await setDoc(doc(questsRef(uid), fixedId(t)), newQuestData(t, -fixed.length + i));
      continue;
    }
    // 留有紀錄的那張；都沒有就留最早建立的
    const keep = [...same].sort((a, b) =>
      (b.bestStreak ?? 0) - (a.bestStreak ?? 0) || (b.lastDoneDate ? 1 : 0) - (a.lastDoneDate ? 1 : 0) || Number(b.active) - Number(a.active) || a.createdAt - b.createdAt,
    )[0];
    if (!keep.fixed || !keep.active || keep.target !== t.target || (keep.unit ?? '') !== t.unit || (keep.note ?? '') !== (t.note ?? '')) {
      await updateDoc(doc(questsRef(uid), keep.id), { fixed: true, active: true, target: t.target, unit: t.unit, note: t.note ?? '' });
    }
    for (const q of same) {
      if (q.id !== keep.id && (q.active || q.fixed)) await updateDoc(doc(questsRef(uid), q.id), { active: false, fixed: false });
    }
  }
  // 喝水加上「一杯為 300ml」（KJ 2026-12-21）：只改還是舊說明的，自己改過說明的不動
  for (const q of all) {
    if (q.title === '喝水' && q.note === '一天 6–8 杯') await updateDoc(doc(questsRef(uid), q.id), { note: '一杯為 300ml・一天 6–8 杯' });
    // 蛋豆魚肉改成打勾就好（KJ 2026-12-21）：舊的「2 份」改掉
    if (q.title === '蛋豆魚肉' && q.unit === '份') await updateDoc(doc(questsRef(uid), q.id), { target: null, unit: '', note: '一天吃到 2 份就打勾，肌肉才有力' });
  }
}

/** 封存而不刪除，過去的紀錄才看得到 */
export async function archiveQuest(uid: string, id: string) {
  await queued(updateDoc(doc(questsRef(uid), id), { active: false }));
}

/** 打勾當下就結算，不用按「結算今日」；每天 24:00 再結算紀錄（連續天數） */
export const instantMode = () => true;

/** 讀活動資料：目前的活動，加上當天有紀錄、後來拿掉的（不讀的話，拿掉活動會把已經拿到的分數收回去） */
async function readQuests(tx: Transaction, uid: string, ids: string[]): Promise<Quest[]> {
  const snaps = await Promise.all(ids.map((id) => tx.get(doc(questsRef(uid), id))));
  return snaps.filter((s) => s.exists()).map((s) => ({ ...(s.data() as Quest), id: s.id }));
}

/** 換月：結算上個月、開新的一季（發外框＋寫訊息）。回傳要一起寫進玩家資料的欄位 */
function writeSeason(tx: Transaction, uid: string, p: Profile, date: string): Partial<Profile> {
  const r = seasonPatch(p, date);
  if (!r) return {};
  if (r.result) {
    tx.set(doc(db, 'users', uid, 'seasons', r.result.id), { ...r.result, at: Date.now() });
    tx.set(doc(inboxRef(uid)), { type: 'season', text: r.text, at: Date.now() });
  }
  return r.patch;
}

export interface EntryResult {
  xp: number; // 這次活力值的變化（取消是負的）
  xpBefore: number;
  xpAfter: number;
}

/**
 * 打勾就算：改這一天的紀錄，同時把活力值、屬性、魔晶石的「差額」加給玩家，並更新排行榜看的公開資料。
 * 取消完成時差額是負的，等於把剛剛加的收回來。
 */
export async function setEntryInstant(
  uid: string,
  date: string,
  quests: Quest[],
  change: (entries: Record<string, DayEntry>) => Record<string, DayEntry>,
): Promise<EntryResult> {
  let pub: PublicData | null = null;
  const out = await runTransaction(db, async (tx) => {
    const [pSnap, dSnap, active] = await Promise.all([
      tx.get(userRef(uid)), tx.get(dayRef(uid, date)), readQuests(tx, uid, quests.map((q) => q.id)),
    ]);
    if (!pSnap.exists()) throw new Error('找不到您的資料，請重新整理');
    const stored = pSnap.data() as Profile;
    const day: DayLog = dSnap.exists() ? (dSnap.data() as DayLog) : { entries: {}, settled: false };
    if (day.settled) throw new Error('這一天已經記錄好了，不能再改');
    const removed = await readQuests(tx, uid, removedIds(quests, day.entries));
    const entries = change({ ...day.entries });
    const season = writeSeason(tx, uid, stored, date);
    const profile: Profile = { ...stored, ...season };
    const { xp, profilePatch, dayDoc } = applyDayChange(profile, day, [...active, ...removed], entries, date);
    const after: Profile = { ...profile, ...profilePatch };
    tx.update(userRef(uid), { ...season, ...profilePatch });
    tx.set(dayRef(uid, date), dayDoc);
    // 同一次寫入：打完勾馬上關掉 App、或月底最後一刻打的勾，排行榜也不會漏掉
    pub = publicData(uid, after, date.slice(0, 7));
    if (pub) tx.set(pubRef(uid), publicDoc(pub), { merge: true });
    return { xp, xpBefore: stored.xp, xpAfter: after.xp };
  });
  if (pub) lastSynced = JSON.stringify(pub);
  return out;
}

/** 剛剛才連不上（手機顯示有網路、其實送不出去）：一分鐘內的勾直接先存手機，不用每一個都等 10 秒 */
let weakUntil = 0;

/**
 * 記錄一項活動（null = 取消）。
 * 有網路：當下加分。沒網路或連不到：先存在手機裡（pendingApply），連上網路後由 applyPending 補算。
 */
export async function saveEntry(
  uid: string, date: string, quests: Quest[], questId: string, entry: DayEntry | null,
): Promise<EntryResult & { offline: boolean }> {
  if (!isOffline() && Date.now() > weakUntil) {
    try {
      const r = await withTimeout(setEntryInstant(uid, date, quests, (e) => {
        if (entry === null) delete e[questId];
        else e[questId] = entry;
        return e;
      }), 10_000);
      return { ...r, offline: false };
    } catch (e) {
      if (!isOffline(e)) throw e;
      weakUntil = Date.now() + 60_000;
    }
  }
  // 不等它完成：沒網路時要到連上線、送出去了才會完成，但手機上的畫面會馬上更新
  setDoc(
    dayRef(uid, date),
    { entries: { [questId]: entry ?? deleteField() }, settled: false, pendingApply: true },
    { mergeFields: [new FieldPath('entries', questId), 'settled', 'pendingApply'] },
  ).catch(() => {});
  return { xp: 0, xpBefore: 0, xpAfter: 0, offline: true };
}

/** 等手機裡還沒送出的紀錄都送到伺服器（交易只看得到伺服器上的資料） */
export const flushWrites = () => withTimeout(waitForPendingWrites(db), 10_000);

/** 連上網路後（先呼叫 flushWrites 把沒網路時打的勾送出去）：補算活力值和排行榜 */
export async function applyPending(uid: string, date: string, quests: Quest[]): Promise<EntryResult> {
  const r = await withTimeout(setEntryInstant(uid, date, quests, (e) => e), 10_000);
  weakUntil = 0;
  return r;
}

/**
 * 每天 24:00 結算紀錄：後台排程（scripts/close-days.ts）會在半夜處理；
 * 打開 App 時也會把還沒結算的過去日子補上（只記錄，不重複加經驗值）。回傳最近一天的結果。
 */
export async function closePastDays(uid: string, quests: Quest[]): Promise<{ date: string; outcome: SettleOutcome } | null> {
  if (!isOffline()) await flushWrites().catch(() => {});
  const today = todayKey();
  const snap = await getDocs(query(collection(db, 'users', uid, 'days'), where('settled', '==', false)));
  const dates = snap.docs.map((d) => d.id).filter((d) => d < today).sort();
  let last: { date: string; outcome: SettleOutcome } | null = null;
  for (const d of dates) {
    try {
      last = { date: d, outcome: await settle(uid, d, quests, true) };
    } catch { /* 已被後台或其他裝置結算 */ }
  }
  return last;
}

/** 某一天已經結算好的紀錄（還沒結算或沒有紀錄回傳 null） */
export async function closedDay(uid: string, date: string): Promise<DayLog | null> {
  const s = await getDoc(dayRef(uid, date));
  const d = s.exists() ? (s.data() as DayLog) : null;
  return d?.settled ? d : null;
}

// ---------- 結算 ----------

export type SettleOutcome = CloseOutcome;

export async function settle(
  uid: string,
  date: string,
  quests: Quest[],
  skipRemaining: boolean,
): Promise<SettleOutcome> {
  return runTransaction(db, async (tx) => {
    const [pSnap, dSnap, active] = await Promise.all([
      tx.get(userRef(uid)), tx.get(dayRef(uid, date)), readQuests(tx, uid, quests.map((q) => q.id)),
    ]);
    if (!pSnap.exists()) throw new Error('找不到您的資料，請重新整理');
    const profile = pSnap.data() as Profile;
    const day: DayLog = dSnap.exists() ? (dSnap.data() as DayLog) : { entries: {}, settled: false };
    if (day.settled) throw new Error('這一天已經記錄好了');
    const removed = await readQuests(tx, uid, removedIds(quests, day.entries));
    const { profilePatch, dayDoc, questPatches, outcome } = closeDay(profile, day, [...active, ...removed], date, skipRemaining);
    for (const q of questPatches) tx.update(doc(questsRef(uid), q.id), q.patch);
    tx.update(userRef(uid), profilePatch);
    tx.set(dayRef(uid, date), dayDoc);
    return outcome;
  });
}

// ---------- 公開資料（好友、排行榜看得到的部分） ----------

type PublicData = ReturnType<typeof publicOf>;
let lastSynced = '';

/** 還沒有好友代碼（剛註冊的前幾秒）或名字不合規定就先不寫，免得整筆紀錄被擋下來 */
function publicData(uid: string, p: Profile, month: string): PublicData | null {
  if (!p.friendCode || !p.name || p.name.length > NAME_MAX) return null;
  return publicOf(uid, p, month);
}

/** merge：保留以前月份的排行榜欄位（每月公布上個月結果要用）；拿掉的頭像外框要刪掉 */
const publicDoc = (data: PublicData) => ({ ...data, ...('frame' in data ? {} : { frame: deleteField() }), updatedAt: Date.now() });

/** 名字、頭像、連續天數等有變化時同步（打勾的分數在 setEntryInstant 就一起寫了） */
export async function syncPublic(uid: string, p: Profile) {
  const data = publicData(uid, p, seasonId());
  if (!data) return;
  const key = JSON.stringify(data);
  if (key === lastSynced) return;
  lastSynced = key;
  try {
    await setDoc(pubRef(uid), publicDoc(data), { merge: true });
  } catch (e) {
    lastSynced = ''; // 沒寫成功，下次再試
    throw e;
  }
}

// ---------- 洞察：所有日紀錄 ----------

export function useDays(uid: string) {
  const [days, setDays] = useState<Record<string, DayLog> | null>(null);
  useEffect(
    () =>
      onSnapshot(collection(db, 'users', uid, 'days'), (s) => {
        const out: Record<string, DayLog> = {};
        s.docs.forEach((d) => { out[d.id] = d.data() as DayLog; });
        setDays(out);
      }),
    [uid],
  );
  return days;
}

/** 讀取某個子集合最近的紀錄 */
export function useRecent<T>(uid: string, name: 'workouts' | 'focus' | 'journals' | 'mindful', field: string, n = 30) {
  const [items, setItems] = useState<(T & { id: string })[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'users', uid, name), orderBy(field, 'desc'), limit(n)), (s) =>
        setItems(s.docs.map((d) => ({ ...(d.data() as T), id: d.id }))),
      ),
    [uid, name, field, n],
  );
  return items;
}

// ---------- 工具：給 XP 並存紀錄 ----------

export interface Reward {
  xp: number;
  statGains: Partial<Stats>;
  xpBefore: number;
  xpAfter: number;
}

/**
 * 一次寫入：紀錄文件 + 玩家 XP／屬性。
 * once = true 時，同一份文件只會給一次 XP（例如每天的日記）。
 */
export async function recordWithReward(
  uid: string,
  path: [string, string],
  data: Record<string, unknown>,
  xp: number,
  statGains: Partial<Stats>,
  once = false,
): Promise<Reward> {
  return runTransaction(db, async (tx) => {
    const pRef = userRef(uid);
    const rRef = doc(db, 'users', uid, path[0], path[1]);
    const pSnap = await tx.get(pRef);
    const rSnap = await tx.get(rRef);
    const profile = pSnap.data() as Profile;
    const already = once && rSnap.exists() && (rSnap.data() as { rewarded?: boolean }).rewarded;
    const gain = already ? 0 : xp;
    tx.set(rRef, { ...data, rewarded: true }, { merge: true });
    // 成就用累計：只在新紀錄時累加
    const c = countersOf(profile);
    const isNew = !rSnap.exists();
    const counters =
      path[0] === 'workouts' && isNew ? { ...c, workouts: c.workouts + 1 }
      : path[0] === 'focus' && isNew ? { ...c, focusMin: c.focusMin + Number(data.minutes ?? 0) }
      : path[0] === 'journals' && isNew ? { ...c, journals: c.journals + 1 }
      : null;
    if (gain > 0 || counters) {
      tx.update(pRef, {
        ...(gain > 0 ? { xp: profile.xp + gain, stats: addStats(profile.stats, statGains) } : {}),
        ...(counters ? { counters } : {}),
      });
    }
    return { xp: gain, statGains: gain ? statGains : {}, xpBefore: profile.xp, xpAfter: profile.xp + gain };
  });
}

/**
 * 工具完成後，自動把名稱相符的今日任務打勾（例如寫完日記 → 「寫日記」任務完成）。
 * 只動「今天、還沒結算、還沒處理」的任務；回傳打勾的任務名稱。
 */
export async function autoCompleteQuests(uid: string, quests: Quest[], keywords: RegExp): Promise<string[]> {
  const date = todayKey();
  const matched = quests.filter((q) => keywords.test(q.title) && !q.target);
  if (!matched.length) return [];
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(dayRef(uid, date));
    const day: DayLog = snap.exists() ? (snap.data() as DayLog) : { entries: {}, settled: false };
    if (day.settled) return [];
    const done: string[] = [];
    const entries = { ...day.entries };
    for (const q of matched) {
      const e = entries[q.id];
      if (!e || e.status === 'pending') {
        entries[q.id] = { status: 'done' };
        done.push(q.title);
      }
    }
    if (done.length) tx.set(dayRef(uid, date), { entries, settled: false }, { merge: true });
    return done;
  }).then(async (done) => {
    // 長輩版：自動打勾也要當下算活力值（重算差額，已經加過的不會重複）
    if (done.length && instantMode()) await setEntryInstant(uid, date, quests, (e) => e).catch(() => {});
    return done;
  });
}

// ---------- 成就 ----------

/** 舊玩家第一次使用成就系統時，從歷史紀錄補算累計數字 */
export async function backfillCounters(uid: string) {
  const sub = (n: string) => getDocs(collection(db, 'users', uid, n));
  const [days, workouts, focus, journals] = await Promise.all([sub('days'), sub('workouts'), sub('focus'), sub('journals')]);
  const dayList = days.docs.map((d) => d.data() as DayLog);
  const counters: Counters = {
    settled: dayList.filter((d) => d.settled).length,
    allClear: dayList.filter((d) => d.settled && d.allClear).length,
    workouts: workouts.docs.length,
    focusMin: focus.docs.reduce((s, d) => s + Number((d.data() as { minutes?: number }).minutes ?? 0), 0),
    journals: journals.docs.length,
  };
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    if (snap.exists() && !(snap.data() as Profile).counters) tx.update(userRef(uid), { counters });
  });
}

/** 記錄新解鎖的成就並發放 XP；回傳實際新解鎖的成就與 XP 變化 */
export async function unlockAchievements(uid: string, list: Achievement[]) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const profile = snap.data() as Profile;
    const have = profile.achievements ?? {};
    const fresh = list.filter((a) => !have[a.id]);
    if (!fresh.length) return null;
    const now = Date.now();
    const xp = achievementXp(fresh);
    tx.update(userRef(uid), {
      achievements: { ...have, ...Object.fromEntries(fresh.map((a) => [a.id, now])) },
      xp: profile.xp + xp,
      crystals: (profile.crystals ?? 0) + fresh.reduce((n, a) => n + crystalsFromTier(a.tier), 0),
    });
    return { fresh, reward: { xp, statGains: {}, xpBefore: profile.xp, xpAfter: profile.xp + xp } as Reward };
  }).then((r) => {
    // 訊息中心另外寫，失敗也不影響成就
    r?.fresh.forEach((a) => addInbox(uid, { type: 'achievement', text: achievementText(a, currentTheme() === 'elder') }).catch(() => {}));
    return r;
  });
}

// ---------- 懲罰任務 ----------

export async function completePenalty(uid: string) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const p = (snap.data() as Profile).penalty;
    if (p && !p.done) tx.update(userRef(uid), { penalty: { ...p, done: true } });
  });
}

// ---------- 訊息中心 ----------

export const inboxRef = (uid: string) => collection(db, 'users', uid, 'inbox');

export interface InboxMsg {
  id: string;
  type: 'achievement' | 'season' | 'friend' | 'poke' | 'system' | 'comment' | 'levelup';
  text: string;
  at: number;
  from?: string;
  fromName?: string;
}

export function useInbox(uid: string) {
  const [items, setItems] = useState<InboxMsg[]>([]);
  useEffect(
    () =>
      onSnapshot(query(inboxRef(uid), orderBy('at', 'desc'), limit(60)), (s) =>
        setItems(s.docs.map((d) => ({ ...(d.data() as Omit<InboxMsg, 'id'>), id: d.id }))),
      ),
    [uid],
  );
  return items;
}

export async function addInbox(uid: string, msg: Omit<InboxMsg, 'id' | 'at'>) {
  await setDoc(doc(inboxRef(uid)), { ...msg, at: Date.now() });
}

// ---------- 賽季 ----------

/** 打開 App、換日時呼叫：建立本季或結算上一季（發獎勵＋寫訊息） */
export async function syncSeason(uid: string) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    if (!snap.exists()) return;
    const patch = writeSeason(tx, uid, snap.data() as Profile, todayKey());
    if (Object.keys(patch).length) tx.update(userRef(uid), patch);
  });
}

// ---------- 商店 ----------

export async function buyItem(uid: string, item: ShopItem) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const p = snap.data() as Profile;
    const why = cannotBuy(p, item);
    if (why) throw new Error(why);
    tx.update(userRef(uid), { crystals: (p.crystals ?? 0) - (item.price ?? 0), owned: [...(p.owned ?? []), item.id] });
  });
}

// ---------- 卡路里 ----------

export function useMeals<T>(uid: string, date: string) {
  const [items, setItems] = useState<(T & { id: string })[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'users', uid, 'meals'), where('date', '==', date)), (s) => {
        const list = s.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
        list.sort((a, b) => ((a as { at?: number }).at ?? 0) - ((b as { at?: number }).at ?? 0));
        setItems(list);
      }),
    [uid, date],
  );
  return items;
}

export async function addMeal(uid: string, meal: Record<string, unknown>) {
  await setDoc(doc(collection(db, 'users', uid, 'meals')), meal);
}

export async function deleteMeal(uid: string, id: string) {
  await deleteDoc(doc(db, 'users', uid, 'meals', id));
}
